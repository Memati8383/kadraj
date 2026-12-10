# B/05 — Windows Sandbox çökmesinin kök nedeni (dxgkrnl, GPU-PV)

Tarih: 15 Aralık 2026 · Durum: **kök neden bulundu, önlem yetmedi** — üçüncü
çökme vGPU kapatıldıktan sonra da aynı imzayla tekrarlandı. Windows Sandbox bu
makinede **kullanılmamalı**.

Windows Sandbox çalışırken bu bilgisayar üç kez mavi ekransız kapanıp yeniden
başladı (“bir hatayla karşılaştı” / siyah ekran). Üçü de aynı imzaya sahip.
Çökme **Kadraj kodunda değil**, Windows'un sanal GPU sürücüsünde
(`dxgkrnl.sys`) ve yalnızca Sandbox'ın GPU yarı‑sanallaştırma (GPU‑PV) yoluyla
tetikleniyor.

## Kanıt

| Bilgi | Değer |
| --- | --- |
| Çökme 1 | 15 Aralık 2026, 11:16:09 · `C:\Windows\Minidump\121526-9000-01.dmp` |
| Çökme 2 | 15 Aralık 2026, 11:28:39 · `C:\Windows\Minidump\121526-7500-01.dmp` |
| Çökme 3 | 15 Aralık 2026, **12:27:52** · `C:\Windows\Minidump\121526-7375-01.dmp` — `<vGPU>Disable</vGPU>` **açıkken**, Sandbox VM'i kapatılırken |
| Hata denetimi | `0x0000003B` **SYSTEM_SERVICE_EXCEPTION** (üçünde de) |
| Parametre 1 | `0xC0000005` — **STATUS_ACCESS_VIOLATION** (geçersiz bellek erişimi) |
| Parametre 2 (hatalı komut) | `0xfffff805444bce76` · `0xfffff8071a51ce76` · `0xfffff804369bce76` — **aynı ofset** (`…ce76`), üç farklı açılışta aynı komut |
| Sürücü | `dxgkrnl.sys` (Windows çekirdek DirectX/GPU yöneticisi) |
| Sembol | `dxgkrnl!DXGAUTOPUSHLOCKSHARED::DXGAUTOPUSHLOCKSHARED+0x16` |
| Hata kovası | `AV_dxgkrnl!DXGAUTOPUSHLOCKSHARED::DXGAUTOPUSHLOCKSHARED` |
| Çöken süreç | **`vmwp.exe`** — Hyper‑V sanal makine çalışan süreci (Windows Sandbox VM'i) |
| Tetikleyen çağrı | `nvlddmkm+0x1990e62` / `+0x19970a2` → `dxgkrnl!DpiDispatchIoctl` → `dxgkrnl!DpiFdoDispatchIoctl` → `dxgkrnl!DxgkDdiVirtualGpuDriverEscape` → `dxgkrnl!DXGK_VIRTUAL_GPU_PARAV::VirtualGpuDriverEscape` → çökme |
| Ana makine | Windows 11 26H2 · derleme **26300.10248** |
| `dxgkrnl.sys` sürümü | 10.0.26100.10248 |
| GPU | NVIDIA GeForce RTX 5060 Ti · sürücü 32.0.16.2124 (çökme 1–2) → **32.0.16.2147** (çökme 3) |
| GPU‑PV hedefi | yalnız `\\?\PCI#VEN_10DE&DEV_2D04…\GPUPARAV` (NVIDIA) |
| Windows Sandbox | `Containers-DisposableClientVM = Enabled`; Hyper‑V ve VM Platformu açık |

Ham çözümleyici çıktısı: `docs/kanit/B05/dump-analiz.txt` (WinDbg `!analyze -v`,
**üç döküm**). `BUGCHECK_CODE`, `PROCESS_NAME` ve `FAILURE_BUCKET_ID` satırları
yukarıdaki tabloyu doğrular.

## Ne oluyor?

1. Windows Sandbox açılırken misafire **yarı‑sanallaştırılmış GPU** (GPU‑PV)
   atanıyor. Bu, ana makinedeki ekran kartı sürücüsünün (NVIDIA) misafir adına
   “escape” çağrıları alması demek.
2. Misafir bir Direct3D/GPU işlemi istediğinde istek `vmwp.exe` üzerinden ana
   makinedeki `nvlddmkm` sürücüsüne, oradan `dxgkrnl`'in **sanal GPU** yoluna
   (`DXGK_VIRTUAL_GPU_PARAV::VirtualGpuDriverEscape`) ulaşıyor.
3. `dxgkrnl` bu yolda **boş (NULL) bir yapı alanına** erişiyor; erişim ihlali
   çekirdekte yakalanınca sistem `0x3B` ile hata denetimine gidiyor. Bu yüzden
   “hata” ekranı kısa süre görünüp makine yeniden başlıyor.

Bu, Microsoft'un bilinen GPU‑PV ailesindeki hatalarla aynı sınıfta: sanal GPU
yolunda eksik NULL denetimi (`microsoft/Windows-Sandbox` sorunlarında 0x3B /
0xC0000005 bildirimleri). Bizim derlememiz 26300.10248, bilinen `dxgkrnl`
düzeltmesinden (KB5132061, 26H2 → 26300.9974) **sonra** olmasına rağmen çöküyor;
yani burada tetikleyen, düzeltilen fonksiyon değil **`VirtualGpuDriverEscape`**
yolu ve NVIDIA sürücüsünün escape çağrısı.

## Neden koşularda çöktü, sessiz kurulum testinde çökmedi?

İlk iki çökme, **ekran görüntüsü alan / etkileşimli** SmartScreen koşularıyla aynı
dakikalarda oldu (11:14 ve 11:27 başlangıçları → 11:16 ve 11:28 çökmeleri).
Sessiz kurulum testi (`sandbox:test`) misafirde ekran çizimi zorlamadığı için
aynı yolu tetiklemedi. Üçüncü çökme ise misafir VM'in **kapanışında** oldu
(12:27) — yani çökme ne tek başına “Sandbox açıldı” anına ne de koşunun
tamamlanmasına bağlı: GPU‑PV yolu kurulduğu sürece VM'in yaşam döngüsünün
herhangi bir anında ortaya çıkabiliyor.

## Düzeltme denemeleri ve sonuçları

**1. deneme — `<vGPU>Disable</vGPU>` (yapıldı, yetmedi).** Üretilen `.wsb`
dosyalarına `<vGPU>Disable</vGPU>` eklendi (`tools/sandbox/run-sandbox.mjs`,
`tools/sandbox/run-smartscreen.mjs`); misafire sanal GPU atanmadı, misafir
yazılım çizim (WARP) kullandı. Bu, **koşu sırasındaki** çökmeyi durdurdu:
12:03 ve 12:14 SmartScreen koşuları 8/8 tamamlandı (bkz.
`docs/kanit/B05/smartscreen.md`).

**2. deneme — NVIDIA sürücüsü (yapıldı).** Sürücü 32.0.16.2124 → 32.0.16.2147
güncellendi. Koşular yine çökmedi.

**Neden yetmedi — üçüncü çökme (15 Aralık 2026, 12:27:28).** Koşudan sonra
misafir VM kapanmadan kaldı (`vmmemWindowsSandbox`). Temizlik betiği
(`tools/sandbox/cleanup.ps1`) `vmcompute` hizmetini yeniden başlattı; VM'in
kapatılması sırasında `vmwp.exe` **aynı** GPU‑PV yoluna girdi ve aynı `0x3B`
hatasıyla makine yeniden başladı. Yani `<vGPU>Disable</vGPU>` yalnız misafirin
görüntü çizmesini engelledi; **VM'in kapanışındaki GPU‑PV yolu hâlâ kuruluyor**.

Zaman çizelgesi (Sistem günlüğü):

| Saat | Olay |
| --- | --- |
| 12:14:28–12:15:08 | SmartScreen koşusu, 8/8, uyarı ve kurulum sihirbazı görüldü |
| 12:25:57 | Sandbox sanal anahtarı (VmSwitch portu) söküldü — `vmcompute` yeniden başlatma |
| 12:27:28 | `vmwp.exe` içinde `dxgkrnl` 0x3B — makine yeniden başladı |
| 12:27:48 | Sistem açıldı; sonrasında yeni Sandbox koşusu yapılmadı |

**Bu makine için kural (depoya işlendi):**

1. **Windows Sandbox'ı bu makinede çalıştırma.** Üç çökmenin üçü de `vmwp.exe`
   + GPU‑PV yolundan geldi; Windows/kurulum testleri artık burada koşulmaz.
2. Yarım kalan bir sandbox VM'i görürsen (`vmmemWindowsSandbox`) **`vmcompute`
   hizmetini yeniden başlatma**; temizlik betiği artık bunu varsayılan olarak
   yapmaz (`-RestartVmCompute` açıkça istenmeli) ve bunun yerine makineyi
   yeniden başlatmayı önerir.
3. Windows Sandbox özelliği gerekiyorsa **kapatılması** en güvenli yol:
   `Disable-WindowsOptionalFeature -Online -FeatureName Containers-DisposableClientVM`
   (yönetici, yeniden başlatma gerekir). Kadraj'ın kendi testleri Sandbox
   olmadan koşar; yalnız `sandbox:test` / `sandbox:smartscreen` buna bağlıdır ve
   kanıtları zaten alınmıştır. **Kullanıcı kararı (15 Aralık 2026):** özellik
   şimdilik **açık bırakıldı**; Sandbox çalıştırılmayacak.
4. NVIDIA sürücüsünü ve Windows Update'i güncel tut; yeni `dxgkrnl`
   düzeltmeleri geldiğinde tek bir koşuyla yeniden denenebilir (risk kabulüyle).

## Sınırlar

- Çökme **Kadraj uygulamasının** çalışmasıyla ilgili değil: dökümde Kadraj süreci
  yok; çöken süreç `vmwp.exe` (Sandbox VM'i).
- Üçüncü çökme **koşu sırasında değil, VM kapatılırken** oldu. Bu yüzden
  “vGPU kapatma çökmeyi çözdü” **denemez**; yalnız koşu penceresinde çökme
  görülmedi.
- Çökme 3'ten önceki koşullar: temizlik betiği `vmcompute` hizmetini yeniden
  başlattı ve yarım kalmış bir sandbox VM'i vardı. Hangi adımın (VM kapanışı /
  hizmet yeniden başlatma) doğrudan tetikleyici olduğu ayrı ayrı sınanmadı;
  ikisi aynı saniyelerde gerçekleşti.
- Daha önceki beklenmedik kapanmalar (9 Aralık, 14 Aralık, 15 Aralık 02:24) için
  **hata denetimi dökümü yok** (yalnız `Kernel-Power 41`); onlar bu analize dahil
  değil ve aynı nedene bağlanamaz.
- Bu inceleme tek makineye ait; başka bir donanım/sürücü birleşiminde tablo
  değişebilir.
