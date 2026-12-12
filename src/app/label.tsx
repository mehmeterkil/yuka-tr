import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text.tsx';
import { ScoreMark } from '../components/ScoreMark.tsx';
import { Backdrop, Button, Card, PageHeader, Section } from '../components/ui.tsx';
import { LABEL_API, readLabel } from '../lib/label.ts';
import { displayName } from '../lib/off.ts';
import { scoreProduct, type ScoreResult } from '../lib/score.ts';
import { color, radius, space, type } from '../lib/theme.ts';

type Phase =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'done'; name: string; score: ScoreResult }
  | { kind: 'error'; message: string };

const PICK: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, base64: true };

export default function LabelScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  const take = async (fromLibrary: boolean) => {
    const res = fromLibrary
      ? await ImagePicker.launchImageLibraryAsync(PICK)
      : await ImagePicker.launchCameraAsync(PICK);
    if (!res.canceled && res.assets[0]) {
      setPhoto(res.assets[0]);
      setPhase({ kind: 'idle' });
    }
  };

  const analyse = async () => {
    if (!photo?.base64) return;
    setPhase({ kind: 'reading' });
    try {
      const product = await readLabel(photo.base64, code);
      setPhase({ kind: 'done', name: displayName(product), score: scoreProduct(product) });
    } catch (e) {
      setPhase({
        kind: 'error',
        message: (e as Error).message === 'not-configured'
          ? 'Etiket okuma sunucusu henüz bağlanmadı (Supabase ayarları eksik).'
          : 'Etiket okunamadı. Daha net ve düz bir fotoğrafla tekrar deneyin.',
      });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
    <Backdrop />
    <ScrollView contentContainerStyle={{ paddingBottom: space.xxxl }}>
      <PageHeader close eyebrow={code ? `Barkod ${code}` : 'Yeni ürün'} title="Etiketi fotoğrafla" />
      <View style={{ paddingHorizontal: space.xl }}>
        <Text style={type.body}>
          İçindekiler listesini ve besin değerleri tablosunu net görünecek şekilde, düz açıyla çekin. Yazılar yapay zekâ ile okunur ve ürün puanlanır.
        </Text>

        <View style={s.frame}>
          {photo
            ? <Image source={photo.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
            : <Text style={[type.small, { textAlign: 'center' }]}>İçindekiler ve besin tablosu{'\n'}bu alanda görünecek</Text>}
        </View>

        {!photo ? (
          <>
            <Button label="Fotoğraf çek" icon="camera" onPress={() => take(false)} />
            <View style={{ height: space.md }} />
            <Button label="Galeriden seç" variant="secondary" onPress={() => take(true)} />
          </>
        ) : (
          <>
            <Button label="Etiketi oku" onPress={analyse} loading={phase.kind === 'reading'} />
            <View style={{ height: space.md }} />
            <Button label="Yeniden çek" variant="secondary" onPress={() => take(false)} />
          </>
        )}

        {phase.kind === 'error' && (
          <Card style={{ padding: space.lg, marginTop: space.xl, backgroundColor: color.warnSoft, borderColor: 'transparent' }}>
            <Text style={[type.body, { color: color.warn }]}>{phase.message}</Text>
          </Card>
        )}

        {phase.kind === 'done' && (
          <Section title={phase.name}>
            <ScoreMark total={phase.score.total} band={phase.score.band} />
          </Section>
        )}

        {!LABEL_API && (
          <Text style={[type.small, { marginTop: space.xl }]}>Geliştirme sürümü: okuma sunucusu yapılandırılmadı.</Text>
        )}
      </View>
    </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  frame: { height: 260, marginVertical: space.xl, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.04)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
