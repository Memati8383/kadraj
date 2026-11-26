# Hazır hikâye şablonları

Kadraj'da proje oluştururken iki ayrı seçim vardır:

| Katman | Ne belirler | Yer |
| --- | --- | --- |
| **Hikâye** | Sahne dizisi, metin iskeleti, süre, format, geçiş | `src/videos/studio/stories.ts` |
| **Görünüm** | Renk, zemin, yazı tipi | `TEMPLATE_PRESETS` (`src/videos/studio/types.ts`) |

Ana ekranda **Yeni proje** panelinden ad ve görünüm seçilir; şablon
duvarındaki karta tıklanınca proje oluşturulur. Görünüm editördeki
**Görünüm** bölümünden sonradan değiştirilebilir. Hikâye yalnızca proje
oluştururken uygulanır; mevcut bir projenin sahnelerini ezmez.

## Yerleşik hikâyeler

| Kimlik | Etiket | Format | Süre | Sahne dizisi | Geçiş |
| --- | --- | --- | --- | --- | --- |
| `product` | Ürün tanıtımı | 1920×1080 · 30 fps | 30 sn | Açılış → Özellik → İstatistik → Kapanış | Kararma · 12 kare |
| `social` | Dikey sosyal video | 1080×1920 · 30 fps | 15 sn | Açılış → Numaralı liste → Kapanış | Kaydırma · 8 kare |
| `howto` | Eğitim · 3 adım | 1920×1080 · 30 fps | 40 sn | Açılış → Numaralı liste → Bölünmüş → Kapanış | Kararma · 12 kare |
| `event` | Etkinlik duyurusu | 1920×1080 · 30 fps | 20 sn | Açılış → Özellik → İstatistik → Kapanış | Saat perdesi · 10 kare |
| `testimonial` | Müşteri yorumu | 1920×1080 · 30 fps | 30 sn | Açılış → Bölünmüş → İstatistik → Alıntı → Kapanış | Çözülme · 14 kare |
| `campaign` | Kampanya · indirim | 1080×1080 · 30 fps | 19 sn | Açılış → İstatistik → Numaralı liste → Kapanış | İtişli kesme · 8 kare |
| `company` | Şirket özeti | 1920×1080 · 30 fps | 40 sn | Açılış → İstatistik → Karşılaştırma → Özellik → Kapanış | Kararma · 12 kare |

Süreler, `studioDuration()` ile aynı kurala göre hesaplanır:
`toplam sahne karesi − geçiş süresi × (sahne sayısı − 1)`.
`social` şablonunda hareket bulanıklığı ve `seninmarkan.com` marka satırı açıktır.

## İlkeler

- **Medya gömülmez.** Şablonlar yalnızca kurgu, metin ve süre taşır; görsel,
  müzik ve seslendirme kullanıcı tarafından eklenir. Böylece lisans riski ve
  şişen proje dosyaları oluşmaz.
- **Altyazı transkriptten gelir.** `social` şablonu altyazı katmanını açmaz ve
  örnek altyazı içermez; kullanıcı kendi SRT/VTT dosyasını içe aktarır.
- **Dikey kontrolü.** 9:16 şablonu değiştirildiğinde `render_still` ile en az
  bir giriş ve bir liste karesi kontrol edilmelidir.
- **Görünüm bağımsızdır.** Aynı hikâye üç görünümle de çalışır; şablon içindeki
  `template` alanı yalnızca önerilen varsayılandır.

## Yeni hikâye ekleme

1. `src/videos/studio/stories.ts` içinde `StoryPresetId` birleşimine yeni kimliği
   ekle.
2. `STORY_PRESETS` kaydına etiket, açıklama, format, geçiş ve sahne planını yaz.
3. Kimliği `STORY_ORDER` dizisine ekle; ana ekran kartı otomatik oluşur.
4. `storyDurationSeconds()` çıktısının kartta görünen süreyle uyuştuğunu kontrol et.
5. En az bir temsilî kareyi `render_still` ile üret:

```bash
node tools/render-still.mjs .tmp/story-<id>.json .tmp/story-<id>.png 30
```

## Kapsam dışı (sonraki faz)

- Kullanıcının mevcut projesini **"Şablon olarak kaydet"** ile kendi
  kütüphanesine eklemesi.
- Editörde sahne dizisini onaylı bir işlemle şablonla değiştirme.
