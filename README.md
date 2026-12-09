# my-video

Remotion ile üretilen tanıtım videolarının tek deposu. Şu anda iki gerçek proje var:

| Kompozisyon | Proje | Süre | Çözünürlük | Kaynak |
| --- | --- | --- | --- | --- |
| `NikoShowcase` | Niko AI tanıtımı | 50.0 sn | 1920×1080 @ 30 fps | `src/videos/niko/` |
| `ErlikFilm` | Erlik uzaktan yönetim filmi | 64.2 sn | 1920×1080 @ 30 fps | `src/videos/erlik/` |
| `ErlikIntro` | Erlik kısa açılış | 12.0 sn | 1280×720 @ 30 fps | `src/videos/erlik/intro.tsx` |
| `TemplateFilm` | Yeni proje şablonu | 6.0 sn | 1920×1080 @ 30 fps | `src/videos/_template/` |
| `StudioFilm` | Kadraj şablon filmi | değişken | 1920×1080 @ 30 fps | `src/videos/studio/` |

Her proje kendi klasöründe yaşar: sahne kodu, tema, görseller ve ses dosyaları birbirine karışmaz. Yeni bir video eklemek için tek komut yeterli.

> **Yerel kullanım:** Bu klasör GitHub'a gönderilmez. Depoda tanımlı bir remote yoktur ve `.git/hooks/pre-push` yanlışlıkla push yapmayı engeller. Tüm kod, görsel ve sesler yalnızca bu bilgisayarda kalır.

---

## Yerel kullanım ve yedekleme

Proje bu bilgisayarda kullanılmak üzere kuruldu; herhangi bir sunucuya veya GitHub'a bağımlı değil.

```bash
node -v        # 20.19+ / 22.13+ / 24+
npm install    # bağımlılıklar zaten kuruluysa atlanabilir
npm run dev    # Remotion Studio
```

Windows'ta komut yazmadan açmak için klasördeki **`start-studio.cmd`** dosyasına çift tıkla. Masaüstü video atölyesi için **`start-app.cmd`** dosyasını kullan.

Yedek almak için `node_modules`, `out` ve `_archive` hariç klasörü kopyalamak yeterli:

```powershell
robocopy . "D:\yedek\my-video" /E /XD node_modules out _archive
```

Başka bir bilgisayara taşırsan `node_modules` klasörünü kopyalamana gerek yok; yeni makinede `npm install` çalıştırman yeterli.

---

## Hızlı başlangıç

```bash
npm install
npm run dev            # Remotion Studio
npm run app            # Kadraj masaüstü uygulaması (Tauri)
npm run compositions   # mevcut kompozisyonları listeler
npm run lint           # eslint + TypeScript
```

Tek bir videoyu render etmek:

```bash
npm run render:niko
npm run render:erlik
npm run render:erlik-intro
```

Veya doğrudan:

```bash
npm run render -- NikoShowcase out/niko-showcase.mp4
```

---

## Kadraj — masaüstü kurgu stüdyosu

`npm run app` ile açılan bu uygulama, Remotion bilmeyen biri için tasarlandı. Şablonu seçer, metinleri yazar, görselleri bırakır, seslendirmeyi üretir ve videoyu tek tuşla MP4 olarak alırsın. Arka planda yine Remotion çalışır; yani çıktı, elle yazılmış bir Remotion projesiyle aynı kalitededir.

Windows'ta komut yazmadan açmak için **`start-app.cmd`** dosyasına çift tıkla. Launcher önce derlenmiş release sürümünü (`src-tauri/target/release/kadraj.exe`) arar; yoksa geliştirme moduna düşer.

Arayüz **Gece Stüdyosu** dilini kullanır: kömür siyahı zemin, kehribar vurgu, sekmeli Inspector ve tam genişlik zaman çizelgesi. Fontlar uygulamaya yerel olarak paketlenmiştir; internet bağlantısı gerekmez.

### Neler yapılabilir?

