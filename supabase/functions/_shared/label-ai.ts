// Etiket fotoğraflarını yapay zekâyla okumanın ortak parçaları: istenen JSON biçimi,
// talimat ve sonucun Open Food Facts biçimindeki ürüne çevrilmesi.
// read-label (anında okuma) ve process-submissions (toplu, yarı fiyat) kullanır.
import { nutriScoreGrade } from './nutriscore.ts';
import type { Product } from './product.ts';

/** Varsayılan model. Supabase secret LABEL_MODEL ile değiştirilebilir. */
export const LABEL_MODEL = Deno.env.get('LABEL_MODEL') || 'claude-opus-5-5';

const ALLERGENS = ['gluten', 'milk', 'eggs', 'peanuts', 'nuts', 'soybeans', 'sesame', 'fish', 'crustaceans'];
const NUTRIENTS = ['energy_kcal', 'fat', 'saturated_fat', 'carbohydrates', 'sugars', 'fiber', 'proteins', 'salt'];

export const LABEL_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['readable', 'product_name', 'brand', 'quantity', 'categories', 'ingredients_text', 'allergens', 'traces', 'additives', 'is_organic', 'per_100g'],
  properties: {
    readable: { type: 'boolean', description: 'Fotoğraflar okunabiliyor ve bir gıda ürününe ait mi' },
    product_name: { type: ['string', 'null'] },
    brand: { type: ['string', 'null'] },
    quantity: { type: ['string', 'null'], description: 'Ör. "500 g", "1 L"' },
    categories: {
      type: 'array',
      items: { type: 'string' },
      description: 'Open Food Facts kategori etiketleri, genelden özele, "en:" önekli İngilizce. Ör. ["en:snacks", "en:sweet-snacks", "en:biscuits"]. En fazla 4.',
    },
    ingredients_text: { type: ['string', 'null'], description: 'İçindekiler listesi, etikette yazdığı gibi' },
    allergens: { type: 'array', items: { type: 'string', enum: ALLERGENS } },
    traces: { type: 'array', items: { type: 'string', enum: ALLERGENS }, description: '"Eser miktarda içerebilir" ile belirtilenler' },
    additives: { type: 'array', items: { type: 'string' }, description: 'E kodları, ör. "E330". Adıyla yazılmışsa karşılık gelen E kodu.' },
    is_organic: { type: 'boolean' },
    per_100g: {
      type: 'object',
      additionalProperties: false,
      required: NUTRIENTS,
      properties: Object.fromEntries(NUTRIENTS.map((k) => [k, { type: ['number', 'null'] }])),
    },
  },
} as const;

export const LABEL_PROMPT = `Bunlar Türkiye'de satılan bir gıda ürününün paket fotoğrafları (ön yüz, içindekiler, besin değerleri tablosu). Etikette yazanları çıkar.
- Yalnızca etikette açıkça görünen bilgileri yaz; görünmeyen alan için null ya da boş liste ver, tahmin etme. Kategoriler bunun dışında: ürünün ne olduğuna göre sen belirle.
- Ürün adını ve içindekileri Türkçe, etikette yazdığı gibi yaz.
- Besin değerleri 100 g (veya 100 ml) içindir. Porsiyon başına verilmişse ve porsiyon gramajı yazıyorsa 100 g'a çevir; çeviremiyorsan null bırak.
- Tuz yerine sodyum yazıyorsa tuz = sodyum × 2,5.
- Katkı maddelerini E kodu olarak yaz.
- Fotoğraflar bir gıda ürününe ait değilse ya da okunamıyorsa readable = false.`;

type Reading = {
  readable: boolean;
  product_name: string | null;
  brand: string | null;
  quantity: string | null;
  categories: string[];
  ingredients_text: string | null;
  allergens: string[];
  traces: string[];
  additives: string[];
  is_organic: boolean;
  per_100g: Record<string, number | null>;
};

/** Modelin JSON yanıtını ürüne çevirir; etiket okunamadıysa null. */
export function readingToProduct(json: string, code: string): Product | null {
  const r = JSON.parse(json) as Reading;
  if (!r.readable) return null;
  const n = r.per_100g;
  const num = (v: number | null | undefined) => (typeof v === 'number' ? v : undefined);
  const nutriments = Object.fromEntries(
    Object.entries({
      'energy-kcal_100g': n.energy_kcal,
      fat_100g: n.fat,
      'saturated-fat_100g': n.saturated_fat,
      carbohydrates_100g: n.carbohydrates,
      sugars_100g: n.sugars,
      fiber_100g: n.fiber,
      proteins_100g: n.proteins,
      salt_100g: n.salt,
    }).filter(([, v]) => typeof v === 'number'),
  );
  const grade = nutriScoreGrade({
    energyKcal: num(n.energy_kcal),
    sugars: num(n.sugars),
    saturatedFat: num(n.saturated_fat),
    salt: num(n.salt),
    fiber: num(n.fiber),
    proteins: num(n.proteins),
  });
  return {
    code,
    product_name_tr: r.product_name ?? undefined,
    brands: r.brand ?? undefined,
    quantity: r.quantity ?? undefined,
    categories_tags: r.categories.filter((c) => /^en:[a-z0-9-]+$/.test(c)).slice(0, 4),
    ingredients_text_tr: r.ingredients_text ?? undefined,
    allergens_tags: r.allergens.map((a) => `en:${a}`),
    traces_tags: r.traces.map((a) => `en:${a}`),
    additives_tags: r.additives
      .map((e) => e.toLowerCase().replace(/\s/g, ''))
      .filter((e) => /^e\d+[a-z]?$/.test(e))
      .map((e) => `en:${e}`),
    labels_tags: r.is_organic ? ['en:organic'] : [],
    nutriscore_grade: grade ?? undefined,
    nutriments,
  };
}
