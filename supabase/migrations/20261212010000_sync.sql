-- Ürün aktarımını tamamen Supabase içinde zamanlar. Gizli anahtar hiçbir yere yazılmaz.
-- Supabase panelinde SQL Editor'a yapıştırıp "Run" ile bir kez çalıştırın
-- (sync-products fonksiyonu yayınlandıktan sonra).

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Aktarımın kaldığı yer.
create table if not exists public.sync_state (
  id int primary key default 1 check (id = 1),
  next_page int not null default 1,
  done_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.sync_state (id) values (1) on conflict do nothing;
alter table public.sync_state enable row level security; -- dışarıdan okunamaz/yazılamaz

-- Zamanlayıcı ile fonksiyon arasındaki jeton: rastgele üretilir, Vault'ta şifreli durur.
select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'sync_token')
where not exists (select 1 from vault.secrets where name = 'sync_token');

create or replace function public.check_sync_token(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'sync_token' and decrypted_secret = t)
$$;
revoke execute on function public.check_sync_token(text) from public, anon, authenticated;
grant execute on function public.check_sync_token(text) to service_role;

-- Aktarım sürerken her dakika bir parça işle.
select cron.unschedule(jobname) from cron.job where jobname in ('urun-aktarimi', 'urun-aktarimi-haftalik');
select cron.schedule('urun-aktarimi', '* * * * *', $$
  select net.http_post(
    url := 'https://gzmtepbtwzyaoyblxfdz.supabase.co/functions/v1/sync-products',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sync-token', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_token')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
  where exists (select 1 from public.sync_state where done_at is null)
$$);

-- Her pazartesi 06:00 (Türkiye) aktarımı baştan başlat.
select cron.schedule('urun-aktarimi-haftalik', '0 3 * * 1', $$
  update public.sync_state set next_page = 1, done_at = null, updated_at = now() where id = 1
$$);
