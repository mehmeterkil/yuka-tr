import { Tabs } from 'expo-router/js-tabs';
import { Platform, StyleSheet } from 'react-native';
import { Icon } from '../../components/Icon.tsx';
import { color, font } from '../../lib/theme.ts';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.paper },
        tabBarActiveTintColor: color.ink,
        tabBarInactiveTintColor: color.muted,
        tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.line, borderTopWidth: StyleSheet.hairlineWidth, ...(Platform.OS === 'web' && { height: 64 }) },
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Tara', tabBarIcon: ({ color: c }) => <Icon name="scan" color={String(c)} /> }} />
      <Tabs.Screen name="history" options={{ title: 'Geçmiş', tabBarIcon: ({ color: c }) => <Icon name="history" color={String(c)} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: ({ color: c }) => <Icon name="profile" color={String(c)} /> }} />
    </Tabs>
  );
}
