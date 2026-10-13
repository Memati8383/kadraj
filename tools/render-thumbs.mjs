#!/usr/bin/env node
/**
 * Sahne küçük resimlerini ve proje kapağını tek paketleme ile üretir.
 *
 * Kullanım:
 *   node tools/render-thumbs.mjs <spec.json> <outDir> [compositionId]
 *
 * Çıktılar:
 *   <outDir>/scene-<index>.png  her sahnenin ortasından bir kare
 *   <outDir>/cover.png          ilk sahnenin ortasından kapak karesi
 *
 * Render hattıyla aynı NDJSON sözleşmesini yayınlar.
 *
 * Ortam değişkenleri:
 *   KADRAJ_BUNDLE_CACHE=0  webpack önbelleğini kapatır (varsayılan açık)
 */
import { readFile, copyFile, mkdir, utimes } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { renderStill, selectComposition } from "@remotion/renderer";
import { ensureBundle, computeBundleKey } from "./bundle-cache.mjs";
import { sceneCacheKey, pruneThumbCache } from "./thumb-cache.mjs";

const [, , specPath, outDirArg, compositionId = "StudioFilm"] = process.argv;

if (!specPath || !outDirArg) {
  console.error(
    "Usage: node tools/render-thumbs.mjs <spec.json> <outDir> [compositionId]",
  );
  process.exit(1);
}

const root = process.cwd();
const absoluteSpec = path.resolve(root, specPath);
const absoluteOutDir = path.resolve(root, outDirArg);

const emit = (payload) => {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
};

const log = (line) => emit({ type: "log", line });

const sceneFrames = (scene) => Math.max(1, Math.round(Number(scene?.durationInFrames) || 1));

const specHasEffects = (spec) =>
  Array.isArray(spec?.scenes) &&
  spec.scenes.some((scene) => typeof scene?.effect === "string" && scene.effect !== "none");

const planFrames = (spec) => {
  const scenes = Array.isArray(spec?.scenes) ? spec.scenes : [];
  if (scenes.length === 0) {
    return { starts: [], durations: [], total: 1 };
  }
  const requested =
    spec?.transition && spec.transition !== "none" && scenes.length > 1
      ? Math.max(0, Math.round(Number(spec.transitionFrames ?? 12) || 0))
      : 0;
  const shortest = Math.min(...scenes.map(sceneFrames));
  const overlap = Math.min(requested, Math.max(0, Math.floor(shortest / 2)));
  const durations = scenes.map(sceneFrames);
  const starts = [];
  let cursor = 0;
  durations.forEach((duration, index) => {
    starts.push(cursor - overlap * index);
    cursor += duration;
  });
  const total = Math.max(1, cursor - overlap * Math.max(0, scenes.length - 1));
  return { starts, durations, total };
};

try {
  const rawSpec = await readFile(absoluteSpec, "utf8");
  const parsed = JSON.parse(rawSpec.replace(/^\uFEFF/, ""));
  const spec = parsed && typeof parsed === "object" && parsed.spec ? parsed.spec : parsed;
  const sharedDir = path.join(root, "out", ".thumbs", "scenes-v1");
  await mkdir(sharedDir, { recursive: true });

  emit({ type: "stage", stage: "bundle", message: "Remotion paketleniyor" });
  const serveUrl = await ensureBundle({ root });
  const sourceKey = await computeBundleKey(root);
  log(`Küçük resim kaynak anahtarı: ${sourceKey}`);

  emit({ type: "stage", stage: "select", message: "Kompozisyon hazırlanıyor" });
  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    inputProps: { spec },
  });

  const { starts, durations } = planFrames(spec);
  const clampFrame = (frame) =>
    Math.max(0, Math.min(Math.floor(frame), Math.max(0, composition.durationInFrames - 1)));

  const chromiumOptions = specHasEffects(spec) ? { gl: "angle" } : undefined;
  const renderFrame = async (frame, output) => {
    await renderStill({
      composition,
      serveUrl,
      output,
      frame,
      inputProps: { spec },
      imageFormat: "png",
      overwrite: true,
      chromiumOptions,
    });
  };

  emit({ type: "stage", stage: "thumbs", message: "Sahne kareleri oluşturuluyor" });
  for (let index = 0; index < starts.length; index += 1) {
    const frame = clampFrame(starts[index] + Math.floor(durations[index] / 2));
    const output = path.join(absoluteOutDir, `scene-${index}.png`);
    // Kareye etki eden bağlam da anahtara girer: kümülatif zaman, komşu geçişleri
    // ve toplam süre değişince yanlış eski görüntü kullanılmaz.
    const key = sceneCacheKey({ spec, index, frame, total: composition.durationInFrames, sourceKey, compositionId });
    const cached = path.join(sharedDir, `${key}.png`);
    await mkdir(absoluteOutDir, { recursive: true });
    try {
      await copyFile(cached, output);
      const now = new Date();
      await utimes(cached, now, now);
      log(`Sahne ${index + 1} önbellekten alındı.`);
    } catch (error) {
      log(`Sahne ${index + 1} önbellek yenileme (${key}): ${error.code ?? error.message}`);
      await renderFrame(frame, output);
      await copyFile(output, cached);
    }
    log(`Sahne ${index + 1} küçük resmi hazır (kare ${frame}).`);
  }

  const coverFrame = clampFrame(
    starts.length > 0 ? starts[0] + Math.floor(durations[0] / 2) : 0,
  );
  const coverOutput = path.join(absoluteOutDir, "cover.png");
  await copyFile(path.join(absoluteOutDir, "scene-0.png"), coverOutput);
  log(`Kapak karesi hazır (kare ${coverFrame}).`);

  // Eski tam-spec dizinleri dahil 500 MB toplam LRU sınırı. Bu isteğin
  // dosyaları korunur; kalıcı ana ekran kapakları ayrı .covers politikasındadır.
  const bytes = await pruneThumbCache(path.join(root, "out", ".thumbs"), { protect: [absoluteOutDir] });
  log(`Küçük resim önbelleği: ${bytes} bayt.`);

  emit({ type: "done", output: absoluteOutDir, cover: coverOutput, sceneCount: starts.length });
} catch (error) {
  emit({
    type: "error",
    message: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
}
