import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { color } from '../../lib/theme.ts';
import { Icon } from '../Icon.tsx';

/** Ürün fotoğrafı: açık zeminli karo; fotoğraf yoksa ya da açılmazsa sade bir yer tutucu. */
export function ProductPhoto({ uri }: { uri?: string }) {
  const [broken, setBroken] = useState(false);
  const show = !!uri && !broken;
  return (
    <View style={[s.photo, !show && s.empty]}>
      {show
        ? <Image source={uri} style={s.image} contentFit="contain" transition={200} onError={() => setBroken(true)} accessibilityLabel="Ürün fotoğrafı" />
        : <Icon name="leaf" size={30} color={color.muted} strokeWidth={1.7} />}
    </View>
  );
}

const s = StyleSheet.create({
  photo: { width: 96, height: 112, borderRadius: 20, backgroundColor: '#F7F7F4', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { position: 'absolute', top: 8, left: 8, right: 8, bottom: 8 },
  empty: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
});
