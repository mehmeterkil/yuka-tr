import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon.tsx';
import { ScoreChip, ScoreMark } from '../../components/ScoreMark.tsx';
import { Button, Card, Divider, PageHeader, Section } from '../../components/ui.tsx';
import type { RiskLevel } from '../../lib/additives.ts';
import { findAlternatives, type Alternative } from '../../lib/alternatives.ts';
import { displayBrand, displayName, fetchProduct, searchCategory, type Product } from '../../lib/off.ts';
import { checkProfile, type Flag } from '../../lib/profile.ts';
import { METHOD_VERSION, scoreProduct, type ScoreResult } from '../../lib/score.ts';
import { addToHistory, useProfile } from '../../lib/storage.ts';
import { dbAlternatives, supabaseReady } from '../../lib/supabase.ts';
import { color, font, radius, space, type, upper } from '../../lib/theme.ts';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'missing' }
  | { kind: 'ready'; product: Product; score: ScoreResult };

export default function ProductScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [profile] = useProfile();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let alive = true;
    setState({ kind: 'loading' });
    fetchProduct(code)
      .then((product) => {
        if (!alive) return;
        if (!product) return setState({ kind: 'missing' });
        const score = scoreProduct(product);
        setState({ kind: 'ready', product, score });
        addToHistory({
          code: product.code,
          name: displayName(product),
          brand: displayBrand(product),
          image: product.image_front_small_url,
          total: score.total,
          scannedAt: Date.now(),
        });
      })
      .catch(() => alive && setState({ kind: 'error' }));
    return () => { alive = false; };
  }, [code, attempt]);

  const flags = useMemo(
    () => (state.kind === 'ready' ? checkProfile(state.product, profile) : []),
    [state, profile],
  );

  if (state.kind === 'loading') {
    return (
      <View style={s.fill}>
        <PageHeader back />
        <View style={s.center}><ActivityIndicator color={color.accent} /></View>
      </View>
    );
  }

  if (state.kind !== 'ready') {
    const missing = state.kind === 'missing';
    return (
      <View style={s.fill}>
        <PageHeader back eyebrow={`Barkod ${code}`} title={missing ? 'Bu ürün henüz kayıtlı değil.' : 'Bağlantı kurulamadı.'} />
        <View style={{ paddingHorizontal: space.xl }}>
          <Text style={type.body}>
            {missing
              ? 'Etiketin fotoğrafını çekerseniz içindekiler ve besin değerleri okunur, ürün puanlanır ve sonraki kullanıcılar için kaydedilir.'
              : 'İnternet bağlantınızı kontrol edip tekrar deneyin.'}
          </Text>
          <View style={{ height: space.xl }} />
          {missing
            ? <Button label="Etiketi fotoğrafla" icon="camera" onPress={() => router.replace({ pathname: '/label', params: { code } })} />
            : <Button label="Tekrar dene" onPress={() => setAttempt((a) => a + 1)} />}
        </View>
      </View>
    );
  }

  const { product, score } = state;
  const brand = displayBrand(product);

  return (
    <ScrollView style={s.fill} contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}>
      <PageHeader back />
      <View style={s.body}>
        <View style={s.identity}>
          <View style={s.thumb}>
            {product.image_front_url
              ? <Image source={product.image_front_url} style={StyleSheet.absoluteFill} contentFit="contain" transition={150} />
              : <Icon name="leaf" size={28} color={color.muted} />}
          </View>
          <View style={{ flex: 1 }}>
            {brand && <Text style={type.eyebrow}>{upper(brand)}</Text>}
            <Text style={[type.heading, { marginTop: 2 }]} numberOfLines={3}>{displayName(product)}</Text>
            {product.quantity && <Text style={[type.small, { marginTop: 4 }]}>{product.quantity}</Text>}
          </View>
        </View>

        <View style={{ marginTop: space.xxl }}>
          <ScoreMark total={score.total} band={score.band} />
          {score.total === null && (
            <Text style={[type.small, { marginTop: space.md }]}>
              Besin değerleri eksik olduğu için genel puan hesaplanamadı. Katkı maddesi değerlendirmesi aşağıda.
            </Text>
          )}
        </View>

        {flags.length > 0 && (
          <Section title="Profilinize göre">
            <Card>
              {flags.map((f, i) => (
                <View key={f.title}>
                  {i > 0 && <Divider />}
                  <FlagRow flag={f} />
                </View>
              ))}
            </Card>
          </Section>
        )}

        <Section title="Puanın dağılımı" aside={`Yöntem v${METHOD_VERSION}`}>
          <Card>
            <Breakdown label="Besin değeri" value={score.nutrition} max={60} />
            <Divider />
            <Breakdown label="Katkı maddeleri" value={score.additives} max={30} />
            <Divider />
            <Breakdown label="Organik" value={score.organic} max={10} />
          </Card>
          {score.capped && (
            <Text style={[type.small, { marginTop: space.sm }]}>
              {score.capped === 'additive'
                ? 'Yüksek seviyeli bir katkı maddesi bulunduğu için toplam puan 49 ile sınırlandı.'
                : `Besin değeri düşük (Nutri-Score ${product.nutriscore_grade?.toUpperCase()}) olduğu için toplam puan ${score.total} ile sınırlandı.`}
            </Text>
          )}
        </Section>

        <Nutrition product={product} />

        <Section title="Katkı maddeleri" aside={score.additiveList.length ? `${score.additiveList.length} adet` : undefined}>
          {score.additiveList.length === 0 ? (
            <Card style={{ padding: space.lg }}><Text style={type.body}>Katkı maddesi bulunmuyor.</Text></Card>
          ) : (
            <Card>
              {score.additiveList.map((a, i) => (
                <View key={a.code}>
                  {i > 0 && <Divider />}
                  <AdditiveRow code={a.code} name={a.name} level={a.level} note={a.note} source={a.source} />
                </View>
              ))}
            </Card>
          )}
        </Section>

        <Alternatives product={product} score={score} />

        <Pressable onPress={() => router.push('/method')} style={s.footer} accessibilityRole="link" accessibilityHint="Puan yöntemini aç">
          <Text style={[type.small, { flex: 1 }]}>
            Ürün verisi: Open Food Facts (ODbL). Puan, yayınlanan yöntemimizle hesaplanır; tıbbi tavsiye değildir.
          </Text>
          <Icon name="info" size={18} color={color.muted} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

