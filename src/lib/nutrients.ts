// Besin seviyeleri: İngiltere Gıda Standartları Ajansı (FSA) ön yüz etiketi eşikleri.
// İçeceklerin eşikleri yiyeceklerin yarısıdır, çünkü bir seferde daha çok tüketilir.
import { isDrink, type Nutriments, type Product } from './product.ts';

export type NutrientKey = 'fat_100g' | 'saturated-fat_100g' | 'sugars_100g' | 'salt_100g';
export type Level = 'low' | 'medium' | 'high';

type Limits = [low: number, high: number];
const FOOD: Record<NutrientKey, Limits> = { fat_100g: [3, 17.5], 'saturated-fat_100g': [1.5, 5], sugars_100g: [5, 22.5], salt_100g: [0.3, 1.5] };
const DRINK: Record<NutrientKey, Limits> = { fat_100g: [1.5, 8.75], 'saturated-fat_100g': [0.75, 2.5], sugars_100g: [2.5, 11.25], salt_100g: [0.3, 0.75] };
// 150 ml'den büyük porsiyonda 13,5 g'ı geçen şeker "yüksek" sayılır (aynı FSA rehberi).
const GLASS_ML = 250;
const SUGAR_PER_PORTION = 13.5;

export const LABELS: Record<NutrientKey, string> = {
  fat_100g: 'Yağ', 'saturated-fat_100g': 'Doymuş yağ', sugars_100g: 'Şeker', salt_100g: 'Tuz',
};

export const nutrient = (p: Product, key: keyof Nutriments): number | null => {
  const v = p.nutriments?.[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
};

export const perGlass = (value: number) => (value * GLASS_ML) / 100;

export function levelOf(p: Product, key: NutrientKey): Level | null {
  const v = nutrient(p, key);
  if (v === null) return null;
  const drink = isDrink(p);
  const [low, high] = (drink ? DRINK : FOOD)[key];
  if (v > high || (drink && key === 'sugars_100g' && perGlass(v) > SUGAR_PER_PORTION)) return 'high';
  return v <= low ? 'low' : 'medium';
}

export const formatNumber = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
