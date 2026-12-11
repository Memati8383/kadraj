# C/04 — Güvenlik

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

Durum: **10/10.** Tehdit modeli yazılı, CSP sertleştirildi, yetki allowlist'i
ve sır taraması kapıya bağlandı, bağımlılık taraması (npm + RustSec) CI'da,
SBOM üretimi sürüm hattında.

## Önce

- CSP vardı ama eksikti: `object-src`, `base-uri`, `frame-ancestors` ve
  `form-action` yoktu; gömülü nesne ve çerçeveleme için varsayılan kapalı
  değildi.
- Yetkiler (`core:default`, `dialog:default`) **denetlenmiyordu**: bir sonraki
  katkı `shell:allow-execute` eklese hiçbir kapı kırılmıyordu.
- Kaynakta sır (anahtar/token) taraması yoktu; `.gitignore` yalnız `.env`
  kapsıyordu, `*.pem`/`*.pfx`/`*.key` yoktu.
- `npm audit` koşmuyordu; bağımlılık açığı görünmüyordu.
- Tehdit modeli yazılı değildi.

## Sonra

### 1. CSP sertleştirildi

`src-tauri/tauri.conf.json` üretim CSP'sine dört yönerge eklendi:

```text
object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self';
```

Mevcut değerler korundu (`default-src 'self'`, `script-src 'self'`,
`connect-src 'self' ipc: http://ipc.localhost`). `devCsp` aynı sertleştirmeyi
aldı; `'unsafe-eval'` yalnız geliştirme politikasında kaldı.

### 2. Güvenlik kapısı

`npm run check:security` → `tools/check-security.mjs`, beş kural:

| Kural | Bugünkü sonuç |
| --- | --- |
| Üretim CSP'si | `'unsafe-eval'` 0, `script-src 'unsafe-inline'` 0, joker 0, uzak kaynak 0 |
| Varlık protokolü | `assetProtocol.scope` boş; izin çalışma anında veriliyor |
| Yetki allowlist'i | 2 izin (`core:default`, `dialog:default`); `shell:`/`fs:`/`http:` yok |
| Sır taraması | 645 dosya; 0 bulgu |
| Kilit ve yok sayma | `package-lock.json` + `Cargo.lock` var; `.gitignore` 4 anahtar kalıbı |

`tools/check-security.test.mjs` **18 test**: CSP ayrıştırma, uzak kaynak
ayrımı, temiz/kirli CSP, `unsafe-eval`/`unsafe-inline`, eksik yönergeler,
joker, statik varlık izni, tehlikeli bayraklar, allowlist dışı izin, joker
izin, boş yetki, penceresiz/çift hedefli yetki, sır kalıpları, `.gitignore`,
kilit dosyası, birleşik rapor ve gerçek depo + CLI çıktısı.

### 3. `.gitignore` ve bağımlılık taraması

```text
.env
*.pem
*.pfx
*.key
*.p12
```

`npm audit --omit=dev --audit-level=high` CI'da zorunlu adım
(`verify.yml` → `web`); `check:workflows` bu adımın varlığını denetler.
15 Aralık 2026 sonucu: **0 açık**, 272 üretim bağımlılığı.
Kanıt: `docs/kanit/C04/npm-audit.json`.

### 4. RustSec taraması ve SBOM

İki kalem 15 Aralık 2026'da eklendi:

