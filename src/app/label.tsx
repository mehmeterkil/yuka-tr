import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon.tsx';
import { Notice, PreliminaryNotice } from '../components/Notice.tsx';
import { ProfileFlags } from '../components/product/ProfileFlags.tsx';
import { ScoreMark } from '../components/ScoreMark.tsx';
import { Text } from '../components/Text.tsx';
import { Backdrop, Button, PageHeader, Press, Section } from '../components/ui.tsx';
import { isStoreBarcode, normalizeBarcode } from '../lib/barcode.ts';
import { keepProduct, localCode } from '../lib/catalog.ts';
import { LabelError, readLabel, type LabelProblem, type LabelResult, type Missing } from '../lib/label.ts';
import { displayName, isPreliminary, type Product } from '../lib/product.ts';
import { checkProfile } from '../lib/profile.ts';
import { useProfile } from '../lib/profileStore.ts';
import { scoreProduct } from '../lib/score.ts';
import { color, radius, space, type } from '../lib/theme.ts';

type Photo = { uri: string; base64: string };
type Phase = { kind: 'idle' } | { kind: 'reading' } | { kind: 'done'; result: LabelResult } | { kind: 'error'; message: string };

const PICK: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
const LONG_EDGE = 2000; // küçük etiket yazısı okunur kalır, gönderim hızlı olur

const PROBLEM: Record<LabelProblem, string> = {
  setup: 'Etiket okuma sunucusu henüz hazır değil. Sorun fotoğrafınızda değil.',
  no_label_text: 'Fotoğrafta içindekiler ya da besin tablosu görünmüyor. Ürünü çevirip yazıların olduğu yüzü çekin.',
  blurry: 'Yazılar okunmuyor. Biraz yaklaşın, parlamayan bir ışıkta tekrar çekin.',
  limit: 'Bugünkü etiket okuma sınırına ulaşıldı. Yarın tekrar deneyebilirsiniz.',
  server: 'Okuma servisi şu an yanıt vermiyor. Sorun fotoğrafınızda değil, birazdan tekrar deneyin.',
  offline: 'Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin.',
  timeout: 'Okuma çok uzun sürdü. Tekrar deneyin.',
};
const MISSING: Record<Missing, string> = {
  ingredients: 'İçindekiler listesi okunamadı. Bu listeyi yakından çekip tekrar okutun.',
  nutrition: 'Besin tablosu eksik okundu, bu yüzden puan hesaplanamadı. Tabloyu yakından çekip tekrar okutun.',
};

async function shrink(a: ImagePicker.ImagePickerAsset): Promise<Photo> {
  const ctx = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > LONG_EDGE) ctx.resize(a.width >= a.height ? { width: LONG_EDGE } : { height: LONG_EDGE });
  const out = await (await ctx.renderAsync()).saveAsync({ base64: true, compress: 0.8, format: SaveFormat.JPEG });
  if (!out.base64) throw new Error('base64');
  return { uri: out.uri, base64: out.base64.replace(/^data:[^,]+,/, '') };
}

/** Okunan ürünün neden herkes için kaydedilmediği. */
function savedText(result: LabelResult, barcode: string | null) {
  if (!isPreliminary(result.product)) return 'Bu ürün zaten kayıtlıymış, kayıttaki bilgiler gösteriliyor.';
  if (result.saved) return 'Bu barkodu okutan herkes artık bu ön okumayı görebilir.';
  if (barcode && isStoreBarcode(barcode)) return 'Bu barkodu mağaza kendisi vermiş, başka yerde başka ürün olabilir. O yüzden yalnızca sizin telefonunuzda duruyor.';
  if (!barcode) return 'Barkod okutulmadığı için ürün yalnızca sizin telefonunuzda duruyor.';
  return result.missing.length ? 'Eksik okunan ürün herkes için kaydedilmez.' : 'Ürün şu an kaydedilemedi, yalnızca sizin telefonunuzda duruyor.';
}

