# AGENTS.md — Kadraj çalışma kuralları

Bu dosya, depoda çalışan tüm ajanlar için bağlam ve kural özetidir. Kullanıcının
son isteği bu dosyadan önce gelir; buradaki kurallar çelişki halinde güncel
kullanıcı talimatıyla güncellenir.

## Proje

Kadraj, Tauri 2 + React 19 + Vite 7 masaüstü video atölyesidir. Video motoru
Remotion 4.0.547'dir.

| Katman | Yer |
| --- | --- |
| Masaüstü kabuk | `src-tauri/` (Rust) |
| Editör arayüzü | `studio/src/` |
| Arayüz teması | `studio/src/theme/01-…07-*.css` |
| Video kompozisyonları | `src/videos/` |
| Hazır hikâye şablonları | `src/videos/studio/stories.ts` |
| Render hattı | `tools/render-spec.mjs`, `tools/loudness.mjs` |
| Paylaşılan bileşenler | `studio/src/components/` |
| Proje dokümanları | `docs/` |

Yeni arayüz kuralı eklerken önce `studio/src/theme/` katmanlarını kullan; dev
bir yeniden yazım gerekmiyorsa `styles.css`'i değiştirme.

## Komutlar

```bash
npm run verify          # kodlama + test + lint + iki typecheck
npm run app:typecheck   # yalnızca studio typecheck
npm run lint            # eslint + tsc + studio typecheck
npm run app:web:build   # arayüz üretim derlemesi
npm run app             # Tauri masaüstü uygulaması
npm run app:web         # tarayıcıda arayüz önizlemesi
npm run dev             # Remotion Studio
npm run check:encoding  # mojibake / U+FFFD denetimi
npm run site:build      # tanıtım sitesi verisi + şablon oynatıcısı
npm run sandbox:test    # Windows Sandbox'ta kur/aç/kaldır testi (kanıt: docs/kanit/B05)
npm run sandbox:clean   # yarım kalan sandbox oturumlarını temizle (UAC)
```

Değişiklikten sonra en az `npm run verify` çalıştır. Arayüz değiştiyse
`npm run app:web:build` ve mümkünse ekran görüntüsüyle doğrula.

## Video kodu kuralları

- Animasyon kareden türetilir: `useCurrentFrame()`, `interpolate()`,
  `spring()`. `setTimeout`, `Date.now`, `performance.now` kullanma.
- Rastgelelik gerekiyorsa `Math.random()` değil Remotion'ın `random()` fonksiyonu
  kullanılır; aynı kare her render'da aynı sonucu vermelidir.
- Video bileşenlerinde CSS `transition` veya `@keyframes` kullanma; hareket
  frame'e bağlı olmalı.
- `interpolate()` çağrılarında gerektiğinde `extrapolateLeft/Right: "clamp"`
  kullan.
- `spring()` her zaman `fps` almalı; aşırı yaylanma metni okunmadan
  hareket ettirmemeli.
- Yeni sahne/metin ölçüsü gerekiyorsa tahmin yerine `@remotion/layout-utils`
  (`fitText`, `measureText`) tercih edilir.
- Sahne görselleri `public/` altında olmalı ve `staticFile()` ile çağrılmalı;
  var olmayan dosya yolu uydurma.
- Görsel içeren sahnelerde `premountFor` kullan; geçişlerde boş kare bırakma.

## Medya ve ses

- Seslendirme, müzik ve efektler kullanıcı medyası veya lisansı doğrulanmış
  varlıklar olmalı. Yeni varlık eklenirse `CREDITS.md`'ye satır ekle.
- Altyazı yalnızca gerçek transkript/zaman kodundan üretilir. Zaman kodu yoksa
  metni altyazı gibi sunma; başlık veya bilgi kartı olarak kullan.
- Dışa aktarılan ses hedefi: **-16 LUFS**, **-1.5 dBTP**, LRA 11.
  `tools/loudness.mjs` bunu iki geçişli `loudnorm` ile uygular.
- Ses normalizasyonu render'ı asla bozmamalı: ses kanalı yoksa, ffmpeg
  bulunamazsa veya ölçüm başarısızsa atlanır ve render başarılı sayılır.
- `KADRAJ_AUDIO_NORMALIZE=0` normalizasyonu kapatır; `KADRAJ_FFMPEG` özel
  ffmpeg yoludur.
- Ses-video süresi ve senkronu teslim öncesi kontrol edilir; AAC kayması için
  ara PCM dosyası kullanılabilir.
- Otomatik altyazı yerel Whisper ile üretilir: `tools/whisper.mjs` whisper.cpp
  ikilisini ve modelleri `.cache/whisper/` altına indirir; `KADRAJ_WHISPER_DIR`
  klasörü değiştirir. Model yoksa altyazı üretilmez, model indirme önerilir.
