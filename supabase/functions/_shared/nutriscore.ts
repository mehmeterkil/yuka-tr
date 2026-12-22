// Nutri-Score hesabı (2017 algoritması; içeceklerin kendi eşikleri var), 100 g için besin değerlerinden.
// Open Food Facts'te sınıfı olmayan ürünler ve etiketten okunan ürünler için kullanılır.
// Meyve-sebze oranı etikette çoğu zaman yazmadığı için 0 kabul edilir; bu yüzden sonuç
// gerçek Nutri-Score'dan biraz kötü çıkabilir.
// Hem uygulama hem Supabase fonksiyonu bu dosyayı kullanır; bağımlılığı yoktur.

export type NutrientsPer100g = {
  energyKcal?: number;
  sugars?: number;
  saturatedFat?: number;
  salt?: number;
  fiber?: number;
  proteins?: number;
  fruitsVegetablesPercent?: number;
  /** Su, gazlı içecek, meyve suyu, limonata... Süt gibi süt ağırlıklı içecekler genel gıda sayılır. */
  beverage?: boolean;
};

const points = (value: number, thresholds: number[]) => thresholds.filter((t) => value > t).length;

const ENERGY_KJ = [335, 670, 1005, 1340, 1675, 2010, 2345, 2680, 3015, 3350];
const SUGARS = [4.5, 9, 13.5, 18, 22.5, 27, 31, 36, 40, 45];
const DRINK_ENERGY_KJ = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270];
const DRINK_SUGARS = [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13.5];
const SAT_FAT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const SODIUM_MG = [90, 180, 270, 360, 450, 540, 630, 720, 810, 900];
const FIBER = [0.9, 1.9, 2.8, 3.7, 4.7];
const PROTEIN = [1.6, 3.2, 4.8, 6.4, 8.0];

/** Gerekli dört değerden (enerji, şeker, doymuş yağ, tuz) biri eksikse null döner. */
export function nutriScoreGrade(n: NutrientsPer100g): 'a' | 'b' | 'c' | 'd' | 'e' | null {
  const { energyKcal, sugars, saturatedFat, salt } = n;
  if ([energyKcal, sugars, saturatedFat, salt].some((v) => typeof v !== 'number')) return null;

  const negative =
    points(energyKcal! * 4.184, n.beverage ? DRINK_ENERGY_KJ : ENERGY_KJ) +
    points(sugars!, n.beverage ? DRINK_SUGARS : SUGARS) +
    points(saturatedFat!, SAT_FAT) +
    points((salt! / 2.5) * 1000, SODIUM_MG);

  const fv = n.fruitsVegetablesPercent ?? 0;
  const fruit = (fv > 80 ? 5 : fv > 60 ? 2 : fv > 40 ? 1 : 0) * (n.beverage ? 2 : 1);
  const fiber = points(n.fiber ?? 0, FIBER);
  const protein = negative >= 11 && fv <= 80 ? 0 : points(n.proteins ?? 0, PROTEIN);

  const score = negative - (fruit + fiber + protein);
  if (n.beverage) {
    // A sınıfı içeceklerde yalnızca suya verilir; suyu değerlerinden ayırt edemeyiz.
    if (score <= 1) return 'b';
    if (score <= 5) return 'c';
    if (score <= 9) return 'd';
    return 'e';
  }
  if (score <= -1) return 'a';
  if (score <= 2) return 'b';
  if (score <= 10) return 'c';
  if (score <= 18) return 'd';
  return 'e';
}
