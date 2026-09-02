# Kadraj — dil kapsamı (1.0.0)

Bu belge hangi dilde neyin çalıştığını, hangi modelin ne kadar yer kapladığını ve
nerede sınır olduğunu tek yerde anlatır. Model kataloğunun tek doğruluk kaynağı
`tools/whisper-models.mjs` dosyasıdır.

## 1. Arayüz

Arayüz dili Türkçedir. Tüm düğme, alan, hata ve bildirim metinleri Türkçe
yazılır; teknik terimler kullanıcıya görünen yerde Türkçeleştirilir. 1.0.0'da
i18n altyapısı yoktur; bu bilinçli bir karardır, çeviri katmanı 1.1.0
kapsamındadır.

## 2. Transkript (Whisper)

| Model | Boyut | Yaklaşık RAM | Kalite | Dil |
| --- | --- | --- | --- | --- |
| `tiny` | 78 MB | 400 MB | hızlı önizleme | 99 dil |
| `base` | 148 MB | 600 MB | taslak | 99 dil |
| `small` | 488 MB | 1,2 GB | **varsayılan** | 99 dil |
| `medium` | 1,53 GB | 2,6 GB | yüksek | 99 dil |
| `large-v3-turbo` | 1,62 GB | 3,2 GB | en iyi | 99 dil |

- Yalnızca çok dilli modeller listelenir; `.en` varyantları Türkçe için
  kullanılmaz.
- Model dosyası boyut **ve** SHA-256 ile doğrulanır. Hash'ler ggml resmî
  dağıtımından alınmıştır ve `tools/whisper-models.mjs` içinde yazılıdır.
- İndirme `.part` dosyasına yazılır, `Range` ile devam eder, iptal edilirse
  yarım dosya korunur, doğrulama geçince asıl ada taşınır.
- `small` Türkçe için dengeli seçimdir. `medium` ve üzeri 8 GB altı makinelerde
  takas kullanabilir; arayüzde bu yüzden “yavaş” etiketi taşır.
- Çalışma zamanı **whisper.cpp 1.7.6**'dır. 1.5.5 sürümü `large-v3-turbo`
  modelini yükleyemiyordu (`unknown DTW preset 'large.v3.turbo'` ve hizalama
  kafası hatası); katalogda duran model çalışmadığı için sürüm yükseltildi.
  Windows arşivi `Release/` altına açıldığı için ikili `build/bin/whisper-cli.exe`
  konumuna taşınır ve `.kadraj-runtime` dosyasına sürüm yazılır. Sürüm işareti
  tutmuyorsa (eski `main.exe` kurulumu) çalışma zamanı yeniden indirilir; modeller
  ayrı klasörde olduğu için silinmez.

### Model matrisi (ölçüm)

Beş model de aynı sentetik İngilizce fixture'da çalıştırıldı (42,17 sn, 100
kelime); WER ve süreler `docs/kanit/B09-seslendirme-altyazi.md` § “Model
matrisi”nde, ham çıktı `docs/kanit/B09/model-matrix-long.json` dosyasında.
Özet: tiny 2,5 sn / %1,0 · small 9,9 sn / %1,0 · turbo 37,2 sn / %1,0 (bu
makinede). Beş modelin tek ortak hatası özel ad “Kadraj”ın “Cadridge” olması.
Türkçe WER **ölçülmedi**: makinede Türkçe SAPI sesi yok.

### Dil kodu

Transkript çağrısı iki-üç harfli ISO dil kodu alır (`tr`, `en`, `de`). Geçersiz
kod açık hata döndürür: “Geçersiz dil kodu. Örnek: tr, en, de.”
Arayüz şimdilik sabit `tr` gönderir; dil seçimi 1.1.0'da eklenecektir.

### Zamanlama

- Whisper kelime düzeyinde zaman damgası üretir (`tokenLevelTimestamps`).
- `studio/src/lib/whisper.ts` kelimeleri 42 karakter / 4,5 saniye sınırıyla
  satırlara birleştirir; cümle sonu ve 700 ms'den uzun boşluk yeni satır açar.
- Klip başlangıcı ve kırpma (`trimStart`) satır zamanlarına eklenir.
- **Zorlamalı hizalama (kullanıcı metnini sese hizalama) yoktur.** Model
  transkripti üretir; kullanıcı metni ile sesi eşleştiren ayrı bir hizalayıcı
  1.1.0 kapsamındadır. Bu yüzden arayüz “metni yapıştır, hizala” vaadi vermez.

## 3. Altyazı

- SRT ve WebVTT içe/dışa aktarılır; ayrıştırma ve yazma tek kaynaktadır
  (`studio/src/lib/subtitles.ts`).
- Boş dosya, zaman kodsuz blok, geçersiz zaman kodu, ters aralık ve 5.000 satır
  sınırı ayrı Türkçe hatalarla bildirilir; hata satır numarası taşır.
- Gidiş-dönüş kayıpsızdır: yaz → oku aynı metni ve milisaniyeyi verir
  (`docs/kanit/B09/subtitle-roundtrip.json`).
- WebVTT yazımında `&`, `<`, `>` kaçışlanır; okurken geri çözülür.
- Altyazı yalnızca gerçek transkript veya içe aktarılan zaman kodlu dosyadan
  gelir; zaman kodu olmayan metin altyazı gibi sunulmaz.

## 4. Seslendirme (TTS)

Desteklenen motorlar ve diller `TTS_ENGINE_LABELS` / `TTS_ENGINES` içinde
tanımlıdır. Motor hazır değilse arayüz nedeni yazar ve yazı/görsel düzenleme
çalışmaya devam eder. TTS modelleri isteğe bağlı indirilir; kurulum paketine
gömülmez.

## 5. Sınırlar ve sonraki sürüm

| Konu | 1.0.0 durumu | 1.1.0 |
| --- | --- | --- |
| Arayüz çevirisi | yok, Türkçe sabit | i18n katmanı |
| Transkript dili seçimi | sabit `tr` | açılır liste |
| Zorlamalı hizalama | yok | metin-ses hizalayıcı |
| Model duman testi | 5 modelin hepsi gerçek sesle doğrulandı (`tools/whisper-matrix.mjs`) | Türkçe fixture ile WER |
| Uzun ses | 50 klip / çağrı | toplu kuyruk |
