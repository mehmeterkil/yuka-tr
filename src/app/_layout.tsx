import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text } from '../components/Text.tsx';
import { Button } from '../components/ui.tsx';
import { removeOldCache } from '../lib/cleanup.ts';
import { color, space, type } from '../lib/theme.ts';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => { removeOldCache(); }, []);
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.paper }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scan" options={{ animation: 'fade' }} />
        <Stack.Screen name="search" />
        <Stack.Screen name="product/[code]" />
        <Stack.Screen name="label" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="method" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
    </SafeAreaProvider>
  );
}

/** Beklenmeyen bir hatada boş ekran yerine çıkış yolu gösterir. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => { SplashScreen.hideAsync(); }, []);
  console.error(error);
  return (
    <View style={s.crash}>
      <Text style={type.title}>Bir şeyler ters gitti.</Text>
      <Text style={[type.body, { marginTop: space.md, marginBottom: space.xl }]}>Geçmişiniz ve profiliniz duruyor. Tekrar deneyin.</Text>
      <Button label="Tekrar dene" onPress={retry} />
    </View>
  );
}

const s = StyleSheet.create({
  crash: { flex: 1, justifyContent: 'center', paddingHorizontal: space.xl, backgroundColor: color.paper },
});
