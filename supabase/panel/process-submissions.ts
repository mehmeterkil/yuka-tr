// @ts-nocheck
// Nevar · process-submissions · Supabase panelinde Edge Functions > Deploy a new function > Via Editor içine olduğu gibi yapıştırın.
// Bu dosya supabase/functions/process-submissions/index.ts ve _shared kodundan otomatik üretildi; elle düzenlemeyin.
// functions/process-submissions/index.ts
import Anthropic from "npm:@anthropic-ai/sdk@1";
import { createClient } from "npm:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

// functions/_shared/nutriscore.ts
var points = (value, thresholds) => thresholds.filter((t) => value > t).length;
var ENERGY_KJ = [335, 670, 1005, 1340, 1675, 2010, 2345, 2680, 3015, 3350];
var SUGARS = [4.5, 9, 13.5, 18, 22.5, 27, 31, 36, 40, 45];
var SAT_FAT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
var SODIUM_MG = [90, 180, 270, 360, 450, 540, 630, 720, 810, 900];
var FIBER = [0.9, 1.9, 2.8, 3.7, 4.7];
var PROTEIN = [1.6, 3.2, 4.8, 6.4, 8];
function nutriScoreGrade(n) {
  const { energyKcal, sugars, saturatedFat, salt } = n;
  if ([energyKcal, sugars, saturatedFat, salt].some((v) => typeof v !== "number")) return null;
  const negative = points(energyKcal * 4.184, ENERGY_KJ) + points(sugars, SUGARS) + points(saturatedFat, SAT_FAT) + points(salt / 2.5 * 1e3, SODIUM_MG);
  const fv = n.fruitsVegetablesPercent ?? 0;
  const fruit = fv > 80 ? 5 : fv > 60 ? 2 : fv > 40 ? 1 : 0;
  const fiber = points(n.fiber ?? 0, FIBER);
  const protein = negative >= 11 && fruit < 5 ? 0 : points(n.proteins ?? 0, PROTEIN);
  const score = negative - (fruit + fiber + protein);
  if (score <= -1) return "a";
  if (score <= 2) return "b";
  if (score <= 10) return "c";
  if (score <= 18) return "d";
  return "e";
}

