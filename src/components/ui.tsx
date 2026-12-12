import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font, radius, space, type, upper } from '../lib/theme.ts';
import { Icon } from './Icon.tsx';

/** back: yığın ekranları için geri oku; close: modal ekranlar için Kapat düğmesi (iOS alışkanlığı). */
export function PageHeader({ eyebrow, title, back, close }: { eyebrow?: string; title?: string; back?: boolean; close?: boolean }) {
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.xl, paddingBottom: space.md }}>
      {back && (
        <Pressable onPress={leave} hitSlop={8} style={s.back} accessibilityRole="button" accessibilityLabel="Geri">
          <Icon name="back" size={22} />
        </Pressable>
      )}
      {close && (
        <Pressable onPress={leave} hitSlop={8} style={s.close} accessibilityRole="button">
          <Text style={[type.label, { color: color.accent }]}>Kapat</Text>
        </Pressable>
      )}
      {eyebrow && <Text style={type.eyebrow}>{upper(eyebrow)}</Text>}
      {title && <Text style={[type.title, { marginTop: space.xs }]}>{title}</Text>}
    </View>
  );
}

export function Section({ title, aside, children, style }: { title: string; aside?: string; children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ marginTop: space.xxl }, style]}>
      <View style={s.sectionHead}>
        <Text style={type.eyebrow}>{upper(title)}</Text>
        {aside && <Text style={type.small}>{aside}</Text>}
      </View>
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: color.line }} />;
}

export function Button({ label, onPress, variant = 'primary', loading, icon }: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  loading?: boolean;
  icon?: Parameters<typeof Icon>[0]['name'];
}) {
  const primary = variant === 'primary';
  const fg = primary ? color.onAccent : color.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!loading, disabled: !!loading }}
      style={({ pressed }) => [s.button, primary ? s.buttonPrimary : s.buttonSecondary, pressed && { opacity: 0.85 }]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={18} color={fg} />}
          <Text style={[s.buttonText, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Toggle({ label, hint, on, onPress }: { label: string; hint?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={s.toggle}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: on }}
    >
      <View style={{ flex: 1 }}>
        <Text style={type.bodyStrong}>{label}</Text>
        {hint && <Text style={type.small}>{hint}</Text>}
      </View>
      <Switch
        value={on}
        onValueChange={onPress}
        trackColor={{ false: color.line, true: color.accent }}
        thumbColor={color.surface}
        // @ts-expect-error yalnızca web: açık durumdaki topuz rengi
        activeThumbColor={color.surface}
        ios_backgroundColor={color.line}
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  back: { width: 44, height: 44, marginLeft: -12, marginBottom: space.sm, alignItems: 'center', justifyContent: 'center' },
  close: { alignSelf: 'flex-end', height: 44, justifyContent: 'center', marginRight: -4, marginBottom: space.xs },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.md },
  card: { backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, overflow: 'hidden' },
  button: { height: 52, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xl },
  buttonPrimary: { backgroundColor: color.accent },
  buttonSecondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.line },
  buttonText: { fontFamily: font.semibold, fontSize: 15, letterSpacing: 0.1 },
  toggle: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: 14, gap: space.md },
});
