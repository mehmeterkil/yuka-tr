-- Eksik ürün ekleme: kullanıcı, bulunamayan ürünün 3 fotoğrafını (ön yüz, içindekiler,
-- besin tablosu) gönderir. Fotoğraflar arka planda yapay zekâyla toplu (yarı fiyat) okunur,
-- ürün herkes için eklenir. Her barkod bir kez okunur.
-- Supabase panelinde SQL Editor'a yapıştırıp "Run" ile bir kez çalıştırın
-- (submit-product ve process-submissions fonksiyonları yayınlandıktan sonra).

create table if not exists public.product_submissions (
  code text primary key,           -- barkod; aynı ürün ikinci kez kabul edilmez
  status text not null default 'pending' check (status in ('pending', 'queued', 'done', 'failed')),
  device_id text not null,         -- günlük sınır için (uygulamanın ürettiği rastgele kimlik)
  ip text,
  batch_id text,                   -- Anthropic toplu iş kimliği
  attempts int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists product_submissions_status_idx on public.product_submissions (status);
create index if not exists product_submissions_created_idx on public.product_submissions (created_at);
alter table public.product_submissions enable row level security; -- dışarıdan doğrudan okunamaz/yazılamaz
grant select, insert, update, delete on public.product_submissions to service_role;
grant insert, update on public.products to service_role;

-- Uygulama yalnızca bir barkodun durumunu öğrenebilir (cihaz kimliği gibi alanlar görünmez).
create or replace function public.submission_status(p_code text) returns text
language sql stable security definer set search_path = '' as $$
  select status from public.product_submissions where code = p_code
$$;
revoke execute on function public.submission_status(text) from public;
grant execute on function public.submission_status(text) to anon, authenticated, service_role;

-- Kötüye kullanım sınırları (son 24 saat): cihaz başı 10, IP başı 20, toplam 300 gönderim.
-- Değiştirmek için sayıları düzenleyip bu fonksiyonu yeniden çalıştırın.
create or replace function public.submission_limit(p_device text, p_ip text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when (select count(*) from public.product_submissions where device_id = p_device and created_at > now() - interval '1 day') >= 10 then 'device'
    when p_ip is not null and (select count(*) from public.product_submissions where ip = p_ip and created_at > now() - interval '1 day') >= 20 then 'ip'
    when (select count(*) from public.product_submissions where created_at > now() - interval '1 day') >= 300 then 'global'
  end
$$;
revoke execute on function public.submission_limit(text, text) from public, anon, authenticated;
grant execute on function public.submission_limit(text, text) to service_role;

-- Fotoğraflar: gönderilenler gizli kovada, onaylanan ön yüz fotoğrafı herkese açık kovada.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('submissions', 'submissions', false, 2097152, array['image/jpeg']),
  ('product-photos', 'product-photos', true, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

-- Bekleyen gönderim varsa 10 dakikada bir işle (aktarımdaki jeton yeniden kullanılır).
select cron.unschedule(jobname) from cron.job where jobname = 'urun-ekleme';
select cron.schedule('urun-ekleme', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://gzmtepbtwzyaoyblxfdz.supabase.co/functions/v1/process-submissions',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sync-token', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_token')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
  where exists (select 1 from public.product_submissions where status in ('pending', 'queued'))
$$);
