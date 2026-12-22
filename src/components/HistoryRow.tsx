// Okutulan ürün satırı (ana sayfa ve geçmiş ortak kullanır).
import { router } from 'expo-router';
import { isLocalCode } from '../lib/catalog.ts';
import { dayLabel, type HistoryItem } from '../lib/history.ts';
import { detailLine, ProductRow } from './ProductRow.tsx';

export const openProduct = (code: string) => router.push({ pathname: '/product/[code]', params: { code } });

export function HistoryRow({ item, showBrand }: { item: HistoryItem; showBrand?: boolean }) {
  // Eski sürümün geçmişinde işaret yok; yalnızca bu telefonda duran ürün her zaman etiketten okunmuştur.
  const preliminary = item.preliminary || isLocalCode(item.code);
  return (
    <ProductRow
      name={item.name}
      detail={detailLine({ preliminary }, showBrand && item.brand, dayLabel(item.scannedAt))}
      total={item.total}
      preliminary={preliminary}
      roomy={showBrand}
      onPress={() => openProduct(item.code)}
    />
  );
}
