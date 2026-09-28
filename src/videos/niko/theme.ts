import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadNewsreader } from "@remotion/google-fonts/Newsreader";
import { loadFont as loadPlexMono } from "@remotion/google-fonts/IBMPlexMono";

const subsets = ["latin", "latin-ext"] as const;

export const ui = loadBricolage("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: [...subsets],
});

export const read = loadNewsreader("normal", {
  weights: ["400", "500", "600"],
  subsets: [...subsets],
});

export const readItalic = loadNewsreader("italic", {
  weights: ["400", "500", "600"],
  subsets: [...subsets],
});

export const mono = loadPlexMono("normal", {
  weights: ["400", "500", "600"],
  subsets: [...subsets],
});

export const C = {
  paper: "#f2f2ed",
  paper2: "#e9e8e1",
  surface: "#fbfbf8",
  ink: "#16181c",
  ink2: "#33373e",
  muted: "#63676f",
  line: "#d6d4ca",
  lineStrong: "#b7b4a8",
  cobalt: "#2145d8",
  cobaltInk: "#17339e",
  cobaltSoft: "#e4e8f8",
  red: "#c2432e",
  redInk: "#a83321",
  redSoft: "#f6e3dd",
  ok: "#2e7458",
  warn: "#8a5a17",
  dark: "#111317",
  dark2: "#171a1f",
  darkSurface: "#15181d",
  darkInk: "#e9e6dd",
  darkMuted: "#918e85",
  darkLine: "#2a2d34",
  cobaltLight: "#7e93ff",
};

export const W = 1920;
export const H = 1080;
export const FPS = 30;

export const FONT_UI = ui.fontFamily;
export const FONT_READ = read.fontFamily;
export const FONT_READ_ITALIC = readItalic.fontFamily;
export const FONT_MONO = mono.fontFamily;

export const rgba = (hex: string, alpha: number) => {
  const clean = hex.replace("#", "");
  const value = parseInt(clean, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};
