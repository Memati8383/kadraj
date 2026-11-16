#!/usr/bin/env node
/**
 * Nirengi tanıtımı için tek paketleme ile birden fazla kare alır.
 *
 *   node tools/nirengi-stills.mjs 60 250 460
 */
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const root = process.cwd();
const outDir = path.join(root, "out", "stills");
await mkdir(outDir, { recursive: true });

const frames = process.argv.slice(2).map((value) => Number(value)).filter((n) => Number.isFinite(n));
if (frames.length === 0) {
  console.error("Kare numarası verin: node tools/nirengi-stills.mjs 60 250");
  process.exit(1);
}

console.log("Paketleniyor...");
const serveUrl = await bundle({
  entryPoint: path.join(root, "src", "index.ts"),
  publicDir: path.join(root, "public"),
});

const composition = await selectComposition({ serveUrl, id: "NirengiFilm" });
console.log(`Kompozisyon ${composition.width}x${composition.height}, ${composition.durationInFrames} kare`);

for (const frame of frames) {
  const output = path.join(outDir, `n-${String(frame).padStart(4, "0")}.png`);
  await renderStill({
    composition,
    serveUrl,
    frame,
    output,
    overwrite: true,
    chromiumOptions: { gl: "angle" },
  });
  console.log("kare", frame, "->", output);
}
