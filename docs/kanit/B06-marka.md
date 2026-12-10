# B/06 — Marka ve görsel kimlik kanıtı

Tarih: 14 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

## Kapsam

Uygulama ile tanıtım sitesinin aynı marka paletini, tipografiyi, ikon dilini ve
hareket kurallarını kullanması; bu kuralların tekrar üretilebilir bir kapıyla
denetlenmesi. Kılavuz: `docs/marka-kilavuzu.md`.

## Önce

- Marka rehberi yoktu; renk ve hareket kararları yedi tema katmanına ve
  `styles.css` / `site/styles.css` içine dağılmıştı.
- Tema katmanlarında (token dosyası hariç) **46 katı renk kullanımı, 36 benzersiz
  değer** vardı. Depo genelinde yarı saydam gölge ve ışıma değerleri dahil 333
  benzersiz renk literali izleniyordu.
- Üç renk zaten token olarak tanımlı olduğu hâlde ham değerle tekrarlanıyordu
  (`--accent`, `--surface-3`, `--accent-ink`).
- Geçiş süreleri arasında 90 ms, 420 ms, 500 ms ve 620 ms değerleri vardı;
  marka hareket aralığı yazılı değildi.
- Uygulama ikonlarının tamamının lucide-react'ten geldiği ve satır içi SVG
  kullanımının sınırlı olduğu otomatik doğrulanmıyordu.
- Uygulama ve site paletinin aynı çapa renklerini kullandığı denetlenmiyordu.

## Sonra

### Token kapsamı

- `studio/src/theme/01-tokens.css` içine **33 yeni token** eklendi:
  - yüzey: `--home-bg-1…3`, `--stage-bg-1…9`, `--panel-raised`,
    `--panel-edge`, `--deep-blue`, `--mask-opaque`;
  - metin/durum: `--text-warm`, `--text-bright`, `--text-deep`, `--danger-ink`,
    `--danger-text-1…5`, `--warning-text`, `--green-deep`;
  - vurgu: `--accent-text`, `--accent-grad-1…5`.
- Tema katmanlarındaki 46 katı renk kullanımı bu tokenlara bağlandı; üç eski
  token tekrarı da (`--accent`, `--surface-3`, `--accent-ink`) düzeltildi.
- Toplam token sayısı 84'e çıktı; 19 zorunlu çekirdek token kapıda doğrulanıyor.
- Tema katmanlarında artık **0 katı renk literali** var. Yarı saydam `rgba()`
  değerleri yalnızca gölge, ışıma ve cam efektlerinde serbest bırakıldı; bu
  sınır kılavuzda açıkça yazılı.

### Hareket

- `--dur-4` 420 ms'den 320 ms'ye çekildi.
- Ev sahibi geçişleri 120–320 ms aralığına alındı:
  - `.template-glow` transform 420 → 300 ms,
  - `.poster-photo` transform 620 → 300 ms, filter 420 → 280 ms,
  - `.music-scrub-fill` width 90 → 120 ms,
  - `.asset-tile img` transform 500 → 280 ms.
- Sonlu giriş animasyonları 320 ms ve altına indirildi:
  - `route-in` 420 → 300 ms, `home-rise` 560 → 320 ms,
  - `recent-row` / `quickstart-step` 420/480 → 300 ms,
  - `inspector-section` 340 → 300 ms, `scene-card` 380 → 300 ms.
- Kademeli giriş gecikmeleri 110/90 ms'den 80/65 ms'ye çekildi; 30–80 ms
  aralığı korundu.
- `transition: all`, `scale(0)` ve ham `ease-in` kapıda yasaklandı.
  `prefers-reduced-motion: reduce` dört yüzeyde (iki tema katmanı, eski stil
  dosyası, site) mevcut.

### İkon seti

- 53 benzersiz lucide-react ikonu, 17 TSX dosyasındaki içe aktarımlarıyla
  doğrulandı; kullanılmayan veya lucide-react'te bulunmayan ikon yok.
- Uygulamada tek satır içi SVG `Timeline.tsx` dalga formudur ve
  `aria-hidden="true"` taşır. Başka satır içi SVG veya ikinci ikon kitaplığı
  yok.
- Tanıtım sitesi React kullanmadığı için kendi inline SVG'lerini taşır; bu
  istisna kılavuzda ve kapıda ayrı tutulur.