- **3 hazır şablon:** Editoryal, Tech, Minimal.
- **9 sahne düzeni:** Açılış, özellik, bölünmüş, istatistik, galeri, alıntı, karşılaştırma, numaralı liste, kapanış.
- Sahne ekleme, çoğaltma, silme; sürükle-bırak veya ok düğmeleriyle sıralama.
- Geri al / yinele: araç çubuğu ya da **Ctrl+Z**, **Ctrl+Y** (50 adım).
- Tüm metinler, maddeler, rakamlar ve ekran görüntüleri düzenlenebilir.
- Müzik, ses efektleri ve **Antalia-2 Mini / EMA Lightning / Piper DFKI** ile Türkçe seslendirme.
- Müzik için giriş/çıkış fade; ses klipleri için başlangıç, kırpma, süre ve etiket.
- Zaman çizelgesinde seslendirme ve efekt kliplerini fareyle sürükleyerek taşıma.
- 16:9 canlı önizleme (Remotion Player), zaman çizelgesi ve oynatma imleci.
- Tek tuşla MP4 render; ilerleme, kalan süre, iptal ve kopyalanabilir teknik günlük.
- Her değişiklikte otomatik kayıt; projeler uygulama kapanınca kaybolmaz.
- Proje yeniden adlandırma, çoğaltma ve silme; kopyalanan proje kendi varlıklarıyla gelir.
- Yatay, dikey ve kare çözünürlük; 24/30/60 fps.
- Yalnızca masaüstü: tarayıcıda açılırsa uygulama çalışmaz, `start-app.cmd` kullanılır.

### Komutlar

```bash
npm run app             # geliştirme modunda masaüstü uygulaması
npm run app:build       # release exe + kurulum paketi (src-tauri/target/release)
npm run app:web         # yalnızca arayüz, tarayıcıda (masaüstü uyarısı gösterir)
npm run app:typecheck   # arayüzün TypeScript kontrolü
```

`npm run app` ilk açılışta Rust tarafını derler; sonraki açılışlar hızlıdır.

### Doğrulama

Değişiklikten sonra kod tabanını tek komutla kontrol edebilirsin:

```bash
npm run verify          # kodlama + birim testleri + lint/typecheck
npm run check:encoding  # mojibake / bozuk karakter taraması
npm run test            # normalizeSpec, süre, geçiş ve fps testleri
npm run lint            # eslint + kök ve studio TypeScript
npm run app:typecheck   # yalnızca arayüz TypeScript
```

Rust tarafı için `cargo check` (kökte) ve son kontrol olarak `npx tauri build --no-bundle` çalıştırılır.

### Masaüstü sürümü (release)

`npm run app:build` komutu `src-tauri/target/release/kadraj.exe` dosyasını üretir. **`start-app.cmd`** bu dosya varsa doğrudan onu açar; yoksa `npm run app` ile geliştirme moduna düşer. Release sürümü de aynı bilgisayarda çalışır ve sistemdeki Node'u kullanır; başka bilgisayara taşımak bu kapsamda değildir.

### Seslendirme motorları

Editörde **Seslendirme** sekmesindeki **Seslendirme motoru** seçicisi üç yerel motoru listeler. Her klip, üretildiği motoru saklar; **Yeniden üret** aynı motoru kullanır. Motorlardan biri kurulu değilse yalnızca o seçenek devre dışı kalır.

| Motor | Kurulum | Not |
|---|---|---|
| Antalia-2 Mini | `pip install antalia-mini` | Hızlı, hafif yerel motor. `ANTALIA_MINI` ile exe yolu verilebilir. |
| EMA Lightning | `pip install ema-lightning` | 48 kHz, doğal Türkçe. Model ilk kullanımda Hugging Face'ten indirilir; internet gerekir. |
| Piper DFKI | `pip install piper-tts` | `tr_TR-dfki-medium` sesi. Model ilk kullanımda `%LOCALAPPDATA%\Kadraj\tts\piper` altına indirilir; internet gerekir. |

EMA ve Piper, `tools/tts/kadraj_tts.py` köprüsüyle çalışır. Uygulama Python 3'ü `KADRAJ_PYTHON`/`PYTHON` değişkeninden, `%LOCALAPPDATA%\Programs\Python` altından veya PATH'ten bulur. Otomatik indirme sonrası sonraki üretimler çevrimdışı çalışır.


### İlk video

