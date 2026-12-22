import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, StyleSheet, Switch, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { color, font, radius, space, tint, type } from '../lib/theme.ts';
import { Icon, type IconName } from './Icon.tsx';
import { Text } from './Text.tsx';

/** Hafif dokunsal geri bildirim (web'de yok sayılır). */
export function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

/** Ekran zemini: antrasitten daha koyu tona yumuşak geçiş, üst köşede hafif nane parıltısı. */
export function Backdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color.bgTop} />
            <Stop offset="1" stopColor={color.paper} />
          </LinearGradient>
          <RadialGradient id="glow" cx="0" cy="0" r="0.75" fx="0" fy="0">
            <Stop offset="0" stopColor={color.accent} stopOpacity={0.1} />
            <Stop offset="1" stopColor={color.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#bg)" />
        <Rect width="100%" height="100%" fill="url(#glow)" />
      </Svg>
    </View>
  );
}

/** Basınca hafifçe küçülen (yay efekti) ve titreşim veren dokunma alanı. */
export function Press({ style, children, onPress, haptic = true, ...rest }: Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  haptic?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: v === 1 ? 6 : 0 }).start();
  return (
    <Pressable
      {...rest}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      onPress={(e) => { if (haptic) tick(); onPress?.(e); }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function RoundButton({ icon, label, onPress, active }: { icon: IconName; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Press onPress={onPress} hitSlop={6} style={[s.round, active && { backgroundColor: color.ink }]} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={icon} size={20} color={active ? color.paper : color.ink} strokeWidth={2} />
    </Press>
  );
}

/** back: yığın ekranları için geri; close: modal ekranlar için kapat düğmesi. */
export function PageHeader({ eyebrow, title, back, close, right }: { eyebrow?: string; title?: string; back?: boolean; close?: boolean; right?: ReactNode }) {
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.xl, paddingBottom: space.md }}>
      {(back || close || right) && (
        <View style={s.headRow}>
          {back ? <RoundButton icon="back" label="Geri" onPress={leave} /> : <View />}
          {close ? <RoundButton icon="close" label="Kapat" onPress={leave} /> : right}
        </View>
      )}
      {eyebrow && <Text style={type.eyebrow}>{eyebrow}</Text>}
      {title && <Text style={[type.title, { marginTop: space.xs }]} accessibilityRole="header">{title}</Text>}
    </View>
  );
}

export function Section({ title, aside, children, style }: { title: string; aside?: string; children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ marginTop: space.xxl - 2 }, style]}>
      <View style={s.sectionHead}>
        <Text style={type.section} accessibilityRole="header">{title}</Text>
        {aside && <Text style={type.small}>{aside}</Text>}
      </View>
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.09)' }} />;
}

/** Renkli ikon karosu: satırların solunda. */
export function IconTile({ name, tone = color.accent, size = 44 }: { name: IconName; tone?: string; size?: number }) {
  return (
    <View style={[s.tile, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: tint(tone, 0.15) }]}>
      <Icon name={name} size={size * 0.46} color={tone} strokeWidth={1.9} />
    </View>
  );
}

export function Button({ label, onPress, variant = 'primary', loading, disabled, icon }: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
}) {
  const primary = variant === 'primary';
  const fg = primary ? color.onAccent : color.ink;
  return (
    <Press
      onPress={onPress}
      disabled={loading || disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!loading, disabled: !!(loading || disabled) }}
      style={[s.button, primary ? s.buttonPrimary : s.buttonSecondary, disabled && { opacity: 0.45 }]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={20} color={fg} strokeWidth={2} />}
          <Text style={[s.buttonText, { color: fg }]}>{label}</Text>
        </>
      )}
    </Press>
  );
}

export function Toggle({ label, hint, on, onPress, icon, tone }: { label: string; hint?: string; on: boolean; onPress: () => void; icon?: IconName; tone?: string }) {
  const flip = () => { tick(); onPress(); };
  return (
    <Pressable
      onPress={flip}
      style={s.toggle}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: on }}
    >
      {icon && <IconTile name={icon} tone={tone} />}
      <View style={{ flex: 1 }}>
        <Text style={type.bodyStrong}>{label}</Text>
        {hint && <Text style={[type.small, { marginTop: 2 }]}>{hint}</Text>}
      </View>
      <Switch
        value={on}
        onValueChange={flip}
        trackColor={{ false: 'rgba(255,255,255,0.16)', true: color.accent }}
        thumbColor={on ? color.paper : '#FFFFFF'}
        // @ts-expect-error yalnızca web: açık durumdaki topuz rengi
        activeThumbColor={color.paper}
        ios_backgroundColor="rgba(255,255,255,0.16)"
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.lg },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.md, paddingHorizontal: 4 },
  card: { backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.line, overflow: 'hidden' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  button: { height: 56, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xl },
  buttonPrimary: { backgroundColor: color.accent },
  buttonSecondary: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: color.line },
  buttonText: { fontFamily: font.bold, fontSize: 16, letterSpacing: -0.1 },
  toggle: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 16, minHeight: 72 },
});
