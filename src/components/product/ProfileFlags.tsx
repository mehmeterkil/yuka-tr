import { View } from 'react-native';
import type { Flag, FlagLevel } from '../../lib/profile.ts';
import { color, type } from '../../lib/theme.ts';
import { Text } from '../Text.tsx';
import { Card, Divider, IconTile, Section } from '../ui.tsx';
import { row } from './styles.ts';

const TONE: Record<FlagLevel, string> = { contains: color.poor, unknown: color.warn, mayContain: color.fair, notice: color.warn };

/** Kullanıcının alerji ve beslenme tercihlerine göre uyarılar. */
export function ProfileFlags({ flags, preliminary }: { flags: Flag[]; preliminary?: boolean }) {
  if (!flags.length) return null;
  return (
    <Section title="Profilinize göre" aside={preliminary ? 'Ön okuma' : undefined}>
      <Card>
        {flags.map((f, i) => (
          <View key={f.title}>
            {i > 0 && <Divider />}
            <View style={row.row} accessible>
              <IconTile name={f.level === 'notice' ? 'drop' : 'alert'} tone={TONE[f.level]} />
              <View style={{ flex: 1 }}>
                <Text style={type.bodyStrong}>{f.title}</Text>
                <Text style={[type.small, { marginTop: 2 }]}>{f.detail}</Text>
              </View>
            </View>
          </View>
        ))}
      </Card>
    </Section>
  );
}
