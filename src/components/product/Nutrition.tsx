import { View } from 'react-native';
import { formatNumber, LABELS, levelOf, nutrient, type Level, type NutrientKey } from '../../lib/nutrients.ts';
import { isDrink, type Product } from '../../lib/product.ts';
import { color, type } from '../../lib/theme.ts';
import { Text } from '../Text.tsx';
import { Card, Divider, Section } from '../ui.tsx';
import { row } from './styles.ts';

const LEVEL: Record<Level, { text: string; tone: string }> = {
  low: { text: 'Az', tone: color.excellent },
  medium: { text: 'Orta', tone: color.fair },
  high: { text: 'Yüksek', tone: color.poor },
};

export function Nutrition({ product }: { product: Product }) {
  const kcal = nutrient(product, 'energy-kcal_100g');
  const keys = (Object.keys(LABELS) as NutrientKey[]).filter((k) => nutrient(product, k) !== null);
  if (!keys.length && kcal === null) return null;
  return (
    <Section title="Besin değerleri" aside={isDrink(product) ? '100 ml için' : '100 g için'}>
      <Card>
        {kcal !== null && (
          <View style={row.row}>
            <Text style={[type.body, { flex: 1 }]}>Enerji</Text>
            <Text style={row.figure}>{Math.round(kcal)}<Text style={row.unit}> kcal</Text></Text>
          </View>
        )}
        {keys.map((k, i) => {
          const { text, tone } = LEVEL[levelOf(product, k)!];
          return (
            <View key={k}>
              {(i > 0 || kcal !== null) && <Divider />}
              <View style={row.row}>
                <View style={[row.dot, { backgroundColor: tone }]} />
                <Text style={[type.body, { flex: 1 }]}>{LABELS[k]}</Text>
                <Text style={[row.level, { color: tone }]}>{text}</Text>
                <Text style={[row.figure, { minWidth: 64 }]}>{formatNumber(nutrient(product, k)!)}<Text style={row.unit}> g</Text></Text>
              </View>
            </View>
          );
        })}
      </Card>
    </Section>
  );
}
