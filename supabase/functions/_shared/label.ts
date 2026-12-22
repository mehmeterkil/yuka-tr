// Etiketten okunan ham veriyi denetler ve uygulamanın ürün biçimine çevirir (ağ kullanmaz, test edilebilir).
import type { FoodCategory } from './nutriscore.ts';
import { ingredientsText, type Product } from './product.ts';
import { gradeOf } from './score.ts';

export const ALLERGENS = ['gluten', 'milk', 'eggs', 'peanuts', 'nuts', 'soybeans', 'sesame', 'fish', 'crustaceans'] as const;
export const CATEGORIES = ['water', 'beverage', 'fat', 'cheese', 'redMeat', 'general'] as const satisfies readonly FoodCategory[];
export const NUTRIENTS = ['energy_kcal', 'fat', 'saturated_fat', 'carbohydrates', 'sugars', 'fiber', 'proteins', 'salt'] as const;
const PROBLEMS = ['none', 'no_label_text', 'blurry'] as const;

type Num = number | null;
type Per100g = Record<(typeof NUTRIENTS)[number], Num>;
export type LabelReading = {
  problem: (typeof PROBLEMS)[number];
  product_name: string | null;
  brand: string | null;
  quantity: string | null;
  category: FoodCategory;
  ingredients_text: string | null;
  allergens: string[];
  traces: string[];
  additives: string[];
  is_organic: boolean;
  per_100g: Per100g;
};

export type Missing = 'ingredients' | 'nutrition';

const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const pick = <T extends string>(v: unknown, allowed: readonly T[]): T[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is T => allowed.includes(x as T)))] : [];

/**
 * Modelin yanıtını alan alan denetler. Beklenmeyen alan atılır, bozuk yanıtta null döner.
 * Şemaya uyma garantisine güvenilmez: 5.6 ailesinde yanıt şemaya uymadan da bitebiliyor.
 */
export function parseReading(raw: string): LabelReading | null {
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object' || !PROBLEMS.includes(v.problem as LabelReading['problem'])) return null;
  const n = (v.per_100g && typeof v.per_100g === 'object' ? v.per_100g : {}) as Record<string, unknown>;
  return {
    problem: v.problem as LabelReading['problem'],
    product_name: text(v.product_name, 160),
    brand: text(v.brand, 80),
    quantity: text(v.quantity, 40),
    category: pick([v.category], CATEGORIES)[0] ?? 'general',
    ingredients_text: text(v.ingredients_text, 6000),
    allergens: pick(v.allergens, ALLERGENS),
    traces: pick(v.traces, ALLERGENS),
    additives: Array.isArray(v.additives) ? v.additives.filter((x): x is string => typeof x === 'string').slice(0, 60) : [],
    is_organic: v.is_organic === true,
    per_100g: Object.fromEntries(NUTRIENTS.map((k) => [k, typeof n[k] === 'number' ? n[k] : null])) as Per100g,
  };
}

/** Fiziksel olarak mümkün olmayan değer yanlış okunmuştur: boş bırakılır, tahmin edilmez. */
function clean(n: Per100g): Per100g {
  const c = Object.fromEntries(
    NUTRIENTS.map((k) => {
      const v = n[k];
      return [k, v !== null && Number.isFinite(v) && v >= 0 && v <= (k === 'energy_kcal' ? 900 : 100) ? v : null];
    }),
  ) as Per100g;
  // Parça bütünden büyük olamaz; hangisinin yanlış olduğu bilinmediği için ikisi de atılır.
  if (c.fat !== null && c.saturated_fat !== null && c.saturated_fat > c.fat + 0.1) c.fat = c.saturated_fat = null;
  if (c.carbohydrates !== null && c.sugars !== null && c.sugars > c.carbohydrates + 0.1) c.carbohydrates = c.sugars = null;
  // Etikette iki enerji değeri yazar. Okunan, bileşenlerden beklenenin 4 katı kadarsa (1 kcal = 4,2 kJ)
  // kJ değeri kcal sanılmıştır. Başka farklar reddedilmez: alkol ve tatlandırıcılar hesaba uymaz.
  if (c.energy_kcal !== null && c.fat !== null && c.carbohydrates !== null && c.proteins !== null) {
    const expected = c.fat * 9 + (c.carbohydrates + c.proteins) * 4 + (c.fiber ?? 0) * 2;
    const ratio = c.energy_kcal / expected;
    if (expected >= 30 && ratio > 3.5 && ratio < 5) c.energy_kcal = null;
  }
  return c;
}

const CATEGORY_TAG: Partial<Record<FoodCategory, string>> = {
  water: 'en:waters', beverage: 'en:beverages', fat: 'en:fats', cheese: 'en:cheeses', redMeat: 'en:beef',
};

export function toProduct(r: LabelReading, barcode?: string): { product: Product; missing: Missing[] } {
  const n = clean(r.per_100g);
  const tag = CATEGORY_TAG[r.category];
  const product: Product = {
    code: barcode ?? '',
    source: 'label',
    product_name_tr: r.product_name ?? undefined,
    brands: r.brand ?? undefined,
    quantity: r.quantity ?? undefined,
    ingredients_text_tr: r.ingredients_text ?? undefined,
    allergens_tags: r.allergens.map((a) => `en:${a}`),
    traces_tags: r.traces.map((a) => `en:${a}`),
    additives_tags: [...new Set(r.additives.map((e) => e.toLowerCase().replace(/[^a-z0-9]/g, '')).filter((e) => /^e\d{3,4}[a-z]{0,4}$/.test(e)))]
      .map((e) => `en:${e}`),
    labels_tags: r.is_organic ? ['en:organic'] : [],
    categories_tags: tag ? [tag] : undefined,
    nutriments: Object.fromEntries(
      Object.entries({
        'energy-kcal_100g': n.energy_kcal,
        fat_100g: n.fat,
        'saturated-fat_100g': n.saturated_fat,
        carbohydrates_100g: n.carbohydrates,
        sugars_100g: n.sugars,
        fiber_100g: n.fiber,
        proteins_100g: n.proteins,
        salt_100g: n.salt,
      }).filter(([, v]) => v !== null),
    ),
  };
  const missing: Missing[] = [];
  if (!ingredientsText(product) && r.category !== 'water') missing.push('ingredients');
  if (gradeOf(product) === null) missing.push('nutrition');
  return { product, missing };
}
