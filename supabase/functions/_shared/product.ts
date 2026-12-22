// Open Food Facts biçimindeki ürün; uygulama ve Supabase fonksiyonları ortak kullanır.

export type Nutriments = Partial<{
  'energy-kcal_100g': number;
  fat_100g: number;
  'saturated-fat_100g': number;
  sugars_100g: number;
  salt_100g: number;
  fiber_100g: number;
  proteins_100g: number;
  carbohydrates_100g: number;
}>;

/** off: Open Food Facts; label: en az bir bölümü kullanıcının etiket fotoğrafından yapay zekâ ile okundu (doğrulanmadı). */
export type ProductSource = 'off' | 'label';

export type Product = {
  code: string;
  product_name?: string;
  product_name_tr?: string;
  generic_name_tr?: string;
  brands?: string;
  quantity?: string;
  image_front_url?: string;
  image_front_small_url?: string;
  nutriscore_grade?: string;
  nutriments?: Nutriments;
  additives_tags?: string[];
  labels_tags?: string[];
  allergens_tags?: string[];
  traces_tags?: string[];
  ingredients_analysis_tags?: string[];
  ingredients_text_tr?: string;
  ingredients_text?: string;
  categories_tags?: string[];
  countries_tags?: string[];
  source?: ProductSource;
};

/** "en:milk" → "milk" */
export const stripLang = (tag: string) => tag.replace(/^[a-z]{2}:/, '');

export const ingredientsText = (p: Product) => [p.ingredients_text_tr, p.ingredients_text].filter(Boolean).join('. ').trim();

/** İçindekiler listesi biliniyor mu? Boş katkı listesi tek başına "katkı yok" demek değildir. */
export const hasIngredients = (p: Product) => ingredientsText(p).length > 0 || (p.additives_tags?.length ?? 0) > 0;

const union = (a?: string[], b?: string[]) => (a || b ? [...new Set([...(a ?? []), ...(b ?? [])])] : undefined);

/**
 * İki kaydı birleştirir: main'de olmayan alanlar extra'dan gelir (ör. etiketten okunan
 * ürünün fotoğrafı Open Food Facts'ten). Alerjenler birleştirilir: iki kaynaktan birinin
 * bildirdiği alerjen asla kaybolmaz. Etiketten okunan bilgi karıştıysa sonuç da "etiketten" sayılır.
 */
export function mergeProducts(main: Product, extra: Product): Product {
  const filled = Object.fromEntries(
    Object.entries(main).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)),
  );
  return {
    ...extra,
    ...filled,
    code: main.code,
    source: main.source === 'label' || extra.source === 'label' ? 'label' : main.source ?? extra.source,
    allergens_tags: union(main.allergens_tags, extra.allergens_tags),
    traces_tags: union(main.traces_tags, extra.traces_tags),
    // Uzun liste daha özeldir ("içecek > gazlı > kola"); alternatifler ona göre aranır.
    categories_tags: (extra.categories_tags?.length ?? 0) > (main.categories_tags?.length ?? 0) ? extra.categories_tags : main.categories_tags,
  };
}