function FlagRow({ flag }: { flag: Flag }) {
  const tone = flag.level === 'contains' ? color.poor : flag.level === 'mayContain' ? color.fair : color.warn;
  const tag = flag.level === 'contains' ? 'İçerir' : flag.level === 'mayContain' ? 'İçerebilir' : 'Dikkat';
  return (
    <View style={s.row}>
      <View style={[s.rail, { backgroundColor: tone }]} />
      <View style={{ flex: 1 }}>
        <Text style={type.bodyStrong}>{flag.title}</Text>
        <Text style={type.small}>{flag.detail}</Text>
      </View>
      <Text style={[s.tag, { color: tone }]}>{tag}</Text>
    </View>
  );
}

function Breakdown({ label, value, max }: { label: string; value: number | null; max: number }) {
  const ratio = value === null ? 0 : value / max;
  return (
    <View style={s.row}>
      <Text style={[type.body, { flex: 1 }]}>{label}</Text>
      <View style={s.meter}><View style={[s.meterFill, { width: `${ratio * 100}%` }]} /></View>
      <Text style={s.figure}>{value ?? '—'}<Text style={s.figureMax}>/{max}</Text></Text>
    </View>
  );
}

// Besin seviyeleri, İngiltere FSA "ön yüz etiketi" eşikleri (100 g için).
const NUTRIENTS: { key: 'fat_100g' | 'saturated-fat_100g' | 'sugars_100g' | 'salt_100g'; label: string; low: number; high: number }[] = [
  { key: 'fat_100g', label: 'Yağ', low: 3, high: 17.5 },
  { key: 'saturated-fat_100g', label: 'Doymuş yağ', low: 1.5, high: 5 },
  { key: 'sugars_100g', label: 'Şeker', low: 5, high: 22.5 },
  { key: 'salt_100g', label: 'Tuz', low: 0.3, high: 1.5 },
];

