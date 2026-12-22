// Listelerdeki ürün satırı (son okutulanlar, geçmiş ve arama ortak kullanır).
import { StyleSheet, View } from 'react-native';
import { bandFor } from '../lib/score.ts';
import { space, type } from '../lib/theme.ts';
import { ScoreChip } from './ScoreMark.tsx';
import { Text } from './Text.tsx';
import { Press } from './ui.tsx';

/** Adın altındaki küçük satır. Doğrulanmamış ürün her listede "Ön okuma" diye başlar. */
export const detailLine = ({ preliminary }: { preliminary?: boolean }, ...parts: (string | false | undefined)[]) =>
  [preliminary && 'Ön okuma', ...parts].filter(Boolean).join(' · ');

export function ProductRow({ name, detail, total, preliminary, roomy, onPress }: {
  name: string;
  detail: string;
  total: number | null;
  preliminary?: boolean;
  roomy?: boolean;
  onPress: () => void;
}) {
  return (
    <Press haptic={false} style={[s.row, roomy && s.roomy]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}, ${preliminary ? 'ön okuma, ' : ''}puan ${total ?? 'yok'}`}>
      <View style={{ flex: 1 }}>
        <Text style={type.bodyStrong} numberOfLines={1}>{name}</Text>
        {!!detail && <Text style={[type.small, { marginTop: 2 }]} numberOfLines={1}>{detail}</Text>}
      </View>
      <ScoreChip total={total} band={total === null ? null : bandFor(total)} size="lg" />
    </Press>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 20, paddingVertical: 10, minHeight: 68 },
  roomy: { paddingVertical: 16, minHeight: 72 },
});
