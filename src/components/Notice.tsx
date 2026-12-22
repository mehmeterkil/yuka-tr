import { space, type, color } from '../lib/theme.ts';
import { Text } from './Text.tsx';
import { Card } from './ui.tsx';

/** Dikkat çeken kısa mesaj kutusu. */
export function Notice({ text }: { text: string }) {
  return (
    <Card style={{ padding: space.lg, marginTop: space.lg, backgroundColor: color.warnSoft, borderColor: 'transparent' }}>
      <Text style={[type.body, { color: color.warn }]} accessibilityLiveRegion="polite">{text}</Text>
    </Card>
  );
}
