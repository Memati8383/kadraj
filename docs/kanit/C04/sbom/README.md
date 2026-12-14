# C/04 — SBOM (bileşen listeleri)

Bu klasör `npm run sbom` ile üretilir (`tools/sbom.mjs`). Biçim: **CycloneDX 1.5
JSON**.

| Dosya | Kaynak | Bileşen |
| --- | --- | --- |
| `kadraj-rust.cdx.json` | `cargo cyclonedx`, `src-tauri/Cargo.lock` (hedef platform) | 252 |
| `kadraj-npm.cdx.json` | `npm sbom`, `package-lock.json` | 367 |

Sayılar 15 Aralık 2026, sürüm `1.0.0` anına aittir; bağımlılık değişince dosyalar
yeniden üretilmelidir.

## Ne işe yarar

- Bir zafiyet duyurulduğunda "biz etkileniyor muyuz?" sorusu bu listeyle
  yanıtlanır.
- Lisans envanteri buradan çıkar (her bileşenin `licenses` alanı).
- Sürüm hattı (`release.yml`) bu iki dosyayı üretir, bilesen sayısını doğrular ve
  GitHub Releases'e **asset** olarak yükler.

## Ne değildir

- **Paket imzası değildir.** Paketin gerçekten bu bileşenlerden üretildiğini
  kriptografik olarak kanıtlamaz (SLSA provenance yok, ADR 003).
- **Güvenlik taraması değildir.** Açık taraması ayrı kapıdır:
  `npm run check:audit` (RustSec) ve CI'da `npm audit`.

## Yeniden üretme

```powershell
cargo install cargo-cyclonedx --locked   # bir kez
npm run sbom
```

Araç kurulu değilse üretim atlanır ve komut başarılı sayılır; atlama nedeni
yazdırılır. `src-tauri/kadraj-rust.json` geçici dosyası `.gitignore`'da.
