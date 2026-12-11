// Kişisel profil ve ürünün profile uygunluğu.
import type { Product } from './off.ts';

export type Sensitivity =
  | 'gluten'
  | 'milk'
  | 'eggs'
  | 'peanuts'
  | 'nuts'
  | 'soybeans'
  | 'sesame'
  | 'fish'
  | 'crustaceans';

export type Diet = 'vegan' | 'vegetarian' | 'halal' | 'diabetes' | 'lowSalt';

export type Profile = {
  sensitivities: Sensitivity[];
  diets: Diet[];
};

export const EMPTY_PROFILE: Profile = { sensitivities: [], diets: [] };

export const SENSITIVITY_LABEL: Record<Sensitivity, string> = {
  gluten: 'Gluten (çölyak)',
  milk: 'Süt ve laktoz',
  eggs: 'Yumurta',
  peanuts: 'Yer fıstığı',
  nuts: 'Sert kabuklu yemişler',
  soybeans: 'Soya',
  sesame: 'Susam',
  fish: 'Balık',
  crustaceans: 'Kabuklu deniz ürünleri',
};

export const DIET_LABEL: Record<Diet, { title: string; hint: string }> = {
  vegan: { title: 'Vegan', hint: 'Hayvansal içerik uyarısı' },
  vegetarian: { title: 'Vejetaryen', hint: 'Et ve balık içeriği uyarısı' },
  halal: { title: 'Helal hassasiyeti', hint: 'Domuz kaynaklı içerik ve alkol uyarısı' },
  diabetes: { title: 'Diyabet', hint: 'Yüksek şeker uyarısı' },
  lowSalt: { title: 'Az tuzlu beslenme', hint: 'Yüksek tuz uyarısı' },
};

export type Flag = {
  level: 'contains' | 'mayContain' | 'notice';
  title: string;
  detail: string;
};

const HALAL_TERMS = /(domuz|pork|lard|bacon|jambon|şarap|wine|alkol|alcohol|rom\b|rum\b|likör|liqueur|bira|beer)/i;
const GELATIN = /(jelatin|gelatin)/i;
const HIGH_SUGAR = 22.5; // g/100 g, AB/İngiltere "yüksek" eşiği
const HIGH_SALT = 1.5; // g/100 g

export function checkProfile(p: Product, profile: Profile): Flag[] {
  const flags: Flag[] = [];
  const allergens = new Set((p.allergens_tags ?? []).map(strip));
  const traces = new Set((p.traces_tags ?? []).map(strip));
  const analysis = new Set((p.ingredients_analysis_tags ?? []).map(strip));
  const labels = new Set((p.labels_tags ?? []).map(strip));
  const ingredients = `${p.ingredients_text_tr ?? ''} ${p.ingredients_text ?? ''}`;

  for (const s of profile.sensitivities) {
    if (allergens.has(s)) {
      flags.push({ level: 'contains', title: SENSITIVITY_LABEL[s], detail: 'İçindekiler listesinde yer alıyor.' });
    } else if (traces.has(s)) {
      flags.push({ level: 'mayContain', title: SENSITIVITY_LABEL[s], detail: 'Eser miktarda içerebilir.' });
    }
  }

  const d = new Set(profile.diets);
  if (d.has('vegan')) {
    if (analysis.has('non-vegan')) flags.push({ level: 'contains', title: 'Vegan değil', detail: 'Hayvansal içerik tespit edildi.' });
    else if (analysis.has('maybe-vegan') || analysis.has('vegan-status-unknown'))
      flags.push({ level: 'notice', title: 'Vegan durumu belirsiz', detail: 'İçeriklerin bir kısmı doğrulanamadı.' });
  }
  if (d.has('vegetarian') && !d.has('vegan')) {
    if (analysis.has('non-vegetarian'))
      flags.push({ level: 'contains', title: 'Vejetaryen değil', detail: 'Et veya balık kaynaklı içerik tespit edildi.' });
  }
  if (d.has('halal') && !labels.has('halal')) {
    if (HALAL_TERMS.test(ingredients)) {
      flags.push({ level: 'contains', title: 'Helal hassasiyeti', detail: 'İçeriklerde domuz kaynaklı veya alkollü bir bileşen geçiyor.' });
    } else if (GELATIN.test(ingredients) || (p.additives_tags ?? []).some((t) => /e441$/.test(t))) {
      flags.push({ level: 'notice', title: 'Jelatin kaynağı belirtilmemiş', detail: 'Helal sertifikası etikette görünmüyor.' });
    }
  }
  const sugar = p.nutriments?.sugars_100g;
  if (d.has('diabetes') && typeof sugar === 'number' && sugar >= HIGH_SUGAR) {
    flags.push({ level: 'notice', title: 'Şeker oranı yüksek', detail: `100 g’da ${fmt(sugar)} g şeker.` });
  }
  const salt = p.nutriments?.salt_100g;
  if (d.has('lowSalt') && typeof salt === 'number' && salt >= HIGH_SALT) {
    flags.push({ level: 'notice', title: 'Tuz oranı yüksek', detail: `100 g’da ${fmt(salt)} g tuz.` });
  }

  const order = { contains: 0, mayContain: 1, notice: 2 } as const;
  return flags.sort((a, b) => order[a.level] - order[b.level]);
}

function strip(tag: string) {
  return tag.replace(/^[a-z]{2}:/, '');
}

function fmt(n: number) {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
}
