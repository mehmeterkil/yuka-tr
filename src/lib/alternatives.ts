// Daha iyi alternatif bulma.
// Ürünün en özel 3 kategorisinde (ör. "kakaolu fındık kreması" → "fındık kreması" →
// "tatlı sürülebilirler") sırayla aranır. Önce Türkiye'de satılanlara, yetmezse
// tüm dünyaya bakılır. Alternatif sayılmak için puanın en az 10 puan yüksek ve
// bir üst bantta olması gerekir. Aynı ürünün farklı barkodları tek sayılır ve
// bir markadan en fazla 2 ürün gösterilir.
import type { Product } from './off.ts';
import { scoreProduct, type Band, type ScoreResult } from './score.ts';

export type Alternative = { product: Product; score: ScoreResult };
export type Search = (categoryTag: string, country?: string) => Promise<Product[]>;

const RANK: Record<Band, number> = { poor: 0, fair: 1, good: 2, excellent: 3 };
const MIN_GAIN = 10;
const WANT = 6;
const DEPTH = 3;
const PER_BRAND = 2;

// Aynı ürünün farklı barkodlu kayıtlarını (ör. "Coca-Cola Şekersiz" ve
// "Coca-Cola Zero Sugar Şekersiz 1 L") tek ürün saymak için anahtar.
// \b Türkçe harfleri tanımadığı için harf sınırı elle yazıldı.
const CH = 'a-z0-9çğıöşüâîû';
const word = (body: string) => new RegExp(`(^|[^${CH}])(${body})(?![${CH}])`, 'g');
const SPLIT = new RegExp(`[^${CH}]+`);
const SYNONYMS: [RegExp, string][] = [
  [word('zero|şekersiz|sekersiz|sugar[ -]?free|no sugar|sıfır şeker'), ' zero '],
  [word('sugar'), ' '],
];
const QUANTITY = word('\\d+([.,]\\d+)?\\s*(ml|cl|lt|l|gr|g|kg|adet|x)');

export function sameProductKey(p: Product): string {
  const brand = (p.brands?.split(',')[0] ?? '').toLocaleLowerCase('tr-TR').trim();
  let name = ` ${(p.product_name_tr || p.product_name || '').toLocaleLowerCase('tr-TR')} `;
  name = name.replace(QUANTITY, '$1 ');
  for (const [re, to] of SYNONYMS) name = name.replace(re, `$1${to}`);
  const brandWords = new Set(brand.split(SPLIT));
  const tokens = [...new Set(name.split(SPLIT).filter((t) => t && !brandWords.has(t)))].sort();
  return `${brand}|${tokens.join(' ')}`;
}

export function isBetter(candidate: ScoreResult, current: ScoreResult): boolean {
  if (candidate.total === null || candidate.band === null) return false;
  const base = current.total ?? 0;
  const baseRank = current.band ? RANK[current.band] : -1;
  return candidate.total >= base + MIN_GAIN && RANK[candidate.band] > baseRank;
}

/** Aday ürünlerden daha iyi olanları seçer; aynı ürünün kayıtlarını ve marka sınırını uygular. */
function makePicker(product: Product, current: ScoreResult) {
  const picked: Alternative[] = [];
  const seen = new Set<string>([product.code, sameProductKey(product)]);
  const perBrand = new Map<string, number>();
  const take = (products: Product[]) => {
    const better = products
      .filter((p) => p.code && !seen.has(p.code) && (p.product_name_tr || p.product_name))
      .map((p) => ({ product: p, score: scoreProduct(p) }))
      .filter((a) => isBetter(a.score, current))
      .sort((a, b) => (b.score.total ?? 0) - (a.score.total ?? 0));
    for (const a of better) {
      const key = sameProductKey(a.product);
      const brand = key.split('|')[0];
      if (seen.has(a.product.code) || seen.has(key) || (brand && (perBrand.get(brand) ?? 0) >= PER_BRAND)) continue;
      seen.add(a.product.code).add(key);
      perBrand.set(brand, (perBrand.get(brand) ?? 0) + 1);
      picked.push(a);
    }
  };
  return { picked, take };
}

/**
 * Önce kendi sunucumuz (varsa): tek istekte hazır adaylar. Yeterli değilse Open Food Facts araması.
 * onProgress: her adımdan sonra o ana kadar bulunanlarla çağrılır, ekran sonuçları beklemeden gösterir.
 */
export async function findAlternatives(
  product: Product,
  current: ScoreResult,
  search: Search,
  onProgress?: (found: Alternative[]) => void,
  fromServer?: (code: string) => Promise<Product[]>,
): Promise<Alternative[]> {
  const { picked, take } = makePicker(product, current);

  if (fromServer) {
    try {
      take(await fromServer(product.code));
      if (picked.length >= 3) return picked.slice(0, WANT);
      if (picked.length) onProgress?.(picked.slice(0, WANT));
    } catch {
      // sunucuya ulaşılamazsa Open Food Facts ile devam
    }
  }

  const categories = (product.categories_tags ?? []).slice(-DEPTH).reverse(); // en özelden genele
  if (!categories.length) return picked;

  let anyOk = false;
  // Bir ülke için 3 kategori aynı anda istenir ama sonuçlar en özel kategoriden
  // başlayarak sırayla işlenir. Türkiye'de yeterli öneri varsa dünya aramasına
  // hiç geçilmez (arama servisi dakikada ~10 istekle sınırlı). Tek bir isteğin
  // hatası bölümü düşürmez.
  outer: for (const country of ['en:turkey', undefined]) {
    if (picked.length >= WANT) break;
    const pending = categories.map((c) => search(c, country));
    pending.forEach((p) => p.catch(() => {}));
    for (const request of pending) {
      if (picked.length >= WANT) break outer;
      try {
        take(await request);
        anyOk = true;
        if (picked.length) onProgress?.(picked.slice(0, WANT));
      } catch {
        // sıradaki kategoriyle devam
      }
    }
  }
  if (!anyOk && !picked.length) throw new Error('search-failed');
  return picked.slice(0, WANT);
}
