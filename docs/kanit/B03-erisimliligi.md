# B/03 — Erişilebilirlik kanıtı

Tarih: 14 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

## Yöntem

`tools/a11y-audit.mjs` gerçek Chrome'u CDP ile başsız başlatır ve altı hedefi
tarar: tanıtım sitesi, stüdyo ana ekranı ve editör; her biri 1280 px ve 390 px
genişlikte. Her hedefte dört ayrı kapı çalışır:

1. **axe-core 4.14.1** — `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`,
   `wcag22aa`, `best-practice` etiketleriyle ihlal ve belirsiz taraması.
   Sayfa önce aşağı kaydırılıp geri dönülerek kaydırma ile açılan içerik de
   tetiklenir.
2. **Kontrast sondası** — axe'in gradyan arka planlarda "belirsiz" bıraktığı
   859 görünür metin düğümü için hesaplanan renk, ataların katmanlı arka
   planı ve gradyan durakları üzerinden en kötü durum kontrast oranı ölçülür.
   Eşikler: normal metin 4.5:1, büyük metin 3:1. Devre dışı (`disabled`,
   `aria-disabled`), `aria-hidden` ve saydam (opaklık < 0.05) öğeler hariç.
3. **Klavye turu** — 14 `Tab` basışıyla odak halkası (outline ≥ 1 px veya
   box-shadow) ölçülür.
4. **Hareket tercihi** — `prefers-reduced-motion: reduce` altında 0.001 sn
   üzerinde CSS geçiş/animasyon süresi aranır.

Çalıştırma:

```bash
npm run audit:a11y
```

Ön koşul: `tools/site-preview.mjs --port 4173` ve `npm run app:web` (1420)
sunucuları ayakta olmalıdır. Adresler `KADRAJ_SITE_URL` /
`KADRAJ_STUDIO_URL` ile değiştirilebilir.

## Önce (ilk ölçüm)

| Hedef | axe ihlali | Kontrast | Klavye | Hareket |
| --- | --- | --- | --- | --- |
| site 1280 px | 2 tür / 8 düğüm | — (sonda yoktu) | — | — |
| site 390 px | 2 tür / 8 düğüm | — | — | — |
| studio-home 1280/390 px | 0 | — | — | — |
| studio-editor 1280 px | 4 tür / 7 düğüm | — | — | — |
| studio-editor 390 px | 3 tür / 6 düğüm | — | — | — |

İlk axe bulguları:

- `site`: `label-content-name-mismatch` × 7 (kopyala düğmelerinde görünür
  "Komutu kopyala" erişilebilir adın parçası değildi), `landmark-unique` × 1
  (ses bölümü ve panel aynı başlık kimliğini paylaşıyordu).
- `studio-editor`: `color-contrast` × 2 (sahne numarası 3.91:1),
  `label-content-name-mismatch` × 1 (hız düğmesi), `landmark-unique` × 1
  (iki adlandırılmamış `aside`), `target-size` × 3 (sahne araçları 25×22 px).

