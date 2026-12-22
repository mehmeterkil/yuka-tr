import { StyleSheet, View } from 'react-native';
import { METHOD_VERSION, type Cap, type ScoreResult } from '../../lib/score.ts';
import { color, space, type } from '../../lib/theme.ts';
import { Text } from '../Text.tsx';
import { Card, Divider, Section } from '../ui.tsx';
import { row } from './styles.ts';

/** Puanın üç bileşeni ve varsa uygulanan üst sınır. */
export function Breakdown({ score }: { score: ScoreResult }) {
  const reason: Record<Cap, string> = {
    additive: 'Yüksek seviyeli bir katkı maddesi bulunduğu için toplam puan 49 ile sınırlandı.',
    nutrition: `Besin değeri düşük (Nutri-Score ${score.grade?.toUpperCase()}) olduğu için toplam puan ${score.total} ile sınırlandı.`,
    ingredients: 'İçindekiler listesi kayıtlı olmadığı için toplam puan 74 ile sınırlandı.',
  };
  return (
    <Section title="Puanın dağılımı" aside={`Yöntem v${METHOD_VERSION}`}>
      <Card>
        <Meter label="Besin değeri" value={score.nutrition} max={60} />
        <Divider />
        <Meter label="Katkı maddeleri" value={score.additives} max={30} />
        <Divider />
        <Meter label="Organik" value={score.organic} max={10} />
      </Card>
      {score.capped && <Text style={[type.small, { marginTop: space.sm }]}>{reason[score.capped]}</Text>}
    </Section>
  );
}

function Meter({ label, value, max }: { label: string; value: number | null; max: number }) {
  return (
    <View style={row.row} accessible accessibilityLabel={`${label}: ${value ?? 'bilinmiyor'} / ${max}`}>
      <Text style={[type.body, { flex: 1 }]}>{label}</Text>
      <View style={s.meter}><View style={[s.fill, { width: `${((value ?? 0) / max) * 100}%` }]} /></View>
      <Text style={row.figure}>{value ?? '—'}<Text style={row.unit}>/{max}</Text></Text>
    </View>
  );
}

const s = StyleSheet.create({
  meter: { width: 80, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: color.accent },
});