function Nutrition({ product }: { product: Product }) {
  const n = product.nutriments ?? {};
  const kcal = n['energy-kcal_100g'];
  const rows = NUTRIENTS.filter((x) => typeof n[x.key] === 'number');
  if (!rows.length && typeof kcal !== 'number') return null;
  return (
    <Section title="Besin değerleri" aside="100 g için">
      <Card>
        {typeof kcal === 'number' && (
          <View style={s.row}>
            <Text style={[type.body, { flex: 1 }]}>Enerji</Text>
            <Text style={s.figure}>{Math.round(kcal)}<Text style={s.figureMax}> kcal</Text></Text>
          </View>
        )}
        {rows.map((x, i) => {
          const v = n[x.key] as number;
          const level = v <= x.low ? 'Az' : v >= x.high ? 'Yüksek' : 'Orta';
          const tone = level === 'Az' ? color.excellent : level === 'Yüksek' ? color.poor : color.fair;
          return (
            <View key={x.key}>
              {(i > 0 || typeof kcal === 'number') && <Divider />}
              <View style={s.row}>
                <View style={[s.dot, { backgroundColor: tone }]} />
                <Text style={[type.body, { flex: 1 }]}>{x.label}</Text>
                <Text style={[s.levelText, { color: tone }]}>{level}</Text>
                <Text style={[s.figure, { minWidth: 64 }]}>{v.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}<Text style={s.figureMax}> g</Text></Text>
              </View>
            </View>
          );
        })}
      </Card>
    </Section>
  );
}

const LEVEL_TEXT: Record<RiskLevel, string> = { 0: 'Endişe yok', 1: 'Düşük', 2: 'Orta', 3: 'Yüksek' };
const LEVEL_COLOR: Record<RiskLevel, string> = { 0: color.excellent, 1: color.good, 2: color.fair, 3: color.poor };

function AdditiveRow({ code, name, level, note, source }: { code: string; name: string; level: RiskLevel; note: string; source: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      onPress={() => setOpen((o) => !o)}
      accessibilityRole="button"
      accessibilityLabel={`${code} ${name}, ${LEVEL_TEXT[level]}`}
      accessibilityHint="Açıklamayı göster"
      accessibilityState={{ expanded: open }}
    >
      <View style={s.row}>
        <Text style={s.code}>{code}</Text>
        <Text style={[type.body, { flex: 1, color: color.ink }]} numberOfLines={open ? undefined : 1}>{name}</Text>
        <View style={[s.dot, { backgroundColor: LEVEL_COLOR[level] }]} />
        <Text style={[s.levelText, { color: LEVEL_COLOR[level] }]}>{LEVEL_TEXT[level]}</Text>
      </View>
      {open && (
        <View style={s.note}>
          <Text style={type.body}>{note}</Text>
          <Text style={[type.small, { marginTop: space.xs }]}>Kaynak: {source}</Text>
        </View>
      )}
    </Pressable>
  );
}

