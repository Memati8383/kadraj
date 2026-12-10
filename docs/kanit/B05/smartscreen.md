# B/05 — İndirme güvenlik uyarısı (SmartScreen / MotW) gözlemi

Tarih: 15 Aralık 2026, 12:14–12:15 (yerel saat) · Sürüm `v1.0.0` · Durum:
**uyarı görüldü ve “Yine de çalıştır” ile kurulum başladı** · Koşu **8/8 adım,
24 sn**.

> **Paket sürümü notu:** Bu gözlem, `v1.0.0`'ın **ilk** yapısındaki
> `Kadraj_1.0.0_x64-setup.exe` (SHA-256 `e2bfbe2b…599702`) ile yapıldı.
> Aynı gün aynı numarayla yeniden yayımlanan paket farklı baytlardır
> (`7adc619c…f28a6`); yeni paket için Windows Sandbox koşusu bu makinede
> yinelenmedi (GPU‑PV çökme kararı). Yeni paket indirilip SHA-256 ↔
> `checksums.txt` doğrulandı ve Authenticode durumu ana makinede `NotSigned`
> görüldü; SmartScreen gözlemi önceki yapıya aittir.

Bu dosya **gerçek bir koşunun** kaydıdır: yayımlanmış GitHub sürümünden Windows
Sandbox içinde HTTPS ile indirilen paket, kullanıcının yaptığı gibi **kabuk
(explorer) üzerinden** açıldı. Windows SmartScreen uyarısı gözlendi, “Ek bilgi”
ve “Yine de çalıştır” tıklandı, **Kadraj Kurulumu** sihirbazının açıldığı
görüldü. Ham kayıtlar `docs/kanit/B05/smartscreen-son.log`,
`smartscreen-steps.json`, `smartscreen-result.json` ve koşunun ürettiği özet
`smartscreen-son.md` / `smartscreen-son.json` dosyalarındadır.

## Kayıt

| Bilgi | Değer |
| --- | --- |
| Tarih ve saat | 15 Aralık 2026, 12:14:46–12:15:08 (misafir saati) |
| Sürüm etiketi | `v1.0.0` — <https://github.com/Memati8383/kadraj/releases/tag/v1.0.0> |
| İndirilen dosya | `Kadraj_1.0.0_x64-setup.exe` · 61,4 MB · 12 saniyede indi |
| İndirme adresi | `https://github.com/Memati8383/kadraj/releases/download/v1.0.0/Kadraj_1.0.0_x64-setup.exe` |
| Hesaplanan SHA-256 | `e2bfbe2b32f06a0e00743a79f6d35ce9999d9167fede195202e2d0f82b599702` |
| `checksums.txt` satırı | `e2bfbe2b32f06a0e00743a79f6d35ce9999d9167fede195202e2d0f82b599702  Kadraj_1.0.0_x64-setup.exe` |
| Özetler eşleşti mi | **evet** |
| İndirme işareti (MotW) | `[ZoneTransfer] ZoneId=3`, `HostUrl` = sürüm URL'si (ayrıntı: sınırlar §1) |
| Windows sürümü ve derleme | Microsoft Windows 11 Enterprise · 10.0.26100 · arayüz dili `tr-TR` |
| Makinede daha önce Kadraj kurulu muydu | hayır (temiz Windows Sandbox) |
| Sandbox yapılandırması | `<vGPU>Disable</vGPU>` (GPU‑PV kapalı — neden: `sandbox-vgpu-cokmesi.md`) |
| Ana makine | Windows 11 26H2 26300.10248 · NVIDIA sürücü 32.0.16.2147 |
| Uyarı görüldü mü | **evet** |
| Uyarı yüzeyi | **SmartScreen**: `explorer` süreci · `ApplicationFrameWindow` |
| Başlık metni | “**Windows kişisel bilgisayarınızı korudu**” |
| Açıklama | “Microsoft Defender SmartScreen tanınmayan bir uygulamanın başlamasını engelledi. Bu uygulamayı çalıştırmak bilgisayarınızın güvenliğini tehlikeye sokabilir.” |
| “Ek bilgi” sonrası | Uygulama: `Kadraj_1.0.0_x64-setup.exe` · Yayımcı: **Bilinmeyen yayıncı** · düğmeler **Yine de çalıştır** / **Çalıştırma** |
| “Yine de çalıştır” sonrası | **Kadraj Kurulumu** sihirbazı açıldı (`Kadraj_1.0.0_x64-setup`) |
| Koşu sırasında ana makinede hata denetimi | **yok** (12:14–12:15 arasında `0x3B`/`Kernel-Power 41` kaydı yok) |
| Koşudan sonra | **çökme var**: 12:27:28'de VM kapatılırken `dxgkrnl` `0x3B` (üçüncü döküm) — ayrıntı §“Koşudan sonra” |
| Ekran görüntüleri | `smartscreen/01-uyari.png` (SmartScreen), `02-ek-bilgi.png` (ayrıntılar), `03-kurulum-basladi.png` (kurulum sihirbazı) |

