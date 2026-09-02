# ADR 002 — IPC sözleşmesi ve hata yüzeyi

**Durum:** Kabul (1.0.0)

## Bağlam

Komut adları ve argüman anahtarları iki dilde elle tutuluyor. Tauri argümanları
otomatik camelCase'e çevirir; bir ad değişince arayüz sessizce kırılabilir.

## Karar

1. **Tek sözleşme kapısı**: `tools/check-ipc.mjs` Rust `generate_handler!`
   listesini, `fn` imzalarını ve tüm `invoke()` çağrılarını karşılaştırır;
   eksik/fazla argüman ve tanımsız komut CI'yı kırar.
2. **Enjekte parametreler** (`app`, `window`, `state`, `webview`) arayüz
   sözleşmesinin parçası sayılmaz.
3. **Hata yüzeyi**: komutlar `Result<T, String>` döndürmeye devam eder; mesajlar
   Türkçedir ve kullanıcıya doğrudan gösterilebilir. Tipli hata enum'una geçiş
   geniş bir refactor olduğu için 1.1.0'a bırakıldı; bu ADR o kararı kaydeder.
4. **Temizlik listesi tek kaynak**: `tools/render-temps.json` hem Node
   (`render-spec.mjs`) hem Rust (`include_str!`) tarafından okunur; kopya yok.

## Sonuçlar

- IPC kayması artık ölçülebilir: `npm run check:ipc`.
- Hata kodları hâlâ serbest metin; programatik ayrım gereken yerlerde
  `stage`/`code` alanları kullanılıyor (render hattı).
