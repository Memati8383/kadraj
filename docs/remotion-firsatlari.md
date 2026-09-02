# Remotion fırsatları ve uygulama planı

Bu belge, Kadraj'ın Remotion kurulumunda **kullandığı ve henüz kullanmadığı**
API'leri, bunların ne kazandıracağını ve hangi dosyaya nasıl uygulanacağını toplar.
Araştırma tarihi: 9 Aralık 2026; ikinci tur (internet taraması ve sürüm
notları) aynı gün eklendi. **Üçüncü tur 13 Aralık 2026'da** npm, GitHub
`packages/` dizini ve resmî dokümanlar taranarak eklendi (bkz. bölüm 26).
Sürüm notları ve API imzaları için her zaman resmî doküman esas alınmalıdır.

> **Sürüm durumu:** Projede **4.0.549** kurulu ve tüm `@remotion/*` paketleri
> birebir aynı sürümde. 4.0.547 → 4.0.549 yükseltmesi yapıldı; `audioContextMode`,
> `growBounds`, `repeatingLinearGradient()` artık kullanılabilir. Yükseltme
> sonrası `npm run verify`, `npm run app:web:build` ve kısa test render'ı
> çalıştırıldı. **13 Aralık 2026 kontrolü:** npm `latest` hâlâ 4.0.549;
> yalnızca `4.1.0-alpha12` var, kararlı yeni sürüm çıkmadı.

Durum işaretleri:

- ✅ Uygulandı
- ◻️ Aday (henüz uygulanmadı)
- 🧪 Deneysel / üretimde dikkatli kullanılmalı

---

## 1. Mevcut durum

Kadraj video tarafında şunları kullanıyor:

- `<Composition>` + `calculateMetadata` (süre/fps/boyut spec'ten) ve
  `defaultCodec`, `defaultVideoImageFormat`, `defaultPixelFormat`,
  `defaultSampleRate`
- `<Sequence>`, `<Audio>`, `<AbsoluteFill>`, `<Img>`, `staticFile()`
- `useCurrentFrame()`, `useVideoConfig()`, `interpolate()`, `spring()`
- `@remotion/fonts` `loadFont()` + `public/fonts/*.woff2`
- `@remotion/transitions` `<TransitionSeries>` + 15 geçiş sunumu
- `@remotion/layout-utils` `fitText()`
- `@remotion/paths` `interpolatePaths()`
- `@remotion/shapes` `Circle`
- `@remotion/animated-emoji` `<AnimatedEmoji>`
- `@remotion/captions` `parseSrt` / `parseVtt` / `createTikTokStyleCaptions`
- `@remotion/effects` (blur, grayscale, duotone, vignette, tint)
- `@remotion/motion-blur` `CameraMotionBlur`
- `@remotion/media-utils` `getAudioData()` ile dalga formu
- `@remotion/player` + `PlayerRef` olayları (`frameupdate`, `play`, `pause`,
  `ended`); `audioContextMode="keep-alive"`, `playbackRate` + `preservePitch`,
  `inFrame/outFrame`, `errorFallback`, `renderLoading`
- `@remotion/bundler` + `@remotion/renderer` ile Node üzerinden MP4 ve PNG
  render; bundle cache, `colorSpace: "bt709"`, donanım kodlayıcı,
  `separateAudioTo`, `onBrowserLog`, `metadata`, `frameRange`, `gl: "angle"`
- `renderStill` ile tek kare PNG (kapak görseli)

Kurulu Remotion sürümü: **4.0.549**. Kullanılan her `@remotion/*` paketi
`package.json`'da açıkça ve aynı sürümde tanımlıdır. Doğrudan tanımlı yardımcı
paketler arasında `@remotion/google-fonts` (Erlik kompozisyonu) da vardır.

---

## 2. Öncelik tablosu

| Öncelik | İş | Etki | Emek | Durum |
| --- | --- | --- | --- | --- |
| P0 | `@remotion/transitions` + 15 geçiş | Çok yüksek | Orta | ✅ |
| P0 | `fitText` ile başlık sığdırma | Yüksek | Düşük | ✅ |
| P0 | `spring` / `Easing` ile sahne girişleri | Yüksek | Düşük | ✅ |
| P0 | `colorSpace: "bt709"` (renk doğruluğu) | Yüksek | Çok düşük | ✅ |
| P1 | `renderStill` ile PNG kapak karesi | Yüksek | Orta | ✅ |
| P1 | Render hızı: bundle cache, donanım kodlayıcı, `frameRange` | Yüksek | Orta | ✅ |
| P1 | Yerel Whisper ile otomatik altyazı | Çok yüksek | Yüksek | ✅ |
| P1 | SRT/VTT altyazı içe aktarma + TikTok stil katman | Yüksek | Düşük | ✅ |
| P1 | Ses yüksekliği normalizasyonu | Yüksek | Düşük | ✅ |
| P1 | `@remotion/media` `<Audio>` ile senkron + `preservePitch` | Yüksek | Orta | ◻️ |
| P1 | `@remotion/effects` + `gl: "angle"` | Yüksek | Düşük | ✅ |
| P1 | Player `audioContextMode="keep-alive"` | Orta | Çok düşük | ✅ |
| P1 | `separateAudioTo` ile tek kayıplı ses hattı | Orta | Orta | ✅ |
| P2 | Ses süresi/timeline dalga formu (`media-utils`) | Orta | Orta | ✅ |
| P2 | `@remotion/media` modern bileşenleri | Orta | Orta | ◻️ |
| P2 | `@remotion/motion-blur` (`CameraMotionBlur`) | Orta | Orta | ✅ |
| P2 | Player `inFrame` / `outFrame` / `playbackRate` | Orta | Düşük | ✅ |
| P2 | `@remotion/fonts` ile font yükleme | Düşük | Düşük | ✅ |
| P2 | `@remotion/animated-emoji`; `mac-cursors` | Orta | Düşük | ✅ / ◻️ |
| P2 | `@remotion/video-matting` ile arka plan ayırma | Çok yüksek | Yüksek | 🧪 |
| P2 | `@remotion/gsap` | Düşük | Orta | ◻️ |
| P2 | `@remotion/paths` `interpolatePaths()` ile SVG morph | Orta | Düşük | ✅ |
| **P1** | **`@remotion/sfx` ile geçiş/UI sesleri** | **Yüksek** | **Çok düşük** | **◻️** |
| **P1** | **`@remotion/rough-notation` ile vurgular** | **Yüksek** | **Düşük** | **◻️** |
| **P1** | **`.srt` dışa aktarma (`serializeSrt` + `<Artifact>`)** | **Yüksek** | **Düşük** | **◻️** |
| **P1** | **`@remotion/animation-utils` (`makeTransform`/`interpolateStyles`)** | **Orta** | **Düşük** | **◻️** |
| P2 | `@remotion/rounded-text-box` altyazı kutusu | Orta | Düşük | ◻️ |
| P2 | `@remotion/noise` ile deterministik hareket | Orta | Düşük | ◻️ |
| P2 | `@remotion/preload` / `prefetch()` | Orta | Düşük | ◻️ |
| P2 | Player `<Thumbnail>` | Orta | Düşük | ◻️ |
| P2 | `getSilentParts()` ile sessizlik kırpma | Orta | Orta | ◻️ |
| P3 | `@remotion/transitions` kalan 6 sunum | Orta | Düşük | ◻️ |
| P3 | OpenTimelineIO içe/dışa aktarma | Yüksek | Yüksek | ◻️ |
| P3 | `<Track>` / `Interactive.create()` / `setSequenceActivityLimit` | Düşük | Düşük | ◻️ |
| P3 | HTML-in-canvas shader geçişleri | Yüksek | Yüksek | 🧪 |
| P3 | `web-renderer`, Elements, Editor Starter, Timeline, Lottie/Three/Skia | Değişken | Yüksek | 🧪 |

---

## 3. Geçişler — `@remotion/transitions`

**Durum:** ✅ Uygulandı · **Etki:** Çok yüksek · **Paket:** `@remotion/transitions`

> **Kadraj'da:** `src/videos/studio/transitions.tsx` içinde
> `SceneTransitionSeries` var. `fade`, `slide`, `wipe`, `clockWipe`, `cube`,
> `flip`, `bookFlip`, `crossZoom`, `dreamyZoom`, `filmBurn`, `dissolve`,
> `pushCut`, `blurSlide`, `iris` ve `none` sunumları eşlendi; süre/overlap
> matematiği `studioDuration()` ile aynı.
>
> **HtmlInCanvas sınırı:** `blurSlide`, `crossZoom`, `dreamyZoom`, `filmBurn`,
> `dissolve` ve `bookFlip` sunumları `<HtmlInCanvas>` ister. `isHtmlInCanvasSupported()`
> `false` döndüğünde render'ın kırılmaması için güvenli sunuma düşülüyor:
> blurSlide→slide, crossZoom→cube, dreamyZoom/filmBurn/dissolve→fade,
> bookFlip→flip. Editörde etiketler korunur; çıktıda güvenli geçiş görünür.


### Bugün nasıl çalışıyor?

`src/videos/studio/index.tsx` içindeki `SceneTransition` bileşeni yalnızca
**gelen sahneye** giriş animasyonu uyguluyor:

- `fade` → siyahtan açılma
- `slide` → sağdan kayma
- `wipe` → soldan açılan maske

Yani iki sahne aynı anda üst üste binmiyor; gerçek A/B kararma, perde veya küp
geçişi yok. Geçiş süresi `transitionOverlap()` ile elle hesaplanıyor.

### Paket ne veriyor?

- `<TransitionSeries>` ve `<TransitionSeries.Sequence>`
- Hazır sunumlar: `fade`, `slide`, `wipe`, `clockWipe`, `cube`, `flip`, `none`
- Zamanlama: `linearTiming`, `springTiming`
- `motionBlur` desteği (4.0.545+ — bizim sürümde mevcut)
- `<TransitionSeries.Overlay>` (4.0.415+) — süreyi kısaltmadan kesme noktasına
  ışık sızması/flaş bindirme
- `useTransitionProgress()` (4.0.177+) — geçiş ilerlemesini sahne içinde
  kullanma
- `addSound()` deseni ile geçişe ses efekti ekleme
- `makeHtmlInCanvasPresentation()` (4.0.456+) — shader tabanlı geçiş
- Süre/overlap matematiğini paket yönetir

```tsx
import { TransitionSeries, springTiming } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import { fade } from "@remotion/transitions/fade";

<TransitionSeries>
  <TransitionSeries.Sequence durationInFrames={90}>
    <SceneA />
  </TransitionSeries.Sequence>
  <TransitionSeries.Transition
    presentation={slide({ direction: "from-right" })}
    timing={springTiming({ config: { damping: 200 }, durationInFrames: 24 })}
    motionBlur={{ samples: 8, shutterAngle: 180 }}
  />
  <TransitionSeries.Sequence durationInFrames={90}>
    <SceneB />
  </TransitionSeries.Sequence>
</TransitionSeries>
```

### Uygulama notları

- `types.ts` içindeki `StudioTransition` birliğine yeni türler eklenebilir
  (`clockWipe`, `cube`, `flip`).
- `transitionOverlap()` ve `sceneStarts()` hesabı `TransitionSeries` ile
  sadeleşir; toplam süre `studioDuration()` yeniden doğrulanmalı.
- `motionBlur` render maliyetini artırır; yalnızca `high` presetinde açmak
  mantıklı olabilir.
- Mevcut `fade` davranışı korunacaksa `fade()` sunumu birebir aynı sonucu
  vermez (o gerçek çapraz kararmadır); şablon çıktıları yeniden kontrol
  edilmeli.
- `TransitionSeries` süresi **kısalır** (her geçiş kadar). `studioDuration()`
  ve altyazı/ses zamanlamaları buna göre güncellenmeli.

**Kurulum:**

```bash
npx remotion add @remotion/transitions
```

---

## 4. Metin sığdırma — `@remotion/layout-utils`

**Durum:** ✅ Uygulandı · **Etki:** Yüksek · **Paket:** `@remotion/layout-utils`

> **Kadraj'da:** `src/videos/studio/ui.tsx` içindeki `SceneTitle`, başlığı
> `fitText()` ile gerçek font metriklerine göre sığdırıyor; satır sonları
> korunuyor ve en dar satır ölçü alınıyor. Tüm sahne başlıkları bu bileşene
> geçirildi.


`src/videos/studio/scenes.tsx` içinde başlık boyutu karakter sayısına göre
tahmin ediliyor:

| Satır | Kural |
| --- | --- |
| ~112 | `scene.title.length > 26 ? 112 : 148` |
| ~169 | `scene.title.length > 30 ? 60 : 72` |
| ~242 | `scene.title.length > 30 ? 60 : 72` |
| ~411 | `scene.title.length > 40 ? 78 : 104` |

Bu yaklaşım geniş/dar harfleri, satır sonlarını ve font metriklerini hesaba
katmaz; uzun Türkçe başlıklar taşabilir veya gereksiz küçük kalabilir.

```tsx
import { fitText } from "@remotion/layout-utils";

const { fontSize } = fitText({
  text: scene.title,
  withinWidth: 1220,
  fontFamily: theme.font.display,
  fontWeight: "600",
});
```

Alternatifler: `fitTextOnNLines()` (belirli satır sayısına sığdırma),
`measureText()`, `fillTextBox()`.

**Uygulama notları**

- Font ailesi/ağırlığı `theme`'den gelmeli; ölçüm render sırasında yapılır.
- Ölçüm her karede çalışacağı için sonucu `useMemo` ile bağlamak gerekir
  (`scene.title`, font ve genişlik değişmedikçe aynı).
- `premountFor` sırasında da çalıştığı için ek maliyet düşüktür.

**Kurulum:**

```bash
npx remotion add @remotion/layout-utils
```

---

## 5. Altyazı — `@remotion/captions` + Whisper

**Durum:** ✅ SRT/VTT içe aktarma · ✅ Yerel Whisper · **Etki:** Çok yüksek ·
**Paketler:** `@remotion/captions`, `@remotion/install-whisper-cpp`

> **Kadraj'da:** `Inspector` gerçek zaman kodlu `.srt` / `.vtt` dosyasını
> `parseSrt` / `parseVtt` ile okuyup spec'e `captions` olarak yazıyor;
> `src/videos/studio/captions.tsx` bunları
> `createTikTokStyleCaptions` ile sayfalayıp alt katmanda gösteriyor.
> Seslendirmelerden otomatik transkript `tools/whisper.mjs` +
> `@remotion/install-whisper-cpp` ile yerel whisper.cpp üzerinden üretiliyor;
> model yoksa altyazı uydurulmaz, arayüz model indirmeyi önerir.


Kadraj TTS ile seslendirme üretiyor ancak altyazı üretmiyor. Kelime zaman
kodları gerçek transkriptten gelmeli; uydurulmamalı.

```tsx
import { createTikTokStyleCaptions } from "@remotion/captions";

const { pages } = createTikTokStyleCaptions({
  captions,
  combineTokensWithinMilliseconds: 1200,
  // 4.0.514+: breakOnSilenceAfterMilliseconds
});
```

Transkripsiyon seçenekleri:

| Paket | Nerede çalışır | Not |
| --- | --- | --- |
| `@remotion/install-whisper-cpp` | Yerel / Node | Masaüstü uygulaması için en uygun; model indirir |
| `@remotion/whisper-webgpu` | Tarayıcı / Renderer | WebGPU gerekir; yerel, API anahtarı yok |
| `@remotion/openai-whisper` | OpenAI API | Anahtar ve ücret gerektirir |

**Uygulama notları**

- `EgitimVideo` tarzı örneklerde altyazı varsayılan değil; kullanıcı açıkça
  isterse eklenmeli (bkz. `PROJECT.md` tercihleri).
- Zaman kodları ses dosyasıyla birebir eşleşmeli; TTS hızı değişirse yeniden
  üretilmeli.
- Uzun cümleler okunabilir gruplara bölünmeli; kelime vurgusu gerçek konuşma
  zamanına bağlanmalı.
- Altyazı stili sahnedeki güvenli alanı ve platform bindirmelerini hesaba
  katmalı.

---

## 6. Ses analizi — `@remotion/media-utils`

**Durum:** ✅ Uygulandı · **Etki:** Orta · **Paket:** `@remotion/media-utils`

> **Kadraj'da:** `studio/src/lib/audio.ts` WebAudio yerine
> `getAudioData()` kullanıyor; dalga formu tepe noktaları ve süre aynı
> önbellekte tutuluyor. `assetUrl()` ile Tauri dosya kaynakları da çözülüyor.


`studio/src/lib/audio.ts` WebAudio ile dalga formu çıkarıyor; bu iş
`@remotion/media-utils` ile sadeleşebilir:

- `getAudioDurationInSeconds()` → seslendirme süresinden sahne süresi
- `getAudioData()` / `useAudioData()` → genlik verisi
- `visualizeAudio()` / `visualizeAudioWaveform()` → müzik ve konuşma dalgası
- `createSmoothSvgPath()` → dalga formunu SVG'ye çevirme
- `getVideoMetadata()`, `getImageDimensions()` → içe aktarılan medya doğrulama

**Kullanım alanları**

- Seslendirme eklendiğinde sahne süresini otomatik uzatma önerisi
- Timeline'da gerçek dalga formu (şu an ayrı bir analiz katmanı var)
- Müzik ducking eğrisini konuşma genliğinden üretme

---

## 7. Modern medya bileşenleri — `@remotion/media`

**Durum:** ✅ Kısmi (`<Video>` kullanılıyor, `<Audio>` geçişi yok) ·
**Etki:** Yüksek (özellikle ses senkronu) · **Paket:** `@remotion/media`

> **Kadraj'da (13 Aralık 2026):** Studio sahne görselleri artık
> `@remotion/media` `<Video>` ile çiziliyor (`src/videos/studio/ui.tsx`).
> Seslendirme, müzik ve efektler ise hâlâ `remotion` paketindeki `<Audio>`
> (yeni adı `<Html5Audio>`) ile. Yani paket kurulu ve kullanımda; eksik olan
> yalnızca **ses tarafının** taşınması.

Bugün `remotion` paketindeki `<Audio>` (artık `<Html5Audio>` adıyla anılıyor)
ve `<Img>` kullanılıyor. `remotion` paketinin kendi dokümanı yeni işler için
`@remotion/media` bileşenlerini öneriyor.

`@remotion/media` sürümü şunları getiriyor:

- Render sırasında sesi FFmpeg yerine **Mediabunny** ile çıkarır; bu, sesi
  Remotion zaman çizelgesiyle hizalı tutar (AAC kayması riskini azaltır).
- `trimBefore` / `trimAfter` (kare cinsinden, tahribatsız kırpma)
- `loop`, `playbackRate`, `preservePitch`, `toneFrequency`
- `volume` için fonksiyon (kareye göre seviye)
- `premountFor` / `postmountFor` (4.0.495+), `pauseWhenBuffering`
- `<Video>` üzerinde `effects` desteği

**Öne çıkan iki kullanım**

1. **Senkron:** Studio'nun ses zinciri `@remotion/media` `<Audio>` ile
   taşınabilirse dudak/ses kayması ve AAC uç kayması azalır. `volume` callback
   desteklense de doküman artık sayısal `volume` + `interpolate()` öneriyor;
   ducking hesabı taşınırken A/B karşılaştırması şart.
2. **Seslendirmeyi sahneye sığdırma:** Uzun TTS kaydı için
   `playbackRate={1.1} preservePitch` (perde korunur) veya `toneFrequency`
   ile ton değiştirme. Sahneyi uzatmak yerine konuşmayı %5–15 hızlandırmak
   çoğu tanıtım videosunda daha iyi sonuç verir.

**Uygulama notları**

- `preservePitch` 4.0.538+, `toneFrequency` 4.0.357+; ikisi de önizleme ve
  sunucu render'ında çalışır.
- `volume` callback'i hâlâ çalışıyor ancak "önerilmez" olarak işaretli;
  ileride kaldırılırsa `interpolate()` tabanlı sayısal volume'a geçilmeli.
- `effects` `@remotion/effects` destekli bileşenlerde çalışır: `<Img>`,
  `@remotion/media` `<Video>`, `<Solid>`, `<CanvasImage>` gibi. Düz HTML
  içerik `<HtmlInCanvas>` ile sarılmalı.

**Kurulum:**

```bash
npx remotion add @remotion/media
```

---

## 8. Efektler — `@remotion/effects`

**Durum:** ✅ Uygulandı · **Etki:** Yüksek · **Paket:** `@remotion/effects` (4.0.464+)

> **Kadraj'da:** `src/videos/studio/effects.ts` içinde `blur`, `grayscale`,
> `duotone`, `vignette` ve `tint` efektleri var. `EffectImg` görselleri
> etkili çiziyor; `Inspector` sahne başına efekt seçtiriyor. Render hattı
> efekt varsa `gl: "angle"` ve `preferredEffectBackend: "webgl2"` veriyor.


Piksel seviyesinde efektler; `effects` prop'u ile bileşene bağlanır.

```tsx
import { blur } from "@remotion/effects/blur";

<Img src={staticFile("x.png")} effects={[blur({ radius: 40 })]} />;
```

> **Render ayarı:** Efektler WebGL/WebGPU kullanır. Remotion 4.0'da render
> sırasında WebGL varsayılan olarak kapalıdır; `renderMedia()` çağrısına
> `gl: "angle"` (veya `chromiumOptions: { gl: "angle" }`) eklenmelidir.
> Aksi hâlde efektler 2D'ye düşer ya da boş kare üretir. Önizlemede
> backend `preferredEffectBackend: "auto"` ile WebGPU → WebGL2 → 2D sırasıyla
> denenir.

Desteklenen bileşenler: `<Solid>`, `@remotion/media` `<Video>`, `<Img>`,
`<CanvasImage>`, `<AnimatedImage>`, `<Gif>`, Rive ve `@remotion/shapes`
bileşenleri. Diğer HTML içerik `<HtmlInCanvas>` ile sarılabilir.

**Kütüphanedeki efekt aileleri (2026 aralık itibarıyla)**

| Aile | Örnekler |
| --- | --- |
| Renk | `brightness`, `contrast`, `curves`, `duotone`, `exposure`, `levels`, `lut`, `saturation`, `shadowsHighlights`, `tint`, `whiteBalance`, `vibrance`, `thermalVision`, `linearGradient`, `repeatingLinearGradient` |
| Bulanıklık/gölge | `blur`, `lensBlur`, `zoomBlur`, `linearProgressiveBlur`, `radialProgressiveBlur`, `regionBlur`, `dropShadow`, `longShadows`, `glow`, `outline`, `lightTrail` |
| Açığa çıkarma | `evolve`, `tear`, `filmBurn`, `radialWipe`, `irisWipe`, `venetianBlinds` |
| Dönüşüm | `mirror`, `scale`, `tile`, `uvTranslate`, `xyTranslate` |
| Bozulma | `barrelDistortion`, `chromaticAberration`, `magnify`, `fisheye`, `cornerPin`, `pageTurn`, `sphere`, `cylinder`, `wave`, `skew`, `turbulentDisplace` |
| Stilize | `burlap`, `bevelAlpha`, `emboss`, `dotGrid`, `halftone`, `noise`, `paper`, `roughenEdges`, `pixelate`, `scanlines`, `shatter`, `shine`, `vignette` |
| Üretim | `lightning`, `rainFall`, `snowFall`, `fractalNoise`, `contourLines`, `checkerboard`, `gridlines`, `rings`, `waves`, `zigzag`, `lightLeak`, `starburst` |

**Fikirler**

- Şablonlara "film grain", "vignette", "soft blur" seçenekleri
- Görsel yüklenirken blur → netleşme geçişi
- `duotone`/`lut` ile marka renklerine hızlı görsel kimlik
- `lightLeak` + `TransitionSeries.Overlay` ile kesme noktasına ışık sızması
- Efekt parametrelerini sahne bazlı spec alanına taşımak

**Uygulama notları**

- Efektler kare başına işlem yapar; 4K + çok efekt render süresini ciddi
  artırır. `draft` presetinde kapatılmalı.
- `growBounds` (4.0.548+) taşan blur/gölge alanına yer açar; 4.0.549 ile
  kullanılabilir durumda, henüz sahne efektlerine bağlanmadı.
- `<Img>` üzerinde efekt için `effects` prop'u doğrudan çalışır; özel HTML
  için `<HtmlInCanvas>` gerekir.

---

## 9. Premount / postmount

**Durum:** ◻️ Kısmi · **Etki:** Orta · **Paket:** çekirdek

> **Kadraj'da:** Studio sahneleri artık `SceneTransitionSeries` ile çiziliyor;
> eski sahne `Sequence`'larındaki `premountFor={30}` bu refactor sırasında
> kalktı. Seslendirme ve efekt `Sequence`'larında `premountFor` yok; editör
> önizlemesinde `Player` `defaultPremountInSeconds={1.5}` kullanıyor.
> `src/videos/niko/index.tsx` bir ses `Sequence`'ında `premountFor={30}`
> kullanıyor.

- `src/videos/erlik/index.tsx`, `src/videos/_template/index.tsx` ve studio'nun
  ses/müzik `Sequence`'larında `premountFor` yok.
- `remotion.config.ts` içinde `Config.setDefaultPremountInSeconds(2)` zaten
  tanımlı; bu ayar Studio'yu etkiler, Node API'yi etkilemez.

**Öneri**

- Görsel içeren tüm sahnelerde `premountFor={fps}` (1 saniye) kullanmak,
  sahne geçişlerinde boş kare riskini azaltır.
- Sahne sonrası için `postmountFor` ile çıkış animasyonlarının erken
  sökülmesini engellemek.

---

## 10. Hareket eğrileri — `spring()` ve `Easing`

**Durum:** ✅ Kısmi · **Etki:** Yüksek · **Paket:** çekirdek

> **Kadraj'da:** `ui.tsx` içindeki `Reveal` bileşeni `spring({ fps, config: {
> damping: 22, stiffness: 120, mass: 0.9 } })` ile giriş yapıyor; sahnelerde
> 37 yerde kullanılıyor. `transitions.tsx` geçiş zamanlamasında
> `Easing.inOut(Easing.cubic)` kullanıyor. Kalan düz `interpolate()` çağrıları
> için eğri geçişi kademeli olarak sürüyor.

Stüdyo sahnelerinde birçok `interpolate()` çağrısı düz linear çalışıyor.
`Easing.out(Easing.cubic)` veya `spring()` ile girişler belirgin şekilde daha
doğal görünür.

```tsx
import { Easing, interpolate } from "remotion";

