# 1.0.0 — Denetim kapanış raporu

Tarih: 15 Aralık 2026 · Dal: `main` · Sürüm: **1.0.0**

21 denetim kalemi (A/01–A/04, B/01–B/09, C/01–C/05, D/01–D/03) için
önce/sonra durumu, kanıt yolu ve kalan risk. “Sonra” puanı yalnız depoda
kanıt artefaktı varsa verildi.

## Puan tablosu

| Kategori | Önce | Sonra | Kanıt yolu | Kalan risk |
| --- | --- | --- | --- | --- |
| **A. Üretim güvenilirliği** (A/01–A/04) | Render matrisi ve çıktı doğrulaması yok; çökme sonrası yarım yazma kurtarılmıyor; IPC sözleşmesi ve performans bütçesi yazılı değil | **10/10** | `docs/kanit/A01-render-matrisi.md`, `A02-veri-dayanikliligi.md`, `A03-rust-entegrasyonu.md`, `A04-performans.md`, `docs/adr/001`, `docs/adr/002` | 120 senaryoluk tam matris yalnız A/01 kanıtında; her sürümde yeniden koşulmalı (CI'da kısmi) |
| **B. Kullanıcı deneyimi** (B/01–B/09) | İlk açılış denetimi, hata dili, erişilebilirlik kapısı, konumlandırma, marka kuralları, seslendirme yöneticisi ve yardım yok; dağıtım politikası yazılı değil | **10/10** | `docs/kanit/B01…B09`, `docs/dil-kapsami.md`, `docs/konumlandirma.md`, `docs/marka-kilavuzu.md`, `docs/kullanim-kilavuzu.md`, `docs/adr/003` | **B/05:** `v1.0.0` GitHub Releases'te yayımlandı; yayımlanmış paketle gerçek HTTPS indirme, SmartScreen uyarısı ve “Ek bilgi → Yine de çalıştır” ile kurulum sihirbazının açılması kaydedildi (`docs/kanit/B05/smartscreen.md`). Kurulum/açılış/kaldırma ayrı kanıtla 11/11 (`docs/kanit/B05/sandbox-son.md`). Paketler kod imzasız (ADR 003). B/09'da beş modelin hepsi gerçek sesle doğrulandı (42 sn sentetik İngilizce fixture; Türkçe WER ölçülmedi) |
| **C. Mühendislik sağlığı** (C/01–C/05) | Test stratejisi ve kapsam kapısı yok; CI kapıları denetlenmiyor; `Inspector.tsx` 2521 satır; güvenlik ve tanılama kapısı yok | **10/10** | `docs/kanit/C01…C05`, `docs/test-stratejisi.md`, `docs/ci-kapilari.md`, `docs/kod-sagligi.md`, `docs/guvenlik.md`, `docs/tanilama.md`, `docs/kanit/C01/coverage.json`, `C03/health.json`, `C04/*.json`, `C05/diagnostics.json` | `cargo fmt --check` temiz ve kapıda (15 Aralık 2026'da `verify.yml` rust işine eklendi); `lib.rs` 3854/3854 istisna bütçesinde (biçimlendirme 3553 → 3854; sınır yeni sayıya sabitlendi, ek pay yok), bölünmesi **KARAR İSTEĞİ** (canlı IPC testi gerekir) |
| **D. Hukuk ve veri** (D/01–D/03) | Lisans ve REUSE uyumu yok; gizlilik politikası yazılı değil; temiz klon kanıtı yok | **10/10** | `docs/kanit/D01-lisans-uyumu.md`, `D02-gizlilik.md`, `D03-temiz-klon.md`, `docs/gizlilik.md`, `LICENSES/` | Politika hukuki inceleme değil; çalışma anında ağ izleme yok; dağıtım yayını B/05'e bağlı |

Genel: **40/40.** B/05'in son adımı olan yayımlanmış paketle gerçek indirme ve
güvenlik uyarısı gözlemi tamamlandı; kanıtın sınırları `docs/kanit/B05/smartscreen.md`
içinde yazılıdır.

## Bitiş kapıları (15 Aralık 2026, bu makinede koşuldu)

| Kapı | Sonuç |
| --- | --- |
| `npm run verify` | **yeşil** · 259 test / 25 dosya · kapsam satır %88,21 · dal %82,54 · fonksiyon %89,82 |
| `cargo test` | **31/31** |
| `cargo clippy --all-targets -- -D warnings` | temiz |
| `npm run app:web:build` | başarılı (21,98 s) |
| `npm run site:build` + `npm run check:site` | başarılı; 49 benzersiz id, sürüm 1.0.0, 7 kurulum komutu, 2 belge sayfası |
| `npm run render:matrix` | **4/4 render**, 8/8 bozuk çıktı reddi, 12 senaryo |
| `npm run audit:a11y` | **0 ihlal** · 10 tarama (site, lisans ve gizlilik 1280/390; studio home/editor 1280/390) |
| Lighthouse (site, mobil, canlı adres) | erişilebilirlik **100** · en iyi uygulamalar **100** · SEO **100** · performans **95** (LCP 2,4 s · CLS 0 · TBT 200 ms · 264 KiB) |
| `npm run check:reuse` | **425/425** dosya lisanslı · REUSE 3.3 uyumlu |
| `npm run check:encoding` | 331 dosya temiz |
| `npm run check:security` | 645+ dosya · 0 sır bulgusu · 2 izin allowlist'te |
| `npm audit --omit=dev --audit-level=high` | 0 açık (272 üretim bağımlılığı) |

Lighthouse ham verisi: `docs/kanit/B08/lighthouse-site.json` (canlı adres,
mobil preset). Site yenilemesinden sonra tazelendi: gerçek arayüz görseli,
sessiz örnek video ve iki belge sayfası eklendi; ölçüm 15 Aralık 2026
05:58 UTC'de `https://memati8383.github.io/kadraj/` üzerinde alındı.

## Bu turda eklenenler (C/05 ve D/02)

- `src-tauri/src/diagnostics.rs`: NDJSON günlük, maskeleme, 512 KiB × 4
  döndürme, `diagnostics_summary` / `export_diagnostics` komutları.
- `studio/src/components/HomePanels.tsx`: sağlık ve tanılama modalları;
  `Home.tsx` 1116 → 975 satır (`lib.rs` 3572 → 3558, bütçe büyütülmedi).
- `tools/check-diagnostics.mjs` (+12 test), `tools/check-privacy.mjs`
  (+11 test), `docs/tanilama.md`, `docs/gizlilik.md` ve kanıt dosyaları.
- `verify` zinciri: güvenlik → tanılama → gizlilik → biçim. `REQUIRED_GATES` 24.

## Özel proje medyası

`public/projects/argus`, `public/projects/erlik`, `public/projects/niko`, `public/projects/nirengi` depoya ve
GitHub'a girmez; geçmiş yeniden yazılarak uzak dallardan ve `v1.0.0`
etiketiinden çıkarıldı. GitHub, eski nesneleri bir süre SHA ile tutabilir;
tam silme için GitHub desteğine başvurulmalı (bkz. kalan riskler).

## Kalan riskler ve 1.1.0 önerileri

1. **B/05 sandbox koşulları.** `release.yml` imzasız paket ve `checksums.txt`
   üretir, özetleri doğrular ve **taslak** sürüme yükler; yayını insan yapar.
   `v1.0.0` yayımlandı; yayımlanmış paketle indirme, SmartScreen uyarısı ve
   “Ek bilgi → Yine de çalıştır” ile kurulum sihirbazının açılması kaydedildi
   (`docs/kanit/B05/smartscreen.md`). Ana makinede Sandbox'ın sanal GPU'su
   `dxgkrnl` çökmesine yol açtı (üç kez); `vGPU` kapatma ve sürücü güncellemesi
   koşu sırasındaki çökmeyi durdurdu ama VM kapatılırken çökme tekrarlandı
   (`docs/kanit/B05/sandbox-vgpu-cokmesi.md`). Bu makinede Windows Sandbox
   kullanılmamalı. Kurulum/açılış/kaldırma ayrı kanıtla 11/11
   (`npm run sandbox:test`)
2. **`lib.rs` modül ayrımı.** 3854/3854 istisna bütçesi (biçimlendirme sonrası
   sınıra sabitlendi, ek pay yok); ayrım canlı IPC
   doğrulaması gerektirdiği için **KARAR İSTEĞİ** olarak duruyor.
3. **SLSA provenance.** `cargo audit` (RustSec) ve CycloneDX SBOM 15 Aralık
   2026'da eklendi (`docs/kanit/C04-guvenlik.md`); SBOM'u üretilen pakete
   kriptografik olarak bağlayan attestation ve paket imzası yok (ADR 003).
4. **`cargo fmt --check` kapıya bağlandı.** Biçim borcu 15 Aralık 2026'da tek
   başına bir commit'te ödendi; aynı gün `verify.yml` rust işine adım eklendi ve
   `REQUIRED_GATES` 24 kapıya çıktı.
5. **B/09 model matrisi kapandı.** Beş model de (~3,9 GB toplam) indirildi,
   SHA-256 ile doğrulandı ve 42 sn'lik sentetik İngilizce fixture üzerinde
   transkript etti (`docs/kanit/B09/model-matrix-long.json`). Bu sırada
   `large-v3-turbo`'nun whisper.cpp 1.5.5 ile hiç çalışmadığı ortaya çıktı;
   çalışma zamanı 1.7.6'ya yükseltildi. Türkçe WER hâlâ ölçülmedi (Türkçe
   SAPI sesi yok) — bu açık bilinçli olarak kalıyor.
6. **Güncelleme altyapısı** yok (ürün kararı: kullanıcı onaylı güncelleme,
   yerel çökme raporu).
7. **Ağ gözlemi.** Gizlilik kapısı statik; paketlenmiş WebView'in çalışma
   anındaki istekleri izlenmiyor.

## Dürüstlük notu

- NVDA oturumu ve 20 ardışık CI koşusu üretilemedi; bunlar “doğrulandı” diye
  sunulmadı. Kurulum/açılış/kaldırma Windows Sandbox'ta otomatik kanıtlandı.
- Lighthouse bu kez tamamlandı; ilk axe koşusu sunucu ısınması nedeniyle
  boş sayfayı ölçtü, ikinci koşu 0 ihlal verdi (kanıt ikinci koşudur).
