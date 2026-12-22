import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isStoreBarcode, normalizeBarcode } from '../src/lib/barcode.ts';
import { createScanGate } from '../src/lib/scanGate.ts';

test('kontrol basamağı tutmayan barkod kabul edilmez', () => {
  assert.equal(normalizeBarcode('3017620422003'), '3017620422003');
  assert.equal(normalizeBarcode('3017620422004'), null);
  assert.equal(normalizeBarcode('96385074'), '96385074');
  assert.equal(normalizeBarcode('abc'), null);
});

test('UPC kodları 13 haneye çevrilir', () => {
  assert.equal(normalizeBarcode('036000291452'), '0036000291452');
  assert.equal(normalizeBarcode('04252614', 'upc_e'), '0042100005264');
  assert.equal(normalizeBarcode('03017620422003'), '3017620422003');
});

test('mağazanın kendi verdiği barkod ayırt edilir', () => {
  assert.equal(isStoreBarcode('2712345678901'), true);
  assert.equal(isStoreBarcode('8690000000001'), false);
});

test('tarayıcı: üründen dönünce aynı ürün hemen yeniden açılmaz', () => {
  let t = 0;
  const gate = createScanGate(() => t);
  const code = '3017620422003';
  assert.equal(gate.accept(code), null); // ekran henüz açılmadı
  gate.reopen();
  assert.equal(gate.accept('3017620422004'), null); // yanlış okuma
  assert.equal(gate.accept(code), code);
  assert.equal(gate.accept(code), null); // ürün açılırken gelen ikinci okuma
  t = 10_000;
  gate.reopen();
  assert.equal(gate.accept(code), null);
  assert.equal(gate.accept('96385074'), '96385074'); // başka ürün hemen açılır
  t = 20_000;
  gate.reopen();
  t = 24_500;
  assert.equal(gate.accept('96385074'), '96385074'); // bilerek tekrar okutulabilir
});
