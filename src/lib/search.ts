// İsimle ürün arama: ücretsiz, kayıtsız. Telefondaki geçmiş, kendi veritabanımız ve Open Food
// Facts aynı anda aranır. Ağ çağrıları dışarıdan verilir, böylece test edilebilir.
import { describeFailure, type Failure } from './http.ts';
import { fold } from './ingredients.ts';
import { displayBrand, displayName, isPreliminary, type Product } from './product.ts';
import { scoreProduct } from './score.ts';

export type Hit = { code: string; name: string; brand?: string; quantity?: string; total: number | null; preliminary?: boolean };
export type Found = { hits: Hit[]; failure: Failure | null };
export type Sources = {
  /** Telefondaki geçmiş; internet olmadan da aranır. */
  local: () => Promise<Hit[]>;
  /** Ağdaki kaynaklar. */
  remote: ((words: string[]) => Promise<Product[]>)[];
  /** Hiçbirinde yoksa: Türkiye'de satıldığı işaretlenmemiş kayıtlar. */
  wider: (words: string[]) => Promise<Product[]>;
};

const MAX_HITS = 60;
const PLAIN: Record<string, string> = { ç: 'c', ğ: 'g', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
/** "ÇİKOLATA", "çikolata" ve "cikolata" aynı sayılır. */
export const plain = (s: string) => fold(s).replace(/[çğöşüâîû]/g, (c) => PLAIN[c]);

/** Aranacak kelimeler, yazıldığı gibi; harf ve rakam dışındakiler atılır. Tek harflik sorgu aranmaz. */
export function searchWords(query: string): string[] {
  const words = [...new Set(query.normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean))].slice(0, 6);
  return words.join('').length < 2 ? [] : words;
}

/** Küçük sayı daha iyi eşleşme; null: aranan kelimelerin hepsi adda ya da markada geçmiyor. */
function rank(haystack: string, name: string, words: string[]): number | null {
  const all = (before: string) => words.every((w) => new RegExp(before + w).test(haystack));
  if (!all('')) return null;
  if (new RegExp(`^${words.join(' ')}`).test(name)) return 0;
  return all('(^| )') ? 1 : 2;
}

/** Yalnızca adında ya da markasında bütün kelimeler geçenler, en iyi eşleşen önce. */
function matching<T>(items: T[], words: string[], textOf: (item: T) => { name: string; rest: string }): T[] {
  const wanted = words.map((w) => plain(w).replace(/k$/, '[kg]')); // fıstık → fıstığı
  const tidy = (s: string) => plain(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return items
    .map((item) => {
      const { name, rest } = textOf(item);
      return { item, rank: rank(tidy(`${name} ${rest}`), tidy(name), wanted) };
    })
    .filter((x): x is { item: T; rank: number } => x.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.item);
}

const toHit = (p: Product): Hit => ({
  code: p.code,
  name: displayName(p),
  brand: displayBrand(p),
  quantity: p.quantity,
  total: scoreProduct(p).total,
  preliminary: isPreliminary(p),
});

/**
 * onProgress: her kaynak yanıt verdikçe çağrılır. Yeni sonuçlar listenin sonuna eklenir;
 * kullanıcı tam dokunurken satırlar yer değiştirmesin.
 * failure: en az bir kaynak yanıt vermedi, liste eksik olabilir. Hem liste boş hem failure
 * doluysa "bulunamadı" denemez.
 */
export async function searchProducts(words: string[], sources: Sources, onProgress?: (hits: Hit[]) => void): Promise<Found> {
  const hits = new Map<string, Hit>();
  const onPhone = new Set<string>();
  const failures: Failure[] = [];
  const list = () => [...hits.values()].slice(0, MAX_HITS);

  const add = (products: Product[]) => {
    const named = products.filter((p) => p.code && (p.product_name_tr || p.product_name || p.generic_name_tr));
    const textOf = (p: Product) => ({ name: displayName(p), rest: [p.product_name, p.generic_name_tr, p.brands].filter(Boolean).join(' ') });
    for (const hit of matching(named, words, textOf).map(toHit)) {
      const old = hits.get(hit.code);
      // Aynı barkod iki kaynakta varsa ve biri etiketten okunmuşsa "ön okuma" işareti kaybolmaz.
      if (old && !onPhone.delete(hit.code)) hits.set(hit.code, { ...old, total: old.total ?? hit.total, preliminary: old.preliminary || hit.preliminary });
      else hits.set(hit.code, hit);
    }
    if (hits.size) onProgress?.(list());
  };
  const ask = async (source: (words: string[]) => Promise<Product[]>) => {
    try {
      add(await source(words));
    } catch (e) {
      failures.push(describeFailure(e));
    }
  };

  for (const h of matching(await sources.local(), words, (i) => ({ name: i.name, rest: i.brand ?? '' }))) {
    hits.set(h.code, h);
    onPhone.add(h.code);
  }
  if (hits.size) onProgress?.(list());

  await Promise.all(sources.remote.map(ask));
  if (!hits.size && !failures.length) await ask(sources.wider);

  // Biri yanıt verdiyse internet vardır; "internet yok" yalnızca hiçbirine ulaşılamadıysa söylenir.
  const reached = failures.length < sources.remote.length;
  const failure = failures.find((f) => f.kind !== 'offline') ?? (reached && failures.length ? { kind: 'timeout' as const } : failures[0]) ?? null;
  return { hits: list(), failure };
}
