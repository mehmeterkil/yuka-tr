import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { IconName } from '../../components/Icon.tsx';
import { Icon } from '../../components/Icon.tsx';
import { Text } from '../../components/Text.tsx';
import { Backdrop, Card, Divider, PageHeader, Press, Section, tick, Toggle } from '../../components/ui.tsx';
import { DIET_LABEL, SENSITIVITY_LABEL, type Diet, type Sensitivity } from '../../lib/profile.ts';
import { useProfile } from '../../lib/profileStore.ts';
import { setTextStep, TEXT_STEPS, useTextStep } from '../../lib/textScale.ts';
import { color, font, radius, space, TAB_SPACE, type } from '../../lib/theme.ts';

const DIET_ICON: Record<Diet, [IconName, string]> = {
  vegan: ['leaf', '#7FD49A'],
  vegetarian: ['sprout', '#A9CF5C'],
  halal: ['shield', '#9DB4F5'],
  diabetes: ['drop', '#F2B65C'],
  lowSalt: ['salt', '#B9C2CC'],
};

const SENS_ICON: Record<Sensitivity, [IconName, string]> = {
  gluten: ['wheat', '#EBB574'],
  milk: ['milk', '#86BCF0'],
  eggs: ['egg', '#F2D27A'],
  peanuts: ['nut', '#DDAA78'],
  nuts: ['nut', '#C99A6E'],
  soybeans: ['seed', '#A9CF5C'],
  sesame: ['seed', '#E8C890'],
  fish: ['fish', '#7FC4E0'],
  crustaceans: ['fish', '#F29A7E'],
};

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export default function ProfileScreen() {
  const { profile, setProfile } = useProfile();
  const sens = Object.keys(SENSITIVITY_LABEL) as Sensitivity[];
  const diets = Object.keys(DIET_LABEL) as Diet[];
  const active = profile.diets.length + profile.sensitivities.length;

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ paddingBottom: TAB_SPACE + space.lg }}>
        <PageHeader title="Profil" />
        <View style={{ paddingHorizontal: space.xl }}>
          <View style={s.hero}>
            <View style={s.heroCount}><Text style={s.heroNumber}>{active}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={type.bodyStrong}>{active ? 'tercih aktif' : 'Henüz tercih yok'}</Text>
              <Text style={[type.small, { color: 'rgba(255,255,255,0.7)', marginTop: 2 }]}>
                {active ? 'Uygun olmayan ürünlerde uyarırız' : 'Aşağıdan seçin, ürünlerde uyaralım'}
              </Text>
            </View>
          </View>

          <Section title="Görünüm">
            <TextSizeCard />
          </Section>

          <Section title="Beslenme">
            <Card>
              {diets.map((d, i) => (
                <View key={d}>
                  {i > 0 && <Divider />}
                  <Toggle
                    icon={DIET_ICON[d][0]}
                    tone={DIET_ICON[d][1]}
                    label={DIET_LABEL[d].title}
                    hint={DIET_LABEL[d].hint}
                    on={profile.diets.includes(d)}
                    onPress={() => setProfile({ ...profile, diets: toggle(profile.diets, d) })}
                  />
                </View>
              ))}
            </Card>
          </Section>

          <Section title="Alerji ve intoleranslar">
            <Card>
              {sens.map((k, i) => (
                <View key={k}>
                  {i > 0 && <Divider />}
                  <Toggle
                    icon={SENS_ICON[k][0]}
                    tone={SENS_ICON[k][1]}
                    label={SENSITIVITY_LABEL[k]}
                    on={profile.sensitivities.includes(k)}
                    onPress={() => setProfile({ ...profile, sensitivities: toggle(profile.sensitivities, k) })}
                  />
                </View>
              ))}
            </Card>
          </Section>

          <Section title="Hakkında">
            <Press onPress={() => router.push('/method')} style={[s.link]} accessibilityRole="button">
              <Icon name="info" size={22} color={color.accent} strokeWidth={1.9} />
              <Text style={[type.bodyStrong, { flex: 1 }]}>Puan nasıl hesaplanır?</Text>
              <Icon name="chevron" size={18} color={color.muted} />
            </Press>
            <Text style={[type.small, { marginTop: space.md, paddingHorizontal: 4 }]}>
              Seçimleriniz yalnızca bu cihazda saklanır. Nevar tıbbi tavsiye vermez; alerji ve hastalıklarda ürün etiketini ve hekiminizin önerilerini esas alın.
            </Text>
          </Section>
        </View>
      </ScrollView>
    </View>
  );
}

/** Dört kademeli yazı boyutu seçici. */
function TextSizeCard() {
  const step = useTextStep();
  const last = TEXT_STEPS.length - 1;
  const set = (n: number) => { if (n >= 0 && n <= last && n !== step) { tick(); setTextStep(n); } };
  const pct = (step / last) * 100;
  return (
    <Card style={{ padding: 20 }}>
      <View style={s.sizeHead}>
        <Text style={type.bodyStrong}>Yazı boyutu</Text>
        <Text style={type.small}>{TEXT_STEPS[step].label}</Text>
      </View>
      <View
        style={s.sizeRow}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Yazı boyutu"
        accessibilityValue={{ text: TEXT_STEPS[step].label }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => set(step + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      >
        <Pressable onPress={() => set(step - 1)} hitSlop={10} style={s.sizeBtn}><Text style={s.aSmall}>A</Text></Pressable>
        <View style={s.track}>
          <View style={s.rail} />
          <View style={[s.fill, { width: `${pct}%` }]} />
          {TEXT_STEPS.map((_, i) => (
            <Pressable key={i} onPress={() => set(i)} hitSlop={12} style={[s.stop, { left: `${(i / last) * 100}%` }]}>
              <View style={[s.stopDot, i <= step && { backgroundColor: color.accent }]} />
            </Pressable>
          ))}
          <View pointerEvents="none" style={[s.thumb, { left: `${pct}%` }]} />
        </View>
        <Pressable onPress={() => set(step + 1)} hitSlop={10} style={s.sizeBtn}><Text style={s.aBig}>A</Text></Pressable>
      </View>
      <Text style={[type.small, { marginTop: 16 }]}>Telefonun yazı boyutu ayarı da otomatik uygulanır.</Text>
    </Card>
  );
}

const s = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: radius.lg, backgroundColor: '#285140', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  heroCount: { width: 48, height: 48, borderRadius: 16, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  heroNumber: { fontFamily: font.heavy, fontSize: 20, color: color.onAccent },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: 20, backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.line },
  sizeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  sizeBtn: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  aSmall: { fontFamily: font.bold, fontSize: 14, color: color.muted },
  aBig: { fontFamily: font.heavy, fontSize: 24, color: color.ink },
  track: { flex: 1, height: 44, justifyContent: 'center', marginHorizontal: 10 },
  rail: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)' },
  fill: { position: 'absolute', left: 0, height: 6, borderRadius: 3, backgroundColor: color.accent },
  stop: { position: 'absolute', width: 28, height: 44, marginLeft: -14, alignItems: 'center', justifyContent: 'center' },
  stopDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)' },
  thumb: { position: 'absolute', width: 28, height: 28, marginLeft: -14, borderRadius: 14, backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
});
