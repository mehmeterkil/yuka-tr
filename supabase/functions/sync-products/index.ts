// Türkiye'de satılan ürünleri Open Food Facts'ten veritabanına aktarır (Supabase Edge Function).
// Her çağrıda birkaç sayfa işler ve kaldığı yeri sync_state tablosuna yazar. Veritabanındaki
// zamanlayıcı (pg_cron) aktarım bitene kadar çağırır, her pazartesi baştan başlatır.
// Servis hata verirse her dakika yeniden denemez: bekleme süresi 2, 4, 8... dakika diye uzar (en çok 6 saat)
// ve son hata sync_state.last_error alanında durur.
//
// Yayınlama: supabase functions deploy sync-products --no-verify-jwt
// Çağrı yalnızca veritabanındaki zamanlayıcının bildiği jetonla kabul edilir (x-sync-token).
import { adminReady, db, rpc } from '../_shared/admin.ts';
import { toRow, type ProductRow } from '../_shared/row.ts';
import { isComplete, METHOD_VERSION } from '../_shared/score.ts';
import { fromSal, quote, salUrl, type SalResponse } from '../_shared/sal.ts';

const PAGE_SIZE = 100;
const PAGES_PER_RUN = 3;
const MAX_WAIT_MINUTES = 360;

type State = { cursor: string | null; done_at: string | null; failures: number; method: string | null };

Deno.serve(async (req) => {
  if (!adminReady) return new Response('SUPABASE_URL veya SUPABASE_SERVICE_ROLE_KEY ortamda yok', { status: 500 });
  try {
    if ((await rpc('check_sync_token', { t: req.headers.get('x-sync-token') ?? '' })) !== true) return new Response('jeton', { status: 401 });
    const [state] = await db<State[]>('sync_state', 'sync_state?id=eq.1&select=cursor,done_at,failures,method');
    if (!state || state.done_at) return Response.json({ status: 'bekliyor' });
    return Response.json(await run(state));
  } catch (e) {
    console.error(e);
    return new Response(String((e as Error).message).slice(0, 800), { status: 500 });
  }
});

async function run(state: State) {
  // Puan yöntemi değiştiyse baştan başla: eski yöntemle puanlanmış ürün kalmasın.
  let cursor = state.method === METHOD_VERSION ? state.cursor : null;
  let saved = 0;
  let finished = false;
  let error: string | null = null;
  try {
    for (let i = 0; i < PAGES_PER_RUN && !finished; i++) {
      const hits = await fetchPage(cursor);
      saved += await savePage(hits);
      const next = hits.length ? String(hits[hits.length - 1].code ?? '') : cursor;
      // Son sayfa kısa gelir. İmleç ilerlemiyorsa da dur: aynı sayfayı sonsuza kadar isteme.
      finished = hits.length < PAGE_SIZE;
      if (!finished && (!next || next === cursor)) throw new Error(`imleç ilerlemedi (${cursor})`);
      cursor = next || cursor;
    }
  } catch (e) {
    error = String((e as Error).message).slice(0, 300);
    console.warn(error);
  }

  const failures = error ? state.failures + 1 : 0;
  const wait = error ? Math.min(2 ** failures, MAX_WAIT_MINUTES) : 0;
  const now = Date.now();
  await db('sync_state güncelleme', 'sync_state?id=eq.1', {
    method: 'PATCH',
    body: JSON.stringify({
      cursor,
      method: METHOD_VERSION,
      failures,
      last_error: error,
      next_run_at: new Date(now + wait * 60_000).toISOString(),
      done_at: finished ? new Date(now).toISOString() : null,
      updated_at: new Date(now).toISOString(),
    }),
  });
  return { cursor, saved, finished, error, wait };
}

/** Ürünler barkod sırasıyla, kaldığı barkoddan sonrası istenir (servis derin sayfalamaya izin vermiyor). */
async function fetchPage(cursor: string | null) {
  const after = cursor?.replace(/\D/g, '');
  const q = `countries:${quote('en:turkey')}` + (after ? ` AND code:{${after} TO *}` : '');
  const res = await fetch(salUrl(q, { sort: 'code', pageSize: PAGE_SIZE }), {
    headers: { 'User-Agent': 'NevarApp/0.2 (Turkiye urun senkronu)' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Open Food Facts HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return ((await res.json()) as SalResponse).hits ?? [];
}

async function savePage(hits: Record<string, unknown>[]): Promise<number> {
  const rows = new Map<string, ProductRow>();
  for (const h of hits) {
    try {
      const p = fromSal(h);
      if (/^\d{8,14}$/.test(p.code) && (p.product_name || p.product_name_tr)) rows.set(p.code, toRow(p, 'off'));
    } catch (e) {
      console.warn('bozuk ürün atlandı', h.code, e); // tek bozuk kayıt aktarımı durdurmasın
    }
  }
  // Eksik Open Food Facts kaydı, kullanıcının etiketten tamamladığı kaydın üzerine yazılmaz.
  const partial = [...rows.values()].filter((r) => !isComplete(r.data)).map((r) => r.code);
  if (partial.length) {
    const kept = await db<{ code: string }[]>('etiket kayıtları', `products?source=eq.label&select=code&code=in.(${partial.join(',')})`);
    for (const { code } of kept) rows.delete(code);
  }
  // Yanıtta fotoğraf yoksa kayıtlı fotoğraf korunur.
  const noImage = [...rows.values()].filter((r) => !r.data.image_front_url).map((r) => r.code);
  if (noImage.length) {
    const old = await db<{ code: string; big: string | null; small: string | null }[]>(
      'kayıtlı fotoğraflar',
      `products?select=code,big:data->>image_front_url,small:data->>image_front_small_url&data->>image_front_url=not.is.null&code=in.(${noImage.join(',')})`,
    );
    for (const { code, big, small } of old) {
      const data = rows.get(code)!.data;
      data.image_front_url = big ?? undefined;
      data.image_front_small_url = small ?? undefined;
    }
  }
  if (rows.size) {
    await db('ürün kaydı', 'products?on_conflict=code', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([...rows.values()]),
    });
  }
  return rows.size;
}