export default function LabelScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const barcode = normalizeBarcode(String(params.code ?? ''));
  const [ingredients, setIngredients] = useState<Photo | null>(null);
  const [nutrition, setNutrition] = useState<Photo | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const photos = [ingredients, nutrition].filter((p): p is Photo => !!p);
  // Okuma sürerken ekran kapatılırsa ya da yeni fotoğraf çekilirse eski yanıt yok sayılır.
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);

  const take = async (set: (p: Photo) => void, fromLibrary: boolean) => {
    try {
      if (!fromLibrary && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        return setPhase({ kind: 'error', message: 'Fotoğraf çekmek için telefon ayarlarından kameraya izin verin.' });
      }
      const res = fromLibrary ? await ImagePicker.launchImageLibraryAsync(PICK) : await ImagePicker.launchCameraAsync(PICK);
      if (res.canceled || !res.assets[0]) return;
      set(await shrink(res.assets[0]));
      setPhase({ kind: 'idle' });
    } catch {
      setPhase({ kind: 'error', message: 'Fotoğraf açılamadı. Tekrar deneyin.' });
    }
  };

  const analyse = async () => {
    const id = ++run.current;
    const finish = (p: Phase) => { if (id === run.current) setPhase(p); };
    setPhase({ kind: 'reading' });
    try {
      finish({ kind: 'done', result: await readLabel(photos.map((p) => p.base64), barcode ?? undefined) });
    } catch (e) {
      finish({ kind: 'error', message: PROBLEM[e instanceof LabelError ? e.problem : 'server'] });
    }
  };

  /** Ürün sayfası: alerjen uyarıları ve katkılar da görünsün. */
  const openResult = async ({ product, saved }: LabelResult) => {
    const shown: Product = saved ? product : { ...product, code: localCode() };
    await keepProduct(shown);
    router.replace({ pathname: '/product/[code]', params: { code: shown.code } });
  };

  const { profile, ready } = useProfile();

  const busy = phase.kind === 'reading';
  const result = phase.kind === 'done' ? phase.result : null;
  const score = result && scoreProduct(result.product);
  const preliminary = !!result && isPreliminary(result.product);

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxxl }}>
        <PageHeader close eyebrow={barcode ? `Barkod ${barcode}` : 'Yeni ürün'} title="Etiketi fotoğrafla" />
        <View style={{ paddingHorizontal: space.xl }}>
          <Text style={type.body}>Yazıların olduğu yüzü yakından çekin. İkisi yan yanaysa tek fotoğraf yeterli.</Text>

          <View style={s.slots}>
            <Slot title="İçindekiler" photo={ingredients} disabled={busy} onCamera={() => take(setIngredients, false)} onLibrary={() => take(setIngredients, true)} />
            <Slot title="Besin tablosu" photo={nutrition} disabled={busy} onCamera={() => take(setNutrition, false)} onLibrary={() => take(setNutrition, true)} />
          </View>

          {photos.length > 0 && !result?.saved && (
            <>
              <Button label={result ? 'Yeniden oku' : 'Etiketi oku'} variant={result ? 'secondary' : 'primary'} onPress={analyse} loading={busy} />
              <Text style={[type.small, { marginTop: space.md }]}>
                Fotoğraf, yazıları okuması için bir yapay zekâ hizmetine gönderilir. Sunucumuzda saklanmaz.
              </Text>
            </>
          )}

          {phase.kind === 'error' && <Notice text={phase.message} />}

          {result && score && ready && (
            <Section title={displayName(result.product)}>
              {preliminary && <View style={{ marginBottom: space.lg }}><PreliminaryNotice /></View>}
              <ScoreMark total={score.total} band={score.band} preliminary={preliminary} />
              {result.missing.map((m) => <Notice key={m} text={MISSING[m]} />)}
              <ProfileFlags flags={checkProfile(result.product, profile)} preliminary={preliminary} />
              <Text style={[type.small, { marginTop: space.xl, marginBottom: space.md }]}>{savedText(result, barcode)}</Text>
              <Button label="Ürünü aç" onPress={() => openResult(result)} />
            </Section>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Slot({ title, photo, disabled, onCamera, onLibrary }: { title: string; photo: Photo | null; disabled: boolean; onCamera: () => void; onLibrary: () => void }) {
  return (
    <View style={{ flex: 1 }}>
      <Press disabled={disabled} onPress={onCamera} style={s.slot} accessibilityRole="button" accessibilityLabel={`${title}: ${photo ? 'yeniden çek' : 'fotoğraf çek'}`}>
        {photo
          ? <Image source={photo.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
          : <Icon name="camera" size={26} color={color.accent} strokeWidth={1.9} />}
      </Press>
      <Text style={[type.label, { marginTop: space.sm, textAlign: 'center' }]}>{title}</Text>
      <Press disabled={disabled} haptic={false} onPress={onLibrary} style={s.library} accessibilityRole="button" accessibilityLabel={`${title}: galeriden seç`}>
        <Text style={type.small}>Galeriden seç</Text>
      </Press>
    </View>
  );
}

const s = StyleSheet.create({
  slots: { flexDirection: 'row', gap: space.md, marginTop: space.xl, marginBottom: space.md },
  slot: { height: 200, borderRadius: radius.lg, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  library: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