Uyarının görüldüğü an:

![SmartScreen uyarısı](smartscreen/01-uyari.png)

“Ek bilgi” tıklandıktan sonra (yayımcı: Bilinmeyen yayıncı):

![Ek bilgi](smartscreen/02-ek-bilgi.png)

“Yine de çalıştır” sonrası açılan kurulum sihirbazı:

![Kurulum başladı](smartscreen/03-kurulum-basladi.png)

## Adımlar (misafir günlüğünden — 8/8)

| # | Adım | Sonuç | Ayrıntı | Süre |
| --- | --- | --- | --- | --- |
| 1 | Sürüm URL'sinden indirme | ✅ | 61,4 MB, 12 s | 11 866 ms |
| 2 | SHA-256 ↔ `checksums.txt` | ✅ | `e2bfbe2b…599702` eşleşti | 623 ms |
| 3 | İndirme işareti (Zone.Identifier) | ✅ | `ZoneId=3`, `HostUrl` = sürüm URL'si | 57 ms |
| 4 | Uyarı ayarları okundu | ✅ | `AppHost`, `Explorer`, ilke ve `SaveZoneInformation` değerleri **boş** (varsayılan) | 41 ms |
| 5 | Kurulum kabuk üzerinden başlatıldı | ✅ | `explorer.exe` ile — kullanıcı çift tıklamasının aynısı | 60 ms |
| 6 | SmartScreen uyarısı yakalandı | ✅ | `explorer` / `ApplicationFrameWindow` / “Windows kişisel bilgisayarınızı korudu” | 3 510 ms |
| 7 | “Ek bilgi” bağlantısı | ✅ | tıklandı (`invoke`); uygulama ve “Bilinmeyen yayıncı” göründü | 1 704 ms |
| 8 | “Yine de çalıştır” | ✅ | tıklandı (`invoke`); **Kadraj Kurulumu** penceresi açıldı | 4 405 ms |

Ham günlük (`smartscreen-son.log`, imla korunarak):

```
[12:14:59] OK   Kurulum etkilesimli baslatildi - kabuk uzerinden: Kadraj_1.0.0_x64-setup.exe (60 ms)
[12:15:02] uyari penceresi: explorer / ApplicationFrameWindow /
[12:15:02]   metin: Windows kisisel bilgisayarinizi korudu
[12:15:02]   metin: Microsoft Defender SmartScreen taninmayan bir uygulamanin baslamasini engelledi...
[12:15:02]   metin: Ek bilgi
[12:15:04] ekran goruntusu: 02-ek-bilgi.png
[12:15:04] OK   Ek bilgi baglantisi arandi - tiklandi: invoke (1704 ms)
[12:15:05] calistir: runanyway: invoke=invoke
[12:15:07] kurulum penceresi: Kadraj_1.0.0_x64-setup / Kadraj Kurulumu
[12:15:08] OK   Calistir ile kurulum devam etti - ... kurulum penceresi: Kadraj Kurulumu (4405 ms)
```

## Bu ne anlama geliyor

- Kullanıcının indirdiği **imzasız** paket, indirme işareti taşıdığı için
  SmartScreen tarafından “tanınmayan uygulama” sayıldı ve çalıştırmadan önce
  onay istendi. Kullanıcı yolu: **Ek bilgi → Yine de çalıştır**; bu, kılavuz ve
  tanıtım sitesinde anlatılan yoldur.
- “Yine de çalıştır” tıklandıktan sonra **kurulum sihirbazı gerçekten açıldı**;
  yani kullanıcı bu uyarıyı aşınca kuruluma devam edebiliyor.
- Uyarı, paketin **dijital imzası olmadığını** (“Bilinmeyen yayıncı”) açıkça
  söylüyor. Bu, ADR 003'te kabul edilen sınırdır; bütünlük güvencesi imzaya
  değil SHA-256 karşılaştırmasına dayanır.

## Önceki koşular ve neden farklı göründü

1. **11:24 koşusu** (yarıda kesildi): kurulum `Start-Job` ile başlatıldığı için
   Windows klasik **“Dosya Aç — Güvenlik Uyarısı”** penceresini gösterdi
   (“Yayımcı doğrulanamadı · Bilinmeyen Yayımcı”). O koşuda “Çalıştır” UIA
   `Invoke` ile kapanmadı. Ardından ana makine, Sandbox'a atanan sanal GPU
   yüzünden `dxgkrnl` hatasıyla yeniden başladı
   (`docs/kanit/B05/sandbox-vgpu-cokmesi.md`).
