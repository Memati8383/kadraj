# Değişiklik günlüğü

Bu dosya sürüm notlarının **tek kaynağıdır**. `.github/workflows/release.yml`,
etiketle tetiklenen yayında `## <sürüm>` başlığının altındaki bölümü olduğu gibi
GitHub Releases notları olarak kullanır. Yeni sürüm eklerken en üste yeni bir
`## <sürüm> — <başlık> (<tarih>)` bölümü yazın; alt başlıklar `###` olmalıdır.

Proje sürümü tek kaynaktan yönetilir: `package.json`, `src-tauri/Cargo.toml`,
`src-tauri/tauri.conf.json` ve site aynı numarayı taşır (`npm run check:version`).

## 1.0.0 — ilk herkese açık sürüm (2026-12-15)

Kadraj'ın yayımlanan ilk sürümü. Windows 10/11 üzerinde çalışan, verisi
bilgisayardan çıkmayan bir video atölyesi: proje kurgusu, Türkçe seslendirme,
altyazı, render ve masaüstü paketleme tek uygulamada. Video motoru
**Remotion 4.0.549**, masaüstü kabuk **Tauri 2**, arayüz **React 19**.

### Kurgu

- **Yedi hazır akış, üç görünüm:** Editoryal (açık zemin, serif), Tech (koyu
  zemin, neon) ve Minimal (yüksek kontrast, turuncu).
- **Dokuz sahne düzeni:** açılış, özellik, bölünmüş, istatistik, galeri, alıntı,
  karşılaştırma, numaralı liste ve kapanış.
- Sahne bazlı vurgu rengi ve açık/koyu zemin seçimi.
- Geçişler: yok, kararma, kaydırma ve perde; süre kare cinsinden ayarlanır.
- Çıktı: 1920×1080, 1080×1920 veya 1080×1080; 24, 30 veya 60 fps. Kare hızı
  değişince sahne, geçiş ve seslerin saniye cinsinden zamanlaması korunur.

### Zaman çizelgesi

- Yatay yakınlaştırma, tıklanabilir oynatma imleci ve 7 piksel eşikle çalışan
  hizalama (snap).
- Sürükle-bırak sıralama; sahne ve klip taşıma.
- Klip başı/sonu için kırpma tutamaçları ve dalga formu.
- Giriş/çıkış kararma süreleri, klip ses seviyesi ve sessize alma.
- Müzik kısma (ducking): seslendirme başlarken müzik yumuşak geçişle iner;
  oran ayarlanabilir.
- Geri al / yinele ve sahne silme onayı.

### Seslendirme

- **Üç yerel motor:** Antalia-2 Mini, EMA Lightning ve Piper DFKI.
- Proje varsayılanı ve klip bazlı motor seçimi.
- Üretilen klip metni ve konuşma hızını saklar; **Yeniden üret** aynı motoru
  kullanır.
- Motor kurulu değilse yalnızca o seçenek devre dışı kalır; uygulamanın kalanı
  çalışmaya devam eder.
- Metin dosya üzerinden geçer, çıktı WAV olarak taşınır; Türkçe karakterlerde
  komut satırı kaçış sorunu yaşanmaz.
- Model indirmeleri SHA-256 ile doğrulanır, yarıda kalan indirme kaldığı yerden
  devam eder.

### Altyazı

- Yerel **whisper.cpp** ile otomatik altyazı; model yoksa altyazı üretilmez ve
  indirme önerilir.
- Kelime token'ları satırlara birleştirilir, `startFrame` / `trimStart` /
  `playFrames` ile sahne zamanına oturtulur.
- Altyazı düzenleme, arama/tam eşleşmeyle toplu değiştirme, çakışma ve
  okunabilirlik uyarıları.
- WebVTT dışa aktarma; 10 MB dosya sınırı.

### Render

- **Üç kalite preset'i:** Taslak (yarı ölçek, en hızlı), Dengeli (tam ölçek) ve
  Yüksek (tam ölçek, arşiv).
- İlerleme yüzdesi, aşama bilgisi, süre tahmini ve iptal.
- Render sırasında dosya adı ve kalite kilitlenir; pencere kapanışı engellenir;
  iptalde yarım dosya silinir.
- Aynı proje için ikinci render reddedilir (Rust tarafında atomik rezervasyon).
- Render kuyruğu: işler tek tek çalışır, her iş sıraya eklendiği andaki spec
  görüntüsüyle render edilir; iş öne/geriye taşınabilir, başarısız veya iptal
  edilen iş özgün ayarlarıyla yeniden sıraya eklenebilir.
