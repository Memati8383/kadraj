# Site medyası

`site/shots/` altındaki görseller ve örnek video, depodaki araçlarla üretilir.
Dış stok görsel veya ses kullanılmaz; hepsi Kadraj'ın kendi çıktısıdır.

## 1. Gerçek arayüz görseli

```bash
npm run app:web                # http://127.0.0.1:1420
node tools/site-shots.mjs      # site/shots/studio-editor.jpg
```

`tools/site-shots.mjs` Chrome'u CDP ile 1280 × 800'de açar, karşılama şeridini
kapatır, örnek projeyi açar ve JPEG (kalite 80) olarak kaydeder. Görsel,
tarayıcı önizlemesindeki gerçek arayüzdür; elle çizilmiş bir maket değildir.
Mobil için aynı görselden 768 px genişlikte bir sürüm üretilir:

```bash
node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe \
  -i site/shots/studio-editor.jpg -vf "scale=768:-1:flags=lanczos" \
  -q:v 4 site/shots/studio-editor-768.jpg
```

## 2. Örnek video

```bash
node tools/site-sample-spec.mjs .cache/site-sample/spec.json product
node -e "const fs=require('fs');const s=JSON.parse(fs.readFileSync('.cache/site-sample/spec.json'));s.width=1280;s.height=720;fs.writeFileSync('.cache/site-sample/spec-web.json',JSON.stringify(s,null,2))"
node tools/render-spec.mjs .cache/site-sample/spec-web.json .cache/site-sample/ornek.mp4
```

Ardından web için küçültme ve poster karesi (Remotion compositor ffmpeg'i):

```bash
FF=node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe
$FF -i .cache/site-sample/ornek.mp4 -vf "scale=960:540:flags=lanczos" \
  -c:v libx264 -preset slow -crf 30 -pix_fmt yuv420p -an \
  -movflags +faststart site/shots/ornek.mp4
$FF -ss 4 -i site/shots/ornek.mp4 -frames:v 1 -q:v 5 site/shots/ornek-poster.jpg
```

Örnek sessizdir: TTS motoru veya müzik dosyası gerektirmez, bu yüzden her
makinede aynı spec ile üretilebilir. Uygulama aynı şablonu 1080p, sesli ve
altyazılı render edebilir; sitedeki dosya yalnızca web örneğidir.

## 3. Sınırlar

- Örnek video 30 saniyedir ve `product` şablonunun dört sahnesini içerir.
- Görsel ve video, uygulamanın 1.0.0 sürümünden alınmıştır; arayüz belirgin
  biçimde değişirse ikisi de yenilenmelidir.
- Yeni bir görsel eklenirse `CREDITS.md` tablosuna kaynak ve lisans satırı
  eklenir.
