import { color, space, type } from '../lib/theme.ts';
import { Text } from './Text.tsx';
import { Card } from './ui.tsx';

/** Dikkat çeken kısa mesaj kutusu. */
export function Notice({ title, text }: { title?: string; text: string }) {
  return (
    <Card style={{ padding: space.lg, marginTop: space.lg, backgroundColor: color.warnSoft, borderColor: 'transparent' }}>
      {title && <Text style={[type.bodyStrong, { color: color.warn, marginBottom: 2 }]}>{title}</Text>}
      <Text style={[type.body, { color: color.warn }]} accessibilityLiveRegion="polite">{text}</Text>
    </Card>
  );
}

/** Etiketten okunan her sonucun üstünde durur: doğrulanmış ürünle karışmasın. */
export const PreliminaryNotice = () => (
  <Notice title="Ön okuma, doğrulanmadı" text="Bilgileri etiketin fotoğrafından yapay zekâ okudu, yanlış olabilir. Paketteki yazıyı esas alın." />
);
