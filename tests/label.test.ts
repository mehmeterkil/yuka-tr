import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseReading, toProduct } from '../supabase/functions/_shared/label.ts';
import { mergeProducts } from '../supabase/functions/_shared/product.ts';
import { toRow } from '../supabase/functions/_shared/row.ts';
import { isPreliminary } from '../src/lib/product.ts';
import { scoreProduct } from '../src/lib/score.ts';

const raw = (x: object = {}) => ({
  problem: 'none', product_name: 'Limonata', brand: null, quantity: '1 L', category: 'beverage',
  ingredients_text: 'Su, şeker, limon suyu', allergens: [], traces: [], additives: ['E 330', 'limon'], is_organic: false,
  per_100g: { energy_kcal: 40, fat: 0, saturated_fat: 0, carbohydrates: 10, sugars: 10, fiber: 0, proteins: 0, salt: 0.01 },
  ...x,
});
const read = (x: object = {}) => toProduct(parseReading(JSON.stringify(raw(x)))!, '8690000000005');

test('tam okunan etiket: eksik yok, katkılar E koduna çevrilir, şekerli içecek iyi çıkmaz', () => {
  const { product, missing } = read();
  assert.deepEqual(missing, []);
  assert.deepEqual(product.additives_tags, ['en:e330']);
  assert.equal(scoreProduct(product).band, 'poor');
});

test('imkânsız değerler atılır ve besin tablosu eksik sayılır', () => {
  const n = raw().per_100g;
  assert.deepEqual(read({ per_100g: { ...n, sugars: 45 } }).missing, ['nutrition']);
  assert.deepEqual(read({ per_100g: { ...n, energy_kcal: 1700 } }).missing, ['nutrition']);
  assert.deepEqual(read({ per_100g: { ...n, energy_kcal: 170 } }).missing, ['nutrition']); // kJ, kcal sanılmış
  assert.deepEqual(read({ ingredients_text: ' ' }).missing, ['ingredients']);
  // Eritritol: 100 g karbonhidrat ama 0 kcal; doğru okunmuştur.
  assert.deepEqual(read({ category: 'general', per_100g: { ...n, energy_kcal: 0, carbohydrates: 100, sugars: 0 } }).missing, []);
});

test('modelin yanıtı bozuksa çökmez', () => {
  assert.equal(parseReading('{"problem": "none", "product_na'), null);
  assert.equal(parseReading('null'), null);
  assert.equal(parseReading('{"problem":"başka"}'), null);
  const r = parseReading('{"problem":"none","allergens":["milk","uydurma"],"additives":[1,"E330"],"category":"x","per_100g":{"salt":"çok"}}')!;
  assert.deepEqual([r.allergens, r.additives, r.category, r.per_100g.salt], [['milk'], ['E330'], 'general', null]);
});

test('birleştirme: eksikler tamamlanır, bildirilen alerjen kaybolmaz', () => {
  const m = mergeProducts(
    { code: '1', product_name_tr: 'Etiketten', allergens_tags: [], source: 'label' },
    { code: '1', product_name_tr: 'OFF', image_front_url: 'foto', allergens_tags: ['en:milk'], source: 'off' },
  );
  assert.deepEqual([m.product_name_tr, m.image_front_url, m.allergens_tags, m.source], ['Etiketten', 'foto', ['en:milk'], 'label']);
});

test('birleştirme: etiketten okunan bilgi karıştıysa ürün doğrulanmış görünmez', () => {
  const off = { code: '1', product_name: 'OFF', source: 'off' as const };
  const label = { code: '1', ingredients_text_tr: 'su', source: 'label' as const };
  assert.deepEqual([mergeProducts(off, label), mergeProducts(label, off), mergeProducts(off, off)].map(isPreliminary), [true, true, false]);
  assert.equal(isPreliminary(read().product), true);
});

test('birleştirme: ayrıntılı kategori listesi korunur', () => {
  const m = mergeProducts({ code: '1', categories_tags: ['en:beverages'] }, { code: '1', categories_tags: ['en:beverages', 'en:sodas', 'en:colas'] });
  assert.equal(m.categories_tags?.length, 3);
});

test('etiketten eklenen ürün puanıyla kaydedilir, alternatiflerde çıkabilir', () => {
  const row = toRow(read().product, 'label');
  assert.equal(typeof row.score, 'number');
  assert.deepEqual([row.band, row.categories, row.countries], ['poor', ['en:beverages'], ['en:turkey']]);
});
