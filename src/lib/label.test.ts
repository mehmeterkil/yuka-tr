import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toProduct, type LabelReading } from '../../supabase/functions/_shared/label.ts';
import { nutriScoreGrade } from '../../supabase/functions/_shared/nutriscore.ts';
import { problemFor } from './label.ts';
import { scoreProduct } from './score.ts';

const reading = (x: Partial<LabelReading> = {}): LabelReading => ({
  problem: 'none', product_name: 'Limonata', brand: null, quantity: '1 L', is_beverage: true,
  ingredients_text: 'Su, şeker, limon suyu', allergens: [], traces: [], additives: ['E 330', 'limon'], is_organic: false,
  per_100g: { energy_kcal: 40, fat: 0, saturated_fat: 0, carbohydrates: 10, sugars: 10, fiber: 0, proteins: 0, salt: 0.01 },
  ...x,
});

test('şekerli içecek yiyecek eşikleriyle değerlendirilmez', () => {
  const n = { energyKcal: 40, sugars: 10, saturatedFat: 0, salt: 0.01 };
  assert.equal(nutriScoreGrade(n), 'b');
  assert.equal(nutriScoreGrade({ ...n, beverage: true }), 'e');
  assert.notEqual(scoreProduct(toProduct(reading(), '8690000000001').product).band, 'excellent');
});

test('sınıfı olmayan içecek kategorisinden tanınır, süt genel gıda sayılır', () => {
  const nutriments = { 'energy-kcal_100g': 46, sugars_100g: 4.7, 'saturated-fat_100g': 1, salt_100g: 0.1, proteins_100g: 3 };
  const milk = scoreProduct({ code: '1', nutriments, categories_tags: ['en:beverages', 'en:dairies', 'en:milks'] });
  const drink = scoreProduct({ code: '1', nutriments, categories_tags: ['en:beverages'] });
  assert.ok(milk.nutrition! > drink.nutrition!);
});

test('tam okunan etikette eksik yok, katkılar E koduna çevrilir', () => {
  const { product, missing } = toProduct(reading(), '8690000000001');
  assert.deepEqual(missing, []);
  assert.deepEqual(product.additives_tags, ['en:e330']);
  assert.equal(product.code, '8690000000001');
});

test('imkânsız değerler atılır ve besin tablosu eksik sayılır', () => {
  const base = reading().per_100g;
  assert.deepEqual(toProduct(reading({ per_100g: { ...base, sugars: 45 } })).missing, ['nutrition']);
  assert.deepEqual(toProduct(reading({ per_100g: { ...base, energy_kcal: 1700 } })).missing, ['nutrition']);
  assert.deepEqual(toProduct(reading({ ingredients_text: ' ' })).missing, ['ingredients']);
});

test('hata sebebi fotoğrafla sunucuyu karıştırmaz', () => {
  assert.equal(problemFor(404), 'setup');
  assert.equal(problemFor(503, 'no-key'), 'setup');
  assert.equal(problemFor(422, 'no_label_text'), 'no_label_text');
  assert.equal(problemFor(502, 'ai'), 'server');
});
