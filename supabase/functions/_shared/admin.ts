// Sunucu anahtarıyla veritabanı erişimi (yalnızca Edge Function içinde çalışır).
// Anahtarı Supabase fonksiyona kendisi verir; koda ya da uygulamaya hiçbir zaman yazılmaz.
const URL = Deno.env.get('SUPABASE_URL') ?? '';
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

export const adminReady = !!(URL && KEY);

/** PostgREST çağrısı. Başarısız yanıtta hangi adımda takıldığını söyleyen bir hata fırlatır. */
export async function db<T = unknown>(step: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...init,
    signal: AbortSignal.timeout(15000),
    headers: {
      apikey: KEY,
      // Yeni tip anahtarlar (sb_secret_...) JWT değildir; yalnızca apikey başlığında gönderilir.
      ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }),
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`${step}: HTTP ${res.status} ${body.slice(0, 300)}`);
  return (body ? JSON.parse(body) : null) as T;
}

export const rpc = <T>(name: string, args: Record<string, unknown>) =>
  db<T>(name, `rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });

/** Kişisel veri saklamamak için: IP gibi değerler yalnızca geri çevrilemeyen özetiyle tutulur. */
export async function fingerprint(value: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${KEY}:${value}`));
  return [...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
