-- Yeni arama servisi için kaldığı barkodu tutan imleç. Aktarım baştan başlar
-- (zaten kaydedilmiş ürünler güncellenir, silinmez).
alter table public.sync_state add column if not exists cursor text;
update public.sync_state set cursor = null, next_page = 1, done_at = null, updated_at = now() where id = 1;

-- Haftalık yeniden başlatma imleci de sıfırlasın.
select cron.schedule('urun-aktarimi-haftalik', '0 3 * * 1', $$
  update public.sync_state set next_page = 1, cursor = null, done_at = null, updated_at = now() where id = 1
$$);
