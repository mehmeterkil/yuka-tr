// Etiket fotoğrafından ürün bilgisi okur (Supabase Edge Function, Deno).
// İstek:  POST { image: <base64 JPEG>, barcode?: string }
// Yanıt:  { product: <Open Food Facts biçiminde ürün> }
// Barkod verilmişse ürün, sonraki kullanıcılar için veritabanına kaydedilir (source = 'label').
//
// Gerekli sır: ANTHROPIC_API_KEY  (supabase secrets set ANTHROPIC_API_KEY=...)
// Yayınlama: supabase functions deploy read-label --no-verify-jwt
// (uygulamanın publishable anahtarı JWT olmadığı için JWT doğrulaması kapalı)
import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { LABEL_MODEL, LABEL_PROMPT, LABEL_SCHEMA, readingToProduct } from '../_shared/label-ai.ts';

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
    model: LABEL_MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: LABEL_SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
        { type: 'text', text: LABEL_PROMPT },
      ],
    }],
  });

  if (response.stop_reason === 'refusal') return json({ error: 'refused' }, 422);
  const text = response.content.find((b) => b.type === 'text');
  if (!text || text.type !== 'text') return json({ error: 'empty' }, 502);
  const code = typeof barcode === 'string' && /^\d{8,14}$/.test(barcode) ? barcode : '';
  const product = readingToProduct(text.text, code);
  if (!product) return json({ error: 'unreadable' }, 422);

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
