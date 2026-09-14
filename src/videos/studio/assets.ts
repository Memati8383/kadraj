import { staticFile } from "remotion";

/**
 * Görsel ve ses yollarını çözer.
 *
 * Render tarafında varsayılan `staticFile()` kullanılır; masaüstü önizlemesinde
 * Tauri'nin asset protokolüne yönlendirilir. Böylece kullanıcı tarafından
 * içe aktarılan dosyalar da paketlenmiş uygulamada görünür.
 */
type AssetResolver = (src: string) => string;

const defaultResolver: AssetResolver = (src) => staticFile(src);

let resolver: AssetResolver = defaultResolver;

export const setAssetResolver = (next: AssetResolver | null): void => {
  resolver = next ?? defaultResolver;
};

/**
 * Varlık yollarını proje `public/` klasörüne göre normalize eder.
 * Mutlak yollar, sürücü harfleri ve `..` bileşenleri reddedilir; böylece
 * bozuk bir `project.json` proje dışındaki dosyalara işaret edemez.
 */
export const assetUrl = (src: string): string => {
  const clean = src.replace(/\\/g, "/").trim();
  if (!clean || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(clean) || clean.startsWith("/")) {
    return "";
  }
  const parts = clean
    .split("/")
    .filter((part) => part && part !== "." && part !== "..");
  return parts.length > 0 ? resolver(parts.join("/")) : "";
};
