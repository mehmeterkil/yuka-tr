// products tablosunun satırı. Hem toplu aktarım hem etiket okuma aynı satırı yazar,
// böylece etiketten eklenen ürünler de puanıyla birlikte alternatiflerde çıkabilir.
import type { Nutriments, Product, ProductSource } from './product.ts';
import { scoreProduct } from './score.ts';

const NUTRIMENTS: (keyof Nutriments)[] = [
  'energy-kcal_100g', 'fat_100g', 'saturated-fat_100g', 'sugars_100g', 'salt_100g', 'fiber_100g', 'proteins_100g', 'carbohydrates_100g',
];

export function toRow(raw: Product, source: ProductSource) {
  const n = (raw.nutriments ?? {}) as Record<string, unknown>;
  const data: Product = {
    ...raw,
    source,
    nutriments: raw.nutriments && Object.fromEntries(NUTRIMENTS.filter((k) => typeof n[k] === 'number').map((k) => [k, n[k]])),
  };
  const s = scoreProduct(data);
  return {
    code: data.code,
    name: data.product_name_tr || data.product_name || null,
    brand: data.brands?.split(',')[0]?.trim() || null,
    categories: data.categories_tags ?? [],
    countries: data.countries_tags ?? (source === 'label' ? ['en:turkey'] : []),
    score: s.total,
    band: s.band,
    data,
    source,
    updated_at: new Date().toISOString(),
  };
}

export type ProductRow = ReturnType<typeof toRow>;