2. **12:03 koşusu**: sanal GPU kapatıldıktan sonra çökmeden tamamlandı, ancak
   yine `Start-Job` kullanıldığı için klasik uyarı görüldü ve “Çalıştır”
   kapanmadı.
3. **Bu koşu (12:14)**: paket **kabuk üzerinden** açıldı; Windows gerçek
   SmartScreen arayüzünü gösterdi ve “Ek bilgi → Yine de çalıştır” çalıştı.

Fark, uyarının türü değil **açılış yoludur**: arka plan işiyle başlatılan süreç
klasik dosya‑açma denetimine, kabukla başlatılan süreç SmartScreen arayüzüne
düşüyor. Bu yüzden betik artık kabuk yolunu kullanıyor.

## Koşudan sonra: üçüncü çökme (12:27)

Bu koşu **kendisi çökmeden** bitti, ama misafir VM kapanmadan kaldı
(`vmmemWindowsSandbox`). Temizlik (`npm run sandbox:clean`) `vmcompute` hizmetini
yeniden başlatınca makine **12:27:28**'de yine `0x3B` / `dxgkrnl` /
`vmwp.exe` imzasıyla yeniden başladı (döküm
`C:\Windows\Minidump\121526-7375-01.dmp`). Yani `<vGPU>Disable</vGPU>` koşu
sırasındaki çökmeyi engelledi, VM kapanışındakini engellemedi. Ayrıntı ve yeni
kural: `docs/kanit/B05/sandbox-vgpu-cokmesi.md`. Kanıtlar etkilenmedi; koşu
günlüğü ve ekran görüntüleri çökmeden önce diske yazıldı.

## Sınırlar (dürüstlük notu)

1. **İndirme işareti betik tarafından yazıldı.** Misafirdeki PowerShell 5.1
   `Invoke-WebRequest` dosyaya `Zone.Identifier` eklemedi; betik tarayıcı
   indirmesiyle aynı biçimde (`ZoneId=3`, `HostUrl` = sürüm URL'si) açıkça
   yazdı ve bunu günlüğe kaydetti. Dosyanın kendisi gerçekten HTTPS ile
   indirildi ve özeti doğrulandı.
2. **Gözlem Windows Sandbox misafirindedir.** Kullanıcının kendi makinesindeki
   itibar verisi, kurumsal ilkeler ve SmartScreen arayüzü farklı davranabilir.
3. **Kurulum tamamlanmadı.** Bu testte yalnız sihirbazın **açıldığı** doğrulandı;
   kurulum/kaldırma ayrı kanıtla (`npm run sandbox:test` → **11/11 adım**,
   `docs/kanit/B05/sandbox-son.md`) doğrulanmıştır. Sihirbaz açıldıktan sonra
   misafir kapatılır.
4. **İki değişken birlikte değişti, ikisi de yetmedi.** Çökmeden sonra hem
   `<vGPU>Disable</vGPU>` eklendi hem de NVIDIA sürücüsü güncellendi
   (32.0.16.2124 → 32.0.16.2147). Koşular çökmeden tamamlandı, ama aynı gece VM
   kapatılırken makine yine çöktü (üçüncü döküm). Bu yüzden “önlem çökmeyi
   çözdü” denemez; yalnız **koşu penceresinde** çökme görülmedi.
5. **Akıllı ekran ayarları boş görünüyor.** Kayıt defterindeki `AppHost`,
   `Explorer`, ilke ve `SaveZoneInformation` değerleri bu misafirde varsayılan
   (boş). SmartScreen yine de devreye girdi; uyarının çıkması MotW + imzasızlık
   ile açıklanır, kayıt defteri değerleriyle değil.
6. **Uyarı penceresinin başlığı boş.** SmartScreen modern bir çerçeve
   (`ApplicationFrameWindow`) kullandığı için pencere başlığı metin olarak
   gelmiyor; içerik metinleri (`Windows kişisel bilgisayarınızı korudu`, `Ek
   bilgi`, `Yine de çalıştır`) günlükte kayıtlı.

## Tekrar üretme

```powershell
npm run sandbox:smartscreen              # v1.0.0 sürümünden indirir
npm run sandbox:smartscreen -- --tag v1.1.0
```

Betik: `tools/sandbox/run-smartscreen.mjs` + `tools/sandbox/guest-smartscreen.ps1`.
Ayrıntı: `tools/sandbox/README.md`.
