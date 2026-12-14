# C/05 — Tanılama ve günlük

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

Durum: **10/10.** Tek yazma kaynağı, sabit seviye/kapsam sözleşmesi, satır
maskeleme, boyut sınırlı döndürme, arayüz paneli ve dışa aktarma var; hepsi
`npm run check:diagnostics` kapısından geçiyor.

## Önce

- Tanılama diye bir şey **yoktu**: hata ayıklama çıktısı `eprintln!` ile
  konsola, arayüzde `console.error` ile tarayıcı konsoluna gidiyordu.
- Kullanıcı bir sorunu bildirdiğinde elinde **paylaşılabilir dosya** yoktu;
  “yeniden üret” dışında yol yoktu.
- Kullanıcı yolları (ev dizini), e-posta ve anahtar benzeri diziler hiçbir
  yerde maskelenmiyordu; bir günlük eklenirse sızıntı riski vardı.
- Log biçimi, döndürme politikası ve seviye/kapsam sözleşmesi yazılı değildi.
- `check-code-health` yalnız `console.log/debug/warn/table` ve `dbg!`,
  `println!` yasağını biliyordu; `eprintln!` serbestti ve biçim kuralı yoktu.

## Sonra

### 1. Günlük modülü — `src-tauri/src/diagnostics.rs`

| Parça | Davranış |
| --- | --- |
| `record(root, level, scope, message)` | NDJSON satırı (`ts`, `level`, `scope`, `message`); bilinmeyen kapsam yazılmaz |
| `redact()` | `C:\Users\…`, `/Users/…`, `/home/…` → `~`; e-posta → `***@***`; 32+ hex → `<gizli>` |
| `rotate()` | `MAX_LOG_BYTES` = **512 KiB**; `kadraj.1.jsonl`…`kadraj.3.jsonl` (3 yedek) |
| `tail()` | Bozuk satırı atlar; son N satırı döndürür |
| `summary()` | Sürüm, yol, boyut, yedek sayısı, son 200 satır |
| `export()` | Seçilen klasöre `kadraj-tanilama-<ms>.json` yazar |

Yazma hatası (disk dolu, izin yok) uygulamayı **durdurmaz**; satır atlanır.
Döndürme yazma anında yapılır; disk sınırsız büyümez.

### 2. Tek yazma kaynağı

`lib.rs` içindeki iki `eprintln!` çağrısı `diagnostics::record`'a taşındı
(proje kurtarma → `warn/project`, açılış → `info/app`). Bugün Rust içinde
`println!`, `eprintln!`, `dbg!` **yok**; kapı bunların herhangi birini bulgu
sayar. `console.error` yalnız `ErrorBoundary`'de serbest.

### 3. Komutlar ve arayüz

| Komut | Yer |
| --- | --- |
| `diagnostics_summary` | `diagnostics.rs` (lib.rs bütçesini büyütmemek için modülde) |
| `export_diagnostics` | `diagnostics.rs` |

`studio/src/lib/api.ts`: `getDiagnostics()`, `exportDiagnostics(targetDir)`,
`DiagnosticsSummary` / `DiagnosticLine` tipleri.
`studio/src/components/HomePanels.tsx`: `HealthModal` + `DiagnosticsModal`.
Ana ekranda **Tanılama** düğmesi: sürüm, satır/boyut/yedek özeti, son 40
satır (en yeni üstte, seviyeye göre renk), **Yenile** ve **Dosyaya kaydet**.

`Home.tsx` iki modal dışarı alındığı için 1116 → **975** satıra indi;
`lib.rs` 3572 → **3558** satır (bütçe 3560) — istisna bütçesi büyütülmedi.
(Not: 15 Aralık 2026'daki `cargo fmt` aynı kodu satırlara böldüğü için dosya
bugün 3854 satır; bu satırdaki sayı o günkü ölçümdür.)

### 4. Kapı — `npm run check:diagnostics`

`tools/check-diagnostics.mjs`, beş kural:

| Kural | Bugünkü sonuç |
| --- | --- |
| Günlük modülü sözleşmesi (7 imza + NDJSON alanları + kapsam reddi + bozuk satır) | tam |
| `record` çağrıları seviye/kapsam sözleşmesine uyuyor | 3 kayıt · 2 kapsam |
| Rust'ta ham `println!`/`eprintln!`/`dbg!` yok | 0 |
| Arayüzde izin dışı konsol çıktısı yok | 0 |
| `.gitignore` `logs/` + `docs/tanilama.md` politikası | tam |

`tools/check-diagnostics.test.mjs` **12 test**: kapsam listesinin Rust
modülüyle aynılığı, eksik imza/alan, seviye-kapsam çözümlemesi, bilinmeyen
seviye/kapsam, metin olmayan argüman, ham çıktı ve yorum ayrımı, konsol
allowlist'i, depo hijyeni, birleşik rapor, toplayıcı, CLI (`--json` dahil).

## Nasıl doğrulandı

```text
node tools/check-diagnostics.mjs          99 dosya · 3 kayıt · 2 kapsam · 0 bulgu
node --test tools/check-diagnostics.test.mjs            12/12 geçti
cargo test                                            31/31 geçti (6 yeni)
cargo clippy --all-targets -- -D warnings             temiz
node tools/check-code-health.mjs           lib.rs 3558/3560 · Home.tsx 975/1000
node tools/coverage.mjs                    yeni araç %98,63 satır
npm run verify                                        yeşil (218 test)
```

Kanıt: `docs/kanit/C05/diagnostics.json` (`--json` çıktısı).

## Dürüst sınırlar

1. **Arayüz satır yazmıyor.** React'te yakalanan ve Rust komutundan geçmeyen
   hata yalnız hata sınırındaki `console.error` ile görünür; kalıcı günlüğe
   girmez (1.1.0: IPC hata köprüsü).
2. **Günlük düzeyi yapılandırılamıyor.** `info` her zaman açık.
3. **Tek süreç varsayımı.** Aynı kökü iki süreç yazarsa döndürmede yarış
   olabilir; Kadraj tek pencere açar.
4. **Maskeleme en iyi çaba.** Tanınmayan biçimler (ör. özel kurumsal yollar)
   maskelenmez; kullanıcı dosyayı paylaşmadan önce gözden geçirmeli — arayüz
   bunu yazıyor.
5. **Otomatik çökme gönderimi yok** (ürün kararı: yalnız yerel).
