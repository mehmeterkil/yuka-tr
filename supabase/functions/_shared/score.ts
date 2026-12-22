// Puanlama yöntemi (sürüm 0.1). Uygulama ve Supabase fonksiyonları ortak kullanır. Uygulama içinde "Puan nasıl hesaplanır" ekranında
// aynı haliyle yayınlanır. 100 üzerinden:
//   • Besin değeri: 60 puan (Nutri-Score sınıfı)
//   • Katkı maddeleri: 30 puan (her katkı, risk seviyesine göre puan düşürür)
//   • Organik: 10 puan (organik sertifikası varsa)
// Sınırlar: yüksek seviyeli bir katkı varsa toplam en fazla 49; Nutri-Score D olan
// ürünlerde en fazla 49, E olanlarda en fazla 24 olabilir. Böylece besin değeri zayıf
// bir ürün, katkısız olsa bile yüksek puan alamaz.
import { lookupAdditive, type Additive } from './additives.ts';
import type { Product } from './product.ts';
import { nutriScoreGrade } from './nutriscore.ts';

export const METHOD_VERSION = '0.1';

const NUTRI_POINTS: Record<string, number> = { a: 60, b: 47, c: 33, d: 18, e: 6 };
const ADDITIVE_PENALTY = { 0: 0, 1: 2, 2: 8, 3: 18 } as const;
const HIGH_RISK_CAP = 49;
const GRADE_CAP: Record<string, number> = { d: 49, e: 24 };

export type Band = 'excellent' | 'good' | 'fair' | 'poor';

export type ScoreResult = {
  total: number | null; // null: besin verisi eksik, puan hesaplanamadı
  band: Band | null;
  nutrition: number | null;
  additives: number;
  organic: number;
  additiveList: Additive[];
  capped: 'additive' | 'nutrition' | null;
  isOrganic: boolean;
};

export const BAND_LABEL: Record<Band, string> = {
  excellent: 'Çok iyi',
  good: 'İyi',
  fair: 'Orta',
  poor: 'Sınırlı tüket',
};

export function bandFor(total: number): Band {
  if (total >= 75) return 'excellent';
  if (total >= 50) return 'good';
  if (total >= 25) return 'fair';
  return 'poor';
}

export function isOrganic(p: Product): boolean {
  const labels = p.labels_tags ?? [];
  return labels.some((l) => /(^|:)(organic|eu-organic|bio|organik|tr-organik)/.test(l));
}

export function scoreProduct(p: Product): ScoreResult {
  // Sınıf yoksa (OFF'ta hesaplanmamış ya da etiketten okunmuş ürün) besin değerlerinden hesaplanır.
  const grade = p.nutriscore_grade?.toLowerCase().match(/^[a-e]$/) ? p.nutriscore_grade.toLowerCase() : estimateGrade(p);
  const nutrition = grade && grade in NUTRI_POINTS ? NUTRI_POINTS[grade] : null;

  const seen = new Set<string>();
  const additiveList: Additive[] = [];
  for (const tag of p.additives_tags ?? []) {
    const a = lookupAdditive(tag);
    if (seen.has(a.code)) continue;
    seen.add(a.code);
    additiveList.push(a);
  }
  additiveList.sort((x, y) => y.level - x.level);

  const penalty = additiveList.reduce((sum, a) => sum + ADDITIVE_PENALTY[a.level], 0);
  const additives = Math.max(0, 30 - penalty);
  const organic = isOrganic(p) ? 10 : 0;

  if (nutrition === null) {
    return { total: null, band: null, nutrition, additives, organic, additiveList, capped: null, isOrganic: organic > 0 };
  }

  let total = nutrition + additives + organic;
  let capped: ScoreResult['capped'] = null;
  const gradeCap = GRADE_CAP[grade!];
  if (gradeCap !== undefined && total > gradeCap) {
    total = gradeCap;
    capped = 'nutrition';
  }
  if (additiveList.some((a) => a.level === 3) && total > HIGH_RISK_CAP) {
    total = HIGH_RISK_CAP;
    capped = 'additive';
  }

  return { total, band: bandFor(total), nutrition, additives, organic, additiveList, capped, isOrganic: organic > 0 };
}

/** Süt ve süt ağırlıklı içecekler Nutri-Score'da genel gıda sayılır. */
function isBeverage(p: Product): boolean {
  const c = p.categories_tags ?? [];
  return c.includes('en:beverages') && !c.includes('en:dairies') && !c.includes('en:milks');
}

function estimateGrade(p: Product): string | undefined {
  const n = p.nutriments;
  if (!n) return undefined;
  return nutriScoreGrade({
    energyKcal: n['energy-kcal_100g'],
    sugars: n.sugars_100g,
    saturatedFat: n['saturated-fat_100g'],
    salt: n.salt_100g,
    fiber: n.fiber_100g,
    proteins: n.proteins_100g,
    beverage: isBeverage(p),
  }) ?? undefined;
}
