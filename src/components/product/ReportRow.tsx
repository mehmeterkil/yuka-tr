// "Bilgi yanlış mı?": kullanıcının hatalı kaydı tek dokunuşla bildirmesi.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { deviceId } from '../../lib/device.ts';
import { reportProduct, type ReportReason } from '../../lib/supabase.ts';
import { color, space, type } from '../../lib/theme.ts';
import { Text } from '../Text.tsx';
import { Card, Divider } from '../ui.tsx';

const REASONS: [ReportReason, string][] = [
  ['nutrition', 'Besin değerleri yanlış'],
  ['ingredients', 'İçindekiler ya da alerjenler yanlış'],
  ['identity', 'Ad ya da fotoğraf yanlış'],
];

export function ReportRow({ code }: { code: string }) {
  const [state, setState] = useState<'closed' | 'open' | 'sending' | 'sent' | 'error'>('closed');

  const send = async (reason: ReportReason) => {
    setState('sending');
    try {
      await reportProduct(code, reason, await deviceId());
      setState('sent');
    } catch {
      setState('error');
    }
  };

  if (state === 'sent') return <Text style={[type.small, s.line]} accessibilityLiveRegion="polite">Teşekkürler, bildiriminiz ulaştı.</Text>;
  if (state === 'closed') {
    return (
      <Pressable onPress={() => setState('open')} style={s.line} accessibilityRole="button">
        <Text style={[type.small, { color: color.accent }]}>Bilgi yanlış mı?</Text>
      </Pressable>
    );
  }
  return (
    <View style={s.line}>
      <Card style={state === 'sending' && { opacity: 0.5 }}>
        {REASONS.map(([reason, label], i) => (
          <View key={reason}>
            {i > 0 && <Divider />}
            <Pressable disabled={state === 'sending'} onPress={() => send(reason)} style={s.reason} accessibilityRole="button">
              <Text style={type.body}>{label}</Text>
            </Pressable>
          </View>
        ))}
      </Card>
      {state === 'error' && <Text style={[type.small, { marginTop: space.sm, color: color.warn }]}>Şu an gönderilemedi. Birazdan tekrar deneyin.</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  line: { marginTop: space.lg, minHeight: 32, justifyContent: 'center' },
  reason: { paddingHorizontal: 20, paddingVertical: 14, minHeight: 48, justifyContent: 'center' },
});
