// Open Food Facts istemcisi. Veriler ODbL lisansıyla Open Food Facts katkıcılarına aittir.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { fromSal, quote, salUrl, type SalResponse } from '../../supabase/functions/_shared/sal.ts';
import { createDiskCache } from './diskCache.ts';
import { HttpError, requestJson } from './http.ts';
import type { Product } from './product.ts';

const PRODUCT_FIELDS = [
  'code', 'product_name', 'product_name_tr', 'generic_name_tr', 'brands', 'quantity', 'image_front_url', 'image_front_small_url',
  'nutriscore_grade', 'nutriments', 'additives_tags', 'labels_tags', 'allergens_tags', 'traces_tags', 'ingredients_analysis_tags',
  'ingredients_text_tr', 'ingredients_text', 'categories_tags', 'countries_tags',
].join(',');

const headers: Record<string, string> = Platform.OS === 'web' ? {} : { 'User-Agent': 'NevarApp/0.2 (gelistirme surumu)' };

export async function offProduct(barcode: string): Promise<Product | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?lc=tr&fields=${PRODUCT_FIELDS}`;
  try {
    const data = await requestJson<{ status: number; product?: Product }>(url, { headers, timeoutMs: 12_000 });
    return data?.status === 1 && data.product ? { ...data.product, code: barcode, source: 'off' } : null;
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) return null; // hata değil, kayıtlı değil
    throw e;
  }
}

/** Aynı veritabanının arama servisi: ürün servisi çalışmadığında yedek. */
export async function offSearchProduct(barcode: string): Promise<Product | null> {
  const { hits } = await requestJson<SalResponse>(salUrl(`code:${quote(barcode)}`, { pageSize: 1 }), { headers, timeoutMs: 8000 });
  const found = hits?.[0] && fromSal(hits[0]);
  return found?.code === barcode ? { ...found, source: 'off' } : null;
}

// Alternatifler için gereken alanlar: puan, kart ve kullanıcının profiliyle karşılaştırma.
const SEARCH_FIELDS = 'code,product_name,product_name_tr,brands,image_front_small_url,nutriscore_grade,additives,labels,allergens,traces,ingredients_analysis_tags,ingredients_text,ingredients_text_tr,categories';
const DAY = 24 * 60 * 60 * 1000;
const disk = createDiskCache<Product[]>(AsyncStorage, 'nevar.search.v3:', 30, DAY);
const inFlight = new Map<string, Promise<Product[]>>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Bir kategorideki ürünler, en çok okutulanlar önce. country verilirse yalnızca o ülkede satılanlar.
 * Servis zaman zaman yavaş: sonuçlar cihazda 1 gün saklanır, başarısız istek bir kez tekrarlanır.
 */
export function searchCategory(categoryTag: string, country?: string): Promise<Product[]> {
  const q = `categories:${quote(categoryTag)}` + (country ? ` AND countries:${quote(country)}` : '');
  const url = salUrl(q, { sort: '-unique_scans_n', pageSize: 30, fields: SEARCH_FIELDS });
  const running = inFlight.get(url);
  if (running) return running;

  const load = async () => {
    const cached = await disk.get(q);
    if (cached) return cached;
    const ask = () => requestJson<SalResponse>(url, { headers, timeoutMs: 20_000 });
    const { hits } = await ask().catch(() => wait(2500).then(ask));
    const products = (hits ?? []).map(fromSal).filter((p) => p.code);
    disk.put(q, products);
    return products;
  };
  const pending = load().finally(() => inFlight.delete(url));
  inFlight.set(url, pending);
  return pending;
}

/** Adında ya da markasında kelimeler geçen ürünler, en uygun olan önce. country verilirse yalnızca o ülkede satılanlar. */
export async function offSearchByName(words: string[], country?: string): Promise<Product[]> {
  const plainWords = words.map((w) => (/^(and|or|not)$/i.test(w) ? w.toLowerCase() : w)); // büyük harflileri sorgu işlecidir
  const q = [...plainWords, ...(country ? [`countries:${quote(country)}`] : [])].join(' AND ');
  const { hits } = await requestJson<SalResponse>(salUrl(q, { pageSize: 40, fields: `${SEARCH_FIELDS},quantity,nutriments` }), { headers, timeoutMs: 12_000 });
  return (hits ?? []).map((h): Product => ({ ...fromSal(h), source: 'off' }));
}
