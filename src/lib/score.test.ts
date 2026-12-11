/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreProduct } from './score.ts';
import { lookupAdditive } from './additives.ts';
import { checkProfile } from './profile.ts';

test('temiz, organik, A sınıfı ürün tam puan alır', () => {
  const r = scoreProduct({ code: '1', nutriscore_grade: 'a', additives_tags: [], labels_tags: ['en:organic'] });
  assert.equal(r.total, 100);
  assert.equal(r.band, 'excellent');
});

test('yüksek riskli katkı toplamı 49 ile sınırlar', () => {
  const r = scoreProduct({ code: '2', nutriscore_grade: 'a', additives_tags: ['en:e250'] });
  assert.equal(r.total, 49);
  assert.equal(r.capped, 'additive');
});

test('besin verisi yoksa puan hesaplanmaz', () => {
  const r = scoreProduct({ code: '3', additives_tags: ['en:e330'] });
  assert.equal(r.total, null);
  assert.equal(r.additives, 30);
});

test('katkı kodu alt türleri doğru eşleşir', () => {
  assert.equal(lookupAdditive('en:e322i').code, 'E322');
  assert.equal(lookupAdditive('en:e472e').code, 'E472e');
  assert.equal(lookupAdditive('en:e150d').level, 2);
  assert.equal(lookupAdditive('en:e9999').name, 'Değerlendirilmemiş katkı');
});

test('profil: alerjen ve eser miktar uyarısı', () => {
  const f = checkProfile(
    { code: '4', allergens_tags: ['en:milk'], traces_tags: ['en:nuts'] },
    { sensitivities: ['milk', 'nuts', 'eggs'], diets: [] },
  );
  assert.deepEqual(f.map((x) => x.level), ['contains', 'mayContain']);
});

test('profil: diyabet için yüksek şeker', () => {
  const f = checkProfile({ code: '5', nutriments: { sugars_100g: 40 } }, { sensitivities: [], diets: ['diabetes'] });
  assert.equal(f[0].title, 'Şeker oranı yüksek');
});

test('Nutri-Score E olan ürün en fazla 24 alır', () => {
  const r = scoreProduct({ code: '6', nutriscore_grade: 'e', additives_tags: [], labels_tags: ['en:organic'] });
  assert.equal(r.total, 24);
  assert.equal(r.band, 'poor');
  assert.equal(r.capped, 'nutrition');
});
