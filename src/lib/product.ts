// Ürün tipi ve ekranda gösterilen ad/marka. Tip, Supabase fonksiyonlarıyla ortaktır.
import type { Product } from '../../supabase/functions/_shared/product.ts';

export * from '../../supabase/functions/_shared/product.ts';
export { categoryOf, isDrink } from '../../supabase/functions/_shared/category.ts';

export const displayName = (p: Product) => p.product_name_tr || p.product_name || p.generic_name_tr || 'İsimsiz ürün';
export const displayBrand = (p: Product) => p.brands?.split(',')[0]?.trim() || undefined;
