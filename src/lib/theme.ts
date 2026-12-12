// Tasarım dili "Grafit + nane": koyu antrasit zemin (yumuşak geçişli), bir ton açık
// kartlar, tek vurgu rengi nane yeşili. Başlık ve rakamlarda Manrope ExtraBold.

export const color = {
  bgTop: '#2A2E33',
  paper: '#1E2226', // ekran zemini (geçişin alt tonu)
  surface: '#353A40', // kart
  raised: '#3F454C', // kart içindeki görsel alanı, iskelet
  sunken: '#2A2E33',
  line: 'rgba(255,255,255,0.07)',
  ink: '#F4F5F2',
  inkSoft: '#D3D7DB',
  muted: '#A3A9B0',
  faint: '#8E949B',
  accent: '#5FD4A0',
  accentSoft: 'rgba(95,212,160,0.14)',
  onAccent: '#0F2A1E',
  warn: '#F2B65C',
  warnSoft: 'rgba(242,182,92,0.14)',
  scoreCard: '#1A1D21',
  tabBar: 'rgba(53,58,64,0.94)',

  // Puan skalası (koyu zeminde okunacak tonlar)
  excellent: '#4FCB8A',
  good: '#A9CF5C',
  fair: '#F0A84A',
  poor: '#F2694B',
} as const;

/** Bir rengi saydamlıkla döndürür: tint('#4FCB8A', 0.18) */
export function tint(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export const font = {
  display: 'Manrope_800ExtraBold',
  body: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  heavy: 'Manrope_800ExtraBold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 24, xl: 28, pill: 999 } as const;

/** Yüzen sekme çubuğunun kapladığı alan; kaydırılan içerik bunun kadar alttan boşluk bırakır. */
export const TAB_SPACE = 112;

export const type = {
  eyebrow: { fontFamily: font.semibold, fontSize: 15, color: color.muted },
  title: { fontFamily: font.display, fontSize: 34, lineHeight: 38, color: color.ink, letterSpacing: -1.2 },
  heading: { fontFamily: font.display, fontSize: 22, lineHeight: 28, color: color.ink, letterSpacing: -0.5 },
  section: { fontFamily: font.display, fontSize: 19, lineHeight: 24, color: color.ink, letterSpacing: -0.3 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 23, color: color.inkSoft },
  bodyStrong: { fontFamily: font.bold, fontSize: 17, lineHeight: 23, color: color.ink, letterSpacing: -0.2 },
  small: { fontFamily: font.body, fontSize: 15, lineHeight: 20, color: color.muted },
  label: { fontFamily: font.bold, fontSize: 15, color: color.ink },
} as const;

/** Türkçe büyük harf (i → İ). textTransform: 'uppercase' yerel ayara duyarlı değildir. */
export const upper = (t: string) => t.toLocaleUpperCase('tr-TR');
