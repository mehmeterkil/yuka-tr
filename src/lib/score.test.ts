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

test('alternatifler: en özel kategoriden başlar, yalnızca belirgin şekilde daha iyileri alır', async () => {
  const { findAlternatives } = await import('./alternatives.ts');
  const current = { code: 'x', nutriscore_grade: 'e', categories_tags: ['en:spreads', 'en:sweet-spreads', 'en:hazelnut-spreads'] };
  const db: Record<string, any[]> = {
    'en:hazelnut-spreads': [
      { code: 'a', product_name: 'Fındık ezmesi', nutriscore_grade: 'c' },
      { code: 'b', product_name: 'Başka krema', nutriscore_grade: 'e' },
    ],
    'en:sweet-spreads': [{ code: 'c', product_name: 'Pekmez', nutriscore_grade: 'c' }, { code: 'a', product_name: 'Fındık ezmesi', nutriscore_grade: 'c' }],
    'en:spreads': [{ code: 'd', product_name: 'Humus', nutriscore_grade: 'a' }],
  };
  const res = await findAlternatives(current, (await import('./score.ts')).scoreProduct(current), async (c) => db[c] ?? []);
  assert.deepEqual(res.map((r) => r.product.code), ['a', 'c', 'd']);
});

test('alternatifler: arama tamamen başarısızsa hata verir', async () => {
  const { findAlternatives } = await import('./alternatives.ts');
  const p = { code: 'x', nutriscore_grade: 'e', categories_tags: ['en:spreads'] };
  await assert.rejects(findAlternatives(p, (await import('./score.ts')).scoreProduct(p), async () => { throw new Error('cors'); }));
});

test('alternatifler: aynı ürünün farklı kayıtları tek sayılır, markadan en fazla 2', async () => {
  const { findAlternatives, sameProductKey } = await import('./alternatives.ts');
  assert.equal(
    sameProductKey({ code: '1', brands: 'Coca-Cola', product_name: 'Coca-Cola Şekersiz' }),
    sameProductKey({ code: '2', brands: 'Coca-Cola', product_name: 'Coca-Cola Zero Sugar Şekersiz 1 L' }),
  );
  const p = { code: 'x', brands: 'Coca-Cola', product_name: 'Coca-Cola', nutriscore_grade: 'e', categories_tags: ['en:sodas'] };
  const list = [
    { code: '1', brands: 'Coca-Cola', product_name: 'Coca-Cola Şekersiz', nutriscore_grade: 'b' },
    { code: '2', brands: 'Coca-Cola', product_name: 'Coca-Cola Zero Sugar Şekersiz 1 L', nutriscore_grade: 'b' },
    { code: '3', brands: 'Coca-Cola', product_name: 'Coca-Cola Light', nutriscore_grade: 'b' },
    { code: '4', brands: 'Coca-Cola', product_name: 'Fanta Zero', nutriscore_grade: 'b' },
    { code: '5', brands: 'Pepsi', product_name: 'Pepsi Zero Sugar', nutriscore_grade: 'b' },
  ];
  const res = await findAlternatives(p, (await import('./score.ts')).scoreProduct(p), async () => list);
  assert.deepEqual(res.map((r) => r.product.code), ['1', '3', '5']);
});

test('alternatifler: tek bir isteğin hatası bölümü düşürmez', async () => {
  const { findAlternatives } = await import('./alternatives.ts');
  const p = { code: 'x', nutriscore_grade: 'e', categories_tags: ['en:dairies', 'en:ayran'] };
  const res = await findAlternatives(p, (await import('./score.ts')).scoreProduct(p), async (c) => {
    if (c === 'en:ayran') throw new Error('HTTP 429');
    return [{ code: 'k', product_name: 'Kefir', nutriscore_grade: 'a' }];
  });
  assert.deepEqual(res.map((r) => r.product.code), ['k']);
});
