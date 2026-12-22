import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromSal } from '../supabase/functions/_shared/sal.ts';

const front = (images: unknown, extra = {}) => fromSal({ code: '86945455', product_name: 'A', images, ...extra });

test('ön yüz fotoğrafının adresi seçili fotoğraftan kurulur', () => {
  const p = front({ selected: { front: { en: { rev: 7 }, tr: { rev: 4 } } } });
  assert.equal(p.image_front_url, 'https://images.openfoodfacts.org/images/products/000/008/694/5455/front_tr.4.400.jpg');
  assert.equal(p.image_front_small_url, 'https://images.openfoodfacts.org/images/products/000/008/694/5455/front_tr.4.200.jpg');
});

test('servisin verdiği adres önceliklidir, fotoğraf yoksa alan boş kalır', () => {
  assert.equal(front({ selected: { front: { tr: { rev: 4 } } } }, { image_front_url: 'x' }).image_front_url, 'x');
  for (const images of [undefined, null, {}, { selected: {} }, { selected: { front: {} } }, 'bozuk']) assert.equal(front(images).image_front_url, undefined);
});
