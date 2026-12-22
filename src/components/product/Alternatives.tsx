import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { findAlternatives, type Alternative } from '../../lib/alternatives.ts';
import { searchCategory } from '../../lib/off.ts';
import { displayBrand, displayName, isPreliminary, type Product } from '../../lib/product.ts';
import type { Profile } from '../../lib/profile.ts';
import type { ScoreResult } from '../../lib/score.ts';
import { dbAlternatives, supabaseReady } from '../../lib/supabase.ts';
import { color, radius, space, type } from '../../lib/theme.ts';
import { Icon } from '../Icon.tsx';
import { ScoreChip } from '../ScoreMark.tsx';
import { detailLine } from '../ProductRow.tsx';
import { Text } from '../Text.tsx';
import { Card, Press, Section } from '../ui.tsx';

type State = { status: 'loading' | 'done' | 'error'; found: Alternative[] };

export function Alternatives({ product, score, profile }: { product: Product; score: ScoreResult; profile: Profile }) {
  const [{ status, found }, setState] = useState<State>({ status: 'loading', found: [] });
  const [attempt, setAttempt] = useState(0);
  const alreadyGood = score.band === 'excellent';
  const skip = alreadyGood || !product.categories_tags?.length;

  useEffect(() => {
    if (skip) return;
    let alive = true;
    const show = (next: State) => { if (alive) setState(next); };
    show({ status: 'loading', found: [] });
    findAlternatives(product, score, searchCategory, {
      profile,
      fromServer: supabaseReady ? dbAlternatives : undefined,
      onProgress: (list) => show({ status: 'loading', found: list }),
    }).then((list) => show({ status: 'done', found: list }), () => show({ status: 'error', found: [] }));
    return () => { alive = false; };
  }, [product, score, profile, skip, attempt]);

  if (alreadyGood) {
    return (
      <Section title="Alternatifler">
        <Card style={{ padding: space.lg }}>
          <Text style={type.bodyStrong}>{isPreliminary(product) ? 'Ön okumaya göre iyi bir seçim.' : 'Bu ürün zaten iyi bir seçim.'}</Text>
          <Text style={[type.small, { marginTop: 2 }]}>75 ve üzeri puanla en iyi grupta yer alıyor.</Text>
        </Card>
      </Section>
    );
  }
  if (skip) return null;

  return (
    <Section title="Daha iyi seçenekler">
      {found.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingRight: space.xl }} style={s.bleed}>
          {found.map((a) => <AlternativeCard key={a.product.code} {...a} />)}
          {status === 'loading' && <SkeletonCard />}
        </ScrollView>
      ) : status === 'loading' ? (
        <View style={[s.skeletons, s.bleed]} accessibilityLabel="Alternatifler yükleniyor">
          <SkeletonCard /><SkeletonCard /><SkeletonCard />
        </View>
      ) : (
        <Card style={{ padding: space.lg }}>
          <Text style={type.body}>
            {status === 'error'
              ? 'Alternatifler şu an yüklenemedi.'
              : 'Bu kategoride belirgin şekilde daha iyi puan alan bir ürün henüz bulunamadı.'}
          </Text>
          {status === 'error' && (
            <Pressable onPress={() => setAttempt((a) => a + 1)} hitSlop={12} style={{ marginTop: space.md }} accessibilityRole="button">
              <Text style={[type.label, { color: color.accent }]}>Tekrar dene</Text>
            </Pressable>
          )}
        </Card>
      )}
    </Section>
  );
}

function AlternativeCard({ product: p, score }: Alternative) {
  // from=alt: önerilerden açılan ürün "son okutulanlar"a yazılmaz.
  const open = () => router.push({ pathname: '/product/[code]', params: { code: p.code, from: 'alt' } });
  return (
    <Press onPress={open} style={s.card} accessibilityRole="button" accessibilityLabel={`${displayName(p)}, ${isPreliminary(p) ? 'ön okuma, ' : ''}puan ${score.total}`}>
      <View style={[s.image, !!p.image_front_small_url && { backgroundColor: '#F7F7F4' }]}>
        {p.image_front_small_url
          ? <Image source={p.image_front_small_url} style={StyleSheet.absoluteFill} contentFit="contain" />
          : <Icon name="leaf" size={22} color={color.muted} />}
      </View>
      <Text style={type.bodyStrong} numberOfLines={2}>{displayName(p)}</Text>
      <Text style={[type.small, { marginTop: 2 }]} numberOfLines={1}>{detailLine({ preliminary: isPreliminary(p) }, displayBrand(p)) || ' '}</Text>
      <View style={{ marginTop: space.md, alignSelf: 'flex-start' }}><ScoreChip total={score.total} band={score.band} size="lg" /></View>
    </Press>
  );
}

function SkeletonCard() {
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const to = (toValue: number) => Animated.timing(pulse, { toValue, duration: 700, useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([to(1), to(0.5)]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View style={[s.card, { opacity: pulse }]}>
      <View style={s.image} />
      <View style={[s.bone, { width: '90%' }]} />
      <View style={[s.bone, { width: '60%', marginTop: 6 }]} />
      <View style={[s.bone, { width: 44, height: 22, borderRadius: radius.pill, marginTop: space.md }]} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  bleed: { marginRight: -space.xl },
  skeletons: { flexDirection: 'row', gap: space.md, overflow: 'hidden' },
  card: { width: 190, padding: 16, backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.line },
  bone: { height: 14, borderRadius: 5, backgroundColor: color.raised },
  image: { height: 72, borderRadius: 16, backgroundColor: color.raised, marginBottom: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
