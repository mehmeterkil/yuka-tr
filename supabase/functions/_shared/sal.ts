// Open Food Facts'in yeni arama servisi (search-a-licious). Eski /api/v2/search artık
// girişsiz isteklere 503 veriyor; tek barkod sorgusu (/api/v2/product) etkilenmiyor.
// Bu servis alan adlarını farklı döndürür (categories_tags yerine categories gibi);
// fromSal() bunları uygulamanın kullandığı Open Food Facts biçimine çevirir.
import type { Product } from './product.ts';

export const SAL = 'https://search.openfoodfacts.org/search';

export const SAL_FIELDS = [
  'code', 'product_name', 'product_name_tr', 'brands', 'quantity', 'image_front_url', 'image_front_small_url',
  'nutriscore_grade', 'nutriments', 'additives', 'labels', 'allergens', 'traces',
  'ingredients_analysis_tags', 'ingredients_text', 'ingredients_text_tr', 'categories', 'countries', 'images',
].join(',');

export type SalResponse = { hits?: Record<string, unknown>[]; page_count?: number; count?: number };

/** Lucene benzeri sorgu içinde tırnaklı değer. */
export const quote = (v: string) => `"${v.replace(/["\\]/g, '')}"`;

export function salUrl(q: string, opts: { sort?: string; pageSize?: number; page?: number; fields?: string } = {}) {
  const p = new URLSearchParams({
    q,
    page_size: String(opts.pageSize ?? 50),
    page: String(opts.page ?? 1),
    fields: opts.fields ?? SAL_FIELDS,
    langs: 'tr,en',
  });
  if (opts.sort) p.set('sort_by', opts.sort);
  return `${SAL}?${p}`;
}

const list = (v: unknown): string[] | undefined =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : typeof v === 'string' && v ? v.split(',') : undefined;

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/** "eker" → "Eker", "sek-sut" → "Sek Sut" (marka yalnızca etiket biçiminde geliyorsa). */
const prettyTag = (t: string) =>
  t.replace(/^[a-z]{2}:/, '').split('-').map((w) => w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1)).join(' ');

/** Servis image_front_url alanını çoğu üründe boş döndürür; adres seçili ön yüz fotoğrafından kurulur. */
function frontImage(code: string, images: unknown): string | undefined {
  const front = (images as { selected?: { front?: Record<string, { rev?: number | string } | null> } } | null | undefined)?.selected?.front;
  if (!front || typeof front !== 'object' || !/^\d+$/.test(code)) return undefined;
  const lang = ['tr', 'en', ...Object.keys(front)].find((l) => front[l]?.rev);
  if (!lang) return undefined;
  const c = code.padStart(13, '0');
  return `https://images.openfoodfacts.org/images/products/${c.slice(0, 3)}/${c.slice(3, 6)}/${c.slice(6, 9)}/${c.slice(9)}/front_${lang}.${front[lang]!.rev}.400.jpg`;
}

export function fromSal(h: Record<string, unknown>): Product {
  const brands = h.brands;
  const image = str(h.image_front_url) ?? frontImage(String(h.code ?? ''), h.images);
  const brand = typeof brands === 'string' ? brands : list(brands)?.[0] ? prettyTag(list(brands)![0]) : undefined;
  const grade = str(h.nutriscore_grade);
  return {
    code: String(h.code ?? ''),
    product_name: str(h.product_name),
    product_name_tr: str(h.product_name_tr),
    brands: brand,
    quantity: str(h.quantity),
    image_front_url: image,
    image_front_small_url: str(h.image_front_small_url) ?? image?.replace('.400.jpg', '.200.jpg'),
    nutriscore_grade: grade && /^[a-e]$/.test(grade) ? grade : undefined,
    nutriments: (h.nutriments && typeof h.nutriments === 'object' ? h.nutriments : undefined) as Product['nutriments'],
    additives_tags: list(h.additives_tags ?? h.additives),
    labels_tags: list(h.labels_tags ?? h.labels),
    allergens_tags: list(h.allergens_tags ?? h.allergens),
    traces_tags: list(h.traces_tags ?? h.traces),
    ingredients_analysis_tags: list(h.ingredients_analysis_tags),
    ingredients_text: str(h.ingredients_text),
    ingredients_text_tr: str(h.ingredients_text_tr),
    categories_tags: list(h.categories_tags ?? h.categories),
    countries_tags: list(h.countries_tags ?? h.countries),
  };
}
