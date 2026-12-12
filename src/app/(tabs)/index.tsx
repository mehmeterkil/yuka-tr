import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon.tsx';
import { Button } from '../../components/ui.tsx';
import { color, font, radius, space, type } from '../../lib/theme.ts';

const FRAME_W = 260;
const FRAME_H = 170;

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [active, setActive] = useState(true);
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const locked = useRef(false);

  // Ekrana dönüldüğünde kamerayı yeniden aç, ayrılınca kapat.
  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      setActive(true);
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

  if (!permission) return <View style={{ flex: 1, backgroundColor: color.ink }} />;

  if (!permission.granted) {
    return (
      <View style={[s.permission, { paddingTop: insets.top + space.xxxl }]}>
        <Text style={s.wordmarkDark}>Etiket</Text>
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

      {/* Çerçeve dışını karart */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={s.shade} />
        <View style={{ flexDirection: 'row', height: FRAME_H }}>
          <View style={s.shade} />
          <View style={{ width: FRAME_W }}>
            <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
          </View>
          <View style={s.shade} />
        </View>
        <View style={s.shade} />
      </View>

      <View style={[s.top, { paddingTop: insets.top + space.md }]}>
        <Text style={s.wordmark}>Etiket</Text>
        <Pressable onPress={() => setTorch((t) => !t)} style={[s.round, torch && { backgroundColor: color.paper }]} hitSlop={8} accessibilityRole="switch" accessibilityLabel="Fener" accessibilityState={{ checked: torch }}>
          <Icon name="torch" size={20} color={torch ? color.ink : color.paper} />
        </Pressable>
      </View>

      <View style={s.hintWrap} pointerEvents="none">
        <Text style={s.hint}>Barkodu çerçevenin içine getirin</Text>
      </View>

      <View style={s.sheet}>
        <Pressable style={s.action} onPress={() => setManual(true)} accessibilityRole="button" accessibilityLabel="Barkodu elle gir">
          <Icon name="keyboard" size={20} />
          <View style={{ flex: 1 }}>
            <Text style={type.label}>Barkodu elle gir</Text>
            <Text style={type.small}>Kod okunmuyorsa rakamları yazın</Text>
          </View>
          <Icon name="chevron" size={18} color={color.muted} />
        </Pressable>
        <View style={s.sep} />
        <Pressable style={s.action} onPress={() => router.push('/label')} accessibilityRole="button" accessibilityLabel="Etiketi fotoğrafla">
          <Icon name="camera" size={20} />
          <View style={{ flex: 1 }}>
            <Text style={type.label}>Etiketi fotoğrafla</Text>
            <Text style={type.small}>Veritabanında olmayan ürünler için</Text>
          </View>
          <Icon name="chevron" size={18} color={color.muted} />
        </Pressable>
      </View>

      {manual && <ManualEntry code={code} setCode={setCode} onSubmit={open} onClose={() => setManual(false)} />}
    </View>
  );
}

function ManualEntry({ code, setCode, onSubmit, onClose }: {
  code: string;
  setCode: (v: string) => void;
  onSubmit: (v: string) => void;
  onClose: () => void;
}) {
  const valid = /^\d{8,14}$/.test(code);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={s.entry}>
        <View style={s.entryHead}>
          <Text style={type.heading}>Barkod numarası</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Kapat"><Icon name="close" size={20} color={color.muted} /></Pressable>
        </View>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 14))}
          placeholder="8690000000000"
          placeholderTextColor={color.line}
          keyboardType="number-pad"
          autoFocus
          style={s.input}
          onSubmitEditing={() => valid && onSubmit(code)}
        />
        <Text style={[type.small, { marginBottom: space.lg }]}>Barkodun altındaki 8 veya 13 haneli numara.</Text>
        <Button label="Ürünü göster" onPress={() => valid && onSubmit(code)} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Corner({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  const L = 26;
  const style = {
    position: 'absolute' as const,
    width: L,
    height: L,
    borderColor: color.paper,
    ...(pos[0] === 't' ? { top: 0, borderTopWidth: 2 } : { bottom: 0, borderBottomWidth: 2 }),
    ...(pos[1] === 'l' ? { left: 0, borderLeftWidth: 2 } : { right: 0, borderRightWidth: 2 }),
    ...(pos === 'tl' && { borderTopLeftRadius: 10 }),
    ...(pos === 'tr' && { borderTopRightRadius: 10 }),
    ...(pos === 'bl' && { borderBottomLeftRadius: 10 }),
    ...(pos === 'br' && { borderBottomRightRadius: 10 }),
  };
  return <View style={style} />;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.ink },
  shade: { flex: 1, backgroundColor: 'rgba(16,18,16,0.55)' },
  top: { position: 'absolute', left: 0, right: 0, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordmark: { fontFamily: font.displayItalic, fontSize: 26, color: color.paper, letterSpacing: -0.3 },
  wordmarkDark: { fontFamily: font.displayItalic, fontSize: 26, color: color.ink, letterSpacing: -0.3 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(244,241,234,0.4)', alignItems: 'center', justifyContent: 'center' },
  hintWrap: { position: 'absolute', left: 0, right: 0, top: '50%', marginTop: FRAME_H / 2 + space.lg, alignItems: 'center' },
  hint: { fontFamily: font.medium, fontSize: 14, color: color.paper, opacity: 0.9 },
  sheet: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, backgroundColor: color.surface, borderRadius: radius.lg },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: color.line, marginLeft: 52 },
  permission: { flex: 1, backgroundColor: color.paper, paddingHorizontal: space.xl, paddingBottom: space.xl },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(16,18,16,0.45)', justifyContent: 'flex-end' },
  entry: { backgroundColor: color.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: space.xl, paddingBottom: space.xxl },
  entryHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.lg },
  input: { fontFamily: font.display, fontSize: 32, color: color.ink, letterSpacing: 2, borderBottomWidth: 1, borderBottomColor: color.line, paddingVertical: space.sm, marginBottom: space.sm },
});
