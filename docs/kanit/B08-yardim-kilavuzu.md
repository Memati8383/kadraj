# B/08 — Uygulama içi yardım ve kullanıcı kılavuzu

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

## Kapsam

Kısayol keşfedilebilirliği, uygulama içi yardım penceresi ve son kullanıcı
kılavuzu. Ölçüt: bir kullanıcı kılavuzu açmadan editörde ne yapacağını
bulabiliyor, `?` tuşuyla tüm kısayolları görüyor ve sorun giderme adımını
uygulama içindeki metinden okuyabiliyor.

## Önce

- Uygulamada **hiçbir yardım ekranı yoktu**; kısayollar yalnız `README.md`
  tablosunda ve düğme `title` ipuçlarında duruyordu.
- `docs/` altında yalnızca geliştirici belgeleri vardı; son kullanıcı için
  kurulum, ilk açılış, render ve sorun giderme akışını anlatan tek bir belge
  yoktu.
- Kısayol listesi ile gerçek tuş işleyicisi arasında bağ yoktu; biri
  güncellenmeden diğeri değişebilirdi.

## Sonra

### Uygulama içi yardım

- `?` tuşu veya üst çubuktaki yardım düğmesi `HelpDialog` penceresini açar.
- Pencere üç grup hâlinde 14 satır gösterir: Oynatma, Düzenleme, Yardım.
- Tablo `studio/src/lib/shortcuts.ts` içindeki **tek** `SHORTCUT_GROUPS`
  listesinden gelir; ayrı kopya yok.
- Pencere `Modal` bileşenini kullanır: odak tuzağı, `Esc` ile kapanma, arka
  planı `inert` yapma ve geri dönüş odağı B/03'te doğrulanan davranıştır.
- Stil `studio/src/theme/07-modals-motion.css` katmanına eklendi; renkler
  yalnız tokenlardan gelir, hareket 140 ms ve `prefers-reduced-motion` altında
  kapanır.

### Tablo–kod tutarlılık kapısı

`studio/src/lib/shortcuts.test.mts` her satırın `hint` metninin gerçek işleyici
kaynağında (`Editor.tsx` veya `ui.tsx`) birebir geçtiğini doğrular. Yardım
tablosuna, kodda karşılığı olmayan bir kısayol eklenemez; işleyici silinirse
test kırılır.

### Kullanıcı kılavuzu

`docs/kullanim-kilavuzu.md` on bölüm: veri konumu, kurulum (imzasız paket ve
SHA-256 doğrulaması dahil), ilk açılış, yeni proje, seslendirme ve altyazı,
render, klavye, sorun giderme tablosu, 1.0.0'ın dürüst sınırları, ilgili
belgeler. `README.md` başında bağlantı verildi.

Sorun giderme tablosu B/02'deki gerçek hata aileleriyle eşleşir (disk dolu,
kilitli dosya, eksik dosya, çift render, model yok, özet uyuşmazlığı, kodlayıcı,
ağ).

## Kanıt

Tarayıcıda (`http://127.0.0.1:1420/?preview=1`, örnek proje):

| Kontrol | Sonuç |
| --- | --- |
| Yardım düğmesi görünür ve erişilebilir adı var | `Kısayollar ve kısa notlar` |
| Düğme pencereyi açıyor | 14 satır, başlık “Kısayollar ve kısa notlar” |
| `?` tuşu pencereyi açıyor | `keydown.key === "?"` → açık |
| `Esc` pencereyi kapatıyor | açık: `false` |
| Odak ilk anda kapatma düğmesinde | `Kapat` focused |
| Kontrast (WCAG AA ≥ 4.5) | 7,71 – 17,61 arası, en düşük `.help-group-title` |
| Ekran görüntüsü | `docs/kanit/B08/kisayol-yardimi.jpeg` |

Kontrast ölçümü tarayıcıda hesaplanmış çözünürlü renklerden yapıldı:

```text
.help-desc        11.09 : 1
.help-footnote     8.87 : 1
.help-group-title  7.71 : 1
.help-key         15.17 : 1
modal başlık      17.61 : 1
```

Otomatik testler:

```text
node --test studio/src/lib/shortcuts.test.mts   10/10
npm run verify                                  113/113 test, lint + 2 typecheck
npm run check:brand                             8/8 PASS (hareket, token, ikon)
npm run app:web:build                           başarılı
```

## Kalan risk ve 10/10 açığı

- **Lighthouse a11y koşusu tamamlanmadı.** Tarayıcı oturumunda Lighthouse 60
  saniyede yanıt vermedi; kategori için elle kontrast ölçümü, odak ve klavye
  kontrolü yapıldı, B/03'teki axe kapısı bu ekranı kapsamıyor. Son adım:
  `tools/a11y-audit.mjs` senaryosuna “yardım penceresi açık” durumunu eklemek.
- **Kılavuz ekran görüntüleri içermiyor.** Metin ağırlıklı; 1.1.0'da her bölüme
  bir ekran görüntüsü eklenmeli.
- **Kılavuz uygulama içinde açılmıyor.** Pencere yalnız dosya yolunu yazıyor;
  paket içine gömülü yardım sayfası 1.1.0 önerisidir.
- **Site ile bağ yok.** Tanıtım sitesindeki SSS ayrı metin; ortak kaynak
  değil.
