// Okutulan ürün satırı (ana sayfa ve geçmiş ortak kullanır).
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { dayLabel, type HistoryItem } from '../lib/history.ts';
import { bandFor } from '../lib/score.ts';
import { space, type } from '../lib/theme.ts';
import { ScoreChip } from './ScoreMark.tsx';
import { Text } from './Text.tsx';
import { Press } from './ui.tsx';

export const openProduct = (code: string) => router.push({ pathname: '/product/[code]', params: { code } });

export function HistoryRow({ item, showBrand }: { item: HistoryItem; showBrand?: boolean }) {
  return (
    <Press haptic={false} style={[s.row, showBrand && s.roomy]} onPress={() => openProduct(item.code)} accessibilityRole="button" accessibilityLabel={`${item.name}, puan ${item.total ?? 'yok'}`}>
      <View style={{ flex: 1 }}>
        <Text style={type.bodyStrong} numberOfLines={1}>{item.name}</Text>
        <Text style={[type.small, { marginTop: 2 }]} numberOfLines={1}>
          {[showBrand && item.brand, dayLabel(item.scannedAt)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <ScoreChip total={item.total} band={item.total === null ? null : bandFor(item.total)} size="lg" />
    </Press>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 20, paddingVertical: 10, minHeight: 68 },
  roomy: { paddingVertical: 16, minHeight: 72 },
});
