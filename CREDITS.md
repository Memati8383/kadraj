# CREDITS — üçüncü taraf yazılım, font ve medya

Bu dosya, Kadraj deposunda kullanılan üçüncü taraf bileşenlerin lisanslarını ve
demo medyanın kaynak durumunu kaydeder.

> Depo kodunun kendisi **MIT OR Apache-2.0** çift lisansıyla gelir (bkz.
> `LICENSE`, `LICENSES/` ve `REUSE.toml`). Buradaki kayıtlar üçüncü taraf
> atıfları ve medya lisanslarını belgeler.

## Yazılım

| Bileşen | Sürüm | Lisans | Kaynak |
| --- | --- | --- | --- |
| Remotion | 4.0.549 | Remotion License | https://www.remotion.dev/docs/license/faq |
| Tauri | 2.x | MIT / Apache-2.0 | https://github.com/tauri-apps/tauri |
| React / React DOM | 19.3.1 | MIT | https://github.com/facebook/react |
| Vite | 7.x | MIT | https://github.com/vitejs/vite |
| TypeScript | 5.9.3 | Apache-2.0 | https://github.com/microsoft/TypeScript |
| lucide-react | 1.x | ISC | https://github.com/lucide-icons/lucide |
| Mediabunny | Remotion ile birlikte | MPL 2.0 | https://mediabunny.dev |
| `@remotion/install-whisper-cpp` | 4.0.549 | Remotion License | https://www.remotion.dev/docs/install-whisper-cpp |
| `@remotion/animation-utils` | 4.0.549 | MIT | https://www.remotion.dev/docs/animation-utils |
| `@remotion/rough-notation` | 4.0.549 | MIT | https://www.remotion.dev/docs/rough-notation |
| `@remotion/rounded-text-box` | 4.0.549 | MIT | https://www.remotion.dev/docs/rounded-text-box |
| `@remotion/noise` | 4.0.549 | MIT | https://www.remotion.dev/docs/noise |
| `@remotion/preload` | 4.0.549 | MIT | https://www.remotion.dev/docs/preload |
| whisper.cpp | 1.7.6 | MIT | https://github.com/ggerganov/whisper.cpp |
| OpenAI Whisper modelleri (ggml) | tiny / base / small / medium / large-v3-turbo | MIT | https://github.com/openai/whisper |
| Rust bağımlılıkları | — | Çoğunlukla MIT / Apache-2.0 | `src-tauri/Cargo.lock` |

**Remotion lisans notu (Aralık 2026):** Remotion bireyler, 3 kişiye kadar
şirketler ve kâr amacı gütmeyen kuruluşlar için ücretsizdir. 4+ kişilik
şirketlerde kullanım türüne göre **Automators** (render başına 0,01 $, aylık
en az 100 $) veya **Creators** (kullanıcı başına 25 $/ay) lisansı gerekir;
kurumsal plan aylık 500 $'dan başlar. Kadraj bir video editörü olarak
dağıtılacaksa ve ekip 4 veya daha fazla kişiyse Automators kapsamı geçerli
olabilir.
Dağıtımdan önce <https://www.remotion.dev/license/quiz> ile doğrulanmalı ve
güncel koşullar kontrol edilmelidir.

## Fontlar

Tümü **SIL Open Font License 1.1 (OFL-1.1)** altındadır. WOFF2 dosyaları
`@fontsource` paketlerinden `assets/fonts/` altına kopyalanmıştır;
`tools/sync-fonts.mjs` bunları `public/fonts/` içine çoğaltır ve
`@remotion/fonts` `loadFont()` ile yükleniyor (latin-ext alt kümesi).

| Font | Paket | Kullanım |
| --- | --- | --- |
| Bricolage Grotesque | `@fontsource/bricolage-grotesque` | Arayüz başlıkları |
| Newsreader | `@fontsource/newsreader` | Editoryal italik vurgular |
| Inter | `@fontsource/inter` | Arayüz metni |
| IBM Plex Mono | `@fontsource/ibm-plex-mono` | Sayılar, zaman kodları |
| Space Grotesk | `@fontsource/space-grotesk` | Video kompozisyonları |

