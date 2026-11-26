# Kadraj kullanım kılavuzu

Bu kılavuz son kullanıcı içindir. Geliştirici belgeleri `docs/` altında ayrı
durur (`docs/teslim-kontrol-listesi.md`, `docs/performans-butcesi.md` …).

Sürüm: 1.0.0 · Arayüz dili Türkçe · Tüm işlemler bilgisayarında kalır.

---

## 1. Kadraj nedir, verilerim nerede?

Kadraj, videoyu yerelde üreten bir masaüstü atölyesidir. Projeler, medya ve
render çıktıları senin diskinde durur:

| Ne | Yer |
| --- | --- |
| Proje dosyaları | `studio-projects/<proje>.json` |
| Yedekler ve sürüm geçmişi | `studio-projects/backups/<proje>/` |
| Render çıktıları | `out/` |
| Medya kopyaları | `public/studio/` (projeye alınan dosyalar) |
| Whisper modelleri | `.cache/whisper/models/` |
| Render paket önbelleği | `.cache/remotion-bundle/` |

- Uygulama hiçbir veriyi sunucuya göndermez. Çökme raporu da yalnızca yerelde
  tutulur; otomatik gönderim yoktur.
- Bir projeyi silmek, ona ait yedekleri ve sahiplenilmiş medyayı da temizler;
  başka projenin dosyalarına dokunmaz.

---

## 2. Kurulum

Kadraj iki yoldan dağıtılır:

