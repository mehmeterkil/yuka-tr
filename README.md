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
  (tabs)/index.tsx  Ana sayfa: maskot, barkod okutma, son okutulanlar
  scan.tsx          Barkod tarayıcı
  (tabs)/history.tsx Geçmiş
  (tabs)/profile.tsx Profil: alerji ve beslenme tercihleri
  product/[code].tsx Ürün sayfası: puan, profil uyarıları, besin değerleri, katkılar, alternatifler
  label.tsx         Etiket fotoğrafından okuma (sunucu bağlanınca çalışır)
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
supabase/functions/read-label/         Etiket fotoğrafını yapay zekâ ile okur
supabase/functions/_shared/            Puanlama, katkı tablosu, Nutri-Score (uygulamayla ortak)
```

Kurulum (Windows PowerShell):
```powershell
npx supabase login
npx supabase functions deploy sync-products --project-ref gzmtepbtwzyaoyblxfdz --no-verify-jwt
```
Ardından Supabase panelinde SQL Editor'da `supabase/migrations/20261212010000_sync.sql` dosyasını çalıştırın.
Aktarım her dakika birkaç sayfa ilerler; durumu `select * from sync_state;` ile görebilirsiniz.

### Etiket okuma (read-label)

1. Supabase paneli → Edge Functions → Secrets: `ANTHROPIC_API_KEY` ekleyin (Claude Console'dan alınır; koda ya da sohbete yazılmaz).
2. Fonksiyonu yayınlayın:
   ```bash
   npx supabase login
   npx supabase functions deploy read-label --project-ref gzmtepbtwzyaoyblxfdz --no-verify-jwt
   ```

Fonksiyon şu an herkese açık adresten çağrılabiliyor. Mağazaya çıkmadan önce kullanıcı başına sınır eklenmeli;
o zamana kadar Claude Console'da düşük bir harcama sınırı belirleyin.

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
