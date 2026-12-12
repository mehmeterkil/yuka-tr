import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon.tsx';
import { Logo } from '../../components/Logo.tsx';
import { ScoreChip } from '../../components/ScoreMark.tsx';
import { Text } from '../../components/Text.tsx';
import { Backdrop, Button, IconTile, Press, RoundButton } from '../../components/ui.tsx';
import { bandFor } from '../../lib/score.ts';
import { loadHistory, type HistoryItem } from '../../lib/storage.ts';
import { color, font, radius, space, TAB_SPACE, type } from '../../lib/theme.ts';

const FRAME_W = 290;
const FRAME_H = 180;
const native = Platform.OS !== 'web';

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [active, setActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const [recent, setRecent] = useState<HistoryItem[]>([]);
  const [panelH, setPanelH] = useState(360);
  const locked = useRef(false);

  // Ekrana dönüldüğünde kamerayı yeniden aç, ayrılınca kapat.
  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      setActive(true);
      loadHistory().then((h) => setRecent(h.slice(0, 8)));
      return () => setActive(false);
    }, []),
  );

  const open = (barcode: string) => {
    if (locked.current) return;
    locked.current = true;
    setManual(false);
    setCode('');
    router.push({ pathname: '/product/[code]', params: { code: barcode } });
  };

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (locked.current || !/^\d{8,14}$/.test(data)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    open(data);
  };

  if (!permission) return <View style={{ flex: 1, backgroundColor: color.paper }} />;

  if (!permission.granted) {
    return (
      <View style={[s.permission, { paddingTop: insets.top + space.xxl }]}>
        <Backdrop />
        <Wordmark />
        <Text style={[type.title, { marginTop: space.xxxl }]}>Ürünün arkasında{'\n'}ne olduğunu görün.</Text>
        <Text style={[type.body, { marginTop: space.md }]}>
          Barkodu okutmak için kameraya erişim gerekiyor. Görüntüler cihazınızda kalır, hiçbir yere kaydedilmez.
        </Text>
        <View style={{ flex: 1 }} />
        <Button label="Kameraya izin ver" onPress={requestPermission} icon="camera" />
        <View style={{ height: space.md }} />
        <Button label="Barkodu elle gir" variant="secondary" onPress={() => setManual(true)} icon="keyboard" />
        {manual && <ManualEntry code={code} setCode={setCode} onSubmit={open} onClose={() => setManual(false)} />}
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

      {/* Çerçeve dışını karart; çerçeve alt panelin üstünde kalan alanın ortasında durur. */}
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
        <View style={[s.shade, { height: panelH - 24 }]} />
      </View>

      <View style={[s.top, { paddingTop: insets.top + space.md }]}>
        <Wordmark />
        <RoundButton icon="torch" label="Fener" active={torch} onPress={() => setTorch((t) => !t)} />
      </View>

      <View style={s.panel} onLayout={(e) => setPanelH(e.nativeEvent.layout.height)}>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <ActionCard icon="keyboard" title="Kodu yaz" hint="Okunmuyorsa" onPress={() => setManual(true)} />
          <ActionCard icon="camera" title="Etiketi çek" hint="Kayıtlı değilse" onPress={() => router.push('/label')} />
        </View>

        {recent.length > 0 && (
          <>
            <View style={s.recentHead}>
              <Text style={[type.section, { fontSize: 18 }]}>Son okutulanlar</Text>
              <Pressable onPress={() => router.navigate('/history')} hitSlop={10} accessibilityRole="link">
                <Text style={type.small}>Tümü</Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: space.lg }} style={{ marginRight: -space.lg }}>
              {recent.map((r) => (
                <Press key={r.code} style={s.recent} onPress={() => open(r.code)} accessibilityRole="button" accessibilityLabel={`${r.name}, puan ${r.total ?? 'yok'}`}>
                  <Text style={s.recentName} numberOfLines={1}>{r.name}</Text>
                  <ScoreChip total={r.total} band={r.total === null ? null : bandFor(r.total)} size="lg" />
                </Press>
              ))}
            </ScrollView>
          </>
        )}
      </View>

      {manual && <ManualEntry code={code} setCode={setCode} onSubmit={open} onClose={() => setManual(false)} />}
    </View>
  );
}

