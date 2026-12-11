# B/09 — Seslendirme ve altyazı kanıtı

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

## Kapsam

Model yöneticisi (sağlama toplamı, devam eden indirme, iptal), model doğrulama ve
kaldırma, SRT/VTT içe-dışa aktarma turu, bozuk altyazı hata taksonomisi ve dil
kapsamı belgesi. Kılavuz: `docs/dil-kapsami.md`.

## Önce

- Model kataloğu üç yerde ayrı yazılıydı: `tools/whisper.mjs` (boyutlar),
  `src-tauri/src/lib.rs` (`WHISPER_MODELS`) ve `Inspector.tsx` (etiketler).
  Boyutlar bayt değil yuvarlanmış MB idi; kod ile etiket uyuşmuyordu.
- İndirme yalnızca dosya boyutuna bakıyordu; bozuk veya değiştirilmiş model
  “kurulu” sayılabiliyordu. SHA-256 doğrulaması yoktu.
- Yarım kalan indirme silinip baştan başlıyordu; iptal düğmesi yoktu.
- Altyazı içe aktarma `parseSrt` / `parseVtt` çağırıyor ve tüm hataları tek
  mesajda topluyordu: “Altyazı dosyası okunamadı.” Hangi satırın bozuk olduğu
  söylenmiyordu.
- SRT/VTT gidiş-dönüşü test edilmiyordu.

## Sonra

### Model kataloğu ve bütünlük

- `tools/whisper-models.mjs` tek kaynak oldu: 5 model, bayt boyutu, SHA-256,
  dil kapsamı, RAM tahmini ve kalite etiketi.
- Hash'ler ggml resmî dağıtımından alındı
  (`huggingface.co/api/models/ggerganov/whisper.cpp/tree/main`, LFS `oid`).
- `node tools/whisper.mjs verify --model tiny` gerçek dosyada çalıştırıldı:

```json
{"ok":true,"size":77691713,
 "expected":"be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21",
 "actual":"be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21"}
```

Tam çıktı: `docs/kanit/B09/model-tiny-verify.json`.

### Devam eden indirme ve iptal

- `downloadSource` `.part` dosyasına yazar; `Range` ile kaldığı yerden sürer.
- Sunucu `Range`'i yok sayarsa dosya baştan yazılır; sessiz birleştirme yok.
- SHA-256 uyuşmazsa `.part` silinir ve model kurulmaz.
- İptal edilirse yarım dosya korunur; sonraki deneme devam eder.
- Masaüstü “İptal” düğmesi `whisper_cancel` → `.cache/whisper/cancel.download`
  işaret dosyasını yazar; indirici 250 ms'de bir bakar.
- Yeni IPC komutları: `whisper_cancel`, `whisper_verify`, `whisper_remove`.
  `check:ipc` 33/33 komut, 0 bulgu.

### Altyazı

- `studio/src/lib/subtitles.ts`: SRT/VTT okuyucu ve yazıcı, tek kaynak.
  `captionTools.captionsToVtt` artık buradan gelir; kopya yok.
- Ayrı hatalar: boş dosya, WEBVTT başlığı yok, zaman kodu okunamadı (satır
  numarasıyla), bitiş başlangıçtan önce, zaman kodsuz metin bloğu, 5.000 satır
  sınırı.
- VTT kısa biçim (`00:01.000 --> 00:02.000`), `NOTE`/`STYLE` blokları, BOM ve
  CRLF desteklenir. `&amp; &lt; &gt;` yazarken kaçışlanır, okurken çözülür.
- `CaptionEditor` zaten başlangıç/bitiş düzenleme, kaydırma, ölçekleme ve
  uyarı listesi veriyordu; bu tur onu bozmadan içe aktarmayı sağlamlaştırdı.

### Gerçek duman testi

`tiny` modeli, Windows SAPI ile üretilen 264 KB İngilizce konuşma üzerinde
çalıştırıldı:

```text
node tools/whisper.mjs transcribe --input whisper-smoke.wav --model tiny --language en
→ 17 kelime token'ı, kelime düzeyinde zaman damgaları
→ groupCaptionTokens: 3 satır
→ SRT/VTT yaz-oku: 3/3 satır birebir aynı
```

- Token çıktısı: `docs/kanit/B09/model-tiny-transcript.json`
- Satırlar + gidiş-dönüş: `docs/kanit/B09/subtitle-roundtrip.json`
- Model çıktısı düzeltilmeden yayına alınmamalıdır; test cümlesinde “Kadraj”
  kelimesi `tiny` modelinde “Cad ritch” olarak çıktı. Bu, `small` varsayılanının
  neden korunduğunu gösteren gerçek bir örnektir.

