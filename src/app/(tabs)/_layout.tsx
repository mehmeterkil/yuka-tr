import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon.tsx';
import { Text } from '../../components/Text.tsx';
import { tick } from '../../components/ui.tsx';
import { color, font } from '../../lib/theme.ts';

const ICONS: Record<string, IconName> = { index: 'scan', history: 'history', profile: 'profile' };

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Tara' }} />
      <Tabs.Screen name="history" options={{ title: 'Geçmiş' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
    </Tabs>
  );
}

/** İçeriğin üstünde yüzen hap biçimli sekme çubuğu. */
function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { bottom: Math.max(insets.bottom, 14) + 8 }]} accessibilityRole="tablist">
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const title = String(descriptors[route.key].options.title ?? route.name);
        const press = () => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) { tick(); navigateToTab(route.key); }
        };
        return <TabItem key={route.key} title={title} icon={ICONS[route.name] ?? 'scan'} focused={focused} onPress={press} />;
      })}
    </View>
  );
}

function TabItem({ title, icon, focused, onPress }: { title: string; icon: IconName; focused: boolean; onPress: () => void }) {
  const on = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(on, { toValue: focused ? 1 : 0, useNativeDriver: Platform.OS !== 'web', speed: 18, bounciness: 8 }).start();
  }, [focused, on]);
  return (
    <Pressable onPress={onPress} style={s.item} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={title}>
      <View style={s.iconWrap}>
        <Animated.View style={[StyleSheet.absoluteFill, s.pill, { opacity: on, transform: [{ scaleX: on.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]} />
        <View style={{ zIndex: 1 }}><Icon name={icon} size={21} color={focused ? color.onAccent : color.faint} strokeWidth={1.9} /></View>
      </View>
      <Text style={[s.label, { color: focused ? color.ink : color.faint }]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  bar: {
    position: 'absolute', left: 20, right: 20, height: 68, borderRadius: 34,
    backgroundColor: color.tabBar, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 12,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' },
  iconWrap: { width: 48, height: 32, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: 16, backgroundColor: color.accent },
  label: { fontFamily: font.bold, fontSize: 11.5 },
});
