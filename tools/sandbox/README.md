# Windows Sandbox otomatik kurulum testi

Kadraj paketini **temiz bir Windows Sandbox makinesinde** sessizce kurar, açar,
kaldırır ve yeniden kurup tekrar kaldırır. Hiçbir adımda kullanıcı etkileşimi
gerekmez; sonuç `docs/kanit/B05/sandbox-son.md` ve `sandbox-son.json` dosyasına
yazılır, sandbox kendini kapatır.

## Hızlı kullanım

```powershell
npm run sandbox:test              # mevcut paketle koş
npm run sandbox:test:build        # önce paketle, sonra koş
```

Sandbox ~3–5 dakika açık kalır; komut sonucu bekler ve çıkış kodu döner
(`0` = tüm adımlar geçti).

## Seçenekler

```powershell
node tools/sandbox/run-sandbox.mjs --installer out\Kadraj_setup.exe
node tools/sandbox/run-sandbox.mjs --timeout 25      # dakika (varsayılan 20)
node tools/sandbox/run-sandbox.mjs --repeat 3        # üst üste 3 koşu
node tools/sandbox/run-sandbox.mjs --offline         # sandbox ağı kapalı
node tools/sandbox/run-sandbox.mjs --force-clean     # yarım kalan sandbox süreçlerini kapatmayı dene
node tools/sandbox/run-sandbox.mjs --keep-files      # çalışma klasörlerini sakla
node tools/sandbox/run-sandbox.mjs --no-evidence     # docs/kanit'a yazma
```

## Yarım kalan oturumlar

Bir koşu yarıda kesilirse (ör. terminal kapatıldı) Windows Sandbox oturumu
açık kalabilir ve sonraki koşu *“bu sunucuya hâlâ çok fazla sayıda oturum var”*
hatası verir. Temizlik:

```powershell
npm run sandbox:clean     # UAC onayı ister
```

Betik sandbox süreçlerini kapatır; `vmmemWindowsSandbox` direnirse `vmcompute`
hizmetini yeniden başlatır (WSL/Docker VM'lerini de durdurur). Zamanlanmış görev
`--force-clean` ile çalışır, yani ertesi koşu kendi kendine toparlanmayı dener.

Paket verilmezse önce `src-tauri/target/release/bundle/nsis/` altındaki en yeni
NSIS `.exe`, yoksa MSI seçilir. NSIS `/S`, MSI `msiexec /i ... /qn /norestart`
ile sessiz kurulur; kaldırma da paket türüne göre yapılır. Paket sürümü
`tauri.conf.json` ile uyuşmazsa uyarı basılır (test yine koşar, kanıtta iki
sürüm de görünür).

## İndirme uyarısı gözlemi (SmartScreen / MotW)

Yayımlanmış paketle **kullanıcının gördüğü uyarıyı** kaydeder:

```powershell
npm run sandbox:smartscreen            # v1.0.0 sürümünden indirir
npm run sandbox:smartscreen -- --tag v1.1.0
```

Misafir önce sürüm URL'sinden gerçek HTTPS indirme yapar (böylece dosyada
indirme işareti, yani Mark of the Web oluşur), SHA-256 özetini `checksums.txt`
ile karşılaştırır, `Zone.Identifier` akışını doğrular, paketi **kabuk
(`explorer.exe`) üzerinden** — kullanıcı çift tıklamasının aynısı — açar ve
güvenlik uyarısını yakalar:

- ekran görüntüleri (`01-uyari.png`, `02-ek-bilgi.png`, `03-kurulum-basladi.png`),
- uyarı penceresinin metinleri ve süreç/pencere sınıfı,
- "Ek bilgi" (SmartScreen) ve "Yine de çalıştır"/"Çalıştır" tıklamalarının sonucu,
- “Yine de çalıştır” sonrası kurulum sihirbazının açılıp açılmadığı,
- uyarı çıkmazsa ilgili kayıt defteri ayarları (uyarının neden çıkmadığını ayırt
  etmek için).

Kabuk üzerinden açmak önemlidir: arka plan işiyle başlatılan süreç klasik
“Dosya Aç — Güvenlik Uyarısı” penceresine düşerken kabuk yolu gerçek SmartScreen
arayüzünü gösterir (15 Aralık 2026 karşılaştırması,
`docs/kanit/B05/smartscreen.md`).

Sonuç `smartscreen-son.md` / `smartscreen-son.json` olarak beklenir; koşu
tamamlanırsa bunlar yazılır. 15 Aralık 2026'daki ilk koşu ana makinenin
çökmesiyle yarıda kesildi; sonraki koşu çökmeden tamamlandı ve kurulum sihirbazı
açıldı (`docs/kanit/B05/smartscreen.md`, çökmenin nedeni
`docs/kanit/B05/sandbox-vgpu-cokmesi.md`). Aynı gece koşudan sonra VM kapatılırken
makine üçüncü kez çöktü; **bu makinede yeni Sandbox koşusu yapılmamalı**.
Kurulumun kendisi bu testin kapsamı değildir (onu `npm run sandbox:test`
kanıtlar); sandbox kanıt alındıktan sonra kapatılır.

