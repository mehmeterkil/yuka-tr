// Nutri-Score hesabı (2017 genel gıda algoritması), 100 g için besin değerlerinden.
// Open Food Facts'te sınıfı olmayan ürünler ve etiketten okunan ürünler için kullanılır.
// Meyve-sebze oranı etikette çoğu zaman yazmadığı için 0 kabul edilir; bu yüzden sonuç
// gerçek Nutri-Score'dan biraz kötü çıkabilir. İçecekler için ayrı algoritma uygulanmaz.
// Hem uygulama hem Supabase fonksiyonu bu dosyayı kullanır; bağımlılığı yoktur.

export type NutrientsPer100g = {
  energyKcal?: number;
  sugars?: number;
  saturatedFat?: number;
  salt?: number;
  fiber?: number;
  proteins?: number;
  fruitsVegetablesPercent?: number;
};

const points = (value: number, thresholds: number[]) => thresholds.filter((t) => value > t).length;

const ENERGY_KJ = [335, 670, 1005, 1340, 1675, 2010, 2345, 2680, 3015, 3350];
const SUGARS = [4.5, 9, 13.5, 18, 22.5, 27, 31, 36, 40, 45];
const SAT_FAT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const SODIUM_MG = [90, 180, 270, 360, 450, 540, 630, 720, 810, 900];
const FIBER = [0.9, 1.9, 2.8, 3.7, 4.7];
const PROTEIN = [1.6, 3.2, 4.8, 6.4, 8.0];

/** Gerekli dört değerden (enerji, şeker, doymuş yağ, tuz) biri eksikse null döner. */
export function nutriScoreGrade(n: NutrientsPer100g): 'a' | 'b' | 'c' | 'd' | 'e' | null {
  const { energyKcal, sugars, saturatedFat, salt } = n;
  if ([energyKcal, sugars, saturatedFat, salt].some((v) => typeof v !== 'number')) return null;

  const negative =
    points(energyKcal! * 4.184, ENERGY_KJ) +
    points(sugars!, SUGARS) +
    points(saturatedFat!, SAT_FAT) +
    points((salt! / 2.5) * 1000, SODIUM_MG);

  const fv = n.fruitsVegetablesPercent ?? 0;
  const fruit = fv > 80 ? 5 : fv > 60 ? 2 : fv > 40 ? 1 : 0;
  const fiber = points(n.fiber ?? 0, FIBER);
  const protein = negative >= 11 && fruit < 5 ? 0 : points(n.proteins ?? 0, PROTEIN);

  const score = negative - (fruit + fiber + protein);
  if (score <= -1) return 'a';
  if (score <= 2) return 'b';
  if (score <= 10) return 'c';
  if (score <= 18) return 'd';
  return 'e';
}
