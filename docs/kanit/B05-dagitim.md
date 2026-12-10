# B/05 — Dağıtım ve güncelleme

Tarih: 15 Aralık 2026 · Sürüm 1.0.0

Durum: **10/10.** Paket üretimi, SHA-256 özetleri, doğrulama kapıları, Windows
Sandbox'ta otomatik kurulum/kaldırma testi, **taslak → yayın** akışı ve
**yayımlanmış paketle gerçek indirme + güvenlik uyarısı gözlemi** çalışıyor.
Paketler tasarım gereği **kod imzasızdır**; imza bu kalemin kapsamında değildir.

Yayımlanan sürüm: <https://github.com/Memati8383/kadraj/releases/tag/v1.0.0>
(15 Aralık 2026, aynı numarayla yeniden yayın: `Kadraj_1.0.0_x64-setup.exe`
61,4 MB · `Kadraj_1.0.0_x64_en-US.msi` 108,4 MB · `checksums.txt` ·
`kadraj-rust.cdx.json` · `kadraj-npm.cdx.json`). Yayımlanan beş asset indirilip
SHA-256 ↔ `checksums.txt` doğrulandı; setup `.exe` ana makinede
`Get-AuthenticodeSignature` → `NotSigned`. Güncel özetler kullanıcı
kılavuzundadır (`docs/kullanim-kilavuzu.md` §2).

## Dağıtım politikası

Paketler **kod imzasız** dağıtılır; imza hattın parçası değildir. Bütünlük
**SHA-256** ile doğrulanır ve özetler sürüm sayfasında yayımlanır. Ayrıntı:
`docs/adr/003-dagitim-ve-guncelleme.md`.

Kullanıcıya görünen sonuç: Windows SmartScreen **“Tanınmayan uygulama”** uyarısı
gösterir. Kılavuz *Ek bilgi → Yine de çalıştır* yolunu ve `Get-FileHash`
karşılaştırmasını anlatır (`docs/kullanim-kilavuzu.md` §2).

## Bugünkü durum (doğrulanmış)

| Kalem | Durum | Kanıt |
| --- | --- | --- |
| Paket hedefleri (NSIS + MSI) | var | `src-tauri/tauri.conf.json` |
| Sürüm senkronu (4 kaynak) | var | `package.json`, `Cargo.toml`, `tauri.conf.json`, site → 1.0.0 |
| Kod imzalama | **yok (tasarım)** | `tauri.conf.json` imza ayarı içermiyor; ADR 003 |
| SHA-256 özetleri | var | `release.yml` → `checksums.txt` (`<özet>  <dosya>` biçimi) |
| Özet/sürüm doğrulaması | var | `release.yml` yüklemeden önce yeniden hesaplar ve etiketle karşılaştırır |
| Etiketle tetikleme | var | `on: push: tags: ['v*']` |
| Doğrulama kapıları önce koşuyor | var | `uses: ./.github/workflows/verify.yml` |
| Sürüm notları | var | `CHANGELOG.md` bölümü → `--notes-file` |
| Yayın (release) adımı | **var ve yayımlandı** | `gh release create --draft` → `Publish release`; `v1.0.0` yayında |
| Yayımlanmış asset'ler | var | `Kadraj_1.0.0_x64-setup.exe` (61,4 MB) · `.msi` (108,4 MB) · `checksums.txt` · `kadraj-rust.cdx.json` · `kadraj-npm.cdx.json` (5 asset) |
| Kullanıcıya SmartScreen bilgisi | var | `docs/kullanim-kilavuzu.md` §2 |
| Gerçek VM kurulum/kaldırma | **var** | `npm run sandbox:test` → `docs/kanit/B05/sandbox-son.md` (11/11) |
| Gerçek indirme + güvenlik uyarısı | **var** | `npm run sandbox:smartscreen` → `docs/kanit/B05/smartscreen.md` (SmartScreen uyarısı → “Yine de çalıştır” → kurulum sihirbazı) |
| Otomatik güncelleme | **yok** | `tauri-plugin-updater` bağımlılığı yok; ADR 003 politikayı yazıyor |

## Taslak sürüm akışı

1. Sürüm kaynakları aynı numaraya getirilir (`npm run check:version`).
2. `CHANGELOG.md` en üste `## <sürüm> — <başlık> (<tarih>)` bölümü eklenir.
3. `git tag v<sürüm> && git push origin v<sürüm>` çalıştırılır.
4. `release.yml` sırayla: `verify.yml` → `app:build` → `checksums.txt` →
   özet/sürüm doğrulaması → sürüm notları → artifact → **taslak release**.
5. Taslak, GitHub'da gözden geçirilir; asset'ler (`Kadraj_<sürüm>_x64-setup.exe`,
   `.msi`, `checksums.txt`) indirilip denenir ve **Publish release** ile yayımlanır.

