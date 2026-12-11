# C/01 — Test stratejisi ve kapsam ölçümü

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

Durum: **10/10.** Strateji yazılı, kapsam ölçülür ve kapıya bağlı.

## Önce

- Testler vardı (18 dosya, 113 test) ama **hiç ölçülmüyordu**: hangi modülün
  ne kadarının sınandığı bilinmiyordu, düşüşü yakalayan bir kapı yoktu.
- Test stratejisi yazılı değildi; “hangi davranış nerede test edilir” sorusu
  yalnız kod okunarak yanıtlanabiliyordu.
- En kritik iki modül yarısı sınanmıyordu: `preflight.ts` (render öncesi
  teslim kapısı) **%46,22** satır, `brand.ts` (medya silme koruması)
  **%44,15** satır.

## Sonra

### Strateji belgesi

`docs/test-stratejisi.md`: 11 katman (birim → araç sözleşmesi → gerçek medya →
kapsam → statik → erişilebilirlik → duyarlı düzen → render → Rust → site),
ilkeler, kapsam politikası, test yazma kuralı, sık kullanılan araçlar ve açık
kalemler.

### Kapsam kapısı

`tools/coverage.mjs` + `tools/coverage-thresholds.json` +
`tools/coverage-baseline.json`, `npm run check:coverage` (ve `verify`
zincirinde):

1. `npm test` listeni `package.json`'dan okur — ikinci liste yok.
2. Node'un yerleşik kapsam ölçümünü çalıştırır (ek bağımlılık yok).
3. **Dosya eşiği:** ölçülen her dosyanın satır/dal/fonksiyon tabanı olmalı;
   raporda olup eşiği olmayan dosya kapıyı kırar.
4. **Eksik ölçüm:** eşiği tanımlı ama ölçülmeyen dosya da kırar (test
   kapsamından sessizce çıkamaz).
5. **Kilit:** önceki taban çizgisine göre 0,5 puandan fazla düşüş reddedilir;
   bilinçli düşüş yalnız `--update` ile kayda geçer.
6. Rapor `docs/kanit/C01/coverage.json` dosyasına yazılır (makine okunur kanıt).

`tools/coverage.test.mjs` (11 test) ayrıştırıcıyı, eşik karşılaştırmasını,
kilit toleransını ve bulgu metinlerini sınar; kapı betiğinin kendisi de
kapsam tablosunda yer alır.

### Kapatılan test boşlukları

| Modül | Önce (satır/dal) | Sonra (satır/dal) | Eklenen |
| --- | --- | --- | --- |
| `studio/src/lib/preflight.ts` | 46,22 / 47,37 | **99,72 / 95,18** | 20 test: sahne yok, kısa sahne, rakam/karşılaştırma biçimi, boş madde, başlıksız sahne, kırpılan geçiş, 4 ses/logo yolu, yol normalizasyonu, taşan/dışarıda klip, üst üste ses, altyazı boş/geçersiz/dışarıda/taşan/çakışan, süre sınırları, 4K, negatif kare, sıralama, sayaç, temiz proje |
| `studio/src/lib/brand.ts` | 44,15 / 60,00 | **96,81 / 84,95** | 14 test: depolama yok/bozuk/dolu, 24 kit sınırı, ekleme/silme, yedek serileştirme, yinelenen kit, 8 bozuk yedek biçimi, 10 geçersiz logo yolu, ters bölü normalizasyonu, yazma hatası |

### Bugünkü ölçüm

```text
Genel: satır %85,52 · dal %77,90 · fonksiyon %86,72 · 17 dosya
Test:  157 test / 19 dosya (önce 113 / 18)
Süre:  ~11 sn
```

En güçlü: `closingPolicy`, `modalBackground`, `shortcuts` (%100 satır).
En zayıf: `tools/coverage.mjs` %61,16 (CLI orkestrasyonu tüm paketi çalıştırır,
test edilmez), `tools/loudness.mjs` %60,68 (ffmpeg hata yolları), `brand.ts`
dışındaki dal açıkları.

> Not: bu satırlar C/01 kapanışındaki ölçümdür. Sonraki kalemler test
> ekledikçe `docs/kanit/C01/coverage.json` güncellenir; güncel değerler oradadır.


## Nasıl doğrulandı

```text
npm run test             157/157 geçti
npm run check:coverage   kapı geçti, rapor yazıldı
npm run verify           kodlama + hata dili + test + kapsam + lint temiz
```

Kapının gerçekten kırıldığı iki kez görüldü: `tools/coverage.mjs` ölçüldüğü
hâlde eşik tablosunda yokken `unmeasured-file` bulgusu üretildi ve çıkış kodu
1 oldu; `--update` bu durumda taban çizgisini yazmayı reddetti. `below-threshold`
ve `regression` kuralları `tools/coverage.test.mjs` içinde kalıcı testtir; her
koşuda gerçek tablo üzerinde de uygulanır.

## Kalan risk ve 10/10 gerekçesi

Kapsam **ölçülüyor ve korunuyor**; ölçümün dışında kalan alanlar bilinçli ve
yazılı:

- **Arayüz bileşenleri** (`studio/src/components`, `studio/src/screens`) birim
  testi kapsamında değil. Gerekçe: Remotion kare motoruna ve gerçek tarayıcı
  düzenine bağlılar; jsdom'da ölçülen kapsam yanıltıcı olur. Bu katman axe
  (B/03), duyarlı düzen (B/04) ve tarayıcı oturumlarıyla doğrulanıyor.
  1.1.0 önerisi: `@testing-library/react` + `jsdom`, odak tuzağı/klavye/hata
  gösterimi testleri.
- **Rust kapsamı** ölçülmüyor; `cargo test` davranışı sınıyor. 1.1.0:
  `cargo-llvm-cov` + eşik.
- **Kapsam Node 24 ile ölçüldü**, CI Node 22 kullanıyor; 0,5 puanlık kilit
  toleransı sürüm farkını emer, 1.1.0'da iki sürümlü matris önerilir.
- **Görsel regresyon yok**: render matrisi kare üretir, önceki sürümle piksel
  karşılaştırması yapmaz.

Bu dört kalem “test yok” değil, “başka katmanda doğrulanıyor” demektir;
hangisinin hangi katmanda olduğu `docs/test-stratejisi.md` §6'da yazılı.
