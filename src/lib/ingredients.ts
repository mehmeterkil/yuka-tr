// İçindekiler metninde alerjen ve hayvansal/alkollü bileşen arama.
// Türkçe etiketler çoğunlukla büyük harfle yazılır ve İ/I harfleri olağan karşılaştırmada
// eşleşmez ("JELATİN" ≠ "jelatin"). Bu yüzden metin önce tek biçime getirilir.
import type { Sensitivity } from './profile.ts';

export const fold = (s: string) => s.replace(/[İIı]/g, 'i').toLowerCase().normalize('NFC');

const LETTER = 'a-z0-9çğöşüâîû';
/** Kelime başından eşleşir; Türkçe ekler serbesttir ("süt" → "sütü", "sütlü"), "-suz" eki hariç. */
const stem = (body: string) => new RegExp(`(?<![${LETTER}])(?:${body})(?!s[iuü]z)[${LETTER}]*`, 'g');
/** Yalnızca tam kelime. */
const exact = (body: string) => new RegExp(`(?<![${LETTER}])(?:${body})(?![${LETTER}])`, 'g');

const PLANT = '(?:badem|yulaf|soya|pirinç|findik|kaju|hindistan ?cevizi|ceviz|coconut|almond|oat|soy|rice|cocoa|kakao|shea|peanut|yer ?fistiği|susam)';

type Rule = { find: RegExp[]; ignore?: RegExp };

const ALLERGENS: Record<Sensitivity, Rule> = {
  gluten: { find: [stem('gluten|buğday|arpa|çavdar|yulaf|irmik|bulgur|kavilca|siyez|wheat|barley|spelt'), exact('malt|malti|rye|oat|oats')], ignore: exact('karabuğday[a-z]*|buckwheat|arpacik[a-z]*|glutensiz yulaf[a-z]*|gluten[ -]free oats?') },
  milk: {
    find: [stem('süt|laktoz|peynir|yoğurt|tereyağ|kaymak|kazein|ayran|kefir|kaşar|labne|çökelek|mozzarella|cheddar|milk|lactose|whey|casein|cheese|yoghurt|yogurt'), exact('lor|butter|butterfat|cream'),
      // "Krema (şeker, bitkisel yağ...)" bisküvi dolgusudur; içindekiler parantezde zaten yazar.
      new RegExp(`(?<![${LETTER}])krema(?:si)?(?![${LETTER}])(?! *\\()`, 'g')],
    ignore: new RegExp(`${PLANT}[ -]*(?:süt[${LETTER}]*|milk|butter|cream|krema[${LETTER}]*)|bitkisel krema|süt asi[${LETTER}]*`, 'g'),
  },
  eggs: { find: [stem('yumurta|albümin|mayonez|egg|mayonnaise')], ignore: exact('eggplant') },
  peanuts: { find: [stem('yer ?fistiğ|yer ?fistik|peanut')] },
  nuts: {
    find: [stem('findik|findiğ|badem|ceviz|kaju|antep ?fistiğ|antep ?fistik|pikan|makadamya|sert kabuklu yemiş|kuruyemiş|hazelnut|almond|walnut|cashew|pistachio|pecan|macadamia'), exact('nuts')],
    ignore: new RegExp(`hindistan ?cevizi[${LETTER}]*|küçük hindistan[${LETTER} ]*`, 'g'),
  },
  soybeans: { find: [stem('soya'), exact('soy|soybean|soybeans')] },
  sesame: { find: [stem('susam|tahin|sesame')] },
  fish: { find: [stem('alabalik|balik|baliğ|hamsi|ançüez|ton baliğ|somon|fish|anchov|salmon|tuna')] },
  crustaceans: { find: [stem('karides|yengeç|istakoz|kerevit|shrimp|prawn|crab|lobster')] },
};

// Olumsuzluk hemen bu kelimeye bağlı olmalı: "süt tozu içermez" evet, "süt tozu, koruyucu içermez" hayır.
const NEGATION = new RegExp(
  `^(?: (?:tozu|ürünü|ürünleri|proteini|proteinleri))?(?: (?:ve|veya|ya da) [${LETTER}]+)? (?:içermez|içermemektedir|bulunmaz|yoktur|ilavesiz)|^[ -]free(?! range)`,
);
const TRACE_START = /eser miktar|iz miktar|may contain|traces? of/;
const TRACE_END = /içerebilir|bulunabilir|bulunabilmektedir/;

