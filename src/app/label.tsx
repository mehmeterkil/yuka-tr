// Bulunamayan ürünü ekleme: ön yüz, içindekiler ve besin tablosu fotoğrafları gönderilir;
// ürün arka planda okunup herkes için eklenir.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Text } from '../components/Text.tsx';
import { Backdrop, Button, Card, PageHeader, Press } from '../components/ui.tsx';
import { PHOTO_SLOTS, shrink, submitProduct, SUBMIT_API, type PhotoSlot } from '../lib/submit.ts';
import { color, font, radius, space, type } from '../lib/theme.ts';

const SLOT: Record<PhotoSlot, { title: string; hint: string; icon: IconName }> = {
  front: { title: 'Ön yüz', hint: 'Ad ve marka', icon: 'camera' },
  ingredients: { title: 'İçindekiler', hint: 'Listenin tamamı', icon: 'text' },
  nutrition: { title: 'Besin tablosu', hint: '100 g değerleri', icon: 'info' },
};

const PICK: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };

type Phase =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; title: string; text: string }
  | { kind: 'error'; message: string };

export default function AddProductScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(params.code ?? '');
  const [photos, setPhotos] = useState<Partial<Record<PhotoSlot, string>>>({});
  const [busy, setBusy] = useState<PhotoSlot | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  const validCode = /^\d{8,14}$/.test(code);
  const complete = PHOTO_SLOTS.every((s) => photos[s]);

  const take = async (slot: PhotoSlot, fromLibrary = false) => {
    let res: ImagePicker.ImagePickerResult;
    if (fromLibrary || Platform.OS === 'web') {
      res = await ImagePicker.launchImageLibraryAsync(PICK);
    } else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      res = perm.granted ? await ImagePicker.launchCameraAsync(PICK) : await ImagePicker.launchImageLibraryAsync(PICK);
    }
    const asset = !res.canceled ? res.assets[0] : undefined;
    if (!asset) return;
    setBusy(slot);
    try {
      const uri = await shrink(asset.uri, asset.width, asset.height);
      setPhotos((p) => ({ ...p, [slot]: uri }));
      setPhase({ kind: 'idle' });
    } catch {
      setPhase({ kind: 'error', message: 'Fotoğraf hazırlanamadı. Tekrar deneyin.' });
    } finally {
      setBusy(null);
    }
  };

  const nextEmpty = PHOTO_SLOTS.find((s) => !photos[s]);

  const send = async () => {
    if (!validCode || !complete) return;
    setPhase({ kind: 'sending' });
    try {
      const status = await submitProduct(code, photos as Record<PhotoSlot, string>);
      if (status === 'limit') {
        setPhase({ kind: 'error', message: 'Bugünlük gönderim sınırına ulaştınız. Yarın tekrar deneyebilirsiniz.' });
      } else if (status === 'exists' || status === 'done') {
        setPhase({ kind: 'sent', title: 'Bu ürün zaten kayıtlı.', text: 'Ürün sayfasını açabilirsiniz.' });
      } else {
        setPhase({ kind: 'sent', title: 'Teşekkürler!', text: 'Ürün kısa sürede eklenecek. Barkodu tekrar okuttuğunuzda puanını göreceksiniz.' });
      }
    } catch (e) {
      const msg = (e as Error).message;
      setPhase({
        kind: 'error',
        message: msg === 'not-configured'
          ? 'Sunucu bağlı değil (Supabase ayarları eksik).'
          : msg === 'failed'
            ? 'Bu ürün eklenemedi. Fotoğraflar okunamadı.'
            : 'Gönderilemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.',
      });
    }
  };

  if (phase.kind === 'sent') {
    return (
      <View style={s.fill}>
        <Backdrop />
        <PageHeader close eyebrow={`Barkod ${code}`} title={phase.title} />
        <View style={{ paddingHorizontal: space.xl }}>
          <Text style={type.body}>{phase.text}</Text>
          <View style={{ height: space.xl }} />
          <Button label="Tamam" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
      </View>
    );
  }

  return (
    <View style={s.fill}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxxl }} keyboardShouldPersistTaps="handled">
        <PageHeader close eyebrow={params.code ? `Barkod ${params.code}` : 'Yeni ürün'} title="Ürünü ekle" />
        <View style={{ paddingHorizontal: space.xl }}>
          <Text style={type.body}>
            Üç fotoğraf çekin, gerisini biz yapalım. Ürün kısa sürede herkes için eklenir ve puanlanır.
          </Text>

          {!params.code && (
            <View style={{ marginTop: space.xl }}>
              <Text style={type.eyebrow}>Barkod numarası</Text>
              <TextInput
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 14))}
                placeholder="8690000000000"
                placeholderTextColor="rgba(255,255,255,0.2)"
                keyboardType="number-pad"
                style={s.input}
                accessibilityLabel="Barkod numarası"
              />
            </View>
          )}

          <View style={s.grid}>
            {PHOTO_SLOTS.map((slot, i) => (
              <View key={slot} style={{ flex: 1 }}>
              <Press
                style={s.slot}
                onPress={() => take(slot)}
                accessibilityRole="button"
                accessibilityLabel={`${i + 1}. ${SLOT[slot].title} fotoğrafı${photos[slot] ? ', çekildi' : ''}`}
              >
                {photos[slot] ? (
                  <>
                    <Image source={photos[slot]} style={StyleSheet.absoluteFill} contentFit="cover" />
                    <View style={s.done}><Icon name="check" size={16} color={color.onAccent} strokeWidth={2.5} /></View>
                  </>
                ) : (
                  <View style={s.slotEmpty}>
                    <Text style={s.step}>{i + 1}</Text>
                    <Icon name={SLOT[slot].icon} size={24} color={busy === slot ? color.accent : color.muted} />
                  </View>
                )}
                <View style={s.caption}>
                  <Text style={s.slotTitle} numberOfLines={1}>{SLOT[slot].title}</Text>
                  {!photos[slot] && <Text style={s.slotHint} numberOfLines={2}>{SLOT[slot].hint}</Text>}
                </View>
              </Press>
              </View>
            ))}
          </View>

          <Text style={[type.small, { marginBottom: space.xl }]}>
            Yazılar net ve düz açıdan görünsün. Fotoğrafı değiştirmek için üzerine dokunun.
          </Text>

          {complete ? (
            <Button label="Gönder" icon="check" onPress={send} loading={phase.kind === 'sending'} />
          ) : (
            <Button label={`${SLOT[nextEmpty!].title} fotoğrafını çek`} icon="camera" onPress={() => take(nextEmpty!)} />
          )}
          {!complete && Platform.OS !== 'web' && (
            <>
              <View style={{ height: space.md }} />
              <Button label="Galeriden seç" variant="secondary" onPress={() => take(nextEmpty!, true)} />
            </>
          )}
          {complete && !validCode && (
            <Text style={[type.small, { marginTop: space.md, color: color.warn }]}>Barkod numarasını girin (8-14 hane).</Text>
          )}

          {phase.kind === 'error' && (
            <Card style={{ padding: space.lg, marginTop: space.xl, backgroundColor: color.warnSoft, borderColor: 'transparent' }}>
              <Text style={[type.body, { color: color.warn }]}>{phase.message}</Text>
            </Card>
          )}

          {!SUBMIT_API && (
            <Text style={[type.small, { marginTop: space.xl }]}>Geliştirme sürümü: sunucu yapılandırılmadı.</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.paper },
  input: { fontFamily: font.heavy, fontSize: 28, color: color.ink, letterSpacing: 2, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)', paddingVertical: space.sm },
  grid: { flexDirection: 'row', gap: space.md, marginTop: space.xl, marginBottom: space.md },
  slot: { aspectRatio: 0.72, borderRadius: radius.md, backgroundColor: color.surface, overflow: 'hidden', justifyContent: 'flex-end' },
  slotEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  step: { fontFamily: font.heavy, fontSize: 13, color: color.faint },
  caption: { padding: space.sm, backgroundColor: 'rgba(30,34,38,0.82)' },
  slotTitle: { fontFamily: font.bold, fontSize: 14, color: color.ink },
  slotHint: { fontFamily: font.body, fontSize: 12, lineHeight: 15, color: color.muted, marginTop: 2 },
  done: { position: 'absolute', top: space.sm, right: space.sm, width: 26, height: 26, borderRadius: 13, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
});
