import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon.tsx';
import { Notice } from '../../components/Notice.tsx';
import { Additives } from '../../components/product/Additives.tsx';
import { Alternatives } from '../../components/product/Alternatives.tsx';
import { Breakdown } from '../../components/product/Breakdown.tsx';
import { Nutrition } from '../../components/product/Nutrition.tsx';
import { ProductPhoto } from '../../components/product/ProductPhoto.tsx';
import { ProfileFlags } from '../../components/product/ProfileFlags.tsx';
import { ReportRow } from '../../components/product/ReportRow.tsx';
import { ScoreMark } from '../../components/ScoreMark.tsx';
import { Text } from '../../components/Text.tsx';
import { Backdrop, Button, PageHeader, RoundButton } from '../../components/ui.tsx';
import { useProduct } from '../../hooks/useProduct.ts';
import { isLocalCode } from '../../lib/catalog.ts';
import type { Failure } from '../../lib/http.ts';
import { displayBrand, displayName, type Product } from '../../lib/product.ts';
import { checkProfile, type Profile } from '../../lib/profile.ts';
import { useProfile } from '../../lib/profileStore.ts';
import type { ScoreResult } from '../../lib/score.ts';
import { color, space, type } from '../../lib/theme.ts';

const FAILURE_TEXT: Record<Failure['kind'], { title: string; body: string }> = {
  offline: { title: 'Bağlantı kurulamadı.', body: 'İnternet bağlantınızı kontrol edip tekrar deneyin.' },
  timeout: { title: 'Yanıt çok uzun sürdü.', body: 'Ürün veritabanı şu an yavaş. Birazdan tekrar deneyin.' },
  server: { title: 'Ürün veritabanı yanıt vermiyor.', body: 'Sorun internetinizde değil. Birkaç dakika sonra tekrar deneyin.' },
};

const photographLabel = (code: string) => router.replace({ pathname: '/label', params: { code } });

export default function ProductScreen() {
  const params = useLocalSearchParams<{ code: string; from?: string }>();
  const code = String(params.code);
  const { state, retry } = useProduct(code, params.from !== 'alt');
  // Profil okunmadan ürün gösterilmez: alerjisi olan biri bir an bile "uyarı yok" görmesin.
  const { profile, ready } = useProfile();

  if (state.kind === 'ready' && ready) return <ProductPage {...state} profile={profile} />;

  if (state.kind === 'missing') {
    return (
      <MessagePage eyebrow={`Barkod ${code}`} title="Bu ürün henüz kayıtlı değil."
        body="Etiketin fotoğrafını çekerseniz içindekiler ve besin değerleri okunur, ürün puanlanır ve sonraki kullanıcılar için kaydedilir."
        action={<Button label="Etiketi fotoğrafla" icon="camera" onPress={() => photographLabel(code)} />} />
    );
  }

  if (state.kind === 'error') {
    const { title, body } = FAILURE_TEXT[state.failure.kind];
    return (
      <MessagePage eyebrow={`Barkod ${code}`} title={title} body={body}
        small={state.failure.kind === 'server' ? `Hata kodu: ${state.failure.status}` : undefined}
        action={<Button label="Tekrar dene" onPress={retry} />} />
    );
  }

  return (
    <View style={s.fill}>
      <Backdrop />
      <PageHeader back />
      <View style={s.center}><ActivityIndicator color={color.accent} size="large" /></View>
    </View>
  );
}

function MessagePage({ eyebrow, title, body, small, action }: { eyebrow: string; title: string; body: string; small?: string; action: React.ReactNode }) {
  return (
    <View style={s.fill}>
      <Backdrop />
      <PageHeader back eyebrow={eyebrow} title={title} />
      <View style={{ paddingHorizontal: space.xl }}>
        <Text style={type.body}>{body}</Text>
        {small && <Text style={[type.small, { marginTop: space.sm }]}>{small}</Text>}
        <View style={{ height: space.xl }} />
        {action}
      </View>
    </View>
  );
}

function ProductPage({ product, score, offline, profile }: { product: Product; score: ScoreResult; offline: boolean; profile: Profile }) {
  const insets = useSafeAreaInsets();
  const flags = useMemo(() => checkProfile(product, profile), [product, profile]);
  const name = displayName(product);
  const local = isLocalCode(product.code);

  const share = () => {
    const result = score.total === null ? 'puan hesaplanamadı' : `${score.total}/100`;
    Share.share({ message: `${name}: ${result} (Nevar uygulaması)` }).catch(() => {});
  };

  // Eksik kayıt: neyin eksik olduğu ve kullanıcının nasıl tamamlayabileceği.
  const gap = score.total === null
    ? 'Besin değerleri eksik olduğu için genel puan hesaplanamadı.'
    : score.additives === null
      ? 'İçindekiler listesi kayıtlı değil. Katkı maddeleri bilinmediği için gerçek puan daha düşük olabilir.'
      : null;

  return (
    <View style={s.fill}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}>
        <PageHeader back right={Platform.OS === 'web' ? undefined : <RoundButton icon="share" label="Paylaş" onPress={share} />} />
        <View style={{ paddingHorizontal: space.xl }}>
          <View style={s.identity}>
            <ProductPhoto uri={product.image_front_url ?? product.image_front_small_url} />
            <View style={{ flex: 1 }}>
              <Text style={type.eyebrow} numberOfLines={1}>{[displayBrand(product), product.quantity].filter(Boolean).join(' · ')}</Text>
              <Text style={[type.title, s.name]} numberOfLines={3} accessibilityRole="header">{name}</Text>
            </View>
          </View>

          {offline && <Notice text="İnternete ulaşılamadı. Telefonunuzdaki son kayıt gösteriliyor." />}

          <View style={{ marginTop: space.xl }}>
            <ScoreMark total={score.total} band={score.band} />
            {gap && <Text style={[type.small, { marginTop: space.md }]}>{gap}</Text>}
            {gap && !local && !offline && (
              <View style={{ marginTop: space.md }}>
                <Button label="Etiketi çekip tamamla" variant="secondary" icon="camera" onPress={() => photographLabel(product.code)} />
              </View>
            )}
          </View>

          <ProfileFlags flags={flags} />
          <Breakdown score={score} />
          <Nutrition product={product} />
          <Additives score={score} />
          {!offline && <Alternatives product={product} score={score} profile={profile} />}

          <View style={s.footer}>
            <Pressable onPress={() => router.push('/method')} style={s.source} accessibilityRole="link" accessibilityHint="Puan yöntemini aç">
              <Text style={[type.small, { flex: 1 }]}>
                {product.source === 'label'
                  ? 'Bilgiler, etiket fotoğrafından yapay zekâ ile okundu; hata olabilir. '
                  : 'Ürün verisi: Open Food Facts (ODbL). '}
                Puan, yayınlanan yöntemimizle hesaplanır; tıbbi tavsiye değildir.
              </Text>
              <Icon name="info" size={18} color={color.muted} />
            </Pressable>
            {!local && <ReportRow code={product.code} />}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.paper },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  name: { fontSize: 28, lineHeight: 32, marginTop: 4 },
  footer: { marginTop: space.xxl, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.1)' },
  source: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
});
