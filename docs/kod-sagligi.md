# Kod sağlığı

Sürüm 1.0.0 · Son güncelleme: 15 Aralık 2026

Bu belge kodun **ölçülebilir** sağlık kurallarını ve bu kuralları uygulayan
kapıyı tanımlar. Amaç “kod güzel olsun” demek değil; büyüme, bastırma ve
hata ayıklama artıklarının sessizce birikmesini engellemek.

Kapı: `npm run check:health` → `tools/check-code-health.mjs`.
Testler: `tools/check-code-health.test.mjs` (12 test).

## 1. Neden bu üç kural?

Kod sağlığını “dosya uzunluğu” tek başına ölçmez; ama birleşince anlamlı üç
sinyal var:

| Sinyal | Neyi yakalar | Neden bu eşik |
| --- | --- | --- |
| Dosya bütçesi | Tanımsız büyüyen dosya, bölünmeyen modül | 1000 satır bir dosyayı tek oturumda okuyup değiştirebilmenin üst sınırı |
| Gerekçeli bastırma | Sessizce kapatılan tip/lint hatası | Bastırma meşru olabilir; **gerekçesiz** olan borçtur |
| Hata ayıklama çıktısı | `console.log`, `dbg!`, `println!` artıkları | Kullanıcıya sızan gürültü; tanılama C/05'te tanımlı |

Ölçülmeyen şey iddia edilmez: karmaşıklık metriği, kopya kod oranı ve mutasyon
testi bu kapıda **yok**; §6'da açık kalem olarak yazılı.

## 2. Dosya bütçeleri

Bütçe, dosyanın ait olduğu ağaçtan gelir (en özgül önek kazanır):

| Ağaç | Bütçe (satır) | Gerekçe |
| --- | --- | --- |
| `studio/src/**` | 1000 | Arayüz kodu; ekran ve panel başına tek dosya hedefi |
| `src/**` | 1000 | Ortak video yardımcıları |
| `src/videos/**` | 2600 | Kompozisyon: sahne listesi veri ağırlıklı, render matrisiyle doğrulanır |
| `tools/**` | 1000 | Denetim/üretim betikleri |
| `src-tauri/src/**` | 1200 | Rust komut ve yardımcıları |

### Bilinçli istisnalar

`BUDGET_EXCEPTIONS` (araç içinde) her istisnayı gerekçe ve hedef sürümle
tutar. İstisna bütçesi **mevcut satır sayısına sabittir**: dosya büyüyemez,
küçülürse sınır da düşürülür.

| Dosya | Bugün | Sınır | Hedef |
| --- | --- | --- | --- |
| `src-tauri/src/lib.rs` | 3854 | 3854 | 1.1.0 — modül ayrımı (§6) |
| `src/videos/argus/scenes.tsx` | 2529 | 2530 | 1.1.0 — sahne başına dosya |

`lib.rs` 15 Aralık 2026'daki `cargo fmt` ile 3553 → 3854 satır oldu: mantık
değişmedi, aynı kod satırlara böldü. İstisna sınırı yeni sayıya sabitlendi ve
**ek pay verilmedi**; yani bölünme gerekliliği aynen duruyor, bir sonraki
ekleme kapıyı yine kırar. Bu, sorunu büyütmek değil, ölçümü biçimlendirmeyle
değişen gerçeğe hizalamak.

Bir dosya bütçesini aşarsa **bölünür**; bütçe yükseltilmez. Bölme adımları:

1. Dosyanın bağımsız parçalarını (panel, bölüm, yardımcı grubu) belirle.
2. Parçayı kardeş dosyaya taşı; ortak yardımcıları `shared` dosyasına al.
3. Kök dosya yalnız bileşimi/`run()`'ı tutsun.
4. `npm run app:typecheck` + `npm run lint` + `npm run check:health` yeşil olsun.
5. Davranış değişmediyse ayrı commit gerekmez; değiştiyse ADR yazılır.

## 3. Gerekçeli bastırma

| Kalıp | Kural |
| --- | --- |
| `@ts-ignore` | **Yasak.** `@ts-expect-error` kullan — hata düzelince kendisi kırılır. |
| `@ts-expect-error` | Satırda `-- gerekçe` zorunlu |
| `eslint-disable` / `eslint-disable-next-line` / `eslint-disable-line` | `-- gerekçe` zorunlu |
| `#[allow(...)]` | `-- gerekçe` zorunlu (yorum aynı satırda veya Rust yorumu olarak) |

Bugünkü durum: 12 `eslint-disable` satırı, hepsi gerekçeli; 0 `@ts-ignore`,
0 `@ts-expect-error`, 0 `#[allow]`.

Gerekçe yazımı kuralı adı değil **neden**'i söyler:

```tsx
// eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz küçük resmi, render edilmez
```

## 4. Hata ayıklama çıktısı

| Kapsam | Yasak | Serbest |
| --- | --- | --- |
| `studio/src`, `src` | `console.log`, `console.debug`, `console.warn`, `console.table` | `console.error` (ErrorBoundary raporu) |
| `src-tauri/src` | `dbg!`, `println!` | `eprintln!` (başlangıç/tanılama günlüğü) |
| `tools` | — | stdout ürünün kendisidir; CLI raporu `console.log` ile yazılır |

