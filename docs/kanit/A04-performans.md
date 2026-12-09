# A/04 — Performans kanıtı

## Artefaktlar

- Bütçe: `tools/perf-budget.mjs`, `docs/performans-butcesi.md`
- Ölçüm: `tools/bench.mjs` → `.cache/bench/bench-*.json`
- Kapı: `tools/bench-gate.mjs`, CI: `.github/workflows/verify.yml`
- Kodlayıcı seçimi: `tools/render-spec.mjs` (`selectEncoder`, gerçek kodlama
  denemesi + seçilenin log'lanması)

## Ölçülen (1.0.0, bu makine)

| Kalem | Değer | Bütçe | Durum |
| --- | --- | --- | --- |
| Proje açma | 12 ms | 500 ms | geçti |
| Doğrulama ek yükü | %3,7 | %5 | geçti |
| Arayüz JS | 1775 KB | 1800 KB | geçti |

## 10/10 tanımına göre eksik

- Soğuk açılış, boşta bellek ve ilk kare süresi **gerçek Tauri/VM ölçümü**
  gerektiriyor; bu ortamda üretilmedi. Betik bunları "ölçülmedi" olarak
  işaretliyor, uydurmuyor.
- Medyanın tamamı yakalanmadığı için tanım gereği 10/10 verilmedi; CI kapısı
  ölçülebilir üç kalemde aktif.
- Son adım: paketlenmiş bir build alınıp temiz VM'de `bench --with-build` ile üç
  kalemin ölçülmesi (1.1.0 / D/02 ile birlikte).
