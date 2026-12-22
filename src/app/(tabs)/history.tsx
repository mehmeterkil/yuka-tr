import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { HistoryRow } from '../../components/HistoryRow.tsx';
import { Icon } from '../../components/Icon.tsx';
import { Text } from '../../components/Text.tsx';
import { Backdrop, Divider, PageHeader } from '../../components/ui.tsx';
import { confirm } from '../../lib/confirm.ts';
import { clearHistory, loadHistory, type HistoryItem } from '../../lib/history.ts';
import { color, radius, space, TAB_SPACE, type } from '../../lib/theme.ts';

export default function HistoryScreen() {
  // null: henüz okunmadı. "Henüz ürün taramadınız" yazısı açılışta bir an görünüp kaybolmasın.
  const [items, setItems] = useState<HistoryItem[] | null>(null);

  useFocusEffect(useCallback(() => { loadHistory().then(setItems); }, []));

  const clear = () =>
    confirm({ title: 'Geçmiş silinsin mi?', message: 'Okuttuğunuz ürünlerin listesi bu telefondan silinir.', action: 'Sil' }, () => {
      clearHistory().then(() => setItems([]));
    });

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <Backdrop />
      <FlatList
        data={items ?? []}
        keyExtractor={(i) => i.code}
        ListHeaderComponent={<PageHeader eyebrow={items?.length ? `${items.length} ürün` : undefined} title="Geçmiş" />}
        ListEmptyComponent={!items ? undefined : (
          <View style={s.empty}>
            <View style={s.emptyIcon}><Icon name="scan" size={28} color={color.accent} strokeWidth={1.9} /></View>
            <Text style={[type.heading, { marginTop: space.lg }]}>Henüz ürün taramadınız.</Text>
            <Text style={[type.body, { marginTop: space.sm }]}>Okuttuğunuz ürünler burada, puanlarıyla birlikte listelenir.</Text>
          </View>
        )}
        contentContainerStyle={{ paddingBottom: TAB_SPACE + space.lg }}
        renderItem={({ item, index }) => (
          <View style={[s.cardSlice, index === 0 && s.first, index === items!.length - 1 && s.last]}>
            {index > 0 && <Divider />}
            <HistoryRow item={item} showBrand />
          </View>
        )}
        ListFooterComponent={items?.length ? (
          <Pressable onPress={clear} style={{ paddingVertical: space.xl }} accessibilityRole="button">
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
});
