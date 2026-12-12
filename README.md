# Etiket (geçici isim)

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

Supabase ayarlanmamışsa uygulama yalnızca Open Food Facts ile çalışır. Ayarlanınca:
- Türkiye'de satılan ürünler kendi veritabanımızda tutulur, alternatifler tek istekte gelir.
- Etiket fotoğrafı yapay zekâ ile okunur, ürün sonraki kullanıcılar için kaydedilir.

```
supabase/migrations/   Veritabanı şeması ve alternatif sorgusu (alternatives_for)
supabase/functions/    read-label: etiket okuma; _shared/nutriscore.ts: Nutri-Score hesabı
scripts/import-off.mts Open Food Facts dökümünden Türkiye ürünlerini aktarma
.github/workflows/     Aktarmayı haftada bir çalıştıran GitHub Action
```

Kurulum:
1. supabase.com'da proje açın (bölge: Frankfurt).
2. SQL Editor'da `supabase/migrations/20261212000000_init.sql` dosyasının içeriğini çalıştırın.
3. Proje adresi ve publishable anahtar `src/lib/supabase.ts` içinde varsayılan olarak tanımlı
   (başka proje için `.env.example` → `.env`).
4. GitHub repo ayarlarında Actions sırları olarak `SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` ekleyin,
   Actions sekmesinden "Ürünleri içe aktar"ı bir kez elle çalıştırın.
5. Etiket okuma için:
   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-kodu>
   npx supabase secrets set ANTHROPIC_API_KEY=<anahtar>
   npx supabase functions deploy read-label --no-verify-jwt
   ```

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
