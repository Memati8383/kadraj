# Kadraj — konumlandırma (1.0.0)

## Tek cümlelik değer önerisi

> Metni yaz, gerisini Kadraj yerel olarak üretsin — dosyaların bilgisayarından
> çıkmaz.

Bu cümle uygulama ana ekranında ve tanıtım sitesinde **birebir aynı** yazılır
(`studio/src/screens/Home.tsx`, `site/index.html`).

## Hedef kitle

1. **Küçük ekip / tek kişilik stüdyo**: sosyal medya ve ürün tanıtımı için
   düzenli video üreten, abonelik ve bulut yükü istemeyen kişiler.
2. **Gizliliğe duyarlı ekipler**: müşteri görüntüsü, sesi veya yayınlanmamış
   ürün ekranını üçüncü taraf sunucuya yüklemek istemeyenler.
3. **Türkçe içerik üreticileri**: İngilizce merkezli araçlarda seslendirme ve
   altyazı kalitesi düşen kullanıcılar.

## Neden yerel?

- Medya ve seslendirme cihazdan çıkmaz; gizlilik sözleşmesi gerekmez.
- İnternet kesintisi üretimi durdurmaz.
- Kare-hassas render ve proje dosyası kullanıcının diskinde kalır; araç
  değişse bile proje açılabilir.

## Rakip matrisi

| Ürün | Yerel/çevrimdışı | Türkçe seslendirme + altyazı | Kare-hassas şablon motoru | Abonelik zorunlu |
| --- | --- | --- | --- | --- |
| **Kadraj** | Evet (Tauri + Remotion) | Evet (yerel Whisper + TTS) | Evet (kod tabanlı sahneler) | Hayır |
| Canva | Hayır | Kısmi | Hayır | Evet |
| CapCut | Kısmi (mobil) | Kısmi | Hayır | Kısmi |
| Descript | Hayır | Kısmi | Hayır | Evet |
| Pictory / InVideo | Hayır | Hayır (Türkçe zayıf) | Hayır | Evet |

### Savunulabilir üç fark

1. **Tamamen yerel üretim**: seslendirme, altyazı ve render aynı makinede;
   bulut hesabı yok.
2. **Türkçe odak**: Türkçe metin, yerel Whisper modeli ve Türkçe arayüz aynı
   üründe.
3. **Kare-hassas, kod tabanlı şablonlar**: her sahne Remotion bileşeni; şablon
   üreten ekip aynı motorla render alır (piksel eşleşmesi).

## Söylem sınırları

- "Yapay zekâ her şeyi yapar" demiyoruz; altyazı model çıktısı düzeltme ister.
- Bulut iş birliği, mobil uygulama ve mağaza dağıtımı bu sürümde yok; sitede
  "yakında" etiketi olmadan vaat edilmez.