const enter = interpolate(frame, [0, 18], [0, 1], {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
  easing: Easing.out(Easing.cubic),
});
```

**Uygulama notları**

- `spring()` aşırı yaylanırsa metin okunmadan hareket eder; `damping` 18–24
  aralığında tutulmalı.
- Aynı sahnede aynı eğri ailesi kullanılmalı; her öğe farklı yaylanmamalı.
- `spring()` kare tabanlıdır; `fps` mutlaka verilmeli.

---

## 11. Render hattı — hız ve kontrol

**Durum:** ✅ Uygulandı · **Etki:** Yüksek

`tools/render-spec.mjs` her render'da şunları yapıyor:

1. `bundle()` ile projeyi paketler (webpack önbelleği açık)
2. `selectComposition()` ile kompozisyonu seçer
3. `renderMedia()` ile H.264 MP4 yazar; ses varsa `separateAudioTo` ile ayırır
4. `normalizeSeparateAudio()` ile sesi PCM → loudnorm → AAC 320k → remux eder
5. Ses yoksa `normalizeLoudness()` doğrudan dosyaya uygulanır

Ayrıca `renderStill()` ile tek kare PNG kapak görseli alınabilir
(`tools/render-still.mjs`, `render_still` Tauri komutu, Render panelinde
"Kapak karesi").

> Remotion 4.0.534+ ile **paylaşımlı bellek yakalama** ve **paralel kodlama**
> varsayılan olarak açık. `renderMedia()` kullandığımız için ek bir şey
> yapmadan bu hız kazanımını alıyoruz; yalnızca bellek sorunu yaşanırsa
> `disallowParallelEncoding: true` verilmeli.

### 11.1 Bundle cache

`bundle({ enableCaching: true })` kullanılıyor; Webpack cache'i açık
(varsayılan). `KADRAJ_BUNDLE_CACHE=0` ile kapatılabilir. Daha ileri seviye
`serveUrl` cache'i (kaynak hash'ine göre `bundle()` tamamen atlamak) henüz
yok: `bundle()` her render'da çalışıyor, ancak cache sayesinde tekrar
paketleme belirgin biçimde hızlandı.

Planlanan:

- `src/`, `public/` ve `package.json` özetine göre cache anahtarı üret
- Cache'i `out/.bundle/<hash>/` altında tut
- Kaynak değişmediyse `bundle()` atla, doğrudan `selectComposition()` çağır
- Cache'i temizleyen bir komut ekle (`npm run render:clean`)

### 11.2 Donanım kodlayıcı

`renderMedia()` içinde `hardwareAcceleration` varsayılanı **`"disable"`**.
`"if-possible"` donanım varsa hızlandırır, yoksa yazılıma düşer.

**Kadraj'da:** `hardwareAcceleration: envFlag("KADRAJ_HW_ACCEL", "if-possible")`;
`gopSize` preset ile 120 (draft) / 250 (balanced, high) veriliyor.

```js
hardwareAcceleration: "if-possible",
gopSize: 250,
```

### 11.2b Renk uzayı — `colorSpace`

Remotion 4.0'da varsayılan `"default"` = **bt601**. Web ve modern oynatıcılar
bt709 bekler; yanlış etiketlenmiş video bazı tarayıcılarda soluk/ kaymış renk
gösterir. Remotion 5.0'da varsayılan `bt709` olacak.

**Kadraj'da:** `renderMedia()` çağrısına `colorSpace: "bt709"` eklendi;
`Root.tsx` `defaultVideoImageFormat="jpeg"` ile uyumlu.

```js
colorSpace: "bt709",
```

Renk dönüşümünün tam doğru olması için `imageFormat: "png"` önerilir; ancak
bu render'ı yavaşlatır. `jpeg` + `bt709` çoğu teslim için yeterlidir.

### 11.2c Ses hattını tek kayıpta tutmak

**Kadraj'da uygulanan akış** (`tools/loudness.mjs` → `normalizeSeparateAudio`):

1. `renderMedia({ separateAudioTo })` videoyu sessiz, sesi ayrı `.m4a` yazar
2. `.m4a` önce **PCM WAV**'a çözülür (senkron için ara format)
3. WAV üzerinde iki geçişli `loudnorm` (kayıpsız ölçüm/düzeltme)
4. Tek seferde **AAC 320k** kodlanır
5. `ffmpeg -c:v copy` ile videoya remux edilir

Herhangi bir adım başarısız olursa özgün ses videoya kopyalanır; render asla
sessiz kalmaz. Geçici `.pcm.tmp.wav`, `.audio.tmp.m4a`, `.mux.tmp.mp4` ve
`.swap.bak` dosyaları temizlenir. `KADRAJ_AUDIO_NORMALIZE=0` normalizasyonu
kapatır ama ayrı sesi yine videoya birleştirir.

### 11.3 Kısmi render

`frameRange: [start, end]` ile "sadece bu sahneyi dışa aktar" özelliği
eklenebilir. `frameRange` verildiğinde ses de o aralığa kırpılır; ses
normalizasyonu bu kırpılmış dosyaya uygulanmalı. 4.0.502+ ile sıralı,
çakışmayan birden çok aralık da verilebilir (`[[0,100],[150,200]]`).

### 11.4 Diğer seçenekler

| Seçenek | Etki |
| --- | --- |
| `imageFormat` | Varsayılan `jpeg` zaten en hızlısı; `remotion.config.ts` Node API'de okunmaz |
| `jpegQuality` | Kalite/boyut dengesi |
| `audioBitrate` | Sunucu render'ında varsayılan **320k**; `loudness.mjs` bunu 192k'ya düşürmemeli |
| `gopSize` | Anahtar kare sıklığı; 250 ile arama/seek iyileşir |
| `onBrowserLog` | Render sırasındaki tarayıcı hatalarını log'a ekler |
| `concurrency` | Varsayılan otomatik; düşürmek bellek sorunlarını çözer |
| `gl: "angle"` | Efekt/WebGL kullanan sahneler için gerekli |
| `openBrowser()` | Chromium'u render'lar arasında yeniden kullanır |
| `metadata` | Başlık, yazar, açıklama gibi MP4 etiketleri |

### 11.5 ✅ Ses yüksekliği normalizasyonu

Uygulandı: `tools/loudness.mjs`.

- İki geçişli `loudnorm`: ölçüm + yeniden kodlama
- Hedef: **-16 LUFS**, **-1.5 dBTP**, LRA 11
- Video `copy` ile korunur, yalnızca ses yeniden kodlanır (hızlı)
- Ses kanalı yoksa, ffmpeg bulunamazsa veya ölçüm başarısızsa render bozulmaz
- `KADRAJ_AUDIO_NORMALIZE=0` ile kapatılır
- `KADRAJ_FFMPEG` ile özel ffmpeg yolu verilir

Ölçüm sonucu (birim testi): -21.8 LUFS → **-16.07 LUFS**; ikinci çalıştırmada
"zaten hedefte" diyerek yeniden kodlamadı. Uçtan uca render testi (18 s,
müzikli, 540×960 taslak): -29.7 LUFS → **-16.01 LUFS**, true peak -3.84 dBTP.
Render panelinde "Ses normalize ediliyor" aşaması görünür.

---

## 12. Sahne küçük resimleri — `renderStill`

**Durum:** ✅ Kapak karesi · ✅ Sahne küçük resimleri · **Etki:** Çok yüksek ·
**Paket:** `@remotion/renderer`

> **Kadraj'da:** `tools/render-still.mjs` `renderStill()` ile tek kare PNG
> üretiyor; Tauri `render_still` komutu bunu `out/` altına yazıyor ve Render
> panelindeki "Kapak karesi" alanından geçerli kare alınabiliyor.
> Sahne küçük resimleri de bağlı: `tools/render-thumbs.mjs` tek bundle içinde
> sahnelerin orta karelerini üretiyor, `render_thumbs` Tauri komutu
> `out/.thumbs/<hash>/` altında önbellekliyor ve `SceneRail` bunları
> `thumbs` prop'u ile gösteriyor. (Bu bölümün eski "henüz bağlı değil" notu
> 13 Aralık 2026 taramasında düzeltildi.)


`SceneRail` şu an yalnızca numara, düzen etiketi ve başlık gösteriyor. Gerçek
küçük resimler editörün algılanan kalitesini en çok artıran tek değişiklik
olabilir.

```js
import { renderStill } from "@remotion/renderer";

