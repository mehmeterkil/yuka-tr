// Etiket fotoğrafından ürün bilgisi okur (Supabase Edge Function, Deno).
// İstek:  POST { image: <base64 JPEG>, barcode?: string }
// Yanıt:  { product: <Open Food Facts biçiminde ürün> }
// Barkod verilmişse ürün, sonraki kullanıcılar için veritabanına kaydedilir (source = 'label').
//
// Gerekli sır: ANTHROPIC_API_KEY  (supabase secrets set ANTHROPIC_API_KEY=...)
// Yayınlama: supabase functions deploy read-label --no-verify-jwt
// (uygulamanın publishable anahtarı JWT olmadığı için JWT doğrulaması kapalı)
import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { nutriScoreGrade } from '../_shared/nutriscore.ts';

const ALLERGENS = ['gluten', 'milk', 'eggs', 'peanuts', 'nuts', 'soybeans', 'sesame', 'fish', 'crustaceans'];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['readable', 'product_name', 'brand', 'quantity', 'ingredients_text', 'allergens', 'traces', 'additives', 'is_organic', 'per_100g'],
  properties: {
    readable: { type: 'boolean', description: 'Etiket okunabiliyor ve bir gıda ürününe ait mi' },
    product_name: { type: ['string', 'null'] },
    brand: { type: ['string', 'null'] },
    quantity: { type: ['string', 'null'], description: 'Ör. "500 g", "1 L"' },
    ingredients_text: { type: ['string', 'null'], description: 'İçindekiler listesi, etikette yazdığı gibi' },
    allergens: { type: 'array', items: { type: 'string', enum: ALLERGENS } },
    traces: { type: 'array', items: { type: 'string', enum: ALLERGENS }, description: '"Eser miktarda içerebilir" ile belirtilenler' },
    additives: { type: 'array', items: { type: 'string' }, description: 'E kodları, ör. "E330". Adıyla yazılmışsa karşılık gelen E kodu.' },
    is_organic: { type: 'boolean' },
    per_100g: {
      type: 'object',
      additionalProperties: false,
      required: ['energy_kcal', 'fat', 'saturated_fat', 'carbohydrates', 'sugars', 'fiber', 'proteins', 'salt'],
      properties: Object.fromEntries(
        ['energy_kcal', 'fat', 'saturated_fat', 'carbohydrates', 'sugars', 'fiber', 'proteins', 'salt'].map((k) => [k, { type: ['number', 'null'] }]),
      ),
    },
  },
} as const;

const PROMPT = `Bu, Türkiye'de satılan bir gıda ürününün etiket fotoğrafı. Etikette yazanları çıkar.
- Yalnızca etikette açıkça görünen bilgileri yaz; görünmeyen alan için null ya da boş liste ver, tahmin etme.
- Besin değerleri 100 g (veya 100 ml) içindir. Porsiyon başına verilmişse ve porsiyon gramajı yazıyorsa 100 g'a çevir; çeviremiyorsan null bırak.
- Tuz yerine sodyum yazıyorsa tuz = sodyum × 2,5.
- Katkı maddelerini E kodu olarak yaz.
- Fotoğraf bir gıda etiketi değilse ya da okunamıyorsa readable = false.`;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const { image, barcode } = await req.json().catch(() => ({}));
  if (typeof image !== 'string' || image.length < 1000) return json({ error: 'image' }, 400);
  if (image.length > 8_000_000) return json({ error: 'image-too-large' }, 413);

  const client = new Anthropic(); // ANTHROPIC_API_KEY ortam değişkeninden
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
        { type: 'text', text: PROMPT },
      ],
    }],
  });

  if (response.stop_reason === 'refusal') return json({ error: 'refused' }, 422);
  const text = response.content.find((b) => b.type === 'text');
  if (!text || text.type !== 'text') return json({ error: 'empty' }, 502);
  const r = JSON.parse(text.text);
  if (!r.readable) return json({ error: 'unreadable' }, 422);

  const n = r.per_100g;
  const nutriments = Object.fromEntries(
    Object.entries({
      'energy-kcal_100g': n.energy_kcal,
      fat_100g: n.fat,
      'saturated-fat_100g': n.saturated_fat,
      carbohydrates_100g: n.carbohydrates,
      sugars_100g: n.sugars,
      fiber_100g: n.fiber,
      proteins_100g: n.proteins,
      salt_100g: n.salt,
    }).filter(([, v]) => typeof v === 'number'),
  );
  const grade = nutriScoreGrade({
    energyKcal: n.energy_kcal ?? undefined,
    sugars: n.sugars ?? undefined,
    saturatedFat: n.saturated_fat ?? undefined,
    salt: n.salt ?? undefined,
    fiber: n.fiber ?? undefined,
    proteins: n.proteins ?? undefined,
  });

  const product = {
    code: typeof barcode === 'string' && /^\d{8,14}$/.test(barcode) ? barcode : '',
    product_name_tr: r.product_name ?? undefined,
    brands: r.brand ?? undefined,
    quantity: r.quantity ?? undefined,
    ingredients_text_tr: r.ingredients_text ?? undefined,
    allergens_tags: r.allergens.map((a: string) => `en:${a}`),
    traces_tags: r.traces.map((a: string) => `en:${a}`),
    additives_tags: r.additives
      .map((e: string) => e.toLowerCase().replace(/\s/g, ''))
      .filter((e: string) => /^e\d+[a-z]?$/.test(e))
      .map((e: string) => `en:${e}`),
    labels_tags: r.is_organic ? ['en:organic'] : [],
    nutriscore_grade: grade ?? undefined,
    nutriments,
  };

  if (product.code) await save(product).catch((e) => console.error('kayıt', e));
  return json({ product });
});

// Puan uygulamada hesaplanır; burada yalnızca ürün saklanır.
async function save(product: Record<string, unknown> & { code: string }) {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return;
  const res = await fetch(`${url}/rest/v1/products?on_conflict=code`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=minimal', // OFF verisinin üzerine yazmaz
    },
    body: JSON.stringify({
      code: product.code,
      name: product.product_name_tr ?? null,
      brand: product.brands ?? null,
      data: product,
      source: 'label',
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}
