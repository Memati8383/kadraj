#!/usr/bin/env node
/**
 * Şablon kartları için gerçek kare üretir.
 *
 * Her hazır hikâye şablonunun ilk sahnesinden bir kare render edip
 * `public/templates/<şablon>.jpg` olarak kaydeder. Ana ekran bu dosyaları
 * doğrudan gösterir; yani karttaki görüntü, şablonun kendi kompozisyonundan
 * gelir.
 *
 * Kullanım:
 *   npm run templates:stills
 *   node tools/template-stills.mjs [şablon ...]
 *
 * Şablon verilmezse yedi şablonun tamamı üretilir. Çıktı JPEG'dir; kare,
 * ilk sahnenin %62'sinde (başlık animasyonu oturduktan sonra) alınır.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { renderStill, selectComposition } from "@remotion/renderer";
import { ensureBundle } from "./bundle-cache.mjs";

const root = process.cwd();
const outDir = path.resolve(root, "public", "templates");
const cacheDir = path.resolve(root, ".cache", "template-stills");
const entryFile = path.join(cacheDir, "entry.mjs");
const frameRatio = 0.62;

const requested = process.argv.slice(2);

const loadStories = async () => {
  await mkdir(cacheDir, { recursive: true });
  const result = await build({
    stdin: {
      contents: [
        'import { STORY_ORDER, createStudioSpecFromStory } from "./src/videos/studio/stories.ts";',
        "export const specs = Object.fromEntries(",
        "  STORY_ORDER.map((id) => [id, createStudioSpecFromStory(id, id)]),",
        ");",
        "export { STORY_ORDER };",
      ].join("\n"),
      loader: "ts",
      resolveDir: root,
      sourcefile: "template-stills-entry.ts",
    },
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  await writeFile(entryFile, result.outputFiles[0].text, "utf8");
  return import(`${pathToFileURL(entryFile).href}?t=${Date.now()}`);
};

const stories = await loadStories();
const ids = requested.length > 0 ? requested : stories.STORY_ORDER;
const unknown = ids.filter((id) => !stories.specs[id]);
if (unknown.length > 0) {
  console.error(`Bilinmeyen şablon: ${unknown.join(", ")}`);
  process.exit(1);
}

await mkdir(outDir, { recursive: true });

const serveUrl = await ensureBundle({
  root,
  onProgress: (progress) => {
    process.stdout.write(`\rPaketleniyor %${Math.round(progress * 100)}   `);
  },
});
process.stdout.write("\n");

for (const id of ids) {
  const spec = stories.specs[id];
  const firstScene = spec.scenes[0];
  const frame = Math.max(
    0,
    Math.min(firstScene.durationInFrames - 1, Math.round(firstScene.durationInFrames * frameRatio)),
  );
  const composition = await selectComposition({
    serveUrl,
    id: "StudioFilm",
    inputProps: { spec },
  });
  const output = path.join(outDir, `${id}.jpg`);
  await rm(output, { force: true });
  // Karttaki kare ~590 CSS px genişliğinde gösterilir; 1280 px, 2× ekran için
  // yeterli ve 1920'lik tam kadrajdan %55 daha az piksel çözer.
  const scale = Math.min(1, 1280 / composition.width);
  await renderStill({
    composition,
    serveUrl,
    output,
    frame,
    inputProps: { spec },
    imageFormat: "jpeg",
    jpegQuality: 84,
    scale,
    overwrite: true,
  });
  console.log(
    `${id.padEnd(12)} kare ${String(frame).padStart(4)} · ${composition.width}×${composition.height} @${scale.toFixed(2)} → ${path.relative(root, output)}`,
  );
}
