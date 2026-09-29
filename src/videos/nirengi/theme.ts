import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

/**
 * Nirengi tanıtımı için yerel fontlar.
 * `public/fonts` altındaki dosyalar kullanılır; render sırasında ağ isteği yok.
 */
const FACES: Array<{
  family: string;
  file: string;
  weight: string;
  style?: "normal" | "italic";
}> = [
  { family: "Space Grotesk", file: "space-grotesk-400.woff2", weight: "400" },
  { family: "Space Grotesk", file: "space-grotesk-500.woff2", weight: "500" },
  { family: "Space Grotesk", file: "space-grotesk-600.woff2", weight: "600" },
  { family: "Space Grotesk", file: "space-grotesk-700.woff2", weight: "700" },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-400.woff2", weight: "400" },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-500.woff2", weight: "500" },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-600.woff2", weight: "600" },
];

if (typeof window !== "undefined") {
  for (const face of FACES) {
    void loadFont({
      family: face.family,
      url: staticFile(`fonts/${face.file}`),
      weight: face.weight,
      style: face.style ?? "normal",
      format: "woff2",
    });
  }
}

export const FONT_DISPLAY = '"Space Grotesk", system-ui, sans-serif';
export const FONT_MONO = '"IBM Plex Mono", "Cascadia Mono", monospace';

/** Site temasından alınan çekirdek renkler. */
export const C = {
  bg: "#050a13",
  bg2: "#081120",
  panel: "#0a1424",
  panel2: "#0d1a2e",
  ink: "#eef4ff",
  ink2: "#c3d1e8",
  muted: "#7f90ad",
  faint: "#41506a",
  line: "rgba(122, 162, 255, 0.16)",
  lineStrong: "rgba(122, 162, 255, 0.34)",
  accent: "#7aa2ff",
  accentSoft: "rgba(122, 162, 255, 0.14)",
  cyan: "#5ad1ff",
  amber: "#ffd166",
  green: "#48d18a",
  red: "#ff7a7a",
  violet: "#b49bff",
  white: "#f8fbff",
};

export const rgba = (hex: string, alpha: number) => {
  const clean = hex.replace("#", "");
  const value = parseInt(clean, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const W = 1920;
export const H = 1080;
export const FPS = 30;
