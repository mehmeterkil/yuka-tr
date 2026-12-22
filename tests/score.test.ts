import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookupAdditive } from '../src/lib/additives.ts';
import type { Product } from '../src/lib/product.ts';
import { isOrganic, scoreProduct } from '../src/lib/score.ts';
import { nutriScoreGrade } from '../supabase/functions/_shared/nutriscore.ts';

const product = (x: Partial<Product>): Product => ({ code: '1', ingredients_text_tr: 'Yulaf', ...x });

test('temiz, organik, A sınıfı ürün tam puan alır', () => {
  const r = scoreProduct(product({ nutriscore_grade: 'a', labels_tags: ['en:organic'] }));
  assert.equal(r.total, 100);
  assert.equal(r.band, 'excellent');
});

test('sınırlar: E en fazla 24, D en fazla 49, yüksek seviyeli katkı en fazla 49', () => {
  const total = (x: Partial<Product>) => { const r = scoreProduct(product(x)); return [r.total, r.capped]; };
  assert.deepEqual(total({ nutriscore_grade: 'e', labels_tags: ['en:organic'] }), [24, 'nutrition']);
  assert.deepEqual(total({ nutriscore_grade: 'd', labels_tags: ['en:organic'] }), [49, 'nutrition']);
  assert.deepEqual(total({ nutriscore_grade: 'a', additives_tags: ['en:e250'] }), [49, 'additive']);
  assert.deepEqual(total({ nutriscore_grade: 'e', additives_tags: ['en:e250'] }), [18, null]);
});

test('besin verisi yoksa puan hesaplanmaz', () => {
  const r = scoreProduct(product({ additives_tags: ['en:e330'] }));
  assert.equal(r.total, null);
  assert.equal(r.additives, 30);
});

test('içindekiler bilinmiyorsa katkı puanı yoktur ve ürün "Çok iyi" olamaz', () => {
  const r = scoreProduct({ code: '1', nutriscore_grade: 'a' });
  assert.deepEqual([r.total, r.band, r.additives, r.capped], [74, 'good', null, 'ingredients']);
});

test('tabloda olmayan katkı "endişe yok" sayılmaz', () => {
  assert.equal(lookupAdditive('en:e133').level, null);
  assert.equal(lookupAdditive('en:e330').level, 0);
});

test('katkı kodu alt türleri doğru eşleşir', () => {
  assert.equal(lookupAdditive('en:e322i').code, 'E322');
  assert.equal(lookupAdditive('en:e472e').code, 'E472e');
  assert.equal(lookupAdditive('en:e150d').level, 2);
});

test('hazır sınıf yoksa kullanılan sınıf sonuçta yer alır', () => {
  const r = scoreProduct(product({
    nutriscore_grade: 'unknown',
    nutriments: { 'energy-kcal_100g': 539, sugars_100g: 56.3, 'saturated-fat_100g': 10.6, salt_100g: 0.11 },
  }));
  assert.deepEqual([r.grade, r.nutrition, r.capped], ['e', 6, 'nutrition']);
});

test('organik: yalnızca sertifika etiketleri', () => {
  const organic = (l: string) => isOrganic({ code: '1', labels_tags: [l] });
  for (const l of ['en:organic', 'en:eu-organic', 'fr:ab-agriculture-biologique']) assert.equal(organic(l), true, l);
  for (const l of ['en:biodegradable-packaging', 'en:non-organic', 'en:no-gmos']) assert.equal(organic(l), false, l);
});

test('Nutri-Score 2023: yiyecekler', () => {
  // Kakaolu fındık kreması
  assert.equal(nutriScoreGrade({ energyKcal: 539, sugars: 56.3, saturatedFat: 10.6, salt: 0.11, proteins: 6.3, fiber: 0 }), 'e');
  // Sade yulaf
  assert.equal(nutriScoreGrade({ energyKcal: 372, sugars: 1, saturatedFat: 1.2, salt: 0.01, fiber: 10, proteins: 13 }), 'a');
  assert.equal(nutriScoreGrade({ energyKcal: 100 }), null);
});

test('Nutri-Score 2023: içecekler', () => {
  const cola = { energyKcal: 42, sugars: 10.6, saturatedFat: 0, salt: 0, category: 'beverage' } as const;
  assert.equal(nutriScoreGrade(cola), 'e');
  // Şekersiz kola: 4 tatlandırıcı puanı → C, tatlandırıcısız sade çay → B
  assert.equal(nutriScoreGrade({ ...cola, energyKcal: 0.3, sugars: 0, sweetener: true }), 'c');
  assert.equal(nutriScoreGrade({ ...cola, energyKcal: 0.3, sugars: 0 }), 'b');
  assert.equal(nutriScoreGrade({ category: 'water' }), 'a');
});

test('Nutri-Score 2023: yağ ve peynir kendi kuralıyla', () => {
  const oil = { energyKcal: 899, fat: 100, saturatedFat: 14, sugars: 0, salt: 0, proteins: 0, category: 'fat' } as const;
  assert.equal(nutriScoreGrade({ ...oil, fruitsVegetablesPercent: 100 }), 'b'); // zeytinyağı
  assert.equal(nutriScoreGrade({ ...oil, energyKcal: 740, fat: 82, saturatedFat: 52 }), 'e'); // tereyağı
  const cheese = { energyKcal: 280, sugars: 0.5, saturatedFat: 14, salt: 1.5, proteins: 18 };
  // Peynirde protein her zaman sayılır; aynı değerlerle başka bir ürün E olurdu.
  assert.equal(nutriScoreGrade({ ...cheese, category: 'cheese' }), 'd');
  assert.equal(nutriScoreGrade(cheese), 'e');
});
