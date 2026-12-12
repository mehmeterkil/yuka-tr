// Türkiye'de satılan ürünleri Open Food Facts'ten veritabanına aktarır (Supabase Edge Function).
// Her çağrıda birkaç sayfa işler ve kaldığı yeri sync_state tablosuna yazar.
// Veritabanındaki zamanlayıcı (pg_cron) aktarım bitene kadar her dakika çağırır,
// her pazartesi baştan başlatır. Gizli anahtar Supabase dışına hiç çıkmaz:
// fonksiyon, Supabase'in kendisine verdiği SUPABASE_SERVICE_ROLE_KEY ile yazar.
//
// Yayınlama: supabase functions deploy sync-products --no-verify-jwt
// Çağrı yalnızca veritabanındaki zamanlayıcının bildiği jetonla kabul edilir (x-sync-token).
import { scoreProduct } from '../_shared/score.ts';
import type { Product } from '../_shared/product.ts';

const URL = Deno.env.get('SUPABASE_URL') ?? '';
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const OFF = 'https://world.openfoodfacts.org/api/v2/search';
const PAGE_SIZE = 100;
const PAGES_PER_RUN = 3; // OFF arama sınırı dakikada ~10 istek; sayfa küçük tutuldu ki zaman aşımı olmasın
const FIELDS = [
  'code', 'product_name', 'product_name_tr', 'brands', 'quantity', 'image_front_url', 'image_front_small_url',
  'nutriscore_grade', 'nutriments', 'additives_tags', 'labels_tags', 'allergens_tags', 'traces_tags',
  'ingredients_analysis_tags', 'ingredients_text_tr', 'ingredients_text', 'categories_tags', 'countries_tags',
].join(',');
const NUTRIMENTS = ['energy-kcal_100g', 'fat_100g', 'saturated-fat_100g', 'sugars_100g', 'salt_100g', 'fiber_100g', 'proteins_100g', 'carbohydrates_100g'];

// Yeni tip anahtarlar (sb_secret_...) JWT değildir; yalnızca apikey başlığında gönderilir.
const authHeaders = (): Record<string, string> =>
  KEY?.startsWith('sb_') ? { apikey: KEY } : { apikey: KEY, Authorization: `Bearer ${KEY}` };

const db = (path: string, init: RequestInit = {}) =>
  fetch(`${URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...authHeaders(), 'Content-Type': 'application/json', ...init.headers },
  });

/** Hata durumunda hangi adımda takıldığını yanıtın gövdesine ve loglara yazar. */
function fail(step: string, detail: unknown, status = 500) {
  const msg = `${step}: ${detail instanceof Error ? detail.message : String(detail)}`.slice(0, 800);
  console.error(msg);
  return new Response(msg, { status });
}

async function readJson(r: Response, step: string) {
  const text = await r.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${step} JSON değil (HTTP ${r.status}): ${text.slice(0, 200)}`);
  }
}

Deno.serve(async (req) => {
  if (!URL || !KEY) return fail('ayar', 'SUPABASE_URL veya SUPABASE_SERVICE_ROLE_KEY ortamda yok');

  // Jeton kontrolü: veritabanındaki check_sync_token() yalnızca sunucu anahtarıyla çağrılabilir.
  let state: { next_page: number; done_at: string | null } | undefined;
  try {
    const token = req.headers.get('x-sync-token') ?? '';
    const r = await db('rpc/check_sync_token', { method: 'POST', body: JSON.stringify({ t: token }) });
    const ok = await readJson(r, 'jeton kontrolü');
    if (ok !== true) return fail('jeton', `kabul edilmedi (HTTP ${r.status}) ${JSON.stringify(ok).slice(0, 200)}`, 401);
    const rows = await readJson(await db('sync_state?id=eq.1&select=next_page,done_at'), 'sync_state');
    if (!Array.isArray(rows)) return fail('sync_state okunamadı', JSON.stringify(rows).slice(0, 300));
    state = rows[0];
  } catch (e) {
    return fail('veritabanı', e);
  }
  if (!state || state.done_at) return Response.json({ status: 'bekliyor' });

  let page = state.next_page;
  let saved = 0;
  let skipped = 0;
  let finished = false;
  let note: string | undefined;
  for (let i = 0; i < PAGES_PER_RUN; i++) {
    let products: Product[];
    try {
      const res = await fetch(`${OFF}?countries_tags=en:turkey&sort_by=created_t&page_size=${PAGE_SIZE}&page=${page}&fields=${FIELDS}`, {
        headers: { 'User-Agent': 'EtiketApp/0.1 (Turkiye urun senkronu)' },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) { note = `Open Food Facts HTTP ${res.status}`; break; } // sınır ya da geçici hata: sonraki dakika aynı sayfadan
      products = (await readJson(res, 'Open Food Facts')).products ?? [];
    } catch (e) {
      note = `Open Food Facts: ${(e as Error).message}`.slice(0, 300);
      break;
    }
    if (products.length === 0) { finished = true; break; }

    const rows = [];
    for (const p of products) {
      if (!p.code || !(p.product_name || p.product_name_tr)) continue;
      try { rows.push(toRow(p)); } catch { skipped++; } // bozuk tek ürün aktarımı durdurmasın
    }
    if (rows.length) {
      const up = await db('products?on_conflict=code', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      });
      if (!up.ok) return fail('kayıt', `HTTP ${up.status} ${await up.text()}`);
      saved += rows.length;
    }
    page++;
  }

  const patch = await db('sync_state?id=eq.1', {
    method: 'PATCH',
    body: JSON.stringify({ next_page: page, done_at: finished ? new Date().toISOString() : null, updated_at: new Date().toISOString() }),
  });
  if (!patch.ok) return fail('sync_state güncelleme', `HTTP ${patch.status} ${await patch.text()}`);
  if (note) console.warn(note);
  return Response.json({ page, saved, skipped, finished, note });
});

function toRow(raw: Product) {
  const p: Product = { ...raw };
  if (raw.nutriments) {
    const n = raw.nutriments as Record<string, unknown>;
    p.nutriments = Object.fromEntries(NUTRIMENTS.filter((k) => typeof n[k] === 'number').map((k) => [k, n[k]]));
  }
  const s = scoreProduct(p);
  return {
    code: p.code,
    name: p.product_name_tr || p.product_name || null,
    brand: p.brands?.split(',')[0]?.trim() || null,
    categories: p.categories_tags ?? [],
    countries: p.countries_tags ?? [],
    score: s.total,
    band: s.band,
    data: p,
    source: 'off',
    updated_at: new Date().toISOString(),
  };
}
