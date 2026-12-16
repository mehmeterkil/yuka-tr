// @ts-nocheck
// Nevar · submit-product · Supabase panelinde Edge Functions > Deploy a new function > Via Editor içine olduğu gibi yapıştırın.
// Bu dosya supabase/functions/submit-product/index.ts ve _shared kodundan otomatik üretildi; elle düzenlemeyin.
// functions/submit-product/index.ts
import { createClient } from "npm:@supabase/supabase-js@2";
var PHOTOS = ["front", "ingredients", "nutrition"];
var MAX_BYTES = 15e5;
var cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type"
};
var db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false }
});
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const form = await req.formData().catch(() => null);
  if (!form) return json({ error: "form" }, 400);
  const code = String(form.get("code") ?? "");
  const device = String(form.get("device") ?? "");
  if (!/^\d{8,14}$/.test(code)) return json({ error: "code" }, 400);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(device)) return json({ error: "device" }, 400);
  const files = [];
  for (const name of PHOTOS) {
    const f = form.get(name);
    if (!(f instanceof File) || f.size < 5e3) return json({ error: `photo:${name}` }, 400);
    if (f.size > MAX_BYTES) return json({ error: "too-large" }, 413);
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (bytes[0] !== 255 || bytes[1] !== 216) return json({ error: `photo:${name}` }, 400);
    files.push(bytes);
  }
  const { data: product } = await db.from("products").select("code").eq("code", code).maybeSingle();
  if (product) return json({ status: "exists" });
  const { data: prev } = await db.from("product_submissions").select("status, attempts").eq("code", code).maybeSingle();
  if (prev && (prev.status !== "failed" || prev.attempts >= 3)) return json({ status: prev.status });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const { data: limit, error: limitErr } = await db.rpc("submission_limit", { p_device: device, p_ip: ip });
  if (limitErr) return fail("limit", limitErr.message);
  if (limit) return json({ error: "limit", scope: limit }, 429);
  for (let i = 0; i < PHOTOS.length; i++) {
    const { error: error2 } = await db.storage.from("submissions").upload(`${code}/${PHOTOS[i]}.jpg`, files[i], {
      contentType: "image/jpeg",
      upsert: true
    });
    if (error2) return fail("upload", error2.message);
  }
  const { error } = await db.from("product_submissions").upsert({
    code,
    device_id: device,
    ip,
    status: "pending",
    batch_id: null,
    error: null,
    attempts: prev ? prev.attempts + 1 : 0,
    // okunamayan ürün en fazla 3 kez gönderilebilir
    created_at: (/* @__PURE__ */ new Date()).toISOString(),
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (error) return fail("kay\u0131t", error.message);
  return json({ status: "pending" });
});
function fail(step, detail) {
  console.error(`${step}: ${detail}`);
  return json({ error: step }, 500);
}
function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}
