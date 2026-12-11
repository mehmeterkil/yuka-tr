// Tasarım dili: sıcak kâğıt zemin, koyu mürekkep, editoryal serif rakamlar.
// Parlak trafik ışığı renkleri yerine toprak tonlarında, sakin bir puan skalası.

export const color = {
  paper: '#F4F1EA',
  surface: '#FBFAF6',
  sunken: '#ECE8DE',
  line: '#E0DACC',
  ink: '#191C19',
  inkSoft: '#3D423C',
  muted: '#7A7D74',
  accent: '#1F4A39',
  accentSoft: '#DCE6DF',
  onAccent: '#F4F1EA',
  warn: '#9A5B1E',
  warnSoft: '#F3E6D3',

  // Puan skalası
  excellent: '#2E6E4B',
  good: '#7C9A45',
  fair: '#C98A2E',
  poor: '#A9462E',
} as const;

export const font = {
  display: 'Fraunces_500Medium',
  displayItalic: 'Fraunces_400Regular_Italic',
  displayBold: 'Fraunces_600SemiBold',
  body: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;

export const type = {
  eyebrow: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 1.4, color: color.muted },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36, color: color.ink, letterSpacing: -0.4 },
  heading: { fontFamily: font.display, fontSize: 22, lineHeight: 28, color: color.ink, letterSpacing: -0.2 },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.inkSoft },
  bodyStrong: { fontFamily: font.semibold, fontSize: 15, lineHeight: 22, color: color.ink },
  small: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted },
  label: { fontFamily: font.semibold, fontSize: 14, color: color.ink },
} as const;

/** Türkçe büyük harf (i → İ). textTransform: 'uppercase' yerel ayara duyarlı değildir. */
export const upper = (t: string) => t.toLocaleUpperCase('tr-TR');
