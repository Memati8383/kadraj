# A/03 — Rust / masaüstü entegrasyonu kanıtı

## Ne yapıldı

- **IPC sözleşme kapısı**: `tools/check-ipc.mjs` + `tools/check-ipc.test.mjs`.
  28 komut, 28 çağrı, 0 bulgu. Tanımsız komut, eksik/fazla argüman testlerle
  kanıtlanıyor.
- **Temizlik listesi tek kaynak**: `tools/render-temps.json` Node'da `import`,
  Rust'ta `include_str!` ile okunuyor; iki dilde kopya tanım yok.
- **Entegrasyon testleri**: geçici klasörlerle çökme kurtarma, kilit, sürüm
  listesi, salt-okunur hedef (A/02 testleri).
- Karar: `docs/adr/002-ipc-sozlesmesi.md`.

## Ölçüm

```text
node tools/check-ipc.mjs
IPC: 28 çağrı · 28/28 komut · 0 bulgu
```

## 10/10 tanımına göre eksik

TANIM: "IPC tipleri derleme zamanında eşleşiyor; katman sınırında tiplenmemiş
string yok."

- Komut adı/argüman kayması artık CI'da yakalanıyor, ancak **payload tipleri**
  (StudioSpec vb.) Rust'ta `serde_json::Value` olarak duruyor; derleme zamanında
  TS tipiyle eşleşmiyor.
- Son adım: `tauri-specta` (veya ts-rs) ile komutları işaretleyip
  `studio/src/lib/bindings.ts` üretmek ve `api.ts`'i bu dosyaya bağlamak.
  Bu, tüm komut imzalarını ve `Value` yerine tipli struct'ları gerektirir.
- **KARAR İSTEĞİ değil**, mühendislik işi; 1.1.0 kapsamına alındı.
