import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Linking, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openProduct } from '../components/HistoryRow.tsx';
import { ManualEntry } from '../components/ManualEntry.tsx';
import { Text } from '../components/Text.tsx';
import { Backdrop, Button, RoundButton } from '../components/ui.tsx';
import { useReducedMotion } from '../hooks/useReducedMotion.ts';
import { createScanGate } from '../lib/scanGate.ts';
import { color, font, space, type } from '../lib/theme.ts';

const FRAME_W = 290;
const FRAME_H = 180;
const native = Platform.OS !== 'web';

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission, refreshPermission] = useCameraPermissions();
  const [active, setActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState(false);
  const gate = useRef(createScanGate()).current;

  // Ekrana dönüldüğünde kamerayı yeniden aç, ayrılınca kapat.
  useFocusEffect(
    useCallback(() => {
      gate.reopen();
      setActive(true);
      return () => { gate.close(); setActive(false); };
    }, [gate]),
  );

  // Kullanıcı ayarlardan izin verip dönerse ekran kendiliğinden açılsın.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') refreshPermission(); });
    return () => sub.remove();
  }, [refreshPermission]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const onScanned = ({ data, type: kind }: BarcodeScanningResult) => {
    const code = gate.accept(data, kind);
    if (!code) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    openProduct(code);
  };

  const entry = manual && (
    <ManualEntry
      onSubmit={(code) => { gate.close(); setManual(false); openProduct(code); }}
      onClose={() => { gate.reopen(); setManual(false); }}
    />
  );
  const openEntry = () => { gate.close(); setManual(true); };

  if (!permission) return <View style={{ flex: 1, backgroundColor: color.paper }} />;

  if (!permission.granted) {
    // Bir kez reddedilince telefon tekrar sormaz; tek yol ayarlar.
    const blocked = !permission.canAskAgain;
    return (
      <View style={[s.permission, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xl }]}>
        <Backdrop />
        <RoundButton icon="close" label="Kapat" onPress={leave} />
        <Text style={[type.title, { marginTop: space.xxxl }]}>Ürünün arkasında{'\n'}ne olduğunu görün.</Text>
        <Text style={[type.body, { marginTop: space.md }]}>
          {blocked
            ? 'Kamera izni kapalı. Barkod okutmak için telefon ayarlarından Kamera iznini açın.'
            : 'Barkodu okutmak için kameraya erişim gerekiyor. Barkod görüntüsü telefonunuzda kalır, hiçbir yere gönderilmez.'}
        </Text>
        <View style={{ flex: 1 }} />
        <Button label={blocked ? 'Ayarları aç' : 'Kameraya izin ver'} onPress={blocked ? () => Linking.openSettings() : requestPermission} icon="camera" />
        <View style={{ height: space.md }} />
        <Button label="Barkodu elle gir" variant="secondary" onPress={openEntry} icon="keyboard" />
        {entry}
      </View>
    );
  }

  return (
    <View style={s.root}>
      {active && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={onScanned}
        />
      )}

      {/* Çerçeve dışını karart; çerçeve ekranın ortasında durur. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={[s.shade, { flex: 1 }]} />
        <View style={{ flexDirection: 'row', height: FRAME_H }}>
          <View style={[s.shade, { flex: 1 }]} />
          <View style={{ width: FRAME_W }}>
            <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
            <Laser />
          </View>
          <View style={[s.shade, { flex: 1 }]} />
        </View>
        <View style={[s.shade, { flex: 1, alignItems: 'center', paddingTop: space.lg }]}>
          <Text style={s.hint}>Barkodu çerçeveye getirin</Text>
        </View>
      </View>

      <View style={[s.top, { paddingTop: insets.top + space.md }]}>
        <RoundButton icon="close" label="Kapat" onPress={leave} />
        <RoundButton icon="torch" label="Fener" active={torch} onPress={() => setTorch((t) => !t)} />
      </View>

      <View style={[s.bottom, { paddingBottom: insets.bottom + space.xl }]}>
        <Button label="Kodu yaz" variant="secondary" icon="keyboard" onPress={openEntry} />
      </View>

      {entry}
    </View>
  );
}

/** Çerçevede aşağı yukarı süzülen tarama çizgisi; "hareketi azalt" açıksa ortada durur. */
function Laser() {
  const y = useRef(new Animated.Value(0.5)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced !== false) return;
    const move = (toValue: number) => Animated.timing(y, { toValue, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: native });
    y.setValue(0);
    const loop = Animated.loop(Animated.sequence([move(1), move(0)]));
    loop.start();
    return () => { loop.stop(); y.setValue(0.5); };
  }, [reduced, y]);
  const translateY = y.interpolate({ inputRange: [0, 1], outputRange: [28, FRAME_H - 28] });
  return <Animated.View style={[s.laser, { transform: [{ translateY }] }]} />;
}

function Corner({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  const L = 44;
  const R = 22;
  const style = {
    position: 'absolute' as const,
    width: L,
    height: L,
    borderColor: '#FFFFFF',
    ...(pos[0] === 't' ? { top: 0, borderTopWidth: 3 } : { bottom: 0, borderBottomWidth: 3 }),
    ...(pos[1] === 'l' ? { left: 0, borderLeftWidth: 3 } : { right: 0, borderRightWidth: 3 }),
    ...(pos === 'tl' && { borderTopLeftRadius: R }),
    ...(pos === 'tr' && { borderTopRightRadius: R }),
    ...(pos === 'bl' && { borderBottomLeftRadius: R }),
    ...(pos === 'br' && { borderBottomRightRadius: R }),
  };
  return <View style={style} />;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111316' },
  shade: { backgroundColor: 'rgba(14,16,18,0.6)' },
  top: { position: 'absolute', left: 0, right: 0, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  laser: { position: 'absolute', left: 22, right: 22, top: 0, height: 2, borderRadius: 1, backgroundColor: color.accent, shadowColor: color.accent, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  hint: { fontFamily: font.semibold, fontSize: 15, color: 'rgba(255,255,255,0.88)' },
  bottom: { position: 'absolute', left: space.xl, right: space.xl, bottom: 0 },
  permission: { flex: 1, backgroundColor: color.paper, paddingHorizontal: space.xl },
});