### Palet çapaları

Uygulama ve site arasında altı marka değeri birebir eşleşir:

| Rol | Uygulama tokenı | Site tokenı | Değer |
| --- | --- | --- | --- |
| Zemin | `--bg` | `--bg` | `#07080b` |
| Metin | `--text` | `--ink` | `#f5f0e4` |
| Vurgu | `--accent` | `--accent` | `#f4a63f` |
| Başarı | `--green` | `--ok` | `#86d99a` |
| Yumuşatma | `--ease` | `--ease` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Giriş | `--ease-out` | `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` |

## Kapı

`tools/token-audit.mjs`, `npm run check:brand` ile çalışır ve raporu
`docs/kanit/B06/token-audit.json` dosyasına yazar.

```text
PASS token-source · 84 token, 19 zorunlu çekirdek token hazır
PASS solid-colors · 6 tema katmanında katı renk literali yok
PASS motion · 192 geçiş 120–320 ms aralığında; yasaklı kalıp yok
PASS reduced-motion · 4 azaltılmış hareket bloğu
PASS icons · 53 benzersiz lucide ikonu, 1 dekoratif satır içi SVG doğrulandı
PASS brand-assets · 5 marka dosyası mevcut ve boş değil
PASS typography · Tema katmanlarında font ailesi yalnızca tokenlardan gelir
PASS palette-anchors · 6 marka çapası uygulama ve site arasında aynı

8/8 kontrol · 0 bulgu
```

Kapı CI'ya eklendi: `.github/workflows/verify.yml` içinde `check:assets`
adımından sonra `npm run check:brand` çalışır. `audit:all` da kapıyı içerir.

## Doğrulama

```text
npm run verify
tests 77 · pass 77 · fail 0
eslint + tsc + studio typecheck temiz

npm run app:web:build
✓ built in 43.45s
```

CSS değişiklikleri yalnızca token bağlama ve süre normalizasyonudur; renk
değerleri birebir korunduğu için kontrast oranları değişmedi. Önceki B/03
taraması 6/6 hedefte 0 ihlal, 0 kontrast hatası vermişti.

## Artefaktlar

- `docs/marka-kilavuzu.md` — logo, palet, tipografi, ikon, hareket, ses tonu,
  erişilebilirlik ve kontrol listesi.
- `tools/token-audit.mjs` — 8 kontrollü marka kapısı.
- `docs/kanit/B06/token-audit.json` — makine okunur rapor: renk envanteri,
  53 ikonun kullanım sayısı, geçiş süreleri ve bulgular.
- `studio/src/theme/01-tokens.css` — 33 yeni token, `--dur-4: 320ms`.
- `studio/src/theme/02-home.css`, `03-editor.css`, `04-timeline.css`,
  `05-inspector.css`, `06-pickers.css`, `07-modals-motion.css` — token bağlama
  ve süre düzeltmeleri.
- `package.json` — `check:brand`, güncel `audit:all`.
- `.github/workflows/verify.yml` — CI marka kapısı.

## Kalan risk

- **Site ürün maketi paleti tokenlaşmadı.** `site/styles.css` içindeki cihaz ve
  arayüz illüstrasyonları kendi yerel değerlerini kullanır; marka çapaları
  eşleşse de bu değerler uygulama tokenlarına bağlı değildir. 1.1.0'da site
  maketleri ayrı bir `site/mock-tokens.css` katmanına alınmalı.
- **Görsel regresyon yok.** Token ve süre değişikliklerinin piksel etkisi
  otomatik ekran görüntüsü farkıyla karşılaştırılmıyor; B/04 ekran görüntüleri
  yalnızca taşma ve hedef boyutu kanıtıdır. Playwright görsel regresyonu 1.1.0
  önerisidir.
- **Marka sesi otomatik denetlenmiyor.** Ton ve sözcük seçimi kılavuzda yazılı;
  yeni metinlerin bu tona uyduğu yalnızca kod incelemesiyle doğrulanır.
- **Logo ölçek testi elle.** 16 px favicon ve tek renk kullanım dosyaları mevcut
  ve boş değil; ancak mağaza/afet durumlarındaki optik kontrol 1.1.0 teslim
  kontrol listesinde elle yapılmalı.
