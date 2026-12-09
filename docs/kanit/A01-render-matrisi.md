# A/01 — Render güvenilirliği kanıtı

## Ne değişti

- `tools/loudness.mjs`: `probeMedia` (kare sayımı + süre + akış sayıları),
  `decodeEdges` (baş/son kareleri gerçekten çözer), `verifyRenderOutput`
  (tek doğrulama yolu). `-nostdin` yalnızca çözme çağrılarında, süreç katmanında
  stdin zaten kapalı; sürüme bağlı ffprobe seçeneği yok.
- `tools/render-spec.mjs`: sessiz çıktı da doğrulanır (önceden yalnızca boyut
  bakılıyordu); ffprobe yoksa veya kareler çözülemiyorsa mux hatası verilir,
  dosya korunur, `done` yayınlanmaz.
- `tools/render-matrix.mjs`: gerçek render matrisi + bozuk dosya senaryoları.
- `tools/render-verify.test.mjs`: sessiz/sesli/kesik/boş dosya testleri
  `npm run test` içinde.

Karar kaydı: `docs/adr/001-render-dogrulama.md`.

## Komutlar

```bash
npm run test:render                 # doğrulama birim testleri
npm run render:matrix               # hızlı matris: 4 render + 8 bozuk dosya
npm run render:matrix:full          # tam matris: 80 render + 20 bozuk dosya = 100
```

Her koşu `.cache/render-matrix/<zaman>/results.json` üretir. Her satır şunları
taşır: ortam değişkenleri, EXIT kodu, `done`/`error` olay sayısı, süre, ffprobe
akış dökümü (video/ses akışı, süre) ve `verifyRenderOutput` sonucu.

## Tam matris sonucu (bu makine)

`docs/kanit/A01-tam-matris.json` — **100/100 render** + **20/20 bozuk dosya**:
hepsi doğru sonuç verdi. Matris eksenleri: sessiz / seslendirme / müzik / efekt
/ seslendirme+müzik × normalizasyon açık-kapalı × 720p-1080p × kısa-uzun ×
GPU-CPU, ayrıca 20 yüksek kalite satırı. Bozuk dosya varyantları: %55 kesik,
%10 kesik, boş dosya, rastgele bayt.

Her satırda `exit`, `done`/`error` sayısı, süre, ffprobe akış dökümü
(`videoStreams`, `audioStreams`, `duration`) ve doğrulama sonucu var.

```text
renders: 100/100 · brokenRejected: 20/20 · allPass: true
```
