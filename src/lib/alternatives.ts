// Daha iyi alternatif bulma.
// Ürünün en özel 3 kategorisinde (ör. "kakaolu fındık kreması" → "fındık kreması" →
// "tatlı sürülebilirler") sırayla aranır. Önce Türkiye'de satılanlara, yetmezse tüm
// dünyaya bakılır. Alternatif sayılmak için puanın en az 10 puan yüksek ve bir üst bantta
// olması gerekir. Kullanıcının profiline uymayan ürün önerilmez. Aynı ürünün farklı
// barkodları tek sayılır ve bir markadan en fazla 2 ürün gösterilir.
import type { Product } from './product.ts';
import { EMPTY_PROFILE, suits, type Profile } from './profile.ts';
import { scoreProduct, type Band, type ScoreResult } from './score.ts';

export type Alternative = { product: Product; score: ScoreResult };
export type Search = (categoryTag: string, country?: string) => Promise<Product[]>;

const RANK: Record<Band, number> = { poor: 0, fair: 1, good: 2, excellent: 3 };
const MIN_GAIN = 10;
const MIN_FOR_UNKNOWN = 50; // puanı bilinmeyen üründe yalnızca "İyi" ve üstü önerilir
const WANT = 6;
const ENOUGH_FROM_SERVER = 3;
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
  if (current.total === null || current.band === null) return candidate.total >= MIN_FOR_UNKNOWN;
  return candidate.total >= current.total + MIN_GAIN && RANK[candidate.band] > RANK[current.band];
}

/** Aday ürünlerden uygun ve daha iyi olanları biriktirir. */
function createPicker(product: Product, current: ScoreResult, profile: Profile) {
  const picked: Alternative[] = [];
  const seen = new Set<string>([product.code, sameProductKey(product)]);
  const perBrand = new Map<string, number>();
  return {
    picked,
    take(products: Product[]) {
      const better = products
        .filter((p) => p.code && (p.product_name_tr || p.product_name))
        .map((p) => ({ product: p, score: scoreProduct(p) }))
        .filter((a) => isBetter(a.score, current) && suits(a.product, profile))
        .sort((a, b) => (b.score.total ?? 0) - (a.score.total ?? 0));
      for (const a of better) {
        const key = sameProductKey(a.product);
        const brand = key.split('|')[0];
        const fromBrand = perBrand.get(brand) ?? 0;
        if (picked.length >= WANT || seen.has(a.product.code) || seen.has(key) || (brand && fromBrand >= PER_BRAND)) continue;
        seen.add(a.product.code).add(key);
        perBrand.set(brand, fromBrand + 1);
        picked.push(a);
      }
    },
  };
}

type Options = {
  profile?: Profile;
  /** Kendi sunucumuz: tek istekte hazır adaylar. Yeterliyse Open Food Facts'e hiç sorulmaz. */
  fromServer?: (code: string) => Promise<Product[]>;
  /** Her adımdan sonra o ana kadar bulunanlar; ekran sonuçları beklemeden gösterir. */
  onProgress?: (found: Alternative[]) => void;
};

export async function findAlternatives(product: Product, current: ScoreResult, search: Search, options: Options = {}): Promise<Alternative[]> {
  const { profile = EMPTY_PROFILE, fromServer, onProgress } = options;
  const { picked, take } = createPicker(product, current, profile);
  const report = () => { if (picked.length) onProgress?.([...picked]); };
  let answered = false;

  if (fromServer) {
    try {
      take(await fromServer(product.code));
      if (picked.length >= ENOUGH_FROM_SERVER) return picked;
      report();
    } catch {
      // sunucuya ulaşılamazsa Open Food Facts ile devam
    }
  }

  // Bir ülke için 3 kategori aynı anda istenir ama sonuçlar en özel kategoriden başlayarak
  // işlenir. Türkiye'de yeterli öneri varsa dünya aramasına geçilmez (servis dakikada ~10
  // istekle sınırlı). Tek bir isteğin hatası bölümü düşürmez.
  const categories = (product.categories_tags ?? []).slice(-DEPTH).reverse();
  for (const country of categories.length ? ['en:turkey', undefined] : []) {
    const pending = categories.map((c) => search(c, country).catch(() => null));
    for (const request of pending) {
      const products = await request;
      if (!products) continue;
      answered = true;
      take(products);
      report();
      if (picked.length >= WANT) return picked;
    }
  }
  if (categories.length && !answered && !picked.length) throw new Error('search-failed');
  return picked;
}
