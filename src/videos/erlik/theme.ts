import { loadFont as loadCaveat } from "@remotion/google-fonts/Caveat";
import { loadFont as loadJetBrains } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadSora } from "@remotion/google-fonts/Sora";
import { loadFont as loadGrotesk } from "@remotion/google-fonts/SpaceGrotesk";

export const sora = loadSora("normal", {
  weights: ["600", "700"],
  subsets: ["latin", "latin-ext"],
});

export const grotesk = loadGrotesk("normal", {
  weights: ["400", "500", "600"],
  subsets: ["latin", "latin-ext"],
});

export const mono = loadJetBrains("normal", {
  weights: ["400", "500"],
  subsets: ["latin", "latin-ext"],
});

export const caveat = loadCaveat("normal", {
  weights: ["700"],
  subsets: ["latin", "latin-ext"],
});

export const C = {
  ink: "#03070D",
  panel: "#060D15",
  cyan: "#4CF3E0",
  cyanSoft: "#8FF6EC",
  blue: "#5AA8FF",
  green: "#56F0A9",
  amber: "#FFC46B",
  red: "#FF6B7D",
  white: "#F2FBFA",
  dim: "rgba(210,235,235,0.62)",
  faint: "rgba(190,225,230,0.32)",
  line: "rgba(130,220,230,0.22)",
};

export const rgba = (hex: string, alpha: number) => {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};
