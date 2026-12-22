// Ürünün Nutri-Score grubu: içecek, yağ ve kuruyemiş, peynir, kırmızı et ya da genel gıda.
import type { FoodCategory } from './nutriscore.ts';
import { stripLang, type Product } from './product.ts';

// Suyla hazırlanan toz ve yapraklar içecek kategorisinde dursa da 100 gramı içecek değildir.
const DRY = ['dehydrated-beverages', 'instant-beverages', 'coffees', 'teas', 'tea-bags', 'cocoa-and-chocolate-powders'];
const DRINKS = ['beverages', 'milks', 'dairy-drinks', 'fermented-milk-drinks', 'plant-based-milk-alternatives', 'plant-milks'];
const FATS = ['fats', 'vegetable-oils', 'olive-oils', 'vegetable-fats', 'animal-fats', 'butters', 'margarines', 'nuts', 'seeds'];
const RED_MEATS = ['beef', 'beef-meat', 'lamb-meat', 'mutton', 'pork', 'veal-meat'];

export function categoryOf(p: Product): FoodCategory {
  const tags = new Set((p.categories_tags ?? []).map(stripLang));
  const any = (list: string[]) => list.some((t) => tags.has(t));
  if (any(['waters', 'spring-waters', 'mineral-waters']) && !any(['flavored-waters', 'sweetened-beverages'])) return 'water';
  if (any(DRINKS) && (!any(DRY) || any(['iced-teas', 'coffee-drinks']))) return 'beverage';
  if (any(FATS) && !any(['nut-butters', 'chocolate-spreads', 'sweet-spreads'])) return 'fat';
  if (tags.has('cheeses')) return 'cheese';
  if (any(RED_MEATS)) return 'redMeat';
  return 'general';
}

/** Besin değerleri 100 ml için mi? */
export const isDrink = (p: Product) => ['water', 'beverage'].includes(categoryOf(p));

/** Zeytinyağı ve avokado yağı Nutri-Score'da meyve-sebze payından sayılır. */
export const isFruitOil = (p: Product) => (p.categories_tags ?? []).some((t) => /^(olive|avocado)-oils$/.test(stripLang(t)));
