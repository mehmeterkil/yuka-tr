// Barkod doğrulama ve tek biçime getirme. Kamera, elle giriş ve sunucu aynı kuralı kullanır.

/** GS1 kontrol basamağı: son hane, diğerlerinden hesaplanan değere uymalı. */
export function hasValidCheckDigit(code: string): boolean {
  if (!/^\d{8,14}$/.test(code)) return false;
  let sum = 0;
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(code[i]) * weight;
  return (10 - (sum % 10)) % 10 === Number(code[code.length - 1]);
}

/** Kısaltılmış UPC-E'yi (8 hane) 12 haneli UPC-A'ya açar. */
function expandUpcE(code: string): string | null {
  const m = code.match(/^([01])(\d{6})(\d)$/);
  if (!m) return null;
  const [, system, d, check] = m;
  const last = d[5];
  const body =
    last <= '2' ? `${d.slice(0, 2)}${last}0000${d.slice(2, 5)}`
    : last === '3' ? `${d.slice(0, 3)}00000${d.slice(3, 5)}`
    : last === '4' ? `${d.slice(0, 4)}00000${d[4]}`
    : `${d.slice(0, 5)}0000${last}`;
  return `${system}${body}${check}`;
}

/**
 * Barkodu veritabanlarının kullandığı biçime getirir (EAN-8 ya da EAN-13).
 * Yanlış okunmuş barkodda null döner. type: kameranın bildirdiği barkod türü.
 */
export function normalizeBarcode(raw: string, type = ''): string | null {
  const digits = raw.replace(/\s/g, '');
  if (!/^\d{8,14}$/.test(digits)) return null;
  if (digits.length === 8 && (/upc[-_ ]?e/i.test(type) || !hasValidCheckDigit(digits))) {
    const upc = expandUpcE(digits);
    return upc && hasValidCheckDigit(upc) ? `0${upc}` : null;
  }
  if (!hasValidCheckDigit(digits)) return null;
  if (digits.length === 12) return `0${digits}`;
  if (digits.length === 14 && digits[0] === '0') return digits.slice(1);
  return digits;
}

/**
 * 20-29 ile başlayan 13 haneli kodları mağazalar kendisi verir (tartılı peynir, kasap ürünü).
 * Aynı kod başka markette başka üründür; bu yüzden herkesin gördüğü veritabanına yazılmaz.
 */
export const isStoreBarcode = (code: string) => /^2\d{12}$/.test(code);
