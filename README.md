# Kadraj

**Yerel video atölyesi.** Şablonla başla, sahneleri düzenle, Türkçe seslendirmeyi üret ve videoyu Remotion ile bu bilgisayarda render et.

![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-0A0B0D?style=flat-square)
![Node](https://img.shields.io/badge/node-20.19%2B%20%7C%2022.13%2B%20%7C%2024%2B-3C873A?style=flat-square)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square)
![Remotion](https://img.shields.io/badge/Remotion-4-FF5C35?style=flat-square)

Kadraj; Tauri 2 tabanlı bir masaüstü arayüzünü, Remotion 4 render hattını ve üç yerel Türkçe seslendirme motorunu bir araya getirir. Bulut yok, hesap yok, yükleme kuyruğu yok: proje dosyaları, medya ve çıktılar diskinde kalır.

---

## İçindekiler

- [Neler yapabilirsin?](#neler-yapabilirsin)
- [Özellikler](#özellikler)
- [Gereksinimler](#gereksinimler)
- [Kurulum](#kurulum)
- [Çalıştırma](#çalıştırma)
- [İlk video](#ilk-video)
- [Seslendirme motorları](#seslendirme-motorları)
- [Klavye kısayolları](#klavye-kısayolları)
- [Render](#render)
- [Proje yönetimi ve yedekleme](#proje-yönetimi-ve-yedekleme)
- [Verilerin konumu](#verilerin-konumu)
- [Proje yapısı](#proje-yapısı)
- [Komutlar](#komutlar)
- [Doğrulama](#doğrulama)
- [Sorun giderme](#sorun-giderme)
- [Yerel-first yaklaşım](#yerel-first-yaklaşım)
- [Depodaki diğer kompozisyonlar](#depodaki-diğer-kompozisyonlar)
- [Lisans](#lisans)

---

## Neler yapabilirsin?

- Üç hazır şablonla sıfırdan bir video projesi aç.
- Dokuz farklı sahne düzeninde başlık, metin, madde ve görsel kurgula.
- Zaman çizelgesinde klipleri sürükle, kırp, snap ile hizala ve dalga formunu gör.
- Antalia-2 Mini, EMA Lightning veya Piper DFKI ile Türkçe seslendirme üret.
- Müzik ve ses efektlerini ekle; seslendirme sırasında müziği otomatik kıs.
- Taslak, dengeli veya yüksek kalite presetlerinden biriyle MP4 çıkar.
- Projeyi yedekle, dışa aktar, içe aktar, çoğalt ve kullanılmayan dosyaları temizle.

---

## Özellikler

### Kurgu

- **Üç şablon:** Editoryal (açık zemin, serif), Tech (koyu zemin, neon) ve Minimal (yüksek kontrast, turuncu).
- **Dokuz sahne düzeni:** Açılış, özellik, bölünmüş, istatistik, galeri, alıntı, karşılaştırma, numaralı liste ve kapanış.
- **Sahne bazlı tasarım:** Her sahne için ayrı vurgu rengi ve açık/koyu zemin seçilebilir.
- **Geçişler:** Yok, kararma, kaydırma ve perde; süre kare cinsinden ayarlanır.
- **Esnek çıktı:** 1920×1080, 1080×1920 veya 1080×1080 çözünürlük; 24, 30 veya 60 fps.
- **Fps dönüşümü:** Kare hızı değişince sahne, geçiş ve seslerin saniye cinsinden zamanlaması korunur.

### Zaman çizelgesi

- Yatay zoom, tıklanabilir playhead ve 7 piksel eşikle çalışan snap.
- Sürükle-bırak sıralama; sahne ve klip taşıma.
- Klip başı/sonu için trim tutamaçları; dalga formu üzerinden görsel geri bildirim.
- Giriş/çıkış fade süreleri, klip ses seviyesi ve sessize alma.
- Müzik ducking: seslendirme başlarken müzik yumuşak geçişle %50 seviyeye iner; oran ayarlanabilir.
- Geri al / yinele ve sahne silme onayı.

### Seslendirme

- **Üç yerel motor:** Antalia-2 Mini, EMA Lightning ve Piper DFKI.
- Proje varsayılanı ve klip bazlı motor seçimi.
- Üretilen klip, metni ve konuşma hızını saklar; **Yeniden üret** aynı motoru kullanır.
- Motor kurulu değilse yalnızca o seçenek devre dışı kalır; uygulamanın geri kalanı çalışmaya devam eder.
- Metin dosya üzerinden, çıktı WAV olarak taşınır; Türkçe karakterlerde komut satırı kaçış sorunu yaşanmaz.

### Render ve proje yönetimi

- Üç kalite preset'i, ilerleme yüzdesi, aşama bilgisi, süre tahmini ve iptal.
- Render sırasında ayarlar kilitlenir; pencere kapanışı engellenir.
- Son render kayıtları ve teknik günlük.
- Otomatik kayıt, önceki sürüm yedeği ve iki dakikada bir anlık görüntü.
- Proje çoğaltma, dışa/içe aktarma ve kullanılmayan varlık temizliği.
- Türkçe arayüz, klavye ile gezinme ve ekran okuyucu etiketleri.

---

## Gereksinimler

| Bileşen | Sürüm / not |
| --- | --- |
| Windows | Windows 10 veya 11, 64-bit. WebView2 Runtime gerekir. |
| Node.js | `20.19+`, `22.13+` veya `24+` |
| Rust | Kararlı (stable) araç zinciri; yalnızca geliştirme ve derleme için. |
| C++ Build Tools | MSVC ve Windows SDK; Tauri derlemesi için. |
| Python | 3.10–3.13; yalnızca EMA Lightning ve Piper için isteğe bağlı. |
| İnternet | `npm install`, ilk model indirmeleri ve ilk derleme için. |

Paketlenmiş `kadraj.exe` çalışırken Node, Rust veya terminal gerekmez. Node yalnızca render sırasında arka planda kullanılır; bu yüzden uygulamayı geliştirme ortamının dışında çalıştırırken de Node kurulu olmalıdır.

---

## Kurulum

```powershell
git clone https://github.com/Memati8383/kadraj.git
cd kadraj
npm install
```

`npm install`; Remotion, React, Vite ve Tauri CLI dahil tüm Node bağımlılıklarını kurar. Rust bağımlılıkları ilk derlemede indirilir.

### Seslendirme motorları (isteğe bağlı)

```powershell
pip install antalia-mini
pip install ema-lightning
pip install piper-tts
```

Ayrıntılar ve doğru Python yorumlayıcısını seçme yöntemi için [Seslendirme motorları](#seslendirme-motorları) bölümüne bak.

---

## Çalıştırma

### Masaüstü uygulaması

```powershell
npm run app
```

Bu komut Vite arayüzünü ve Tauri penceresini birlikte başlatır; arayüz değişiklikleri anında yansır.

Derlenmiş sürümü açmak için:

```powershell
start-app.cmd
```

`start-app.cmd`, `src-tauri\target\release\kadraj.exe` varsa doğrudan onu açar; yoksa geliştirme moduna düşer.

### Remotion Studio

```powershell
npm run dev
```

veya `start-studio.cmd`. Bu mod, depodaki Remotion kompozisyonlarını tarayıcıda önizlemek içindir; Kadraj arayüzü değildir.

### Derleme

```powershell
npm run app:build
```

Kurulum paketleriyle birlikte tam derleme alır. Yalnızca taşınabilir çalıştırılabilir dosya istiyorsan:

```powershell
npx tauri build --no-bundle
```

Çıktı: `src-tauri\target\release\kadraj.exe`.

> İlk derleme, Rust bağımlılıklarının derlenmesi nedeniyle uzun sürebilir. Sonraki derlemeler önbellek sayesinde belirgin biçimde hızlanır.

---

## İlk video

1. **Projeyi aç.** Ana ekranda videoya bir ad ver, şablonlardan birini seç ve projeyi oluştur.
2. **Sahneleri düzenle.** Soldaki sahnelerden birini seç; sağdaki Inspector panelinde başlık, alt metin, maddeler ve görselleri değiştir.
3. **Sahne ekle.** İstediğin düzeni seçerek yeni sahne ekle; süreyi 2–15 saniye arasında ayarla.
4. **Zaman çizelgesini kullan.** Klipleri sürükle, kenarlardan kırp, `Alt` basılı tutarak snap'i geçici olarak kapat.
5. **Seslendir.** Seslendirme katmanına geç, motoru seç, metni yaz ve **Seslendir ve ekle** düğmesine bas. Klip playhead'in bulunduğu saniyeye yerleşir.
6. **Müzik ve efekt ekle.** Müzik katmanından bir parça seç; ses seviyesi, fade ve ducking ayarlarını yap. Efektleri playhead konumuna ekle.
7. **Render al.** Sağ üstteki **Render al** düğmesiyle kalite presetini seç ve MP4'ü `out/` klasörüne yaz.

Hazır görseller ve müzikle denemek için ana ekrandaki **Örnek projeyle başla** bağlantısını kullan.

---

## Seslendirme motorları

Editörde **Seslendirme** sekmesindeki **Seslendirme motoru** seçicisi üç yerel motoru listeler. Her klip, üretildiği motoru saklar; **Yeniden üret** aynı motoru kullanır.

| Motor | Kurulum | Model | Not |
| --- | --- | --- | --- |
| **Antalia-2 Mini** | `pip install antalia-mini` | Paketle birlikte gelir | Hızlı ve hafif. `antalia-mini` komutu PATH'te olmalı. |
| **EMA Lightning** | `pip install ema-lightning` | İlk kullanımda indirilir | 48 kHz, doğal Türkçe. Hugging Face erişimi gerekir. |
| **Piper DFKI** | `pip install piper-tts` | `tr_TR-dfki-medium` | Model ilk kullanımda `%LOCALAPPDATA%\Kadraj\tts\piper` altına iner. |

EMA ve Piper, `tools/tts/kadraj_tts.py` köprüsü üzerinden çalışır. Model indirme işlemi yalnızca ilk üretimde yapılır; sonraki üretimler çevrimdışı çalışabilir.

### Python keşfi

Uygulama, EMA ve Piper için Python yorumlayıcısını şu sırayla arar:

1. `KADRAJ_PYTHON` ortam değişkeni
2. `PYTHON` ortam değişkeni
3. `%LOCALAPPDATA%\Programs\Python\Python313` → `Python310`
4. `%USERPROFILE%\AppData\Local\Programs\Python`
5. `PATH`

Windows Mağaza'nın `WindowsApps` takma adı atlanır. Bulunan adaylar arasında gerekli modülleri içeren ilk yorumlayıcı seçilir. Yanlış Python seçiliyorsa açıkça yol ver:

```powershell
$env:KADRAJ_PYTHON = "C:\Users\<kullanıcı>\AppData\Local\Programs\Python\Python312\python.exe"
```

Kalıcı hâle getirmek için:

```powershell
setx KADRAJ_PYTHON "C:\Users\<kullanıcı>\AppData\Local\Programs\Python\Python312\python.exe"
```

Antalia farklı bir konumdaysa:

```powershell
setx ANTALIA_MINI "C:\Users\<kullanıcı>\AppData\Local\Programs\Python\Python312\Scripts\antalia-mini.exe"
```

`setx` yalnızca yeni açılan süreçleri etkiler; uygulamayı yeniden başlat.

### Motor durumu

Ana ekranın alt bilgisinde **x/3 motor hazır** özeti görünür. Hiçbir motor hazır değilse editör bir uyarı gösterir. Seçili motor hazır değilken **Seslendir ve ekle** düğmesi devre dışı kalır ve eksik kurulum panelde açıklanır.

---

## Klavye kısayolları

| Kısayol | İşlev |
| --- | --- |
| `Space` | Oynat / durdur |
| `←` / `→` | Bir kare geri / ileri |
| `Shift` + `←` / `→` | Bir saniye geri / ileri |
| `Home` / `End` | Videonun başına / sonuna git |
| `M` | Sesi aç / kapat |
| `Ctrl+Z` | Geri al |
| `Ctrl+Shift+Z` veya `Ctrl+Y` | Yinele |
| `Delete` | Seçili sahneyi sil (onay ister) |
| `Alt` + sürükleme | Snap'i geçici olarak kapat |
| Ok tuşları | Zaman çizelgesinde seçili klip veya trim tutamacını ince ayarla |

Metin alanlarına yazarken kısayollar devre dışı kalır.

---

## Render

Render hattı, arayüzden bağımsız bir süreçte çalışır:

1. Arayüz projeyi JSON olarak Rust tarafına gönderir.
2. Rust, `tools/render-spec.mjs` betiğini Node ile başlatır.
3. Betik projeyi `@remotion/bundler` ile paketler, `StudioFilm` kompozisyonunu seçer ve `@remotion/renderer` ile H.264 MP4 üretir.
4. İlerleme satır satır JSON olarak yazılır; Rust bunu Tauri olaylarına çevirir ve arayüz ilerleme çubuğunu günceller.

### Kalite presetleri

| Preset | Çözünürlük | Hız | Kullanım |
| --- | --- | --- | --- |
| **Taslak** | Yarı ölçek | En hızlı | Hızlı deneme, metin ve ritim kontrolü |
| **Dengeli** | Tam ölçek | Orta | Günlük kullanım ve yayın öncesi kontrol |
| **Yüksek** | Tam ölçek | Yavaş | Arşiv ve yayın kalitesi |

Render sırasında dosya adı ve kalite kilitlenir. İptal edersen yarım kalan dosya silinir. Pencere, render bitmeden kapatılamaz; önce iptal etmen gerekir.

Çıktılar `out/` klasörüne yazılır. Render panelindeki **Yenile** düğmesi son render kayıtlarını listeler; tamamlanan dosyayı oradan açabilirsin.

---

## Proje yönetimi ve yedekleme

### Otomatik kayıt

Değişiklikler otomatik kaydedilir; üst çubuktaki **Kaydedildi** göstergesi durumu bildirir. Uygulama kapanırken bekleyen değişiklikler de yazılır.

### Yedekler

- Her kayıtta önceki sürüm `<proje-id>.json.bak` olarak saklanır.
- En çok iki dakikada bir anlık görüntü alınır; proje başına son 10 görüntü tutulur.
- **Proje ayarları → Yedek → Son yedeğe dön** ile en güncel anlık görüntü geri yüklenir.

### Dışa ve içe aktarma

Dışa aktarma, seçtiğin klasöre şu yapıyı yazar:

```text
kadraj-<proje-id>/
  project.json
  assets/
    adopted/   # proje dışından alınan görsel ve sesler
```

Projeye sonradan eklenen harici dosyalar `assets/adopted/` altına kopyalanır ve proje içindeki yollar buna göre yeniden yazılır. Böylece klasör başka bir bilgisayarda tek başına açılabilir.

İçe aktarmak için `project.json` içeren klasörü seçmen yeterlidir. İçe aktarılan proje yeni bir kimlik alır; mevcut projelerin üzerine yazmaz.

### Çoğaltma ve temizlik

- **Çoğalt** proje dosyasını ve kopyalanan varlıkları yeni bir kimlikle çoğaltır.
- **Depolama temizliği**, `public/studio` altında hiçbir projeye bağlı olmayan dosyaları tarar, boyutunu gösterir ve onay verirsen siler.
- **Projeyi sil** işlemi JSON dosyasını ve projeye ait varlık klasörünü birlikte kaldırır; onay ister.

---

## Verilerin konumu

| Veri | Konum |
| --- | --- |
| Proje tanımı | `studio-projects/<proje-id>.json` |
| Önceki kayıt | `studio-projects/<proje-id>.json.bak` |
| Anlık görüntüler | `studio-projects/backups/<proje-id>/snapshot-*.json` |
| Projeye kopyalanan medya | `public/studio/<proje-id>/` |
| Render çıktısı | `out/<dosya>.mp4` |
| Piper modeli | `%LOCALAPPDATA%\Kadraj\tts\piper\` |
| Yüklediğin orijinal dosyalar | Kendi klasöründe kalır; yalnızca kopya alınır |

`studio-projects/`, `public/studio/`, `out/` ve `_archive/` git dışında tutulur. Bu klasörleri yedeklemek için `node_modules` ve `src-tauri/target` hariç tüm proje klasörünü kopyalaman yeterlidir:

```powershell
robocopy . "D:\yedek\kadraj" /E /XD node_modules out _archive src-tauri\target
```

---

## Proje yapısı

```text
kadraj/
  src/
    videos/
      studio/          # StudioFilm kompozisyonu, tipler, sahneler, tema
      niko/            # NikoShowcase kompozisyonu
      erlik/           # ErlikFilm ve ErlikIntro kompozisyonları
      _template/       # Yeni video şablonu
    Root.tsx           # Remotion kompozisyon kaydı
  studio/
    src/
      screens/         # Home ve Editor ekranları
      components/      # Inspector, Timeline, RenderPanel, Preview...
      lib/             # API istemcisi, ses analizi, spec yardımcıları
  src-tauri/
    src/lib.rs         # Tauri komutları, render ve TTS süreç yönetimi
    tauri.conf.json    # Pencere, CSP ve paketleme ayarları
  tools/
    render-spec.mjs    # Remotion render çalıştırıcısı
    tts/kadraj_tts.py  # EMA ve Piper köprüsü
    check-encoding.mjs # Mojibake denetimi
  public/
    niko/              # Niko demo görselleri ve sesleri
    erlik/             # Erlik demo görselleri ve sesleri
    studio/            # Çalışma zamanı proje medyası (git dışı)
  studio-projects/     # Proje JSON'ları ve yedekleri (git dışı)
  out/                 # Render çıktıları (git dışı)
```

### Mimari özet

```text
studio/src (React + Vite)
        │  Tauri invoke
        ▼
src-tauri (Rust)
        ├── spawn → tools/render-spec.mjs → Remotion → out/*.mp4
        └── spawn → tools/tts/kadraj_tts.py → EMA / Piper → WAV
```

Arayüz ayrı bir render motoru kullanmaz; doğrudan bu depodaki Remotion sürümünü çalıştırır. Bu sayede önizleme ile çıktı aynı sahne kodunu paylaşır.

---

## Komutlar

| Komut | Açıklama |
| --- | --- |
| `npm run app` | Tauri geliştirme modu (Vite + masaüstü pencere) |
| `npm run app:build` | Tam masaüstü derlemesi ve paketleme |
| `npm run app:web` | Yalnızca Vite arayüz sunucusu |
| `npm run app:web:build` | Arayüzü `studio/dist` altına derle |
| `npm run app:typecheck` | Arayüz TypeScript denetimi |
| `npm run dev` | Remotion Studio |
| `npm run compositions` | Kompozisyonları listele |
| `npm run render:niko` | NikoShowcase filmini render et |
| `npm run render:erlik` | ErlikFilm filmini render et |
| `npm run render:erlik-intro` | ErlikIntro videosunu render et |
| `npm run new:video` | Yeni Remotion video iskeleti oluştur |
| `npm run test` | Studio tip ve zamanlama testleri |
| `npm run lint` | ESLint + TypeScript denetimi |
| `npm run check:encoding` | Mojibake ve bozuk kodlama taraması |
| `npm run verify` | Kodlama + test + lint birlikte |

Rust tarafını ayrıca doğrulamak için:

```powershell
cd src-tauri
cargo check
```

---

## Doğrulama

Projede üç katmanlı bir kontrol hattı var:

```powershell
npm run verify
```

Bu komut sırasıyla kodlama taramasını, 8 birim testini ve lint/TypeScript denetimini çalıştırır. Beklenen sonuç: kodlama temiz, **8/8 test geçti**, **0 hata**.

Ek olarak:

```powershell
npm run app:typecheck
npm run app:web:build
cd src-tauri; cargo check
npx tauri build --no-bundle
```

Son doğrulamada release derlemesi alınmış ve GUI üzerinden üç seslendirme motoru da uçtan uca denenmiştir.

---

## Sorun giderme

### "Motor hazır değil" uyarısı

- İlgili paketin seçili Python'a kurulu olduğundan emin ol: `python -m pip show ema-lightning`, `python -m pip show piper-tts`.
- Antalia için `antalia-mini --help` komutunun çalıştığını kontrol et.
- Uygulama yanlış Python'u buluyorsa `KADRAJ_PYTHON` ile açıkça yol ver ve uygulamayı yeniden başlat.
- Antalia farklı bir Scripts klasöründeyse `ANTALIA_MINI` değişkenini ayarla.

### EMA veya Piper modeli indirilemiyor

İlk üretimde internet ve Hugging Face erişimi gerekir. İndirme yarıda kaldıysa tekrar dene; Piper için `%LOCALAPPDATA%\Kadraj\tts\piper` klasörünün yazılabilir olduğunu kontrol et. İndirme tamamlandıktan sonra motor çevrimdışı çalışır.

### Render başlamıyor

- Node'un PATH'te olduğunu doğrula: `node -v`.
- `out/` klasörünün yazılabilir olduğundan emin ol.
- Render panelindeki **Teknik günlük** bölümünü aç; hatayı kopyalayarak inceleyebilirsin.
- Aynı projede başka bir render sürüyorsa bitmesini bekle veya iptal et.

### Pencere kapanmıyor

Render sürerken kapanış bilinçli olarak engellenir. Render panelinden iptal et; yarım dosya otomatik silinir.

### Proje bozuldu veya eski sürüme dönmek istiyorum

**Proje ayarları → Yedek → Son yedeğe dön** ile en güncel anlık görüntüyü yükle. Daha eski bir sürüm gerekiyorsa `studio-projects/backups/<proje-id>/` altındaki `snapshot-*.json` dosyalarına bakabilirsin.

### Geliştirme sunucusu açılmıyor

Varsayılan Vite portu `1420` doluysa eski süreci kapat. Tauri geliştirme modunda ayrıca Rust derlemesinin tamamlanmasını bekle.

### WebView2 bulunamadı

Windows 10'da Microsoft Edge WebView2 Evergreen Runtime'ı kur. Windows 11'de genellikle hazırdır.

### Türkçe karakterler bozuk görünüyor

```powershell
npm run check:encoding
```

Bu tarama, yanlış kodlama çözümünden kaynaklanan tipik bozulmaları ve değiştirme karakterini yakalar. Yeni dosyaları UTF-8 olarak kaydet.

---

## Yerel-first yaklaşım

- Sunucu, hesap, abonelik ve telemetri yok.
- Projeler, medya ve render çıktıları yalnızca bu bilgisayarda tutulur.
- Ağ yalnızca üç durumda kullanılır: `npm install`, ilk EMA/Piper model indirmesi ve isteğe bağlı paket güncellemeleri.
- Çalışma zamanı verileri (`studio-projects/`, `public/studio/`, `out/`, `_archive/`) git dışındadır.
- Depo public olsa da kişisel projeler ve üretim çıktıları paylaşılmaz.

---

## Depodaki diğer kompozisyonlar

Kadraj arayüzünün yanında, aynı Remotion kurulumuyla render edilen demo kompozisyonlar da bulunur:

| Kompozisyon | Proje | Kaynak |
| --- | --- | --- |
| `NikoShowcase` | Niko AI tanıtımı | `src/videos/niko/` |
| `ErlikFilm` | Erlik uzaktan yönetim filmi | `src/videos/erlik/` |
| `ErlikIntro` | Erlik kısa açılış | `src/videos/erlik/intro.tsx` |
| `TemplateFilm` | Yeni video şablonu | `src/videos/_template/` |
| `StudioFilm` | Kadraj şablon filmi | `src/videos/studio/` |

```powershell
npm run compositions
npm run render:niko
npm run render:erlik
npm run render:erlik-intro
```

Yeni bir Remotion projesi eklemek için:

```powershell
npm run new:video
```

Bu komut klasörü oluşturur ve `src/videos/registry.ts` dosyasına kaydı ekler.

---

## Lisans

Bu depoda henüz bir açık kaynak lisans dosyası bulunmuyor. Kodun yeniden kullanımı, dağıtımı veya ticari kullanımı için depo sahibiyle iletişime geç.
