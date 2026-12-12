import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../components/Icon.tsx';
import { ScoreChip } from '../../components/ScoreMark.tsx';
import { Divider, PageHeader } from '../../components/ui.tsx';
import { bandFor } from '../../lib/score.ts';
import { clearHistory, loadHistory, type HistoryItem } from '../../lib/storage.ts';
import { color, radius, space, type } from '../../lib/theme.ts';

export default function HistoryScreen() {
  const [items, setItems] = useState<HistoryItem[]>([]);

  useFocusEffect(useCallback(() => { loadHistory().then(setItems); }, []));

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <PageHeader eyebrow={items.length ? `${items.length} ürün` : undefined} title="Geçmiş" />
      {items.length === 0 ? (
        <View style={s.empty}>
          <Text style={type.heading}>Henüz ürün taramadınız.</Text>
          <Text style={[type.body, { marginTop: space.sm }]}>Okuttuğunuz ürünler burada, puanlarıyla birlikte listelenir.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.code}
          contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xxxl }}
          ItemSeparatorComponent={Divider}
          ListFooterComponent={
            <Pressable onPress={() => clearHistory().then(() => setItems([]))} style={{ paddingVertical: space.xl }}>
              <Text style={[type.small, { textAlign: 'center' }]}>Geçmişi temizle</Text>
            </Pressable>
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => router.push({ pathname: '/product/[code]', params: { code: item.code } })} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`${item.name}, puan ${item.total ?? 'yok'}`}>
              <View style={s.thumb}>
                {item.image ? <Image source={item.image} style={StyleSheet.absoluteFill} contentFit="contain" /> : <Icon name="leaf" size={18} color={color.muted} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={type.bodyStrong} numberOfLines={1}>{item.name}</Text>
                <Text style={type.small} numberOfLines={1}>
                  {[item.brand, new Date(item.scannedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <ScoreChip total={item.total} band={item.total === null ? null : bandFor(item.total)} />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  empty: { paddingHorizontal: space.xl, paddingTop: space.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  thumb: { width: 48, height: 56, borderRadius: radius.sm, backgroundColor: color.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