1. Uygulamayı aç, üstteki **YENİ PROJE** alanına videonun adını yaz.
2. Üç şablondan birini seç. Proje oluşur ve editör açılır.
3. Soldan bir sahne seç; sağdaki **Inspector** panelinde başlığı, alt metni ve görseli düzenle.
4. **+ Sahne ekle** ile yeni sahneler ekle; süre kaydırıcısıyla ritmi ayarla. Sahneleri sol listede veya zaman çizelgesinde sürükleyerek sırala.
5. **Seslendirme** katmanına geç, motoru seç, metni yaz ve **Seslendir ve ekle** düğmesine bas. Klibi zaman çizelgesinde sürükle; Inspector'dan başlangıç, kırpma ve süre ayarla.
6. **Müzik** katmanından bir parça seç, seviyesini kıs, giriş/çıkış fade sürelerini ayarla.
7. Sağ üstteki **Render al** düğmesiyle MP4'ü üret. Çıktı `out/` klasörüne yazılır; render sırasında iptal edebilirsin.

Hazır görseller ve müzikle denemek için ana ekrandaki **Örnek projeyle başla** bağlantısını kullan.

### Veriler nerede?

| Veri | Konum |
| --- | --- |
| Proje tanımı | `studio-projects/<proje-id>.json` |
| Projeye kopyalanan görsel/ses | `public/studio/<proje-id>/` |
| Render çıktısı | `out/<dosya>.mp4` |
| Yüklenen orijinal dosyalar | Kendi klasöründe kalır; yalnızca kopya alınır |

`studio-projects/` ve `public/studio/` git dışında tutulur. Projeyi silmek, JSON dosyasını ve kopyalanan varlıkları birlikte siler.

### Render nasıl çalışıyor?

1. Arayüz, projeyi JSON olarak Rust tarafına gönderir.
2. Rust, `tools/render-spec.mjs` betiğini Node ile başlatır.
3. Betik `@remotion/bundler` ile projeyi paketler, `@remotion/renderer` ile `StudioFilm` kompozisyonunu render eder.
4. Betik satır satır JSON ilerleme yazar; Rust bunu Tauri olaylarına çevirir, arayüz ilerleme çubuğunu günceller.

Yani arayüz ayrı bir render motoru kullanmaz; doğrudan bu depodaki Remotion sürümünü kullanır.

### Yeni şablon ekleme

1. `src/videos/studio/types.ts` içindeki `StudioTemplate` birleşimine yeni anahtarı ekle.
2. `TEMPLATE_PRESETS` içine etiket, açıklama, vurgu rengi, zemin ve yazı tipini yaz.
3. Gerekiyorsa `src/videos/studio/scenes.tsx` içine yeni bir sahne düzeni ekle ve `SceneRenderer` switch'ine bağla.
4. `studio/src/components/Inspector.tsx` içindeki şablon seçici kendiliğinden güncellenir.

Mevcut üç şablon aynı veri modelini (`StudioSpec`) kullanır; yeni şablon için ayrı bir video projesi açmak gerekmez.

### Sınırlar

- Uygulama bu depoyu ve sistemde kurulu Node'u kullanır. Release `.exe` de aynı bilgisayarda çalışır; başka bilgisayara taşımak için Node/Remotion'ın uygulamayla birlikte paketlenmesi gerekir.
- Antalia-2 Mini, EMA Lightning ve Piper DFKI kurulu değilse yalnızca seslendirme devre dışı kalır; metin, görsel, müzik ve render çalışmaya devam eder. EMA/Piper modelleri ilk kullanımda indirilir, sonrası çevrimdışıdır.
- Tarayıcıda açılırsa uygulama kendini çalıştırmaz; masaüstü uyarısı gösterir. Projeler `localStorage`'a değil, yalnızca bu bilgisayardaki JSON dosyalarına yazılır.
- Kadraj studio fontları (Newsreader, Space Grotesk, IBM Plex Mono, Bricolage Grotesque) uygulamaya `@fontsource` ile yerel olarak paketlenmiştir; render için internet gerekmez. Yalnızca eski `niko`/`erlik` temaları `@remotion/google-fonts` kullanır.

