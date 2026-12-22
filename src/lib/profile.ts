// Kişisel profil ve ürünün profile uygunluğu.
import { findAlcohol, findAllergen, findAnimalProduct, findGelatin, findMeat, findPlainHam, findPork } from './ingredients.ts';
import { formatNumber, levelOf, nutrient, perGlass } from './nutrients.ts';
import { ingredientsText, isDrink, isPreliminary, stripLang, type Product } from './product.ts';

export type Sensitivity = 'gluten' | 'milk' | 'eggs' | 'peanuts' | 'nuts' | 'soybeans' | 'sesame' | 'fish' | 'crustaceans';
export type Diet = 'vegan' | 'vegetarian' | 'halal' | 'diabetes' | 'lowSalt';
export type Profile = { sensitivities: Sensitivity[]; diets: Diet[] };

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

/** Diskten okunan ya da eski sürümden kalan profili denetler. */
export function parseProfile(raw: unknown): Profile {
  const v = (raw ?? {}) as Partial<Record<keyof Profile, unknown>>;
  const keep = <T extends string>(list: unknown, allowed: Record<T, unknown>) =>
    Array.isArray(list) ? [...new Set(list.filter((x): x is T => typeof x === 'string' && x in allowed))] : [];
  return { sensitivities: keep(v.sensitivities, SENSITIVITY_LABEL), diets: keep(v.diets, DIET_LABEL) };
}

/**
 * contains: üründe var. mayContain: eser miktarda olabilir.
 * unknown: bilgi yok; "uyarı yok" ile karıştırılmasın diye ayrıca gösterilir. notice: dikkat.
 */
export type FlagLevel = 'contains' | 'unknown' | 'mayContain' | 'notice';
export type Flag = { level: FlagLevel; title: string; detail: string };
const ORDER: Record<FlagLevel, number> = { contains: 0, unknown: 1, mayContain: 2, notice: 3 };

export function checkProfile(p: Product, profile: Profile): Flag[] {
  const flags: Flag[] = [];
  const add = (level: FlagLevel, title: string, detail: string) => flags.push({ level, title, detail });
  const text = ingredientsText(p);
  const seen = (word: string) => `İçindekilerde geçiyor: “${word}”.`;

  checkAllergens(p, text, profile.sensitivities, add);

  const analysis = new Set((p.ingredients_analysis_tags ?? []).map(stripLang));
  const labels = new Set((p.labels_tags ?? []).map(stripLang));
  const diets = new Set(profile.diets);

  // Sertifika ya da tür analizi varsa o esas alınır, yoksa içindekiler metnine bakılır.
  const checkOrigin = (diet: 'vegan' | 'vegetarian', no: string, unclear: string, find: (t: string) => string | null) => {
    if (labels.has(diet) || (diet === 'vegetarian' && labels.has('vegan'))) return;
    const word = analysis.has(diet) ? null : find(text);
    if (analysis.has(`non-${diet}`)) add('contains', no, word ? seen(word) : 'Hayvansal içerik tespit edildi.');
    else if (word) add('contains', no, seen(word));
    else if (!analysis.has(diet)) add('notice', unclear, text ? 'İçeriklerin bir kısmı doğrulanamadı.' : 'İçindekiler listesi kayıtlı değil.');
  };
  if (diets.has('vegan')) checkOrigin('vegan', 'Vegan değil', 'Vegan durumu belirsiz', findAnimalProduct);
  else if (diets.has('vegetarian')) {
    checkOrigin('vegetarian', 'Vejetaryen değil', 'Vejetaryen durumu belirsiz', (t) => findMeat(t) ?? fishWord(t));
  }

  if (diets.has('halal') && !labels.has('halal')) {
    const word = findPork(text) ?? findAlcohol(text);
    const gelatin = findGelatin(text) || p.additives_tags?.some((t) => /e441$/.test(t));
    if (word) add('contains', 'Helal hassasiyeti', seen(word));
    else if (findPlainHam(text)) add('notice', 'Jambonun eti belirtilmemiş', 'Domuz eti olabilir. Etiketini kontrol edin.');
    else if (gelatin) add('notice', 'Jelatin kaynağı belirtilmemiş', 'Helal sertifikası kayıtta görünmüyor.');
    else if (!text) add('notice', 'Helal durumu belirsiz', 'İçindekiler listesi kayıtlı değil.');
  }

  const per100 = isDrink(p) ? '100 ml’de' : '100 g’da';
  const sugar = nutrient(p, 'sugars_100g');
  if (diets.has('diabetes') && sugar !== null && levelOf(p, 'sugars_100g') === 'high') {
    const glass = isDrink(p) ? ` Bir bardakta (250 ml) yaklaşık ${formatNumber(perGlass(sugar))} g.` : '';
    add('notice', 'Şeker oranı yüksek', `${per100} ${formatNumber(sugar)} g şeker.${glass}`);
  }
  const salt = nutrient(p, 'salt_100g');
  if (diets.has('lowSalt') && salt !== null && levelOf(p, 'salt_100g') === 'high') {
    add('notice', 'Tuz oranı yüksek', `${per100} ${formatNumber(salt)} g tuz.`);
  }

  return flags.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}

const fishWord = (text: string) => {
  const m = findAllergen(text, 'fish') ?? findAllergen(text, 'crustaceans');
  return m && !m.trace ? m.word : null;
};

// Open Food Facts susamı "sesame-seeds" diye bildirir.
const allergenOf = (tag: string) => stripLang(tag).replace(/^sesame-seeds$/, 'sesame');

function checkAllergens(p: Product, text: string, list: Sensitivity[], add: (l: FlagLevel, t: string, d: string) => void) {
  if (!list.length) return;
  const declared = new Set((p.allergens_tags ?? []).map(allergenOf));
  const traces = new Set((p.traces_tags ?? []).map(allergenOf));
  const preliminary = isPreliminary(p);

  for (const s of list) {
    const mention = findAllergen(text, s);
    if (declared.has(s)) add('contains', SENSITIVITY_LABEL[s], preliminary ? 'Etiketten okunan alerjenler arasında.' : 'Alerjen olarak bildirilmiş.');
    else if (mention && !mention.trace) add('contains', SENSITIVITY_LABEL[s], `İçindekilerde geçiyor: “${mention.word}”.`);
    else if (traces.has(s) || mention) add('mayContain', SENSITIVITY_LABEL[s], 'Eser miktarda içerebilir.');
  }
  // Kayıtta ne içindekiler ne alerjen bilgisi varsa susmak "güvenli" gibi okunur.
  if (!text && !declared.size) {
    add('unknown', 'Alerjen bilgisi yok', 'Bu ürünün içindekiler listesi kayıtlı değil. Tüketmeden önce etiketini okuyun.');
  } else if (preliminary) {
    // Ön okumada görülmeyen alerjen "yok" demek değildir: yazı yanlış ya da eksik okunmuş olabilir.
    add('unknown', 'Alerjenler doğrulanmadı', 'Burada görünmeyen bir alerjen üründe olabilir. Tüketmeden önce paketi okuyun.');
  }
}

/** Alternatif olarak önerilebilir mi? Alerjisi olan birine, içeriği bilinmeyen ya da doğrulanmamış ürün de önerilmez. */
export const suits = (p: Product, profile: Profile) => checkProfile(p, profile).every((f) => f.level === 'notice');
