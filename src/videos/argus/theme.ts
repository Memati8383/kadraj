import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

/**
 * ARGUS tanıtımı için yerel fontlar.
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

export const C = {
  bg: "#05090b",
  bg2: "#071013",
  panel: "#0a1417",
  panel2: "#0d1a1e",
  panel3: "#102126",
  ink: "#e9f5ef",
  ink2: "#b9ccc5",
  muted: "#748a83",
  faint: "#41544e",
  line: "rgba(150, 220, 195, 0.16)",
  lineStrong: "rgba(150, 220, 195, 0.32)",
  green: "#5cf2a8",
  greenInk: "#082018",
  greenSoft: "rgba(92, 242, 168, 0.12)",
  greenGlow: "rgba(92, 242, 168, 0.38)",
  cyan: "#63d9f2",
  cyanSoft: "rgba(99, 217, 242, 0.12)",
  amber: "#ffc46b",
  amberSoft: "rgba(255, 196, 107, 0.13)",
  red: "#ff6b6b",
  redSoft: "rgba(255, 107, 107, 0.12)",
  violet: "#a695ff",
  white: "#f6fbf8",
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
