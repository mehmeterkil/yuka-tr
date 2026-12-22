// Katkı maddesi değerlendirme tablosu.
// Seviye: 0 = bilinen bir endişe yok, 1 = düşük, 2 = orta, 3 = yüksek,
// null = tablomuzda henüz değerlendirilmedi ("endişe yok" ile aynı şey değildir).
// Notlar bilgilendirme amaçlıdır; kaynaklar EFSA görüşleri, IARC sınıflandırmaları
// ve AB mevzuatıdır (ör. 1333/2008 sayılı Tüzük, 2022/63 sayılı Tüzük).
// Bu tablo uygulamanın yayınlanan yöntemine göre güncellenir.

export type RiskLevel = 0 | 1 | 2 | 3;

export type Additive = {
  code: string; // "E250"
  name: string;
  level: RiskLevel | null;
  note: string;
  source: string;
};

const A = (code: string, name: string, level: RiskLevel, note: string, source: string): Additive => ({
  code, name, level, note, source,
});

const SOUTHAMPTON =
  'AB’de bu renklendiriciyi içeren ürünlerde "çocuklarda dikkat ve aktivite üzerinde olumsuz etkisi olabilir" uyarısı zorunludur.';

export const ADDITIVES: Record<string, Additive> = Object.fromEntries(
  [
    // Renklendiriciler
    A('E102', 'Tartrazin', 2, SOUTHAMPTON, 'AB 1333/2008, Ek V'),
    A('E104', 'Kinolin sarısı', 2, SOUTHAMPTON, 'AB 1333/2008, Ek V'),
    A('E110', 'Gün batımı sarısı', 2, SOUTHAMPTON, 'AB 1333/2008, Ek V'),
    A('E122', 'Azorubin', 2, SOUTHAMPTON, 'AB 1333/2008, Ek V'),
    A('E124', 'Ponso 4R', 2, SOUTHAMPTON, 'AB 1333/2008, Ek V'),
    A('E129', 'Allura kırmızısı', 2, SOUTHAMPTON, 'AB 1333/2008, Ek V'),
    A('E120', 'Karmin', 1, 'Böcek kaynaklıdır; hassas kişilerde alerjik tepki bildirilmiştir.', 'EFSA 2015'),
    A('E150c', 'Amonyaklı karamel', 1, 'Üretim sırasında 4-MEI oluşabilir; EFSA günlük alım sınırı belirlemiştir.', 'EFSA 2011'),
    A('E150d', 'Amonyum sülfitli karamel', 2, 'Üretim sırasında 4-MEI oluşabilir; yüksek tüketimde sınıra yaklaşılabilir.', 'EFSA 2011, IARC 2B (4-MEI)'),
    A('E160a', 'Beta-karoten', 0, 'Bilinen bir endişe yok.', 'EFSA 2012'),
    A('E162', 'Pancar kırmızısı', 0, 'Bilinen bir endişe yok.', 'EFSA 2015'),
    A('E171', 'Titanyum dioksit', 3, 'EFSA güvenli kabul edilemeyeceğini belirtti; AB’de 2022’den beri gıdada yasak.', 'EFSA 2021, AB 2022/63'),

    // Koruyucular
    A('E200', 'Sorbik asit', 0, 'Bilinen bir endişe yok.', 'EFSA 2015'),
    A('E202', 'Potasyum sorbat', 0, 'Bilinen bir endişe yok.', 'EFSA 2015'),
    A('E210', 'Benzoik asit', 1, 'Askorbik asitle birlikte az miktarda benzen oluşabilir.', 'EFSA 2016'),
    A('E211', 'Sodyum benzoat', 1, 'Askorbik asitle birlikte az miktarda benzen oluşabilir.', 'EFSA 2016'),
    A('E220', 'Kükürt dioksit', 2, 'Sülfitler bazı kişilerde, özellikle astımlılarda tepkiye yol açabilir.', 'EFSA 2016'),
    A('E223', 'Sodyum metabisülfit', 2, 'Sülfitler bazı kişilerde, özellikle astımlılarda tepkiye yol açabilir.', 'EFSA 2016'),
    A('E249', 'Potasyum nitrit', 3, 'İşlenmiş etlerde nitrozamin oluşumuyla ilişkilendirilir.', 'EFSA 2017, IARC Grup 1 (işlenmiş et)'),
    A('E250', 'Sodyum nitrit', 3, 'İşlenmiş etlerde nitrozamin oluşumuyla ilişkilendirilir.', 'EFSA 2017, IARC Grup 1 (işlenmiş et)'),
    A('E251', 'Sodyum nitrat', 3, 'Vücutta nitrite dönüşebilir; işlenmiş etlerde kullanılır.', 'EFSA 2017'),
    A('E252', 'Potasyum nitrat', 3, 'Vücutta nitrite dönüşebilir; işlenmiş etlerde kullanılır.', 'EFSA 2017'),
    A('E260', 'Asetik asit', 0, 'Bilinen bir endişe yok.', 'AB 1333/2008'),
    A('E270', 'Laktik asit', 0, 'Bilinen bir endişe yok.', 'AB 1333/2008'),

    // Antioksidanlar
    A('E300', 'Askorbik asit (C vitamini)', 0, 'Bilinen bir endişe yok.', 'EFSA 2015'),
    A('E301', 'Sodyum askorbat', 0, 'Bilinen bir endişe yok.', 'EFSA 2015'),
    A('E306', 'Tokoferol (E vitamini)', 0, 'Bilinen bir endişe yok.', 'EFSA 2015'),
    A('E320', 'BHA', 3, 'IARC tarafından "insanlar için olası kanserojen" (2B) olarak sınıflandırılmıştır.', 'IARC 2B, EFSA 2011'),
    A('E321', 'BHT', 2, 'Yüksek dozlarda hayvan çalışmalarında etkiler gözlenmiştir.', 'EFSA 2012'),
    A('E322', 'Lesitin', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E330', 'Sitrik asit', 0, 'Bilinen bir endişe yok.', 'AB 1333/2008'),
    A('E331', 'Sodyum sitrat', 0, 'Bilinen bir endişe yok.', 'AB 1333/2008'),

    // Fosfatlar
    A('E338', 'Fosforik asit', 2, 'Toplam fosfat alımı EFSA sınırını aşabilir.', 'EFSA 2019'),
    A('E339', 'Sodyum fosfatlar', 2, 'Toplam fosfat alımı EFSA sınırını aşabilir.', 'EFSA 2019'),
    A('E340', 'Potasyum fosfatlar', 2, 'Toplam fosfat alımı EFSA sınırını aşabilir.', 'EFSA 2019'),
    A('E341', 'Kalsiyum fosfatlar', 1, 'Toplam fosfat alımı EFSA sınırını aşabilir.', 'EFSA 2019'),
    A('E450', 'Difosfatlar', 2, 'Toplam fosfat alımı EFSA sınırını aşabilir.', 'EFSA 2019'),
    A('E451', 'Trifosfatlar', 2, 'Toplam fosfat alımı EFSA sınırını aşabilir.', 'EFSA 2019'),
    A('E452', 'Polifosfatlar', 2, 'Toplam fosfat alımı EFSA sınırını aşabilir.', 'EFSA 2019'),

    // Kıvam vericiler ve emülgatörler
    A('E407', 'Karragenan', 2, 'Bağırsak sağlığı üzerine çalışmalar sürüyor; EFSA bebek ürünleri için veri istedi.', 'EFSA 2018'),
    A('E410', 'Keçiboynuzu gamı', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E412', 'Guar gam', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E414', 'Arap zamkı', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E415', 'Ksantan gam', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E422', 'Gliserol', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E433', 'Polisorbat 80', 2, 'Hayvan çalışmalarında bağırsak florasına etkisi gözlenmiştir.', 'EFSA 2015'),
    A('E440', 'Pektin', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E466', 'Karboksimetil selüloz', 2, 'Hayvan ve sınırlı insan çalışmalarında bağırsak florasına etkisi gözlenmiştir.', 'EFSA 2018'),
    A('E471', 'Yağ asitlerinin mono- ve digliseritleri', 1, 'Emülgatörlerle ilgili gözlemsel çalışmalar sürmektedir.', 'EFSA 2017'),
    A('E472e', 'DATEM', 1, 'Emülgatörlerle ilgili gözlemsel çalışmalar sürmektedir.', 'EFSA 2020'),
    A('E476', 'PGPR', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E481', 'Sodyum stearoil laktilat', 0, 'Bilinen bir endişe yok.', 'EFSA 2013'),

    // Lezzet artırıcılar
    A('E621', 'Monosodyum glutamat', 1, 'EFSA grup halinde günlük alım sınırı belirlemiştir.', 'EFSA 2017'),
    A('E627', 'Disodyum guanilat', 1, 'Genellikle E621 ile birlikte kullanılır.', 'EFSA 2017'),
    A('E631', 'Disodyum inosinat', 1, 'Genellikle E621 ile birlikte kullanılır.', 'EFSA 2017'),

    // Tatlandırıcılar
    A('E950', 'Asesülfam K', 2, 'Tatlandırıcılarla ilgili gözlemsel çalışmalar sürmektedir.', 'EFSA 2025, WHO 2023'),
    A('E951', 'Aspartam', 2, 'IARC tarafından "olası kanserojen" (2B) olarak sınıflandırılmıştır; fenilketonüride uygun değildir.', 'IARC 2B 2023, EFSA 2013'),
    A('E952', 'Siklamat', 2, 'Günlük alım sınırına çocuklarda yaklaşılabilir.', 'EFSA 2010'),
    A('E954', 'Sakarin', 1, 'EFSA 2024’te günlük alım sınırını artırdı.', 'EFSA 2024'),
    A('E955', 'Sükraloz', 2, 'Tatlandırıcılarla ilgili gözlemsel çalışmalar sürmektedir.', 'WHO 2023'),
    A('E960', 'Steviol glikozitleri', 0, 'Bilinen bir endişe yok.', 'EFSA 2015'),
    A('E965', 'Maltitol', 1, 'Fazla tüketimde sindirim rahatsızlığı yapabilir.', 'AB 1333/2008'),
    A('E420', 'Sorbitol', 1, 'Fazla tüketimde sindirim rahatsızlığı yapabilir.', 'AB 1333/2008'),

    // Diğer
    A('E500', 'Sodyum karbonatlar', 0, 'Bilinen bir endişe yok.', 'AB 1333/2008'),
    A('E503', 'Amonyum karbonatlar', 0, 'Bilinen bir endişe yok.', 'AB 1333/2008'),
    A('E509', 'Kalsiyum klorür', 0, 'Bilinen bir endişe yok.', 'AB 1333/2008'),
    A('E551', 'Silisyum dioksit', 1, 'EFSA nanoparçacıklarla ilgili ek veri istemiştir.', 'EFSA 2018'),
    A('E1422', 'Asetillenmiş dinişasta adipat', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
    A('E1442', 'Hidroksipropil dinişasta fosfat', 0, 'Bilinen bir endişe yok.', 'EFSA 2017'),
  ].map((a) => [a.code, a]),
);

/** Open Food Facts etiketi ("en:e250", "en:e472e", "en:e322i") → tablodaki kayıt. */
export function lookupAdditive(tag: string): Additive {
  const m = tag.replace(/^[a-z]{2}:/, '').toLowerCase().match(/^e(\d+)([a-z]*)/);
  if (!m) return notAssessed(tag);
  const base = `E${m[1]}`;
  return ADDITIVES[`${base}${m[2].slice(0, 1)}`] ?? ADDITIVES[base] ?? notAssessed(base + m[2]);
}

function notAssessed(code: string): Additive {
  return {
    code,
    name: 'Henüz değerlendirilmedi',
    level: null,
    note: 'Bu katkı maddesi tablomuzda henüz yok. Puanı etkilemedi; güvenli ya da riskli olduğu anlamına gelmez.',
    source: '—',
  };
}

// Enerjisiz tatlandırıcılar (Nutri-Score içecek hesabında kullanılır). Maltitol gibi şeker alkolleri dahil değildir.
const SWEETENERS = new Set(['950', '951', '952', '954', '955', '957', '959', '960', '961', '962', '969']);
export const isSweetener = (tag: string) => SWEETENERS.has(tag.toLowerCase().match(/e(\d+)/)?.[1] ?? '');
