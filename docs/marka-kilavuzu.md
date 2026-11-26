# Kadraj — marka ve görsel kimlik kılavuzu

Sürüm 1.0.0 · 14 Aralık 2026

Bu kılavuz Kadraj'ın uygulama arayüzü, tanıtım sitesi, mağaza görselleri ve
tanıtım malzemelerinde aynı sesi ve görünümü korumasını sağlar. Renk, tipografi
ve hareket kararlarının tek kaynağı `studio/src/theme/01-tokens.css` ve
`site/styles.css` içindeki `:root` bloğudur.

## 1. Marka özü

**Tek cümle:** Metni yaz, gerisini Kadraj yerel olarak üretsin — dosyaların
bilgisayarından çıkmaz.

- **Ad:** Kadraj. Büyük harfle yalnızca logotype ve teknik etiketlerde yazılır
  (`KADRAJ`); cümle içinde “Kadraj” biçimi korunur.
- **Kategori:** yerel video atölyesi.
- **Kişilik:** sakin, zanaatkâr, gece stüdyosu; gürültülü vaatler değil,
  görünür iş ve net sınırlar.
- **Kimin için:** küçük stüdyolar, gizliliğe duyarlı ekipler ve Türkçe içerik
  üreticileri.
- **Ses tonu:** kısa, düz Türkçe; kullanıcıya ne olacağını söyler. Pazarlama
  sıfatları yerine eylem ve sonuç kullanılır. Hata metinleri suçlayıcı değil,
  sonraki adımı gösterir.

| Yap | Yapma |
| --- | --- |
| “Render başladı; çıktı `out/` klasörüne yazılacak.” | “Süper hızlı render motoru!” |
| “Node.js bulunamadı; render çalışmaz.” | “Bir şeyler ters gitti.” |
| “Seslendirme kapalı; yazı ve görsel düzenleme çalışır.” | “Üzgünüz, bir hata oluştu.” |

## 2. Logo ve işaret

| Öğe | Dosya | Kullanım |
| --- | --- | --- |
| Kaynak işaret | `src-tauri/icons/kadraj-source.svg` | Uygulama ikonu ve türev görsellerin tek kaynağı |
| Windows ikonu | `src-tauri/icons/icon.ico` | Masaüstü kısayolu, görev çubuğu, kurulum |
| Uygulama ikonu | `src-tauri/icons/icon.png` | Tauri paketi ve mağaza görselleri |
| Site ikonu | `site/favicon.svg` | Tarayıcı sekmesi |
| Paylaşım görseli | `site/og.jpg` | Bağlantı önizlemeleri |

**İşaretin yapısı — “kesme” K'si**

İşaret iki parçadan oluşur ve K harfi bu iki parçanın birleşiminde okunur:

| Parça | Renk | Anlam |
| --- | --- | --- |
| Dikey film şeridi | `--text` (`#f5f0e4`) | Ham görüntü; çift sıra perforasyon |
| Amber kesim kolu | `--accent` (`#f4a63f`) | Montajda kesim; şeride 45° oturan iki kol |

- Izgara 1024×1024, tuval köşe yarıçapı 224 (≈ %22), işaret tuvalin %88'ine
  oturur; her kenarda en az %12 güvenli alan kalır.
- Şerit 140 genişliğinde, 680 yüksekliğinde; perforasyon 28'lik kareler hâlinde
  çift sıradır. Kesim kolu 144 kalınlığında, `butt` uçlu ve `miter` birleşimlidir:
  K'nın kolları sivri biter, yuvarlatılmaz.
- İki parça arasında boşluk yoktur; kesim kolu şeridin sağ kenarına değer.
- 24 px altında perforasyon kaybolur, silüet (şerit + kollar) kalır; bu yüzden
  işaret küçük boyutta da okunur. 16 px'te en ince çizgi 2 px'in altına inmez.
- İkon renkleri doğrudan tokenlardan gelir (`--bg`, `--text`, `--accent`);
  ikon dosyasında başka renk kullanılmaz.

**Kilitler**

- Uygulama başlığında işaret + `KADRAJ` sözcük markası + “yerel video atölyesi”
  alt başlığı birlikte kullanılır (`Home.tsx` → `.brand`). Başlıktaki işaret
  `BrandMark` bileşenidir; çizimi `theme/02-home.css` içindeki `.brand-mark*`
  kuralları yapar (dikey krem şerit + iki amber kol, 28 px ve 26 px “small”).
  Satır içi SVG değildir, ayrı bir çizim değildir; tuval zemini (`--bg`),
  köşe yarıçapı (%22) ve tüm oranlar ikonla aynıdır. Küçük boyutta perforasyon
  çizilmez, yalnızca silüet kalır.
