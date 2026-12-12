// Puan göstergesi: serif rakam + dört bölmeli ölçek. Daire/rozet yerine
// gazete tablolarından esinlenen yatay bir cetvel kullanır.
import { StyleSheet, Text, View } from 'react-native';
import { BAND_LABEL, type Band } from '../lib/score.ts';
import { color, font, radius, space } from '../lib/theme.ts';

const BANDS: Band[] = ['poor', 'fair', 'good', 'excellent'];

export function bandColor(band: Band | null) {
  return band ? color[band] : color.muted;
}

export function ScoreMark({ total, band }: { total: number | null; band: Band | null }) {
  const c = bandColor(band);
  const spoken = total === null ? 'Puan hesaplanamadı, veri eksik' : `Puan ${total} / 100, ${band ? BAND_LABEL[band] : ''}`;
  return (
    <View accessible accessibilityLabel={spoken}>
      <View style={s.row}>
        <Text style={[s.number, { color: total === null ? color.muted : color.ink }]}>{total ?? '—'}</Text>
        <Text style={s.outOf}>/100</Text>
        <View style={{ flex: 1 }} />
        <View style={[s.pill, { backgroundColor: c }]}>
          <Text style={s.pillText}>{band ? BAND_LABEL[band] : 'Veri eksik'}</Text>
        </View>
      </View>
      <View style={s.scale}>
        {BANDS.map((b) => (
          <View key={b} style={[s.segment, { backgroundColor: b === band ? color[b] : color.sunken }]} />
        ))}
        {total !== null && <View style={[s.marker, { left: `${Math.min(99, Math.max(1, total))}%` }]} />}
      </View>
    </View>
  );
}

/** Listelerde kullanılan küçük puan etiketi. */
export function ScoreChip({ total, band }: { total: number | null; band: Band | null }) {
  return (
    <View style={s.chip}>
      <View style={[s.dot, { backgroundColor: bandColor(band) }]} />
      <Text style={s.chipText}>{total ?? '—'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  number: { fontFamily: font.display, fontSize: 64, lineHeight: 66, letterSpacing: -2 },
  outOf: { fontFamily: font.medium, fontSize: 15, color: color.muted, marginLeft: 4, marginBottom: 10 },
  pill: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, marginBottom: 12 },
  pillText: { fontFamily: font.semibold, fontSize: 13, color: color.onAccent, letterSpacing: 0.2 },
  scale: { flexDirection: 'row', gap: 3, marginTop: space.md, height: 6 },
  segment: { flex: 1, borderRadius: 2 },
  marker: { position: 'absolute', top: -4, width: 2, height: 14, marginLeft: -1, backgroundColor: color.ink, borderRadius: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: color.paper, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontFamily: font.display, fontSize: 16, color: color.ink, minWidth: 18, textAlign: 'right' },
});