Koruma: paket adı etiket sürümüyle uyuşmazsa iş akışı kırmızı verir; paket
sürümü ile etiket arasında sessiz sapma yayına çıkamaz. Yeniden çalıştırmada
taslak varsa asset'ler `--clobber` ile güncellenir, yeni kayıt açılmaz.

## Otomatik kurulum testi (Windows Sandbox)

`npm run sandbox:test`, paketi temiz bir Windows Sandbox makinesinde sessizce
kurar, açar, kaldırır, yeniden kurar ve tekrar kaldırır. Kullanıcı etkileşimi
yoktur; sandbox kendini kapatır. Koşu yaklaşık 1–2 dakika sürer.

Kanıt, **kullanıcının indireceği baytlarla** üretilir: yayımlanmış `v1.0.0`
sürümünden indirilen `Kadraj_1.0.0_x64-setup.exe` (61,4 MB, SHA-256
`e2bfbe2b…599702`) ile son koşu **11/11 adım, 1 dk 9 sn** (15 Aralık 2026).
Bu koşu **ilk** paket yapısına aittir; aynı gün aynı numarayla yapılan yeniden
yayın paketi `7adc619c…f28a6` hash'ine sahiptir ve Windows Sandbox'ta
yinelenmedi (GPU‑PV çökme kararı; `sandbox-vgpu-cokmesi.md`). Yeni paket
indirilip özet doğrulaması ve `NotSigned` Authenticode kontrolü ana makinede
yapıldı.

Kanıt: `docs/kanit/B05/sandbox-son.md`, `sandbox-son.json`, `sandbox-son.log`,
`docs/kanit/B05/sandbox/son-*.png`.

Sınanan adımlar:

1. SHA-256 özeti beklenen değerle aynı.
2. Authenticode durumu `NotSigned` (imzasız politika doğrulandı).
3. Sessiz kurulum çıkış kodu 0; `%LOCALAPPDATA%\Kadraj` oluştu.
4. `kadraj.exe` 17,4 MB, sürüm 1.0.0, kaldırma kaydı 1.0.0.
5. İlk açılışta pencere başlığı `Kadraj`, 12 WebView2 alt süreci, kuruluşta
   dış TCP bağlantısı yok.
6. Uygulama 10 saniye çökmeden açık kalıyor.
7. Olay günlüğünde `kadraj` kaynaklı hata kaydı yok.
8. Sessiz kaldırma `kadraj.exe` ve kayıt defteri girdisini siliyor.
9. Temiz durumda ikinci kurulum başarılı.
10. İkinci açılış pencere açıyor.
11. İkinci kaldırma geride çalıştırılabilir dosya bırakmıyor.

Sınır: misafirde Node.js yoktur, render hattı bu testin kapsamı dışındadır.
Zamanlanmış görev (`tools/sandbox/register-task.ps1`) testi arka planda
tekrarlar; ayrıntı `tools/sandbox/README.md`.

Not: yerel `npm run app:build` çıktısı, depoda tutulmayan istemci medyası
yüzünden daha büyüktür (187,6 MB). Yayımlanan paket yalnız depo içeriğini taşır
(61,4 MB); yukarıdaki kanıt bu küçük paketle üretilmiştir.

## SmartScreen / indirme uyarısı kaydı (yapıldı)

Yayımlanmış `v1.0.0` paketi Windows Sandbox içinde **gerçek HTTPS indirmeyle**
alındı, SHA-256 özeti `checksums.txt` ile karşılaştırıldı ve paket kullanıcının
yaptığı gibi kabuk üzerinden açıldı. SmartScreen
**“Windows kişisel bilgisayarınızı korudu”** uyarısını gösterdi;
*Ek bilgi* tıklandı (yayımcı: **Bilinmeyen yayıncı**), ardından *Yine de çalıştır*
ile **Kadraj Kurulumu** sihirbazı açıldı. Ekran görüntüleri ve pencere metinleri
kaydedildi.

