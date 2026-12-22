// Ürün tipi ve ekranda gösterilen ad/marka. Tip, Supabase fonksiyonlarıyla ortaktır.
import type { Product } from '../../supabase/functions/_shared/product.ts';

export * from '../../supabase/functions/_shared/product.ts';
export { categoryOf, isDrink } from '../../supabase/functions/_shared/category.ts';

export const displayName = (p: Product) => p.product_name_tr || p.product_name || p.generic_name_tr || 'İsimsiz ürün';
/** Etiket fotoğrafından yapay zekâ ile okundu, kimse doğrulamadı: her yerde "Ön okuma" diye gösterilir. */
export const isPreliminary = (p: Product) => p.source === 'label';
export const displayBrand = (p: Product) => p.brands?.split(',')[0]?.trim() || undefined;
