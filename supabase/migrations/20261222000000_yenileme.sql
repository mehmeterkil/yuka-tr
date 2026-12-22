-- Yenileme: günlük okuma sınırı, "bilgi yanlış" bildirimi, takılmayan aktarım, hızlı alternatif sorgusu.
-- Supabase panelinde SQL Editor'a yapıştırıp "Run" ile çalıştırın. Yeniden çalıştırmak güvenlidir.
-- 20261212030000_sync_cursor.sql dosyasındaki değişikliği de içerir; onu ayrıca çalıştırmak gerekmez.
-- Kayıtlı ürünler silinmez. Sıra önemli: önce bu dosya, sonra read-label ve sync-products fonksiyonları.

-- 1. Aktarım: kaldığı barkod, hata sayısı ve bir sonraki deneme zamanı -----------------------
alter table public.sync_state add column if not exists cursor text;
alter table public.sync_state add column if not exists failures int not null default 0;
alter table public.sync_state add column if not exists last_error text;
alter table public.sync_state add column if not exists method text; -- ürünlerin puanlandığı yöntem sürümü
alter table public.sync_state add column if not exists next_run_at timestamptz not null default now();
-- Aktarım baştan başlar. Yeni fonksiyon yüklenince yöntem sürümünü görüp bir kez daha baştan alır.
update public.sync_state
  set cursor = null, failures = 0, last_error = null, next_run_at = now(), done_at = null, updated_at = now()
  where id = 1;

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
  where exists (select 1 from public.sync_state where done_at is null and next_run_at <= now())
$$);
select cron.schedule('urun-aktarimi-haftalik', '0 3 * * 1', $$
  update public.sync_state
    set cursor = null, failures = 0, last_error = null, next_run_at = now(), done_at = null, updated_at = now()
    where id = 1
$$);

-- 2. Etiket okuma sınırı ----------------------------------------------------------------------
-- Her okuma ücretlidir; harcamanın üst sınırı burada tutulur.
create table if not exists public.label_usage (
  id bigint generated always as identity primary key,
  device_id text,
  ip_hash text, -- IP'nin kendisi değil, geri çevrilemeyen özeti
  created_at timestamptz not null default now()
);
create index if not exists label_usage_created_idx on public.label_usage (created_at);
alter table public.label_usage enable row level security; -- dışarıdan okunamaz/yazılamaz

-- Sınır aşılmadıysa hakkı düşer ve null döner; aşıldıysa hangi sınır olduğunu döner.
create or replace function public.take_label_quota(p_device text, p_ip text, p_max_device int, p_max_ip int, p_max_total int)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  day_ago constant timestamptz := now() - interval '1 day';
begin
  perform pg_advisory_xact_lock(hashtext('label_usage')); -- aynı anda gelen istekler sınırı aşamasın
  delete from public.label_usage where created_at < day_ago;
  if (select count(*) from public.label_usage) >= p_max_total then return 'total'; end if;
  if p_device is not null and (select count(*) from public.label_usage where device_id = p_device) >= p_max_device then return 'device'; end if;
  if p_ip is not null and (select count(*) from public.label_usage where ip_hash = p_ip) >= p_max_ip then return 'ip'; end if;
  insert into public.label_usage (device_id, ip_hash) values (p_device, p_ip);
  return null;
end
$$;
revoke execute on function public.take_label_quota(text, text, int, int, int) from public, anon, authenticated;
grant execute on function public.take_label_quota(text, text, int, int, int) to service_role;

-- 3. "Bilgi yanlış" bildirimi -----------------------------------------------------------------
create table if not exists public.product_reports (
  id bigint generated always as identity primary key,
  code text not null,
  reason text not null check (reason in ('nutrition', 'ingredients', 'identity')),
  device_id text not null,
  created_at timestamptz not null default now(),
  unique (code, reason, device_id) -- aynı kişi aynı şeyi bir kez bildirir
);
create index if not exists product_reports_device_idx on public.product_reports (device_id, created_at);
alter table public.product_reports enable row level security;

-- Uygulama tabloya doğrudan yazamaz, yalnızca bu fonksiyonu çağırabilir.
create or replace function public.report_product(p_code text, p_reason text, p_device text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_code !~ '^\d{8,14}$' or p_device !~ '^[A-Za-z0-9-]{8,64}$' then return false; end if;
  if (select count(*) from public.product_reports where device_id = p_device and created_at > now() - interval '1 day') >= 30
    or (select count(*) from public.product_reports where created_at > now() - interval '1 day') >= 5000
  then return false; end if;
  insert into public.product_reports (code, reason, device_id) values (p_code, p_reason, p_device) on conflict do nothing;
  return true;
end
$$;
revoke execute on function public.report_product(text, text, text) from public;
grant execute on function public.report_product(text, text, text) to anon, authenticated;

-- En çok bildirilen ürünler (yalnızca panelden görünür): select * from product_report_summary;
create or replace view public.product_report_summary with (security_invoker = true) as
  select r.code, p.name, p.source, r.reason, count(*) as reports, max(r.created_at) as last_report
  from public.product_reports r left join public.products p using (code)
  group by r.code, p.name, p.source, r.reason
  order by reports desc;
revoke all on public.product_report_summary from anon, authenticated;

-- 4. Alternatif sorgusu -----------------------------------------------------------------------
-- Kategori dizinini kullanır (önceki hali her sorguda tüm tabloyu tarıyordu).
-- Puanı bilinmeyen üründe yalnızca "İyi" ve üstü önerilir; önceden E sınıfı ürün bile çıkabiliyordu.
create or replace function public.alternatives_for(p_code text, p_limit int default 30)
returns setof jsonb
language sql stable set search_path = '' as $$
  with cur as (
    select code, categories, score, band from public.products where code = p_code
  ),
  spec as (
    select c.cat, c.ord from cur, unnest(cur.categories) with ordinality as c(cat, ord) order by c.ord desc limit 3
  ),
  cand as (
    select p.code, max(s.ord) as best_ord
    from spec s
    join public.products p on p.categories @> array[s.cat]
    cross join cur
    where p.code <> cur.code
      and p.score >= coalesce(cur.score + 10, 50)
      and public.band_rank(p.band) > public.band_rank(cur.band)
    group by p.code
  )
  select p.data
  from cand join public.products p using (code)
  order by cand.best_ord desc, (p.countries @> array['en:turkey']) desc, p.score desc
  limit least(greatest(p_limit, 1), 50)
$$;
grant execute on function public.alternatives_for(text, int) to anon, authenticated;