function Wordmark() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Logo size={34} />
      <Text style={s.wordmark} accessibilityRole="header">nevar</Text>
    </View>
  );
}

function ActionCard({ icon, title, hint, onPress }: { icon: 'keyboard' | 'camera'; title: string; hint: string; onPress: () => void }) {
  return (
    <Press style={s.action} onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
      <IconTile name={icon} />
      <Text style={[type.bodyStrong, { marginTop: 14 }]}>{title}</Text>
      <Text style={[type.small, { marginTop: 2 }]}>{hint}</Text>
    </Press>
  );
}

/** Çerçevede aşağı yukarı süzülen tarama çizgisi. */
function Laser() {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(y, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y]);
  const translateY = y.interpolate({ inputRange: [0, 1], outputRange: [28, FRAME_H - 28] });
  return <Animated.View style={[s.laser, { transform: [{ translateY }] }]} />;
}

function ManualEntry({ code, setCode, onSubmit, onClose }: {
  code: string;
  setCode: (v: string) => void;
  onSubmit: (v: string) => void;
  onClose: () => void;
}) {
  const valid = /^\d{8,14}$/.test(code);
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Kapat" />
      <View style={[s.entry, { paddingBottom: insets.bottom + space.xl }]}>
        <View style={s.grabber} />
        <View style={s.entryHead}>
          <Text style={type.heading}>Barkod numarası</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat"><Icon name="close" size={22} color={color.muted} /></Pressable>
        </View>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 14))}
          placeholder="8690000000000"
          placeholderTextColor="rgba(255,255,255,0.2)"
          keyboardType="number-pad"
          autoFocus
          style={s.input}
          onSubmitEditing={() => valid && onSubmit(code)}
        />
        <Text style={[type.small, { marginBottom: space.xl }]}>Barkodun altındaki 8 veya 13 haneli numara.</Text>
        <Button label="Ürünü göster" onPress={() => valid && onSubmit(code)} />
      </View>
    </KeyboardAvoidingView>
    </Modal>
  );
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
  wordmark: { fontFamily: font.heavy, fontSize: 24, color: '#FFFFFF', letterSpacing: -0.8 },
  laser: { position: 'absolute', left: 22, right: 22, top: 0, height: 2, borderRadius: 1, backgroundColor: color.accent, shadowColor: color.accent, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  hint: { fontFamily: font.semibold, fontSize: 15, color: 'rgba(255,255,255,0.88)' },
  panel: {
    position: 'absolute', left: 12, right: 12, bottom: 12,
    backgroundColor: '#2B3035', borderRadius: 32, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    paddingTop: 20, paddingHorizontal: 16, paddingBottom: TAB_SPACE,
  },
  action: { flex: 1, padding: 16, backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.line },
  recentHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 22, marginBottom: 12, paddingHorizontal: 4 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 18, paddingRight: 10, borderRadius: radius.pill, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, maxWidth: 220 },
  recentName: { fontFamily: font.bold, fontSize: 16, color: color.ink, flexShrink: 1 },
  permission: { flex: 1, backgroundColor: color.paper, paddingHorizontal: space.xl, paddingBottom: TAB_SPACE },
  overlay: { flex: 1, backgroundColor: 'rgba(8,10,12,0.55)', justifyContent: 'flex-end' },
  entry: { backgroundColor: '#2B3035', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.xl, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: space.lg },
  entryHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.lg },
  input: { fontFamily: font.heavy, fontSize: 32, color: color.ink, letterSpacing: 2, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)', paddingVertical: space.sm, marginBottom: space.sm },
});