1. **GitHub Releases** — [v1.0.0 sürümü](https://github.com/Memati8383/kadraj/releases/tag/v1.0.0):
   `Kadraj_1.0.0_x64-setup.exe` (NSIS) veya `Kadraj_1.0.0_x64_en-US.msi`.
   Her sürüm önce **taslak** olarak açılır, kontrol edildikten sonra yayımlanır;
   yalnız yayımlanmış sürümler indirilebilir.
2. **Tanıtım sitesi** — sürüm sayfasındaki indirme bağlantısı.

Kurulum paketleri **kod imzasız** dağıtılır
(`docs/adr/003-dagitim-ve-guncelleme.md`). Windows, indirilen dosyayı
“**tanınmayan uygulama**” sayıp SmartScreen uyarısı gösterebilir. Devam etmek
için **Ek bilgi → Yine de çalıştır** yolunu kullan (bazı açılış yollarında
klasik “Dosya Aç — Güvenlik Uyarısı / Bilinmeyen Yayımcı” penceresi çıkar;
orada **Çalıştır**'a bas). Paketlerin SHA-256 özetleri sürüm sayfasında ve
`checksums.txt` içinde yayımlanır; indirdiğin dosyanın özetini karşılaştırabilirsin:

```powershell
Get-FileHash .\Kadraj_1.0.0_x64-setup.exe -Algorithm SHA256
```

1.0.0 paketlerinin yayımlanan özetleri:

| Paket | SHA-256 |
| --- | --- |
| `Kadraj_1.0.0_x64-setup.exe` | `7adc619cd75bbe3170242b5d110a67fba848aaec1894b18be1f606e7120f28a6` |
| `Kadraj_1.0.0_x64_en-US.msi` | `fa36686c5d6641480fde53f61b01b089601ab165e62339e30ee14d022bf405db` |

Çıktıdaki `Hash` değeri `checksums.txt` dosyasındaki satırla **birebir** aynı
olmalı (`<özet>  Kadraj_1.0.0_x64-setup.exe` biçimi). Eşleşmiyorsa dosyayı
çalıştırma, yeniden indir.

Aynı sürümün üzerine kurulum yapılabilir; kaldırma işlemi proje klasörlerini
silmez.

### Gereksinimler

- Windows 10/11 (x64).
- Node.js 22.18+ (22.x) veya 24+: render hattı `tools/render-spec.mjs` betiğini
  Node ile çalıştırır.
- İsteğe bağlı: seslendirme (TTS) motorları ve yerel Whisper modeli. Bunlar
  kurulum paketine gömülmez, uygulama içinden indirilir.

---

## 3. İlk açılış

Uygulama açılınca ortamı denetler ve tek ekranda özetler:

- **Yeşil** — hazır.
- **Sarı (isteğe bağlı)** — eksik ama çalışmayı engellemeyen kalem (ör. Whisper
  modeli yok).
- **Kırmızı** — düzeltilmeden render alınamaz (ör. Node.js bulunamadı).

“Onar” düğmesi eksik klasörleri oluşturur ve denetimi yeniden çalıştırır.
İlk açılış paneli bir kez gösterilir; sağlık durumunu her zaman ana ekrandaki
sağlık düğmesinden yeniden açabilirsin.

---

## 4. Yeni proje

1. Ana ekranda **Yeni video** adını yaz, şablon seç.
2. **Oluştur** — proje `studio-projects/` altına yazılır.
3. Editörde sahne ekle, metin ve görsel yerleştir.

Şablonlar hazır hikâye iskeletidir; `docs/hazir-sablonlar.md` hangi şablonun ne
ürettiğini anlatır.

### Medya

- Görsel ve ses dosyalarını sürükle-bırak veya seçici ile ekle.
- Seçilen dosya projeye **kopyalanır** (`public/studio/`). Böylece özgün dosyayı
  taşısan bile proje bozulmaz.
- Desteklenen görseller: JPG, PNG, WebP. Ses: MP3, WAV, M4A, OGG.

---

## 5. Seslendirme ve altyazı

### Whisper modeli

1. Sağ panelde **Seslendirme → Model** bölümünü aç.
2. Model seç (`small` önerilir; `tiny` hızlı ama düşük doğruluk).
3. **Modeli indir** — indirme kaldığı yerden devam eder, **İptal** yarım
   dosyayı silmez.
4. **Modeli doğrula** boyut ve SHA-256 özetini denetler; bozuksa **Modeli
   kaldır** ile silip yeniden indir.

Model, dil ve bellek tablosu: `docs/dil-kapsami.md`.

### Transkript

- Seslendirme klipleri varsa **Altyazıya dönüştür** gerçek transkript üretir.
- **Mevcut altyazıya ekle** var olan satırları korur.
- Zaman kodları klip başlangıcına ve kırpmaya göre kaydırılır.
- **Model çıktısı düzeltilmeden yayına alınmamalıdır.** Uzman terimler, özel
  adlar ve marka adları sık yanlış çıkar.

### Altyazı düzenleme

- Satır metnini, başlangıç ve bitiş zamanını düzenleyebilirsin.
- Uyarı listesi çakışma, çok uzun satır ve okunabilirlik sorunlarını gösterir.
- SRT veya WebVTT **içe aktar**: zaman kodu olmayan dosya reddedilir ve hatanın
  hangi satırda olduğu söylenir.
- **Dışa aktar**: SRT veya VTT olarak `out/` klasörüne yazılır.

---

## 6. Render

1. Sağ üstteki **Render** düğmesi render panelini açar.
2. Kalite presetini seç (taslak / dengeli / yüksek).
3. **Render başlat** — iş kuyruğa girer, arayüz kapanmaz.
4. Bitince çıktı `out/` altında; **Klasörü aç** ile ulaş.

- Aynı proje için ikinci render başlatılamaz; önce bitmesini bekle veya iptal et.
- Kuyruk işleri sırayla çalışır ve sıraya eklendiği andaki ayarlarla render
  edilir. Sonradan yaptığın düzenlemeler o işi değiştirmez.
- **Kapak karesi**: geçerli kareyi PNG olarak kaydeder.
- Ses varsa dışa aktarılan ses **-16 LUFS / -1.5 dBTP** hedefine normalize
  edilir. Normalizasyon başarısız olursa render yine tamamlanır; hata günlüğe
  yazılır, çıktı silinmez.
- Render çıktısı teslimden önce doğrulanır (çözünürlük, süre, ses kanalı).
  Doğrulama geçmezse iş “başarısız” görünür.

---

## 7. Klavye

Editörde `?` tuşu kısayol listesini açar. Özet:

| Kısayol | İşlev |
| --- | --- |
| `Space` | Oynat / duraklat |
| `←` / `→` | Bir kare geri / ileri |
| `Shift` + `←` / `→` | Bir saniye geri / ileri |
| `Home` / `End` | Başa / sona git |
| `M` | Sesi aç / kıs |
| `Ctrl+Z` / `Ctrl+Y` | Geri al / yinele |
| `Ctrl+C` / `Ctrl+V` | Sahneyi kopyala / yapıştır |
| `Delete` | Seçili sahneyi sil (onay ister) |
| `?` | Kısayol listesini açar |
| `Esc` | Açık pencereyi kapat |

Kısayollar metin alanlarında ve açık bir pencere varken çalışmaz.

---

## 8. Sorun giderme

Hata mesajları her zaman iki şeyi söyler: ne oldu ve ne yapmalı.

| Belirti | Neden | Yapılacak |
| --- | --- | --- |
| “Diskte yeterli boş yer yok.” | Disk doldu | `out/` ve `.cache/` içindeki eski dosyaları sil |
| “Dosya başka bir program tarafından kullanılıyor…” | Dosya kilitli | Dosyayı açan programı kapat, tekrar dene |
| “Aranan dosya diskte yok.” | Medya taşınmış/silinmiş | Dosyayı yeniden seç |
| “Bu proje için zaten bir render çalışıyor.” | Çift render | Bitmesini bekle veya iptal et |
| “Seçili Whisper modeli kurulu değil.” | Model indirilmemiş | **Modeli indir** |
| “İndirilen dosyanın sağlama toplamı tutmadı.” | Bozuk indirme | **Modeli kaldır**, yeniden indir |
| “Video kodlayıcı çalıştırılamadı.” | Render bağımlılığı | Render’ı yeniden dene; sürerse uygulamayı kapat-aç |
| “Ağ bağlantısı kurulamadı.” | Model indirme | Bağlantıyı kontrol et; çevrimdışı düzenleme çalışmaya devam eder |

Uygulama beklenmedik bir hatayla karşılaşırsa çökme ekranı açılır; son kaydedilen
proje diskte durur. “Arayüzü yeniden yükle” veri kaybettirmez.

---

## 9. 1.0.0'da olmayanlar

Dürüst sınırlar — bunlar 1.1.0 kapsamındadır:

- Otomatik güncelleme ve sürüm içi güncelleme bildirimi.
- Arayüz çevirisi (şu an yalnız Türkçe) ve transkript dili seçimi.
- Kullanıcı metnini sese zorlamalı hizalama.
- Telemetri ve otomatik çökme gönderimi (bilinçli olarak yok).
- Her Whisper modeli için otomatik doğruluk (WER) tablosu.

---

## 10. Daha fazla

- `docs/hazir-sablonlar.md` — hikâye şablonları.
- `docs/dil-kapsami.md` — model, dil ve bellek.
- `docs/teslim-kontrol-listesi.md` — yayın öncesi kontrol listesi.
- `docs/marka-kilavuzu.md` — marka ve arayüz kuralları.
- `CREDITS.md` — yazılım, font ve medya atıfları.
