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

const URL = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OFF = 'https://world.openfoodfacts.org/api/v2/search';
const PAGE_SIZE = 200;
const PAGES_PER_RUN = 3; // OFF arama sınırı dakikada ~10 istek
const FIELDS = [
  'code', 'product_name', 'product_name_tr', 'brands', 'quantity', 'image_front_url', 'image_front_small_url',
  'nutriscore_grade', 'nutriments', 'additives_tags', 'labels_tags', 'allergens_tags', 'traces_tags',
  'ingredients_analysis_tags', 'ingredients_text_tr', 'ingredients_text', 'categories_tags', 'countries_tags',
].join(',');
const NUTRIMENTS = ['energy-kcal_100g', 'fat_100g', 'saturated-fat_100g', 'sugars_100g', 'salt_100g', 'fiber_100g', 'proteins_100g', 'carbohydrates_100g'];

const db = (path: string, init: RequestInit = {}) =>
  fetch(`${URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...init.headers },
  });

Deno.serve(async (req) => {
  // Jeton kontrolü: veritabanındaki check_sync_token() yalnızca sunucu anahtarıyla çağrılabilir.
  const token = req.headers.get('x-sync-token') ?? '';
  const ok = await db('rpc/check_sync_token', { method: 'POST', body: JSON.stringify({ t: token }) }).then((r) => r.json());
  if (ok !== true) return new Response('yetkisiz', { status: 401 });

  const [state] = await db('sync_state?id=eq.1&select=next_page,done_at').then((r) => r.json());
  if (!state || state.done_at) return Response.json({ status: 'bekliyor' });

  let page = state.next_page as number;
  let saved = 0;
  let finished = false;
  for (let i = 0; i < PAGES_PER_RUN; i++) {
    const res = await fetch(`${OFF}?countries_tags=en:turkey&sort_by=created_t&page_size=${PAGE_SIZE}&page=${page}&fields=${FIELDS}`, {
      headers: { 'User-Agent': 'EtiketApp/0.1 (urun senkronu)' },
    });
    if (!res.ok) break; // sınır ya da geçici hata: bir sonraki dakika aynı sayfadan devam
    const products: Product[] = (await res.json()).products ?? [];
    if (products.length === 0) { finished = true; break; }

    const rows = products.filter((p) => p.code && (p.product_name || p.product_name_tr)).map(toRow);
    if (rows.length) {
      const up = await db('products?on_conflict=code', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows),
      });
      if (!up.ok) return new Response(`kayıt hatası ${up.status}: ${await up.text()}`, { status: 500 });
      saved += rows.length;
    }
    page++;
  }

  await db('sync_state?id=eq.1', {
    method: 'PATCH',
    body: JSON.stringify({ next_page: page, done_at: finished ? new Date().toISOString() : null, updated_at: new Date().toISOString() }),
  });
  return Response.json({ page, saved, finished });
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
