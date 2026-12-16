# Nevar

Türkiye için barkod okutarak gıda ürünlerinin sağlık puanını gösteren mobil uygulama.
React Native (Expo SDK 58) + Expo Router. Ürün verisi: [Open Food Facts](https://world.openfoodfacts.org) (ODbL).

## Telefonda denemek (Expo Go)

1. Telefona **Expo Go** uygulamasını kurun (App Store / Google Play).
2. Bilgisayarda [Node.js](https://nodejs.org) (LTS) kurulu olsun.
3. Terminalde:
   ```bash
   git clone https://github.com/mehmeterkil/yuka-tr.git
   cd yuka-tr
   npm install
   npx expo start
   ```
4. Ekranda çıkan QR kodu iPhone'da Kamera ile, Android'de Expo Go içinden okutun.
   Telefon ve bilgisayar aynı Wi-Fi ağında olmalı. Olmuyorsa `npx expo start --tunnel` deneyin.

## Yapı

```
src/app/            Ekranlar (Expo Router)
  (tabs)/index.tsx  Barkod tarayıcı
  (tabs)/history.tsx Geçmiş
  (tabs)/profile.tsx Profil: alerji ve beslenme tercihleri
  product/[code].tsx Ürün sayfası: puan, profil uyarıları, besin değerleri, katkılar, alternatifler
  label.tsx         Eksik ürünü ekleme: 3 fotoğraf (cihazda küçültülür) gönderilir
  method.tsx        Puanlama yönteminin açık metni
src/lib/
  score.ts          Puanlama motoru (60 besin + 30 katkı + 10 organik)
  additives.ts      Katkı maddesi risk tablosu ve kaynakları
  profile.ts        Profil uygunluk kontrolleri
  off.ts            Open Food Facts istemcisi
  theme.ts          Tasarım dili: renkler, yazı tipleri, boşluklar
```

## Komutlar

```bash
npm test           # puanlama testleri
npm run typecheck  # TypeScript kontrolü
```

## Supabase (kendi sunucumuz)

Uygulama önce kendi veritabanımıza bakar, yetmezse Open Food Facts'e döner.
Gizli anahtarlar Supabase dışına hiç çıkmaz: aktarım ve etiket okuma Supabase'in içinde çalışır.

```
supabase/migrations/                   Şema ve alternatif sorgusu; aktarım zamanlayıcısı (pg_cron)
supabase/functions/sync-products/      Türkiye ürünlerini OFF'tan parça parça aktarır
supabase/functions/read-label/         Etiket fotoğrafını anında yapay zekâ ile okur (yayınlanmadı)
supabase/functions/submit-product/     Eksik ürün fotoğraflarını alır, günlük sınırı uygular (ücretsiz)
supabase/functions/process-submissions/ Fotoğrafları toplu (yarı fiyat) okur, ürünü ekler ve puanlar
supabase/functions/_shared/            Puanlama, katkı tablosu, Nutri-Score (uygulamayla ortak)
```

Kurulum (Windows PowerShell):
```powershell
npx supabase login
npx supabase functions deploy sync-products --project-ref gzmtepbtwzyaoyblxfdz --no-verify-jwt
```
Ardından Supabase panelinde SQL Editor'da `supabase/migrations/20261212010000_sync.sql` dosyasını çalıştırın.
Aktarım her dakika birkaç sayfa ilerler; durumu `select * from sync_state;` ile görebilirsiniz.

### Eksik ürün ekleme

Ürün bulunamayınca kullanıcı ön yüz, içindekiler ve besin tablosunu çeker. Fotoğraflar cihazda
1280 px / JPEG %60'a küçültülür (ürün başına birkaç yüz KB). Okuma 10 dakikada bir toplu yapılır
(Anthropic Message Batches, yarı fiyat), sonuç çoğunlukla 1 saat içinde gelir. Her barkod bir kez okunur.
Sınırlar (son 24 saat): cihaz başı 10, IP başı 20, toplam 300 gönderim (`submission_limit` fonksiyonu).

Kurulum:
1. Anthropic Console'da API anahtarı oluşturun ve **aylık harcama sınırı** koyun.
2. Anahtarı yalnızca Supabase'e secret olarak ekleyin (Edge Functions > Secrets): `ANTHROPIC_API_KEY`.
   GitHub'a, uygulamaya ya da sohbete yazmayın.
3. `submit-product` ve `process-submissions` fonksiyonlarını `--no-verify-jwt` ile yayınlayın.
4. SQL Editor'da `supabase/migrations/20261216000000_submissions.sql` dosyasını çalıştırın.

Durum: `select code, status, error, created_at from product_submissions order by created_at desc;`

## Sonraki adımlar

- Kullanıcı hesabı ve cihazlar arası profil/geçmiş eşitleme
- Uygulama adı, ikon ve görseller
- Kalori takibi

## Tasarım skill'leri (Claude Code)

`.claude/skills/` altında, bu repoda çalışan Claude oturumlarının kullandığı açık kaynak tasarım rehberleri var:

| Skill | Kaynak | Lisans | Ne için |
|---|---|---|---|
| frontend-design | anthropics/skills | Apache 2.0 | Jenerik görünümden kaçınan özgün arayüz yönü |
| impeccable | pbakaus/impeccable | Apache 2.0 | "Yapay zekâ yapmış gibi" kalıplarını ve iOS/Android uyumunu denetleme |
| ui-ux-pro-max | nextlevelbuilder/ui-ux-pro-max-skill | MIT | Renk paleti, yazı tipi eşleştirme, UX kuralları |
| motion-design | LottieFiles/motion-design-skill | MIT | Animasyon zamanlaması ve hareket planı |
