#!/usr/bin/env node
/**
 * Tek bir kareyi PNG olarak render eder.
 *
 * Kullanım:
 *   node tools/render-still.mjs <spec.json> <out.png> <frame> [compositionId]
 *
 * Kapak görseli, küçük resim ve tek kare paylaşımı için kullanılır. Render
 * hattıyla aynı NDJSON sözleşmesini yayınlar; Tauri bu çıktıyı okuyabilir.
 *
 * Ortam değişkenleri:
 *   KADRAJ_BUNDLE_CACHE=0  webpack önbelleğini kapatır (varsayılan açık)
 */
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { renderStill, selectComposition } from "@remotion/renderer";
import { ensureBundle } from "./bundle-cache.mjs";

const [, , specPath, outPath, frameArg = "0", compositionId = "StudioFilm"] = process.argv;

if (!specPath || !outPath) {
  console.error("Usage: node tools/render-still.mjs <spec.json> <out.png> <frame> [compositionId]");
  process.exit(1);
}

const root = process.cwd();
const absoluteSpec = path.resolve(root, specPath);
const absoluteOut = path.resolve(root, outPath);
const frame = Math.max(0, Math.floor(Number(frameArg) || 0));

const emit = (payload) => {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
};

const log = (line) => emit({ type: "log", line });

const specHasEffects = (spec) =>
  Array.isArray(spec?.scenes) &&
  spec.scenes.some((scene) => typeof scene?.effect === "string" && scene.effect !== "none");

try {
  const rawSpec = await readFile(absoluteSpec, "utf8");
  const parsed = JSON.parse(rawSpec.replace(/^\uFEFF/, ""));
  const spec = parsed && typeof parsed === "object" && parsed.spec ? parsed.spec : parsed;

  if (existsSync(absoluteOut)) {
    await rm(absoluteOut, { force: true });
  }

  emit({ type: "stage", stage: "bundle", message: "Remotion paketleniyor" });
  const serveUrl = await ensureBundle({ root });

  emit({ type: "stage", stage: "select", message: "Kompozisyon hazırlanıyor" });
  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    inputProps: { spec },
  });

  const safeFrame = Math.min(frame, Math.max(0, composition.durationInFrames - 1));
  log(`Kare ${safeFrame} render ediliyor (${composition.width}×${composition.height}).`);
  emit({ type: "stage", stage: "still", message: "Kare oluşturuluyor" });

  await renderStill({
    composition,
    serveUrl,
    output: absoluteOut,
    frame: safeFrame,
    inputProps: { spec },
    imageFormat: "png",
    overwrite: true,
    chromiumOptions: specHasEffects(spec) ? { gl: "angle" } : undefined,
  });

  log(`Kare kaydedildi: ${absoluteOut}`);
  emit({ type: "done", output: absoluteOut, frame: safeFrame });
} catch (error) {
  emit({
    type: "error",
    message: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
}
