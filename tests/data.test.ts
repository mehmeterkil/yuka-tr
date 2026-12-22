import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDiskCache } from '../src/lib/diskCache.ts';
import { describeFailure, HttpError, requestJson, TimeoutError } from '../src/lib/http.ts';
import type { Product } from '../src/lib/product.ts';
import { resolveProduct, type Source } from '../src/lib/resolve.ts';

const full: Product = { code: '1', product_name: 'Tam', nutriscore_grade: 'b', ingredients_text: 'su' };
const bare: Product = { code: '1', product_name: 'Eksik', image_front_url: 'foto' };
const gives = (p: Product | null, ms = 0): Source => () => new Promise((r) => setTimeout(r, ms, p));
const fails = (e: Error): Source => async () => { throw e; };

test('tam kayıt gelince yavaş kaynak beklenmez', async () => {
  const started = Date.now();
  assert.equal((await resolveProduct([gives(full), gives(bare, 2000)]))?.product_name, 'Tam');
  assert.ok(Date.now() - started < 500);
});

test('eksik kayıt gelirse diğer kaynaktaki tam kayıt beklenir', async () => {
  assert.equal((await resolveProduct([gives(bare), gives(full, 20)]))?.product_name, 'Tam');
});

test('iki eksik kayıt birleştirilir', async () => {
  const p = await resolveProduct([gives({ code: '1', product_name: 'A' }), gives(bare)]);
  assert.deepEqual([p?.product_name, p?.image_front_url], ['A', 'foto']);
});

test('hiçbir yerde yoksa null; bir kaynak çöktüyse "kayıtlı değil" denmez', async () => {
  assert.equal(await resolveProduct([gives(null), gives(null)], gives(null)), null);
  assert.equal((await resolveProduct([gives(null), fails(new HttpError(503))], gives(full)))?.product_name, 'Tam');
  await assert.rejects(resolveProduct([gives(null), fails(new HttpError(503))], gives(null)), /HTTP 503/);
});

test('hata sebebi ayrılır', () => {
  assert.deepEqual(describeFailure(new HttpError(503)), { kind: 'server', status: 503 });
  assert.deepEqual(describeFailure(new TimeoutError()), { kind: 'timeout' });
  assert.deepEqual(describeFailure(new TypeError('Network request failed')), { kind: 'offline' });
});

test('yanıt vermeyen sunucu zaman aşımı sayılır, internet yok sayılmaz', async (t) => {
  t.mock.method(globalThis, 'fetch', (_: string, init: RequestInit) =>
    new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(new Error('Aborted')))));
  await assert.rejects(requestJson('https://ornek.test', { timeoutMs: 10 }), TimeoutError);
});

test('önbellek sınırı aşmaz, en eskiyi siler, süresi dolanı vermez', async () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: async (k: string) => data.get(k) ?? null,
    setItem: async (k: string, v: string) => { data.set(k, v); },
    removeItem: async (k: string) => { data.delete(k); },
  };
  const cache = createDiskCache<number>(storage, 'p:', 3);
  await Promise.all([1, 2, 3, 4, 5].map((n) => cache.put(String(n), n)));
  assert.equal(data.size, 4); // 3 kayıt + dizin
  assert.deepEqual([await cache.get('1'), await cache.get('5')], [null, 5]);
  assert.equal(await createDiskCache<number>(storage, 'p:', 3, 0).get('5'), null);
});
