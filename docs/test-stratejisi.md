# Kadraj test stratejisi

Sürüm 1.0.0 · Son güncelleme: 15 Aralık 2026

Bu belge hangi davranışın hangi katmanda, hangi araçla ve hangi kapıyla
korunduğunu tanımlar. Yeni test yazarken önce buraya bakılır; burada
listelenmeyen bir katman varsa önce strateji güncellenir.

## 1. İlkeler

1. **Tek komut, tek liste.** `npm test` test dosyalarının tek kaynağıdır
   (`package.json`). Kapsam ölçümü aynı listeyi okur; ikinci bir liste
   tutulmaz (`tools/coverage.mjs` → `testFiles()`).
2. **Test Türkçe adlandırılır.** Test adı, kullanıcıya verilen sözü söyler
   (“disk doluysa render sessizce başarısız sayılmaz”), fonksiyon adını değil.
3. **Hata düzeltmesi test bırakır.** Bir hata için yazılan düzeltme, hatayı
   yeniden üreten bir test içermeden birleşmez.
4. **Ağ ve saat yok.** Testler gerçek internete çıkmaz; HTTP davranışı yerel
   sunucuyla taklit edilir (`tools/whisper-models.test.mjs`). Zamana bağlı
   davranış `Date.now` sahtesiyle değil, fonksiyona verilen değerle sınanır.
5. **Gerçek ikili dosyalar test edilir.** ffmpeg davranışı taklit edilmez;
   `tools/render-audio.test.mjs` gerçek compositor ffmpeg'ini çalıştırır.
   İkili yoksa test atlanmaz, açık hata verir.
6. **Yeşil olmayan kapı yorumla geçilmez.** Eşik düşürmek, test silmek veya
   `--update` ile taban çizgisini geriye çekmek ADR gerektirir.

## 2. Katmanlar

| Katman | Araç | Neyi korur | Kapı |
| --- | --- | --- | --- |
| Birim | `node:test` + `.mts` | Saf mantık: spec normalizasyonu, teslim kontrolü, marka kütüphanesi, altyazı, hata metni, klavye kuralları, kuyruk durumu | `npm test` |
| Araç sözleşmesi | `node:test` + `.mjs` | Denetim betiklerinin kendi kuralları: kapsam ayrıştırma, IPC sözleşmesi, hata dili, marka, model indirme | `npm test` |
| Gerçek medya | `node:test` + ffmpeg | Ses birleştirme, `loudnorm`, sessiz ses reddi, kesik dosya doğrulaması | `npm test` |
| Kapsam | `node --experimental-test-coverage` | Eşikler ve geri düşüş kilidi | `npm run check:coverage` |
| Statik | ESLint + iki `tsc` | Tip hatası, kural ihlali, kullanılmayan kod | `npm run lint` |
| Erişilebilirlik | axe (B/03), elle kontrast | Odak tuzağı, ad, kontrast, klavye | `npm run audit:a11y` |
| Duyarlı düzen | 8 genişlik (B/04) | Taşma, kırpılma, dokunma hedefi | `npm run audit:responsive` |
| Render | `render-matrix` (A/01) | 120/120 kompozisyon × preset karesi; ses ve süre | `npm run render:matrix` |
| Rust | `cargo test` | Dosya yazma, onarım, model doğrulama, komut sözleşmesi | `cargo test` |
| Site | `site-check` | Bağlantı, meta, şablon oynatıcısı | `npm run check:site` |

Katman seçimi maliyete göredir: saf mantık birim testine, gerçek dosya
sistemi/ikili davranışı entegrasyon testine, piksel davranışı render
matrisine gider. Aynı davranışı iki katmanda birebir sınamak yerine her
katman kendi riskini kapatır.

## 3. Kapsam politikası

`tools/coverage-thresholds.json` ölçülen her dosya için satır, dal ve
fonksiyon tabanı tanımlar. `tools/coverage-baseline.json` son kabul edilen
ölçümü tutar.

- **Ölçüm:** `npm run check:coverage`. Raporda olan ama eşiği olmayan dosya
  kapıyı kırar; yeni kod ölçümsüz birleşemez.
