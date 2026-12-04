import path from "node:path";
import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");
const outDir = path.resolve(repoRoot, "site", "demo");

/**
 * Video fontları `public/fonts/` altında; Remotion `staticFile()` ile
 * `fonts/<dosya>` bekliyor. Kopyayı derleme sonunda site ağacına yaparız.
 */
const copyVideoFonts = (): Plugin => ({
  name: "kadraj-video-fonts",
  closeBundle() {
    const from = path.resolve(repoRoot, "public", "fonts");
    const to = path.resolve(outDir, "fonts");
    mkdirSync(to, { recursive: true });
    cpSync(from, to, { recursive: true });
  },
});

export default defineConfig({
  root: here,
  base: "./",
  plugins: [react(), copyVideoFonts()],
  build: {
    outDir,
    emptyOutDir: true,
    assetsDir: "assets",
    target: "es2022",
  },
  server: { port: 4174 },
});