---

## Klasör yapısı

```text
my-video/
├─ src/
│  ├─ index.ts                  # Remotion giriş noktası
│  ├─ Root.tsx                  # registry'yi okur, Folder/Composition üretir
│  └─ videos/
│     ├─ types.ts               # VideoProject / VideoComposition tipleri
│     ├─ registry.ts            # HANGİ VİDEOLAR VAR? (tek kayıt noktası)
│     ├─ _template/             # yeni proje iskeleti
│     │  ├─ index.tsx
│     │  ├─ scenes.tsx
│     │  └─ theme.ts
│     ├─ studio/                # Kadraj'ın veri odaklı şablonu
│     │  ├─ index.tsx           # StudioFilm
│     │  ├─ types.ts            # StudioSpec + hazır şablonlar
│     │  ├─ theme.ts
│     │  ├─ ui.tsx
│     │  └─ scenes.tsx          # 9 sahne düzeni
│     ├─ niko/
│     │  ├─ index.tsx           # zaman çizelgesi + ses yerleşimi
│     │  ├─ scenes.tsx          # 7 sahne
│     │  ├─ theme.ts            # "Mürekkep & Kâğıt" tokenları
│     │  └─ ui.tsx              # BrowserFrame, PhoneFrame, Grain...
│     └─ erlik/
│        ├─ index.tsx
│        ├─ intro.tsx
│        ├─ scenes1.tsx
│        ├─ scenes2.tsx
│        ├─ theme.ts
│        ├─ ui.tsx
│        ├─ timeline.ts         # vo-timings.json'dan süre üretir
│        └─ vo-timings.json
├─ studio/                       # Tauri arayüzü (Vite + React)
│  ├─ src/
│  │  ├─ screens/                # Home + Editor
│  │  ├─ components/             # Preview, SceneRail, Inspector, RenderPanel...
│  │  └─ lib/                    # Tauri köprüsü ve biçimlendirme
│  └─ vite.config.ts
├─ src-tauri/                    # Rust tarafı (komutlar, pencere, ikonlar)
│  └─ src/lib.rs                 # proje kökü, varlık, TTS, render köprüsü
├─ studio-projects/              # GUI projeleri (JSON, git dışı)
├─ public/
│  ├─ studio/                    # GUI'nin kopyaladığı görsel/sesler (git dışı)
│  ├─ niko/
│  │  ├─ shots/                 # gerçek uygulama ekran görüntüleri
│  │  └─ audio/
│  │     ├─ score.wav
│  │     └─ vo/                 # 7 Antalia-2 Mini WAV
│  └─ erlik/
│     ├─ shots/                 # 20 ekran görüntüsü
│     ├─ audio/                 # müzik + SFX
│     ├─ vo/                    # 8 seslendirme
│     ├─ dashboard.jpg
│     └─ erlik-mark.png
├─ tools/
│  ├─ new-video.mjs             # yeni proje oluşturucu
│  ├─ render-spec.mjs           # GUI'nin Remotion render köprüsü
│  └─ erlik/
│     ├─ voiceover.py           # Antalia ile VO üretimi
│     └─ generate_audio.py      # müzik ve SFX sentezi
├─ out/                         # render çıktıları (git dışı)
└─ _archive/                    # eski deneme render'ları (git dışı, silinebilir)
```

### Neden bu düzen?

- **Tek kayıt noktası:** Hangi videonun Studio'da görüneceğini yalnızca `src/videos/registry.ts` belirler.
- **İzolasyon:** Bir projenin teması, sahnesi veya sesi diğerini etkilemez.
- **Öngörülebilir varlık yolu:** Her projenin dosyaları `public/<slug>/` altında toplanır; `staticFile("<slug>/...")` her yerde aynı şekilde çalışır.
- **Şablon:** `_template/` her zaman çalışır durumda ve tip kontrolünden geçer. Kopyalayarak başlarsın.

---

## Yeni video oluşturma

### 1. Otomatik (önerilen)

```bash
npm run new:video -- acme-tanitim "Acme Tanıtım" 30
```

Sırasıyla:

