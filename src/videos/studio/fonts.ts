import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

/**
 * Video sahnelerinde kullanılan yerel fontlar.
 *
 * `@fontsource` CSS'i yerine `@remotion/fonts` kullanılıyor: her yüz
 * `FontFace` olarak yüklenir, `loadFont()` render'ı otomatik bekletir ve
 * tarayıcı/Node render'ı aynı dosyaları görür. Latin-ext alt kümesi Türkçe
 * karakterleri (ç, ğ, ı, İ, ö, ş, ü) içerir.
 */
const FACES: Array<{
  family: string;
  file: string;
  weight: string;
  style?: "normal" | "italic";
}> = [
  { family: "Newsreader", file: "newsreader-400.woff2", weight: "400" },
  { family: "Newsreader", file: "newsreader-500.woff2", weight: "500" },
  { family: "Newsreader", file: "newsreader-600.woff2", weight: "600" },
  { family: "Newsreader", file: "newsreader-700.woff2", weight: "700" },
  { family: "Newsreader", file: "newsreader-400-italic.woff2", weight: "400", style: "italic" },
  { family: "Newsreader", file: "newsreader-500-italic.woff2", weight: "500", style: "italic" },
  { family: "Space Grotesk", file: "space-grotesk-400.woff2", weight: "400" },
  { family: "Space Grotesk", file: "space-grotesk-500.woff2", weight: "500" },
  { family: "Space Grotesk", file: "space-grotesk-600.woff2", weight: "600" },
  { family: "Space Grotesk", file: "space-grotesk-700.woff2", weight: "700" },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-400.woff2", weight: "400" },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-500.woff2", weight: "500" },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-600.woff2", weight: "600" },
  { family: "Bricolage Grotesque", file: "bricolage-grotesque-400.woff2", weight: "400" },
  { family: "Bricolage Grotesque", file: "bricolage-grotesque-500.woff2", weight: "500" },
  { family: "Bricolage Grotesque", file: "bricolage-grotesque-600.woff2", weight: "600" },
  { family: "Bricolage Grotesque", file: "bricolage-grotesque-700.woff2", weight: "700" },
];

export const STUDIO_FONT_FAMILIES = [
  "Newsreader",
  "Space Grotesk",
  "IBM Plex Mono",
  "Bricolage Grotesque",
] as const;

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
