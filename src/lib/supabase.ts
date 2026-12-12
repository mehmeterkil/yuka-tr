// Kendi sunucumuz (Supabase). Adres ve herkese açık anahtar .env dosyasından gelir.
// Ayarlanmamışsa uygulama yalnızca Open Food Facts ile çalışır.
import type { Product } from './off.ts';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseReady = !!(URL && KEY);
export const functionUrl = (name: string) => (supabaseReady ? `${URL}/functions/v1/${name}` : undefined);
export const authHeaders = (): Record<string, string> => (KEY ? { apikey: KEY, Authorization: `Bearer ${KEY}` } : {});

async function rest<T>(path: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${URL}/rest/v1/${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { ...authHeaders(), 'Content-Type': 'application/json', ...init?.headers },
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

/** Veritabanımızdaki ürün (Open Food Facts'te olmayan, etiketten okunmuş ürünler dahil). */
export async function dbProduct(code: string): Promise<Product | null> {
  if (!supabaseReady) return null;
  const rows = await rest<{ data: Product }[]>(`products?code=eq.${encodeURIComponent(code)}&select=data`);
  return rows[0]?.data ?? null;
}

/** Sunucuda tek sorguda hesaplanan alternatif adayları. */
export async function dbAlternatives(code: string): Promise<Product[]> {
  if (!supabaseReady) return [];
  return rest<Product[]>('rpc/alternatives_for', { method: 'POST', body: JSON.stringify({ p_code: code }) });
}
