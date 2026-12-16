// Bulunamayan ürünün fotoğraflarını kabul eder (Supabase Edge Function, Deno).
// İstek:  POST multipart/form-data
//           code         barkod (8-14 hane)
//           device       uygulamanın ürettiği rastgele cihaz kimliği (günlük sınır için)
//           front, ingredients, nutrition   JPEG fotoğraflar (cihazda küçültülmüş)
// Yanıt:  { status: 'pending' | 'queued' | 'done' | 'exists' }
//         429 { error: 'limit' } günlük sınır aşıldıysa
// Fotoğraflar gizli "submissions" kovasına konur; okuma process-submissions'ta toplu yapılır.
// Bu fonksiyon yapay zekâ çağırmaz, ücret doğurmaz.
//
// Yayınlama: supabase functions deploy submit-product --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';

const PHOTOS = ['front', 'ingredients', 'nutrition'] as const;
const MAX_BYTES = 1_500_000;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
};

const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const form = await req.formData().catch(() => null);
  if (!form) return json({ error: 'form' }, 400);
  const code = String(form.get('code') ?? '');
  const device = String(form.get('device') ?? '');
  if (!/^\d{8,14}$/.test(code)) return json({ error: 'code' }, 400);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(device)) return json({ error: 'device' }, 400);

  const files: Uint8Array[] = [];
  for (const name of PHOTOS) {
    const f = form.get(name);
    if (!(f instanceof File) || f.size < 5_000) return json({ error: `photo:${name}` }, 400);
    if (f.size > MAX_BYTES) return json({ error: 'too-large' }, 413);
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return json({ error: `photo:${name}` }, 400); // JPEG değil
    files.push(bytes);
  }

  // Ürün zaten varsa ya da daha önce gönderildiyse yeniden okunmaz (ücret bir kez).
  const { data: product } = await db.from('products').select('code').eq('code', code).maybeSingle();
  if (product) return json({ status: 'exists' });
  const { data: prev } = await db.from('product_submissions').select('status, attempts').eq('code', code).maybeSingle();
  if (prev && (prev.status !== 'failed' || prev.attempts >= 3)) return json({ status: prev.status });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;
  const { data: limit, error: limitErr } = await db.rpc('submission_limit', { p_device: device, p_ip: ip });
  if (limitErr) return fail('limit', limitErr.message);
  if (limit) return json({ error: 'limit', scope: limit }, 429);

  for (let i = 0; i < PHOTOS.length; i++) {
    const { error } = await db.storage.from('submissions').upload(`${code}/${PHOTOS[i]}.jpg`, files[i], {
      contentType: 'image/jpeg',
      upsert: true,
    });
    if (error) return fail('upload', error.message);
  }

  const { error } = await db.from('product_submissions').upsert({
    code,
    device_id: device,
    ip,
    status: 'pending',
    batch_id: null,
    error: null,
    attempts: prev ? prev.attempts + 1 : 0, // okunamayan ürün en fazla 3 kez gönderilebilir
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
  if (error) return fail('kayıt', error.message);
  return json({ status: 'pending' });
});

function fail(step: string, detail: string) {
  console.error(`${step}: ${detail}`);
  return json({ error: step }, 500);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}
