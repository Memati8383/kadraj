# B/04 — Mobil uyum kanıtı

## Ne ölçüldü

`tools/responsive-audit.mjs` gerçek Chrome'u CDP ile başsız çalıştırır; sekiz
görünüm genişliğinde:

- belge yatay kaydırması (`scrollWidth > clientWidth`),
- kırpılmayan taşan öğeler (dekoratif, `overflow:hidden` içindeki halkalar
  sayılmaz),
- dokunma hedefi: dar görünümde (< 768 px) 44 px, geniş görünümde WCAG 2.5.8
  asgarisi 24 px.

Ekran görüntüleri `docs/kanit/B04/` altında; ölçüm verisi
`docs/kanit/B04/responsive.json`.

```text
node tools/responsive-audit.mjs --all
```

## Sonuç (1.0.0, bu makine)

| Genişlik | Site taşma | Site küçük hedef | Studio taşma | Studio küçük hedef |
| --- | --- | --- | --- | --- |
| 320 px | 0 | 0 | 0 | 0 |
| 360 px | 0 | 0 | 0 | 0 |
| 390 px | 0 | 0 | 0 | 0 |
| 414 px | 0 | 0 | 0 | 0 |
| 768 px | 0 | 0 | 0 | 0 |
| 1024 px | 0 | 0 | 0 | 0 |
| 1280 px | 0 | 0 | 0 | 0 |
| 1440 px | 0 | 0 | 0 | 0 |

16 ekran görüntüsü (8 genişlik × site + studio) ve JSON raporu depoda.

## Düzeltmeler

- Site ana menüsü, alt menü bağlantıları ve düğmeler dar görünümde
  `min-height/min-width: 44px`; `SSS` gibi kısa etiketler de 44×44 hedefe çıktı.
- Stüdyo ana ekranında `İçe aktar`, `Temizlik`, görünüm seçicileri, filtre
  çipleri, örnek proje bağlantısı ve proje araçları 720 px altında 44 px;
  geniş görünümde select ve ikon düğmeleri en az 32×32.
- Şablon oynatıcısı metinleri `npm run check:site` ile denetleniyor: panel
  "tarayıcıda oynar / masaüstü uygulamasında düzenlenir" diyor, indirilebilir
  paket iddiası yok.
- Site JSON-LD `softwareVersion` 1.0.0'a çekildi; `check:site` sürümü
  `package.json`, `tauri.conf.json` ve `Cargo.toml` ile karşılaştırıyor.

## 10/10 tanımına göre durum

Tanım: 8 görünüm genişliğinde yatay kaydırma yok, taşan öğe yok, hedef
boyutları uygun; her genişlik için ekran görüntüsü + ölçüm tablosu.

- Sekiz genişlikte de yatay kaydırma ve kırpılmayan taşma **sıfır**.
- Dokunma hedefleri dar görünümde 44 px, geniş görünümde en az 24 px.
- Kanıt: 16 PNG + `responsive.json` + bu tablo.

## Kalan risk

- Ölçüm gerçek Windows masaüstü kabuğunda değil, Chrome'da `?preview=1`
  önizlemesinde yapıldı; Tauri webview (WebView2) ile piksel farkı olabilir.
  WebView2 aynı Chromium motorunu kullandığı için risk düşük.
- 44 px kuralı yalnızca dar görünümde uygulanıyor; 768–1440 px arası masaüstü
  düzeninde fare hedefi 24 px asgarisine göre ölçülüyor.