await renderStill({
  composition,
  serveUrl,
  output: "thumb.png",
  frame: sceneStartFrame,
});
```

**Uygulama notları**

- Her sahne için ayrı `renderStill` çağrısı yeni bir tarayıcı açabilir; tek
  script içinde `serveUrl` ve `composition` paylaşılmalı.
- Küçük resimler `out/.thumbs/<specHash>/` altında cache'lenmeli; sahne
  içeriği değişince yalnızca o sahne yenilenmeli.
- Tauri tarafında arka planda çalışıp `render-log`/özel event ile ilerleme
  bildirmeli; render'ı bloke etmemeli.
- Alternatif: `renderFrames()` ile birden fazla kareyi tek geçişte almak.

---

## 13. Player API'leri

**Durum:** ✅ Uygulandı · **Etki:** Orta · **Paket:** `@remotion/player`

`studio/src/components/Preview.tsx` şu an `controls={false}`,
`clickToPlay={false}`, `spaceKeyToPlayOrPause={false}` kullanıyor ve sahne
döngüsünü elle yönetiyor.

Kullanılmayan faydalı API'ler:

| API | Kazanç |
| --- | --- |
| `audioContextMode="keep-alive"` (4.0.549+) | Duraklat/devam et gecikmesini azaltır; video editörleri için tasarlandı |
| `preservePitch` (4.0.538+) | `playbackRate` değişince sesin perdesi bozulmaz |
| `inFrame` / `outFrame` | Sahne döngüsünü native yapar; `seekTo` çağrıları azalır |
| `playbackRate` | J/K/L hız kontrolü, 0.5×–2× |
| `errorFallback` | Render hatasında beyaz ekran yerine mesaj |
| `renderLoading` | İlk kare hazırlanırken iskelet |
| `numberOfSharedAudioTags` | Çok sesli sahnelerde tıkanmayı önler (v5'te varsayılan 0 olacak) |
| `moveToBeginningWhenEnded` | Döngü kapalıyken başa dönme |
| `defaultPremountInSeconds` (4.0.535+) | Önizlemede bileşenleri önceden yükleme |

`PlayerRef` tarafında `getCurrentFrame()`, `seekTo()`, `toggle()`,
`setVolume()`, `requestFullscreen()` ve `addEventListener("frameupdate")`
zaten kullanılıyor.

> **Kadraj'da:** `Preview.tsx` artık `audioContextMode="keep-alive"`,
> `numberOfSharedAudioTags={8}`, `playbackRate` + `preservePitch`,
> `defaultPremountInSeconds={1.5}`, `moveToBeginningWhenEnded`, `loop` +
> `inFrame/outFrame` (sahne döngüsü), `renderLoading` ve `errorFallback`
> kullanıyor. Taşıma çubuğunda 0,5× / 1× / 1,5× / 2× hız düğmesi var;
> `preservePitch` hız değişince sesin perdesini korur.

> `audioContextMode` yalnızca **4.0.549** ve sonrasında var. 4.0.547'de
> kullanmak için önce `npx remotion upgrade` gerekir.

---

## 13b. `<HtmlInCanvas>` ve motion blur

**Durum:** 🧪 Kısmi · **Etki:** Orta · **Paket:** `@remotion/motion-blur`,
çekirdek `HtmlInCanvas`

> **Kadraj'da:** `src/videos/studio/index.tsx` spec'te `motionBlur` açıksa
> `@remotion/motion-blur` içindeki `CameraMotionBlur` ile sahne hareket
> bulanıklığı uyguluyor (kare başına 6 örnek). `TransitionSeries.Transition
> motionBlur` yalnızca HtmlInCanvas sunumlarında çalıştığı için geçiş
> bulanıklığı yerine kamera bulanıklığı seçildi. HtmlInCanvas desteklenmediği
> için shader geçişleri güvenli sunumlara düşüyor.


`<HtmlInCanvas>` (4.0.455+) bir DOM ağacını `<canvas>`'a çizip üzerine
Canvas 2D / WebGL / WebGPU ile efekt uygular. Chrome'da kullanılabilir;
Remotion'ın render için indirdiği Chrome sürümü destekler.

`@remotion/motion-blur` (4.0.529+) bunun üzerine gerçek motion blur koyar:

```tsx
import { HtmlInCanvasMotionBlur } from "@remotion/motion-blur";

<HtmlInCanvasMotionBlur width={width} height={height} samples={8} shutterAngle={180}>
  <Sahne />
</HtmlInCanvasMotionBlur>;
```

Geçişlerde daha ucuz ve optimize yol:
`<TransitionSeries.Transition motionBlur={{ samples: 8, shutterAngle: 180 }} />`
(4.0.545+).

**Uyarılar**

- HTML-in-canvas deneysel bir tarayıcı API'si; Chrome sürümleri arasında
  değişebilir.
- Tauri önizlemesi WebView2 üzerinde çalışır; HTML-in-canvas desteği
  garanti değildir. Render sırasında Remotion'ın Chrome'u kullanıldığı için
  çıktı doğru olur, ancak **editör içi önizleme** efektleri göstermeyebilir.
- `samples` arttıkça render maliyeti doğrusal artar; `draft` presetinde
  kapatılmalı.

---

## 14. `calculateMetadata` genişletmesi

**Durum:** ✅ Uygulandı · **Etki:** Düşük · **Paket:** çekirdek

> **Kadraj'da:** `Root.tsx` `defaultCodec="h264"`,
> `defaultVideoImageFormat="jpeg"`, `defaultPixelFormat="yuv420p"`,
> `defaultSampleRate={48000}` döndürüyor.


`src/Root.tsx` yalnızca `durationInFrames`, `fps`, `width`, `height`
döndürüyor. Ek olarak şunlar tanımlanabilir:

```tsx
calculateMetadata={({ props }) => ({
  durationInFrames: studioDuration(props.spec),
  fps: props.spec.fps,
  width: props.spec.width,
  height: props.spec.height,
  defaultCodec: "h264",
  defaultVideoImageFormat: "jpeg",
  defaultPixelFormat: "yuv420p",
  defaultSampleRate: 48000,
})}
```

Kazanç: render seçeneklerinin tek yerde toplanması ve CLI/Studio ile Node API
arasındaki tutarlılık.

---

## 15. `@remotion/fonts` ile font yükleme

**Durum:** ✅ Uygulandı · **Etki:** Düşük · **Paket:** `@remotion/fonts`

> **Kadraj'da:** 17 WOFF2 font `public/fonts/` altında;
> `src/videos/studio/fonts.ts` `loadFont()` ile yüklüyor, `theme.ts` bu modülü
> içe aktarıyor. Eski `@fontsource` CSS importları ve elle `delayRender()`
> bloğu kaldırıldı.


`src/videos/studio/index.tsx` fontları elle `delayRender()` + `document.fonts`
ile bekliyor. `@remotion/fonts` bunu standartlaştırır:

```tsx
import { loadFont } from "@remotion/fonts";

