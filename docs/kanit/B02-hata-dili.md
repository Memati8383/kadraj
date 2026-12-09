# B/02 — Hata, boş durum ve geri bildirim dili

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

## Kapsam

Kullanıcıya görünen her hata iki şeyi söyler: **ne oldu** ve **ne yapmalı**.
Bu kategoride hata metni tek kaynağa taşındı, ham teknik metinler Türkçe
karşılığa çevrildi, sessiz yutulan hatalar gerekçelendirildi ve kapı otomatiğe
bağlandı.

## Önce

- Aynı yardımcı iki kez kopyalanmıştı:
  `error instanceof Error ? error.message : String(error)` — `Inspector.tsx` ve
  `Home.tsx` içinde birebir aynı.
- Aynı kalıp 19 yerde daha tekrarlanıyordu (`App.tsx` 12, `AudioPicker.tsx` 3,
  `ImagePicker.tsx` 3, `renderQueue.ts` 1).
- Kullanıcı `os error 5`, `os error 112`, `invalid args model for command …`,
  `Error invoking remote method 'whisper_verify': …` gibi ham metinlerle
  karşılaşabiliyordu; hiçbiri ne yapılacağını söylemiyordu.
- 15 `catch {` bloğu vardı; 6'sı gerekçesiz sessizdi (neden yutulduğu yazmıyordu).
- Altyazı içe aktarma tek genel mesaj veriyordu: “Altyazı dosyası okunamadı.”
- Hiçbir otomatik denetim bu metinlerin tekrarını veya sessiz catch'i
  engellemiyordu.

## Sonra

### Tek kaynak: `studio/src/lib/errors.ts`

- `describeError(error, fallback)` → `{ message, action, detail }`.
  12 bilinen hata ailesi: disk dolu, izin/kilit, dosya yok, render meşgul,
  ffmpeg, model yok, dil kodu, sağlama toplamı, ağ, geçersiz istek, depolama,
  pano.
- `toMessage(error, fallback)` → tek satır “neden + adım”; dar alanlarda
  (bildirim, modal altı, balon) kullanılıyor.
- `cleanErrorText` Tauri'nin iç içe sarmalayıcısını çözer:
  `Error invoking remote method 'x': Error: neden` → `neden`.
- Tanınmayan hata **gizlenmez**: kendi metni gösterilir, sonuna somut bir adım
  eklenir; ham metin `detail` alanında saklanır.

### Yaygınlaştırma

| Dosya | Değişiklik |
| --- | --- |
| `App.tsx` | 12 ham `.message` → `toMessage` |
| `Inspector.tsx` | kopya yardımcı silindi, 12 çağrı + altyazı yedeği |
| `Home.tsx` | kopya yardımcı silindi |
| `AudioPicker.tsx`, `ImagePicker.tsx` | 6 çağrı |
| `RenderPanel.tsx` | iptal ve kapak karesi hatası |
| `Editor.tsx` | geri yükleme hatası artık balonda **neden** gösteriyor |
| `ErrorBoundary.tsx`, `Preview.tsx` | çökme/oynatıcı hatası da aynı biçimde |
| `renderQueue.ts`, `BrandKitTransfer.tsx` | kuyruk ve marka yedeği |

Toplam: 19 tekrar kaldırıldı, 0 kaldı.

### Sessiz catch

- 6 gerekçesiz sessiz catch gerekçelendirildi (`audio.ts`, `brand.ts`,
  `closingPolicy.ts`, `Home.tsx` onboarding).
- `Editor.tsx` geri yükleme hataları artık sessiz değil: neden + adım balonda
  görünüyor (`showPathError`).
- Kural: sessiz catch ancak ya kullanıcıya bildirim bırakır ya da yorumla
  gerekçelenir.

### Kapı: `npm run check:errors`

`tools/error-copy-audit.mjs` dört kural denetler:

| Kural | Ne yakalar |
| --- | --- |
| `error-message-duplicate` | `x instanceof Error ? x.message : String(x)` tekrarı |
| `raw-error-message` | Ekrana basılan ham `error.message` |
| `silent-catch` | Gerekçesiz ve bildirimsiz `catch {` |
| `generic-error-text` | “Bir hata oluştu.” gibi nedensiz genel metin |

Yorumlar maskelenir; yorum içindeki `.message` yanlış bulgu üretmez. Kapı
`npm run verify` zincirine ve CI'ya eklendi. Sekiz birim testi
(`tools/error-copy-audit.test.mjs`) kural başına doğru/yanlış örnekleri sabitler.

## Kanıt

```text
npm run check:errors        Hata metni kapısı temiz: 0 bulgu.
npm run verify              110/110 test, lint + iki typecheck temiz
npm run app:web:build       başarılı
```

- `docs/kanit/B02/error-audit.json` — kapının JSON çıktısı (0 bulgu).
- `studio/src/lib/errors.test.mts` — 9 test: bilinen aile, ham metin korunması,
  bilinmeyen hata, boş hata, önek temizliği, kırpma, birleştirme, kural sırası.
- `tools/error-copy-audit.test.mjs` — 8 test.

## Kalan risk ve 10/10 açığı

- **Ekran görüntüsü kanıtı yok.** Arayüz metinleri kodla doğrulandı; hata
  ekranlarının görsel yerleşimi (uzun `action` cümlesinin balona sığması) bu
  oturumda gözle kontrol edilmedi. Son adım: `npm run app:web` üzerinde dört
  temsili hatayı tetikleyip ekran görüntüsü almak.
- **Eylem metinleri tek tek gözden geçirilmedi.** 12 kuralın adım cümleleri
  yazıldı ve test edildi; ürün sahibinin üslup onayı yok.
- **Rust tarafı ham `String` döndürmeye devam ediyor.** Eşleme arayüzde
  yapılıyor; sunucu tarafında tipli hata kodu (ör. `{ code, params }`) 1.1.0
  önerisidir.
