import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/600.css";
import "@fontsource/newsreader/700.css";
import "@fontsource/newsreader/400-italic.css";
import "@fontsource/newsreader/500-italic.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/bricolage-grotesque/400.css";
import "@fontsource/bricolage-grotesque/500.css";
import "@fontsource/bricolage-grotesque/600.css";
import "@fontsource/bricolage-grotesque/700.css";
import type { StudioBackground, StudioFont, StudioSpec } from "./types";
import { TEMPLATE_PRESETS } from "./types";

const NEWSREADER = "Newsreader";
const SPACE_GROTESK = "Space Grotesk";
const PLEX_MONO = "IBM Plex Mono";
const BRICOLAGE = "Bricolage Grotesque";

export type FontSet = {
  display: string;
  body: string;
  mono: string;
  italic: string;
};

export const FONTS: Record<StudioFont, FontSet> = {
  editorial: {
    display: NEWSREADER,
    body: NEWSREADER,
    mono: PLEX_MONO,
    italic: NEWSREADER,
  },
  modern: {
    display: SPACE_GROTESK,
    body: SPACE_GROTESK,
    mono: PLEX_MONO,
    italic: SPACE_GROTESK,
  },
  display: {
    display: BRICOLAGE,
    body: BRICOLAGE,
    mono: PLEX_MONO,
    italic: BRICOLAGE,
  },
};

export type StudioTheme = {
  dark: boolean;
  paper: string;
  panel: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  font: FontSet;
};

export const getTheme = (spec: StudioSpec): StudioTheme => {
  const preset = TEMPLATE_PRESETS[spec.template];
  const dark = spec.background === "dark";

  return {
    dark,
    paper: dark ? "#080B10" : "#F4F0E7",
    panel: dark ? "#11151B" : "#FBF8F1",
    ink: dark ? "#F6F2E9" : "#171512",
    muted: dark ? "rgba(246, 242, 233, 0.60)" : "rgba(23, 21, 18, 0.58)",
    line: dark ? "rgba(246, 242, 233, 0.14)" : "rgba(23, 21, 18, 0.13)",
    accent: spec.accent || preset.accent,
    font: FONTS[spec.font],
  };
};

/** Sahneye özel vurgu ve zemin varsa proje temasını geçersiz kılar. */
export const getSceneTheme = (
  spec: StudioSpec,
  scene: { accent?: string; background?: StudioBackground },
): StudioTheme => {
  const base = getTheme(spec);
  const dark = (scene.background ?? spec.background) === "dark";
  return {
    ...base,
    dark,
    paper: dark ? "#080B10" : "#F4F0E7",
    panel: dark ? "#11151B" : "#FBF8F1",
    ink: dark ? "#F6F2E9" : "#171512",
    muted: dark ? "rgba(246, 242, 233, 0.60)" : "rgba(23, 21, 18, 0.58)",
    line: dark ? "rgba(246, 242, 233, 0.14)" : "rgba(23, 21, 18, 0.13)",
    accent: scene.accent || base.accent,
  };
};

export const alpha = (color: string, opacity: number): string => {
  if (color.startsWith("#") && color.length === 7) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }
  return color;
};
