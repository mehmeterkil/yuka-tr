// React Native Text'in yerine geçer: uygulama içi yazı boyutu ayarını uygular.
import { Text as RNText, StyleSheet, type TextProps } from 'react-native';
import { useTextScale } from '../lib/textScale.ts';

export function Text({ style, ...rest }: TextProps) {
  const k = useTextScale();
  let scaled = style;
  if (k !== 1) {
    const flat = StyleSheet.flatten(style) ?? {};
    scaled = {
      ...flat,
      ...(typeof flat.fontSize === 'number' && { fontSize: flat.fontSize * k }),
      ...(typeof flat.lineHeight === 'number' && { lineHeight: flat.lineHeight * k }),
    };
  }
  // Sistem ölçeği çok büyükse düzen bozulmasın diye üst sınır.
  return <RNText maxFontSizeMultiplier={1.6} {...rest} style={scaled} />;
}