loadFont({
  family: "Newsreader",
  url: staticFile("fonts/Newsreader.woff2"),
  weight: "400",
});
```

**Uygulama notları**

- Mevcut `@fontsource` CSS importları ile çakışmamalı; tek yöntem seçilmeli.
- `loadFont()` çağrısı modül yüklenirken yapılır ve render'ı otomatik bekletir.
- Yerel font dosyaları `public/fonts/` altına taşınmalı.

---

## 16. Tarayıcıda render — `@remotion/web-renderer`

**Durum:** 🧪 Deneysel · **Etki:** Orta · **Paket:** `@remotion/web-renderer`

`renderMediaOnWeb()` WebCodecs ile tarayıcıda MP4/WebM üretir; Node ve ffmpeg
gerekmez. Masaüstü uygulamasında "anlık taslak" için cazip.

**Riskler**

- Codec/dosya boyutu sınırları Node render'ından farklı
- Uzun videolarda bellek tüketimi yüksek
- Tauri webview'inde WebCodecs desteği platforma göre değişir
- Üretim hattı olarak kullanılmamalı; yalnızca önizleme/deneme

---

## 17. Elements ve hazır bileşenler

**Durum:** 🧪 Deneysel · **Etki:** Değişken · **Paket:** `remotion` CLI

`npx remotion elements use <element-url>` hazır başlık, arka plan, grafik ve
altyazı bileşenlerini **kaynak kod olarak** projeye kopyalar. Şablon galerisi
için hızlı bir başlangıç olabilir; kod sahipliği projede kalır.

Diğer bileşenler:

| Paket | Kullanım |
| --- | --- |
| `@remotion/gif` | GIF oynatma |
| `@remotion/lottie` | Lottie animasyonları |
| `@remotion/animated-emoji` | Noto animasyonlu emoji (CC BY 4.0) |
| `@remotion/shapes` | Daire, üçgen, yıldız vb. |
| `@remotion/paths` | SVG path çizim/animasyon; `interpolatePaths()` (4.0.529+) |
| `@remotion/rive` | Rive etkileşimli vektör |
| `@remotion/three` | Three.js / WebGL sahne |
| `@remotion/skia` | Skia çizim |
| `@remotion/mac-cursors` | macOS imleci (4.0.513+); ekran kaydı tarzı demolar |
| `@remotion/motion-blur` | `<HtmlInCanvasMotionBlur>` (4.0.529+) |
| `@remotion/video-matting` | Video arka plan ayırma (4.0.523+, WebGPU) |
| `@remotion/gsap` | GSAP zaman çizelgesini kareye bağlama (4.0.517+) |
| `@remotion/whisper-webgpu` | Yerel Whisper transkripti (4.0.518+) |
| çekirdek `<Freeze>`, `<Loop>`, `<Series>`, `<Track>` | Kare dondurma, döngü, sıralı sahne, Studio zaman çizelgesi satırı |

---

## 18. Bu turda uygulananlar

- ✅ **Sürüm yükseltmesi** — 4.0.547 → **4.0.549**; tüm `@remotion/*` birebir
- ✅ **`@remotion/transitions`** — 15 geçiş, `TransitionSeries`, HtmlInCanvas
  desteklenmezse güvenli fallback
- ✅ **`@remotion/layout-utils`** — `fitText()` ile `SceneTitle`
- ✅ **`@remotion/paths`** — `interpolatePaths()` ile `MorphLine`
- ✅ **`@remotion/shapes`** — stats sahnesinde `Circle`
- ✅ **`@remotion/animated-emoji`** — `SceneEmoji`; 8 emoji için
  `public/emoji/*.webm` + `*.mp4` (CC BY 4.0, `CREDITS.md`)
- ✅ **`@remotion/captions`** — SRT/VTT içe aktarma, TikTok stil altyazı
- ✅ **`@remotion/effects`** — blur, grayscale, duotone, vignette, tint
- ✅ **`@remotion/motion-blur`** — `CameraMotionBlur` (sahne hareketi)
- ✅ **`@remotion/fonts`** — `loadFont()` + `public/fonts/*.woff2`
- ✅ **`@remotion/media-utils`** — `getAudioData()` dalga formu
- ✅ **`@remotion/player`** — canlı ses bağlamı, hız, `inFrame/outFrame`,
  `renderLoading`, `errorFallback`
- ✅ **Render hattı** — bundle cache, `bt709`, `gopSize`, donanım kodlayıcı,
  `metadata`, `onBrowserLog`, `frameRange`, `separateAudioTo`
- ✅ **`renderStill`** — `tools/render-still.mjs` + `render_still` komutu +
  Render panelinde kapak karesi
- ✅ **`calculateMetadata` genişletmesi** — codec/görüntü/piksel/örnekleme
- ✅ **Ses yüksekliği normalizasyonu** — `tools/loudness.mjs`
- ✅ **CREDITS.md** — yazılım, font, emoji ve medya atıf disiplini
- ✅ **AGENTS.md** — determinizm, doğrulama ve kodlama kuralları
- ✅ **docs/teslim-kontrol-listesi.md** — render öncesi/sonrası kontrol listesi

## 19. Argun Badur eğitim paketinden alınanlar

Kaynak: `Remotion-Egitim-Kaynak-Paketi.zip` (12 sayfalık PDF, CLAUDE.md,
SKILL.md, 5 prompt, 9 saniyelik örnek proje; Remotion 4.0.541).

**Alınanlar**

- Ses teslim hedefi: -16 LUFS, güvenli true peak, PCM ara dosya (AAC kayması)
- `CREDITS.txt` benzeri atıf disiplini
- Video kodunda `Math.random`, `Date.now`, `setTimeout`, CSS transition
  yasağı; gerekirse `random()`
- İlk/orta/son kare, ses senkronu ve kenar boşluğu kontrol listesi
- "Çalıştırmadığın şeyi çalıştı gibi sunma" kuralı

**Alınmayanlar**

- `create-video --blank` kurulum akışı ve bulut/Codespaces anlatımı
  (masaüstü Tauri uygulaması için gereksiz)
- Paketteki `package.json` sürümleri (4.0.541; biz 4.0.549 kullanıyoruz)
- Basit örnek kompozisyon (bizim sahne motoru daha gelişmiş)
- Paketin `remotion.config.ts` dosyası bizimkiyle birebir aynı; yeni bir ayar
  getirmiyor

**Doğrulama notu:** Paketteki `Ornek-Video-9sn.mp4` ffprobe ile kontrol
edildi: 1920×1080, 30 fps, 9.000 s, h264, **ses kanalı yok**. Bu yüzden
paketteki "ses tasarımı" iddiası örnek MP4 için geçerli değil; ses listesi
ayrı YouTube eğitimi içindir.

---

## 20. Önerilen uygulama sırası

1. ✅ **P0** — `colorSpace: "bt709"` + `gopSize: 250`
2. ✅ **P0** — `fitText`, `Easing`/`spring`
3. ✅ **P0** — `@remotion/transitions`; HtmlInCanvas fallback'i belgelendi
4. ✅ **P1** — `renderStill` kapak karesi, bundle cache, donanım kodlayıcı
5. ✅ **P1** — Whisper ile otomatik altyazı (`tools/whisper.mjs` + Tauri komutu)
6. ✅ **P1** — `@remotion/effects` + `gl: "angle"` +
   `preferredEffectBackend`
7. ◻️ **P2** — `@remotion/media` ses geçişi; Player API'leri ✅
8. ✅ **P2** — `interpolatePaths()`, `@remotion/fonts`, animasyonlu emoji
9. ◻️ **P3** — video-matting, `<Track>`/`Interactive.create()`, web-renderer /
   Elements / Editor Starter denemeleri

Her adımda:

```bash
npm run verify
npm run app:web:build
```

ekran görüntüsü veya kısa test render'ı ile doğrulanmalı.

---

## 21. Kurulum özeti

```bash
npx remotion add @remotion/transitions @remotion/layout-utils \
  @remotion/fonts @remotion/captions @remotion/media-utils \
  @remotion/media @remotion/effects
```

`npx remotion add`, kurulu Remotion sürümünü algılayıp tüm paketleri aynı
sürümde kurar. Elle `npm i` kullanılacaksa sürümü birebir yazın.

Tüm `@remotion/*` paketleri **aynı sürümde** olmalı. `@remotion/cli`'nın
getirdiği yan ürün paketlere güvenmeyin; kullandığınız her paketi
`package.json`'a açıkça yazın.

---

## 22. İkinci tur: 4.0.510–4.0.549 sürüm yenilikleri

Bu bölüm 9 Aralık 2026'da GitHub sürüm notları, resmî dokümanlar ve
`llms.txt` taranarak eklendi. Projede artık **4.0.549** kurulu; 4.0.548 ve
4.0.549'daki öne çıkan üç yenilik (`growBounds`, `audioContextMode`,
`repeatingLinearGradient`) kullanılabilir durumda.

| Sürüm | Yenilik | Kadraj için anlamı |
| --- | --- | --- |
| 4.0.517 | `@remotion/gsap` | GSAP zaman çizelgesini kareye bağlar |
| 4.0.518 | `@remotion/whisper-webgpu` | Yerel transkript; altyazı üretimi |
| 4.0.523 | `@remotion/video-matting` | Video arka planı ayırma |
| 4.0.526 | `lut()` | Inline Cube renk dönüşümü |
| 4.0.528 | Bileşenlerde `playbackRate`, `premountFor` | Daha fazla bileşen zamanlanabilir |
| 4.0.529 | `@remotion/motion-blur`, `interpolatePaths()` | Gerçek motion blur, SVG morph |
| 4.0.530 | `<Sequence>` ve bileşenlerde `loop` | Döngüsel arka planlar |
| 4.0.534 | Paylaşımlı bellek yakalama + paralel kodlama | Render hızı |
| 4.0.535 | Studio'da varsayılan 2 sn premount | Bizde zaten açık |
| 4.0.536 | `<Track>`, `Interactive.create()`, `setSequenceActivityLimit()` | Studio zaman çizelgesi |
| 4.0.537 | `sphere()`, `cylinder()`, `pageTurn()`, `fractalNoise()`, `turbulentDisplace()` | Efekt kütüphanesi büyüdü |
| 4.0.538 | `preservePitch` | Hız değişiminde perde korunur |
| 4.0.539 | `curves()`, `shatter()` | Renk eğrileri, 3B parçalanma |
| 4.0.540 | Her efekte WebGPU sürümü, `preferredEffectBackend` | Efekt hızı/uyumluluğu |
| 4.0.543 | `chromiumOptions.flags`, ses seviye ölçerleri | Render hata ayıklama |
| 4.0.545 | `TransitionSeries` içinde `motionBlur` | Geçişlerde blur |
| 4.0.546 | `npx remotion whisper` | Terminalden transkript |
| 4.0.547 | `remotion elements add-library` | Element kütüphanesi kaydı |
| 4.0.548 | `growBounds`, `--output`, `--browser-args` | Taşan efekt alanı, CLI |
| 4.0.549 | `audioContextMode`, `repeatingLinearGradient()` | Player ses gecikmesi |

### 22.1 Motion blur ve `<HtmlInCanvas>` — ayrıntı

`@remotion/motion-blur` (4.0.529+) iki yol sunar:

1. **Geçişlerde optimize yol** — `<TransitionSeries.Transition motionBlur={...}>`
   (4.0.545+). Yalnızca geçiş süresince örnekleme yapar; en ucuz seçenek.
2. **Rastgele içerikte** — `<HtmlInCanvasMotionBlur width height samples
   shutterAngle>`; DOM'u canvas'a çizip önceki/sonraki kareleri karıştırır.

```tsx
import { HtmlInCanvasMotionBlur } from "@remotion/motion-blur";

<HtmlInCanvasMotionBlur
  width={1080}
  height={1920}
  samples={8}
  shutterAngle={180}
>
  <Sahne />
</HtmlInCanvasMotionBlur>;
```

- `shutterAngle={180}` sinema standardıdır (1/48 sn); `360` daha yoğun blur.
- `samples` maliyeti doğrusal artırır. 4-8 örnek çoğu sahne için yeterli.

> **Kadraj'da:** `TransitionSeries.Transition` üzerindeki `motionBlur` yalnızca
> HtmlInCanvas sunumlarında çalıştığı için geçiş bulanıklığı yerine
> `CameraMotionBlur` (samples 6, shutterAngle 180) kullanılıyor; spec'te
> `motionBlur` açıkken tüm sahne içeriğini sarıyor. `isHtmlInCanvasSupported()`
> `false` iken shader geçişleri güvenli sunumlara düşüyor.
- 4.0.533+ iç içe HTML-in-canvas desteklenir;
  `HtmlInCanvas.isNestingSupported()` ile kontrol edilebilir.
- 4.0.548 `growBounds` taşan blur/gölge için çizim alanını büyütür; bizim
  sürümde **yok**.
- Windows'ta Remotion Studio/Chrome render'ı HTML-in-canvas'ı destekler, ancak
  Tauri'nin WebView2 önizlemesinde destek garanti değildir. Editör içi
  önizleme ile MP4 çıktısı farklı görünebilir; bu yüzden özellik varsayılan
  kapalı ve "yüksek kalite" presetinde sunulmalı.

### 22.2 `@remotion/video-matting` — arka plan ayırma

**Durum:** 🧪 Deneysel · **Paket:** `@remotion/video-matting` (4.0.523+)

Bir videoyu **opak ana katman** ve **saydam ön plan** olarak ikiye ayırır
(kişi/nesne arka plandan ayrılır). WebGPU kullanır; model indirmesi gerekir
(varsayılan `modnet`). Node.js tarafında `@mediabunny/server` kaydı ile
çalışır.

```ts
import { registerMediabunnyServer } from "@mediabunny/server";
import { canUseVideoMatting, separateVideoLayers } from "@remotion/video-matting";

registerMediabunnyServer();
const support = await canUseVideoMatting({ model: "modnet" });
if (support.supported) {
  const { base, foreground } = await separateVideoLayers({
    src: "konusmaci.mp4",
    model: "modnet",
  });
  // base: opak arka plan + konu, foreground: saydam ön plan
  await base.dispose();
  await foreground.dispose();
}
```

**Kadraj için fikirler**

- Konuşmacıyı arka plandan ayırıp marka rengi/dinamik arka plan koymak
- Metni konuşmacının **arkasına** yerleştirmek (başlık önde, kişi ortada)
- Arka planı bulanıklaştırıp ön planı net bırakmak

**Uyarılar**

- GPU şart; zayıf makinelerde saatler sürebilir. Model indirmesi ilk
  kullanımda internet gerektirir.
- Çıktı WebM (VP9 + alfa); tarayıcı ve ffmpeg uyumluluğu ayrıca test
  edilmeli. AAC/MP4 teslim zincirine doğrudan girmez.
- Bu bir "arka planı kaldır" sihirbazı değil; saç kenarları ve hızlı hareket
  için manuel düzeltme gerekebilir.
- Lisans: Remotion License + modelin kendi lisansı (`modnet` vb.) kontrol
  edilmeli; `CREDITS.md`'ye model satırı eklenmeli.

### 22.3 `@remotion/gsap` — GSAP zaman çizelgesi

**Durum:** ◻️ Aday · **Paket:** `@remotion/gsap` (4.0.517+), MIT

GSAP normalde kendi saatinde ilerler; bu paket **duraklatılmış** bir GSAP
zaman çizelgesi kurup her karede `seek()` eder. Böylece önizleme, kaydırma ve
render deterministik kalır.

```tsx
import { useGsapTimeline } from "@remotion/gsap";
import { AbsoluteFill } from "remotion";

export const Sahne = () => {
  const scope = useGsapTimeline<HTMLDivElement>(({ timeline, selector }) => {
    timeline.fromTo(
      selector(".kart"),
      { y: 80, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6 },
    );
  });

  return (
    <AbsoluteFill ref={scope}>
      <div className="kart">...</div>
    </AbsoluteFill>
  );
};
```

Bizim sahne motoru zaten `interpolate`/`spring` ile kare tabanlı. GSAP'e
geçmek zorunlu değil; yalnızca mevcut bir GSAP animasyonunu taşırken işe
yarar. `gsap` ayrı bir peer dependency'dir ve kendi lisansına tabidir.

### 22.4 `@remotion/whisper-webgpu` + `npx remotion whisper`

**Durum:** ✅ Uygulandı (yerel whisper.cpp) · **Paket:**
`@remotion/install-whisper-cpp`

Sesi **yerel** olarak (buluta göndermeden) zaman kodlu metne çevirir;
Transformers.js + WebGPU kullanır. Çıktı doğrudan `Caption[]`'a dönüşür, yani
`@remotion/captions` ile altyazı sahnesine bağlanabilir.

```bash
npx remotion whisper transcribe konusma.wav --language tr --output captions.json
npx remotion whisper install small
npx remotion whisper ls
```

```ts
const { captions } = toCaptions({ whisperWebGpuOutput: transcription });
```

> **Kadraj'da:** `tools/whisper.mjs` whisper.cpp ikilisini ve modelleri
> `.cache/whisper/` altına indirir (`KADRAJ_WHISPER_DIR` ile değiştirilebilir).
> `transcribe_voiceovers` Tauri komutu seslendirmeleri sırayla çözer; kelime
> token'ları `studio/src/lib/whisper.ts` içinde okunabilir satırlara birleşir ve
> `startFrame` / `trimStart` / `playFrames` ile zaman çizelgesine kaydırılır.
> Türkçe için çok dilli `tiny`, `base`, `small`, `medium` ve
> `large-v3-turbo` modelleri sunulur; `.en` modelleri kullanılmaz.

**Kadraj için fikirler**

- Seslendirme kaydından **gerçek transkript** ile altyazı üretmek
- Sahneleri konuşma zamanlarına göre otomatik hizalamak
- Uzun videolarda "burada ne söyleniyor" araması

**Uyarılar**

- Model indirmesi gerekir (`tiny`, `base`, `small`, `medium`); Türkçe için
  çok dilli model (`small`, `medium`) seçilmeli, `.en` modelleri değil.
- WebGPU yoksa CPU'ya düşer ve yavaşlar; ilk transkript dakikalar sürebilir.
- Altyazı **yalnızca gerçek transkriptten** üretilmeli; model çıktısı
  düzeltilmeden yayına verilmemeli (AGENTS.md kuralı).
- Model dosyaları `remotion.media` aynasından iner; kurumsal ağda engel
  olabilir.

### 22.5 `interpolatePaths()` — SVG morph

**Durum:** ✅ Uygulandı · **Paket:** `@remotion/paths` (4.0.529+)

> **Kadraj'da:** `ui.tsx` içindeki `MorphLine` bileşeni `interpolatePaths()`
> ile intro sahnesinde SVG çizgisini morph ediyor.

`interpolate()` ile aynı `inputRange`/`easing`/`extrapolate` davranışını
kullanarak **birden çok SVG path** arasında geçiş yapar.

```tsx
import { interpolatePaths } from "@remotion/paths";
import { Easing, useCurrentFrame } from "remotion";

const frame = useCurrentFrame();
const d = interpolatePaths(
  frame,
  [0, 30, 60],
  ["M 40 40 L 260 40 L 150 260 Z", "M 40 150 L 150 40 L 260 150 Z", "M 40 260 L 150 40 L 260 260 Z"],
  { easing: Easing.bezier(0.42, 0, 0.58, 1), extrapolateLeft: "clamp", extrapolateRight: "clamp" },
);
```

- Alt path'lerin move/close komutları normalize edildikten sonra eşleşmeli.
- Eğri → çizgi geçişi kademeli düzleşir.
- Logo/ikon morph, alt çizgi çizimi, grafik vurguları için uygun.
- `@remotion/paths` zaten `@remotion/cli` yan ürünü olarak `node_modules`'da
  görünse de `package.json`'a açıkça eklenmeli.

### 22.6 `Interactive.create()`, `<Track>` ve Studio zaman çizelgesi

**Durum:** ◻️ Aday · **Paket:** çekirdek `remotion` (4.0.536+)

- **`<Track name="Sahneler">`** alt öğeleri Remotion Studio zaman
  çizelgesinde **tek satırda** gösterir. DOM üretmez, render'ı değiştirmez.
  Aynı satırdaki klipler çakışamaz; çakışma hata verir. `<Series>` ve
  `<TransitionSeries>` otomatik olarak `<Track>` davranışı kazanır.
- **`Interactive.create({ Component, schema })`** özel bir React bileşenini
  zamanlama prop'ları (`from`, `durationInFrames`, `trimBefore`, `premountFor`
  vb.) ve Studio'da düzenlenebilir kontrollerle sarar.
- **`Config.setSequenceActivityLimit(n)`** Studio'nun gizli sahneleri keşfini
  sınırlar; varsayılan `Infinity`. Çok sahneli şablonlarda Studio'yu
  hızlandırır, **render'ı etkilemez**. `0` keşfi kapatır.

Bizim editörümüz Remotion Studio'yu kullanmadığı için `<Track>` ve
`Interactive.create()` doğrudan arayüze girmez. Ancak:

- Geliştirici önizlemesinde Studio kullanılıyorsa `<Track>` okunabilirliği
  artırır.
- `Interactive.create()` ile sarılan sahne bileşenleri ileride bir "Remotion
  Studio tabanlı şablon düzenleyici" senaryosunda yeniden kullanılabilir.
- `setSequenceActivityLimit(20)` `remotion.config.ts`'ye eklenebilir; riski
  yok, yalnızca Studio performansı.

### 22.7 `@remotion/effects` büyümesi ve `preferredEffectBackend`

4.0.526–4.0.549 arasında eklenenler:

- `lut()` (inline Cube renk dönüşümü), `curves()` (grafik renk eğrileri)
- `sphere()`, `cylinder()` (3B projeksiyon), `pageTurn()` (sayfa çevirme)
- `fractalNoise()`, `turbulentDisplace()` (prosedürel doku/bozulma)
- `shatter()` (3B parçalanma)
- `repeatingLinearGradient()` (4.0.549)
- Her efektin **WebGPU sürümü** (4.0.540)

**`preferredEffectBackend`** (4.0.540+): `renderMedia()` ve CLI için
`"auto" | "webgpu" | "webgl2" | "2d"`. Varsayılan `auto` sırayla WebGPU →
WebGL2 → 2D dener; hiçbiri yoksa render hata verir.

```js
await renderMedia({
  // ...
  gl: "angle",                    // 4.0'da WebGL/WebGPU'yu açar
  preferredEffectBackend: "auto",
});
```

Not: `preferredEffectBackend` **hangi uygulamanın** seçileceğini belirler;
WebGL/WebGPU'nun açık olması yine `gl: "angle"` (veya
`Config.setChromiumOpenGlRenderer("angle")`) gerektirir. Windows'ta yazılım
fallback'i (`swangle`) yavaş olabilir; efektli render'ları `draft` presetinde
kapatmak doğru strateji.

### 22.8 Zamanlama prop'ları: `loop`, `playbackRate`, `premountFor`

- 4.0.528: `playbackRate` ve `premountFor` birçok bileşene eklendi; iç içe
  kullanılabilir.
- 4.0.530: `loop` birçok bileşene eklendi. **Küçük kırıcı değişiklik:**
  `durationInFrames` artık `playbackRate`'ten **önce** uygulanır; yani
  `durationInFrames` kaynak kare sayısıdır ve sequence parent'ta
  `durationInFrames / playbackRate` kare yer kaplar.
  `durationInFrames={60} playbackRate={2}` → 60 kaynak karesi, parent'ta
  30 kare. Mevcut hesaplarımız `playbackRate` kullanmıyorsa etkilenmez.
- 4.0.535: Remotion Studio'da varsayılan premount **2 saniye** oldu. Bizim
  `remotion.config.ts` zaten `Config.setDefaultPremountInSeconds(2)` diyor;
  davranış aynı.
- `premountFor` artık `<Sequence>` dışında `<Img>`, `<Video>`, `<Audio>`,
  `<HtmlInCanvas>`, `<Gif>`, `<Lottie>` gibi bileşenlerde de kullanılabilir.
  Sahne geçişlerinde boş kare riskini azaltır.

### 22.9 `@remotion/media`, Mediabunny ve deprecated paketler

- `@remotion/media` `<Video>`/`<Audio>` **Mediabunny + WebCodecs** tabanlıdır;
  kare hassas render ve hızlı medya çıkarımı için önerilen etiketlerdir.
- `remotion` paketindeki eski `<Video>`/`<Audio>` artık `<Html5Video>` /
  `<Html5Audio>` adıyla anılıyor. Bizim `src/videos/*` kodu hâlâ eski
  `<Audio>` etiketini kullanıyor; davranış aynı, ancak yeni kodda
  `@remotion/media` tercih edilmeli.
- `@remotion/media-parser` ve `@remotion/webcodecs` **deprecated**; yerine
  Mediabunny. Remotion 5.0'da bu iki paket yayımlanmayacak.
- `@remotion/whisper-web` de yerini `@remotion/whisper-webgpu`'ya bıraktı.
- `preservePitch` (4.0.538+) `playbackRate` ile birlikte perdeyi korur;
  `toneFrequency` ise tonu bilinçli değiştirir.
- `@remotion/media` sesi Mediabunny ile çıkardığı için AAC uç kayması
  riskini azaltır; ancak mevcut ducking/volume callback zinciri taşınmadan
  önce A/B testi şart.

**Kurulum:**

```bash
npx remotion add @remotion/media @remotion/media-utils
```

### 22.10 Render hattı: paylaşımlı bellek, paralel kodlama, Chrome bayrakları

- **Paralel kodlama** (4.0.534+) varsayılan açık: Chromium sonraki kareleri
  çizerken FFmpeg önceki kareleri kodlar. Bellek yetmezse
  `disallowParallelEncoding: true`.
- **Paylaşımlı bellek yakalama** (4.0.534+) yalnızca macOS Apple Silicon,
  Linux (glibc 2.35+) ve Amazon Linux ARM64'te çalışır. **Windows ve Intel
  Mac'te kullanılmaz**; oralarda JPEG/PNG ekran görüntüsü yoluna düşer.
  Yani Windows'ta bu özellikten hız beklenmemeli.
- **`chromiumOptions.flags`** (4.0.543+): Chrome bayraklarını geçersiz kılar.
  Yalnızca gerekliyse kullanılmalı; yanlış bayrak render'ı kırar.
- **`preferredEffectBackend`** (4.0.540+): efekt uygulamasını seçer.
- **`separateAudioTo`** (4.0.123+): sesi ayrı dosyaya yazar; ses yoksa bile
  sessiz dosya üretir. Mutlak yol verilmeli.
- **`forSeamlessAacConcatenation`**: AAC parçalarını sorunsuz birleştirmek
  için sesi AAC kare sınırına kırpar; parçalı/distributed render'da gerekir.
- **`enforceAudioTrack`**: ses yoksa sessiz kanal ekler; birleştirilecek
  parçalarda `true` olmalı.
- **`sampleRate`**: varsayılan 48000 Hz; kaynak sesle eşleşmezse yeniden
  örnekleme artefaktı olur.
- **`metadata`**: MP4 başlık/yazar/açıklama etiketleri.
- **`openBrowser()`**: Chromium'u render'lar arasında yeniden kullanır.
- **`--output` ve `--browser-args`** CLI seçenekleri 4.0.548'de geldi; bizim
  sürümde yok.

### 22.11 CLI ve yapılandırma yenilikleri

| Komut / API | Sürüm | Ne yapar |
| --- | --- | --- |
| `npx remotion add <paket>` | 4.0.368+ | Kurulu Remotion sürümüyle **birebir aynı** sürümü kurar; `mediabunny`, `zod`, `@huggingface/transformers` gibi yardımcıları da doğru sürümle ekler |
| `npx remotion whisper ...` | 4.0.546+ | Transkript, model indirme/listeleme/silme |
| `npx remotion elements add-library` | 4.0.547+ | Element kütüphanesini Studio'ya kaydeder |
| `npx remotion upgrade` | — | Tüm `remotion`/`@remotion/*` paketlerini eşitler |
| `Config.setSequenceActivityLimit()` | 4.0.536+ | Studio sahne keşfini sınırlar |
| `Config.setChromiumOpenGlRenderer()` | uzun süredir | WebGL/WebGPU backend'i |
| `--preferred-effect-backend` | 4.0.540+ | Efekt backend'i |
| `--browser-args` | 4.0.548+ | Chrome başlatma argümanları |

> **Sürüm disiplini:** `npx remotion add` kullanmak, elle `npm i
> @remotion/x@4.0.547` yazmaktan daha güvenlidir; yanlış sürüm karışmasını
> önler. Kullanılan her paket yine `package.json`'da açıkça görünmelidir.

### 22.12 Ekosistem: Elements, Editor Starter, Timeline

- **Elements** (4.0.506+): başlık, arka plan, grafik, altyazı stili gibi
  hazır bileşenler. Kurulunca **kaynak kodu projeye kopyalanır**; kodu
  sahiplenir, yeniden biçimlendirirsiniz. Her kütüphanenin kendi lisansı
  vardır; `CREDITS.md`'ye eklenmeli.
- **Editor Starter**: zaman çizelgesi, canvas, font seçici, varlık yükleme
  içeren **ücretli** şablon. Bizim Tauri editörümüz zaten var; satın almak
  yalnızca ileride Remotion tabanlı bir düzenleyici yazılırsa anlamlı.
- **Remotion Timeline** (`<Timeline>`): Player ile çalışan, çoklu track,
  sürükle-bırak, zoom içeren **ücretli** zaman çizelgesi bileşeni. Kendi
  editör arayüzümüz olduğu için doğrudan kullanılmaz.
- **Remotion Studio'ya özel** sekmeler, pre-compose, ses seviye ölçerleri,
  timeline önizlemeleri bizim özel arayüzümüzde **yoktur**; bunları
  kopyalamak ayrı bir geliştirme işidir.

---

## 23. Remotion 5.0'a geçiş notları

> 5.0 henüz yayımlanmadı (Aralık 2026 itibarıyla en son 4.0.549). Aşağıdakiler
> resmî "5.0 migration" rehberinden derlendi; 5.0 çıktığında uygulanacak
> kontrol listesidir.

### 23.1 4.0.547 → 4.0.549 (yapıldı)

```bash
npx remotion upgrade
npm run verify
npm run app:web:build
```

Yükseltme tamamlandı; `audioContextMode="keep-alive"`, `growBounds`,
`repeatingLinearGradient()`, `--output`, `--browser-args` kullanılabilir.
Kırıcı değişiklik görülmedi; şablon çıktısı kısa test render'ı ve
`still` kareleriyle doğrulandı.

### 23.2 5.0'da zorunlu değişiklikler

| Konu | 5.0 davranışı | Bizde durum |
| --- | --- | --- |
| Lisans anahtarı | Render API'lerine ve config'e lisans anahtarı; ücretsiz kullanımda `"free-license"` | Eklenecek |
| Telemetri | Company License müşterileri için zorunlu | Lisans durumuna göre |
| WebGL/WebGPU | Varsayılan `angle`, GPU yoksa `swangle` | `gl` seçeneği kaldırılabilir |
| Bilinmeyen CLI bayrağı | Hata verip çıkar | Script'ler gözden geçirilmeli |
| `selectComposition()` / `getCompositions()` | `inputProps` zorunlu | ✅ Zaten geçiyoruz |
| Geçersiz prop | Render'ı durdurur | ✅ Prop'lar tipli |
| `bundle()` / `getCompositions()` | Seçenek nesnesi | ✅ `bundle({...})` |
| Renk uzayı | Varsayılan `bt709` | ✅/aynı sonuç |
| `@remotion/google-fonts` | `weights` ve `subsets` zorunlu | ✅ Erlik'te veriliyor |
| `fitText()` | 0 genişlikte hata verir | Kullanılırsa kontrol |
| Premount | Varsayılan 2 sn | ✅ Config'te açık |
| Player ses etiketleri | Varsayılan paylaşımlı etiket yok | Preview test edilmeli |
| Kaldırılan paketler | `media-parser`, `webcodecs`, `light-leaks`, `starburst`, `enable-scss`, `whisper-web` | ✅ Hiçbiri doğrudan bağımlılık değil |
| AAC uzantısı | `.mpg`/`.mpeg` kabul edilmez | Etkilenmiyor |

**Kritik olmayan ama planlanması gerekenler**

- `visualizeAudio()` çıktısı değişecek; dalga formu kodu kullanılırsa
  görsel doğrulama gerekir.
- `measureSpring()` artık `from`/`to` almıyor.
- `TransitionSeries` `layout="none"` desteklemiyor.
- Path örnekleme yol sonunda `null` döner; `getTangentAtLength()` yay
  üzerinde hareket yönünü verir.
- Lambda'da `overwrite` varsayılanı `true`, x264 preset varsayılanı
  `veryfast`, `diskSizeInMb` varsayılanı 10240.

### 23.3 5.0 lisans değişiklikleri

- Eşik "4 veya daha fazla **kişi**" olarak netleşiyor; **yükleniciler,
  freelancer'lar ve kurucular** da sayıya dahil.
- Automators müşterileri render sayısını **raporlamak** zorunda (telemetri
  veya alternatif).
- Creators planında aylık minimum 100 $ kaldırıldı; 25 $/ay'dan başlıyor.
- Still render'lar ücretsiz.

---

## 24. Lisans — Aralık 2026 koşulları

Kaynak: <https://www.remotion.dev/docs/license/pricing>

| Kullanım | Koşul |
| --- | --- |
| Birey (ticari dahil) | **Ücretsiz** |
| 3 kişiye kadar şirket | **Ücretsiz** |
| Kâr amacı gütmeyen kuruluş | **Ücretsiz** (bazı kamu/eğitim kurumları yazılı izin ister) |
| 4+ kişilik şirket — otomasyon / video editörü / Player gömme | **Automators**: render başına 0,01 $, 1000'lik dilimlerde (10 $), aylık en az 100 $ |
| 4+ kişilik şirket — düşük hacimli manuel üretim | **Creators**: kullanıcı başına 25 $/ay |
| Kurumsal | **Enterprise**: aylık 500 $'dan başlar; özel destek, Editor Starter |

**Kadraj açısından:** Kadraj bir video editörü olarak dağıtılıyorsa ve geliştiren
ekip 4 veya daha fazla kişiyse, ücretsiz lisans yerine **Remotion for
Automators** kapsamına girme olasılığı yüksektir. Dağıtımdan önce
<https://www.remotion.dev/license/quiz> ile doğrulanmalı; `CREDITS.md`'deki
not buna göre güncellenmelidir. Still render'lar 4.0.548+ ile ücretsizdir.

---

## 25. Kaynaklar

- Remotion dokümanları: https://www.remotion.dev/docs/
- Sürüm notları: https://github.com/remotion-dev/remotion/releases
- Geçişler: https://www.remotion.dev/docs/transitions
- Layout utils: https://www.remotion.dev/docs/layout-utils
- Captions: https://www.remotion.dev/docs/captions
- Media utils: https://www.remotion.dev/docs/media-utils
- Effects: https://www.remotion.dev/docs/effects
- Motion blur: https://www.remotion.dev/docs/motion-blur
- HTML-in-canvas: https://www.remotion.dev/docs/html-in-canvas
- Video matting: https://www.remotion.dev/docs/video-matting
- GSAP: https://www.remotion.dev/docs/gsap
- Whisper: https://www.remotion.dev/docs/whisper-webgpu
- Whisper CLI: https://www.remotion.dev/docs/cli/whisper
- `interpolatePaths()`: https://www.remotion.dev/docs/paths/interpolate-paths
- `Interactive.create()`: https://www.remotion.dev/docs/interactive-create
- `<Track>`: https://www.remotion.dev/docs/track
- Mediabunny: https://www.remotion.dev/docs/mediabunny
- Render seçenekleri: https://www.remotion.dev/docs/renderer/render-media
- Paylaşımlı bellek: https://www.remotion.dev/docs/shared-memory-capture
- Paralel kodlama: https://www.remotion.dev/docs/parallel-encoding
- Player API: https://www.remotion.dev/docs/player/player
- `npx remotion add`: https://www.remotion.dev/docs/cli/add
- Fontlar: https://www.remotion.dev/docs/fonts
- Lisans: https://www.remotion.dev/docs/license/pricing
- 5.0 geçiş: https://www.remotion.dev/docs/5-0-migration
- Resmî agent skills: https://www.remotion.dev/docs/ai/skills

---

## 26. Üçüncü tur — 13 Aralık 2026: kullanılmayan fırsatların tam envanteri

Bu bölüm, `remotion-dev/remotion` deposunun `packages/` dizini, npm kayıt
defteri, resmî dokümanlar (`llms.txt` ve `.md` sayfaları) ve GitHub sürüm
notları taranarak eklendi. Amaç: Kadraj'da **hiç kullanılmayan** veya **eksik
kullanılan** API'leri tek yerde, somut dosya ve kod önerileriyle toplamak.

**Metod**

- npm `latest`: **4.0.549** (7 Aralık 2026). Yeni kararlı sürüm yok.
- npm `alpha`: **4.1.0-alpha12** (5.0 öncesi hazırlık).
- `packages/` altında 100'den fazla dizin tarandı; bunlardan 25'i yayımlanmış
  ve Kadraj için anlamlı.
- Her paket için npm `version`/`description`, mümkünse kaynak (`src/index.ts`,
  `types.ts`) ve resmî doküman okundu. Doğrulanamayan ayrıntı yazılmadı.

### 26.0 Bu turda düzeltilen eski notlar

| Yer | Eski not | Gerçek durum |
| --- | --- | --- |
| Bölüm 12 | Sahne küçük resimleri bağlı değil | `tools/render-thumbs.mjs` + `render_thumbs` + `SceneRail` ile **bağlı** |
| Bölüm 7 | `@remotion/media` yalnızca aday | `<Video>` studio sahnelerinde **kullanılıyor**; `<Audio>` geçişi eksik |
| Bölüm 20 | Whisper ◻️ | Whisper **tamam** (Faz 10) |
| Bölüm 22.10 | `--output`/`--browser-args` yok | 4.0.549 kurulu olduğu için **var** |

### 26.1 Özet: hiç kullanılmayan yayımlanmış paketler

| Paket | Ne verir | Kadraj'daki karşılığı | Öncelik | Emek |
| --- | --- | --- | --- | --- |
| `@remotion/animation-utils` | `makeTransform()`, `interpolateStyles()` | `ui.tsx`/`scenes.tsx` transform string'leri | **P1** | Düşük |
| `@remotion/sfx` | 32 hazır ses efekti URL'si | Geçiş/UI sesleri; Erlik'te yerel whoosh/click var | **P1** | Çok düşük |
| `@remotion/rough-notation` | `Circle`, `Highlight`, `Underline`, `Box`, `Bracket`, `CrossedOff`, `StrikeThrough` | Eğitim/explainer vurguları | **P1** | Düşük |
| `@remotion/rounded-text-box` | TikTok tarzı çok satırlı yuvarlak SVG kutu | `captions.tsx` arka planı | P2 | Düşük |
| `@remotion/noise` | `noise2D/3D/4D` (deterministik) | Organik arka plan, kamera sallanması | P2 | Düşük |
| `@remotion/preload` | `preloadVideo/Audio/Font/Image` | Player önizleme takılmaları | P2 | Düşük |
| `prefetch()` (çekirdek) | Asset'i blob/base64 olarak önden çeker | Player geçişleri | P2 | Düşük |
| `<Thumbnail>` (`@remotion/player`) | Tek kareyi React bileşeni olarak gösterir | Sahne rayı / şablon kartı kapağı | P2 | Düşük |
| `@remotion/elevenlabs` | ElevenLabs STT çıktısı → `Caption[]` | TTS sağlayıcısı ElevenLabs ise | P2 | Düşük |
| `@remotion/openai-whisper` | OpenAI Whisper çıktısı → `Caption[]` | Bulut alternatifi | P3 | Düşük |
| `@remotion/lottie` | Lottie animasyonu | Logo/ikon animasyonları | P2 | Orta |
| `@remotion/gif` | GIF oynatma | Stok GIF'ler | P2 | Düşük |
| `@remotion/three` | React Three Fiber | 3B sahne/logo | P3 | Yüksek |
| `@remotion/skia` | React Native Skia | Yüksek performanslı çizim | P3 | Yüksek |
| `@remotion/rive` | Rive etkileşimli vektör | İnteraktif karakter | P3 | Orta |
| `@remotion/browser-bundler` | Tarayıcıda sanal Remotion projesi derleme | Uygulama içi kod önizleme | P3 🧪 | Yüksek |
| `@remotion/codemods` | OTIO içe aktarma, kod dönüşümleri | Dış zaman çizelgesi alma | P3 🧪 | Orta |
| `@remotion/tailwind` / `-v4` | Tailwind desteği | Studio Tailwind kullanmıyor | — | — |

> **Yayımlanmış ama iç kullanım:** `@remotion/maptiler`,
> `@remotion/svg-3d-engine`, `@remotion/player-a11y`, `@remotion/streaming`
> paketlerinin README'si "internal package, no documentation" diyor. Üretim
> bağımlılığı yapılmamalı; belgelenmemiş API'ler sürümden sürüme değişebilir.

> **Masaüstü için alakasız:** `@remotion/lambda`, `@remotion/cloudrun`,
> `@remotion/vercel` bulut render'ı içindir; Kadraj yerel Tauri uygulaması
> olduğu için kapsam dışı.

### 26.2 `@remotion/animation-utils` — CSS animasyon yardımcıları

**Durum:** ◻️ Kullanılmıyor · **Etki:** Orta · **Emek:** Düşük · **Lisans:** MIT

İki API:

- `makeTransform([...])` → geçerli bir CSS `transform` string'i üretir.
- `interpolateStyles(input, inputRange, outputStylesRange, options?)` →
  `interpolate()` ile aynı `easing`/`extrapolate`/`posterize` seçenekleriyle
  **stil nesnesi** döndürür. Renk, `px`, sayı ve `transform` karışık
  interpolasyon yapabilir.

```tsx
import {
  interpolateStyles,
  makeTransform,
  translateY,
  scale,
} from "@remotion/animation-utils";

const frame = useCurrentFrame();
const style = interpolateStyles(
  frame,
  [0, 20, 60],
  [
    { opacity: 0, transform: makeTransform([translateY(24), scale(0.96)]) },
    { opacity: 1, transform: makeTransform([translateY(0), scale(1)]) },
    { opacity: 1, transform: makeTransform([translateY(0), scale(1)]) },
  ],
  { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
);
```

**Kadraj'a uygulama**

- `src/videos/studio/ui.tsx` içindeki `Reveal` bileşeni şu an `spring()` ile
  ayrı ayrı `opacity`/`transform` üretiyor. `interpolateStyles()` tek çağrıda
  aynı sonucu verir; kod kısalır ve kademeli girişler tek yerden yönetilir.
- `src/videos/erlik/`, `niko/`, `nirengi/`, `argus/` sahnelerindeki elle
  yazılmış `translate(...) scale(...)` string'leri `makeTransform()` ile
  tip güvenli hale gelir.
- **Dikkat:** `interpolateStyles()` çıktısı obje olduğu için her karede yeni
  referans üretir; ağır alt ağaçlarda `useMemo` ile sarmak gerekir.

### 26.3 `@remotion/sfx` — hazır ses efekti kataloğu

**Durum:** ◻️ Kullanılmıyor · **Etki:** Yüksek · **Emek:** Çok düşük ·
**Lisans:** MIT (her sesin kendi lisansı sayfasında)

Paket, **32 ses efektini URL sabiti** olarak verir. Peak seviyesi **-3 dB**'e
normalize edilmiştir.

```tsx
import { whoosh, uiSwitch, pageTurn } from "@remotion/sfx";
import { Audio } from "@remotion/media";

<Audio src={whoosh} volume={0.6} />
```

**Kadraj'a uygulama**

- `src/videos/studio/transitions.tsx` geçişlerine `addSound()` deseniyle
  `whoosh`/`pageTurn` bağlanabilir; `@remotion/transitions` süre hesabını
  bozmadan ses eklenir.
- `src/videos/erlik/index.tsx` zaten yerel `whoosh.wav` ve `click.wav`
  kullanıyor; paket bunların yerine geçebilir.
- UI geri bildirimi için `uiSwitch`, `ding`, `mouseClick` uygun.
- **Kritik:** URL'ler `remotion.media` üzerinden gelir; **çevrimdışı
  çalışmada** render sırasında indirilemezse ses kaybolur. Masaüstü
  uygulaması için dosyaları `public/sfx/` altına kopyalayıp `staticFile()`
  ile kullanmak daha güvenli; `CREDITS.md`'ye satır eklenmeli.

### 26.4 `@remotion/rough-notation` — el çizimi vurgular

**Durum:** ◻️ Kullanılmıyor · **Etki:** Yüksek (eğitim/explainer) ·
**Emek:** Düşük · **Paket sürümü:** 4.0.549

Yedi bileşen: `Circle`, `Highlight`, `Underline`, `StrikeThrough`, `Box`,
`Bracket`, `CrossedOff`. Hepsi `children` + `progress` (0–1) alır; `seed`,
`color`, `strokeWidth`, `padding`, `iterations`, `roughness` gibi stiller
verilebilir. `progress` kareye bağlandığı için deterministiktir.

```tsx
import { Circle, Highlight } from "@remotion/rough-notation";
import { interpolate, useCurrentFrame } from "remotion";

const frame = useCurrentFrame();
const progress = interpolate(frame, [10, 40], [0, 1], {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
});

<Highlight color="#F2C94C" progress={progress}>
  <span>gerçek transkript</span>
</Highlight>
```

**Kadraj'a uygulama**

- Eğitim/ tanıtım sahnelerinde anahtar kelimeyi daire içine almak veya
  altını çizmek, `@remotion/effects` ile yapılan genel efektlerden daha
  okunaklı.
- `src/videos/studio/ui.tsx` içine `Annotate` sarmalayıcısı eklenip sahne
  spec'ine `annotation: "circle" | "underline" | "highlight"` alanı
  konabilir.
- Bileşenler `Interactive` altyapısını kullanır (4.0.536+); render'ı
  etkilemez, yalnızca Studio kontrolleri sağlar.

### 26.5 `@remotion/rounded-text-box` — TikTok altyazı kutusu

**Durum:** ◻️ Kullanılmıyor · **Etki:** Orta · **Emek:** Düşük ·
**Lisans:** MIT · **Sürüm:** 4.0.360+

`createRoundedTextBox({ textMeasurements, textAlign, horizontalPadding,
borderRadius })` çok satırlı metin için **yuvarlatılmış SVG path** üretir.
`textMeasurements`, `@remotion/layout-utils` `measureText()` çıktısıdır.

**Kadraj'a uygulama**

- `src/videos/studio/captions.tsx` şu an tek bir `div` + `borderRadius`
  kullanıyor. Bu, satırlar farklı uzunluktaysa "kutu" hissini bozar.
  `createRoundedTextBox()` ile her satırın kendi yuvarlatılmış arka planı
  çizilir; kelime vurgusu (aktif/konuşulmuş) korunur.
- Ölçüm her karede değil, yalnızca `captions` değişince yapılmalı
  (`useMemo`).
- TikTok tarzı dikey videolar için varsayılan stil olarak sunulabilir.

### 26.6 `@remotion/noise` — deterministik prosedürel hareket

**Durum:** ◻️ Kullanılmıyor · **Etki:** Orta · **Emek:** Düşük · **Lisans:** MIT

`noise2D(seed, x, y)`, `noise3D(seed, x, y, z)`, `noise4D(...)`; çıktı
**-1 ile 1** arası. `remotion`'ın `random(seed)` fonksiyonuyla tohumlanır,
yani aynı kare her render'da aynı sonucu verir. `simplex-noise` bağımlılığı
`npx remotion add` ile doğru sürümde gelir.

```tsx
import { noise3D } from "@remotion/noise";
import { useCurrentFrame } from "remotion";

const frame = useCurrentFrame();
const shake = noise3D("kamera", frame / 20, 0, 0) * 2; // -2..2 px
```

**Kadraj'a uygulama**

- Organik arka plan hareketi (gradyan bulutları, partikül sürüklenmesi).
- Kamera sallanması/el kamerası hissi; `CameraMotionBlur` ile birleşince
  doğal görünür.
- `Math.random()` yasağına uyar; `AGENTS.md` determinizm kuralıyla uyumlu.

### 26.7 `@remotion/preload` ve `prefetch()` — önizleme akıcılığı

**Durum:** ◻️ Kullanılmıyor · **Etki:** Orta · **Emek:** Düşük · **Lisans:** MIT

- `preloadVideo/Audio/Font/Image(url)` → tarayıcı önbelleğine alır; render'ı
  etkilemez, Player/Studio oynatmasını hızlandırır.
- `prefetch(src, { method: "blob-url" | "base64", onProgress })` →
  çekirdek API; `waitUntilDone()` ve `free()` döner.
- Fark: `preload` tarayıcının kendi önbelleğini kullanır; `prefetch` asset'i
  belleğe alır ve Blob URL üretir. Safari'de ses kesilirse `base64` önerilir.

**Kadraj'a uygulama**

- `studio/src/components/Preview.tsx` sahne döngüsünde `inFrame/outFrame`
  kullanıyor; sahne geçişinde video/audio ilk karede yüklenmeye çalışıyor.
  Proje açılınca ilk 2–3 sahnenin medyasını `preloadVideo/preloadAudio` ile
  önden almak takılmayı azaltır.
- `src/videos/studio/fonts.ts` zaten `loadFont()` kullanıyor; ek fontlar için
  `preloadFont()` gerekmez.
- Büyük projelerde `prefetch()` + `free()` ile bellek yönetimi yapılmalı;
  aksi hâlde RAM şişer.

### 26.8 `@remotion/player` `<Thumbnail>` — bileşen olarak tek kare

**Durum:** ◻️ Kullanılmıyor · **Etki:** Orta · **Emek:** Düşük · **Lisans:** Remotion

`<Thumbnail component frameToDisplay compositionWidth compositionHeight
durationInFrames fps inputProps />` bir React bileşenini **tek karede**
çizer; Node/ffmpeg gerekmez.

**Kadraj'a uygulama**

- Şablon galerisi ve sahne rayı şu an `render_thumbs` ile PNG üretiyor
  (doğru ve önbellekli). Ancak **spec henüz kaydedilmemişken** canlı önizleme
  için `<Thumbnail>` daha hızlı: kullanıcı bir şablonu seçtiğinde ilk kare
  anında görünür.
- `render_thumbs` ağır iş için kalmalı; `<Thumbnail>` yalnızca "henüz
  render edilmedi" durumunda yer tutucu olarak kullanılmalı.
- `ThumbnailRef.getScale()` ile küçük resim ölçeği alınabilir.

### 26.9 `@remotion/elevenlabs` ve `@remotion/openai-whisper`

**Durum:** ◻️ Kullanılmıyor · **Etki:** Orta · **Emek:** Düşük · **Lisans:** MIT

İki paket de **transkript çıktısını `Caption[]`'a** çevirir:

- `elevenLabsTranscriptToCaptions()`, `detectElevenLabsTranscriptFormat()`
- OpenAI Whisper için karşılık gelen dönüştürücü

**Kadraj'a uygulama**

- Yerel Whisper zaten çalışıyor; bu paketler yalnızca kullanıcı **kendi
  ElevenLabs/OpenAI transkriptini** içe aktarmak isterse gerekir.
- `Inspector`'daki altyazı içe aktarma akışına `.json` transkript desteği
  eklenebilir; zaman kodları gerçek transkriptten geldiği için `AGENTS.md`
  kuralına uyar.

### 26.10 Renderer API'leri — kullanılmayan altı fonksiyon

`tools/render-spec.mjs` yalnızca `bundle`, `selectComposition`,
`renderMedia` kullanıyor. `@remotion/renderer`'ın geri kalanı:

| API | Ne yapar | Kadraj için fırsat |
| --- | --- | --- |
| `renderFrames()` | Kareleri PNG/JPEG dizisi olarak yazar | "Kare dışa aktar" / storyboard çıktısı |
| `stitchFramesToVideo()` | Kare dizisi + ses bilgisini videoya çevirir | Kısmi render'ları birleştirme |
| `combineChunks()` | Parçalı render'ları birleştirir | Uzun videoyu paralel parçalara bölme |
| `extractAudio()` | Videodan sesi **yeniden kodlamadan** çıkarır | Whisper'a giden sesi hazırlama |
| `getSilentParts()` | Sessiz/duyulur aralıkları bulur | Sessizliği otomatik kesme, sahne hizalama |
| `makeCancelSignal()` | Render'ı iptal token'ı ile durdurur | Kuyruk iptalini süreç öldürmeden yapma |

**Somut fırsatlar**

1. **Sessizlikten otomatik kırpma:** `getSilentParts({ src,
   noiseThresholdInDecibels: -20, minDurationInSeconds: 1 })` ile seslendirme
   başındaki/sonundaki boşluk bulunur; `trimBefore/trimAfter` veya
   `trimStart` otomatik ayarlanır. Yerel dosya yolu ister (URL desteklemez).
2. **Storyboard dışa aktarma:** `renderFrames({ frames: [0, 30, 60] })`
   (4.0.502+) ile seçili kareler tek geçişte alınır; "contact sheet"
   üretilebilir.
3. **İptal:** Bugün kuyruk `cancelRender` ile süreci sonlandırıyor; 
   `makeCancelSignal()` + `cancelSignal` geçmek daha temiz kapanış sağlar
   (özellikle `selectComposition` 4.0.548+ `cancelSignal` destekliyor).
4. **Ses çıkarma:** `extractAudio()` Whisper köprüsündeki ffmpeg çağrısının
   bir kısmını değiştirebilir; ancak mevcut `tools/whisper.mjs` 16 kHz mono
   dönüşümü de yaptığı için şimdilik gereksiz.

> `getVideoMetadata()` **deprecated**; yerine Mediabunny
> (`@mediabunny/metadata` veya `mediabunny` paketi) kullanılmalı.

### 26.11 Player'da kullanılmayan özellikler

`Preview.tsx` şu an `playbackRate`, `preservePitch`, `audioContextMode`,
`numberOfSharedAudioTags`, `defaultPremountInSeconds`,
`moveToBeginningWhenEnded`, `loop`, `inFrame/outFrame`, `renderLoading`,
`errorFallback` kullanıyor. Eksikler:

| Prop | Kazanç |
| --- | --- |
| `renderPoster` + `showPosterWhenUnplayed/Paused/Ended` | Sahne döngüsü kapalıyken kapak/ipucu katmanı |
| `renderCustomControls` (4.0.418+) | Taşıma çubuğuna özel düğme (ör. "sahneyi sabitle") |
| `showPlaybackRateControl` | Hazır hız menüsü (şu an elle düğme var) |
| `initialVolume` / `volumePersistenceKey` | Ses tercihini proje bazında saklama |
| `audioLatencyHint` | Editörde düşük gecikme (`"interactive"`) |
| `bufferStateDelayInMilliseconds` | Kısa takılmalarda spinner titremesini önleme |
| `overflowVisible` | Taşan efekt/etiketlerin kırpılmaması |
| `sampleRate` | Kaynak sesle eşleşen örnekleme |
| `lazyComponent` | Ağır kompozisyonu dinamik yükleme |

**Öneri:** `renderPoster` + `showPosterWhenUnplayed` ile boş Player yerine
"oynatmak için tıkla" katmanı; `overflowVisible` efekti büyüyen sahnelerde
gerekli olabilir (bkz. `growBounds`).

### 26.12 Altyazıda eksik dışa aktarma

`@remotion/captions` yalnızca içe aktarma için kullanılıyor. Paket ayrıca:

- `serializeSrt()` / `serializeVtt()` → `Caption[]`'ı dosyaya çevirir.
- `ensureMaxCharactersPerLine()` → satır uzunluğunu sınırlar.
- `<Artifact>` (4.0.176+) → render sırasında **ek dosya** yazar.

```tsx
import { Artifact, useCurrentFrame } from "remotion";
import { serializeSrt } from "@remotion/captions";

const frame = useCurrentFrame();
{frame === 0 ? (
  <Artifact filename="subtitles.srt" content={serializeSrt({ lines })} />
) : null}
```

**Kadraj'a uygulama** ✅ (uygulandı)

- Render çıktısının yanına `.srt` üretmek, videoyu başka platformlara
  yükleyen kullanıcı için yüksek değerli ve düşük emekli.
- `render-spec.mjs` `onArtifact` ile dosyayı `out/<video-adı>.srt` altına alır
  (`<Artifact>` tek başına dosyayı yazmaz; `onArtifact` şart).
- `Inspector`'a "Altyazıyı .srt olarak kaydet" düğmesi eklendi; mevcut
  `captions` dizisi doğrudan `serializeSrt()`'e verilir.
- Altyazı yalnızca gerçek transkriptten geldiği için kural ihlali olmaz.

### 26.13 Efekt kataloğu: 92 efektin 5'i kullanılıyor

`src/videos/studio/effects.ts` yalnızca `blur`, `grayscale`, `duotone`,
`tint`, `vignette` içe aktarıyor. Resmî katalog (13 Aralık 2026) **92 efekt**
listeliyor. Öne çıkan, Kadraj'a doğrudan uyanlar:

| Efekt | Kullanım |
| --- | --- |
| `colorKey()` | Yeşil perde temizliği (konuşmacı/logo) |
| `chromaticAberration()` | Teknoloji/glitch vurgusu |
| `glow()` / `outline()` | Karanlık zeminde metin okunabilirliği |
| `dropShadow()` | Kart ve başlık derinliği |
| `lightLeak()` | Geçişlerde sıcak ışık sızması |
| `pageTurn()` | Sayfa/kitap geçişi |
| `filmBurn()` | Retro kesme |
| `noise()` / `paper()` | Film grain, analog doku |
| `scanlines()` / `tvSignalOff()` | Ekran/CRT estetiği |
| `halftone()` / `dotGrid()` | Grafik/poster stili |
| `magnify()` / `regionBlur()` | Ürün detayı vurgusu |
| `wave()` / `fisheye()` | Enerjik sosyal medya hareketi |

**Önemli:** `growBounds` (4.0.548+) taşan blur/gölge için çizim alanını
büyütür; `<HtmlInCanvas growBounds={86} ...>` ile kullanılır. Kadraj'da
`EffectImg` düz `<Img effects>` kullandığı için şimdilik gerekmiyor, ancak
`HtmlInCanvas`'a geçilirse şart.

**Maliyet:** Her efekt kare başına GPU işi; `draft` presetinde efekt
kapatma mevcut stratejiyle uyumlu. 4K'da 2+ efekt render süresini katlar.

### 26.14 Geçiş kataloğu: 20 sunumun 15'i kullanılıyor

`@remotion/transitions` 4.0.549'da şu sunumlar var:
`blurSlide`, `bookFlip`, `clockWipe`, `crossZoom`, `crosswarp`, `cube`,
`dissolve`, `dreamyZoom`, `fade`, `filmBurn`, `flip`, `iris`, `linearBlur`,
`none`, `pushCut`, `ripple`, `slide`, `swap`, `wipe`, `zoomBlur`,
`zoomInOut` (+ `three-dimensional-scene` yardımcısı).

Kadraj'da **eksik olanlar:** `crosswarp`, `linearBlur`, `ripple`, `swap`,
`zoomBlur`, `zoomInOut`.

- `crosswarp`, `linearBlur`, `ripple`, `swap`, `zoomBlur` ve `zoomInOut`
  **altısı da** `HtmlInCanvasShader` sunar; yani hepsi WebGL2 gerektirir.
  (İlk notta `ripple`/`swap`/`zoomBlur`/`zoomInOut` için "HtmlInCanvas'sız"
  yazılmıştı; kaynak kodu incelendiğinde bu **yanlıştı**.) Bu yüzden hepsi
  `isHtmlInCanvasSupported()` kontrolü ve `fade` fallback'i arkasında
  `advanced` korumasıyla eklendi.
- Yeni tür eklerken `StudioTransition` birliği (`types.ts`), `Inspector`
  etiketi ve `transitions.tsx` switch'i birlikte güncellenmeli.

### 26.15 OpenTimelineIO — dış editörle köprü

**Durum:** ◻️ Kullanılmıyor · **Sürüm:** içe aktarma 4.0.542+, dışa aktarma
4.0.544+ · **Lisans:** Remotion

- `.otio` **içe aktarma:** Studio'da **File → Import OpenTimeline...**, CLI
  `npx remotion open-timeline import`, programatik
  `@remotion/codemods` `addOpenTimelineComposition()`.
- `.otio` **dışa aktarma:** Studio'da **Render → Export as OpenTimeline...**
  veya `/remotion-render` agent skill'i.

**Kadraj için anlamı**

- Kullanıcı Premiere/DaVinci'de kurguladığı zaman çizelgesini Kadraj'a
  alabilir (medya klasörü belirtmek şartıyla).
- Kadraj çıktısını düzenlenebilir zaman çizelgesi olarak dışa aktarmak,
  "video editörü" konumlandırmasıyla güçlü bir fark yaratır.
- **Sınırlar:** Ters oynatma, özel geçişler ve desteklenmeyen yapılar hata
  verebilir; efektler önceden render edilebilir. Otomatik kurgu garantisi
  yok, "dışa aktarım" bir kolaylık olarak sunulmalı.
- Tauri tarafında Node köprüsü (`@remotion/codemods`) gerekir; mevcut
  `tools/render-*.mjs` deseniyle uyumlu.

### 26.16 `@remotion/browser-bundler` — tarayıcıda derleme

**Durum:** 🧪 Deneysel · **Etki:** Orta (uzun vadeli) · **Emek:** Yüksek

Sanal bir Remotion projesini (kaynak dosya haritası) tarayıcıda derleyip
`<Player>` ile oynatır. WebAssembly derleyici + `SharedArrayBuffer` +
COOP/COEP başlıkları gerekir; ilk derleme yavaştır.

**Kadraj için fikir**

- Kullanıcının yazdığı özel sahne kodunu uygulama içinde önizlemek.
- Ancak güvenlik modeli yok: `loadBrowserBundle()` `Function` ile kod
  çalıştırır ve ana sayfanın yetkilerine sahiptir. **Güvenilmeyen kod
  için kullanılamaz.**
- Tauri WebView2'de COOP/COEP ve worker davranışı garanti değil; deneysel
  kalmalı.

### 26.17 Diğer bileşenler ve API'ler

| API | Not |
| --- | --- |
| `<Artifact>` (4.0.176+) | Render sırasında `.srt`, JSON, küçük resim yazar; `Artifact.Thumbnail` ile kare PNG'si |
| `<HtmlInCanvas>` (4.0.455+) | DOM'u canvas'a çizip efekt uygular; `growBounds` ile taşma |
| `<Solid>`, `<CanvasImage>`, `<AnimatedImage>` | Efekt destekli temel bileşenler |
| `<IFrame>` | Site/panel gömme; 4.0.546'da ses-only karelerde takılı kalma düzeltildi |
| `<Freeze>`, `<Loop>`, `<Series>` | Kare dondurma, döngü, sıralı sahne |
| `useRemotionEnvironment()` | `isRendering` ile yalnızca önizlemede gösterilen katmanlar |
| `prefetch()` | Blob/base64 ön yükleme; `free()` ile bellek boşaltma |
| `getInputProps()` | Render prop'larını bileşen içinde okuma |
| `calculateMetadata()` | Süre/fps/boyut dışında codec, pixelFormat, sampleRate de döndürebilir |
| `Config.setSequenceActivityLimit()` | Studio sahne keşfini sınırlar; render'ı etkilemez |

### 26.18 Önceliklendirilmiş uygulama planı (bu tur)

Aşağıdaki sıra, **etki/emek** oranına ve mevcut mimariye uyuma göre:

| # | İş | Paket | Dosya | Neden şimdi |
| --- | --- | --- | --- | --- |
| 1 | `.srt` dışa aktarma | `@remotion/captions` + `<Artifact>` | `tools/render-spec.mjs`, `src/videos/studio/index.tsx` | En yüksek kullanıcı değeri, en düşük risk |
| 2 | 4 yeni geçiş (`ripple`, `swap`, `zoomBlur`, `zoomInOut`) | `@remotion/transitions` | `transitions.tsx`, `types.ts`, `Inspector.tsx` | Mevcut altyapı hazır |
| 3 | `@remotion/sfx` sesleri (yerel kopya) | `@remotion/sfx` | `public/sfx/`, `sfx.ts` | Geçişleri belirgin iyileştirir |
| 4 | `rough-notation` vurguları | `@remotion/rough-notation` | `ui.tsx`, `scenes.tsx`, spec tipi | Eğitim şablonlarında fark yaratır |
| 5 | `animation-utils` refactor | `@remotion/animation-utils` | `ui.tsx` (`Reveal`) | Kod sadeleşir, regresyon riski düşük |
| 6 | `getSilentParts()` ile sessizlik kırpma | `@remotion/renderer` | `tools/`, Tauri komutu | Seslendirme kalitesini artırır |
| 7 | `preload`/`prefetch` | `@remotion/preload` | `Preview.tsx`, `Editor.tsx` | Önizleme takılmalarını azaltır |
| 8 | `rounded-text-box` altyazı | `@remotion/rounded-text-box` | `captions.tsx` | Görsel kalite |
| 9 | `<Thumbnail>` şablon kartları | `@remotion/player` | Şablon galerisi | Anlık geri bildirim |
| 10 | OTIO içe/dışa aktarma | `@remotion/codemods` | Yeni Node köprüsü | Stratejik, daha büyük iş |

Her adımda `npm run verify`, `npm run app:web:build` ve kısa test render'ı;
ses içeren değişikliklerde `-16 LUFS` hedefi yeniden ölçülmeli.

### 26.19 Riskler ve tuzaklar

- **Çevrimdışı:** `@remotion/sfx` ve `@remotion/google-fonts` URL tabanlıdır;
  masaüstü uygulamasında dosyalar `public/` altına alınmalı.
- **Sürüm disiplini:** Tüm `@remotion/*` **4.0.549** kalmalı; `npx remotion
  add` kullanılmalı, elle `npm i` sürüm karıştırabilir.
- **Deneysel paketler:** `browser-bundler`, `codemods`, `video-matting`
  üretim hattına sokulmamalı; özellik bayrağı arkasında sunulmalı.
- **Lisans:** Remotion 5.0'da lisans anahtarı ve telemetri zorunlu olacak.
- **Determinizm:** `noise` ve `rough-notation` `seed`/`progress` ile
  kare tabanlı kalmalı; `Math.random()` kullanılmamalı.
- **Performans:** Efekt ve motion blur sayısı arttıkça render süresi
  doğrusal artar; `draft` presetinde kapalı kalmalı.

### 26.20 Bu turun kaynakları

- npm paket listesi: `npm view @remotion/<paket> version description`
- Depo paket dizini: `https://github.com/remotion-dev/remotion/tree/main/packages`
- Doküman indeksi: `https://www.remotion.dev/llms.txt`
- `@remotion/animation-utils`: https://www.remotion.dev/docs/animation-utils
- `@remotion/sfx`: https://www.remotion.dev/docs/sfx
- `@remotion/noise`: https://www.remotion.dev/docs/noise
- `@remotion/preload`: https://www.remotion.dev/docs/preload
- `prefetch()`: https://www.remotion.dev/docs/prefetch
- `<Thumbnail>`: https://www.remotion.dev/docs/player/thumbnail
- `@remotion/rounded-text-box`: https://www.remotion.dev/docs/rounded-text-box
- `<Artifact>`: https://www.remotion.dev/docs/artifact
- Altyazı dışa aktarma: https://www.remotion.dev/docs/captions/exporting
- OpenTimelineIO: https://www.remotion.dev/docs/opentimeline
- `@remotion/browser-bundler`: https://www.remotion.dev/docs/browser-bundler
- `renderFrames()`: https://www.remotion.dev/docs/renderer/render-frames
- `getSilentParts()`: https://www.remotion.dev/docs/renderer/get-silent-parts
- `makeCancelSignal()`: https://www.remotion.dev/docs/renderer/make-cancel-signal
- Efekt kataloğu: https://www.remotion.dev/effects
- Geçiş kataloğu: https://www.remotion.dev/transitions

## 27. Üçüncü tur uygulama sonucu (13 Aralık 2026)

Bölüm 26'daki envanterden bu turda **uygulanan** ve **bilerek ertelenen**
maddeler aşağıdadır. Ertelenenlerin gerekçesi, ileride tekrar tartışılmaması
için yazıldı.

### 27.1 Uygulandı

| # | İş | Durum | Dosya(lar) |
| --- | --- | --- | --- |
| 1 | `.srt` dışa aktarma (render artefaktı + Inspector düğmesi) | ✅ | `src/videos/studio/index.tsx`, `studio/src/components/Inspector.tsx`, `src-tauri/src/lib.rs` |
| 2 | 4 yeni geçiş: `ripple`, `swap`, `zoomBlur`, `zoomInOut` | ✅ | `src/videos/studio/transitions.tsx`, `types.ts` |
| 3 | 4 yeni efekt: `grain`, `chromatic`, `lightLeak`, `cold` | ✅ | `src/videos/studio/effects.ts`, `types.ts` |
| 4 | `@remotion/sfx` sesleri (yerel kopya + katalog) | ✅ | `public/sfx/`, `src/videos/studio/sfx.ts`, `AudioPicker.tsx` |
| 5 | `rough-notation` vurguları (`Annotate`) | ✅ | `src/videos/studio/ui.tsx`, `scenes.tsx`, `types.ts`, `Inspector.tsx` |
| 6 | `animation-utils` refactor (`Reveal`) | ✅ | `src/videos/studio/ui.tsx` |
| 7 | `noise` ile organik parıltı (`Glow`) | ✅ | `src/videos/studio/ui.tsx`, `scenes.tsx` |
| 8 | `getSilentParts()` ile sessizlik kırpma | ✅ | `tools/silence.mjs`, `src-tauri/src/lib.rs`, `api.ts`, `Inspector.tsx` |
| 9 | `preload` ile önizleme ön yüklemesi | ✅ | `studio/src/components/Preview.tsx` |
| 10 | `rounded-text-box` altyazı kutusu | ✅ | `src/videos/studio/captions.tsx` |

> Not: `getSilentParts()` doğrudan mono WAV'ı okuyamıyor
> (`channel_layout=unknown` → "Invalid channel layout"). `tools/silence.mjs`
> bu yüzden ölçümden önce dosyayı compositor'ın kendi ffmpeg'i ile mono MP3'e
> çevirir ve geçici klasörü temizler. Compositor süreci `process.exit` ile
> kapatılmazsa Node asılı kaldığı için araç sonuçtan sonra açıkça çıkar.
> Ayrıca `.srt` artefaktı `out/<video-adı>.srt` olarak yazılır; bunun için
> `render-spec.mjs` `onArtifact` geri çağrısını kullanır.

### 27.2 Ertelendi (gerekçeli)

| İş | Neden ertelendi |
| --- | --- |
| OTIO içe/dışa aktarma | Yalnızca Studio UI ve agent skill üzerinden sunuluyor; programatik API yok. Tauri'ye köprü kurmak büyük ve deneysel bir iş. |
| `<Thumbnail>` şablon kartları | `render_thumbs` zaten önbellekli ve daha ucuz; canlı yer tutucu ihtiyacı henüz doğmadı. |
| `@remotion/lottie` / `@remotion/gif` | Kadraj'ın sahne şablonlarında Lottie/GIF içerik yok; gerçek bir entegrasyon noktası olmadan paket eklemek ölü bağımlılık olur. |
| `@remotion/three` / `skia` / `rive` | 3B/vektör karakter sahneleri için ürün kararı yok; emek yüksek. |
| `@remotion/browser-bundler` | Deneysel; güvenilmeyen kod çalıştırma riski ve Tauri WebView2'de COOP/COEP belirsizliği. |
| `@remotion/elevenlabs` / `openai-whisper` | Yerel Whisper akışı çalışıyor; bulut sağlayıcı seçilirse dönüştürücü eklenir. |
| `renderFrames` / `stitchFramesToVideo` / `combineChunks` | Storyboard/parçalı render henüz istenen bir özellik değil. |
| `makeCancelSignal` | Mevcut `cancelRender` yeterli; kuyruk yeniden yazılırsa geçilir. |
| Player `renderPoster` / `renderCustomControls` | Önizleme akıcılığı `preload` ile çözüldü; kozmetik iyileştirme sonraya. |