function Alternatives({ product, score }: { product: Product; score: ScoreResult }) {
  const [state, setState] = useState<Alternative[] | 'loading' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [partial, setPartial] = useState<Alternative[]>([]);
  const alreadyGood = score.band === 'excellent';
  const skip = !product.categories_tags?.length || alreadyGood;

  useEffect(() => {
    if (skip) return;
    let alive = true;
    setState('loading');
    setPartial([]);
    findAlternatives(product, score, searchCategory, (found) => alive && setPartial(found), supabaseReady ? dbAlternatives : undefined)
      .then((list) => alive && setState(list))
      .catch(() => alive && setState('error'));
    return () => { alive = false; };
  }, [product, score, skip, attempt]);

  if (alreadyGood) {
    return (
      <Section title="Alternatifler">
        <Card style={{ padding: space.lg }}>
          <Text style={type.bodyStrong}>Bu ürün zaten iyi bir seçim.</Text>
          <Text style={[type.small, { marginTop: 2 }]}>75 ve üzeri puanla en iyi grupta yer alıyor.</Text>
        </Card>
      </Section>
    );
  }
  if (skip) return null;

  // Arama sürerken o ana kadar bulunanlar gösterilir.
  const shown = state === 'loading' ? partial : state === 'error' ? [] : state;

  return (
    <Section title="Daha iyi alternatifler">
      {state === 'loading' && shown.length === 0 ? (
        <SkeletonRow />
      ) : state === 'error' || shown.length === 0 ? (
        <Card style={{ padding: space.lg }}>
          <Text style={type.body}>
            {state === 'error'
              ? 'Alternatifler şu an yüklenemedi.'
              : 'Bu kategoride belirgin şekilde daha iyi puan alan bir ürün henüz bulunamadı.'}
          </Text>
          {state === 'error' && (
            <Pressable onPress={() => setAttempt((a) => a + 1)} hitSlop={8} style={{ marginTop: space.md }}>
              <Text style={[type.label, { color: color.accent }]}>Tekrar dene</Text>
            </Pressable>
          )}
        </Card>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingRight: space.xl }} style={{ marginRight: -space.xl }}>
          {shown.map(({ product: p, score: r }) => (
            <Pressable key={p.code} onPress={() => router.push({ pathname: '/product/[code]', params: { code: p.code } })} style={s.alt} accessibilityRole="button" accessibilityLabel={`${displayName(p)}, puan ${r.total}`}>
              <View style={s.altImage}>
                {p.image_front_small_url
                  ? <Image source={p.image_front_small_url} style={StyleSheet.absoluteFill} contentFit="contain" />
                  : <Icon name="leaf" size={22} color={color.muted} />}
              </View>
              <Text style={type.label} numberOfLines={2}>{displayName(p)}</Text>
              <Text style={[type.small, { marginTop: 2 }]} numberOfLines={1}>{displayBrand(p) ?? ' '}</Text>
              <View style={{ marginTop: space.sm, alignSelf: 'flex-start' }}><ScoreChip total={r.total} band={r.band} /></View>
            </Pressable>
          ))}
          {state === 'loading' && <SkeletonCard />}
        </ScrollView>
      )}
    </Section>
  );
}

function SkeletonRow() {
  return (
    <View style={{ flexDirection: 'row', gap: space.md, overflow: 'hidden', marginRight: -space.xl }} accessibilityLabel="Alternatifler yükleniyor">
      <SkeletonCard /><SkeletonCard /><SkeletonCard />
    </View>
  );
}

function SkeletonCard() {
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View style={[s.alt, { opacity: pulse }]}>
      <View style={s.altImage} />
      <View style={[s.bone, { width: '90%' }]} />
      <View style={[s.bone, { width: '60%', marginTop: 6 }]} />
      <View style={[s.bone, { width: 44, height: 22, borderRadius: radius.pill, marginTop: space.md }]} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.paper },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: space.xl },
  identity: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  thumb: { width: 84, height: 104, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14 },
  rail: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  tag: { fontFamily: font.semibold, fontSize: 12, letterSpacing: 0.3 },
  meter: { width: 72, height: 4, borderRadius: 2, backgroundColor: color.sunken, overflow: 'hidden' },
  meterFill: { height: 4, backgroundColor: color.accent },
  figure: { fontFamily: font.display, fontSize: 17, color: color.ink, minWidth: 48, textAlign: 'right' },
  figureMax: { fontFamily: font.body, fontSize: 12, color: color.muted },
  dot: { width: 7, height: 7, borderRadius: 4 },
  levelText: { fontFamily: font.semibold, fontSize: 12 },
  code: { fontFamily: font.bold, fontSize: 12, color: color.muted, width: 46, letterSpacing: 0.3 },
  note: { paddingHorizontal: space.lg, paddingBottom: space.lg, paddingLeft: space.lg + 46 + space.md },
  alt: { width: 148, padding: space.md, backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  bone: { height: 12, borderRadius: 4, backgroundColor: color.sunken },
  altImage: { height: 96, borderRadius: radius.sm, backgroundColor: color.paper, marginBottom: space.sm, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  footer: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', marginTop: space.xxl, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
});