- **Eşik:** dosya tabanı. Genel taban 85/75/85 (satır/dal/fonksiyon).
- **Kilit:** önceki kabul edilen ölçüme göre 0,5 puandan fazla düşüş
  reddedilir. Bilinçli düşüş `node tools/coverage.mjs --update` ile kayda
  geçirilir ve commit mesajında gerekçesi yazılır.
- **Kapsam dışı:** `studio/src/components/**`, `studio/src/screens/**` ve
  `src/videos/**` (kompozisyonlar). Bunlar birim kapsamıyla değil, axe,
  duyarlı düzen ve render matrisiyle doğrulanır. Gerekçe: bu dosyalar
  Remotion kare motoruna ve tarayıcı düzenine bağlı; jsdom'da ölçülen kapsam
  güven vermez. (Bkz. §6, açık kalem.)

Kapsam bir hedef değil, kapıdır: yüzdeyi yükseltmek için anlamsız test
yazılmaz; satırı “çalıştırmak” için değersiz iddia eklemek kapsamı artırır,
güveni artırmaz.

## 4. Bir test nasıl yazılır

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { runPreflight } from "./preflight.ts";

test("video dışında başlayan ses hata üretir", () => {
  const issues = runPreflight(spec, { knownAssets: new Set() });
  const outside = issues.find((issue) => issue.code === "clip-outside");
  assert.equal(outside?.severity, "error");
  assert.match(outside.detail, /video \d+ kare/);
});
```

- Dosya adı `<modül>.test.mts` (kaynak `studio/src/lib/` içindeyse) veya
  `<betik>.test.mjs` (`tools/` içindeyse). Test dosyası kaynağın yanında durur.
- Yeni dosya `package.json` → `test` listesine eklenir. Eşiği yoksa
  `check:coverage` kırılır; eşik de aynı commit'te tanımlanır.
- Test, hatanın **kullanıcıya görünen** sonucunu doğrular: dönen kod, hata
  metni, yazılan dosya. İç fonksiyon çağrı sayısı iddia edilmez.

## 5. Sık kullanılan araçlar

| İhtiyaç | Yol |
| --- | --- |
| Tarayıcı deposu taklidi | `studio/src/lib/brand.test.mts` → `withStorage` |
| Proje iskeleti | `createStudioSpec("editorial", "…")` (`src/videos/studio/types.ts`) |
| Yerel HTTP sunucusu | `tools/whisper-models.test.mjs` |
| Gerçek ffmpeg | `tools/render-audio.test.mjs`, `tools/loudness.test.mjs` |
| Kapsam tablosu ayrıştırma | `tools/coverage.test.mjs` |

## 6. Açık kalemler (1.1.0)

Bu sürümde bilinçli olarak kapsam dışı bırakılanlar; 10/10 iddiası bunları
gizlemez:

1. **React bileşen birim testi yok.** `Inspector`, `Editor`, `RenderPanel`
   yalnız tip denetimi, axe ve tarayıcı oturumuyla doğrulanıyor. 1.1.0:
   `@testing-library/react` + jsdom ile odak tuzağı, klavye ve hata
   gösterimi testleri; kapsam eşiği bu dosyalara genişletilir.
2. **Rust kapsamı ölçülmüyor.** `cargo test` var (dosya yazma, onarım, model
   doğrulama), satır kapsamı yok. 1.1.0: `cargo-llvm-cov` + eşik.
3. **Masaüstü uçtan uca testi kısmi.** Kurulum, açılış ve kaldırma Windows
   Sandbox'ta otomatik (`npm run sandbox:test`); render ve NVDA oturumu hâlâ
   elle. 1.1.0: WebDriver.
4. **Kapsam Node 24 ile ölçüldü.** CI Node 22 kullanıyor; iki sürümün
   enstrümantasyon farkı eşiğe yakın dosyalarda sapma yaratabilir. Kapı
   toleransı (0,5 puan) bunu emer; 1.1.0'da matris iki sürümü de koşar.
5. **Görsel regresyon yok.** Render matrisi kare üretir ve doğrular, ancak
   kareleri önceki sürümle piksel karşılaştırması yapmaz.

## 7. İlgili belgeler

- `docs/kanit/C01/coverage.json` — son ölçüm.
- `tools/coverage-thresholds.json` — eşikler.
- `docs/teslim-kontrol-listesi.md` — yayın öncesi elle kontrol.
- `docs/kanit/A01-render-matrisi.md` — render doğrulaması.
