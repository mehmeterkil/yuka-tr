-- Tablo yetkileri açıkça verilir (yeni Supabase projelerinde tablolar Data API'ye
-- kendiliğinden açılmıyor). Uygulama ürünleri yalnızca okuyabilir; yazma sadece
-- sunucu tarafındaki aktarım fonksiyonunda (service_role) yapılır.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.products to anon, authenticated;
grant select, insert, update on public.products to service_role;
grant select, update on public.sync_state to service_role;
