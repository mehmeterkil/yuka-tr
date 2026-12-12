// Open Food Facts istemcisi. Veriler ODbL lisansıyla Open Food Facts katkıcılarına aittir.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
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

const headers: Record<string, string> =
  Platform.OS === 'web' ? {} : { 'User-Agent': 'EtiketApp/0.1 (gelistirme surumu)' };

async function getJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

/** Barkoda göre ürün getirir: önce Open Food Facts, yoksa kendi veritabanımız. Bulunamazsa null. */
export async function fetchProduct(barcode: string): Promise<Product | null> {
  const url = `${BASE}/api/v2/product/${encodeURIComponent(barcode)}.json?lc=tr&fields=${PRODUCT_FIELDS.join(',')}`;
  const data = await getJson<{ status: number; product?: Product }>(url);
  if (data.status !== 1 || !data.product) return dbProduct(barcode).catch(() => null);
  return { ...data.product, code: data.product.code || barcode };
}

// Arama için yalnızca puanlama ve kart için gereken alanlar: yanıt küçük ve hızlı olsun.
const SEARCH_FIELDS = 'code,product_name,product_name_tr,brands,image_front_small_url,nutriscore_grade,additives_tags,labels_tags';
const searchCache = new Map<string, Promise<Product[]>>();
const DISK_PREFIX = 'etiket.search.v1:';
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
 * Open Food Facts arama servisi dakikada ~10 istekle sınırlı ve zaman zaman yavaş:
 * sonuçlar cihazda 1 gün saklanır, başarısız istek bir kez tekrar denenir.
 */
export function searchCategory(categoryTag: string, country?: string): Promise<Product[]> {
  const url =
    `${BASE}/api/v2/search?categories_tags=${encodeURIComponent(categoryTag)}` +
    (country ? `&countries_tags=${country}` : '') +
    `&sort_by=unique_scans_n&page_size=30&fields=${SEARCH_FIELDS}`;
  let pending = searchCache.get(url);
  if (!pending) {
    const network = () =>
      getJson<{ products?: Product[] }>(url, 20000)
        .catch(() => sleep(2500).then(() => getJson<{ products?: Product[] }>(url, 20000)))
        .then((d) => {
          const products = d.products ?? [];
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