1. `src/videos/acme-tanitim/` klasörünü şablondan üretir.
2. `AcmeTanitimFilm` adında bir kompozisyon oluşturur.
3. `public/acme-tanitim/shots/` ve `public/acme-tanitim/audio/` klasörlerini açar.
4. Projeyi `src/videos/registry.ts` dosyasına ekler.
5. Studio'da açman için gereken komutu yazar.

Argümanlar:

| Argüman | Zorunlu | Açıklama |
| --- | --- | --- |
| `slug` | Evet | `a-z`, `0-9`, `-`. Örn. `acme-tanitim` |
| `"Başlık"` | Hayır | Varsayılan: slug'ın PascalCase hâli |
| `süre` | Hayır | Saniye. Varsayılan: `6` |

### 2. Manuel

1. `src/videos/_template/` klasörünü `src/videos/<slug>/` olarak kopyala.
2. `TemplateFilm` → `<Pascal>Film`, `templateProject` → `<camel>Project` olarak yeniden adlandır.
3. `src/videos/registry.ts` içine import ve dizi girdisini ekle.
4. `public/<slug>/shots/` ve `public/<slug>/audio/` klasörlerini oluştur.
5. `npm run dev` ile Studio'da aç.

### 3. Kurallar

- **Slug:** küçük harf, rakam ve tire. Klasör adı ile `public/` altındaki ad aynı olmalı.
- **Kompozisyon id:** proje genelinde benzersiz olmalı; render komutu bu adı kullanır.
- **Varlıklar:** `staticFile()` yolu `public/` köküne göredir. `public/acme/shots/01.png` → `staticFile("acme/shots/01.png")`.
- **Bağımsızlık:** Projeler birbirinden import etmez. Ortak bir şey gerçekten gerekiyorsa `src/videos/` dışında ayrı bir `src/lib/` açılmalı.
- **Süre:** `durationInFrames = saniye × fps`. 30 fps'te 30 sn = 900 kare.

> **İpucu:** Uygulama tanıtımı çekeceksen `src/videos/niko/ui.tsx` içindeki `BrowserFrame`, `PhoneFrame`, `Paper`, `Grain` ve `SceneCurtain` bileşenleri hazır bir başlangıçtır. Kendi projene kopyalayıp renklerini `theme.ts` üzerinden değiştirebilirsin.

---

## Görsel ve ses varlıkları

### Ekran görüntüleri

- `public/<slug>/shots/` altında tutulur.
- 2× çözünürlükte (ör. 1440×900 tarayıcı görüntüsü) alınır; videoda küçültülür.
- PNG veya WebP. Aynı ekranın açık/koyu tema varyantları ayrı dosya olarak durur.

```tsx
<Img src={staticFile("acme/shots/01-dashboard.png")} />
```

### Müzik ve SFX

- `public/<slug>/audio/` altında tutulur.
- 48 kHz, 16-bit WAV tercih edilir; Remotion doğrudan okur.
- Müzik seviyesi genelde `0.15–0.25`, SFX `0.3–0.5` aralığında tutulur.

### Seslendirme (Antalia-2 Mini)

Niko videosu Türkçeye özel **Antalia-2 Mini** (`cloud0day3/antalia-mini`) ile seslendirildi.

```bash
pip install antalia-mini
```

```python
from antalia_mini import Antalia

tts = Antalia()
tts.say("Niko AI. Mürekkep ve kâğıt.", path="public/acme/audio/vo/01.wav", seed=0, speed=0.92)
```

- Çıktı 48 kHz WAV'dır.
- `speed` 0.90–0.95 arası doğal duruyor.
- `seed=0` tekrarlanabilir üretim sağlar.
- Erlik tarafında örnek betik: `tools/erlik/voiceover.py`.

Ses seviyesini yayına hazırlamak için:

```bash
ffmpeg -i in.mp4 -c:v copy -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 192k out.mp4
```

---

## Render

### Video

```bash
npm run render -- <CompositionId> out/<dosya>.mp4
```

Örnek:

```bash
npm run render -- NikoShowcase out/niko-showcase.mp4 --codec=h264 --crf=18
```

### Tek kare (hızlı kontrol)

```bash
npm run still -- NikoShowcase out/kontrol.png --frame=200
```

