import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font, radius, space, type, upper } from '../lib/theme.ts';
import { Icon } from './Icon.tsx';

export function PageHeader({ eyebrow, title, back }: { eyebrow?: string; title?: string; back?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.xl, paddingBottom: space.md }}>
      {back && (
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} style={s.back}>
          <Icon name="back" size={22} />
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
    <Pressable onPress={onPress} style={({ pressed }) => [s.toggle, pressed && { backgroundColor: color.sunken }]}>
      <View style={{ flex: 1 }}>
        <Text style={type.bodyStrong}>{label}</Text>
        {hint && <Text style={type.small}>{hint}</Text>}
      </View>
      <View style={[s.box, on && s.boxOn]}>{on && <Icon name="check" size={14} color={color.onAccent} strokeWidth={2.2} />}</View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  back: { width: 40, height: 40, marginLeft: -10, marginBottom: space.sm, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.md },
  card: { backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, overflow: 'hidden' },
  button: { height: 52, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xl },
  buttonPrimary: { backgroundColor: color.accent },
  buttonSecondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.line },
  buttonText: { fontFamily: font.semibold, fontSize: 15, letterSpacing: 0.1 },
  toggle: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: 14, gap: space.md },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: color.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: color.accent, borderColor: color.accent },
});
