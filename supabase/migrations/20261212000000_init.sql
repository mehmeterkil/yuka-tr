-- Etiket: ürün veritabanı ve alternatif önerisi.
-- Supabase panelinde SQL Editor'a yapıştırıp "Run" ile çalıştırılabilir.

create table if not exists public.products (
  code text primary key,
  name text,
  brand text,
  categories text[] not null default '{}',
  countries text[] not null default '{}',
  score int,            -- uygulamanın puanı (0-100), besin verisi yoksa null
  band text,            -- excellent | good | fair | poor
  data jsonb not null,  -- uygulamanın kullandığı Open Food Facts biçimindeki ürün
  source text not null default 'off', -- off | label (etiketten yapay zekâ ile okundu)
  updated_at timestamptz not null default now()
);

create index if not exists products_categories_idx on public.products using gin (categories);
create index if not exists products_score_idx on public.products (score desc);

alter table public.products enable row level security;
drop policy if exists "Ürünler herkese açık" on public.products;
create policy "Ürünler herkese açık" on public.products for select using (true);
-- Yazma yalnızca sunucu anahtarıyla (içe aktarma betiği ve etiket fonksiyonu).

create or replace function public.band_rank(b text) returns int
language sql immutable as $$
  select case b when 'poor' then 0 when 'fair' then 1 when 'good' then 2 when 'excellent' then 3 else -1 end
$$;

-- Ürünün en özel 3 kategorisinde, en az 10 puan ve bir bant daha iyi ürünler.
-- Önce en özel kategoride eşleşenler, sonra Türkiye'de satılanlar, sonra puan.
-- Aynı ürünün farklı barkodlarını ve marka sınırını uygulama ayıklar; bu yüzden fazlası döner.
create or replace function public.alternatives_for(p_code text, p_limit int default 30)
returns setof jsonb
language sql stable as $$
  with cur as (
    select * from public.products where code = p_code
  ),
  spec as (
    select c.cat, c.ord
    from cur, unnest(cur.categories) with ordinality as c(cat, ord)
    order by c.ord desc
    limit 3
  ),
  cand as (
    select p.code, max(s.ord) as best_ord
    from public.products p
    join spec s on s.cat = any (p.categories)
    cross join cur
    where p.code <> cur.code
      and p.score is not null
      and p.score >= coalesce(cur.score, 0) + 10
      and public.band_rank(p.band) > public.band_rank(cur.band)
    group by p.code
  )
  select p.data
  from cand
  join public.products p using (code)
  order by cand.best_ord desc, ('en:turkey' = any (p.countries)) desc, p.score desc
  limit p_limit
$$;

grant execute on function public.alternatives_for(text, int) to anon, authenticated;
