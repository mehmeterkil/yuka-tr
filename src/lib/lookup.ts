// Barkod arama sırası ve hata ayrımı. Ağ çağrıları dışarıdan verilir, böylece test edilebilir.

/** Sunucu yanıt verdi ama başarısız (404, 429, 503...). */
export class HttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

/** Kullanıcıya gösterilecek sebep: internet mi yok, servis mi yavaş, servis mi hata veriyor? */
export type Failure = { kind: 'offline' } | { kind: 'timeout' } | { kind: 'server'; status: number };

export function describeFailure(e: unknown): Failure {
  if (e instanceof HttpError) return { kind: 'server', status: e.status };
  if (e instanceof Error && e.name === 'AbortError') return { kind: 'timeout' };
  return { kind: 'offline' };
}

type Source<T> = () => Promise<T | null>;

/**
 * Önce ana kaynak (Open Food Facts), bulunamazsa ya da hata verirse yedekler sırayla denenir.
 * Ana kaynağın 404 yanıtı hata değil "kayıtlı değil" demektir.
 * Ana kaynak hata verdiyse ve yedeklerde de yoksa, ürünün olmadığını bilemeyiz: ilk hata fırlatılır.
 */
export async function lookup<T>(main: Source<T>, fallbacks: Source<T>[]): Promise<T | null> {
  let failure: unknown;
  try {
    const found = await main();
    if (found) return found;
  } catch (e) {
    if (!(e instanceof HttpError && e.status === 404)) failure = e;
  }
  for (const source of fallbacks) {
    const found = await source().catch(() => null);
    if (found) return found;
  }
  if (failure) throw failure;
  return null;
}
