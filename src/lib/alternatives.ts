// Daha iyi alternatif bulma.
// Ürünün en özel 3 kategorisinde (ör. "kakaolu fındık kreması" → "fındık kreması" →
// "tatlı sürülebilirler") sırayla aranır. Önce Türkiye'de satılanlara, yetmezse
// tüm dünyaya bakılır. Alternatif sayılmak için puanın en az 10 puan yüksek ve
// bir üst bantta olması gerekir.
import type { Product } from './off.ts';
import { scoreProduct, type Band, type ScoreResult } from './score.ts';

export type Alternative = { product: Product; score: ScoreResult };
export type Search = (categoryTag: string, country?: string) => Promise<Product[]>;

const RANK: Record<Band, number> = { poor: 0, fair: 1, good: 2, excellent: 3 };
const MIN_GAIN = 10;
const WANT = 6;
const DEPTH = 3;

export function isBetter(candidate: ScoreResult, current: ScoreResult): boolean {
  if (candidate.total === null || candidate.band === null) return false;
  const base = current.total ?? 0;
  const baseRank = current.band ? RANK[current.band] : -1;
  return candidate.total >= base + MIN_GAIN && RANK[candidate.band] > baseRank;
}

export async function findAlternatives(product: Product, current: ScoreResult, search: Search): Promise<Alternative[]> {
  const categories = (product.categories_tags ?? []).slice(-DEPTH).reverse(); // en özelden genele
  if (!categories.length) return [];

  const picked: Alternative[] = [];
  let anyOk = false;
  const seen = new Set<string>([product.code]);
  const take = (lists: PromiseSettledResult<Product[]>[]) => {
    lists.forEach((res) => {
      if (res.status !== 'fulfilled') return;
      anyOk = true;
      const better = res.value
        .filter((p) => p.code && !seen.has(p.code) && (p.product_name_tr || p.product_name))
        .map((p) => ({ product: p, score: scoreProduct(p) }))
        .filter((a) => isBetter(a.score, current))
        .sort((a, b) => (b.score.total ?? 0) - (a.score.total ?? 0));
      for (const a of better) {
        if (seen.has(a.product.code)) continue;
        seen.add(a.product.code);
        picked.push(a);
      }
    });
  };

  take(await Promise.allSettled(categories.map((c) => search(c, 'en:turkey'))));
  if (picked.length < WANT) take(await Promise.allSettled(categories.map((c) => search(c))));
  if (!anyOk) throw new Error('search-failed');
  return picked.slice(0, WANT);
}