İndirme yavaşsa süreyi artır: `--timeout 30`. Yarım kalan oturumlar için
`npm run sandbox:clean`.

## Neler sınanıyor

| # | Adım | Ne kanıtlar |
| --- | --- | --- |
| 1 | SHA-256 | Paylaşılan paketin özeti beklenen değerle aynı |
| 2 | Authenticode | Paket gerçekten **imzasız** (`NotSigned`) |
| 3 | Sessiz kurulum | NSIS `/S` (veya MSI `msiexec /qn`) çıkış kodu başarılı, kurulum dizini oluştu |
| 4 | Dosyalar | `kadraj.exe` var, ürün sürümü config ile aynı, kayıt defteri girdisi oluştu |
| 5 | İlk açılış | Süreç ayakta, ana pencere başlığı var, WebView2 alt süreçleri oluştu |
| 6 | Kararlılık | 10 saniye boyunca çökmeden açık kalıyor |
| 7 | Çökme günlüğü | Uygulama günlüğünde `kadraj` kaynaklı hata olayı yok |
| 8 | Kaldırma | Sessiz kaldırma `kadraj.exe` ve kayıt defteri girdisini siliyor |
| 9 | Yeniden kurulum | Temiz durumda ikinci kurulum başarılı |
| 10 | İkinci açılış | Yeniden kurulan uygulama pencere açıyor |
| 11 | İkinci kaldırma | Geride çalıştırılabilir dosya kalmıyor |

Ekran görüntüleri `docs/kanit/B05/sandbox/` altına, misafir günlüğü
`sandbox-son.log` olarak kopyalanır.

## Arka planda kendi kendine çalıştırma

Görevi bir kez kaydet:

```powershell
powershell -ExecutionPolicy Bypass -File tools\sandbox\register-task.ps1
# her gün 04:00; başka saat için: -At 03:30 · saatlik için: -Schedule Hourly
```

- Görev yalnızca oturum açıkken çalışır; Windows Sandbox etkileşimli masaüstü
  ister. Kaçırılan koşu `-StartWhenAvailable` ile sonraki uygun anda başlar.
- Günlük: `out\sandbox\task.log`; kanıt: `docs\kanit\B05\sandbox-son.md`.
- Kaldırma: `... register-task.ps1 -Remove`

## Gereksinimler ve sınırlar

- Windows 11 Pro/Enterprise, **Windows Sandbox** ve **Sanal Makine Platformu**
  etkin olmalı. Sandbox yoksa betik açık hata verir.
- Misafirde Node.js yoktur: render hattı bu testin kapsamı dışıdır. Kurulum,
  açılış, pencere/WebView2, çökme olayı ve kaldırma sınanır.
- Paket üretmez. Taze paket için `npm run app:build` (veya
  `npm run sandbox:test:build`).
- Sandbox her koşuda sıfırdan kurulur; önceki koşunun dosyaları taşınmaz.
- Çalışma klasörleri `out/sandbox/` altında tutulur, son 5 koşu saklanır.
- **`<vGPU>Disable</vGPU>` zorunludur ama yeterli değildir.** Bu makinede
  misafire sanal GPU atandığında ana makine `dxgkrnl` içinde `0x3B` /
  `0xC0000005` ile çöktü (çöken süreç `vmwp.exe`, çağrı `nvlddmkm` →
  `DXGK_VIRTUAL_GPU_PARAV`). Üretilen `.wsb` bu yüzden vGPU'yu kapatır; misafir
  yazılım çizim kullanır. 15 Aralık 2026'da bu ayarla koşular çökmeden tamamlandı,
  **ancak aynı gece misafir VM kapatılırken `vmcompute` yeniden başlatıldığında
  makine yine `0x3B` ile çöktü** (üçüncü döküm). Sonuç: Windows Sandbox bu
  makinede kullanılmamalı; `sandbox:clean` artık `vmcompute`'yu yeniden
  başlatmaz. Ayrıntı ve WinDbg çözümü:
  `docs/kanit/B05/sandbox-vgpu-cokmesi.md`.

## Çökmelerden sonra

Bu makinede Sandbox koşusu makineyi çökertebilir. Koşu sırasında makine kapanırsa:

1. `npm run sandbox:clean` çalıştır (UAC). `vmcompute`'yu **yeniden başlatmaz**;
   kalıntı VM varsa bilgisayarı yeniden başlatmayı önerir.
2. `C:\Windows\Minidump\*.dmp` içindeki yeni dökümü WinDbg ile çöz
   (`!analyze -v`); imza yine `dxgkrnl` + `vmwp.exe` ise bu belgeye işle.
3. Yeni kanıt üretmeyi bırak; mevcut kanıtlar (`docs/kanit/B05/`) yeterlidir.
