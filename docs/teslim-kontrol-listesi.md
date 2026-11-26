# Teslim kontrol listesi

Dışa aktarılan her video için bu listeyi uygula. Amaç, "render tamamlandı"
demekle yetinmemek; dosyanın gerçekten açıldığını, sesin hizada olduğunu ve
metinlerin taşmadığını doğrulamaktır.

## 1. Render öncesi

- [ ] Proje kaydedildi; `studio-projects/` altındaki güncel spec kullanılıyor.
- [ ] Tüm görsel ve ses yolları `public/` altında ve `staticFile()` ile erişilir.
- [ ] Eksik medya yok; sahne rayında kırık görsel uyarısı yok.
- [ ] Sahne videoları `public/` altında; sesleri kapalı ve döngüde oynuyor.
- [ ] Seslendirme süreleri sahne süreleriyle uyumlu; taşan veya boşta kalan
      ses yok.
- [ ] Geçiş türü ve `transitionFrames` değeri bilinçli seçildi.
- [ ] Çıktı çözünürlüğü ve fps hedef platforma uygun
      (1920×1080 / 1080×1920 / 1080×1080; 24 / 30 / 60).
- [ ] Kalite preset'i amaca uygun: `draft` deneme, `balanced` teslim,
      `high` son çıktı.
- [ ] Çıktı dosya adı anlamlı ve tarih/sürüm içeriyor.

## 2. Görsel kontrol

Render sonrası MP4'ü oynatıcıda aç ve en az şu noktalara bak:

- [ ] İlk kare: başlık görünür, siyah/boş kare yok.
- [ ] Orta kare: en yoğun sahne okunaklı, metin taşmıyor.
- [ ] Son kare: kapanış düzgün, ani kesme yok.
- [ ] Her sahne geçişinde kararma/perde/kayma tamamlanıyor; yarım kalan
      animasyon yok.
- [ ] Uzun Türkçe başlıklar tek satıra sıkışmıyor, alt satıra taşmıyor.
- [ ] Güvenli alan: yazı ve logo kenarlara ve platform bindirmelerine
      girmiyor.
- [ ] Görsellerin en-boy oranı korunmuş; yüz veya arayüz düğmesi kırpılmamış.
- [ ] Koyu/açık zeminlerde kontrast yeterli; vurgu rengi okunuyor.
- [ ] Sahne kartlarındaki küçük resimler (varsa) doğru sahneyi gösteriyor.
- [ ] Video arka planlı sahnelerde metin okunuyor; video döngüde, kare
      titremesi veya siyah kare yok.

## 3. Ses kontrol

- [ ] Ses kanalı var; video sessiz değil.
- [ ] Konuşma anlaşılır; müzik ve efektler konuşmayı bastırmıyor.
- [ ] Seslendirme ile altyazı/başlık zamanlaması hizalı.
- [ ] Sahne geçişlerinde ani ses sıçraması veya tıklama yok.
- [ ] Render panelinde "Ses normalize ediliyor" aşaması tamamlandı veya
      "atlandı" mesajı bilinçli kabul edildi.
- [ ] Dışa aktarılan dosya **-16 LUFS** civarında ve true peak **-1.5 dBTP**
      altında (ffmpeg `loudnorm` ölçümü).
- [ ] Ses ve video süresi eşit; sonda ses erken kesilmiyor.
- [ ] Stereo/mono uyumluluğu kontrol edildi (tek kanaldan dinleme).

Ölçüm komutu (ffmpeg PATH'teyse):

```bash
ffmpeg -i out/video.mp4 -map 0:a:0 \
  -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json -f null -
```

## 4. Teknik kontrol

- [ ] `durationInFrames == saniye × fps` ve MP4 süresi bununla uyumlu.
- [ ] Çözünürlük ve fps, proje ayarlarıyla aynı.
- [ ] Codec: h264 + AAC; dosya yaygın oynatıcılarda açılıyor.
- [ ] Dosya boyutu beklenen aralıkta; `draft` çıktısı teslim sanılmıyor.
- [ ] `out/` içinde yarım kalmış `.tmp` veya `.bak` dosyası yok.
- [ ] Render logunda çözülmemiş hata veya uyarı yok.

## 5. Altyazı (varsa)

- [ ] Zaman kodları gerçek transkriptten geliyor; tahmin edilmedi.
- [ ] Satırlar okunabilir uzunlukta; ekranda kalma süresi yeterli.
- [ ] Altyazı güvenli alan içinde; yüz ve düğmeleri örtmüyor.
- [ ] Noktalama ve Türkçe karakterler doğru.
- [ ] Altyazı ile seslendirme birebir aynı metni veriyor.

## 6. Teslim

- [ ] `CREDITS.md` güncel: yeni müzik, efekt, görsel, emoji veya font
      eklendiyse kaynak ve lisans satırı var.
- [ ] Kullanılan medyanın ticari kullanım izni doğrulandı.
- [ ] Kapak görseli gerekiyorsa Render panelindeki "Kapak karesi" ile PNG
      alındı; dosya `out/` altında ve doğru kareyi gösteriyor.
- [ ] Proje yedeği alındı (dışa aktarma veya `studio-projects/` kopyası).
- [ ] Çıktı dosyası doğru klasöre taşındı; geçici denemeler silindi.
- [ ] Son bir kez baştan sona oynatıldı; ses ve görüntü birlikte kontrol
      edildi.

## 7. Doğrulama komutları

```bash
npm run verify
npm run app:web:build
```

Render hattını değiştirdiysen ayrıca:

```bash
# Sesli ve sessiz dosyada normalizasyon davranışını doğrula
node tools/render-spec.mjs <spec.json> out/test.mp4 StudioFilm draft

# Tek kare kapak PNG'si
node tools/render-still.mjs <spec.json> out/kapak.png 24 StudioFilm
```

- Sesli çıktıda logda `Ses normalize edildi: ... → -16 LUFS` görünmeli.
- Sessiz çıktıda `Ses normalizasyonu atlandı: ses kanalı bulunamadı.` görünmeli
  ve render yine başarılı olmalı.
- Efektli sahnede logda tarayıcı WebGL hatası olmamalı; `gl: "angle"` otomatik
  verilir.