- **Ses normalizasyonu:** iki geçişli `loudnorm` ile **-16 LUFS**, **-1.5 dBTP**,
  LRA 11; ardından 320 kb/s AAC ile remux. Ses kanalı yoksa, ffmpeg bulunamazsa
  veya ölçüm başarısızsa normalizasyon atlanır ve render başarılı sayılır.
- Efektli sahnelerde `gl: "angle"` ve `webgl2`; süreç içi paket önbelleği
  (`KADRAJ_BUNDLE_CACHE=0` kapatır), kısmi render (`KADRAJ_RENDER_RANGE`) ve
  donanım kodlayıcı kontrolü (`KADRAJ_HW_ACCEL=disable`).
- Çıktılar `out/` altına yazılır; son render kayıtları ve teknik günlük paneli.

### Proje yönetimi ve veri dayanıklılığı

- Otomatik kayıt; her kayıtta önceki sürüm `.bak` olarak saklanır.
- En çok iki dakikada bir anlık görüntü; proje başına son 10 görüntü tutulur.
- **Son yedeğe dön** en yeni anlık görüntüyü, yoksa `.bak` dosyasını kullanır.
- Dışa/içe aktarma: `project.json` + `assets/adopted/`; içe aktarılan proje yeni
  kimlik alır, mevcut projelerin üzerine yazmaz.
- Proje çoğaltma, depolama temizliği (bağlı olmayan varlıkları bulup onayla
  silme) ve proje silme (JSON + varlık klasörü).
- Kapanışta bekleyen değişiklikler yazılır; yarım kalan yazma onarılır.

### Arayüz ve erişilebilirlik

- Türkçe arayüz; teknik terimler kullanıcıya görünen yerde Türkçeleştirilir.
- Klavye kısayolları ve modal açıkken editör kısayollarının devre dışı kalması.
- Ekran okuyucu etiketleri, Inspector klavye sekmeleri, ilerleme ve kırpma
  bilgisinin erişilebilir sunumu.
- Odak tuzağı ve iç içe modallarda referans sayımlı `inert` yönetimi.
- `prefers-reduced-motion` altında hareketlerin kapanması; giriş animasyonları
  yalnız `transform`/`opacity` üzerinden.
- Hata metinleri tek kaynaktan üretilir (`npm run check:errors`).

### Tanıtım sitesi

- `site/` altında statik tanıtım sayfası: yedi şablon galerisi, dokuz sahne
  düzeni, seslendirme ve render bölümleri.
- **Şablonu incele** ile gerçek sahne listesi, süre, geçiş, görünüm ve tarayıcıda
  oynayan kayıt (Remotion Player, ayrı Vite derlemesi).
- `lisans.html` ve `gizlilik.html` belge sayfaları; gerçek arayüz görseli ve
  sessiz örnek video.
- CDN veya takip kodu yok; fontlar yerelden yüklenir. Landmark'lar, mobil menü,
  canonical/robots/sitemap, paylaşım kartı ve erişilebilirlik kapıları.
- Yayın: <https://memati8383.github.io/kadraj/> (GitHub Pages, `pages.yml`).

### Güvenlik ve gizlilik

- **Yerel-first:** proje, medya ve render verisi bilgisayardan çıkmaz; telemetri
  ve çökme raporu gönderimi yoktur, çökme kayıtları yalnız yerelde tutulur.
- Ağ yalnızca model indirmeleri ve (kullanıcı onayıyla) paket indirme içindir.
- Katı CSP ve Tauri yetki allowlist'i; sır taraması ve kilit dosyası denetimi
  (`npm run check:security`).
- Tanılama çıktıları tek yazma kaynağından üretilir, kişisel veri maskelenir
  (`npm run check:diagnostics`).

### Dağıtım

- Windows paketleri: **NSIS `.exe`** ve **MSI** (`bundle.targets = ["nsis","msi"]`).
- Paketler **kod imzasız** dağıtılır; imza hattın parçası değildir
  (`docs/adr/003-dagitim-ve-guncelleme.md`). Bütünlük **SHA-256** ile doğrulanır:
  her paket için `checksums.txt` üretilir ve sürüm sayfasında yayımlanır;
  kullanıcı `Get-FileHash` ile karşılaştırır (`docs/kullanim-kilavuzu.md`).