`site/fonts/` altındaki Bricolage Grotesque, Inter, Newsreader ve IBM Plex Mono
WOFF2 dosyaları da aynı `@fontsource` paketlerinden (latin-ext alt kümesi)
kopyalanmıştır ve OFL-1.1 altındadır; site bunları yerelden yükler.


OFL metni: https://openfontlicense.org/

## Animasyonlu emoji

| Dosya | Lisans | Kaynak |
| --- | --- | --- |
| `public/*-0.5x.webm`, `public/*-0.5x.mp4` (sparkles, fire, rocket, star-struck, red-heart, glowing-star, party-popper, light-bulb) | CC BY 4.0 | Google Fonts Animated Emoji — https://googlefonts.github.io/noto-emoji-animation/ ; dosyalar https://github.com/remotion-dev/animated-emoji `public/` klasöründen alındı |

`@remotion/animated-emoji` `<AnimatedEmoji>` bileşeni bu dosyaları
`staticFile()` üzerinden yükler. Atıf CC BY 4.0 gereği korunmalıdır.

## Demo medya

Argus ve Nirengi ekran görüntüleri, ikonlar, yerel seslendirmeler ve sentezlenmiş müzikler proje medyasıdır. Dosya bazında SHA-256 envanteri: `assets/media.json`.

