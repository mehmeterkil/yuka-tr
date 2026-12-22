// Nutri-Score hesabı, 2023 algoritması (Open Food Facts'in de kullandığı güncel sürüm).
// Yalnızca hazır sınıfı olmayan ürünlerde kullanılır: etiketten okunanlar ve
// Open Food Facts'te sınıfı hesaplanmamış olanlar.
// Eşikler: Nutri-Score Bilimsel Komitesi 2022/2023 raporları ve Santé publique France kuralları.
// Meyve-sebze oranı etikette çoğu zaman yazmadığı için 0 kabul edilir; sonuç gerçek
// sınıftan biraz kötü çıkabilir.

export type FoodCategory = 'water' | 'beverage' | 'fat' | 'cheese' | 'redMeat' | 'general';
export type Grade = 'a' | 'b' | 'c' | 'd' | 'e';

export type NutrientsPer100g = {
  energyKcal?: number;
  fat?: number;
  saturatedFat?: number;
  sugars?: number;
  salt?: number;
  fiber?: number;
  proteins?: number;
  fruitsVegetablesPercent?: number;
  /** Aspartam, sükraloz, stevia gibi enerjisiz tatlandırıcı; yalnızca içeceklerde puan düşürür. */
  sweetener?: boolean;
  category?: FoodCategory;
};

const steps = (step: number, count: number) => Array.from({ length: count }, (_, i) => +(step * (i + 1)).toFixed(3));
const points = (value: number, thresholds: number[]) => thresholds.filter((t) => value > t).length;

const ENERGY_KJ = steps(335, 10);
const SUGARS = [3.4, 6.8, 10, 14, 17, 20, 24, 27, 31, 34, 37, 41, 44, 48, 51];
const SAT_FAT = steps(1, 10);
const SALT = steps(0.2, 20);
const FIBER = [3, 4.1, 5.2, 6.3, 7.4];
const PROTEIN = [2.4, 4.8, 7.2, 9.6, 12, 14, 17];

const DRINK_ENERGY_KJ = [30, 90, 150, 210, 240, 270, 300, 330, 360, 390];
const DRINK_SUGARS = [0.5, 2, 3.5, 5, 6, 7, 8, 9, 10, 11];
const DRINK_PROTEIN = [1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3];

const FAT_SAT_ENERGY_KJ = steps(120, 10);
const FAT_SAT_RATIO = [10, 16, 22, 28, 34, 40, 46, 52, 58, 64];

const grade = (score: number, [a, b, c, d]: [number, number, number, number]): Grade =>
  score <= a ? 'a' : score <= b ? 'b' : score <= c ? 'c' : score <= d ? 'd' : 'e';

const fruitPoints = (percent: number, [some, more, most]: [number, number, number]) =>
  percent > 80 ? most : percent > 60 ? more : percent > 40 ? some : 0;

const known = (v: number | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

/** Gerekli değerlerden (enerji, şeker, doymuş yağ, tuz) biri eksikse null döner; tahmin edilmez. */
export function nutriScoreGrade(n: NutrientsPer100g): Grade | null {
  const { energyKcal, sugars, saturatedFat, salt, category = 'general' } = n;
  if (category === 'water') return 'a';
  if (!known(energyKcal) || !known(sugars) || !known(saturatedFat) || !known(salt)) return null;

  const energyKj = energyKcal * 4.184;
  const fruit = n.fruitsVegetablesPercent ?? 0;
  const fiber = points(n.fiber ?? 0, FIBER);
  const proteins = n.proteins ?? 0;

  if (category === 'beverage') {
    const negative = points(energyKj, DRINK_ENERGY_KJ) + points(sugars, DRINK_SUGARS) + points(saturatedFat, SAT_FAT) +
      points(salt, SALT) + (n.sweetener ? 4 : 0);
    const score = negative - points(proteins, DRINK_PROTEIN) - fiber - fruitPoints(fruit, [2, 4, 6]);
    return grade(score, [-Infinity, 2, 6, 9]); // A sınıfı içeceklerde yalnızca suya verilir
  }

  if (category === 'fat') {
    if (!known(n.fat)) return null;
    // Oran eşiklerinde sınır değer üst basamağa girer (%10 → 1 puan).
    const ratio = n.fat > 0 ? (saturatedFat / n.fat) * 100 : 0;
    const negative = points(saturatedFat * 37, FAT_SAT_ENERGY_KJ) + points(sugars, SUGARS) + points(salt, SALT) +
      FAT_SAT_RATIO.filter((t) => ratio >= t).length;
    const protein = negative >= 7 ? 0 : points(proteins, PROTEIN);
    return grade(negative - protein - fiber - fruitPoints(fruit, [1, 2, 5]), [-6, 2, 10, 18]);
  }

  const negative = points(energyKj, ENERGY_KJ) + points(sugars, SUGARS) + points(saturatedFat, SAT_FAT) + points(salt, SALT);
  const protein = negative >= 11 && category !== 'cheese' ? 0 : Math.min(points(proteins, PROTEIN), category === 'redMeat' ? 2 : 7);
  return grade(negative - protein - fiber - fruitPoints(fruit, [1, 2, 5]), [0, 2, 10, 18]);
}
