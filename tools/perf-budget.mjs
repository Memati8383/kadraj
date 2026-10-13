/**
 * A/04 performans bütçesi — tek kaynak.
 * Değerler ölçülebilir eşiklerdir; `tools/bench.mjs` ve CI kapısı bunları okur.
 */
export const PERFORMANCE_BUDGET = {
  /** Tauri kabuğundan editörün ilk boyasına kadar (VM ölçümü). */
  coldStartMs: 2000,
  /** Proje listesini okuyup ayrıştırma; gerçek proje dosyalarıyla. */
  projectOpenMs: 500,
  /** Render doğrulamasının render süresine oranı (yüzde). */
  verifyOverheadPercent: 5,
  /** Boşta uygulama belleği (MB). */
  idleMemoryMb: 400,
  /** İlk kare render süresi (ms). */
  firstFrameMs: 300,
  /** Arayüz üretim paketi: JS üst sınırı (KB). */
  uiJsKb: 1800,
};
