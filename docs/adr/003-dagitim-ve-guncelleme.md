# ADR 003 — Dağıtım ve güncelleme

Durum: **kabul edildi (politika)**
Tarih: 15 Aralık 2026 · Sürüm 1.0.0

## Bağlam

Kadraj Windows'a NSIS `.exe` ve `.msi` olarak paketleniyor:

- `tauri.conf.json` içinde `bundle.targets = ["nsis", "msi"]`.
- `.github/workflows/release.yml` etiketle tetikleniyor; paketi üretiyor,
  SHA-256 özetlerini `checksums.txt` olarak yazıp doğruluyor ve **taslak** sürüm
  kaydına yüklüyor. Yayını bir insan yapar (draft → publish). `v1.0.0` bu
  akışla yayımlandı: <https://github.com/Memati8383/kadraj/releases/tag/v1.0.0>.
- Güncelleme altyapısı yok: `tauri-plugin-updater` bağımlılığı ve güncelleme
  uç noktası tanımlı değil.

Dağıtım **hibrit** (GitHub Releases + tanıtım sitesi), güncelleme **kullanıcı
onaylı**, çökme raporu **yalnız yerel**.

## Karar

1. **Dağıtım hibrittir.** Etiket push'u paketi üretir ve GitHub Releases'te
   **taslak** kayıt açar; asset'ler (`Kadraj_<sürüm>_x64-setup.exe`, `.msi`,
   `checksums.txt`) bu taslağa yüklenir, sürüm notları `CHANGELOG.md`'den gelir.
   Taslak gözden geçirildikten sonra elle yayımlanır; tanıtım sitesi aynı sürümü
   ve SHA-256 özetlerini listeler. Site kendi başına ikili dosya barındırmaz,
   Releases'e bağlanır.
2. **Paketler kod imzasız dağıtılır.** İmzalama hattın parçası değildir; CI'da
   imza adımı, `tauri.conf.json` içinde sertifika ya da zaman damgası ayarı
   yoktur. Bütünlük **SHA-256** ile doğrulanır: her paket için `checksums.txt`
   üretilir ve sürüm sayfasında yayımlanır; kullanıcı `Get-FileHash` ile
   karşılaştırır (`docs/kullanim-kilavuzu.md`).
3. **Güncelleme kullanıcı onaylıdır.** Otomatik indirme yok; uygulama yeni sürüm
   olduğunu bildirir, indirme ve yeniden başlatma kullanıcı onayıyla yapılır.
   Güncelleme altyapısı bu sürümde yok; eklendiğinde paket bütünlüğü aynı
   ilkeyle (HTTPS + SHA-256) doğrulanır ve `tauri-plugin-updater`'ın kendi
   doğrulama beklentisi ayrıca çözülür.
4. **Çökme raporu yalnız yereldir.** Güncelleme kontrolü dışında ağ çağrısı
   yapılmaz; güncelleme kontrolü de kullanıcı onayıyla tetiklenir.

## Sonuçlar

- Windows SmartScreen **“Windows kişisel bilgisayarınızı korudu”** uyarısı
  gösterir; kılavuzdaki *Ek bilgi → Yine de çalıştır* adımı normal kurulum
  yoludur (`docs/kullanim-kilavuzu.md`). Bazı açılış yollarında klasik
  “Yayımcı doğrulanamadı · Bilinmeyen Yayımcı” penceresi çıkar. Her iki durum
  yayımlanmış `v1.0.0` paketiyle Windows Sandbox içinde gözlendi
  (`docs/kanit/B05/smartscreen.md`).
- Yayıncı kimliği Windows tarafından doğrulanmaz; SmartScreen itibarı birikmez,
  uyarı her indirmede görülebilir.
- İmza şartı arayan kurumsal dağıtım politikaları Kadraj'ı engelleyebilir; bu
  bilinen ve kabul edilen bir sınırdır.
- `release.yml` çıktısı NSIS/MSI paketleri ve `checksums.txt` dosyasıdır.
- Bütünlük garantisi imzaya değil **özet karşılaştırmasına** dayanır; kullanıcı
  indirdiği dosyanın özetini yayımlananla karşılaştırmalıdır.

## Açık işler

| Gereken | Durum |
| --- | --- |
| Gerçek VM kurulum/kaldırma testi | **yapıldı** — `npm run sandbox:test`, 11/11 |
| SmartScreen/indirme uyarısı gözlemi | **yapıldı** — yayımlanmış `v1.0.0` paketiyle, `docs/kanit/B05/smartscreen.md` |
| “Ek bilgi → Yine de çalıştır” sonrası kurulum | **yapıldı** — sihirbaz açıldı (`docs/kanit/B05/smartscreen.md`) |
| GitHub Releases yayını | **yapıldı** — `v1.0.0` 15 Aralık 2026'da aynı numarayla yeniden yayımlandı (5 asset: exe, msi, `checksums.txt`, 2 SBOM; `draft: false`) |
| Güncelleme altyapısı | **açık** — 1.0.0 kapsamı dışı; politika yazılı |
| 20 ardışık CI koşusu | **açık** — GitHub Actions kotası ve süre |

Bu kalemler **simüle edilmedi**. Sahte kurulum kanıtı üretmek, “doğrulandı”
iddiasını yalancı yapardı.

## İlgili

- `docs/kanit/B05-dagitim.md` — mevcut/eksik tablosu.
- `.github/workflows/release.yml` — imzasız paket iş akışı.
- `docs/kullanim-kilavuzu.md` — SmartScreen adımı ve SHA-256 doğrulaması.
