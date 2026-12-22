import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findAlternatives, isBetter, sameProductKey } from '../src/lib/alternatives.ts';
import type { Product } from '../src/lib/product.ts';
import { scoreProduct } from '../src/lib/score.ts';

test('en özel kategoriden başlar, yalnızca belirgin şekilde daha iyileri alır', async () => {
  const current = { code: 'x', nutriscore_grade: 'e', categories_tags: ['en:spreads', 'en:sweet-spreads', 'en:hazelnut-spreads'] };
  const db: Record<string, Product[]> = {
    'en:hazelnut-spreads': [
      { code: 'a', product_name: 'Fındık ezmesi', nutriscore_grade: 'c' },
      { code: 'b', product_name: 'Başka krema', nutriscore_grade: 'e' },
    ],
    'en:sweet-spreads': [{ code: 'c', product_name: 'Pekmez', nutriscore_grade: 'c' }, { code: 'a', product_name: 'Fındık ezmesi', nutriscore_grade: 'c' }],
    'en:spreads': [{ code: 'd', product_name: 'Humus', nutriscore_grade: 'a' }],
  };
  const res = await findAlternatives(current, scoreProduct(current), async (c) => db[c] ?? []);
  assert.deepEqual(res.map((r) => r.product.code), ['a', 'c', 'd']);
});

test('arama tamamen başarısızsa hata verir', async () => {
  const p = { code: 'x', nutriscore_grade: 'e', categories_tags: ['en:spreads'] };
  await assert.rejects(findAlternatives(p, scoreProduct(p), async () => { throw new Error('cors'); }));
});

test('aynı ürünün farklı kayıtları tek sayılır, markadan en fazla 2', async () => {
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
  const res = await findAlternatives(p, scoreProduct(p), async () => list);
  assert.deepEqual(res.map((r) => r.product.code), ['1', '3', '5']);
});

test('tek bir isteğin hatası bölümü düşürmez', async () => {
  const p = { code: 'x', nutriscore_grade: 'e', categories_tags: ['en:dairies', 'en:ayran'] };
  const res = await findAlternatives(p, scoreProduct(p), async (c) => {
    if (c === 'en:ayran') throw new Error('HTTP 429');
    return [{ code: 'k', product_name: 'Kefir', nutriscore_grade: 'a' }];
  });
  assert.deepEqual(res.map((r) => r.product.code), ['k']);
});

test('sunucu yeterli sonuç verirse Open Food Facts aranmaz', async () => {
  const p = { code: 'x', nutriscore_grade: 'e', categories_tags: ['en:spreads'] };
  let searched = false;
  const db = ['a', 'b', 'c'].map((c, i) => ({ code: c, brands: `M${i}`, product_name: `Ürün ${c}`, nutriscore_grade: 'b' }));
  const res = await findAlternatives(p, scoreProduct(p), async () => { searched = true; return []; }, { fromServer: async () => db });
  assert.equal(res.length, 3);
  assert.equal(searched, false);
});

test('puanı bilinmeyen üründe kötü puanlı ürün "daha iyi" sayılmaz', () => {
  const unknown = scoreProduct({ code: 'x' });
  assert.equal(isBetter(scoreProduct({ code: 'y', nutriscore_grade: 'e' }), unknown), false);
  assert.equal(isBetter(scoreProduct({ code: 'y', nutriscore_grade: 'a' }), unknown), true);
});

test('kullanıcının alerjisi olan ürün önerilmez', async () => {
  const p = { code: 'x', nutriscore_grade: 'e', categories_tags: ['en:spreads'] };
  const list = [
    { code: 'a', product_name: 'Sütlü krema', nutriscore_grade: 'a', ingredients_text_tr: 'süt tozu' },
    { code: 'b', product_name: 'Bilinmeyen', nutriscore_grade: 'a' },
    { code: 'c', product_name: 'Humus', nutriscore_grade: 'a', ingredients_text_tr: 'nohut, tahin' },
  ];
  const res = await findAlternatives(p, scoreProduct(p), async () => list, { profile: { sensitivities: ['milk'], diets: [] } });
  assert.deepEqual(res.map((r) => r.product.code), ['c']);
});
