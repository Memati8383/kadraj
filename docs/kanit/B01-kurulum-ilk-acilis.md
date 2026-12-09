# B/01 — Kurulum ve ilk açılış kanıtı

Tarih: 14 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

## Kapsam

İlk açılışta ortamın gerçekten hazır olup olmadığını söyleyen, eksikleri tek
tıkla onaran ve kullanıcıyı örnek projeye ya da şablon seçimine yönlendiren
kurulum akışı. Paketler kod imzasız dağıtılır; gerçek kurulum ve kaldırma
testi temiz bir Windows VM'de yapılmalıdır.

## Önce

- Ana ekranda yalnızca Node.js ve seslendirme motoru eksikse görünen bir
  `env-banner` vardı.
- Çalışma klasörlerinin varlığı, proje kökünün yazılabilirliği ve eski geçici
  dosyalar hiç denetlenmiyordu.
- Kullanıcıya ilk açılışta ne yapacağını söyleyen bir karşılama akışı yoktu.
- Eksik klasörü oluşturmak veya artık `*.tmp.*` dosyalarını temizlemek için
  kullanıcı elle müdahale ediyordu.
- `get_environment` yalnızca Node ve TTS durumunu döndürüyordu; onarım komutu
  yoktu.

## Sonra

### Rust arka ucu

`src-tauri/src/lib.rs` içine iki yeni IPC komutu eklendi:

| Komut | Dönen | Denetim / eylem |
| --- | --- | --- |
| `get_health` | `HealthReport` | Node.js sürümü, proje kökü yazılabilirliği, `studio-projects` / `out` / `public/studio`, 1 saatten eski geçici dosyalar, TTS motorları, Whisper modelleri |
| `repair_environment` | `RepairReport` | Eksik çalışma klasörlerini oluşturur, eski geçici dosyaları siler; yapılanları ve yeni sağlık raporunu döndürür |

- Durumlar `ok`, `warn`, `error`, `optional` olarak ayrılır. `error` yalnızca
  Node.js yoksa/desteksizse veya proje kökü yazılamıyorsa verilir; `warn`
  onarılabilir eksikleri bildirir.
- Onarım yalnızca bilinen geçici dosya kalıplarını (`*.tmp.mp4`, `*.tmp.wav`,
  `*.tmp.m4a`, `*.bak`, `*.swap.bak`, `*.kadraj-lock`, `*.json.lock`,
  `.*.json.tmp`) ve 1 saatten eski dosyaları siler. Proje JSON'ları, render
  çıktıları ve kullanıcı medyası kapsam dışıdır.
- Sağlık denetimi ve onarım `spawn_blocking` içinde çalışır; arayüz donmaz.

### Arayüz

- **İlk kurulum paneli**: İlk açılışta sağlık raporu otomatik alınır ve ana
  ekranın üstünde özet gösterilir. Panel “Örnek projeyle başla”, “Sağlık
  raporu” ve “Atla” eylemlerini sunar. Kapatıldığında
  `kadraj.onboarding.v1` anahtarı yazılır; sonraki açılışlarda görünmez.
- **Sağlık düğmesi**: Üst çubuktaki “Sağlık” düğmesi raporu her zaman açar;
  engel varsa düğmede `!` rozeti görünür.
- **Sağlık modalı**: Her denetim etiketi, ayrıntısı ve durumuyla listelenir.
  “Yeniden denetle” raporu tazeler; “Sorunları onar” yalnızca onarılabilir
  kalem varsa etkindir. Onarım sonrası yapılan işlemler ve yeni rapor aynı
  modalda gösterilir.
- **Hata görünürlüğü**: Sağlık komutu başarısız olursa ana ekranda `role=alert`
  taşıyan bir uyarı çıkar; sessiz başarısızlık yoktur.
- Tüm yeni metinler Türkçedir; modal `document.body` portalına çizilir,
  odak tuzağı ve Escape davranışı mevcut `Modal` bileşeninden gelir.

### Önizleme

`studio/src/lib/preview.ts`, `get_health` ve `repair_environment` komutlarını
bellek içi sağlıklı bir ortamla taklit eder; tarayıcı önizlemesinde de akış
görülebilir.

## Kanıt

### Rust testleri