`console.error` serbesttir çünkü yakalanan hata kullanıcıya ve günlüğe
gitmelidir; tanılama politikası C/05'te tanımlanır.

## 5. Rust lint kapısı

`npm run check:rust` → `cargo clippy --all-targets -- -D warnings`.
`-D warnings` uyarıyı hataya çevirir; “sonra bakarız” uyarısı birleşemez.
CI'da `verify.yml` → `rust` işi bu adımı koşar ve `check:workflows` kapısı
adımın varlığını denetler.

1.0.0'da kapatılan gerçek bulgular:

| Bulgu | Yer | Düzeltme |
| --- | --- | --- |
| `double_ended_iterator_last` ×3 | çıktı ayrıştırma (TTS, Whisper, sessizlik ölçümü) | `.last()` → `.rfind`/`.next_back()` |
| `manual_char_comparison` | dosya adı temizleme | `trim_end_matches(['.', ' '])` |
| `needless_return` | yol açma komutu | blok sonu ifadesi |

Toplam 5 gerçek bulgu; hiçbiri `#[allow]` ile susturulmadı. Düzeltme sırasında
clippy `.filter(..).next_back()` yazımını da (`filter_next`) yakaladı; o da
`.rfind` ile kapandı.

`cargo fmt --check` artık **kapı**: biçim borcu 15 Aralık 2026'da tek başına bir
commit'te ödendi (`src-tauri/src/lib.rs`, `src-tauri/src/diagnostics.rs`; yalnız
biçim, davranış diff'i yok) ve aynı gün `verify.yml` rust işine
`cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check` adımı eklendi.
`check:workflows` bu adımı `REQUIRED_GATES` içinde tutuyor, yani sessizce
silinemez. Bedeli bilinçli kabul edildi: yeni bir rustfmt sürümü kod
değişmeden fark üretirse CI kırmızı olur ve önce `cargo fmt` ile uyum sağlanır.

## 6. Açık kalemler (1.1.0)

1. **`src-tauri/src/lib.rs` modül ayrımı.** Önerilen sınır: `paths` (yol/ad
   temizleme), `storage` (spec yazma, kilit, anlık görüntü, günlük/onarım),
   `projects` (liste/kaydet/sil/çoğalt/dışa-içe aktar/sürümler),
   `assets` (envanter, içe aktarma, küçük resim), `render` (kuyruk, iptal,
   kiliseler), `tts`, `whisper`, `captions`, `health`. `generate_handler!`
   listesi `modül::komut` biçimine geçer; IPC sözleşmesi `check:ipc` ile
   doğrulanır. **KARAR İSTEĞİ:** bu, tek seferde ~3.500 satırı beş dosyaya
   bölen bir refactor; app'in çalıştığı bir ortamda yapılması önerilir.
2. **Biçim kapısı bağlandı.** `cargo fmt --check` artık `verify.yml` rust
   işinde koşuyor; yeni bir rustfmt sürümü fark üretirse CI kırmızı olur ve
   `cargo fmt` ile uyum sağlanır.
3. **Karmaşıklık ve kopya kod ölçümü yok.** `eslint` karmaşıklık kuralı ve
   `jscpd` değerlendirilecek; ek bağımlılık kararı gerektirir.
4. **Arayüz bileşen kapsamı yok** — C/01 §6 ile aynı kalem: birim testi
   1.1.0'da `@testing-library/react` + `jsdom` ile.
5. **`unsafe` envanteri yok.** Bugün `src-tauri/src` içinde `unsafe` bloğu
   yok; eklendiğinde kapıya `unsafe` sayacı ve gerekçe zorunluluğu gelir.

## 7. 1.0.0'da tamamlanan bölme

`studio/src/components/Inspector.tsx` 2.521 satırdan 208 satıra indi:

| Dosya | Satır | İçerik |
| --- | --- | --- |
| `Inspector.tsx` | 208 | Kabuk, seçim başlığı, panel yönlendirmesi, `memo` karşılaştırıcısı |
| `inspector/shared.tsx` | 230 | `useAsyncProject`, `clipName`, `ClipTime`, `SilenceTrim`, `ClipTrimFields` |
| `inspector/scene.tsx` | 405 | Sahne paneli |
| `inspector/music.tsx` | 204 | Müzik paneli |
| `inspector/voiceover.tsx` | 359 | Seslendirme paneli |
| `inspector/sfx.tsx` | 140 | Efekt paneli |
| `inspector/project.tsx` | 973 | Proje paneli |

Taşıma birebir yapıldı: hiçbir davranış, metin veya sınıf adı değişmedi.
Doğrulama: `npm run app:typecheck`, `npm run lint`, `npm run app:web:build`.

## 8. İlgili belgeler

- `docs/kanit/C03-kod-sagligi.md` — önce/sonra ölçümleri ve komut çıktıları.
- `docs/test-stratejisi.md` — test katmanları.
- `docs/ci-kapilari.md` — kapıların CI'daki yeri.
- `tools/check-code-health.mjs` — kuralların kendisi.
