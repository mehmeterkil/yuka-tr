// Ürün sayfasının verisi: getirir, puanlar ve okutulan ürünü geçmişe ekler.
import { useCallback, useEffect, useState } from 'react';
import { getProduct } from '../lib/catalog.ts';
import { addToHistory } from '../lib/history.ts';
import { describeFailure, type Failure } from '../lib/http.ts';
import { displayBrand, displayName, isPreliminary, type Product } from '../lib/product.ts';
import { scoreProduct, type ScoreResult } from '../lib/score.ts';

export type ProductState =
  | { kind: 'loading' }
  | { kind: 'error'; failure: Failure }
  | { kind: 'missing' }
  | { kind: 'ready'; product: Product; score: ScoreResult; offline: boolean };

/** remember: ürün geçmişe eklensin mi? Öneriden ya da aramadan açılan ürün "okutulmuş" sayılmaz. */
export function useProduct(code: string, remember: boolean) {
  const [state, setState] = useState<ProductState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({ kind: 'loading' });
    getProduct(code).then(
      (found) => {
        if (!alive) return;
        if (!found) return setState({ kind: 'missing' });
        const { product, offline } = found;
        const score = scoreProduct(product);
        setState({ kind: 'ready', product, score, offline });
        if (remember) {
          addToHistory({ code: product.code, name: displayName(product), brand: displayBrand(product), total: score.total, scannedAt: Date.now(), preliminary: isPreliminary(product) });
        }
      },
      (e) => { if (alive) setState({ kind: 'error', failure: describeFailure(e) }); },
    );
    return () => { alive = false; };
  }, [code, remember, attempt]);

  return { state, retry: useCallback(() => setAttempt((a) => a + 1), []) };
}