`public/sfx/` içindeki yedi [Remotion efekti](https://www.remotion.dev/docs/sfx) CC0'dır: whip (JW_Audio, Freesound 838766), whoosh (1bob, 831936), page-turn ve switch (Kenney.nl), mouse-click (Pixeliota, 678248), shutter-modern (ristooooo1, 539136), shutter-old (hmilleo, 409093).

`ding.wav`, `record-scratch.wav`, `loading-lag.wav` ve Niko müziği 14 Aralık 2026'da `tools/synthesize-cc0.py` ile dış örneksiz üretildi. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) kapsamında atıfsız kullanım, değişiklik ve dağıtım serbesttir (bkz. `LICENSE`). Eski, izinleri belirsiz kayıtlar bu izne dahil değildir.

`public/projects/erlik/`, `public/projects/niko/` ve `public/studio/` altındaki görseller demo
amaçlı üretilmiş ürün ekran görüntüleri ve tanıtım görselleridir. Seslendirme
dosyaları depodaki TTS motorlarıyla (Antalia-2 Mini, EMA Lightning, Piper DFKI)
üretilmiştir.

Erlik filminin müziği ve efektleri depodaki `tools/erlik/generate_audio.py`
betiğiyle numpy ile sentezlenir; dış örnek kullanılmaz, bu yüzden üçüncü taraf
lisansı gerekmez. Betik deterministiktir: yeniden üretim aynı dosyaları verir.

| Dosya | Tür | Kaynak / lisans | Durum |
| --- | --- | --- | --- |
| `public/projects/erlik/audio/music.wav` | Müzik | `tools/erlik/generate_audio.py` (numpy, özgün sentez) | ✅ |
| `public/projects/erlik/audio/whoosh.wav` | Efekt | `tools/erlik/generate_audio.py` (numpy, özgün sentez) | ✅ |
| `public/projects/erlik/audio/riser.wav` | Efekt | `tools/erlik/generate_audio.py` (numpy, özgün sentez) | ✅ |
| `public/projects/erlik/audio/click.wav` | Efekt | `tools/erlik/generate_audio.py` (numpy, özgün sentez) | ✅ |
| `public/projects/niko/audio/music.wav` | Müzik | Özgün sentez, CC0 1.0 | ✅ |
| `public/projects/erlik/voice/vo-*.wav` | Seslendirme | Yerel TTS ile üretildi | ✅ |
| `public/projects/niko/voice/*.wav` | Seslendirme | Yerel TTS ile üretildi | ✅ |

CC0 / telifsiz ses ararken kaynak sayfası ve indirme tarihi bu tabloya
eklenmelidir. Örnek kaynaklar: Freesound (lisans filtresi), Pixabay Audio.

## Kadraj tanıtım projesi

`public/projects/kadraj-tanitim/` altındaki medya ve `src/videos/kadraj-tanitim/spec.json`
Kadraj'ın kendi tanıtım videosu için kullanılır.

| Dosya | Tür | Kaynak / lisans | Durum |
| --- | --- | --- | --- |
| `public/projects/kadraj-tanitim/voice/vo-*.wav` | Seslendirme | VoxCPM2 ile sentetik tasarım referans sesten üretildi (`out/kadraj-tanitim/`); üçüncü taraf gerçek ses kaydı değildir | ✅ |
| `public/projects/kadraj-tanitim/audio/muzik.mp3` | Müzik | Niko projesinin özgün sentez müziği (`tools/synthesize-cc0.py`), CC0 1.0 | ✅ |
| `public/projects/kadraj-tanitim/shots/editor.jpg` | Görsel | `site/shots/studio-editor.jpg` gerçek editör ekran görüntüsü | ✅ |
| `public/projects/kadraj-tanitim/brand/kadraj-isareti.png` | Marka | `src-tauri/icons/icon.png` uygulama ikonu | ✅ |
| Şablon kartları (`templates/*.jpg`) | Görsel | Aşağıdaki "Şablon kartı görselleri" bölümü | ✅ |

## Şablon kartı görselleri

Ana ekrandaki şablon kartları, şablonun kendi kompozisyonundan alınmış gerçek
bir kareyi gösterir. Görseller `tools/template-stills.mjs` ile üretilir; yani
Kadraj kaynak kodundan çıkar, dış kaynak veya ayrı lisans gerektirmez.

| Dosya | Kaynak |
| --- | --- |
| `public/templates/product.jpg` | `product` şablonu, ilk sahne karesi |
| `public/templates/social.jpg` | `social` şablonu, ilk sahne karesi |
| `public/templates/howto.jpg` | `howto` şablonu, ilk sahne karesi |
| `public/templates/event.jpg` | `event` şablonu, ilk sahne karesi |
| `public/templates/testimonial.jpg` | `testimonial` şablonu, ilk sahne karesi |
| `public/templates/campaign.jpg` | `campaign` şablonu, ilk sahne karesi |
| `public/templates/company.jpg` | `company` şablonu, ilk sahne karesi |

Yeniden üretmek için: `node tools/template-stills.mjs`. Şablon metni veya
görünümü değiştiğinde bu dosyalar da yenilenmelidir.

## Site medyası

Tanıtım sitesindeki gerçek arayüz görseli ve örnek video, depodaki araçlarla
üretilir; dış stok görsel kullanılmaz. Yeniden üretim adımları
`docs/site-medya.md` dosyasındadır.

| Dosya | Kaynak | Lisans |
| --- | --- | --- |
| `site/shots/studio-editor.jpg` | `tools/site-shots.mjs` · tarayıcı önizlemesinden 1280 × 800 | MIT OR Apache-2.0 |
| `site/shots/studio-editor-768.jpg` | Aynı görselin 768 px genişlikte mobil sürümü | MIT OR Apache-2.0 |
| `site/shots/ornek.mp4` | `product` şablonu · `tools/render-spec.mjs` · 960 × 540, sessiz | MIT OR Apache-2.0 |
| `site/shots/ornek-poster.jpg` | Aynı render'ın 4. saniyesinden kare | MIT OR Apache-2.0 |

## Test fixture sesleri

`docs/kanit/B09/matrix/*.wav` dosyaları Windows SAPI (`Microsoft Zira Desktop`)
ile cihazda üretilmiş sentetik İngilizce konuşmadır; üçüncü taraf ses kaydı
değildir. Üretim betiği `docs/kanit/B09/matrix/make-fixture.ps1`. Ürünle
birlikte dağıtılmaz, yalnızca Whisper model matrisi kanıtıdır.

## Yeni varlık ekleme kuralı

1. Varlığın lisansını doğrula (ticari kullanım ve yeniden dağıtım izni).
2. Bu dosyaya dosya yolu, kaynak bağlantısı ve lisans satırı ekle.
3. Kaynak bulunamıyorsa varlığı depoya ekleme.
