/// <reference types="node" />
// Open Food Facts veri dökümünden Türkiye'de satılan ürünleri Supabase'e aktarır.
// Döküm (~7 GB, sıkıştırılmış) indirilmeden akış halinde okunur; GitHub Actions'ta
// haftada bir çalışır (.github/workflows/import-products.yml).
//
// Kullanım:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node --experimental-strip-types scripts/import-off.mts
//   DRY_RUN=1 node --experimental-strip-types scripts/import-off.mts ornek.jsonl.gz   (yerel dosya, yazmadan)
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { scoreProduct } from '../src/lib/score.ts';
import type { Product } from '../src/lib/off.ts';

const DUMP = 'https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz';
const COUNTRY = 'en:turkey';
const BATCH = 500;

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DRY_RUN } = process.env;
if (!DRY_RUN && (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY)) {
  console.error('SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY gerekli.');
  process.exit(1);
}

// Uygulamanın puanlama ve gösterim için kullandığı alanlar.
const KEEP = [
  'code', 'product_name', 'product_name_tr', 'brands', 'quantity', 'image_front_url', 'image_front_small_url',
  'nutriscore_grade', 'nutriments', 'additives_tags', 'labels_tags', 'allergens_tags', 'traces_tags',
  'ingredients_analysis_tags', 'ingredients_text_tr', 'ingredients_text', 'categories_tags', 'countries_tags',
] as const;
const NUTRIMENTS = ['energy-kcal_100g', 'fat_100g', 'saturated-fat_100g', 'sugars_100g', 'salt_100g', 'fiber_100g', 'proteins_100g', 'carbohydrates_100g'];

function slim(raw: Record<string, any>): Product {
  const out: Record<string, unknown> = {};
  for (const k of KEEP) if (raw[k] !== undefined && raw[k] !== '') out[k] = raw[k];
  if (raw.nutriments) {
    out.nutriments = Object.fromEntries(NUTRIMENTS.filter((k) => typeof raw.nutriments[k] === 'number').map((k) => [k, raw.nutriments[k]]));
  }
  return out as Product;
}

function toRow(p: Product) {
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

async function upsert(rows: ReturnType<typeof toRow>[]) {
  if (DRY_RUN) return;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?on_conflict=code`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(rows),
    });
    if (res.ok) return;
    if (attempt >= 3) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
}

async function main() {
  const local = process.argv[2];
  let input: NodeJS.ReadableStream;
  if (local) {
    input = createReadStream(local);
  } else {
    const res = await fetch(DUMP);
    if (!res.ok || !res.body) throw new Error(`Döküm indirilemedi: ${res.status}`);
    input = Readable.fromWeb(res.body as any);
  }
  const lines = createInterface({ input: input.pipe(createGunzip()), crlfDelay: Infinity });

  let seen = 0, kept = 0, batch: ReturnType<typeof toRow>[] = [];
  for await (const line of lines) {
    seen++;
    if (!line.includes(`"${COUNTRY}"`)) continue; // ucuz ön eleme, JSON ayrıştırmadan
    let raw: Record<string, any>;
    try { raw = JSON.parse(line); } catch { continue; }
    if (!raw.code || !(raw.countries_tags ?? []).includes(COUNTRY)) continue;
    if (!raw.product_name && !raw.product_name_tr) continue;
    batch.push(toRow(slim(raw)));
    kept++;
    if (batch.length >= BATCH) { await upsert(batch); batch = []; }
    if (seen % 500000 === 0) console.log(`${seen} satır okundu, ${kept} Türkiye ürünü`);
  }
  if (batch.length) await upsert(batch);
  console.log(`Bitti: ${seen} satır okundu, ${kept} ürün ${DRY_RUN ? '(deneme, yazılmadı)' : 'aktarıldı'}.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