### Model matrisi (5/5 model gerçek sesle)

Katalogdaki beş modelin hepsi aynı fixture üzerinde indirildi, SHA-256 ile
doğrulandı ve transkript edildi. Betik: `tools/whisper-matrix.mjs`
(`npm run whisper:matrix`), kelime hatası oranı `tools/wer.mjs` içinde.

Fixture: Windows SAPI `Microsoft Zira Desktop` ile üretilmiş **sentetik**
İngilizce konuşma. Kısa olan 5,12 sn (`en-kadraj.wav`), uzun olan 42,17 sn
(`en-kadraj-long.wav`, 100 kelime). Referans metin aynı klasörde `.txt` olarak
durur.

| Model | Kurulum | Transkript (42 sn ses) | Gerçek zaman katsayısı | WER (kısa) | WER (uzun) |
| --- | --- | --- | --- | --- | --- |
| Tiny | 0,22 sn | 2,5 sn | 0,06× | 7,1 % | 1,0 % |
| Base | 0,36 sn | 4,09 sn | 0,10× | 7,1 % | 2,0 % |
| Small | 1,0 sn | 9,91 sn | 0,24× | 7,1 % | 1,0 % |
| Medium | 2,98 sn | 30,4 sn | 0,72× | 7,1 % | 1,0 % |
| Large v3 Turbo | 2,9 sn | 37,16 sn | 0,88× | 7,1 % | 1,0 % |

Ham çıktı: `docs/kanit/B09/model-matrix.json` (kısa) ve
`docs/kanit/B09/model-matrix-long.json` (uzun). Beş modelin de kurulumu
önbellekten geldiği için “kurulum” sütunu indirme süresi değil, kurulum
adımının o koşudaki süresidir; ilk indirmeler base 28 sn, small 88 sn,
medium 297 sn, large-v3-turbo 315 sn sürdü (toplam ~3,9 GB). Uzun matrisi
yeniden üretmek için:

```text
node tools/whisper-matrix.mjs --models tiny,base,small,medium,large-v3-turbo \
  --input docs/kanit/B09/matrix/en-kadraj-long.wav \
  --reference-file docs/kanit/B09/matrix/en-kadraj-long.txt \
  --json docs/kanit/B09/model-matrix-long.json
```

**Bulgular.**

- **Kısa fixture model ayrımı yapmıyor.** Tek cümlede beş modelin de tek hatası
  aynı: “Kadraj” → “Cad ritch/Cadric/Cadridge”. WER beşinde de %7,1 çıktı;
  bu yüzden uzun fixture eklendi.
- **Uzun fixture'da tek ortak hata yine özel ad.** “Kadraj” beş modelde de
  “Cadridge” (tiny: “Cadric”) oldu. Kalan fark: base “trims” kelimesini “trim”
  yazdı (2 hata); diğerleri 1 hata.
- **Yavaşlık doğrusal artıyor.** 42 sn ses için tiny 2,5 sn, turbo 37,2 sn.
  Varsayılan `small` 9,9 sn — bu makinede gerçek zamanın 0,24 katı.
- **Büyük model bu fixture'da daha iyi değil.** Temiz sentetik seste tavan zaten
  %1; medium/turbo farkı yalnızca süre ve RAM maliyeti. Bu, “büyük model her
  zaman daha iyi” iddiasını desteklemez, aksini de kanıtlamaz.

**Sınır.** WER sentetik konuşmada ölçüldü; gerçek mikrofon, aksan, gürültü ve
Türkçe için geçerli değil. Sayılar 0–99 aralığında kelimeye açılarak
karşılaştırılır (`-16` ile “minus sixteen” aynı sayılır), 100 ve üzeri sayılar
ham token olarak karşılaştırılır.

### Çalışma zamanı: whisper.cpp 1.5.5 → 1.7.6

Matris ilk koşuda `large-v3-turbo` modelinde durdu:

```text
{"error":"No transcription was created (process exited with code 3): error: unknown DTW preset 'large.v3.turbo'"}
```

Neden: 1.5.5 ikilisi turbo modelinin 4 katmanlı çözücüsünü ve hizalama
kafalarını bilmiyor (`aheads_masks_init: ... model only has 4 text layers`).
Katalogda duran model çalışmadığı için çalışma zamanı 1.7.6'ya yükseltildi:

