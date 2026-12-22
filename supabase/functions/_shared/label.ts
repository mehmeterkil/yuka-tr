// Etiketten okunan ham veriyi denetler ve uygulamanın ürün biçimine çevirir (ağ kullanmaz, test edilebilir).
import { nutriScoreGrade } from './nutriscore.ts';
import type { Product } from './product.ts';

type Num = number | null;
export type LabelReading = {
  problem: 'none' | 'no_label_text' | 'blurry';
  product_name: string | null;
  brand: string | null;
  quantity: string | null;
  is_beverage: boolean;
  ingredients_text: string | null;
  allergens: string[];
  traces: string[];
  additives: string[];
  is_organic: boolean;
  per_100g: Record<'energy_kcal' | 'fat' | 'saturated_fat' | 'carbohydrates' | 'sugars' | 'fiber' | 'proteins' | 'salt', Num>;
};

export type Missing = 'ingredients' | 'nutrition';

/** Fiziksel olarak mümkün olmayan değer yanlış okunmuştur: boş bırakılır, tahmin edilmez. */
function clean(n: LabelReading['per_100g']): LabelReading['per_100g'] {
  const ok = (v: Num, max: number): Num => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
  const c = {
    energy_kcal: ok(n.energy_kcal, 900),
    fat: ok(n.fat, 100),
    saturated_fat: ok(n.saturated_fat, 100),
    carbohydrates: ok(n.carbohydrates, 100),
    sugars: ok(n.sugars, 100),
    fiber: ok(n.fiber, 100),
    proteins: ok(n.proteins, 100),
    salt: ok(n.salt, 100),
  };
  // Parça bütünden büyük olamaz; hangisinin yanlış olduğu bilinmediği için ikisi de atılır.
  if (c.fat !== null && c.saturated_fat !== null && c.saturated_fat > c.fat + 0.1) c.fat = c.saturated_fat = null;
  if (c.carbohydrates !== null && c.sugars !== null && c.sugars > c.carbohydrates + 0.1) c.carbohydrates = c.sugars = null;
  return c;
}

export function toProduct(r: LabelReading, barcode?: string): { product: Product; missing: Missing[] } {
  const n = clean(r.per_100g);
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
    }).filter(([, v]) => v !== null),
  );
  const grade = nutriScoreGrade({
    energyKcal: n.energy_kcal ?? undefined,
    sugars: n.sugars ?? undefined,
    saturatedFat: n.saturated_fat ?? undefined,
    salt: n.salt ?? undefined,
    fiber: n.fiber ?? undefined,
    proteins: n.proteins ?? undefined,
    beverage: r.is_beverage,
  });
  const ingredients = r.ingredients_text?.trim() || undefined;
  const missing: Missing[] = [];
  if (!ingredients) missing.push('ingredients');
  if (!grade) missing.push('nutrition');

  return {
    missing,
    product: {
      code: barcode && /^\d{8,14}$/.test(barcode) ? barcode : '',
      product_name_tr: r.product_name ?? undefined,
      brands: r.brand ?? undefined,
      quantity: r.quantity ?? undefined,
      ingredients_text_tr: ingredients,
      allergens_tags: r.allergens.map((a) => `en:${a}`),
      traces_tags: r.traces.map((a) => `en:${a}`),
      additives_tags: r.additives
        .map((e) => e.toLowerCase().replace(/[\s-]/g, ''))
        .filter((e) => /^e\d+[a-z]*$/.test(e))
        .map((e) => `en:${e}`),
      labels_tags: r.is_organic ? ['en:organic'] : [],
      categories_tags: r.is_beverage ? ['en:beverages'] : undefined,
      nutriscore_grade: grade ?? undefined,
      nutriments,
    },
  };
}
