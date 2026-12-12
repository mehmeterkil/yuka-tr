// Etiket fotoğrafından ürün bilgisi çıkarma.
// Fotoğraf, yapay zekâ ile okunması için kendi sunucumuza (Supabase Edge Function)
// gönderilir; API anahtarı asla uygulamanın içinde tutulmaz.
import type { Product } from './off.ts';
import { authHeaders, functionUrl } from './supabase.ts';

export const LABEL_API = functionUrl('read-label');

export async function readLabel(imageBase64: string, barcode?: string): Promise<Product> {
  if (!LABEL_API) throw new Error('not-configured');
  const res = await fetch(LABEL_API, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageBase64, barcode }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { product: Product };
  return { ...data.product, code: data.product.code || barcode || 'etiket' };
}
