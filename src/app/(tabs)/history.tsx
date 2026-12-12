import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../components/Icon.tsx';
import { ScoreChip } from '../../components/ScoreMark.tsx';
import { Text } from '../../components/Text.tsx';
import { Backdrop, Divider, PageHeader, Press } from '../../components/ui.tsx';
import { bandFor } from '../../lib/score.ts';
import { clearHistory, loadHistory, type HistoryItem } from '../../lib/storage.ts';
import { color, radius, space, TAB_SPACE, type } from '../../lib/theme.ts';

export default function HistoryScreen() {
  const [items, setItems] = useState<HistoryItem[]>([]);

  useFocusEffect(useCallback(() => { loadHistory().then(setItems); }, []));

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <Backdrop />
      <FlatList
        data={items}
        keyExtractor={(i) => i.code}
        ListHeaderComponent={<PageHeader eyebrow={items.length ? `${items.length} ürün` : undefined} title="Geçmiş" />}
        ListEmptyComponent={
          <View style={s.empty}>
            <View style={s.emptyIcon}><Icon name="scan" size={28} color={color.accent} strokeWidth={1.9} /></View>
            <Text style={[type.heading, { marginTop: space.lg }]}>Henüz ürün taramadınız.</Text>
            <Text style={[type.body, { marginTop: space.sm }]}>Okuttuğunuz ürünler burada, puanlarıyla birlikte listelenir.</Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: TAB_SPACE + space.lg }}
        renderItem={({ item, index }) => (
          <View style={[s.cardSlice, index === 0 && s.first, index === items.length - 1 && s.last]}>
            {index > 0 && <Divider />}
            <Press haptic={false} onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })} style={s.row} accessibilityRole="button" accessibilityLabel={`${item.name}, puan ${item.total ?? 'yok'}`}>
              <View style={{ flex: 1 }}>
                <Text style={type.bodyStrong} numberOfLines={1}>{item.name}</Text>
                <Text style={[type.small, { marginTop: 2 }]} numberOfLines={1}>
                  {[item.brand, new Date(item.scannedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <ScoreChip total={item.total} band={item.total === null ? null : bandFor(item.total)} size="lg" />
            </Press>
          </View>
        )}
        ListFooterComponent={items.length > 0 ? (
          <Pressable onPress={() => clearHistory().then(() => setItems([]))} style={{ paddingVertical: space.xl }} accessibilityRole="button">
            <Text style={[type.small, { textAlign: 'center' }]}>Geçmişi temizle</Text>
          </Pressable>
        ) : undefined}
      />
    </View>
  );
}

const s = StyleSheet.create({
  empty: { paddingHorizontal: space.xl, paddingTop: space.lg },
  emptyIcon: { width: 60, height: 60, borderRadius: 20, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' },
  cardSlice: { marginHorizontal: space.xl, backgroundColor: color.surface, borderLeftWidth: 1, borderRightWidth: 1, borderColor: color.line, overflow: 'hidden' },
  first: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderTopWidth: 1, marginTop: space.sm },
  last: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg, borderBottomWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 20, paddingVertical: 16, minHeight: 72 },
});
