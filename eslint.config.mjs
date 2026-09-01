import { config } from "@remotion/eslint-config-flat";

/*
 * `transition` bu projede bir alan adı: sahne geçişi ayarı (`spec.transition`).
 * Remotion'ın saflık kuralı yalnızca anahtar adına baktığı için veri
 * modellerinde ve masaüstü arayüzünde yanlış pozitif üretiyor. Kural, gerçek
 * video bileşenlerinde (sahne, geçiş, altyazı, efekt) açık kalır.
 */
const nonPureFalsePositiveFiles = [
  "src/videos/studio/types.ts",
  "src/videos/studio/types.test.mts",
  "src/videos/studio/stories.ts",
  "src/videos/studio/sfx.ts",
  "studio/src/**/*.{ts,tsx}",
  "studio/src/**/*.mts",
];

export default [
  ...config,
  {
    files: nonPureFalsePositiveFiles,
    rules: {
      "@remotion/non-pure-animation": "off",
    },
  },
];