Bir sahnenin görselini doğrulamak için tam render beklemeye gerek yok.

### GIF önizleme

```bash
ffmpeg -i out/niko-showcase.mp4 -t 13 -vf "fps=10,scale=720:-1:flags=lanczos" -loop 0 out/onizleme.gif
```

### Çıktılar

- `out/` git'e girmez.
- Son sürümler: `out/niko-showcase.mp4`, `out/erlik-filmi.mp4`, `out/erlik-intro.mp4`.
- Eski deneme render'ları ve kare dökümleri `_archive/out/` altında; silmek güvenli.

---

## Proje notları

### Niko AI — `NikoShowcase`

- 50 sn, 7 sahne, 1500 kare.
- Sahne sınırları: `0, 138, 414, 630, 876, 1158, 1332`.
- Tasarım dili: **Mürekkep & Kâğıt** (kâğıt dokusu, Newsreader, IBM Plex Mono, kobalt vurgu).
- Ses: 7 ayrı Antalia-2 Mini WAV + `score.wav`.
- Görseller gerçek Niko AI arayüzünden alınmıştır; `public/niko/shots/` içinde 16 dosya.
- Sahne kodları: giriş, sohbet, tema, kimlik doğrulama, yönetim, mobil, kapanış.

### Erlik — `ErlikFilm` / `ErlikIntro`

- 64.2 sn, 8 sahne. Süreler `vo-timings.json` + sahne kuyruklarından hesaplanır.
- `timeline.ts` içindeki `SCENES` ve `TOTAL_FRAMES` tek doğruluk kaynağıdır.
- Müzik ve SFX `tools/erlik/generate_audio.py` ile sentezlenir (numpy).
- Seslendirme `tools/erlik/voiceover.py` ile üretilir; çıktı `public/erlik/vo/`.
- `ErlikIntro` ayrı, 12 sn'lik 720p bir açılış kompozisyonudur.

---

## Sorun giderme

| Belirti | Çözüm |
| --- | --- |
| `staticFile` 404 | Yol `public/` köküne göre olmalı. `public/niko/shots/x.png` → `niko/shots/x.png` |
| Fontlar render sırasında yüklenmiyor | Kadraj studio fontları yereldir (`@fontsource`). Yalnızca eski `niko`/`erlik` temaları `@remotion/google-fonts` ile ağdan indirir; bu projelerde internet ve önbellek erişimini kontrol et |
| Render çok yavaş | `--concurrency=4` dene; 1080p'de varsayılan genelde yeterli |
| Windows'ta yol hatası | Projeyi kısa bir yol altında tut; `node_modules` ve `out` hariç |
| Studio'da proje görünmüyor | `src/videos/registry.ts` içinde import ve dizi girdisi var mı? |
| Yanlış kompozisyon render ediliyor | `npm run compositions` ile id'yi doğrula |
| Uygulama "proje kökü bulunamadı" diyor | Uygulamayı `my-video` klasöründen çalıştır; farklı bir yerden açacaksan `MY_VIDEO_ROOT` ortam değişkenine proje yolunu ver |
| Kadraj'da seslendirme motoru "kurulu değil" | Antalia: `pip install antalia-mini`; EMA: `pip install ema-lightning`; Piper: `pip install piper-tts`. Python yolu özel ise `KADRAJ_PYTHON` değişkenini ayarla |
| GUI render'ı başlamıyor | Terminalde `node --version` çalışıyor mu? `node_modules` eksikse `npm install` |
| Seslendirme ilk seferde yavaş | EMA/Piper modeli ilk çağrıda indirilir ve belleğe yüklenir; sonraki klipler hızlıdır |
| Önizlemede görsel kırık | Görsel `public/` altında mı? GUI'nin kopyaladığı dosyalar `public/studio/<id>/` altındadır |

---

## Notlar

- `_archive/` yalnızca eski denemeleri saklar; repo temizliği için silinebilir.
- `.agents/` ve `skills-lock.json` Remotion agent becerileri içindir; video kodunu etkilemez.
- Remotion lisansı: bazı kurumlar için şirket lisansı gerekir. Ayrıntı: <https://www.remotion.dev/license>