```text
cargo test --manifest-path src-tauri/Cargo.toml
...
test result: ok. 24 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out
```

Yeni testler:

- `gecici_dosya_adi_matrisi` — 8 geçici ad kalıbı eşleşir, 4 normal ad
  eşleşmez.
- `saglik_raporu_eksikleri_bildirir_ve_onarim_temizler` — eksik klasör ve eski
  `eski.tmp.mp4` uyarı olarak raporlanır; `repair_at` klasörleri oluşturur,
  dosyayı siler ve sonraki rapor `stale-files` için `ok` döner.

### IPC sözleşmesi

```text
npm run check:ipc
IPC: 30 çağrı · 30/30 komut · 0 bulgu
```

İki yeni komut arayüz çağrıları ve Rust işleyicileriyle eşleşir.

### Arayüz kapıları

```text
npm run verify
tests 77 · pass 77 · fail 0
eslint + tsc + studio typecheck temiz
check:encoding: 226 dosya temiz

node tools/a11y-audit.mjs
PASS site 1280px · 0 ihlal · 1 belirsiz · kontrast 263 öğe, 0 başarısız
PASS site 390px · 0 ihlal · 1 belirsiz · kontrast 255 öğe, 0 başarısız
PASS studio-home 1280px · 0 ihlal · 1 belirsiz · kontrast 85 öğe, 0 başarısız
PASS studio-home 390px · 0 ihlal · 1 belirsiz · kontrast 67 öğe, 0 başarısız
PASS studio-editor 1280px · 0 ihlal · 2 belirsiz · kontrast 97 öğe, 0 başarısız
PASS studio-editor 390px · 0 ihlal · 2 belirsiz · kontrast 92 öğe, 0 başarısız
Toplam 0 ihlal · 0 kontrast hatası · 0 odak halkası eksiği · 0 hareket ihlali

node tools/responsive-audit.mjs --all
site: 8/8 PASS · studio: 8/8 PASS · 0 taşma · 0 küçük hedef
```

İlk kurulum paneli ana ekrana yeni metin düğümleri eklediği için axe, kontrast,
klavye ve reduced-motion taraması yeniden çalıştırıldı; sonuçlar
`docs/kanit/B03/`, ekran görüntüleri `docs/kanit/B04/` altında güncellendi.

### Derleme

```text
npm run app:web:build
✓ built in 6.38s
```

## Artefaktlar

- `src-tauri/src/lib.rs` — `get_health`, `repair_environment`, sağlık/onarım
  yardımcıları ve iki yeni test.
- `studio/src/lib/api.ts` — `HealthReport`, `RepairReport`, `getHealth`,
  `repairEnvironment`.
- `studio/src/screens/Home.tsx` — ilk kurulum paneli, sağlık düğmesi, sağlık
  modalı, onarım akışı ve hata uyarısı.
- `studio/src/theme/02-home.css` — ilk kurulum ve sağlık listesi stilleri.
- `studio/src/lib/preview.ts` — önizleme komutları.
- `docs/kanit/B03/`, `docs/kanit/B04/` — yeniden üretilen erişilebilirlik ve
  duyarlılık kanıtları.

## Kalan risk ve engel

- **Kurulum/kaldırma otomatik sınanıyor.** `npm run sandbox:test` imzasız NSIS
  paketini Windows Sandbox'ta kurar, açar ve kaldırır (11/11 adım). SmartScreen
  uyarısı kullanıcıya açıkça bildirilir; gerçek indirme oturumu gözlemi B/05'te
  açık.
- İlk kurulum paneli yalnızca yerel `localStorage` anahtarını kullanır; çok
  kullanıcılı makinede her Windows kullanıcısı kendi ilk açılışını görür. Bu
  bilinçli bir tercihtir.
- Onarım eski geçici dosyaları siler; 1 saatten yeni yarım dosyalar süren bir
  işlemin parçası olabileceği için korunur. Kilitli dosya silinemezse hata
  görünür ve diğer işlemler durdurulmaz.
- Node.js kurulumu uygulama tarafından otomatik yapılmaz; kullanıcıya resmî
  indirme bağlantısı verilir. Paketlenmiş sürümde Node.js gereksinimi 1.1.0
  için gömülü çalışma zamanı seçeneğiyle yeniden değerlendirilebilir.
