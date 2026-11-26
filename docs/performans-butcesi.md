# Performans bütçesi — 1.0.0

Ölçülebilir eşikler tek kaynakta: `tools/perf-budget.mjs`. Kapı:
`npm run bench && npm run bench:gate` (CI'da `verify.yml` içinde).

| Kalem | Bütçe | Ölçüm yolu |
| --- | --- | --- |
| Soğuk açılış | < 2000 ms | Tauri kabuğu, temiz VM (ölçülmedi) |
| Proje açma (9 proje) | < 500 ms | `tools/bench.mjs` — gerçek proje dosyaları |
| Render doğrulama ek yükü | < %5 | matris çıktısında ffprobe + kenar çözme |
| Boşta bellek | < 400 MB | uygulama açıkken (ölçülmedi) |
| İlk kare | < 300 ms | gerçek GPU/VM (ölçülmedi) |
| Arayüz JS paketi | < 1800 KB | `studio/dist/assets` |

## 1.0.0 ölçümü (bu makine)

- Proje açma: **12 ms** (9 proje)
- Doğrulama ek yükü: **%3,7** (250 ms doğrulama / 6,7 sn render, uzun satırlar)
- Arayüz paketi: **1775 KB JS / 178 KB CSS**
- Üretim derlemesi: `npm run app:web:build` yeşil (CI'da ölçülür)

## Kodlayıcı seçimi

`selectEncoder` sırası: NVENC → QSV → libx264; her aday gerçek 640 px ve
2560 px kodlama denemesiyle sınanır, seçilen kodlayıcı log'a yazılır
(`Video kodlayıcısı: …`). `KADRAJ_HW_ACCEL=disable` yazılıma zorlar.
