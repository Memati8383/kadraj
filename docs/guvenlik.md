# Güvenlik

Sürüm 1.0.0 · Son güncelleme: 15 Aralık 2026

Kadraj yerel-first bir masaüstü uygulamasıdır: proje dosyaları, medya ve
render çıktısı kullanıcının diskinde kalır; hesap, bulut ve uzak API yoktur.
Bu belge saldırı yüzeyini, alınan önlemleri ve bunları denetleyen kapıyı
tanımlar. Kapı: `npm run check:security` → `tools/check-security.mjs`
(18 test). Ağa çıkan bağımlılık taraması ayrı komuttur: `npm audit`.

## 1. Tehdit modeli

| Varlık | Risk | Önlem |
| --- | --- | --- |
| Arayüz (WebView) | Enjekte edilmiş script, uzak içerik | Katı CSP, yalnız `'self'` script, uzak kaynak yok |
| IPC yüzeyi | Yetkisiz komut, geniş yetki | Yetki allowlist'i, `check:ipc` sözleşmesi |
| Kullanıcı dosyaları | Yol kaçışı, üzerine yazma, sembolik bağ | Ad temizleme, kök dışına çıkma reddi, bağ reddi |
| Alt süreçler (Node, ffmpeg, Python) | Kabuk enjeksiyonu, asılı süreç | Argüman dizisi (kabuk yok), süreç ağacı öldürme, zaman aşımı |
| Ağ | Model indirme, güncelleme | Yalnız isteğe bağlı indirme + SHA-256; güncelleme kullanıcı onaylı |
| Tedarik zinciri | Ele geçirilmiş paket | Kilit dosyaları, `npm audit`, SHA sabitli action'lar |

Kapsam dışı: fiziksel erişim, işletim sistemi hesabı ele geçirilmesi, kötü
niyetli eklenti yükleme. Bunlar ürün sınırının dışında ve belgede iddia
edilmiyor.

## 2. İçerik güvenliği politikası (CSP)

Üretim CSP'si `src-tauri/tauri.conf.json` → `app.security.csp`:

| Yönerge | Değer | Gerekçe |
| --- | --- | --- |
| `default-src` | `'self'` | Varsayılan kapalı |
| `script-src` | `'self'` | Satır içi script yok; `unsafe-eval` yok |
| `style-src` | `'self' 'unsafe-inline'` | React `style` özniteliği; 1.1.0'da nonce'a taşınacak |
| `img-src` / `media-src` | `'self' asset: http://asset.localhost blob: data:` | Yerel medya, küçük resim, blob oynatma |
| `font-src` | `'self' data:` | Gömülü alt küme fontlar |
| `connect-src` | `'self' ipc: http://ipc.localhost` | Yalnız IPC; dış ağ yok |
| `worker-src` | `'self' blob:` | Remotion kare işçileri |
| `object-src` | `'none'` | Gömülü nesne yok |
| `base-uri` | `'self'` | `<base>` kaçırma engeli |
| `frame-ancestors` | `'none'` | Çerçeveleme yok |
| `form-action` | `'self'` | Form hedefi sabit |

`devCsp` yalnız `npm run app:web` sırasında kullanılır ve Vite HMR için
`'unsafe-eval'` taşır; üretim derlemesinde geçerli değildir. Kapı, üretim
CSP'sinde `'unsafe-eval'`, `script-src 'unsafe-inline'`, joker (`*`) veya
uzak `http(s)` kaynak bulursa kırılır.

## 3. Yetkiler

`src-tauri/capabilities/default.json` yalnız iki izin taşır:

| İzin | Ne verir |
| --- | --- |
| `core:default` | Pencere, olay, yol çekirdek API'leri |
| `dialog:default` | Dosya/klasör seçimi |

Allowlist `tools/check-security.mjs` → `ALLOWED_PERMISSIONS` içindedir. Yeni
izin eklemek için:

1. İznin ne verdiğini ve neden gerektiğini yorum olarak yaz.
2. `ALLOWED_PERMISSIONS`'a gerekçesiyle ekle.
3. `npm run check:security` + `npm run check:ipc` yeşil olsun.
4. Gerekiyorsa ADR yaz (`docs/adr/`).

`shell:`, `fs:`, `http:` gibi geniş izinler yoktur; dosya işlemleri kendi
Rust komutlarımızdan geçer. Varlık protokolü kapsamı (`assetProtocol.scope`)
**boştur**; izin çalışma anında `allow_directory(public, out)` ile verilir.
Statik joker kapsam yasaktır.

## 4. Dosya sistemi ve alt süreçler

- **Ad temizleme:** `sanitize_file_name`, `sanitize_name`, `truncate_file_name`,
  `escape_reserved_name` — Windows ayrılmış adları, kontrol karakterleri ve
  uzunluk sınırı.
