// Ürün sayfasının bölümlerinin ortak satır düzeni.
import { StyleSheet } from 'react-native';
import { color, font } from '../../lib/theme.ts';

export const row = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 16, minHeight: 64 },
  figure: { fontFamily: font.heavy, fontSize: 18, color: color.ink, minWidth: 52, textAlign: 'right' },
  unit: { fontFamily: font.medium, fontSize: 13, color: color.muted },
  dot: { width: 8, height: 8, borderRadius: 4 },
  level: { fontFamily: font.bold, fontSize: 14 },
});
