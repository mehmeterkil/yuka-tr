import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeFailure, HttpError, lookup } from './lookup.ts';

const gives = <T>(v: T) => async () => v;
const fails = (e: Error) => async () => { throw e; };

test('404 "kayıtlı değil" sayılır, bağlantı hatası değil', async () => {
  assert.equal(await lookup(fails(new HttpError(404)), [gives(null)]), null);
});

test('ana kaynakta yoksa yedekteki ürün döner', async () => {
  assert.equal(await lookup<string>(fails(new HttpError(404)), [gives('db')]), 'db');
  assert.equal(await lookup<string>(gives(null), [gives(null), gives('arama')]), 'arama');
});

test('ana kaynak çökse de yedekteki ürün döner', async () => {
  assert.equal(await lookup<string>(fails(new HttpError(503)), [fails(new Error('x')), gives('arama')]), 'arama');
});

test('ana kaynak hata verdi ve yedekte yoksa ilk hata fırlatılır', async () => {
  await assert.rejects(lookup(fails(new HttpError(503)), [gives(null)]), /HTTP 503/);
});

test('hata sebebi ayrılır', () => {
  assert.deepEqual(describeFailure(new HttpError(503)), { kind: 'server', status: 503 });
  assert.deepEqual(describeFailure(Object.assign(new Error('Aborted'), { name: 'AbortError' })), { kind: 'timeout' });
  assert.deepEqual(describeFailure(new TypeError('Network request failed')), { kind: 'offline' });
});