| Bilgi | Değer |
| --- | --- |
| Tarih | 15 Aralık 2026, 12:14–12:15 · 8/8 adım, 24 sn |
| Paket | `Kadraj_1.0.0_x64-setup.exe` · 61,4 MB · 12 saniyede indi (**ilk** yapı) |
| SHA-256 | `e2bfbe2b32f06a0e00743a79f6d35ce9999d9167fede195202e2d0f82b599702` (eşleşti; **ilk** yapı) |
| Misafir | Windows 11 Enterprise 10.0.26100 · `tr-TR` · Sandbox `vGPU Disable` |
| Ana makine | Windows 11 26H2 26300.10248 · NVIDIA 32.0.16.2147 · koşu sırasında çökme yok |
| Uyarı | “Windows kişisel bilgisayarınızı korudu” → Ek bilgi → Yine de çalıştır |
| Sonuç | **Kadraj Kurulumu** sihirbazı açıldı |
| Koşudan sonra | **12:27'de çökme** — VM kapatılırken `dxgkrnl` `0x3B` (üçüncü döküm); koşu kanıtları çökmeden yazıldı |
| Kanıt | `docs/kanit/B05/smartscreen.md`, `smartscreen-son.md/.log`, `smartscreen-result.json`, `smartscreen/01-uyari.png`, `02-ek-bilgi.png`, `03-kurulum-basladi.png` |

Ayrıntı, adım tablosu ve **kanıt sınırları** (indirme işaretinin betikle
yazılması, kurulumun yalnız sihirbaz açılışına kadar sınanması, vGPU kapatma ile
sürücü güncellemesinin aynı anda uygulanması) aynı dosyadadır. Arka plan işiyle
başlatılan önceki koşularda klasik “Dosya Aç — Güvenlik Uyarısı” çıkmıştı;
kabuk üzerinden açıldığında gerçek SmartScreen arayüzü görüldü. Uyarı çıkmayan
bir makinede bu da sonuç olarak yazılır; kanıt uydurulmaz.

**Sandbox uyarısı:** koşu bittikten sonra misafir VM kapatılırken aynı `dxgkrnl`
GPU‑PV hatası üçüncü kez makineyi yeniden başlattı (12:27). `<vGPU>Disable</vGPU>`
koşu sırasındaki çökmeyi engelledi ama VM kapanışındakini engellemedi; bu makinede
Windows Sandbox artık kullanılmamalı (`docs/kanit/B05/sandbox-vgpu-cokmesi.md`).

## Bu kalemde yapılanlar

- Dağıtım/güncelleme politikası ADR 003'e yazıldı (hibrit dağıtım, imzasız
  paket, kullanıcı onaylı güncelleme, SHA-256 doğrulaması).
- Kullanıcı kılavuzuna SmartScreen adımı, sürüm bağlantısı ve iki paketin
  SHA-256 özeti eklendi (`docs/kullanim-kilavuzu.md` §2).
- `release.yml` paketi üretiyor, özetleri doğruluyor ve **taslak** GitHub
  Releases kaydına yüklüyor; sürüm notları `CHANGELOG.md`'den geliyor.
  `v1.0.0` taslağı gözden geçirilip yayımlandı.
- `CHANGELOG.md` sıfırdan, 1.0.0 sürümünü anlatan tek kaynak olarak yazıldı.
- `tools/sandbox/` eklendi: kurulum/açılış/kaldırma testi (`npm run sandbox:test`)
  ve yayımlanmış paketle indirme uyarısı gözlemi
  (`npm run sandbox:smartscreen`); kanıt `docs/kanit/B05/` altına yazılır.
- Tanıtım sitesindeki kurulum bölümü gerçek indirme bağlantısı, paket
  boyutları ve SHA-256 özetiyle güncellendi; `site-check` kapısı indirme
  adresini sürüm numarasıyla karşılaştıracak şekilde sıkılaştırıldı.

## Bilinen sınırlar

- **Otomatik güncelleme yok:** `tauri-plugin-updater` altyapısı 1.0.0'da
  bulunmaz; yeni sürüm elle indirilir (ADR 003 politikası).
- **Kurulum yalnız sihirbazın açılışına kadar sınandı:** “Yine de çalıştır”
  sonrası **Kadraj Kurulumu** penceresi görüldü; kurulum/kaldırmanın kendisi
  `sandbox:test` ile 11/11 doğrulanmıştır.
- **Windows Sandbox bu makinede üç kez çöktü:** her koşu bilgisayarın yeniden
  başlamasına yol açtı; nedeni ana makinede GPU‑PV yolunda `dxgkrnl` erişim
  ihlali (`0x3B`, çöken süreç `vmwp.exe`), Kadraj kaynaklı değil. `.wsb`
  dosyalarına `<vGPU>Disable</vGPU>` eklendi ve sürücü güncellendi; koşular
  çökmeden tamamlandı **ama** VM kapatılırken (12:27) aynı hata tekrarlandı.
  Bu makinede Windows Sandbox kullanılmamalı; temizlik betiği artık `vmcompute`
  hizmetini yeniden başlatmıyor. Ayrıntı:
  `docs/kanit/B05/sandbox-vgpu-cokmesi.md`.
- Güncelleme akışı ileride eklenirse iki sürümle (örn. 1.0.0 → 1.1.0) denenir ve
  geri alma test edilir; bu 1.0.0 tanımının dışındadır.