- **Kök dışına çıkma:** `is_safe_relative` + `relative_to`; proje dışına
  yazan yol reddedilir.
- **Sembolik bağ:** kopyalama ve temizlik yığınları bağ görürse durur
  (`copy_dir_all`, `cleanup_orphans`).
- **Eşzamanlılık:** çıktı adı `reserve_output` ile kilitlenir; spec yazımı
  `.lock` + günlük (`journal`) + kurtarma ile atomiktir (A/02).
- **Alt süreç:** Node/ffmpeg/Python argüman dizisiyle çağrılır (kabuk yok);
  `creation_flags(CREATE_NO_WINDOW)`, iptalde süreç ağacı öldürülür.

## 5. Sırlar ve tedarik zinciri

- **Sır taraması:** özel anahtar, AWS erişim anahtarı, GitHub/OpenAI/Slack
  token kalıpları her koşuda 645 dosyada aranır. Bugün 0 bulgu.
- **Yok sayma:** `.gitignore` `.env`, `*.pem`, `*.pfx`, `*.key`, `*.p12`
  kalıplarını taşır; kapı bunların varlığını denetler.
- **Kilit dosyaları:** `package-lock.json` ve `src-tauri/Cargo.lock` depoda;
  kapı yokluğunu bulgu sayar.
- **Bağımlılık taraması:** `npm audit --omit=dev --audit-level=high` ve
  `npm run check:audit` (`cargo audit`, RustSec) CI'da koşar. 15 Aralık 2026:
  npm 272 üretim bağımlılığı **0 açık**; Rust 413 crate **0 açık**, 1 gerekçeli
  istisna (`.cargo/audit.toml`). `--deny warnings` yanked crate'i de kapıya
  takar; ilk koşuda bulunan yanked `serde 1.0.229` → **1.0.230** yükseltildi.
- **SBOM:** `npm run sbom` CycloneDX 1.5 üretir (`docs/kanit/C04/sbom/`); sürüm
  hattı bu dosyaları doğrulayıp asset olarak yayımlar. Envanterdir; paket
  imzası/provenance yerine geçmez.
- **CI eylemleri:** tüm dış action'lar 40 haneli SHA'ya sabit (C/02).

## 6. Ağ kullanımı

| Durum | Adres | Onay | Doğrulama |
| --- | --- | --- | --- |
| Whisper modeli indirme | Hugging Face / whisper.cpp | Kullanıcı düğmesi | SHA-256 (boyut + hash) |
| Güncelleme denetimi | GitHub Releases | Kullanıcı onayı | HTTPS + SHA-256 (güncelleme altyapısı henüz yok) |
| Render | — | — | Ağ yok |

Model indirme dışında uygulama çalışırken dış ağa çıkılmaz. Dağıtım ve
güncelleme politikası `docs/adr/003-dagitim-ve-guncelleme.md` ile tanımlıdır:
paketler kod imzasız yayımlanır, bütünlük SHA-256 ile doğrulanır; güncelleme
altyapısı bu sürümde yoktur.

## 7. Açık kalemler (1.1.0)

1. **Provenance/SLSA imzası yok.** `cargo audit` ve SBOM artık var (C/04);
   eksik olan, SBOM'un üretilen pakete kriptografik olarak bağlanması
   (SLSA attestation) ve paket imzası. ADR 003'teki imzasız dağıtım kararı
   sürüyor.
2. **`style-src 'unsafe-inline'`.** React satır içi stilleri için gerekli;
   nonce veya hash tabanlı politikaya geçiş planlanıyor.
3. **Sızma testi ve tehdit modeli gözden geçirmesi yok.** Bu belge içeriden
   yazıldı; dış göz 1.1.0'da önerilir.
4. **Yayın imzasız ama bütünlük doğrulanabilir** — `release.yml` imzasız paket
   üretir, özetleri doğrular ve taslak sürüme yükler; `v1.0.0` yayımlandı.
   Yayımlanmış paketle indirme uyarısı gözlendi; “Ek bilgi → Yine de çalıştır”
   ile kurulum sihirbazı açıldı (`docs/kanit/B05/smartscreen.md`). Kurulum ve
   kaldırma Windows Sandbox'ta otomatik koşuyor.
5. **`npm audit` ağa bağlıdır.** Kayıt sunucusu erişilemezse CI adımı
   başarısız olur; bu bilinçli (sessizce atlanmasındansa kırılması yeğ).

## 8. İlgili belgeler

- `docs/kanit/C04-guvenlik.md` — önce/sonra, komut çıktıları.
- `docs/adr/003-dagitim-ve-guncelleme.md` — dağıtım, güncelleme ve bütünlük.
- `docs/ci-kapilari.md` — kapıların CI'daki yeri.
- `docs/kod-sagligi.md` — bastırma ve hata ayıklama çıktısı kuralları.