// functions/_shared/label-ai.ts
var LABEL_MODEL = Deno.env.get("LABEL_MODEL") || "claude-opus-5-5";
var ALLERGENS = ["gluten", "milk", "eggs", "peanuts", "nuts", "soybeans", "sesame", "fish", "crustaceans"];
var NUTRIENTS = ["energy_kcal", "fat", "saturated_fat", "carbohydrates", "sugars", "fiber", "proteins", "salt"];
var LABEL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["readable", "product_name", "brand", "quantity", "categories", "ingredients_text", "allergens", "traces", "additives", "is_organic", "per_100g"],
  properties: {
    readable: { type: "boolean", description: "Foto\u011Fraflar okunabiliyor ve bir g\u0131da \xFCr\xFCn\xFCne ait mi" },
    product_name: { type: ["string", "null"] },
    brand: { type: ["string", "null"] },
    quantity: { type: ["string", "null"], description: '\xD6r. "500 g", "1 L"' },
    categories: {
      type: "array",
      items: { type: "string" },
      description: 'Open Food Facts kategori etiketleri, genelden \xF6zele, "en:" \xF6nekli \u0130ngilizce. \xD6r. ["en:snacks", "en:sweet-snacks", "en:biscuits"]. En fazla 4.'
    },
    ingredients_text: { type: ["string", "null"], description: "\u0130\xE7indekiler listesi, etikette yazd\u0131\u011F\u0131 gibi" },
    allergens: { type: "array", items: { type: "string", enum: ALLERGENS } },
    traces: { type: "array", items: { type: "string", enum: ALLERGENS }, description: '"Eser miktarda i\xE7erebilir" ile belirtilenler' },
    additives: { type: "array", items: { type: "string" }, description: 'E kodlar\u0131, \xF6r. "E330". Ad\u0131yla yaz\u0131lm\u0131\u015Fsa kar\u015F\u0131l\u0131k gelen E kodu.' },
    is_organic: { type: "boolean" },
    per_100g: {
      type: "object",
      additionalProperties: false,
      required: NUTRIENTS,
      properties: Object.fromEntries(NUTRIENTS.map((k) => [k, { type: ["number", "null"] }]))
    }
  }
};
var LABEL_PROMPT = `Bunlar T\xFCrkiye'de sat\u0131lan bir g\u0131da \xFCr\xFCn\xFCn\xFCn paket foto\u011Fraflar\u0131 (\xF6n y\xFCz, i\xE7indekiler, besin de\u011Ferleri tablosu). Etikette yazanlar\u0131 \xE7\u0131kar.
- Yaln\u0131zca etikette a\xE7\u0131k\xE7a g\xF6r\xFCnen bilgileri yaz; g\xF6r\xFCnmeyen alan i\xE7in null ya da bo\u015F liste ver, tahmin etme. Kategoriler bunun d\u0131\u015F\u0131nda: \xFCr\xFCn\xFCn ne oldu\u011Funa g\xF6re sen belirle.
- \xDCr\xFCn ad\u0131n\u0131 ve i\xE7indekileri T\xFCrk\xE7e, etikette yazd\u0131\u011F\u0131 gibi yaz.
- Besin de\u011Ferleri 100 g (veya 100 ml) i\xE7indir. Porsiyon ba\u015F\u0131na verilmi\u015Fse ve porsiyon gramaj\u0131 yaz\u0131yorsa 100 g'a \xE7evir; \xE7eviremiyorsan null b\u0131rak.
- Tuz yerine sodyum yaz\u0131yorsa tuz = sodyum \xD7 2,5.
- Katk\u0131 maddelerini E kodu olarak yaz.
- Foto\u011Fraflar bir g\u0131da \xFCr\xFCn\xFCne ait de\u011Filse ya da okunam\u0131yorsa readable = false.`;
function readingToProduct(json, code) {
  const r = JSON.parse(json);
  if (!r.readable) return null;
  const n = r.per_100g;
  const num = (v) => typeof v === "number" ? v : void 0;
  const nutriments = Object.fromEntries(
    Object.entries({
      "energy-kcal_100g": n.energy_kcal,
      fat_100g: n.fat,
      "saturated-fat_100g": n.saturated_fat,
      carbohydrates_100g: n.carbohydrates,
      sugars_100g: n.sugars,
      fiber_100g: n.fiber,
      proteins_100g: n.proteins,
      salt_100g: n.salt
    }).filter(([, v]) => typeof v === "number")
  );
  const grade = nutriScoreGrade({
    energyKcal: num(n.energy_kcal),
    sugars: num(n.sugars),
    saturatedFat: num(n.saturated_fat),
    salt: num(n.salt),
    fiber: num(n.fiber),
    proteins: num(n.proteins)
  });
  return {
    code,
    product_name_tr: r.product_name ?? void 0,
    brands: r.brand ?? void 0,
    quantity: r.quantity ?? void 0,
    categories_tags: r.categories.filter((c) => /^en:[a-z0-9-]+$/.test(c)).slice(0, 4),
    ingredients_text_tr: r.ingredients_text ?? void 0,
    allergens_tags: r.allergens.map((a) => `en:${a}`),
    traces_tags: r.traces.map((a) => `en:${a}`),
    additives_tags: r.additives.map((e) => e.toLowerCase().replace(/\s/g, "")).filter((e) => /^e\d+[a-z]?$/.test(e)).map((e) => `en:${e}`),
    labels_tags: r.is_organic ? ["en:organic"] : [],
    nutriscore_grade: grade ?? void 0,
    nutriments
  };
}

