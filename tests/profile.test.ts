import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Product } from '../src/lib/product.ts';
import { checkProfile, parseProfile, suits, type Diet, type Sensitivity } from '../src/lib/profile.ts';

const flags = (p: Partial<Product>, sensitivities: Sensitivity[], diets: Diet[] = []) =>
  checkProfile({ code: '1', ...p }, { sensitivities, diets }).map((f) => `${f.level}: ${f.title}`);
const text = (t: string) => ({ ingredients_text_tr: t });
const milk = (t: string) => flags(text(t), ['milk']);
const halal = (t: string) => flags(text(t), [], ['halal']);

test('alerjen: bildirilen ve eser miktarda olan', () => {
  assert.deepEqual(flags({ allergens_tags: ['en:milk'], traces_tags: ['en:nuts'] }, ['milk', 'nuts', 'eggs']),
    ['contains: Süt ve laktoz', 'mayContain: Sert kabuklu yemişler']);
});

test('alerjen: hiç bilgi yoksa susmaz, "bilgi yok" der', () => {
  assert.deepEqual(flags({}, ['milk']), ['unknown: Alerjen bilgisi yok']);
  assert.deepEqual(flags({}, []), []);
});

test('alerjen: etikette bildirilmemiş ama içindekilerde geçiyor', () => {
  const yes = ['contains: Süt ve laktoz'];
  for (const t of ['Buğday unu, süt tozu', 'YAĞSIZ SÜTTOZU', 'peynir altı suyu tozu', 'PEYNİR', 'tereyağı', 'whey powder']) assert.deepEqual(milk(t), yes, t);
  for (const t of ['Su, şeker', 'hindistan cevizi sütü', 'badem sütü', 'kakao yağı, cocoa butter', 'sütsüz', 'Süt içermez', 'laktozsuz']) assert.deepEqual(milk(t), [], t);
});

test('alerjen: eser miktar cümlesi "içerir" sayılmaz', () => {
  assert.deepEqual(milk('Un, şeker. Eser miktarda süt ve fındık içerebilir.'), ['mayContain: Süt ve laktoz']);
  assert.deepEqual(milk('Un, süt. Eser miktarda fındık içerebilir.'), ['contains: Süt ve laktoz']);
  assert.deepEqual(flags(text('Un, şeker, eser miktarda süt içerebilir'), ['milk', 'gluten']), ['mayContain: Süt ve laktoz']);
});

test('alerjen: "içerebilir" yalnızca kendi bölümünü hafifletir', () => {
  assert.deepEqual(flags(text('Un, süt tozu, yumurta, fındık içerebilir'), ['milk', 'eggs', 'nuts']),
    ['contains: Süt ve laktoz', 'contains: Yumurta', 'mayContain: Sert kabuklu yemişler']);
  assert.deepEqual(milk('Eser miktarda fındık içerebilir, süt tozu'), ['contains: Süt ve laktoz']);
  assert.deepEqual(flags(text('May contain traces of milk, nuts'), ['milk', 'nuts']), ['mayContain: Süt ve laktoz', 'mayContain: Sert kabuklu yemişler']);
});

test('alerjen: başka bir şeyin yokluğu alerjeni silmez', () => {
  assert.deepEqual(milk('Süt tozu koruyucu içermez'), ['contains: Süt ve laktoz']);
  assert.deepEqual(flags(text('Sugar, eggs from free range hens'), ['eggs']), ['contains: Yumurta']);
  for (const t of ['Süt ve yumurta içermez', 'süt tozu içermez', 'milk-free']) assert.deepEqual(milk(t), [], t);
});

test('alerjen: adı farklı kaynaklar', () => {
  for (const t of ['Yulaf ezmesi', 'Mısır, malt ekstresi']) assert.deepEqual(flags(text(t), ['gluten']), ['contains: Gluten (çölyak)'], t);
  for (const t of ['maltodekstrin, maltitol', 'glutensiz yulaf']) assert.deepEqual(flags(text(t), ['gluten']), [], t);
  for (const t of ['Krema', 'Ayran tozu', 'KAŞAR', 'labne']) assert.deepEqual(milk(t), ['contains: Süt ve laktoz'], t);
  for (const t of ['krema (şeker, bitkisel yağ)', 'bitkisel krema', 'fındık kreması']) assert.deepEqual(milk(t), [], t);
  assert.deepEqual(flags({ allergens_tags: ['en:sesame-seeds'] }, ['sesame']), ['contains: Susam']);
});

test('alerjen: benzer kelimeler karışmaz', () => {
  assert.deepEqual(flags(text('karabuğday, arpacık soğan'), ['gluten']), []);
  assert.deepEqual(flags(text('hindistan cevizi, soyulmuş domates'), ['nuts', 'soybeans']), []);
  assert.deepEqual(flags(text('YER FISTIĞI EZMESİ'), ['peanuts', 'nuts']), ['contains: Yer fıstığı']);
  assert.deepEqual(flags(text('Antep fıstığı'), ['peanuts', 'nuts']), ['contains: Sert kabuklu yemişler']);
});

