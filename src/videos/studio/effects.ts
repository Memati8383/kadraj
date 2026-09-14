import { useMemo } from "react";
import { blur } from "@remotion/effects/blur";
import { chromaticAberration } from "@remotion/effects/chromatic-aberration";
import { duotone } from "@remotion/effects/duotone";
import { fractalNoise } from "@remotion/effects/fractal-noise";
import { grayscale } from "@remotion/effects/grayscale";
import { lightLeak } from "@remotion/effects/light-leak";
import { tint } from "@remotion/effects/tint";
import { vignette } from "@remotion/effects/vignette";
import type { EffectsProp } from "remotion";
import type { StudioEffect } from "./types";
import type { StudioTheme } from "./theme";

/**
 * Sahne görsellerine uygulanan efekt listesi. Efektler WebGL/WebGPU üzerinde
 * çalışır; render tarafında `gl: "angle"` açık, önizlemede backend otomatik
 * seçilir.
 */
export const useImageEffects = (
  effect: StudioEffect | undefined,
  theme: StudioTheme,
): EffectsProp => {
  return useMemo(() => {
    switch (effect) {
      case "blur":
        return [blur({ radius: 12 })];
      case "grayscale":
        return [grayscale({ amount: 1 })];
      case "duotone":
        return [duotone({ darkColor: theme.ink, lightColor: theme.accent, threshold: 0.48 })];
      case "vignette":
        return [vignette({ amount: 0.5, radius: 0.62, feather: 0.4 })];
      case "warm":
        return [tint({ color: "#FFB066", amount: 0.32 })];
      case "cold":
        return [tint({ color: "#7FB4FF", amount: 0.3 })];
      case "grain":
        return [
          fractalNoise({
            scale: 120,
            complexity: 4,
            amount: 0.22,
            contrast: 1.4,
            seed: 7,
          }),
        ];
      case "chromatic":
        return [chromaticAberration({ amount: 6, angle: 0 })];
      case "lightLeak":
        return [lightLeak({ seed: 3, hueShift: 18, progress: 0.6 })];
      case "none":
      default:
        return [];
    }
  }, [effect, theme.accent, theme.ink]);
};
