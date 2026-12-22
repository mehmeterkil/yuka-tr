import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HistoryRow, openProduct } from '../../components/HistoryRow.tsx';
import { Icon, type IconName } from '../../components/Icon.tsx';
import { ManualEntry } from '../../components/ManualEntry.tsx';
import { Mascot } from '../../components/Mascot.tsx';
import { Text } from '../../components/Text.tsx';
import { Backdrop, Button, Card, Divider, Press } from '../../components/ui.tsx';
import { loadHistory, type HistoryItem } from '../../lib/history.ts';
import { color, font, radius, space, TAB_SPACE, type } from '../../lib/theme.ts';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [manual, setManual] = useState(false);
  const [recent, setRecent] = useState<HistoryItem[]>([]);

  useFocusEffect(useCallback(() => { loadHistory().then((h) => setRecent(h.slice(0, 2))); }, []));

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <Backdrop />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + space.xl, paddingHorizontal: space.xl, paddingBottom: TAB_SPACE + insets.bottom }}
      >
        <View style={{ alignItems: 'center' }}>
          <Mascot size={220} />
          <Text style={[type.title, { marginTop: 26, textAlign: 'center' }]} accessibilityRole="header">İçinde ne var?</Text>
        </View>

        <View style={{ marginTop: 26 }}>
          <Button label="Barkodu okut" icon="scan" onPress={() => router.push('/scan')} />
        </View>
        <View style={{ marginTop: 10 }}>
          <SmallButton label="Adıyla ara" icon="search" onPress={() => router.push('/search')} />
        </View>
        <View style={s.secondary}>
          <View style={{ flex: 1 }}><SmallButton label="Kodu yaz" icon="keyboard" onPress={() => setManual(true)} /></View>
          <View style={{ flex: 1 }}><SmallButton label="Etiketi çek" icon="camera" onPress={() => router.push('/label')} /></View>
        </View>

        {recent.length > 0 && (
          <View style={{ marginTop: space.xxl }}>
            <Text style={[type.section, { marginBottom: space.md, paddingHorizontal: 4 }]} accessibilityRole="header">Son okutulanlar</Text>
            <Card>
              {recent.map((r, i) => (
                <View key={r.code}>
                  {i > 0 && <Divider />}
                  <HistoryRow item={r} />
                </View>
              ))}
            </Card>
          </View>
        )}
      </ScrollView>

      {manual && <ManualEntry onSubmit={(code) => { setManual(false); openProduct(code); }} onClose={() => setManual(false)} />}
    </View>
  );
}

function SmallButton({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  return (
    <Press style={s.small} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={icon} size={20} color={color.ink} strokeWidth={1.9} />
      <Text style={s.smallText}>{label}</Text>
    </Press>
  );
}

const s = StyleSheet.create({
  secondary: { flexDirection: 'row', gap: 10, marginTop: 10 },
  small: { minHeight: 52, borderRadius: radius.pill, backgroundColor: color.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: space.md },
  smallText: { fontFamily: font.bold, fontSize: 16, color: color.ink },
});
