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
  nutriscore_score?: number;
  nova_group?: number;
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
};
