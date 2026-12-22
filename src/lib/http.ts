// Ağ istekleri: zaman aşımı ve hata sebebini ayırma. Bütün istekler buradan geçer.

/** Sunucu yanıt verdi ama başarısız (404, 429, 503...). */
export class HttpError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, body?: unknown) {
    super(`HTTP ${status}`);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
  }
}

export class TimeoutError extends Error {
  constructor() {
    super('timeout');
    this.name = 'TimeoutError';
  }
}

/** Kullanıcıya gösterilecek sebep: internet mi yok, servis mi yavaş, servis mi hata veriyor? */
export type Failure = { kind: 'offline' } | { kind: 'timeout' } | { kind: 'server'; status: number };

export function describeFailure(e: unknown): Failure {
  if (e instanceof HttpError) return { kind: 'server', status: e.status };
  if (e instanceof TimeoutError) return { kind: 'timeout' };
  return { kind: 'offline' };
}

export async function requestJson<T>(url: string, init: RequestInit & { timeoutMs: number }): Promise<T> {
  const { timeoutMs, ...rest } = init;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...rest, signal: ctrl.signal });
    const body = await res.json().catch(() => {
      if (ctrl.signal.aborted) throw new TimeoutError();
      return undefined;
    });
    if (!res.ok) throw new HttpError(res.status, body);
    if (body === undefined) throw new HttpError(502); // 200 ama JSON değil: servis bozuk
    return body as T;
  } catch (e) {
    if (ctrl.signal.aborted && !(e instanceof HttpError)) throw new TimeoutError();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
