import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '../../components/Icon.tsx';
import { Card, Divider, PageHeader, Section, Toggle } from '../../components/ui.tsx';
import { DIET_LABEL, SENSITIVITY_LABEL, type Diet, type Sensitivity } from '../../lib/profile.ts';
import { useProfile } from '../../lib/storage.ts';
import { color, space, type } from '../../lib/theme.ts';

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export default function ProfileScreen() {
  const [profile, setProfile] = useProfile();
  const sens = Object.keys(SENSITIVITY_LABEL) as Sensitivity[];
  const diets = Object.keys(DIET_LABEL) as Diet[];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.paper }} contentContainerStyle={{ paddingBottom: space.xxxl }}>
      <PageHeader eyebrow="Kişisel ayarlar" title="Profil" />
      <View style={{ paddingHorizontal: space.xl }}>
        <Text style={type.body}>
          Seçimleriniz yalnızca bu cihazda saklanır. Uygun olmayan bir ürün okuttuğunuzda ürün sayfasında belirtilir.
        </Text>

        <Section title="Beslenme">
          <Card>
            {diets.map((d, i) => (
              <View key={d}>
                {i > 0 && <Divider />}
                <Toggle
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
                  label={SENSITIVITY_LABEL[k]}
                  on={profile.sensitivities.includes(k)}
                  onPress={() => setProfile({ ...profile, sensitivities: toggle(profile.sensitivities, k) })}
                />
              </View>
            ))}
          </Card>
        </Section>

        <Section title="Hakkında">
          <Card>
            <Pressable onPress={() => router.push('/method')} style={{ flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md }}>
              <Icon name="info" size={20} />
              <Text style={[type.bodyStrong, { flex: 1 }]}>Puan nasıl hesaplanır?</Text>
              <Icon name="chevron" size={18} color={color.muted} />
            </Pressable>
          </Card>
          <Text style={[type.small, { marginTop: space.md }]}>
            Etiket tıbbi tavsiye vermez. Alerji ve hastalıklarda ürün etiketini ve hekiminizin önerilerini esas alın.
          </Text>
        </Section>
      </View>
    </ScrollView>
  );
}
