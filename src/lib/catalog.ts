// Ürün getirme: kendi veritabanımız ve Open Food Facts aynı anda, olmazsa cihazdaki son kopya.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createDiskCache } from './diskCache.ts';
import { normalizeBarcode } from './barcode.ts';
import { offProduct, offSearchProduct } from './off.ts';
import { resolveProduct } from './resolve.ts';
import type { Product } from './product.ts';
import { dbProduct } from './supabase.ts';

// Geçmişteki 100 ürünün hepsi internet olmadan da açılabilsin.
const saved = createDiskCache<Product>(AsyncStorage, 'nevar.product.v1:', 120);

export const keepProduct = (p: Product) => saved.put(p.code, p);

/** Etiketten okunup barkodu olmadığı için kaydedilemeyen ürünlerin yalnızca bu telefondaki kodu. */
export const localCode = () => `etiket-${Date.now().toString(36)}`;
export const isLocalCode = (code: string) => code.startsWith('etiket-');

export type Found = { product: Product; offline: boolean };

export async function getProduct(raw: string): Promise<Found | null> {
  if (isLocalCode(raw)) {
    const product = await saved.get(raw);
    return product && { product, offline: false };
  }
  // Eski geçmişte ya da Open Food Facts'te kontrol basamağı tutmayan kodlar da var; onlar olduğu gibi aranır.
  const code = normalizeBarcode(raw) ?? raw;
  if (!/^\d{8,14}$/.test(code)) return null;
  try {
    const product = await resolveProduct([() => dbProduct(code), () => offProduct(code)], () => offSearchProduct(code));
    if (!product) return null;
    await keepProduct(product);
    return { product, offline: false };
  } catch (e) {
    const product = await saved.get(code);
    if (product) return { product, offline: true };
    throw e;
  }
}
