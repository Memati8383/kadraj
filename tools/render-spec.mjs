#!/usr/bin/env node
/**
 * Renders a StudioFilm spec with Remotion.
 *
 * Usage:
 *   node tools/render-spec.mjs <spec.json> <out.mp4> [compositionId] [draft|balanced|high]
 *
 * The script prints newline-delimited JSON so the Tauri app can stream
 * progress: { "type": "progress", "progress": 0.42 }
 */
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const [, , specPath, outPath, compositionId = "StudioFilm", preset = "balanced"] = process.argv;

const QUALITY = {
  draft: { crf: 30, scale: 0.5, x264Preset: "veryfast" },
  balanced: { crf: 23, scale: 1, x264Preset: "medium" },
  high: { crf: 18, scale: 1, x264Preset: "slow" },
};

const quality = QUALITY[preset] ?? QUALITY.balanced;

if (!specPath || !outPath) {
  console.error("Usage: node tools/render-spec.mjs <spec.json> <out.mp4> [compositionId]");
  process.exit(1);
}

const root = process.cwd();
const absoluteSpec = path.resolve(root, specPath);
const absoluteOut = path.resolve(root, outPath);

const emit = (payload) => {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
};

const log = (line) => emit({ type: "log", line });

try {
  const rawSpec = await readFile(absoluteSpec, "utf8");
  const spec = JSON.parse(rawSpec.replace(/^\uFEFF/, ""));

  if (existsSync(absoluteOut)) {
    await rm(absoluteOut, { force: true });
  }

  log(`Spec okundu: ${path.basename(absoluteSpec)}`);
  log(`Çıktı: ${path.basename(absoluteOut)}`);

  emit({ type: "stage", stage: "bundle", message: "Remotion paketleniyor" });

  const serveUrl = await bundle({
    entryPoint: path.resolve(root, "src/index.ts"),
    publicDir: path.resolve(root, "public"),
    onProgress: (progress) => {
      emit({ type: "stage", stage: "bundle", progress });
    },
  });

  log("Paket hazır. Kompozisyon seçiliyor.");
  emit({ type: "stage", stage: "select", message: "Kompozisyon hazırlanıyor" });

  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    inputProps: { spec },
  });

  log(
    `Kompozisyon: ${composition.width}×${composition.height} · ${composition.durationInFrames} kare · ${composition.fps} fps`,
  );

  emit({
    type: "stage",
    stage: "render",
    message: "Kareler render ediliyor",
    durationInFrames: composition.durationInFrames,
  });

  let lastLogged = 0;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: absoluteOut,
    inputProps: { spec },
    overwrite: true,
    crf: quality.crf,
    scale: quality.scale,
    x264Preset: quality.x264Preset,
    onProgress: ({ progress, renderedFrames, encodedFrames }) => {
      emit({
        type: "progress",
        progress,
        renderedFrames,
        encodedFrames,
        totalFrames: composition.durationInFrames,
      });
      if (progress - lastLogged >= 0.1) {
        lastLogged = progress;
        log(
          `%${Math.round(progress * 100)} · ${renderedFrames}/${composition.durationInFrames} kare`,
        );
      }
    },
  });

  log(`Render tamamlandı: ${absoluteOut}`);
  emit({ type: "done", output: absoluteOut });
} catch (error) {
  emit({
    type: "error",
    message: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
}
