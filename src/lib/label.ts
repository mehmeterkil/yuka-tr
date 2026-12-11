// Etiket fotoğrafından ürün bilgisi çıkarma.
// Fotoğraf, yapay zekâ ile okunması için kendi sunucumuza (Supabase Edge Function)
// gönderilir; API anahtarı asla uygulamanın içinde tutulmaz.
// Sunucu adresi EXPO_PUBLIC_LABEL_API ortam değişkeniyle verilir.
import type { Product } from './off.ts';

export const LABEL_API = process.env.EXPO_PUBLIC_LABEL_API;

export async function readLabel(imageBase64: string, barcode?: string): Promise<Product> {
  if (!LABEL_API) throw new Error('not-configured');
  const res = await fetch(LABEL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageBase64, barcode }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { product: Product };
  return { ...data.product, code: data.product.code || barcode || 'etiket' };
}
