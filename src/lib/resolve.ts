// Bir ürünü birden çok kaynakta arama kuralı. Ağ çağrıları dışarıdan verilir, böylece test edilebilir.
import { mergeProducts, type Product } from './product.ts';
import { isComplete } from './score.ts';

export type Source = () => Promise<Product | null>;

/**
 * Ana kaynaklara aynı anda sorulur. Puanı ve içindekiler listesi olan ilk kayıt hemen döner,
 * diğeri beklenmez. İki kayıt da eksikse birleştirilir. Hiçbirinde yoksa yedek kaynağa bakılır.
 * Bir kaynak hata verdiyse ve ürün bulunamadıysa "kayıtlı değil" denemez: ilk hata fırlatılır.
 */
export async function resolveProduct(sources: Source[], fallback?: Source): Promise<Product | null> {
  const failures: unknown[] = [];
  const safe = (s: Source) => s().catch((e) => { failures.push(e); return null; });

  const found = await new Promise<(Product | null)[]>((done) => {
    const results: (Product | null)[] = sources.map(() => null);
    let left = sources.length;
    sources.forEach((s, i) => {
      safe(s).then((p) => {
        results[i] = p;
        if (p && isComplete(p)) done([p]);
        else if (--left === 0) done(results);
      });
    });
    if (!left) done(results);
  });

  const products = found.filter((p): p is Product => p !== null);
  if (products.length) return products.reduce((a, b) => mergeProducts(a, b));
  const last = fallback ? await safe(fallback) : null;
  if (last) return last;
  if (failures.length) throw failures[0];
  return null;
}