- Whisper çıktısı kelime token'larıdır; `studio/src/lib/whisper.ts` bunları
  satırlara birleştirip `startFrame` / `trimStart` / `playFrames` ile kaydırır.
  Model çıktısı düzeltilmeden yayına verilmemelidir.

## Arayüz kuralları

- Arayüz metinleri Türkçedir. Teknik terimler kullanıcıya görünen yerde
  Türkçeleştirilir; kod tanımlayıcıları İngilizce kalabilir.
- Hareket yalnızca `transform` ve `opacity` üzerinden yapılır; layout
  özelliklerini animasyona sokma.
- `transition: all`, `scale(0)` ve `ease-in` kullanma. Girişler `ease-out`,
  süreler 120–320 ms, kademeli girişler 30–80 ms arayla.
- `prefers-reduced-motion: reduce` altında hareketler kapanmalı; bilgi
  kaybolmamalı.
- Giriş animasyonlarında `animation-fill-mode: backwards` kullan; `both`
  hover dönüşümlerini kalıcı olarak ezebilir.
- Modal ve bildirimler `document.body`'ye portal ile çizilir; ata
  elemanlardaki `transform` sabit konumlandırmayı bozar.

## Render hattı

- `render-spec.mjs` yeni satırlarla ayrılmış JSON yayınlar:
  `{type:"stage"|"progress"|"log"|"error"|"done"}`. Yeni aşama eklerken bu
  sözleşmeyi bozma.
- `render-still.mjs` + `render_still` komutu tek kare PNG üretir; Render
  panelindeki "Kapak karesi" alanı bunu kullanır. Kare numarası
  `durationInFrames - 1` ile sınırlanır.
- Render sonrası ek adımlar (ses normalizasyonu, küçük resim) başarısız olsa
  bile çıktı dosyası korunmalı; hatayı log'a yazıp devam et.
- Geçici dosyalar (`*.tmp.mp4`, `*.tmp.wav`, `*.tmp.m4a`, `*.bak`,
  `*.swap.bak`) işlem sonunda temizlenmeli.
- Render hattı, kaynak ve `public/` içeriği değişmediyse
  `.cache/remotion-bundle/` paketini yeniden kullanır. `KADRAJ_BUNDLE_CACHE=0`
  hem hazır paketi hem webpack önbelleğini kapatır; `KADRAJ_HW_ACCEL=disable`
  donanım kodlayıcıyı kapatır; `KADRAJ_RENDER_RANGE=0-120` kısmi render yapar.
- Render kuyruğu (`studio/src/lib/renderQueue.ts`) işleri tek tek çalıştırır;
  her iş sıraya eklendiği andaki spec görüntüsüyle render edilir. Kuyruk
  bellekte tutulur ve uygulama kapanınca temizlenir.
- Ses varsa `separateAudioTo` → PCM → iki geçişli `loudnorm` → AAC 320k →
  remux; ses yoksa normalizasyon atlanır ve sessiz kanal eklenmez.
- Efektli sahnelerde render `gl: "angle"` ve `preferredEffectBackend: "webgl2"`
  kullanır. `draft` presetinde efekt maliyeti bilinçli kabul edilir.
- Ses ölçüm/kodlama için PATH'teki ffmpeg yerine Remotion'ın
  `@remotion/compositor-*` ffmpeg'i tercih edilir; PATH'teki sürüm `loudnorm`
  filtresi içermeyebilir.
- Tüm `@remotion/*` paketleri aynı sürümde olmalı; yan ürün paketlere
  güvenme, kullanılanı `package.json`'a açıkça ekle.

## Doğrulama ve dürüstlük

- Çalıştırmadığın komutu, üretmediğin dosyayı veya görmediğin ekranı
  "doğrulandı" diye sunma.
- Render hatasında önce ilk ilgili hata satırını ve dosya yolunu oku; dar
  düzeltme yap, çalışan kodu sebepsiz değiştirme.
- Kodlama bozulması riskine karşı Türkçe karakterleri UTF-8 olarak yaz ve
  `npm run check:encoding` çalıştır.
- Kullanıcının kendi değişikliklerini (özellikle `styles.css` ve
  `Inspector.tsx`) geri alma; çakışma varsa sor.

## Kaynaklar

- `docs/remotion-firsatlari.md` — kullanılmayan Remotion API'leri ve plan
- `docs/hazir-sablonlar.md` — hazır hikâye şablonları ve yeni şablon ekleme
- `docs/teslim-kontrol-listesi.md` — render öncesi/sonrası kontrol listesi
- `CREDITS.md` — yazılım, font ve medya atıfları
- `.agents/skills/` — Remotion resmî agent skill'leri
- https://www.remotion.dev/docs/ — güncel API ve lisans
