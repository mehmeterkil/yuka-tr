// Puan kartı: koyu kart, puanın rengine göre köşe parıltısı, sayarak artan rakam
// ve renk geçişli cetvel üzerinde kayan işaretçi.
import { useEffect, useId, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from '../hooks/useReducedMotion.ts';
import { BAND_LABEL, type Band } from '../lib/score.ts';
import { color, font, radius, space, tint } from '../lib/theme.ts';
import { Text } from './Text.tsx';

export function bandColor(band: Band | null) {
  return band ? color[band] : color.muted;
}

const native = Platform.OS !== 'web';

/** preliminary: puan doğrulanmamış bir etiket okumasından geliyor. */
export function ScoreMark({ total, band, preliminary }: { total: number | null; band: Band | null; preliminary?: boolean }) {
  const c = bandColor(band);
  const spoken = (preliminary ? 'Ön okuma, doğrulanmadı. ' : '') + (total === null ? 'Puan hesaplanamadı, veri eksik' : `Puan ${total} / 100, ${band ? BAND_LABEL[band] : ''}`);
  const progress = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  const [barW, setBarW] = useState(0);
  const reduced = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');

  useEffect(() => {
    if (total === null || reduced === null) return;
    if (reduced) {
      progress.setValue(1);
      setShown(total);
      return;
    }
    progress.setValue(0);
    const id = progress.addListener(({ value }) => setShown(Math.round(value * total)));
    Animated.timing(progress, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => progress.removeListener(id);
  }, [total, progress, reduced]);

  const target = total === null ? 0 : Math.min(98, Math.max(2, total)) / 100;
  const markerX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, target * barW] });

  return (
    <View style={s.card} accessible accessibilityLabel={spoken}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={`glow${uid}`} cx="1" cy="0" r="0.85" fx="1" fy="0">
              <Stop offset="0" stopColor={c} stopOpacity={0.5} />
              <Stop offset="1" stopColor={c} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#glow${uid})`} />
        </Svg>
      </View>

      <View style={s.top}>
        <View>
          <Text style={s.caption}>{preliminary ? 'Ön okuma puanı' : 'Sağlık puanı'}</Text>
          <View style={s.numberRow}>
            <Text style={[s.number, total === null && { color: color.muted }]}>{total === null ? '—' : shown}</Text>
            <Text style={s.outOf}> /100</Text>
          </View>
        </View>
        <View style={[s.pill, { backgroundColor: total === null ? 'rgba(255,255,255,0.12)' : c }]}>
          <Text style={[s.pillText, total === null && { color: color.ink }]}>{band ? BAND_LABEL[band] : 'Veri eksik'}</Text>
        </View>
      </View>

      <View style={s.barWrap} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
        <Svg width="100%" height={10} style={{ opacity: total === null ? 0.3 : 1 }}>
          <Defs>
            <LinearGradient id={`scale${uid}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={color.poor} />
              <Stop offset="0.35" stopColor={color.fair} />
              <Stop offset="0.65" stopColor={color.good} />
              <Stop offset="1" stopColor={color.excellent} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={10} rx={5} fill={`url(#scale${uid})`} />
        </Svg>
        {total !== null && barW > 0 && <Animated.View style={[s.marker, { transform: [{ translateX: markerX }] }]} />}
      </View>
      <View style={s.ticks}>
        {['0', '25', '50', '75', '100'].map((t) => <Text key={t} style={s.tick}>{t}</Text>)}
      </View>
    </View>
  );
}

/** Listelerde kullanılan küçük puan etiketi. */
export function ScoreChip({ total, band, size = 'md' }: { total: number | null; band: Band | null; size?: 'md' | 'lg' }) {
  const c = bandColor(band);
  return (
    <View style={[s.chip, size === 'lg' && s.chipLg, { backgroundColor: tint(total === null ? color.muted : c, 0.18) }]}>
      <Text style={[s.chipText, size === 'lg' && { fontSize: 16 }, { color: total === null ? color.muted : c }]}>{total ?? '—'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: 22, backgroundColor: color.scoreCard, overflow: 'hidden' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  caption: { fontFamily: font.bold, fontSize: 14, color: 'rgba(255,255,255,0.6)' },
  numberRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 4 },
  number: { fontFamily: font.heavy, fontSize: 76, lineHeight: 80, letterSpacing: -4, color: '#FFFFFF', minWidth: 60 },
  outOf: { fontFamily: font.bold, fontSize: 22, color: 'rgba(255,255,255,0.45)', marginBottom: 10 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, marginTop: 2 },
  pillText: { fontFamily: font.heavy, fontSize: 15, color: '#14171A' },
  barWrap: { marginTop: space.lg + 2, height: 10, justifyContent: 'center' },
  marker: { position: 'absolute', left: -11, top: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF', borderWidth: 4, borderColor: color.scoreCard, ...(native ? { elevation: 3 } : {}) },
  ticks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  tick: { fontFamily: font.bold, fontSize: 12, color: 'rgba(255,255,255,0.45)' },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, minWidth: 40, alignItems: 'center' },
  chipLg: { paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontFamily: font.heavy, fontSize: 15 },
});
