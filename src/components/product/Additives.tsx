import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Additive } from '../../lib/additives.ts';
import type { ScoreResult } from '../../lib/score.ts';
import { color, font, space, type } from '../../lib/theme.ts';
import { Text } from '../Text.tsx';
import { Card, Divider, Section } from '../ui.tsx';
import { row } from './styles.ts';

const LEVEL = [
  { text: 'Endişe yok', tone: color.excellent },
  { text: 'Düşük', tone: color.good },
  { text: 'Orta', tone: color.fair },
  { text: 'Yüksek', tone: color.poor },
] as const;
const NOT_ASSESSED = { text: 'Bilgi yok', tone: color.muted };

export function Additives({ score, preliminary }: { score: ScoreResult; preliminary?: boolean }) {
  const list = score.additiveList;
  return (
    <Section title="Katkı maddeleri" aside={list.length ? `${list.length} adet` : undefined}>
      {list.length ? (
        <Card>
          {list.map((a, i) => (
            <View key={a.code}>
              {i > 0 && <Divider />}
              <AdditiveRow additive={a} />
            </View>
          ))}
        </Card>
      ) : (
        <Card style={{ padding: space.lg }}>
          <Text style={type.body}>
            {score.additives === null
              ? 'İçindekiler listesi kayıtlı olmadığı için bilinmiyor.'
              : preliminary ? 'Okunan listede katkı maddesi görülmedi.' : 'Katkı maddesi bulunmuyor.'}
          </Text>
        </Card>
      )}
    </Section>
  );
}

function AdditiveRow({ additive: { code, name, level, note, source } }: { additive: Additive }) {
  const [open, setOpen] = useState(false);
  const { text, tone } = level === null ? NOT_ASSESSED : LEVEL[level];
  return (
    <Pressable
      onPress={() => setOpen((o) => !o)}
      accessibilityRole="button"
      accessibilityLabel={`${code} ${name}, ${text}`}
      accessibilityHint="Açıklamayı göster"
      accessibilityState={{ expanded: open }}
    >
      <View style={row.row}>
        <Text style={s.code}>{code}</Text>
        <Text style={[type.body, { flex: 1, color: color.ink }]} numberOfLines={open ? undefined : 1}>{name}</Text>
        <View style={[row.dot, { backgroundColor: tone }]} />
        <Text style={[row.level, { color: tone }]}>{text}</Text>
      </View>
      {open && (
        <View style={s.note}>
          <Text style={type.body}>{note}</Text>
          {level !== null && <Text style={[type.small, { marginTop: space.xs }]}>Kaynak: {source}</Text>}
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  code: { fontFamily: font.heavy, fontSize: 14, color: color.muted, width: 52 },
  note: { paddingRight: 20, paddingBottom: space.lg, paddingLeft: 20 + 52 + 16 },
});
