// Etiket fotoğraflarından ürün bilgisi çıkarma.
// Fotoğraflar küçültülüp kendi sunucumuza (Supabase Edge Function) gönderilir;
// API anahtarı asla uygulamanın içinde tutulmaz.
import type { Missing } from '../../supabase/functions/_shared/label.ts';
import type { Product } from './off.ts';
import { authHeaders, functionUrl } from './supabase.ts';

export type { Missing };
export const LABEL_API = functionUrl('read-label');

export type LabelProblem = 'setup' | 'no_label_text' | 'blurry' | 'server' | 'offline' | 'timeout';
export class LabelError extends Error {
  readonly problem: LabelProblem;
  constructor(problem: LabelProblem) {
    super(problem);
    this.problem = problem;
  }
}

export type LabelResult = { product: Product; missing: Missing[]; saved: boolean };

export function problemFor(status: number, error?: string): LabelProblem {
  if (error === 'no_label_text') return 'no_label_text';
  if (error === 'blurry') return 'blurry';
  // 404: fonksiyon yayınlanmamış; no-key: yapay zekâ anahtarı girilmemiş.
  if (status === 404 || error === 'no-key') return 'setup';
  return 'server';
}

export async function readLabel(images: string[], barcode?: string): Promise<LabelResult> {
  if (!LABEL_API) throw new LabelError('setup');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 60000);
  try {
    const res = await fetch(LABEL_API, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ images, barcode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new LabelError(problemFor(res.status, data?.error));
    if (!data?.product) throw new LabelError('server');
    return { product: { ...data.product, code: data.product.code || barcode || 'etiket' }, missing: data.missing ?? [], saved: !!data.saved };
  } catch (e) {
    if (e instanceof LabelError) throw e;
    throw new LabelError(ctrl.signal.aborted ? 'timeout' : 'offline');
  } finally {
    clearTimeout(t);
  }
}