- Windows bu nedenle **SmartScreen "Tanınmayan uygulama"** uyarısı gösterir;
  *Ek bilgi → Yine de çalıştır* normal kurulum yoludur.
- Etiketle tetiklenen iş akışı paketi üretir, özetleri doğrular ve **taslak**
  GitHub Releases kaydına yükler; yayın insan onayıyla yapılır.
- Windows Sandbox'ta otomatik kurulum testi: sessiz kurulum, ilk açılış,
  kararlılık, çökme günlüğü, kaldırma, yeniden kurulum ve ikinci kaldırma
  (`npm run sandbox:test`, 11 adım).

### Kalite kapıları (15 Aralık 2026, bu derleme)

| Kapı | Sonuç |
| --- | --- |
| `npm run verify` | 259 test geçti |
| Kapsam | satır %88,21 · dal %82,54 · fonksiyon %89,82 |
| `cargo test` | 31 test geçti |
| `cargo fmt --check` + `cargo clippy -- -D warnings` | temiz |
| `cargo audit` (RustSec) | 413 crate, 0 açık, 1 gerekçeli istisna (chrono, derlemeye girmiyor) |
| CycloneDX SBOM | Rust 252 + npm 367 bileşen, sürümle yayımlanır |
| `npm run check:*` | 24 zorunlu kapı; kodlama, hata dili, sürüm, iş akışı, kod sağlığı, güvenlik, tanılama, gizlilik |
| Whisper model matrisi | 5/5 model gerçek sesle transkript etti (`docs/kanit/B09/model-matrix-long.json`) |
| `npm run check:site` | site yapısı, canonical/robots/sitemap, paylaşım kartı |
| REUSE | lisans uyumu tam |
| Windows Sandbox | 11/11 adım (`docs/kanit/B05/sandbox-son.md`) |

### 15 Aralık 2026 yeniden yayını (aynı sürüm numarası: 1.0.0)

İlk yayımdan sonraki aynı gün bulunan iki hata düzeltildi ve `v1.0.0` paketi
yeniden üretildi:

- **`large-v3-turbo` transkripti düzeltildi.** İlk paket whisper.cpp 1.5.5
  indiriyordu; bu sürüm `large-v3-turbo` modelini yükleyemiyordu
  (`unknown DTW preset 'large.v3.turbo'` ve hizalama kafası hatası). Çalışma
  zamanı 1.7.6'ya yükseltildi; Windows arşivinin `Release/` yerleşimi beklenen
  `build/bin/` konumuna taşınıyor ve eski kurulum sürüm işaretiyle ayırt
  edilip yeniden indiriliyor.
- **Tanılama kapısı çok satırlı çağrıları da okuyor.** `cargo fmt` iki
  `diagnostics::record` çağrısını satırlara böldükten sonra `check:diagnostics`
  yanlış bulgu üretiyordu; denetçi artık parantez dengesini izliyor.
- **`cargo fmt --check` CI kapısına bağlandı** (24 zorunlu kapı).
- Beş Whisper modelinin hepsi gerçek sesle doğrulandı (sentetik İngilizce
  fixture; Türkçe WER ölçülmedi).

### Bilinen sınırlar

- **Kod imzası yok (tasarım):** SmartScreen uyarısı her indirmede görülebilir;
  imza şartı arayan kurumsal politikalar Kadraj'ı engelleyebilir.
- **Otomatik güncelleme yok:** güncelleme politikası kullanıcı onaylıdır, ancak
  `tauri-plugin-updater` altyapısı bu sürümde bulunmaz; yeni sürüm elle indirilir.
- Yalnız Windows: macOS ve Linux derlemesi yok.
- Render ve küçük resim üretimi için **Node.js** gerekir; paket Node içermez.
- Whisper model matrisi sentetik İngilizce sesle ölçüldü; Türkçe transkript
  kalitesi (WER) bu sürümde ölçülmedi, kullanıcı çıktısı düzeltilmeden yayına
  alınmamalıdır.
- CycloneDX SBOM üretilip yayımlanır ve `cargo audit` CI'dadır; paketi SBOM'a
  kriptografik olarak bağlayan SLSA provenance / paket imzası yoktur.
- NVDA oturumuyla ekran okuyucu doğrulaması ve 20 ardışık CI koşusu bu sürümde
  yok.
- `src-tauri/src/lib.rs` tek dosyada; modül ayrımı canlı IPC doğrulaması
  gerektirdiği için karar bekliyor.
