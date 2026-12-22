// Open Food Facts istemcisi. Veriler ODbL lisansıyla Open Food Facts katkıcılarına aittir.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { fromSal, quote, salUrl, type SalResponse } from '../../supabase/functions/_shared/sal.ts';
import { HttpError, lookup } from './lookup.ts';
import { dbProduct } from './supabase.ts';

const BASE = 'https://world.openfoodfacts.org';

export const PRODUCT_FIELDS = [
  'code',
  'product_name',
  'product_name_tr',
  'generic_name_tr',
  'brands',
  'quantity',
  'image_front_url',
  'image_front_small_url',
  'nutriscore_grade',
  'nutriscore_score',
  'nova_group',
  'nutriments',
  'additives_tags',
  'labels_tags',
  'allergens_tags',
  'traces_tags',
  'ingredients_analysis_tags',
  'ingredients_text_tr',
  'ingredients_text',
  'categories_tags',
  'countries_tags',
] as const;

export type { Nutriments, Product } from '../../supabase/functions/_shared/product.ts';
import type { Product } from '../../supabase/functions/_shared/product.ts';

const headers: Record<string, string> =
  Platform.OS === 'web' ? {} : { 'User-Agent': 'NevarApp/0.1 (gelistirme surumu)' };

async function getJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) throw new HttpError(res.status);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

/** Barkoda göre ürün getirir: Open Food Facts, kendi veritabanımız, arama servisi. Hiçbirinde yoksa null. */
export async function fetchProduct(barcode: string): Promise<Product | null> {
  const url = `${BASE}/api/v2/product/${encodeURIComponent(barcode)}.json?lc=tr&fields=${PRODUCT_FIELDS.join(',')}`;
  return lookup<Product>(
    async () => {
      const data = await getJson<{ status: number; product?: Product }>(url);
      return data.status === 1 && data.product ? { ...data.product, code: data.product.code || barcode } : null;
    },
    [
      () => dbProduct(barcode),
      async () => {
        const { hits } = await getJson<SalResponse>(salUrl(`code:${quote(barcode)}`, { pageSize: 1 }), 8000);
        const found = hits?.[0] && fromSal(hits[0]);
        return found?.code === barcode ? found : null;
      },
    ],
  );
}

// Arama için yalnızca puanlama ve kart için gereken alanlar: yanıt küçük ve hızlı olsun.
const SEARCH_FIELDS = 'code,product_name,product_name_tr,brands,image_front_small_url,selected_images,nutriscore_grade,additives,labels';
const searchCache = new Map<string, Promise<Product[]>>();
const DISK_PREFIX = 'etiket.search.v2:';
const DISK_TTL = 24 * 60 * 60 * 1000; // 1 gün

async function fromDisk(url: string): Promise<Product[] | null> {
  try {
    const raw = await AsyncStorage.getItem(DISK_PREFIX + url);
    if (!raw) return null;
    const { at, products } = JSON.parse(raw) as { at: number; products: Product[] };
    return Date.now() - at < DISK_TTL ? products : null;
  } catch {
    return null;
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Bir kategorideki ürünler, en çok okutulanlar önce. country verilirse yalnızca o ülkede satılanlar.
 * Open Food Facts'in yeni arama servisi (search-a-licious) kullanılır; zaman zaman yavaş olabilir:
 * sonuçlar cihazda 1 gün saklanır, başarısız istek bir kez tekrar denenir.
 */
export function searchCategory(categoryTag: string, country?: string): Promise<Product[]> {
  const q = `categories:${quote(categoryTag)}` + (country ? ` AND countries:${quote(country)}` : '');
  const url = salUrl(q, { sort: '-unique_scans_n', pageSize: 30, fields: SEARCH_FIELDS });
  let pending = searchCache.get(url);
  if (!pending) {
    const network = () =>
      getJson<SalResponse>(url, 20000)
        .catch(() => sleep(2500).then(() => getJson<SalResponse>(url, 20000)))
        .then((d) => {
          const products = (d.hits ?? []).map(fromSal).filter((p) => p.code);
          AsyncStorage.setItem(DISK_PREFIX + url, JSON.stringify({ at: Date.now(), products })).catch(() => {});
          return products;
        });
    pending = fromDisk(url).then((cached) => cached ?? network());
    pending.catch(() => searchCache.delete(url));
    searchCache.set(url, pending);
  }
  return pending;
}

export function displayName(p: Product): string {
  return p.product_name_tr || p.product_name || p.generic_name_tr || 'İsimsiz ürün';
}

export function displayBrand(p: Product): string | undefined {
  return p.brands?.split(',')[0]?.trim() || undefined;
}
