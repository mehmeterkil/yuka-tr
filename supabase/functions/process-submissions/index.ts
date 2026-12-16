// Gönderilen ürün fotoğraflarını yapay zekâyla okuyup ürünü veritabanına ekler
// (Supabase Edge Function, Deno). Veritabanındaki zamanlayıcı (pg_cron) bekleyen gönderim
// varken 10 dakikada bir çağırır. Her çağrıda:
//   1. Biten toplu işlerin sonuçlarını alır, ürünleri ekler ve puanlar.
//   2. Bekleyen gönderimleri yeni bir toplu işe (Message Batches, yarı fiyat) koyar.
// Toplu işler çoğunlukla 1 saat içinde biter (en fazla 24 saat).
//
// Gerekli sır: ANTHROPIC_API_KEY (yalnızca Supabase secret; GitHub'a ya da uygulamaya konmaz)
// İsteğe bağlı: LABEL_MODEL (varsayılan claude-opus-5-5)
// Yayınlama: supabase functions deploy process-submissions --no-verify-jwt
// Çağrı yalnızca zamanlayıcının bildiği jetonla kabul edilir (x-sync-token).
import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';
import { LABEL_MODEL, LABEL_PROMPT, LABEL_SCHEMA, readingToProduct } from '../_shared/label-ai.ts';
import { scoreProduct } from '../_shared/score.ts';

const PHOTOS = ['front', 'ingredients', 'nutrition'] as const;
const BATCH_SIZE = 20;
const MAX_ATTEMPTS = 3;

const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
});

type Row = { code: string; batch_id: string | null; attempts: number };

Deno.serve(async (req) => {
  const { data: ok } = await db.rpc('check_sync_token', { t: req.headers.get('x-sync-token') ?? '' });
  if (ok !== true) return new Response('jeton', { status: 401 });
  if (!Deno.env.get('ANTHROPIC_API_KEY')) return new Response('ANTHROPIC_API_KEY ayarlı değil', { status: 500 });

  const ai = new Anthropic();
  try {
    const collected = await collect(ai);
    const queued = await enqueue(ai);
    return Response.json({ collected, queued });
  } catch (e) {
    console.error(e);
    return new Response(String((e as Error).message).slice(0, 500), { status: 500 });
  }
});

/** Biten toplu işlerin sonuçlarını işler. */
async function collect(ai: Anthropic) {
  const { data: rows, error } = await db.from('product_submissions').select('code, batch_id, attempts').eq('status', 'queued');
  if (error) throw new Error(`queued: ${error.message}`);
  const byBatch = new Map<string, Row[]>();
  for (const r of (rows ?? []) as Row[]) {
    if (r.batch_id) byBatch.set(r.batch_id, [...(byBatch.get(r.batch_id) ?? []), r]);
  }

  let done = 0;
  for (const [batchId, batchRows] of byBatch) {
    const batch = await ai.messages.batches.retrieve(batchId);
    if (batch.processing_status !== 'ended') continue;
    const seen = new Set<string>();
    for await (const r of await ai.messages.batches.results(batchId)) {
      const row = batchRows.find((x) => x.code === r.custom_id);
      if (!row) continue;
      seen.add(row.code);
      if (r.result.type !== 'succeeded') {
        await retryLater(row, r.result.type);
        continue;
      }
      const msg = r.result.message;
      const text = msg.content.find((b) => b.type === 'text');
      if (msg.stop_reason === 'refusal' || !text || text.type !== 'text') {
        await finish(row.code, 'failed', `yanıt yok (${msg.stop_reason})`);
        continue;
      }
      try {
        const product = readingToProduct(text.text, row.code);
        if (!product) {
          await finish(row.code, 'failed', 'okunamadı');
          continue;
        }
        await saveProduct(product);
        await finish(row.code, 'done', null);
        await db.storage.from('submissions').remove(PHOTOS.map((p) => `${row.code}/${p}.jpg`));
        done++;
      } catch (e) {
        await finish(row.code, 'failed', (e as Error).message.slice(0, 300));
      }
    }
    for (const row of batchRows) if (!seen.has(row.code)) await retryLater(row, 'sonuç yok');
  }
  return done;
}

