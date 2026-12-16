# Panelden yayınlama (bilgisayarsız)

Buradaki dosyalar, fonksiyonların `_shared` kodu içine gömülmüş tek dosyalık sürümleridir.
Supabase panelinde Edge Functions > Deploy a new function > Via Editor içine olduğu gibi yapıştırılır.
Kaynak kod `supabase/functions/` altındadır; o değişince bu dosyalar yeniden üretilmelidir:

```bash
for f in submit-product process-submissions; do
  npx esbuild supabase/functions/$f/index.ts --bundle --format=esm --platform=neutral --target=es2022 \
    --external:'npm:*' --external:'jsr:*' --legal-comments=none --outfile=/tmp/$f.js
done
```
(Dosyanın başına `// @ts-nocheck` ve açıklama satırları eklenir.)
