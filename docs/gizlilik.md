# Gizlilik ve veri politikası

Sürüm 1.0.0 · Yürürlük: 15 Aralık 2026

Kadraj **yerel-first** bir masaüstü video atölyesidir. Hesap yoktur, bulut
yoktur, telemetri yoktur. Projelerin, medyan ve ürettiğin videolar bu
bilgisayarda kalır. Bu belge hangi verinin nerede tutulduğunu, ne zaman
silindiğini ve ağın ne zaman kullanıldığını yazılı hale getirir; kodla
tutarlılığı `npm run check:privacy` kapısıyla denetlenir.

## 1. Toplama ilkesi

| Veri | Toplanır mı | Nerede |
| --- | --- | --- |
| Proje dosyaları (`*.json`), medya, render çıktısı | Hayır, yalnız senin diskinde | Proje kökü, `public/`, `out/` |
| Kullanım istatistiği, tıklama, oturum süresi | **Yok** | — |
| Hesap, e-posta, kimlik | **Yok** | — |
| Çökme raporu | Otomatik gönderim **yok** | Yerel günlük (aşağıya bak) |
| Tanılama günlüğü | Yalnız yerel, sen istersen dışa aktarılır | `logs/kadraj.jsonl` |
| Model indirme | Yalnız senin başlattığın indirme | `.cache/whisper/` |

Reklam kimliği, parmak izi (fingerprinting), üçüncü taraf betiği, uzak
yazı tipi/CDN yoktur. Arayüz varlıkları paket içindedir.

## 2. Verinin tutulduğu yerler

| Klasör | İçerik | Kim siler |
| --- | --- | --- |
| `projects/` | Proje JSON'ları, altyazılar | Sen (uygulamada **Sil**) |
| `public/` | Projeye aktardığın görsel, video, ses | Sen |
| `out/` | Render çıktısı, küçük resim, kapak karesi | Sen; araçlar geçici dosyaları temizler |
| `logs/` | Yerel tanılama günlüğü (512 KiB × 4) | Sen; döndürme eskiyi düşürür |
| `.cache/whisper/` | İndirdiğin Whisper modelleri | Sen (dosyayı silmek yeterli) |
| `.cache/remotion-bundle/` | Render paket önbelleği | Sen; yeniden üretilir |

Günlük biçimi, maskesi ve döndürmesi `docs/tanilama.md`'de tanımlıdır.
Günlükte ev dizini `~`, e-posta `***@***`, uzun anahtar `<gizli>` olarak
maskelenir.

## 2b. Özel proje medyası

`public/projects/argus`, `public/projects/erlik`, `public/projects/niko` ve
`public/projects/nirengi` klasörleri
istemci/kişisel proje dosyalarıdır. Depoya ve GitHub'a gönderilmez
(`.gitignore`); yalnız geliştiricinin diskinde kalır. Temiz klonda bu
kompozisyonlar render edilemez — bu bilinçli bir sınırdır.

## 3. Saklama süresi (saklama politikası)

- **Otomatik silme yok**: proje ve çıktı, sen silene kadar durur.
- **Günlük**: tek dosya 512 KiB'ı aşınca döndürülür; en fazla 3 yedek
  (`kadraj.1.jsonl`…`kadraj.3.jsonl`) tutulur, daha eskisi düşer.
- **Geçici dosyalar**: render sonunda `*.tmp.mp4`, `*.tmp.wav`, `*.tmp.m4a`,
  `*.bak` temizlenir; başarısız render kalıntısı bir sonraki açılışta süpürülür.
- **Küçük resim önbelleği**: `out/` altında üretilir; kullanılmayanlar
  temizlik aracıyla silinir.

## 4. Verini silmek

1. **Tek proje:** ana ekranda projenin **Sil** düğmesi; proje klasörü ve
   `out/` altındaki çıktıları kaldırılır.
2. **Her şey:** uygulamayı kapat, proje kökünü sil. Kadraj başka bir yere
   kopya bırakmaz.
3. **Günlük:** `logs/` klasörünü sil. Uygulama yeniden oluşturur.
4. **Modeller:** `.cache/whisper/` klasörünü sil; gerekirse yeniden indirilir.
5. **Tanılama dosyası:** “Dosyaya kaydet” ile oluşturduğun JSON'u sildiğinde
   hiçbir kopya kalmaz — sunucuya hiç gitmedi.

## 5. Ağ kullanımı

| İşlem | Konak | Ne zaman | Doğrulama |
| --- | --- | --- | --- |
| Whisper modeli indirme | `huggingface.co` (Hugging Face) | Yalnız **senin** başlattığın indirme | **SHA-256** + boyut; hash tutmazsa dosya atılır |
| Model listesi bilgisi | — | Yerel sabit liste | — |
| Node.js indirme bağlantısı | `nodejs.org` | Düğmeye bastığında **tarayıcıda** açılır | — |
| Güncelleme denetimi | `github.com` | Kullanıcı onayı (altyapı henüz yok) | HTTPS + SHA-256 |
| Render | Ağ yok | — | — |
| npm kurulumu | `registry.npmjs.org` | Yalnız geliştirme/kurulum | Kilit dosyası |

Uygulama çalışırken kendiliğinden dış ağa çıkmaz. `connect-src` CSP'si yalnız
`'self'` ve IPC'ye izin verir (`docs/guvenlik.md`).

Model indirme **isteğe bağlıdır**: model yoksa altyazı üretilmez, uygulamanın
diğer işlevleri çalışır.

## 6. Çökme raporu

Çökme raporu **yalnız yereldir**. Arayüzde bir hata olduğunda hata sınırı
(`ErrorBoundary`) hatayı yakalar ve tarayıcı konsoluna yazar; hiçbir yere
göndermez. Rust tarafındaki hatalar `docs/tanilama.md` biçiminde `logs/`
altına düşer. Destek için günlüğü **sen** dışa aktarıp paylaşmadıkça kimse
görmez.

Ürün kararı (14 Aralık 2026): otomatik çökme gönderimi yok. 1.1.0'da
eklenirse varsayılan **kapalı** ve açık onaylı olacak.

## 7. Üçüncü taraflar ve lisans

- Kadraj kaynak kodu **MIT OR Apache-2.0** ile lisanslıdır (ADR 001).
- Kullanılan açık kaynak bileşenler ve medya atıfları `CREDITS.md`'de;
  REUSE uyumu `npm run check:reuse` ile denetlenir.
- Fontlar paket içindedir (`@fontsource/*`), çalışma anında Google Fonts'a
  istek atılmaz.
- Remotion lisans koşulları `docs/remotion-firsatlari.md` ve `CREDITS.md`'de.

## 8. Çocuklar ve hassas veri

Kadraj video üretim aracıdır; yaş doğrulaması, profilleme veya davranış
analizi yapmaz. Yüklediğin medya senin sorumluluğundadır: üçüncü kişilerin
görüntüsünü/sesini işlerken izin almak sana aittir.

## 9. Değişiklikler ve iletişim

Politika değişirse sürüm numarası ve tarih güncellenir; kod ile çelişki
`check:privacy` kapısını kırar. Sorular için depodaki issue şablonu kullanılır.

## 10. İlgili belgeler

- `docs/tanilama.md` — günlük biçimi, maskeleme, döndürme
- `docs/guvenlik.md` — tehdit modeli, CSP, sır taraması
- `docs/kanit/D02-gizlilik.md` — bu politikanın doğrulama kanıtı
- `CREDITS.md` — üçüncü taraf bileşenler
