import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HttpError, TimeoutError } from '../src/lib/http.ts';
import { nameFilter } from '../src/lib/nameFilter.ts';
import type { Product } from '../src/lib/product.ts';
import { plain, searchProducts, searchWords, type Hit, type Sources } from '../src/lib/search.ts';

const p = (code: string, name: string, extra: Partial<Product> = {}): Product => ({ code, product_name_tr: name, source: 'off', ...extra });
const scored = { nutriscore_grade: 'b', ingredients_text: 'su' };
const gives = (...list: Product[]) => async () => list;
const fails = (e: Error) => async () => { throw e; };
const offline = new TypeError('Network request failed');
const sources = (s: Partial<Sources> = {}): Sources => ({ local: async () => [], remote: [gives(), gives()], wider: gives(), ...s });
const find = async (q: string, s: Partial<Sources>) => searchProducts(searchWords(q), sources(s));
const names = async (q: string, ...list: Product[]) => (await find(q, { remote: [gives(...list)] })).hits.map((h) => h.name);

test('arama: Türkçe harf, büyük harf ve aksan farkı bulmayı engellemez', async () => {
  for (const q of ['çikolata', 'CIKOLATA', 'ÇİKOLATA', 'cikolata']) assert.deepEqual(await names(q, p('1', 'SÜTLÜ ÇİKOLATA')), ['SÜTLÜ ÇİKOLATA'], q);
  for (const q of ['fıstık', 'FISTIK', 'fistik']) assert.deepEqual(await names(q, p('1', 'Yer Fıstığı Ezmesi')), ['Yer Fıstığı Ezmesi'], q);
  assert.equal(plain('FISTIK'), plain('fıstık'));
});

test('arama: bütün kelimeler adda ya da markada geçmeli', async () => {
  const list = [p('1', 'Limonata', { brands: 'Örnek' }), p('2', 'Portakal suyu', { brands: 'Örnek' }), p('3', 'Limonata', { brands: 'Başka' })];
  assert.deepEqual((await find('örnek limonata', { remote: [gives(...list)] })).hits.map((h) => h.code), ['1']);
});

test('arama: adı aranan kelimeyle başlayan önce, kelime ortasında geçen sonra', async () => {
  assert.deepEqual(await names('süt', p('1', 'Peynir altı kesütü'), p('2', 'Yağlı Süt'), p('3', 'Süt 1 L')), ['Süt 1 L', 'Yağlı Süt', 'Peynir altı kesütü']);
});

test('arama: boş ve tek harflik sorgu aranmaz, işaretler atılır', () => {
  assert.deepEqual([searchWords('  '), searchWords('a'), searchWords('"),(*')], [[], [], []]);
  assert.deepEqual(searchWords("Lay's %100 (tuzlu)"), ['Lay', 's', '100', 'tuzlu']);
});

test('arama: etiketten okunan ürün "ön okuma" işaretini taşır, başka kaynak silemez', async () => {
  const label = p('1', 'Limonata', { ...scored, source: 'label' });
  for (const remote of [[gives(label), gives(p('1', 'Limonata'))], [gives(p('1', 'Limonata')), gives(label)]]) {
    const { hits } = await find('limonata', { remote });
    assert.deepEqual([hits.length, hits[0].preliminary, typeof hits[0].total], [1, true, 'number']);
  }
  assert.equal((await find('limonata', { remote: [gives(p('2', 'Limonata'))] })).hits[0].preliminary, false);
});

test('arama: telefondaki eski kayıt, sunucudaki güncel bilgiyle yenilenir', async () => {
  const local = async (): Promise<Hit[]> => [{ code: '1', name: 'Limonata', total: 90 }, { code: 'etiket-1', name: 'Ev limonatası', total: null, preliminary: true }];
  const { hits } = await find('limonata', { local, remote: [gives(p('1', 'Limonata', { ...scored, source: 'label' }))] });
  assert.deepEqual(hits.map((h) => [h.code, h.preliminary]), [['1', true], ['etiket-1', true]]);
  assert.notEqual(hits[0].total, 90);
});

test('arama: hiçbir yerde yoksa Türkiye dışına da bakılır, varsa bakılmaz', async () => {
  let asked = 0;
  const wider = async () => { asked++; return [p('9', 'Limonata')]; };
  assert.equal((await find('limonata', { wider })).hits.length, 1);
  await find('limonata', { wider, remote: [gives(p('1', 'Limonata'))] });
  assert.equal(asked, 1);
});

test('arama: bulunamadı, internet yok ve sunucu hatası birbirinden ayrılır', async () => {
  assert.deepEqual(await find('yok', {}), { hits: [], failure: null });
  assert.deepEqual((await find('su', { remote: [fails(offline), fails(offline)] })).failure, { kind: 'offline' });
  assert.deepEqual((await find('su', { remote: [fails(offline), fails(new HttpError(503))] })).failure, { kind: 'server', status: 503 });
  assert.deepEqual((await find('su', { remote: [gives(), fails(new TimeoutError())] })).failure, { kind: 'timeout' });
  // Bir kaynak yanıt verdiyse internet vardır.
  assert.notEqual((await find('su', { remote: [gives(), fails(offline)] })).failure?.kind, 'offline');
});

test('arama: internet yokken telefondaki ürünler bulunur ve eksik olduğu söylenir', async () => {
  const local = async (): Promise<Hit[]> => [{ code: '1', name: 'Su', total: 90 }];
  const { hits, failure } = await find('su', { local, remote: [fails(offline), fails(offline)] });
  assert.deepEqual([hits.length, failure], [1, { kind: 'offline' }]);
});

test('arama: geç gelen kaynak, ekrandaki satırların yerini değiştirmez', async () => {
  const seen: string[][] = [];
  const slow = () => new Promise<Product[]>((r) => setTimeout(r, 20, [p('2', 'Süt')]));
  await searchProducts(['süt'], sources({ remote: [gives(p('1', 'Yağlı süt')), slow] }), (h) => seen.push(h.map((x) => x.code)));
  assert.deepEqual(seen, [['1'], ['1', '2']]);
});

test('arama: veritabanı süzgeci her harfin bütün yazılışlarını arar', () => {
  assert.equal(nameFilter(['kış']), '(or(name.imatch."k[iıİI][sşŞS]",brand.imatch."k[iıİI][sşŞS]"))');
  assert.match(nameFilter(['ek']), /"e\[kKğĞ\]"/);
  assert.equal((nameFilter(['a', 'b']).match(/or\(/g) ?? []).length, 2);
});
