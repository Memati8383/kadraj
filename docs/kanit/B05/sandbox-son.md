# B/05 — Windows Sandbox otomatik kurulum testi

Tarih: 2026-12-15 07:57 UTC · Sonuç: **başarılı** · Süre: 1 dk 9 sn

Komut: `npm run sandbox:test` — Windows Sandbox içinde sessiz kurulum, açılış,
kaldırma ve yeniden kurulum otomatik koşar; sonuç bu dosyaya yazılır.

| Bilgi | Değer |
| --- | --- |
| Paket | `Kadraj_1.0.0_x64-setup.exe` |
| Paket sürümü | 1.0.0 |
| Beklenen sürüm | 1.0.0 |
| SHA-256 | `e2bfbe2b32f06a0e00743a79f6d35ce9999d9167fede195202e2d0f82b599702` |
| Misafir işletim sistemi | Microsoft Windows 11 Enterprise · build 10.0.26100.0 |
| WebView2 | 158.0.4370.61 |
| Node.js misafirde | yok (beklenen) |
| Ağ | açık |

| # | Adım | Sonuç | Ayrıntı | Süre |
| --- | --- | --- | --- | --- |
| 1 | Paketin SHA-256 ozeti beklenen degerle ayni | ✅ | SHA-256 matches (E2BFBE2B32F06A0E...) | 224 ms |
| 2 | Authenticode durumu (beklenen: imzasiz) | ✅ | NotSigned as designed | 265 ms |
| 3 | Sessiz kurulum | ✅ | exit 0, installed to C:\Users\WDAGUtilityAccount\AppData\Local\Kadraj in 14453 ms | 14526 ms |
| 4 | Kurulan dosyalar ve surum bilgisi | ✅ | exe 17.4 MB, version 1.0.0, registry 1.0.0 | 21 ms |
| 5 | Ilk acilis pencere aciyor | ✅ | pid 4188, title 'Kadraj', webview procs 12, tcp 0 | 5192 ms |
| 6 | Uygulama 10 saniye ayakta kaliyor | ✅ | still running | 10012 ms |
| 7 | Olay gunlugunde kadraj kaynakli cokme yok | ✅ | no crash events | 171 ms |
| 8 | Sessiz kaldirma uygulamayi siliyor | ✅ | removed in 6693 ms | 6813 ms |
| 9 | Temiz durumda yeniden kurulum | ✅ | exit 0, reinstalled to C:\Users\WDAGUtilityAccount\AppData\Local\Kadraj in 14028 ms | 16048 ms |
| 10 | Ikinci acilis pencere aciyor | ✅ | pid 1076, title 'Kadraj' | 5884 ms |
| 11 | Ikinci kaldirma exe birakmiyor | ✅ | removed in 6663 ms | 6775 ms |

## Ekran görüntüleri

![son-01-last-run.png](sandbox/son-01-last-run.png)

![son-02-reinstall-run.png](sandbox/son-02-reinstall-run.png)

## Sınırlar

- Misafirde Node.js yok; render hattı bu testin kapsamı dışında. Kurulum,
  açılış, pencere, çökme olayları ve kaldırma sınanır.
- Test paketi üretmez; `npm run app:build` çıktısını kullanır.
- Windows Sandbox her koşuda temiz bir makine sağlar; kalıcı veri taşınmaz.