// functions/_shared/additives.ts
var A = (code, name, level, note, source) => ({
  code,
  name,
  level,
  note,
  source
});
var SOUTHAMPTON = 'AB\u2019de bu renklendiriciyi i\xE7eren \xFCr\xFCnlerde "\xE7ocuklarda dikkat ve aktivite \xFCzerinde olumsuz etkisi olabilir" uyar\u0131s\u0131 zorunludur.';
var ADDITIVES = Object.fromEntries(
  [
    // Renklendiriciler
    A("E102", "Tartrazin", 2, SOUTHAMPTON, "AB 1333/2008, Ek V"),
    A("E104", "Kinolin sar\u0131s\u0131", 2, SOUTHAMPTON, "AB 1333/2008, Ek V"),
    A("E110", "G\xFCn bat\u0131m\u0131 sar\u0131s\u0131", 2, SOUTHAMPTON, "AB 1333/2008, Ek V"),
    A("E122", "Azorubin", 2, SOUTHAMPTON, "AB 1333/2008, Ek V"),
    A("E124", "Ponso 4R", 2, SOUTHAMPTON, "AB 1333/2008, Ek V"),
    A("E129", "Allura k\u0131rm\u0131z\u0131s\u0131", 2, SOUTHAMPTON, "AB 1333/2008, Ek V"),
    A("E120", "Karmin", 1, "B\xF6cek kaynakl\u0131d\u0131r; hassas ki\u015Filerde alerjik tepki bildirilmi\u015Ftir.", "EFSA 2015"),
    A("E150c", "Amonyakl\u0131 karamel", 1, "\xDCretim s\u0131ras\u0131nda 4-MEI olu\u015Fabilir; EFSA g\xFCnl\xFCk al\u0131m s\u0131n\u0131r\u0131 belirlemi\u015Ftir.", "EFSA 2011"),
    A("E150d", "Amonyum s\xFClfitli karamel", 2, "\xDCretim s\u0131ras\u0131nda 4-MEI olu\u015Fabilir; y\xFCksek t\xFCketimde s\u0131n\u0131ra yakla\u015F\u0131labilir.", "EFSA 2011, IARC 2B (4-MEI)"),
    A("E160a", "Beta-karoten", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2012"),
    A("E162", "Pancar k\u0131rm\u0131z\u0131s\u0131", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2015"),
    A("E171", "Titanyum dioksit", 3, "EFSA g\xFCvenli kabul edilemeyece\u011Fini belirtti; AB\u2019de 2022\u2019den beri g\u0131dada yasak.", "EFSA 2021, AB 2022/63"),
    // Koruyucular
    A("E200", "Sorbik asit", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2015"),
    A("E202", "Potasyum sorbat", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2015"),
    A("E210", "Benzoik asit", 1, "Askorbik asitle birlikte az miktarda benzen olu\u015Fabilir.", "EFSA 2016"),
    A("E211", "Sodyum benzoat", 1, "Askorbik asitle birlikte az miktarda benzen olu\u015Fabilir.", "EFSA 2016"),
    A("E220", "K\xFCk\xFCrt dioksit", 2, "S\xFClfitler baz\u0131 ki\u015Filerde, \xF6zellikle ast\u0131ml\u0131larda tepkiye yol a\xE7abilir.", "EFSA 2016"),
    A("E223", "Sodyum metabis\xFClfit", 2, "S\xFClfitler baz\u0131 ki\u015Filerde, \xF6zellikle ast\u0131ml\u0131larda tepkiye yol a\xE7abilir.", "EFSA 2016"),
    A("E249", "Potasyum nitrit", 3, "\u0130\u015Flenmi\u015F etlerde nitrozamin olu\u015Fumuyla ili\u015Fkilendirilir.", "EFSA 2017, IARC Grup 1 (i\u015Flenmi\u015F et)"),
    A("E250", "Sodyum nitrit", 3, "\u0130\u015Flenmi\u015F etlerde nitrozamin olu\u015Fumuyla ili\u015Fkilendirilir.", "EFSA 2017, IARC Grup 1 (i\u015Flenmi\u015F et)"),
    A("E251", "Sodyum nitrat", 3, "V\xFCcutta nitrite d\xF6n\xFC\u015Febilir; i\u015Flenmi\u015F etlerde kullan\u0131l\u0131r.", "EFSA 2017"),
    A("E252", "Potasyum nitrat", 3, "V\xFCcutta nitrite d\xF6n\xFC\u015Febilir; i\u015Flenmi\u015F etlerde kullan\u0131l\u0131r.", "EFSA 2017"),
    A("E260", "Asetik asit", 0, "Bilinen bir endi\u015Fe yok.", "AB 1333/2008"),
    A("E270", "Laktik asit", 0, "Bilinen bir endi\u015Fe yok.", "AB 1333/2008"),
    // Antioksidanlar
    A("E300", "Askorbik asit (C vitamini)", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2015"),
    A("E301", "Sodyum askorbat", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2015"),
    A("E306", "Tokoferol (E vitamini)", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2015"),
    A("E320", "BHA", 3, 'IARC taraf\u0131ndan "insanlar i\xE7in olas\u0131 kanserojen" (2B) olarak s\u0131n\u0131fland\u0131r\u0131lm\u0131\u015Ft\u0131r.', "IARC 2B, EFSA 2011"),
    A("E321", "BHT", 2, "Y\xFCksek dozlarda hayvan \xE7al\u0131\u015Fmalar\u0131nda etkiler g\xF6zlenmi\u015Ftir.", "EFSA 2012"),
    A("E322", "Lesitin", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E330", "Sitrik asit", 0, "Bilinen bir endi\u015Fe yok.", "AB 1333/2008"),
    A("E331", "Sodyum sitrat", 0, "Bilinen bir endi\u015Fe yok.", "AB 1333/2008"),
    // Fosfatlar
    A("E338", "Fosforik asit", 2, "Toplam fosfat al\u0131m\u0131 EFSA s\u0131n\u0131r\u0131n\u0131 a\u015Fabilir.", "EFSA 2019"),
    A("E339", "Sodyum fosfatlar", 2, "Toplam fosfat al\u0131m\u0131 EFSA s\u0131n\u0131r\u0131n\u0131 a\u015Fabilir.", "EFSA 2019"),
    A("E340", "Potasyum fosfatlar", 2, "Toplam fosfat al\u0131m\u0131 EFSA s\u0131n\u0131r\u0131n\u0131 a\u015Fabilir.", "EFSA 2019"),
    A("E341", "Kalsiyum fosfatlar", 1, "Toplam fosfat al\u0131m\u0131 EFSA s\u0131n\u0131r\u0131n\u0131 a\u015Fabilir.", "EFSA 2019"),
    A("E450", "Difosfatlar", 2, "Toplam fosfat al\u0131m\u0131 EFSA s\u0131n\u0131r\u0131n\u0131 a\u015Fabilir.", "EFSA 2019"),
    A("E451", "Trifosfatlar", 2, "Toplam fosfat al\u0131m\u0131 EFSA s\u0131n\u0131r\u0131n\u0131 a\u015Fabilir.", "EFSA 2019"),
    A("E452", "Polifosfatlar", 2, "Toplam fosfat al\u0131m\u0131 EFSA s\u0131n\u0131r\u0131n\u0131 a\u015Fabilir.", "EFSA 2019"),
    // Kıvam vericiler ve emülgatörler
    A("E407", "Karragenan", 2, "Ba\u011F\u0131rsak sa\u011Fl\u0131\u011F\u0131 \xFCzerine \xE7al\u0131\u015Fmalar s\xFCr\xFCyor; EFSA bebek \xFCr\xFCnleri i\xE7in veri istedi.", "EFSA 2018"),
    A("E410", "Ke\xE7iboynuzu gam\u0131", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E412", "Guar gam", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E414", "Arap zamk\u0131", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E415", "Ksantan gam", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E422", "Gliserol", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E433", "Polisorbat 80", 2, "Hayvan \xE7al\u0131\u015Fmalar\u0131nda ba\u011F\u0131rsak floras\u0131na etkisi g\xF6zlenmi\u015Ftir.", "EFSA 2015"),
    A("E440", "Pektin", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E466", "Karboksimetil sel\xFCloz", 2, "Hayvan ve s\u0131n\u0131rl\u0131 insan \xE7al\u0131\u015Fmalar\u0131nda ba\u011F\u0131rsak floras\u0131na etkisi g\xF6zlenmi\u015Ftir.", "EFSA 2018"),
    A("E471", "Ya\u011F asitlerinin mono- ve digliseritleri", 1, "Em\xFClgat\xF6rlerle ilgili g\xF6zlemsel \xE7al\u0131\u015Fmalar s\xFCrmektedir.", "EFSA 2017"),
    A("E472e", "DATEM", 1, "Em\xFClgat\xF6rlerle ilgili g\xF6zlemsel \xE7al\u0131\u015Fmalar s\xFCrmektedir.", "EFSA 2020"),
    A("E476", "PGPR", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E481", "Sodyum stearoil laktilat", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2013"),
    // Lezzet artırıcılar
    A("E621", "Monosodyum glutamat", 1, "EFSA grup halinde g\xFCnl\xFCk al\u0131m s\u0131n\u0131r\u0131 belirlemi\u015Ftir.", "EFSA 2017"),
    A("E627", "Disodyum guanilat", 1, "Genellikle E621 ile birlikte kullan\u0131l\u0131r.", "EFSA 2017"),
    A("E631", "Disodyum inosinat", 1, "Genellikle E621 ile birlikte kullan\u0131l\u0131r.", "EFSA 2017"),
    // Tatlandırıcılar
    A("E950", "Ases\xFClfam K", 2, "Tatland\u0131r\u0131c\u0131larla ilgili g\xF6zlemsel \xE7al\u0131\u015Fmalar s\xFCrmektedir.", "EFSA 2025, WHO 2023"),
    A("E951", "Aspartam", 2, 'IARC taraf\u0131ndan "olas\u0131 kanserojen" (2B) olarak s\u0131n\u0131fland\u0131r\u0131lm\u0131\u015Ft\u0131r; fenilketon\xFCride uygun de\u011Fildir.', "IARC 2B 2023, EFSA 2013"),
    A("E952", "Siklamat", 2, "G\xFCnl\xFCk al\u0131m s\u0131n\u0131r\u0131na \xE7ocuklarda yakla\u015F\u0131labilir.", "EFSA 2010"),
    A("E954", "Sakarin", 1, "EFSA 2024\u2019te g\xFCnl\xFCk al\u0131m s\u0131n\u0131r\u0131n\u0131 art\u0131rd\u0131.", "EFSA 2024"),
    A("E955", "S\xFCkraloz", 2, "Tatland\u0131r\u0131c\u0131larla ilgili g\xF6zlemsel \xE7al\u0131\u015Fmalar s\xFCrmektedir.", "WHO 2023"),
    A("E960", "Steviol glikozitleri", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2015"),
    A("E965", "Maltitol", 1, "Fazla t\xFCketimde sindirim rahats\u0131zl\u0131\u011F\u0131 yapabilir.", "AB 1333/2008"),
    A("E420", "Sorbitol", 1, "Fazla t\xFCketimde sindirim rahats\u0131zl\u0131\u011F\u0131 yapabilir.", "AB 1333/2008"),
    // Diğer
    A("E500", "Sodyum karbonatlar", 0, "Bilinen bir endi\u015Fe yok.", "AB 1333/2008"),
    A("E503", "Amonyum karbonatlar", 0, "Bilinen bir endi\u015Fe yok.", "AB 1333/2008"),
    A("E509", "Kalsiyum klor\xFCr", 0, "Bilinen bir endi\u015Fe yok.", "AB 1333/2008"),
    A("E551", "Silisyum dioksit", 1, "EFSA nanopar\xE7ac\u0131klarla ilgili ek veri istemi\u015Ftir.", "EFSA 2018"),
    A("E1422", "Asetillenmi\u015F dini\u015Fasta adipat", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017"),
    A("E1442", "Hidroksipropil dini\u015Fasta fosfat", 0, "Bilinen bir endi\u015Fe yok.", "EFSA 2017")
  ].map((a) => [a.code, a])
);
function lookupAdditive(tag) {
  const m = tag.replace(/^[a-z]{2}:/, "").toLowerCase().match(/^e(\d+)([a-z]*)/);
  if (!m) return unknown(tag);
  const withSuffix = `E${m[1]}${m[2].slice(0, 1)}`;
  const base = `E${m[1]}`;
  return ADDITIVES[withSuffix] ?? ADDITIVES[base] ?? unknown(base);
}
function unknown(code) {
  return {
    code,
    name: "De\u011Ferlendirilmemi\u015F katk\u0131",
    level: 0,
    note: "Bu katk\u0131 maddesi hen\xFCz tablomuzda de\u011Ferlendirilmedi.",
    source: "\u2014"
  };
}

// functions/_shared/score.ts
var NUTRI_POINTS = { a: 60, b: 47, c: 33, d: 18, e: 6 };
var ADDITIVE_PENALTY = { 0: 0, 1: 2, 2: 8, 3: 18 };
var HIGH_RISK_CAP = 49;
var GRADE_CAP = { d: 49, e: 24 };
function bandFor(total) {
  if (total >= 75) return "excellent";
  if (total >= 50) return "good";
  if (total >= 25) return "fair";
  return "poor";
}
function isOrganic(p) {
  const labels = p.labels_tags ?? [];
  return labels.some((l) => /(^|:)(organic|eu-organic|bio|organik|tr-organik)/.test(l));
}
function scoreProduct(p) {
  const grade = p.nutriscore_grade?.toLowerCase().match(/^[a-e]$/) ? p.nutriscore_grade.toLowerCase() : estimateGrade(p);
  const nutrition = grade && grade in NUTRI_POINTS ? NUTRI_POINTS[grade] : null;
  const seen = /* @__PURE__ */ new Set();
  const additiveList = [];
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
  let capped = null;
  const gradeCap = GRADE_CAP[grade];
  if (gradeCap !== void 0 && total > gradeCap) {
    total = gradeCap;
    capped = "nutrition";
  }
  if (additiveList.some((a) => a.level === 3) && total > HIGH_RISK_CAP) {
    total = HIGH_RISK_CAP;
    capped = "additive";
  }
  return { total, band: bandFor(total), nutrition, additives, organic, additiveList, capped, isOrganic: organic > 0 };
}
function estimateGrade(p) {
  const n = p.nutriments;
  if (!n) return void 0;
  return nutriScoreGrade({
    energyKcal: n["energy-kcal_100g"],
    sugars: n.sugars_100g,
    saturatedFat: n["saturated-fat_100g"],
    salt: n.salt_100g,
    fiber: n.fiber_100g,
    proteins: n.proteins_100g
  }) ?? void 0;
}

// functions/process-submissions/index.ts
var PHOTOS = ["front", "ingredients", "nutrition"];
var BATCH_SIZE = 20;
var MAX_ATTEMPTS = 3;
var db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false }
});
Deno.serve(async (req) => {
  const { data: ok } = await db.rpc("check_sync_token", { t: req.headers.get("x-sync-token") ?? "" });
  if (ok !== true) return new Response("jeton", { status: 401 });
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return new Response("ANTHROPIC_API_KEY ayarl\u0131 de\u011Fil", { status: 500 });
  const ai = new Anthropic();
  try {
    const collected = await collect(ai);
    const queued = await enqueue(ai);
    return Response.json({ collected, queued });
  } catch (e) {
    console.error(e);
    return new Response(String(e.message).slice(0, 500), { status: 500 });
  }
});
async function collect(ai) {
  const { data: rows, error } = await db.from("product_submissions").select("code, batch_id, attempts").eq("status", "queued");
  if (error) throw new Error(`queued: ${error.message}`);
  const byBatch = /* @__PURE__ */ new Map();
  for (const r of rows ?? []) {
    if (r.batch_id) byBatch.set(r.batch_id, [...byBatch.get(r.batch_id) ?? [], r]);
  }
  let done = 0;
  for (const [batchId, batchRows] of byBatch) {
    const batch = await ai.messages.batches.retrieve(batchId);
    if (batch.processing_status !== "ended") continue;
    const seen = /* @__PURE__ */ new Set();
    for await (const r of await ai.messages.batches.results(batchId)) {
      const row = batchRows.find((x) => x.code === r.custom_id);
      if (!row) continue;
      seen.add(row.code);
      if (r.result.type !== "succeeded") {
        await retryLater(row, r.result.type);
        continue;
      }
      const msg = r.result.message;
      const text = msg.content.find((b) => b.type === "text");
      if (msg.stop_reason === "refusal" || !text || text.type !== "text") {
        await finish(row.code, "failed", `yan\u0131t yok (${msg.stop_reason})`);
        continue;
      }
      try {
        const product = readingToProduct(text.text, row.code);
        if (!product) {
          await finish(row.code, "failed", "okunamad\u0131");
          continue;
        }
        await saveProduct(product);
        await finish(row.code, "done", null);
        await db.storage.from("submissions").remove(PHOTOS.map((p) => `${row.code}/${p}.jpg`));
        done++;
      } catch (e) {
        await finish(row.code, "failed", e.message.slice(0, 300));
      }
    }
    for (const row of batchRows) if (!seen.has(row.code)) await retryLater(row, "sonu\xE7 yok");
  }
  return done;
}
async function enqueue(ai) {
  const { data: rows, error } = await db.from("product_submissions").select("code, batch_id, attempts").eq("status", "pending").order("created_at").limit(BATCH_SIZE);
  if (error) throw new Error(`pending: ${error.message}`);
  if (!rows?.length) return 0;
  const requests = [];
  const codes = [];
  for (const row of rows) {
    const images = [];
    for (const p of PHOTOS) {
      const { data, error: error2 } = await db.storage.from("submissions").download(`${row.code}/${p}.jpg`);
      if (error2 || !data) break;
      images.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: encodeBase64(await data.arrayBuffer()) } });
    }
    if (images.length !== PHOTOS.length) {
      await finish(row.code, "failed", "foto\u011Fraf eksik");
      continue;
    }
    codes.push(row.code);
    requests.push({
      custom_id: row.code,
      params: {
        model: LABEL_MODEL,
        max_tokens: 8e3,
        output_config: { effort: "low", format: { type: "json_schema", schema: LABEL_SCHEMA } },
        messages: [{ role: "user", content: [...images, { type: "text", text: LABEL_PROMPT }] }]
      }
    });
  }
  if (!requests.length) return 0;
  const batch = await ai.messages.batches.create({ requests });
  const { error: upErr } = await db.from("product_submissions").update({ status: "queued", batch_id: batch.id, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).in("code", codes);
  if (upErr) throw new Error(`queued g\xFCncelleme: ${upErr.message}`);
  return requests.length;
}
async function saveProduct(product) {
  const { data: front } = await db.storage.from("submissions").download(`${product.code}/front.jpg`);
  if (front) {
    const path = `${product.code}.jpg`;
    const { error: error2 } = await db.storage.from("product-photos").upload(path, front, { contentType: "image/jpeg", upsert: true });
    if (!error2) {
      const url = db.storage.from("product-photos").getPublicUrl(path).data.publicUrl;
      product.image_front_url = url;
      product.image_front_small_url = url;
    }
  }
  const s = scoreProduct(product);
  const { error } = await db.from("products").upsert({
    code: product.code,
    name: product.product_name_tr ?? null,
    brand: product.brands ?? null,
    categories: product.categories_tags ?? [],
    countries: ["en:turkey"],
    score: s.total,
    band: s.band,
    data: product,
    source: "label",
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  }, { onConflict: "code", ignoreDuplicates: true });
  if (error) throw new Error(`\xFCr\xFCn kayd\u0131: ${error.message}`);
}
async function retryLater(row, reason) {
  const attempts = row.attempts + 1;
  if (attempts >= MAX_ATTEMPTS) return finish(row.code, "failed", reason, attempts);
  await db.from("product_submissions").update({ status: "pending", batch_id: null, attempts, error: reason, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("code", row.code);
}
async function finish(code, status, error, attempts) {
  await db.from("product_submissions").update({ status, error, ...attempts !== void 0 && { attempts }, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("code", code);
}