/** Metindeki ilk eşleşme; "içermez" denen bileşen sayılmaz. */
function firstMatch(text: string, { find, ignore }: Rule): string | null {
  const t = ignore ? text.replace(ignore, (m) => ' '.repeat(m.length)) : text;
  for (const re of find) {
    for (const m of t.matchAll(re)) {
      if (!NEGATION.test(t.slice(m.index + m[0].length))) return m[0];
    }
  }
  return null;
}

/**
 * "Eser miktarda fındık içerebilir" bölümünü asıl içindekilerden ayırır. Yalnızca o bölüm
 * ayrılır; sınırı belirsizse bileşen "içerir" tarafında kalır, uyarı hafiflemez.
 */
function split(text: string) {
  const main: string[] = [];
  const traces: string[] = [];
  for (const sentence of fold(text).split(/[.;\n]+/)) {
    const start = sentence.search(TRACE_START);
    const end = sentence.match(TRACE_END);
    if (start < 0 && !end) { main.push(sentence); continue; }
    const endAt = end ? end.index! + end[0].length : sentence.length;
    // Başlangıç ifadesi yoksa yalnızca "içerebilir"den önceki son virgülden sonrası.
    const from = start >= 0 && start < endAt ? start : sentence.lastIndexOf(',', endAt) + 1;
    traces.push(sentence.slice(from, start >= endAt ? sentence.length : endAt));
    main.push(sentence.slice(0, from), start >= endAt ? '' : sentence.slice(endAt));
  }
  return { main: main.join('. '), traces: traces.join('. ') };
}

export type Mention = { word: string; trace: boolean };

export function findAllergen(text: string, s: Sensitivity): Mention | null {
  const { main, traces } = split(text);
  const direct = firstMatch(main, ALLERGENS[s]);
  if (direct) return { word: direct, trace: false };
  const trace = firstMatch(traces, ALLERGENS[s]);
  return trace ? { word: trace, trace: true } : null;
}

const find = (rule: Rule) => (text: string) => firstMatch(split(text).main, rule);

export const findPork = find({ find: [stem('domuz'), exact('pork|lard|bacon')] });
export const findAlcohol = find({
  find: [exact('alkol|alkollü|etanol|alcohol|ethanol|rom|rum|bira|beer|viski|whisky|votka|vodka|konyak|brandy'), stem('şarap|likör|liqueur|wine')],
  // Şeker alkolü tatlandırıcıdır; sirke ve bira mayasında içki yoktur.
  ignore: new RegExp(`şeker alkol[${LETTER}]*|sugar alcohol|şarap sirke[${LETTER}]*|wine vinegar|bira maya[${LETTER}]*|setil alkol|setearil alkol`, 'g'),
});
/** Türü yazılmamış jambon; hindi, dana ya da tavuk jambonu değil. */
export const findPlainHam = find({
  find: [stem('jambon')],
  ignore: new RegExp(`(?:hindi|dana|siğir|tavuk|piliç)(?: eti)? jambon[${LETTER}]*`, 'g'),
});
export const findGelatin = find({ find: [stem('jelatin|gelatin')], ignore: new RegExp(`(?:balik|siğir) jelatin[${LETTER}]*`, 'g') });
export const findMeat = find({
  find: [stem('siğir|dana eti|dana|tavuk|kuzu eti|domuz|piliç|sucuk|salam|sosis|pastirma|jambon|beef|chicken|pork|jelatin|gelatin|karmin|carmine'), exact('hindi|kirmizi et|bacon|lard')],
});
export const findAnimalProduct = (text: string) =>
  findMeat(text) ??
  (['milk', 'eggs', 'fish', 'crustaceans'] as const).map((s) => firstMatch(split(text).main, ALLERGENS[s])).find(Boolean) ??
  find({ find: [exact('bal|bali|balmumu|honey|beeswax')] })(text);
