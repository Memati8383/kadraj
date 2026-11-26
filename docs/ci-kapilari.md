# CI kapıları ve sürüm matrisi

Sürüm 1.0.0 · Son güncelleme: 15 Aralık 2026

Bu belge hangi iş akışının neyi koruduğunu, hangi sürüm/ortam matrisinde
koştuğunu ve yeni bir kapının nasıl ekleneceğini anlatır. Kapıların listesi
`tools/check-workflows.mjs` içindeki `REQUIRED_GATES` ile **tek kaynaktan**
doğrulanır: bir kapı iş akışından silinirse `npm run check:workflows` kırılır.

## 1. İş akışları

| Dosya | Tetikleyici | Ne yapar | Süre sınırı |
| --- | --- | --- | --- |
| `verify.yml` | `push`, `pull_request`, `workflow_call` | Web kapıları (Node 22 + 24 matrisi) ve Rust testleri (Windows) | 20 / 45 dk |
| `pages.yml` | `main` ve `v*` etiketi, ilgili yollar | Önce `verify.yml`, sonra siteyi GitHub Pages'e yayımlar | 20 dk |
| `release.yml` | `v*` etiketi | Önce `verify.yml`, sonra **imzasız** Windows paketi + SHA-256 | 60 dk |

`pages.yml` ve `release.yml` doğrudan yayımlamaz: ikisi de `verify.yml`'i
`uses:` ile çağırır ve `needs:` ile ona bağlıdır. Yayın kapısı atlanamaz.

## 2. Kapı envanteri

`verify.yml` → `web` işi (Ubuntu, Node 22 ve 24):