Kontrast sondası eklendiğinde axe'in gradyan arka planlar nedeniyle
"belirsiz" bıraktığı gerçek ihlaller ortaya çıktı: `--text-4` (#666d7a)
koyu yüzeylerde 2.8–3.6:1 kalıyordu; `--text-4` kullanan ipucu, satır sonu ve
zaman çizelgesi etiketleri ile düşük opaklıklı `.tl-empty`, `.field-hint`
metinleri 4.5:1 altındaydı. Sitenin "Bulut yok." sözü, ışık animasyonu
tetiklenmeden önce #353a44 (1.56:1) idi.

## Düzeltmeler

| Dosya | Değişiklik |
| --- | --- |
| `site/main.js` | Kopyala düğmesi adı `Komutu kopyala: <komut>` oldu; görünür metin erişilebilir adda. |
| `site/index.html` | Ses paneli bölgesi `aria-label="Seslendirme örneği"` ile benzersiz. |
| `site/styles.css` | `.statement-line .word` başlangıç rengi `--ink-3` (#98a0ad, 6.77:1); ışık animasyonu korunur. |
| `studio/src/components/SceneRail.tsx` | `aside` `aria-label="Sahne listesi"`; hata ünlemi dekoratif `aria-hidden`. |
| `studio/src/components/Inspector.tsx` | `aside` `aria-label="Özellik paneli"`. |
| `studio/src/components/Preview.tsx` | Video karesi `aria-hidden` + `inert`; hız düğmesi adı görünür değeri içerir (`Oynatma hızı 1×`). |
| `studio/src/screens/Editor.tsx` | Görsel olarak gizli `<h1>` (`sr-only`) sayfa başlığı sağlar. |
| `studio/src/theme/01-tokens.css` | `--text-3` #a6adb9, `--text-4` #9aa1ae; `.field-hint` opaklığı 1; `.sr-only` yardımcı sınıfı. |
| `studio/src/theme/03-editor.css` | `.scene-no` `--text-3`; `.scene-tool` yüksekliği 24 px (dokunma hedefi ≥ 24 px). |
| `studio/src/theme/04-timeline.css` | `.tl-empty` opaklığı 1 (kontrast 4.5:1 üzeri). |

## Sonra (son ölçüm)

`npm run audit:a11y` çıktısı:

```text
PASS site 1280px · 0 ihlal · 2 belirsiz · kontrast 302 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS site 390px · 0 ihlal · 2 belirsiz · kontrast 294 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS site-lisans 1280px · 0 ihlal · 1 belirsiz · kontrast 64 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS site-lisans 390px · 0 ihlal · 1 belirsiz · kontrast 64 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS site-gizlilik 1280px · 0 ihlal · 1 belirsiz · kontrast 145 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS site-gizlilik 390px · 0 ihlal · 1 belirsiz · kontrast 145 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS studio-home 1280px · 0 ihlal · 1 belirsiz · kontrast 85 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS studio-home 390px · 0 ihlal · 1 belirsiz · kontrast 67 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS studio-editor 1280px · 0 ihlal · 2 belirsiz · kontrast 97 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal
PASS studio-editor 390px · 0 ihlal · 2 belirsiz · kontrast 92 öğe, 0 başarısız · klavye 14 durak, 0 odak halkasız · hareket 0 ihlal

Toplam 0 ihlal · 0 kontrast hatası · 0 odak halkası eksiği · 0 hareket ihlali · rapor: docs/kanit/B03/
```

Axe'in kalan "belirsiz" kayıtları yalnızca gradyan arka planlı öğelerdeki
`color-contrast` denetimidir; aynı düğümler yukarıdaki kontrast sondasıyla
tek tek hesaplanmış ve 1355 görünür metin düğümünün tamamı eşiği geçmiştir.
İki hedefteki (studio-editor) `label-content-name-mismatch` belirsizliği de
sonda sonrasında giderilmiştir.

## Artefaktlar

- `docs/kanit/B03/ozet.json` — on hedefin özeti (ihlaller, kontrast,
  klavye, hareket).
- `docs/kanit/B03/site-1280.json`, `site-390.json`,
  `site-lisans-1280.json`, `site-lisans-390.json`,
  `site-gizlilik-1280.json`, `site-gizlilik-390.json`,
  `studio-home-1280.json`, `studio-home-390.json`,
  `studio-editor-1280.json`, `studio-editor-390.json` — axe ihlalleri,
  düğüm HTML'leri, belirsizler ve kontrast klavye/hareket ham sonuçları.
- `tools/a11y-audit.mjs` — tekrar üretilebilir kapı.
- `package.json` — `axe-core` 4.14.1 geliştirme bağımlılığı ve `audit:a11y`
  betiği.

## Doğrulama

- `npm run verify` — 77 test geçti, lint + iki typecheck temiz,
  `check:encoding` temiz.
- `npm run app:web:build` — üretim derlemesi başarılı.

## Kalan risk ve engel

- **NVDA ekran okuyucu oturumu** bu ortamda çalıştırılamaz (Windows ekran
  okuyucu oturumu yok). Klavye odak halkası, erişilebilir ad ve landmark
  denetimleri otomatik doğrulandı; gerçek ekran okuyucu ile uçtan uca okuma
  testi 1.1.0 teslim öncesi elle yapılmalıdır.
- **Renk körlüğü / yüksek kontrast modu** için Windows Zorunlu Renkler modu
  ayrı bir ortam gerektirir; bu rapor WCAG 2.2 AA otomatik ve hesaplanmış
  kontrast kanıtıyla sınırlıdır.
- Odak halkası turu ilk 14 durakla sınırlıdır; modal ve uzun formların tam
  klavye turu 1.1.0'da bileşen bazlı Playwright senaryolarıyla genişletilmeli.
