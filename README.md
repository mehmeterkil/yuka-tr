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
src/app/                 Ekranlar (Expo Router)
  (tabs)/index.tsx       Ana sayfa: maskot, barkod okutma, son okutulanlar
  (tabs)/history.tsx     Geçmiş
  (tabs)/profile.tsx     Profil: alerji ve beslenme tercihleri
  scan.tsx               Barkod tarayıcı
  product/[code].tsx     Ürün sayfası
  label.tsx              Etiket fotoğrafından ön okuma (doğrulanmamış sonuç)
  search.tsx             Ürünü adıyla arama (ücretsiz, kayıtsız)
  method.tsx             Puanlama yönteminin açık metni
src/components/product/  Ürün sayfasının bölümleri (uyarılar, dağılım, besin, katkılar, öneriler, bildirim)
src/lib/
  catalog.ts             Ürün getirme: kendi veritabanımız + Open Food Facts, olmazsa telefondaki kopya
  search.ts              İsimle arama: telefon, kendi veritabanımız, Open Food Facts
  resolve.ts             Kaynaklar arasında seçim kuralı
  profile.ts             Alerji ve beslenme uyarıları
  ingredients.ts         İçindekiler metninde Türkçe arama
  alternatives.ts        Daha iyi seçenekler
  scanGate.ts            Yanlış ve tekrarlanan barkod okumalarını süzme
supabase/functions/
  _shared/               Puanlama, katkı tablosu, Nutri-Score (uygulamayla ortak kod)
  read-label/            Etiket fotoğrafını yapay zekâ ile okur
  sync-products/         Türkiye ürünlerini Open Food Facts'ten aktarır
supabase/migrations/     Veritabanı şeması
tests/                   Testler
```

## Komutlar

```bash
npm test           # testler
npm run typecheck  # TypeScript kontrolü
```

## Supabase (kendi sunucumuz)

Uygulama kendi veritabanımıza ve Open Food Facts'e aynı anda sorar, tam olan ilk kaydı gösterir.
Gizli anahtarlar Supabase dışına hiç çıkmaz: aktarım ve etiket okuma Supabase'in içinde çalışır.

### Bu sürümü yayına alma (sıra önemli)

1. Supabase paneli → SQL Editor: `supabase/migrations/20261222000000_yenileme.sql` dosyasını yapıştırıp çalıştırın.
   Kayıtlı ürünler silinmez. `20261212030000_sync_cursor.sql` dosyasını ayrıca çalıştırmak gerekmez.
2. Fonksiyonları yükleyin:
   ```bash
   npx supabase login
   npx supabase functions deploy read-label sync-products --project-ref gzmtepbtwzyaoyblxfdz --no-verify-jwt --use-api
   ```

Etiket okuma için Edge Functions → Secrets altında `ANTHROPIC_API_KEY` tanımlı olmalı (koda ya da sohbete yazılmaz).
SQL çalıştırılmadan yeni `read-label` yüklenirse okuma kapalı kalır: sınırsız harcamaya açık olmasındansa durur.

### Ayarlar (Edge Functions → Secrets, isteğe bağlı)

| Ad | Varsayılan | Ne işe yarar |
|---|---|---|
| `LABEL_LIMIT_DEVICE` | 60 | Bir telefonun 24 saatte okutabileceği etiket |
| `LABEL_LIMIT_IP` | 120 | Bir internet bağlantısından 24 saatte okunabilecek etiket |
| `LABEL_LIMIT_TOTAL` | 1000 | Herkes için 24 saatlik toplam; harcamanın üst sınırı |
| `LABEL_MODEL` | `claude-haiku-5-5` | Etiketi okuyan model; değiştirmek maliyeti değiştirir |

### Takip

```sql
select * from sync_state;              -- aktarım nerede, son hata ne
select * from product_report_summary;  -- "bilgi yanlış" bildirimleri
```

## Sonraki adımlar

- Kullanıcı hesabı ve cihazlar arası profil/geçmiş eşitleme
- Kalori takibi

## Tasarım skill'leri (Claude Code)

`.claude/skills/` altında, bu repoda çalışan Claude oturumlarının kullandığı açık kaynak tasarım rehberleri var:

| Skill | Kaynak | Lisans | Ne için |
|---|---|---|---|
| frontend-design | anthropics/skills | Apache 2.0 | Jenerik görünümden kaçınan özgün arayüz yönü |
| impeccable | pbakaus/impeccable | Apache 2.0 | "Yapay zekâ yapmış gibi" kalıplarını ve iOS/Android uyumunu denetleme |
| ui-ux-pro-max | nextlevelbuilder/ui-ux-pro-max-skill | MIT | Renk paleti, yazı tipi eşleştirme, UX kuralları |
| motion-design | LottieFiles/motion-design-skill | MIT | Animasyon zamanlaması ve hareket planı |
