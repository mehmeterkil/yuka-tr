import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text.tsx';
import { Backdrop, Card, Divider, PageHeader, Section } from '../components/ui.tsx';
import { METHOD_VERSION } from '../lib/score.ts';
import { color, font, space, type } from '../lib/theme.ts';

const PARTS = [
  { pts: 60, title: 'Besin değeri', text: 'Ürünün Nutri-Score sınıfına göre: A 60, B 47, C 33, D 18, E 6 puan. Nutri-Score; enerji, şeker, doymuş yağ ve tuzu, lif, protein, meyve ve sebze oranıyla birlikte değerlendirir. Hazır sınıfı olmayan ürünlerde sınıfı 2023 Nutri-Score eşikleriyle biz hesaplarız.' },
  { pts: 30, title: 'Katkı maddeleri', text: 'Her katkı maddesi, EFSA görüşleri ve IARC sınıflandırmalarına dayanan seviyesine göre puan düşürür: düşük 2, orta 8, yüksek 18 puan. Tablomuzda olmayan katkılar puanı etkilemez ve “Bilgi yok” olarak gösterilir.' },
  { pts: 10, title: 'Organik', text: 'Ürün organik sertifikalıysa 10 puan eklenir.' },
];

const LIMITS = [
  'Nutri-Score D olan ürünler en fazla 49 puan alabilir.',
  'Nutri-Score E olan ürünler en fazla 24 puan alabilir.',
  'Yüksek seviyeli bir katkı maddesi içeren ürünler en fazla 49 puan alabilir.',
  'İçindekiler listesi bilinmeyen ürünler en fazla 74 puan alabilir.',
];

const BANDS = [
  { range: '75–100', label: 'Çok iyi', c: color.excellent },
  { range: '50–74', label: 'İyi', c: color.good },
  { range: '25–49', label: 'Orta', c: color.fair },
  { range: '0–24', label: 'Sınırlı tüket', c: color.poor },
];

export default function MethodScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
    <Backdrop />
    <ScrollView contentContainerStyle={{ paddingBottom: space.xxxl }}>
      <PageHeader close eyebrow={`Yöntem sürüm ${METHOD_VERSION}`} title="Puan nasıl hesaplanır?" />
      <View style={{ paddingHorizontal: space.xl }}>
        <Text style={type.body}>
          Her ürün 100 üzerinden puanlanır. Yöntemimiz açıktır ve burada eksiksiz yayınlanır.
        </Text>
        <Section title="Üç bileşen">
          <Card>
            {PARTS.map((p, i) => (
              <View key={p.title}>
                {i > 0 && <Divider />}
                <View style={s.part}>
                  <Text style={s.pts}>{p.pts}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={type.bodyStrong}>{p.title}</Text>
                    <Text style={[type.body, { marginTop: 2 }]}>{p.text}</Text>
                  </View>
                </View>
              </View>
            ))}
          </Card>
        </Section>
        <Section title="Sınırlar">
          {LIMITS.map((l) => (
            <Text key={l} style={[type.body, { marginBottom: space.sm }]}>— {l}</Text>
          ))}
        </Section>
        <Section title="Puan aralıkları">
          <Card>
            {BANDS.map((b, i) => (
              <View key={b.label}>
                {i > 0 && <Divider />}
                <View style={s.band}>
                  <View style={[s.swatch, { backgroundColor: b.c }]} />
                  <Text style={[type.bodyStrong, { flex: 1 }]}>{b.label}</Text>
                  <Text style={type.small}>{b.range}</Text>
                </View>
              </View>
            ))}
          </Card>
        </Section>
        <Section title="Kaynaklar">
          <Text style={type.body}>
            Ürün bilgileri Open Food Facts topluluk veritabanından (ODbL lisansı) ve kullanıcıların çektiği etiket fotoğraflarından gelir. Fotoğraftan okunan ürünlerde “Ön okuma” yazar; bu bilgiler doğrulanmamıştır. Katkı maddesi değerlendirmeleri EFSA bilimsel görüşleri, IARC monografları ve AB 1333/2008 sayılı Tüzük esas alınarak hazırlanır. Puanlar bilgilendirme amaçlıdır, tıbbi tavsiye değildir.
          </Text>
        </Section>
      </View>
    </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  part: { flexDirection: 'row', gap: space.lg, padding: 20 },
  pts: { fontFamily: font.heavy, fontSize: 28, color: color.accent, width: 44, letterSpacing: -1 },
  band: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 20, paddingVertical: 16 },
  swatch: { width: 14, height: 14, borderRadius: 7 },
});
