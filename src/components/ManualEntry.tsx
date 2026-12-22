// Barkod numarasını elle yazma penceresi (ana sayfa ve tarayıcı ortak kullanır).
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { normalizeBarcode } from '../lib/barcode.ts';
import { color, font, space, type } from '../lib/theme.ts';
import { Icon } from './Icon.tsx';
import { Text } from './Text.tsx';
import { Button } from './ui.tsx';

export function ManualEntry({ onSubmit, onClose }: {
  onSubmit: (v: string) => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState('');
  const barcode = normalizeBarcode(code);
  // Uzunluğu tamam ama kontrol basamağı tutmuyor: bir rakam yanlış yazılmış.
  const mistyped = !barcode && [8, 13].includes(code.length);
  const submit = () => { if (barcode) onSubmit(barcode); };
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
          onSubmitEditing={submit}
          accessibilityLabel="Barkod numarası"
        />
        <Text style={[type.small, { marginBottom: space.xl }, mistyped && { color: color.warn }]}>
          {mistyped ? 'Bir rakam yanlış görünüyor. Numarayı kontrol edin.' : 'Barkodun altındaki 8 veya 13 haneli numara.'}
        </Text>
        <Button label="Ürünü göster" onPress={submit} disabled={!barcode} />
      </View>
    </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(8,10,12,0.55)', justifyContent: 'flex-end' },
  entry: { backgroundColor: '#2B3035', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.xl, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: space.lg },
  entryHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.lg },
  input: { fontFamily: font.heavy, fontSize: 32, color: color.ink, letterSpacing: 2, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)', paddingVertical: space.sm, marginBottom: space.sm },
});
