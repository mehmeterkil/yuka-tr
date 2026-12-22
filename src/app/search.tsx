import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openProduct } from '../components/HistoryRow.tsx';
import { detailLine, ProductRow } from '../components/ProductRow.tsx';
import { Text } from '../components/Text.tsx';
import { Backdrop, Button, Divider, PageHeader, RoundButton } from '../components/ui.tsx';
import { useSearch, type SearchState } from '../hooks/useSearch.ts';
import { normalizeBarcode } from '../lib/barcode.ts';
import { FAILURE_TEXT } from '../lib/failureText.ts';
import type { Hit } from '../lib/search.ts';
import { color, font, radius, space, type } from '../lib/theme.ts';

// from=search: aramadan açılan ürün "son okutulanlar"a yazılmaz.
const openHit = (code: string) => router.push({ pathname: '/product/[code]', params: { code, from: 'search' } });

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const { state, search } = useSearch();
  const hits = 'hits' in state ? state.hits : [];

  const submit = () => {
    Keyboard.dismiss();
    const barcode = normalizeBarcode(text); // ad yerine barkod numarası yazılmış
    if (barcode) return openProduct(barcode);
    search(text);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <Backdrop />
      <PageHeader back title="Ürün ara" />
      <View style={s.field}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          placeholder="Ürün ya da marka adı"
          placeholderTextColor={color.faint}
          returnKeyType="search"
          autoCorrect={false}
          autoFocus
          maxLength={80}
          maxFontSizeMultiplier={1.6}
          style={s.input}
          accessibilityLabel="Ürün ya da marka adı"
        />
        <RoundButton icon="search" label="Ara" onPress={submit} />
      </View>
      <FlatList
        data={hits}
        keyExtractor={(h: Hit) => h.code}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: space.xl, paddingBottom: insets.bottom + space.xxxl }}
        ListEmptyComponent={<Message state={state} retry={submit} />}
        renderItem={({ item, index }) => (
          <View style={[s.slice, index === 0 && s.first, index === hits.length - 1 && s.last]}>
            {index > 0 && <Divider />}
            <ProductRow
              name={item.name}
              detail={detailLine(item, item.brand, item.quantity)}
              total={item.total}
              preliminary={item.preliminary}
              roomy
              onPress={() => openHit(item.code)}
            />
          </View>
        )}
        ListFooterComponent={hits.length ? <Footer state={state} /> : undefined}
      />
    </View>
  );
}

/** Liste boşken: başlangıç, bekleme, bulunamadı ya da hata. */
function Message({ state, retry }: { state: SearchState; retry: () => void }) {
  if (state.kind === 'idle' || state.kind === 'short') {
    return (
      <Text style={[type.body, s.message]}>
        {state.kind === 'short' ? 'En az iki harf yazın.' : 'Arama ücretsiz, kayıt olmanız gerekmez.'}
      </Text>
    );
  }
  if (state.kind === 'loading') return <ActivityIndicator color={color.accent} size="large" style={{ marginTop: space.xxl }} accessibilityLabel="Aranıyor" />;

  const { title, body } = state.failure
    ? FAILURE_TEXT[state.failure.kind]
    : { title: `“${state.query}” bulunamadı.`, body: 'Daha kısa bir ad deneyin. Ürün yanınızdaysa barkodunu okutabilirsiniz.' };
  return (
    <View style={s.message} accessibilityLiveRegion="polite">
      <Text style={type.heading}>{title}</Text>
      <Text style={[type.body, { marginTop: space.sm, marginBottom: space.xl }]}>{body}</Text>
      {state.failure
        ? <Button label="Tekrar dene" onPress={retry} />
        : <Button label="Barkodu okut" icon="scan" onPress={() => router.push('/scan')} />}
    </View>
  );
}

function Footer({ state }: { state: SearchState }) {
  if (state.kind === 'loading') return <ActivityIndicator color={color.accent} style={{ marginTop: space.xl }} accessibilityLabel="Aranıyor" />;
  if (state.kind !== 'done' || !state.failure) return null;
  return (
    <Text style={[type.small, s.message, { marginTop: space.lg }]}>
      {state.failure.kind === 'offline'
        ? 'İnternete ulaşılamadı. Yalnızca telefonunuzdaki ürünler gösteriliyor.'
        : 'Bir kaynak yanıt vermedi, liste eksik olabilir.'}
    </Text>
  );
}

const s = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', marginHorizontal: space.xl, paddingLeft: 20, paddingRight: 6, minHeight: 56, borderRadius: radius.pill, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
  input: { flex: 1, minHeight: 54, fontFamily: font.semibold, fontSize: 16, color: color.ink },
  message: { marginHorizontal: space.xl },
  slice: { marginHorizontal: space.xl, backgroundColor: color.surface, borderLeftWidth: 1, borderRightWidth: 1, borderColor: color.line, overflow: 'hidden' },
  first: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderTopWidth: 1 },
  last: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg, borderBottomWidth: 1 },
});
