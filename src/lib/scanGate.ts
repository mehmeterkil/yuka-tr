// Kameradan gelen okumaları süzer: yanlış okunmuş barkodu ve üründen geri dönünce
// hâlâ kadrajda duran aynı ürünü yeniden açmayı önler.
import { normalizeBarcode } from './barcode.ts';

const SAME_PRODUCT_PAUSE = 4000; // ms

export function createScanGate(now: () => number = Date.now) {
  let open = false;
  let last = '';
  let reopenedAt = 0;
  return {
    /** Tarayıcı ekranı görünür oldu. */
    reopen() { open = true; reopenedAt = now(); },
    close() { open = false; },
    /** Açılacak ürünün barkodu; okuma yok sayılacaksa null. */
    accept(data: string, type?: string): string | null {
      if (!open) return null;
      const code = normalizeBarcode(data, type);
      if (!code) return null;
      if (code === last && now() - reopenedAt < SAME_PRODUCT_PAUSE) return null;
      open = false;
      last = code;
      return code;
    },
  };
}
