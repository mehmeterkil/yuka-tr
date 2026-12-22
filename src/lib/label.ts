// Etiket fotoğraflarından ürün bilgisi çıkarma. Fotoğraflar kendi sunucumuza (Supabase Edge
// Function) gönderilir; yapay zekâ anahtarı asla uygulamanın içinde tutulmaz.
import type { Missing } from '../../supabase/functions/_shared/label.ts';
import { deviceId } from './device.ts';
import { HttpError, TimeoutError } from './http.ts';
import type { Product } from './product.ts';
import { callFunction, supabaseReady } from './supabase.ts';

export type { Missing };
export type LabelProblem = 'setup' | 'no_label_text' | 'blurry' | 'limit' | 'server' | 'offline' | 'timeout';
export type LabelResult = { product: Product; missing: Missing[]; saved: boolean };

export class LabelError extends Error {
  readonly problem: LabelProblem;
  constructor(problem: LabelProblem) {
    super(problem);
    this.problem = problem;
  }
}

export function problemFor(e: unknown): LabelProblem {
  if (e instanceof TimeoutError) return 'timeout';
  if (!(e instanceof HttpError)) return 'offline';
  const reason = (e.body as { error?: string } | undefined)?.error;
  if (reason === 'no_label_text' || reason === 'blurry' || reason === 'limit') return reason;
  // 404: fonksiyon yayınlanmamış; no-*: anahtar, veritabanı ya da sınır tablosu eksik.
  if (e.status === 404 || reason?.startsWith('no-')) return 'setup';
  return 'server';
}

export async function readLabel(images: string[], barcode?: string): Promise<LabelResult> {
  if (!supabaseReady) throw new LabelError('setup');
  try {
    const data = await callFunction<LabelResult>('read-label', { images, barcode, device: await deviceId() }, 60_000);
    if (!data?.product) throw new LabelError('server');
    return { product: { ...data.product, source: data.product.source ?? 'label' }, missing: data.missing ?? [], saved: !!data.saved };
  } catch (e) {
    throw e instanceof LabelError ? e : new LabelError(problemFor(e));
  }
}
