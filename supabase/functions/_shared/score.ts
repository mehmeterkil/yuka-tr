// Puanlama yöntemi (sürüm 0.2). Uygulama ve Supabase fonksiyonları ortak kullanır;
// "Puan nasıl hesaplanır?" ekranında aynı haliyle yayınlanır. 100 üzerinden:
//   • Besin değeri: 60 puan (Nutri-Score sınıfı)
//   • Katkı maddeleri: 30 puan (her katkı, seviyesine göre puan düşürür)
//   • Organik: 10 puan (organik sertifikası varsa)
// Sınırlar: Nutri-Score E en fazla 24, D en fazla 49; yüksek seviyeli katkı varsa en fazla 49;
// içindekiler listesi bilinmiyorsa en fazla 74 (katkıları bilmeden "Çok iyi" denemez).
//
// 0.2'de değişenler: 2023 Nutri-Score eşikleri, içindekiler bilinmiyorsa 74 sınırı,
// tablomuzda olmayan katkıların "endişe yok" sayılmaması.
import { isSweetener, lookupAdditive, type Additive } from './additives.ts';
import { categoryOf, isFruitOil } from './category.ts';
import { nutriScoreGrade, type Grade } from './nutriscore.ts';
import { hasIngredients, stripLang, type Product } from './product.ts';

export const METHOD_VERSION = '0.2';

const NUTRI_POINTS: Record<Grade, number> = { a: 60, b: 47, c: 33, d: 18, e: 6 };
const ADDITIVE_PENALTY = { 0: 0, 1: 2, 2: 8, 3: 18 } as const;

export type Band = 'excellent' | 'good' | 'fair' | 'poor';
export type Cap = 'nutrition' | 'additive' | 'ingredients';

export type ScoreResult = {
  total: number | null; // null: besin verisi eksik, puan hesaplanamadı
  band: Band | null;
  grade: Grade | null; // kullanılan Nutri-Score sınıfı (hazır ya da hesaplanmış)
  nutrition: number | null;
  additives: number | null; // null: içindekiler listesi bilinmiyor
  organic: number;
  additiveList: Additive[];
  capped: Cap | null;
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

/** "en:organic", "en:eu-organic", "fr:ab-agriculture-biologique"... ama "biodegradable" değil. */
export const isOrganic = (p: Product) =>
  (p.labels_tags ?? []).some((l) => /(^|-)(organic|bio|organik|biologique)(-|$)/.test(stripLang(l)) && !/(^|-)(non|not)-/.test(stripLang(l)));

export function gradeOf(p: Product): Grade | null {
  const given = p.nutriscore_grade?.toLowerCase();
  if (given && /^[a-e]$/.test(given)) return given as Grade;
  const n = p.nutriments;
  const category = categoryOf(p);
  if (!n && category !== 'water') return null;
  return nutriScoreGrade({
    category,
    energyKcal: n?.['energy-kcal_100g'],
    fat: n?.fat_100g,
    saturatedFat: n?.['saturated-fat_100g'],
    sugars: n?.sugars_100g,
    salt: n?.salt_100g,
    fiber: n?.fiber_100g,
    proteins: n?.proteins_100g,
    fruitsVegetablesPercent: isFruitOil(p) ? 100 : undefined,
    sweetener: p.additives_tags?.some(isSweetener),
  });
}

function additivesOf(p: Product): Additive[] {
  const byCode = new Map((p.additives_tags ?? []).map(lookupAdditive).map((a) => [a.code, a]));
  // En yüksek seviye önce; değerlendirilmemişler, "endişe yok" olanlardan önce görünür.
  return [...byCode.values()].sort((a, b) => (b.level ?? 0.5) - (a.level ?? 0.5));
}

/** İçindekiler listesi biliniyor mu? Suyun listeye ihtiyacı yoktur. */
const listKnownFor = (p: Product) => hasIngredients(p) || categoryOf(p) === 'water';

export function scoreProduct(p: Product): ScoreResult {
  const grade = gradeOf(p);
  const additiveList = additivesOf(p);
  const listKnown = listKnownFor(p);
  const penalty = additiveList.reduce((sum, a) => sum + (a.level === null ? 0 : ADDITIVE_PENALTY[a.level]), 0);
  const additives = listKnown ? Math.max(0, 30 - penalty) : null;
  const organic = isOrganic(p) ? 10 : 0;
  const base = { grade, additives, organic, additiveList };
  if (grade === null) return { ...base, total: null, band: null, nutrition: null, capped: null };

  const caps: [Cap, number][] = [];
  if (grade === 'e') caps.push(['nutrition', 24]);
  if (grade === 'd') caps.push(['nutrition', 49]);
  if (additiveList.some((a) => a.level === 3)) caps.push(['additive', 49]);
  if (!listKnown) caps.push(['ingredients', 74]);

  const nutrition = NUTRI_POINTS[grade];
  let total = nutrition + (additives ?? 30) + organic;
  let capped: Cap | null = null;
  for (const [reason, max] of caps) if (total > max) { total = max; capped = reason; }
  return { ...base, total, band: bandFor(total), nutrition, capped };
}

/** Kayıt tam mı? Hem puanı hem içindekiler listesi olan kayıt, eksik olana tercih edilir. */
export const isComplete = (p: Product) => gradeOf(p) !== null && listKnownFor(p);