- İşaretin çevresinde en az bir harf yüksekliği boşluk bırakılır; işaret
  döndürülmez, esnetilmez, gölge veya gradyanla değiştirilmez.
- Koyu zemin (`--bg`) üzerinde kullanılır. Açık zemin zorunluysa işaret
  `--accent-ink` ile tek renge indirgenir.
- 24 px altında yalnızca işaret kullanılır; sözcük markası okunmaz.
- Site favicon'u (`site/favicon.svg`) kaynak işaretin birebir kopyasıdır;
  ayrı bir çizim veya ölçek kopyası tutulmaz (`check:site` ikisinin aynı
  olduğunu doğrular). Site başlık ve alt bilgi işareti de `site/styles.css`
  içindeki `.brand-mark*` kurallarıyla aynı geometriyi çizer; sitede düz “K”
  harfi kullanılmaz.

**Yeniden üretim**

```bash
npx tauri icon src-tauri/icons/kadraj-source.svg
```

Komut tüm platform ikonlarını kaynaktan üretir. Üretimden sonra
`src-tauri/icons/android/values/ic_launcher_background.xml` yeniden `#FFFFFF`
yazılır; elle `#07080B` yapılmalıdır, aksi hâlde Android'de yuvarlak maskenin
köşelerinde beyaz zemin görünür. `site/favicon.svg` aynı kaynağın kopyası
olarak kalmalıdır (`src-tauri/icons/kadraj-source.svg` değişince kopyala).

## 3. Renk

Ana palet koyu gece masasıdır: sıcak mürekkep metin, tek tungsten amber vurgu ve
durum için ölçülü yeşil / kırmızı. Vurgu rengi ekranın %10'undan fazlasını
kaplamaz.

### Çekirdek tokenlar

| Rol | Token | Değer | Kullanım |
| --- | --- | --- | --- |
| Zemin | `--bg` | `#07080b` | Uygulama ve site zemini |
| Derin zemin | `--bg-deep` | `#040508` | Kod, alıntı, çukur yüzeyler |
| Yüzey | `--surface` | `#0c0e13` | Paneller |
| Yüzey 2 | `--surface-2` | `#11141a` | Yükseltilmiş satırlar |
| Yüzey 3 | `--surface-3` | `#171b23` | Seçili / vurgulu paneller |
| Ana metin | `--text` | `#f5f0e4` | Başlık ve gövde |
| İkincil metin | `--text-2` | `#bcc1cb` | Açıklamalar |
| Üçüncül metin | `--text-3` | `#a6adb9` | Etiket ve ipuçları |
| Vurgu | `--accent` | `#f4a63f` | Birincil eylem, odak, aktif durum |
| Açık vurgu | `--accent-strong` | `#ffcb7f` | Vurgu üzerindeki metin |
| Vurgu mürekkebi | `--accent-ink` | `#1a1206` | Amber zemin üzerindeki metin |
| Başarı | `--green` | `#86d99a` | Hazır / tamam durumu |
| Uyarı | `--warning-text` | `#f5c978` | Onarılabilir uyarı metni |
| Tehlike | `--danger` | `#f2745f` | Engel, silme, hata |
| Çizgi | `--line` | `rgba(240, 234, 222, 0.072)` | Ayırıcılar |
| Güçlü çizgi | `--line-strong` | `rgba(240, 234, 222, 0.135)` | Panel kenarı |

### Yüzey ve durum tonları

- Sahne zeminleri: `--home-bg-1…3`, `--stage-bg-1…9`, `--panel-raised`,
  `--panel-edge`.
- Metin tonları: `--text-warm`, `--text-bright`, `--text-deep`.
- Hata tonları: `--danger-ink`, `--danger-text-1…5`.
- Vurgu geçişleri: `--accent-text`, `--accent-grad-1…5`.
- Yardımcılar: `--cyan`, `--violet`, `--pink`, `--deep-blue`.

**Kurallar**

- Tema katmanlarında (`02-home` … `07-modals-motion`) katı renk literali
  yazılamaz; yalnızca `var(--token)` kullanılır. Yarı saydam `rgba()` değerleri
  gölge, ışıma ve cam efektlerinde serbesttir.
- Metin kontrastı WCAG 2.2 AA: normal metin ≥ 4.5:1, büyük metin ≥ 3:1.
  `--text-3` ve `--text-4` koyu yüzeylerde bu eşiği geçecek şekilde seçilmiştir;
  opaklıkla metin soluklaştırılmaz.
- Site ile uygulama arasındaki marka çapaları (`bg`, `ink/text`, `accent`,
  `ok/green`, `ease`, `ease-out`) birebir aynıdır. Site CSS'indeki ürün maketi
  renkleri bu çapaların dışında yerel illüstrasyon değerleridir.