- `WHISPER_CPP_VERSION = "1.7.6"`.
- 1.7.4+ ikiliyi `whisper-cli.exe` olarak adlandırıyor ve Windows arşivi
  `Release/` klasörüne açılıyor; paketleyici ise `build/bin/` bekliyor.
  `tools/whisper-runtime.mjs` bu farkı kapatır (`normalizeRuntimeLayout`).
- Eski `main.exe` kurulumu sessizce kullanılmaz: `.kadraj-runtime` dosyasındaki
  sürüm tutmuyorsa çalışma zamanı yeniden indirilir; model dosyaları ayrı
  klasörde olduğu için korunur.
- Bu yol gerçek makinede çalıştırıldı: 1.5.5 kurulumu silindi, 1.7.6 indirildi
  (8,4 sn), `build/bin/whisper-cli.exe` yerleşti, beş model de transkript etti.

Test: `tools/whisper-runtime.test.mjs` 8 test (sürüm ayrıştırma, 1.7.4 sınırı,
`Release/` taşıma, işaret okuma/yazma), `tools/wer.test.mjs` 12 test.

### Hata taksonomisi (gerçek çıktı)

```json
{"error":"small modeli kurulu değil."}
{"error":"Geçersiz dil kodu. Örnek: tr, en, de."}
```

Dosyalar: `docs/kanit/B09/error-model-missing.json`,
`docs/kanit/B09/error-language.json`. Her ikisi de çıkış kodu 1 ile döndü.

## Testler

```text
node --test tools/whisper-models.test.mjs     6/6
  tam indirme + SHA-256
  kesilen indirme Range ile devam
  Range yok sayılırsa baştan yazma
  özet uyuşmazlığında kurmama
  iptalde .part koruma
  verifyFile boyut/özet ayrımı
node --test studio/src/lib/subtitles.test.mts 10/10
npm run test                                  93/93
cargo test                                    25/25
npm run check:ipc                             33/33
```

## Artefaktlar

- `tools/whisper-models.mjs` — katalog, doğrulama, devam eden indirme.
- `tools/whisper-models.test.mjs` — 6 indirme/bütünlük testi.
- `tools/whisper.mjs` — `verify`, `remove`, `--cancel-file`, çalışma zamanı kurulumu.
- `tools/whisper-runtime.mjs` + `.test.mjs` — whisper.cpp 1.7.6 sürüm/yerleşim
  düzeltmesi ve 8 testi.
- `tools/whisper-matrix.mjs` — 5 modeli aynı fixture üzerinde koşturan matris.
- `tools/wer.mjs` + `.test.mjs` — WER hesabı, sayı normalizasyonu, 12 test.
- `tools/b09-capture.mjs` — doğrulama/duman/hata kanıtlarını UTF-8 üretir.
- `tools/b09-caption-roundtrip.mjs` — satır birleştirme + SRT/VTT turu.
- `studio/src/lib/subtitles.ts` + `.test.mts` — okuyucu/yazıcı ve 10 test.
- `studio/src/lib/captionTools.ts` — VTT yazımı tek kaynağa bağlandı.
- `studio/src/components/Inspector.tsx` — iptal, doğrula, kaldır düğmeleri;
  satır numaralı hata mesajı.
- `src-tauri/src/lib.rs` — 3 yeni komut + 1 test.
- `docs/dil-kapsami.md` — model, dil ve sınır tablosu.
- `docs/kanit/B09/*.json` — doğrulama, transkript, hata ve gidiş-dönüş.
- `docs/kanit/B09/model-matrix*.json` — 5 modelli WER/süre matrisi.
- `docs/kanit/B09/matrix/*.wav` — sentetik İngilizce fixture'lar ve `.txt`
  referansları; üretim betiği `make-fixture.ps1`.

## Kalan risk ve 10/10 açığı

- **Türkçe transkript kalitesi ölçülmedi.** Fixture'lar yalnızca İngilizce
  (makinede kurulu tek SAPI sesi `Microsoft Zira Desktop`); gerçek Türkçe ses ve
  referans transkript olmadığı için Türkçe WER hesaplanamadı. `small` varsayılanı
  korunuyor. Model matrisinin tamamı İngilizce fixture üzerindedir; Türkçe için
  “ölçüldü” denmez.
- **Zorlamalı hizalama yok.** Model kelime zamanı veriyor; kullanıcı metnini
  sese hizalayan ayrı bileşen yok. Arayüz bunu vaat etmiyor.
- **TTS dil kapsamı matrisi yok.** Motor hazırlık durumu sağlık kontrolünde
  görünüyor; her motorun her dilde ses ürettiği otomatik doğrulanmıyor.