| Kapı | Neyi korur |
| --- | --- |
| `npm run verify` | Kodlama, hata dili, sürüm, iş akışı, test, kapsam, lint zinciri |
| `npm run check:version` | Beş kaynakta tek sürüm (aşağıya bakın) |
| `npm run check:workflows` | Bu belgenin kuralları: SHA, permissions, timeout, injection, zorunlu kapılar |
| `npm run check:coverage` | Dosya eşikleri ve geri düşüş kilidi (C/01) |
| `npm run check:health` | Dosya bütçesi, gerekçeli bastırma, hata ayıklama çıktısı (C/03) |
| `npm run check:security` | CSP, yetki allowlist'i, sır taraması, kilit dosyaları (C/04) |
| `npm audit --omit=dev --audit-level=high` | Bağımlılık güvenlik açıkları (C/04) |
| `npm run check:diagnostics` | Tek yazma kaynağı, seviye/kapsam sözleşmesi, maskeleme (C/05) |
| `npm run check:privacy` | Telemetri yok, ağ uçları allowlist'te, politika belgesi (D/02) |
| `npm run check:ipc` | Rust komutları ↔ arayüz `invoke` çağrıları |
| `npm run check:assets` | Medya hash'leri ve `staticFile` referansları |
| `npm run check:errors` | Tek kaynak hata metni, gerekçesiz sessiz catch yok |
| `npm run check:brand` | Token, ikon, hareket, marka dosyaları |
| `npm run app:web:build` | Arayüz üretim derlemesi (bozuk CSS/font import'u) |
| `npm run bench` + `bench:gate` | Performans bütçesi: ölçülebilir kalem %10 aşarsa kırılır |
| `npm run site:build` + `check:site` | Tanıtım sitesi verisi, oynatıcı, bağlantılar |
| `pipx run reuse lint` | REUSE 3.3: her dosyada telif ve lisans |

`verify.yml` → `rust` işi (Windows, Node 22):

| Kapı | Neyi korur |
| --- | --- |
| `cargo check` | Derleme |
| `cargo fmt --check` | Biçim: kod değişmeden bozulma yakalanır (C/03) |
| `cargo clippy -- -D warnings` | Lint: uyarı kapıdır (C/03) |
| `cargo test` | Dosya yazma, onarım, model doğrulama, komut sözleşmesi |
| `npm run check:audit` | RustSec danışma taraması (`cargo audit`, uyarı = hata; ağ gerekir) |

Toplam **24** zorunlu kapı `tools/check-workflows.mjs` → `REQUIRED_GATES`
içinde listelenir; biri `verify.yml`'den silinirse `check:workflows` kırmızı
olur.

## 3. Sürüm matrisi

| Boyut | Kapsam | Gerekçe |
| --- | --- | --- |
| İşletim sistemi | Windows 10/11 x64 | Ürün yalnız Windows'a paketleniyor; Rust işi de Windows'ta koşar |
| Node | 22 ve 24 | `engines` iki sürüme izin veriyor; render hattı Node'da çalışır |
| Rust | `stable` (runner varsayılanı) | `rust-toolchain.toml` yok; sürüm sabitlemesi 1.1.0 önerisi |
| Paket biçimi | NSIS `.exe` + MSI `.msi` | `tauri.conf.json` hedefleri |
| Sürüm kaynakları | 5 dosya | `package.json`, `Cargo.toml`, `Cargo.lock`, `tauri.conf.json`, `site/index.html` |

Sürümü yükseltirken beş kaynağın hepsi aynı anda değişir; `check:version`
biri kalırsa kırılır.

## 4. İş akışı kuralları

`tools/check-workflows.mjs` her koşuda şunları denetler:

1. **`pull_request_target` yasak** — ayrıcalıklı bağlamda fork kodu çalıştırır.
2. **Action'lar SHA'ya sabit** — `@v5` gibi oynak etiket kabul edilmez; 40
   haneli commit SHA'sı ve isteğe bağlı `# v5` yorumu gerekir.
3. **`permissions:` zorunlu** — iş akışı düzeyinde en az yetki beyan edilir
   (`contents: read`); yayın işleri kendi `permissions` bloğunu açar.
4. **`timeout-minutes` zorunlu** — asılı kalan koşu dakika yakmaz. Yeniden
   kullanılan iş akışı çağıran işler muaftır (GitHub bu alana izin vermez).
5. **`run:` içine ifade gömülemez** — `${{ github.event… }}`, `${{ inputs… }}`
   ve `${{ github.head_ref }}` script injection'a açıktır; değerler `env:`
   üzerinden geçirilir. `runner.os` ve `hashFiles(...)` serbesttir.
6. **Zorunlu kapılar ve çağıranlar** — `verify.yml` tüm kapıları koşmalı;
   `pages.yml` ve `release.yml` `verify.yml`'i çağırmalı.

Ek olarak `verify.yml` düzeyinde:

- `concurrency.group: verify-<workflow>-<ref>`, `cancel-in-progress: true` —
  aynı dala art arda push edildiğinde eski koşu iptal edilir.
- `strategy.fail-fast: false` — Node 22 kırılsa da 24'ün sonucu görülür.

## 5. Yeni kapı nasıl eklenir

1. Komut `package.json`'a eklenir ve yerelde çalıştırılır.
2. `verify.yml` → `web` işine bir `run:` adımı eklenir (yorumuyla birlikte).
3. `tools/check-workflows.mjs` → `REQUIRED_GATES` listesine komut yazılır.
4. Bu belgedeki envanter tablosuna satır eklenir.
5. `npm run check:workflows` ve `npm run verify` yeşil olmadan birleşmez.

Adım 3 atlanırsa kapı sessizce silinebilir; bu yüzden kapı listesi belgeye
değil koda bağlıdır.

## 6. Yerel eşdeğerlik

`npm run verify`, CI'daki `web` işinin kapı zincirini birebir çalıştırır
(kodlama → hata dili → sürüm → iş akışları → kod sağlığı → güvenlik → tanılama → gizlilik → test → kapsam → lint). Farklar:

- `app:web:build`, `bench:gate`, `site:build`, `check:site`, `reuse lint`
  `verify` içinde değildir; `npm run audit:all` hepsini koşar.
- Node matrisi ve Rust testleri yerelde tek sürümle koşar.
- Windows'a özgü paketleme (`npm run app:build`) yalnız `release.yml`'de.
- `npm run sandbox:test` GitHub runner'da koşmaz (iç içe sanallaştırma yok);
  yerelde Windows Sandbox'ta kurulum/açılış/kaldırma testini otomatik yapar,
  kanıtı `docs/kanit/B05/sandbox-son.md` olur. Ayrıntı: `tools/sandbox/README.md`.

## 7. Dürüst sınırlar (1.1.0)

1. **Yayınlanan paket imzasız; indirme uyarısı gözlendi.** `release.yml` imzasız
   paket ve SHA-256 özeti üretir, özetleri doğrular ve **taslak** GitHub Releases
   kaydına yükler; yayını insan onayıyla yapılır. `v1.0.0` bu akışla yayımlandı
   ve yayımlanmış paketle gerçek indirme + SmartScreen uyarısı kaydedildi;
   “Ek bilgi → Yine de çalıştır” ile **Kadraj Kurulumu** açıldı
   (`docs/kanit/B05/smartscreen.md`). Kurulum/açılış/kaldırma Windows Sandbox'ta
   ayrı kanıtla 11/11 koşuyor (`npm run sandbox:test`).
2. **macOS/Linux derlemesi yok** — ürün kapsamı dışı; platform matrisi
   genişlerse `runs-on` matrisi ve paket hedefleri eklenir.
3. **`actionlint`/`zizmor` koşmuyor** — iş akışı denetimi kendi aracımızla;
   harici denetleyici 1.1.0'da eklenebilir (yeni bir bağımlılık kararı).
4. **Provenance yok, SBOM var** — `npm audit` ve `cargo audit` (RustSec) kapıda;
   `release.yml` CycloneDX SBOM üretip doğruluyor ve asset olarak yüklüyor
   (`docs/kanit/C04/sbom/`). Eksik olan SLSA provenance / paket imzası (ADR 003).
5. **20 ardışık CI koşusu kanıtı yok** — bu ortamda GitHub Actions
   çalıştırılamadı; iş akışları yerelde ayrıştırıldı ve denetlendi.
6. **Whisper model matrisi CI'da koşmuyor** — beş model ~3,9 GB indirme ve ağ
   gerektirdiği için `npm run whisper:matrix` elle/yerelde koşulur; kanıt
   `docs/kanit/B09/model-matrix-long.json` olarak saklanır. CI yalnızca WER
   hesabını ve çalışma zamanı yerleşimini birim testleriyle korur.

## 8. İlgili belgeler

- `docs/test-stratejisi.md` — test katmanları ve kapsam politikası.
- `docs/kanit/C02/` — iş akışı ve sürüm denetim raporları.
- `.github/workflows/` — iş akışlarının kendisi.