## 4. Tipografi

| Rol | Token | Yazı tipi | Kullanım |
| --- | --- | --- | --- |
| Arayüz | `--font-ui` | Inter | Menü, form, gövde |
| Başlık | `--font-display` | Bricolage Grotesque | Ekran başlıkları, kart adları |
| Editoryal | `--font-serif` | Newsreader | Alıntı, vurgulu anlatım |
| Teknik | `--font-mono` | IBM Plex Mono | Etiket, süre, kod, kimlik |

- Fontlar `assets/fonts/` ve `site/fonts/` altından yerel olarak yüklenir;
  çalışma anında ağ isteği yapılmaz. Lisanslar `OFL-1.1`'dir (`CREDITS.md`).
- Başlıklarda `letter-spacing` daraltılır (`-0.02em` – `-0.04em`), gövdede
  genişletilmez. Teknik etiketler 9–11 px, büyük harf ve `0.08–0.14em` aralıkla
  yazılır.
- Tema katmanlarında `font-family` yalnızca `var(--font-*)` ile atanır.
- Sayısal veriler (süre, kare, boyut, sürüm) mono yazı tipiyle hizalanır.

## 5. İkonografi

- Uygulama ikonları **lucide-react**'ten gelir; hat kalınlığı varsayılan 1.8–2,
  boyut 13–20 px. Aynı ekranda aynı eylem aynı ikonla gösterilir.
- İkon tek başınaysa erişilebilir ad (`aria-label` veya `title`) zorunludur;
  dekoratifse `aria-hidden="true"` verilir.
- Satır içi SVG yalnızca iki yerde kabul edilir:
  - `Timeline.tsx` içindeki dalga formu (`aria-hidden="true"`, veri görselleştirmesi),
  - `preview.ts` içindeki geliştirme yer tutucusu.
- Tanıtım sitesi React kullanmadığı için kendi inline SVG'lerini taşır; bunlar
  16 px ızgarada, `currentColor` ile ve dekoratifse `aria-hidden="true"` olarak
  yazılır. Emoji ikon olarak kullanılmaz.

## 6. Hareket

Hareketin tek amacı nedensellik ve yön göstermektir; süs değildir.

| Öğe | Kural |
| --- | --- |
| Süre | Geri bildirim 120–180 ms, panel/giriş 180–320 ms. Tema katmanlarında geçiş ve sonlu animasyon 120–320 ms aralığındadır. |
| Yumuşatma | `--ease-out` giriş, `--ease` durum değişimi, `--ease-in-out` vurgulu geçiş. Ham `ease-in` yasaktır. |
| Özellik | Yalnızca `transform` ve `opacity`. `width`, `height`, `top`, `left` animasyona sokulmaz; ilerleme çubuğu gibi işlevsel genişlikler istisnadır. |
| Kademeli giriş | 30–80 ms arayla; `animation-fill-mode: backwards`. |
| Yasaklar | `transition: all`, `scale(0)`, sonsuz dekoratif döngüler. Spinner ve ilerleme göstergesi işlevsel döngüdür. |
| Azaltılmış hareket | `prefers-reduced-motion: reduce` altında süreler sıfıra iner, bilgi kaybolmaz. |

## 7. Yerleşim ve erişilebilirlik

- Dokunma hedefi masaüstünde en az 24×24 px, dar ekranda 44×44 px.
- Odak halkası görünür kalır (`outline` veya `box-shadow`); `outline: none`
  yalnızca yerine görünür bir halka konduğunda kullanılır.
- Modal ve bildirimler `document.body`'ye portal ile çizilir.
- Tüm kullanıcı metinleri Türkçedir; teknik terimler arayüzde Türkçeleştirilir.
- Renk tek başına anlam taşımaz; durum etiketi veya ikonla birlikte verilir.

## 8. Kapı ve kontrol listesi

Marka kararları `npm run check:brand` ile denetlenir
(`tools/token-audit.mjs` → `docs/kanit/B06/token-audit.json`):

1. Token kaynağı ve zorunlu çekirdek tokenlar.
2. Tema katmanlarında katı renk literali olmaması.
3. Geçiş ve sonlu animasyon süreleri, yasak hareket kalıpları.
4. Azaltılmış hareket blokları.
5. Lucide ikon seti, kullanılmayan ikon ve izinsiz satır içi SVG kontrolü.
6. Marka dosyalarının varlığı ve boş olmaması.
7. Font ailelerinin yalnızca tokenlardan gelmesi.
8. Uygulama–site palet çapalarının eşleşmesi.

Yeni bir renk, süre veya ikon eklerken önce bu kapıyı çalıştır; kapı sıfır bulgu
vermeden değişiklik tamamlanmış sayılmaz.