**`npm run check:audit`** → `cargo audit --file src-tauri/Cargo.lock --deny warnings`.
RustSec danışma veritabanı (1 650 kayıt) ile **413 crate** karşılaştırılır.
`--deny warnings` bilinçli: yalnız açık değil, **yanked** crate ve “bakımsız”
uyarıları da kapıyı kırar. Gerekçeli istisna tek yerde durur:
`.cargo/audit.toml` → `RUSTSEC-2026-0543` (chrono “unmaintained”, düzeltilmiş
sürüm yok; chrono yalnız `serde_with`'in etkin olmayan isteğe bağlı özelliği
üzerinden `Cargo.lock`'ta, `cargo tree -i chrono` boş dönüyor).

İlk koşu iki gerçek bulgu verdi ve ikisi de düzeltildi:

| Bulgu | Durum |
| --- | --- |
| `serde`, `serde_core`, `serde_derive` **1.0.229 yanked** | `cargo update -p serde` → **1.0.230** (yanked olmayan sürüm) |
| `chrono 0.4.45` bakımsız (RUSTSEC-2026-0543) | Derlemeye girmiyor; istisna gerekçesiyle yazıldı |

Sonuç: **0 açık**, 0 yanked crate, 1 gerekçeli istisna.

**`npm run sbom`** → `tools/sbom.mjs`, CycloneDX 1.5 JSON iki dosya üretir:

| Dosya | Kaynak | Bileşen |
| --- | --- | --- |
| `docs/kanit/C04/sbom/kadraj-rust.cdx.json` | `cargo cyclonedx` · `src-tauri/Cargo.lock` | 252 |
| `docs/kanit/C04/sbom/kadraj-npm.cdx.json` | `npm sbom` · `package-lock.json` | 367 |

Araç kurulu değilse üretim **atlanır ve komut başarılı sayılır** (ses
normalizasyonuyla aynı ilke: yan iş asıl işi bozmaz); atlama nedeni yazdırılır.
Sürüm hattında (`release.yml`) SBOM üretilir, dosya sayısı ve bileşen sayısı
doğrulanır ve **sürüm asset'i olarak yayımlanır**. İlk yayın bu adımdan önce
çıktığı için SBOM'suzdu; 15 Aralık 2026'da aynı numarayla yeniden yayımlanan
`v1.0.0` asset'leri arasında iki SBOM da var (indirilip sayıldı):

| Asset | Boyut | SHA-256 | Bileşen |
| --- | --- | --- | --- |
| `kadraj-rust.cdx.json` | 306 419 bayt | `90f82d125367abf355ce776f97b58445f7744ac5ce936fb8ad874e637c4c72ed` | 252 |
| `kadraj-npm.cdx.json` | 574 868 bayt | `7ec9b7c41e6e37b5d1a4cd1027e94e09c828d578449b5256729621c621d53e34` | 382 |

Depodaki `docs/kanit/C04/sbom/` anlık görüntüsü ayrıdır (npm 367 bileşen;
CI'daki kurulu ağaç 382). Sınır: SBOM paketin kendisinin hash'ini değil bileşen
envanterini listeler; imza/provenance hâlâ yok.

### 5. Tehdit modeli belgesi

`docs/guvenlik.md`: varlık/risk/önlem tablosu, CSP yönerge gerekçeleri, yetki
ekleme prosedürü, dosya sistemi ve alt süreç önlemleri, sır ve tedarik zinciri
politikası, ağ kullanımı tablosu, açık kalemler.

### 6. Zincire bağlama

- `npm run verify`: … → kod sağlığı → **güvenlik** → test → kapsam → lint.
- `verify.yml`: `npm run check:security`, `npm audit --omit=dev --audit-level=high`
  ve `rust` işinde `cargo install cargo-audit` + `npm run check:audit`.
- `release.yml`: `npm run sbom` → SBOM doğrulaması → asset olarak yükleme.
- `check:workflows` → `REQUIRED_GATES`'e `npm run check:audit` eklendi; liste
   22 → **23** kapı. Rust taraması iş akışından silinirse kapı kırılır.
- 15 Aralık 2026'da `cargo fmt --check` de kapıya bağlandı (`verify.yml`, rust
  işi); `REQUIRED_GATES` böylece **24** kapı.

## Nasıl doğrulandı

```text
node tools/check-security.mjs           CSP var · 2 izin · 645 dosya · 0 bulgu
node --test tools/check-security.test.mjs        18/18 geçti
npm audit --omit=dev --audit-level=high          0 açık (272 üretim bağımlılığı)
cargo audit --file src-tauri/Cargo.lock --deny warnings
                                                 413 crate · 0 açık · 1 istisna
npm run sbom                                     252 (rust) + 367 (npm) bileşen
node tools/check-workflows.mjs                   3 dosya · 13 SHA · 0 bulgu
node tools/coverage.mjs                          yeni araç %96,37 satır
npm run verify                                   yeşil
```

Kanıt dosyaları: `docs/kanit/C04/security.json` (`--json` çıktısı),
`docs/kanit/C04/npm-audit.json` (audit raporu),
`docs/kanit/C04/sbom/*.cdx.json` (bileşen listeleri).

CI kanıtı (15 Aralık 2026): GitHub Actions koşusunda `rust (Windows)`
işi — `cargo-audit 0.23.0` kuruldu, `npm run check:audit` 1 650 danışma ile
413 crate'i taradı ve **0 bulguyla** geçti (adım 10:05:47'de bitti).

## Dürüst sınırlar

1. **RustSec taraması CI'da, yerelde değil.** `cargo audit` ağa ve ayrı kuruluma
   bağlı; `npm run verify` içinde değil, ayrı kapı (`npm run check:audit`) ve
   `verify.yml` içinde koşuyor. Danışma veritabanı her gün değiştiği için tek
   seferlik tarama yetmez: kapı her koşuda yeniden bakar, sonuç o günün
   veritabanına göre geçerlidir.
2. **SBOM envanterdir, imza değil.** SLSA/provenance ve paket imzası yok
   (ADR 003: imzasız dağıtım). SBOM bir bileşen listesidir; paketin gerçekten
   bu listeden üretildiğini kriptografik olarak kanıtlamaz.
3. **Sızma testi yok.** Bulgular içeriden yapılan dosya denetimine dayanıyor;
   dış göz 1.1.0 önerisi.
4. **`style-src 'unsafe-inline'` duruyor.** React satır içi stilleri için
   gerekli; nonce/hash tabanlı politikaya geçiş planlandı.
5. **Yayın imzasız, bütünlük SHA-256 ile** — `release.yml` imzasız paket
   üretir, özetleri doğrular ve taslak sürüme yükler; `v1.0.0` yayımlandı.
   Yayımlanmış paketle indirme uyarısı gözlendi; “Ek bilgi → Yine de çalıştır”
   ile kurulum sihirbazı açıldı (`docs/kanit/B05/smartscreen.md`). Kurulum ve
   kaldırma Windows Sandbox'ta otomatik koşuyor.
6. **`npm audit` ağa bağlı.** Kayıt sunucusu yoksa adım kırmızı verir; bu
   bilinçli bir tercih (sessiz atlama yok).