test('helal: olağan kelimeler domuz ya da alkol sanılmaz', () => {
  for (const t of ['Bitkisel yağlardan elde edilen emülgatör', 'krom, çinko', 'biraz tuz', 'alkolsüz içecek', 'hindi jambon', 'bira mayası',
    'şeker alkolleri', 'ham şeker', 'aroma verici', 'üzüm sirkesi']) assert.deepEqual(halal(t), [], t);
});

test('helal: büyük harfle yazılmış bileşenler de yakalanır', () => {
  for (const t of ['DOMUZ YAĞI', 'ŞARAP', 'su, ETİL ALKOL', 'rom aroması', 'LİKÖR', 'pork gelatin']) assert.deepEqual(halal(t), ['contains: Helal hassasiyeti'], t);
  assert.deepEqual(halal('ŞEKER, JELATİN'), ['notice: Jelatin kaynağı belirtilmemiş']);
  assert.deepEqual(halal('jambon, tuz'), ['notice: Jambonun eti belirtilmemiş']);
  assert.deepEqual(flags({}, [], ['halal']), ['notice: Helal durumu belirsiz']);
});

test('vegan ve vejetaryen: analiz yoksa metne bakar, bilinmeyeni belirtir', () => {
  assert.deepEqual(flags({}, [], ['vegan']), ['notice: Vegan durumu belirsiz']);
  assert.deepEqual(flags(text('Şeker, bal'), [], ['vegan']), ['contains: Vegan değil']);
  assert.deepEqual(flags(text('Şeker, sığır jelatini'), [], ['vegetarian']), ['contains: Vejetaryen değil']);
  assert.deepEqual(flags({ ...text('Şeker'), ingredients_analysis_tags: ['en:vegan', 'en:vegetarian'] }, [], ['vegan']), []);
  assert.deepEqual(flags({ ingredients_text: 'sucre et sel', ingredients_analysis_tags: ['en:vegetarian'] }, [], ['vegetarian']), []);
});

test('diyabet: içecekte bardak başına şekere bakar', () => {
  const sugar = (g: number, tags?: string[]) => flags({ nutriments: { sugars_100g: g }, categories_tags: tags }, [], ['diabetes']);
  assert.deepEqual(sugar(10.6, ['en:beverages']), ['notice: Şeker oranı yüksek']);
  assert.deepEqual(sugar(10.6), []);
  assert.deepEqual(sugar(40), ['notice: Şeker oranı yüksek']);
});

test('uygunluk: içeriği bilinmeyen ürün alerjisi olana önerilmez', () => {
  const profile = { sensitivities: ['milk' as const], diets: [] };
  assert.equal(suits({ code: '1' }, profile), false);
  assert.equal(suits({ code: '1', ...text('Su') }, profile), true);
});

test('ön okuma: etiketten okunan üründe alerjen görülmezse susmaz, "doğrulanmadı" der', () => {
  const label = (p: Partial<Product>) => ({ source: 'label' as const, ...p });
  const unverified = 'unknown: Alerjenler doğrulanmadı';
  assert.deepEqual(flags(label(text('Su, şeker')), ['milk']), [unverified]);
  assert.deepEqual(flags(label(text('Süt tozu')), ['milk', 'eggs']), ['contains: Süt ve laktoz', unverified]);
  assert.deepEqual(flags(label({}), ['milk']), ['unknown: Alerjen bilgisi yok']);
  assert.deepEqual(flags(label(text('Su, şeker')), []), []); // alerjisi olmayana ek uyarı yok
  assert.deepEqual(flags({ source: 'off', ...text('Su, şeker') }, ['milk']), []);
});

test('ön okuma: alerjen "bildirilmiş" denmez, okunduğu söylenir', () => {
  const detail = (source: 'off' | 'label') => checkProfile({ code: '1', source, allergens_tags: ['en:milk'] }, { sensitivities: ['milk'], diets: [] })[0].detail;
  assert.match(detail('label'), /Etiketten okunan/);
  assert.match(detail('off'), /bildirilmiş/);
});

test('ön okuma: doğrulanmamış ürün alerjisi olana önerilmez', () => {
  const p = { code: '1', source: 'label' as const, ...text('Su') };
  assert.equal(suits(p, { sensitivities: ['milk'], diets: [] }), false);
  assert.equal(suits(p, { sensitivities: [], diets: [] }), true);
});

test('kayıtlı profil bozuksa uygulama çökmez', () => {
  const empty = { sensitivities: [], diets: [] };
  assert.deepEqual(parseProfile(null), empty);
  assert.deepEqual(parseProfile({ sensitivities: 'milk' }), empty);
  assert.deepEqual(parseProfile({ sensitivities: ['milk', 'x', 'milk'], diets: ['vegan'] }), { sensitivities: ['milk'], diets: ['vegan'] });
});