/** Bekleyen gönderimleri tek bir toplu işe koyar. */
async function enqueue(ai: Anthropic) {
  const { data: rows, error } = await db.from('product_submissions')
    .select('code, batch_id, attempts').eq('status', 'pending').order('created_at').limit(BATCH_SIZE);
  if (error) throw new Error(`pending: ${error.message}`);
  if (!rows?.length) return 0;

  const requests: Anthropic.Messages.Batches.BatchCreateParams.Request[] = [];
  const codes: string[] = [];
  for (const row of rows as Row[]) {
    const images: Anthropic.ImageBlockParam[] = [];
    for (const p of PHOTOS) {
      const { data, error } = await db.storage.from('submissions').download(`${row.code}/${p}.jpg`);
      if (error || !data) break;
      images.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: encodeBase64(await data.arrayBuffer()) } });
    }
    if (images.length !== PHOTOS.length) {
      await finish(row.code, 'failed', 'fotoğraf eksik');
      continue;
    }
    codes.push(row.code);
    requests.push({
      custom_id: row.code,
      params: {
        model: LABEL_MODEL,
        max_tokens: 8000,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: LABEL_SCHEMA } },
        messages: [{ role: 'user', content: [...images, { type: 'text', text: LABEL_PROMPT }] }],
      },
    });
  }
  if (!requests.length) return 0;

  const batch = await ai.messages.batches.create({ requests });
  const { error: upErr } = await db.from('product_submissions')
    .update({ status: 'queued', batch_id: batch.id, updated_at: new Date().toISOString() })
    .in('code', codes);
  if (upErr) throw new Error(`queued güncelleme: ${upErr.message}`);
  return requests.length;
}

/** Ön yüz fotoğrafını herkese açık kovaya koyar, ürünü puanlayıp ekler. */
async function saveProduct(product: ReturnType<typeof readingToProduct> & object) {
  const { data: front } = await db.storage.from('submissions').download(`${product.code}/front.jpg`);
  if (front) {
    const path = `${product.code}.jpg`;
    const { error } = await db.storage.from('product-photos').upload(path, front, { contentType: 'image/jpeg', upsert: true });
    if (!error) {
      const url = db.storage.from('product-photos').getPublicUrl(path).data.publicUrl;
      product.image_front_url = url;
      product.image_front_small_url = url;
    }
  }
  const s = scoreProduct(product);
  // Bu arada Open Food Facts aktarımı ürünü eklediyse onun üzerine yazılmaz.
  const { error } = await db.from('products').upsert({
    code: product.code,
    name: product.product_name_tr ?? null,
    brand: product.brands ?? null,
    categories: product.categories_tags ?? [],
    countries: ['en:turkey'],
    score: s.total,
    band: s.band,
    data: product,
    source: 'label',
    updated_at: new Date().toISOString(),
  }, { onConflict: 'code', ignoreDuplicates: true });
  if (error) throw new Error(`ürün kaydı: ${error.message}`);
}

async function retryLater(row: Row, reason: string) {
  const attempts = row.attempts + 1;
  if (attempts >= MAX_ATTEMPTS) return finish(row.code, 'failed', reason, attempts);
  await db.from('product_submissions')
    .update({ status: 'pending', batch_id: null, attempts, error: reason, updated_at: new Date().toISOString() })
    .eq('code', row.code);
}

async function finish(code: string, status: 'done' | 'failed', error: string | null, attempts?: number) {
  await db.from('product_submissions')
    .update({ status, error, ...(attempts !== undefined && { attempts }), updated_at: new Date().toISOString() })
    .eq('code', code);
}
