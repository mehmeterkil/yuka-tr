// Kendi sunucumuz (Supabase).
// "Publishable" anahtar uygulamaya gömülmek için tasarlanmıştır ve yalnızca okuma izni
// verilen verilere erişir (bkz. RLS). Gizli "secret/service_role" anahtar asla buraya yazılmaz.
// .env ile farklı bir proje verilebilir; boş bırakılırsa uygulama yalnızca Open Food Facts kullanır.
import { requestJson } from './http.ts';
import { nameFilter } from './nameFilter.ts';
import type { Product, ProductSource } from './product.ts';

const URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://gzmtepbtwzyaoyblxfdz.supabase.co').replace(/\/$/, '');
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_GS7AgolL98tHQKHx1xr_5A_wyKXhq48';

export const supabaseReady = !!(URL && KEY);

const headers = (): Record<string, string> => ({
  apikey: KEY,
  // Yeni "sb_publishable_" anahtarlar JWT değildir; yalnızca apikey başlığıyla gönderilir.
  ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }),
  'Content-Type': 'application/json',
});

const rpc = <T>(name: string, args: object) =>
  requestJson<T>(`${URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: headers(), body: JSON.stringify(args), timeoutMs: 6000 });

export const callFunction = <T>(name: string, args: object, timeoutMs: number) =>
  requestJson<T>(`${URL}/functions/v1/${name}`, { method: 'POST', headers: headers(), body: JSON.stringify(args), timeoutMs });

/** Veritabanımızdaki ürün (Open Food Facts'te olmayan, etiketten okunmuş ürünler dahil). */
export async function dbProduct(code: string): Promise<Product | null> {
  if (!supabaseReady) return null;
  const rows = await requestJson<{ data: Product; source: ProductSource }[]>(
    `${URL}/rest/v1/products?code=eq.${encodeURIComponent(code)}&select=data,source`,
    { headers: headers(), timeoutMs: 6000 },
  );
  return rows[0] ? { ...rows[0].data, source: rows[0].source } : null;
}

/** Adında ya da markasında bütün kelimeler geçen ürünler. Tablo zaten okumaya açıktır; sunucuda değişiklik gerekmez. */
export async function dbSearch(words: string[]): Promise<Product[]> {
  if (!supabaseReady) return [];
  const rows = await requestJson<{ data: Product; source: ProductSource }[]>(
    `${URL}/rest/v1/products?select=data,source&order=name.asc&limit=60&and=${encodeURIComponent(nameFilter(words))}`,
    { headers: headers(), timeoutMs: 8000 },
  );
  return rows.map((r) => ({ ...r.data, source: r.source }));
}

/** Sunucuda tek sorguda hesaplanan alternatif adayları. */
export const dbAlternatives = async (code: string): Promise<Product[]> =>
  supabaseReady ? rpc<Product[]>('alternatives_for', { p_code: code }) : [];

export type ReportReason = 'nutrition' | 'ingredients' | 'identity';

export async function reportProduct(code: string, reason: ReportReason, device: string): Promise<void> {
  const accepted = supabaseReady && (await rpc<boolean>('report_product', { p_code: code, p_reason: reason, p_device: device }));
  if (!accepted) throw new Error('report-rejected');
}
