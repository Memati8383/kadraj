# C/03 — Kod sağlığı

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

Durum: **9/10.** Ölçülebilir üç kural kapıya bağlandı, en büyük arayüz
dosyası bölündü, Rust lint temizlendi. Kalan tek adım `lib.rs` modül ayrımı;
bu adım **KARAR İSTEĞİ** olarak işaretli (§4).

## Önce

- `studio/src/components/Inspector.tsx` **2.521 satır**, yedi panel tek
  dosyada; tek bir alan değişikliği için 2.500 satırlık dosyada geziniliyordu.
- Dosya boyutu, bastırma sayısı ve hata ayıklama çıktısı **hiç ölçülmüyordu**.
  `@ts-ignore` veya gerekçesiz `eslint-disable` eklemek hiçbir kapıyı
  kırmıyordu.
- `cargo clippy` hiç koşmuyordu. İlk koşuda **5 gerçek bulgu** çıktı.
- `verify` zinciri kod sağlığına dair tek bir sinyal taşımıyordu.

## Sonra

### 1. Inspector bölündü

| Dosya | Satır |
| --- | --- |
| `Inspector.tsx` (önce) | 2521 |
| `Inspector.tsx` (sonra) | **208** |
| `inspector/shared.tsx` | 230 |
| `inspector/scene.tsx` | 405 |
| `inspector/music.tsx` | 204 |
| `inspector/voiceover.tsx` | 359 |
| `inspector/sfx.tsx` | 140 |
| `inspector/project.tsx` | 973 |

Taşıma mekanik ve davranışsız: metin, sınıf adı, seçim mantığı ve `memo`
karşılaştırıcısı birebir korundu. Doğrulama:

```text
npm run app:typecheck   temiz (studio/tsconfig.json)
npm run lint            temiz (eslint + iki tsc)
npm run app:web:build   başarılı (index 625,59 kB / Editor 1.204,32 kB)
```

### 2. Kod sağlığı kapısı

`npm run check:health` → `tools/check-code-health.mjs`, üç kural:

| Kural | Bugünkü sonuç |
| --- | --- |
| Dosya bütçesi (ağaç bazlı) | 162 dosya, 44.033 satır; en büyük `lib.rs` 3854/3854 |
| Gerekçeli bastırma | 12 `eslint-disable`, hepsi `-- gerekçe` taşıyor; `@ts-ignore` 0 |
| Hata ayıklama çıktısı | `console.log`/`dbg!`/`println!` 0; `console.error` 1 (ErrorBoundary) |

Bütçeler: `studio/src` 1000, `src` 1000, `src/videos` 2600, `tools` 1000,
`src-tauri/src` 1200. İki istisna gerekçe ve hedef sürümle sabit:
`lib.rs` (3854, 1.1.0) ve `src/videos/argus/scenes.tsx` (2530, 1.1.0). İlk sayı
15 Aralık 2026'daki `cargo fmt` sonrasıdır: biçimlendirme aynı kodu satırlara
böldü (3553 → 3854), mantık değişmedi; sınır yeni sayıya sabitlendi, ek pay
verilmedi.

`tools/check-code-health.test.mjs` 12 test: bütçe hesabı, aşım, sınır,
`@ts-ignore` yasağı, gerekçesiz/gerekçeli bastırma, `console.log` yasağı,
CLI stdout istisnası, `println!`/`dbg!` yasağı, kendi dosyasını taramama,
önek sınırı, gerçek depo.

### 3. Rust lint kapısı

`cargo clippy --all-targets -- -D warnings` artık temiz ve CI'da kapı.
Kapatılan bulgular:

| Bulgu | Sayı | Düzeltme |
| --- | --- | --- |
| `double_ended_iterator_last` | 3 | `.last()` → `.rfind` / `.next_back()` |
| `manual_char_comparison` | 1 | `trim_end_matches(['.', ' '])` |
| `needless_return` | 1 | blok sonu ifadesi |

Toplam **5 bulgu**, hepsi gerçek (kural susturulmadı, kod düzeltildi).
`filter_next` bulgusu düzeltme sırasında `.filter(..).next_back()` yazımından
doğdu; o da `.rfind` ile kapatıldı ve clippy son koşuda temiz.

### 4. Zincire bağlama

- `npm run verify` = kodlama → hata dili → sürüm → iş akışları → **kod
  sağlığı** → test → kapsam → lint.
- `verify.yml` → `web` işine `npm run check:health`, `rust` işine clippy
  adımı eklendi.
- `tools/check-workflows.mjs` → `REQUIRED_GATES`: 16 → **18** kapı
  (`check:health`, `cargo clippy`). Adım silinirse kapı kırılır.
- Dokümanlar: `docs/kod-sagligi.md` (yeni), `docs/ci-kapilari.md` (§2 envanteri,
  §6 yerel eşdeğerlik), `README.md` komut tablosu.

## Nasıl doğrulandı

```text
node tools/check-code-health.mjs          145 dosya · 40199 satır · 0 bulgu
node --test tools/check-code-health.test.mjs   12/12 geçti
cargo clippy --all-targets -- -D warnings      temiz (exit 0)
cargo test                                     25/25 geçti
npm run check:workflows                        3 dosya · 13 SHA · 0 bulgu
node tools/coverage.mjs                        yeni araç %91,74 satır / %93,48 dal
npm run verify                                 yeşil · 188 test / 20 dosya
```

Kapsam eşiği `tools/check-code-health.mjs` için 88/90/90 olarak tanımlandı;
gerçekleşen 91,74/93,48/94,74. Yeni araç ölçümsüz birleşemez — eşiksiz dosya
`check:coverage`'ı kırar.

## Dürüst sınırlar

1. **`lib.rs` hâlâ 3.553 satır.** Varsayılan bütçe 1.200; istisna bütçesi
   büyümeyi engelliyor ama dosya bölünmüş değil. Önerilen modül sınırları
   `docs/kod-sagligi.md` §6'da yazılı. Bu bir **karar** gerektiriyor:
   `generate_handler!` listesi `modül::komut` biçimine geçecek ve uygulamanın
   çalıştığı bir ortamda doğrulanması gerekiyor. Bu ortamda `cargo test`
   geçiyor ancak IPC'nin canlı arayüzle çalıştığı doğrulanamaz.
2. **`cargo fmt --check` artık kapı.** Biçim borcu 15 Aralık 2026'da tek başına
   bir commit'te kapatıldı (`cargo fmt`, yalnız biçim) ve aynı gün `verify.yml`
   rust işine `cargo fmt --check` adımı eklendi; `check:workflows` adımı
   `REQUIRED_GATES` içinde tutuyor.
3. **Karmaşıklık, kopya kod ve mutasyon ölçümü yok.** Üçü de ek bağımlılık
   veya yeni araç kararı gerektiriyor (`eslint` karmaşıklık kuralı, `jscpd`).
4. **`src/videos/argus/scenes.tsx` 2.529 satır** — kompozisyon bütçesi içinde
   ama istisna sınırında; 1.1.0'da sahne başına dosyaya bölünecek.
