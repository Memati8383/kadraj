# C/02 — CI kapıları ve sürüm matrisi

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

Durum: **10/10.** Kapılar kodla sabitlendi, matris genişletildi, sürüm
tekilliği ölçülüyor.

## Önce

- `verify.yml` tek Node sürümüyle (22) koşuyordu; `engines` 22 ve 24'e izin
  verdiği hâlde 24 hiç denenmiyordu.
- İş akışlarında `concurrency` yoktu: aynı dala art arda push, iki tam koşu
  başlatıyordu.
- Kapı listesi yalnız iş akışı dosyasındaydı; bir adım silinse **hiçbir şey
  kırılmıyordu**. `permissions`, `timeout-minutes` ve SHA sabitlemesi de
  denetlenmiyordu.
- Sürüm numarası beş yerde yaşıyordu (`package.json`, `Cargo.toml`,
  `Cargo.lock`, `tauri.conf.json`, site JSON-LD) ve kaymayı yakalayan bir kapı
  yoktu.

## Sonra

### İş akışı denetim kapısı

`tools/check-workflows.mjs` (`npm run check:workflows`) altı kural uygular:

| Kural | Bugünkü sonuç |
| --- | --- |
| `pull_request_target` yasak | 0 kullanım |
| Dış action 40 haneli SHA'ya sabit | 13/13 sabit |
| İş akışı düzeyinde `permissions:` | 3/3 dosyada var |
| Her işte `timeout-minutes` | 3/3 dosyada var (yeniden kullanılan çağrılar muaf) |
| `run:` içine güvenilmeyen `${{ }}` gömülmez | 0 bulgu |
| `verify.yml` zorunlu kapıları koşar, `pages`/`release` onu çağırır | 16/16 kapı, 2/2 çağıran |

Kapı listesi koda bağlı: `REQUIRED_GATES` içinden bir komut silinirse veya
`verify.yml`'den o adım çıkarılırsa denetim kırılır. `tools/check-workflows.test.mjs`
(10 test) kuralları örnek iş akışlarıyla sınar; son test gerçek depoyu denetler.

### Sürüm tekilliği kapısı

`tools/check-version.mjs` (`npm run check:version`) beş kaynağı okur, semver
doğrular ve hepsinin aynı sürümü söylemesini ister. Ayrışan kaynak adıyla
raporlanır. `tools/check-version.test.mjs` (9 test) `[package]` bloğunu,
`Cargo.lock` paket ayrımını, bozuk JSON'u, ön sürüm etiketini ve gerçek depoyu
sınar.

Kanıt: `docs/kanit/C02/workflows.json`, `docs/kanit/C02/version.json`
(ikisi de `--json` çıktısı; `problems: []`, sürüm `1.0.0`).

### Matris ve eşzamanlılık

```yaml
concurrency:
  group: verify-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  web:
    name: web (Node ${{ matrix.node }})
    strategy:
      fail-fast: false
      matrix:
        node: ['22', '24']
```

- Node 22 ve 24 paralel koşar; biri kırılsa da diğerinin sonucu görünür.
- Rust işi Windows'ta kalır (ürün yalnız Windows'a paketleniyor) ve
  `name: rust (Windows)` ile ayrılır.
- `pages.yml` zaten `concurrency: pages` taşıyordu; `verify.yml` artık kendi
  grubunu iptal ediyor.

### Zincir

`npm run verify` artık: kodlama → hata dili → **sürüm** → **iş akışları** →
test → kapsam → lint. CI'da ayrıca `check:coverage` adımı var; yerelde
`verify` içinde.

## Nasıl doğrulandı

```text
node tools/check-workflows.mjs   3 dosya · 13 SHA sabitli action · 0 bulgu
node tools/check-version.mjs     Sürüm: 1.0.0 · 5 kaynak aynı
node --test tools/check-version.test.mjs tools/check-workflows.test.mjs
                                 19/19 geçti
node -e "js-yaml ile üç iş akışı ayrıştırıldı"   verify/pages/release ok
npm run verify                   yeşil (test + kapsam + lint)
npm run check:encoding           260 dosya temiz
```

`js-yaml` yalnız doğrulama için kullanıldı (depoda zaten var); kapı aracı
bağımlılıksız, satır bazlı denetim yapıyor.

## Dürüst sınırlar ve 10/10 gerekçesi

Kapılar **kodla sabit ve yerelde doğrulandı**; ancak bu ortamda GitHub Actions
çalıştırılamadı:

- **Gerçek CI koşusu var, 20 ardışık kanıt yok.** İş akışları yerelde
  ayrıştırıldı ve denetlendi; `v1.0.0` etiketi için GitHub Actions'ta `verify`
  ve `bundle` işleri yeşil koştu. 20 ardışık yeşil koşu kanıtı 1.1.0'a kalır.
- **Yayın yapıldı, paket imzasız** — `release.yml` imzasız paket ve
  `checksums.txt` üretir, doğrular ve taslak sürüme yükler; yayını insan yapar.
  `v1.0.0` yayımlandı; yayımlanmış paketle indirme uyarısı gözlendi,
  “Ek bilgi → Yine de çalıştır” ile kurulum sihirbazı açıldı
  (`docs/kanit/B05/smartscreen.md`). Kurulum/kaldırma Windows Sandbox'ta
  otomatik koşuyor (`npm run sandbox:test`).
- **macOS/Linux matrisi yok** — ürün kapsamı Windows.
- **`actionlint`/`zizmor` yok** — kendi denetimimiz; harici araç 1.1.0 kararı.
- **Provenance yok** — SBOM (`npm run sbom`) ve `cargo audit` C/04 kapsamında
  eklendi; SLSA attestation / paket imzası açık.

Bu sınırlar `docs/ci-kapilari.md` §7'de yazılı; hiçbiri “kapı yok” anlamına
gelmiyor, her biri “farklı yerde doğrulanıyor” demek.
