#!/usr/bin/env node
/**
 * Renders a StudioFilm spec with Remotion.
 *
 * Usage:
 *   node tools/render-spec.mjs <spec.json> <out.mp4> [compositionId] [draft|balanced|high]
 *
 * The script prints newline-delimited JSON so the Tauri app can stream
 * progress: { "type": "progress", "progress": 0.42 }
 *
 * Ortam değişkenleri:
 *   KADRAJ_RENDER_RANGE=0-120   yalnızca bir kare aralığı render eder
 *   KADRAJ_BUNDLE_CACHE=0       webpack önbelleğini kapatır (varsayılan açık)
 *   KADRAJ_HW_ACCEL=disable     donanım hızlandırmayı kapatır
 *   KADRAJ_AUDIO_NORMALIZE=0    ses normalizasyonunu kapatır (ses yine birleştirilir)
 */
import { existsSync, statSync, writeFileSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { renderMedia, selectComposition, RenderInternals } from "@remotion/renderer";
import { spawnSync } from "node:child_process";
import { computeBundleKey, ensureBundle } from "./bundle-cache.mjs";
import { createHash } from "node:crypto";
import temps from "./render-temps.json" with { type: "json" };
import {
  findFfmpeg,
  findFfprobe,
  normalizeLoudness,
  normalizeSeparateAudio,
  probeAudioStream,
  verifyRenderOutput,
} from "./loudness.mjs";

const [, , specPath, outPath, compositionId = "StudioFilm", preset = "balanced"] = process.argv;

const QUALITY = {
  draft: { crf: 30, scale: 0.5, x264Preset: "veryfast", gopSize: 120 },
  balanced: { crf: 23, scale: 1, x264Preset: "medium", gopSize: 250 },
  high: { crf: 18, scale: 1, x264Preset: "slow", gopSize: 250 },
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

const parseFrameRange = (value) => {
  const match = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(value ?? "");
  if (!match) {
    return null;
  }
  const start = Number(match[1]);
  const end = Number(match[2]);
  return end >= start ? [start, end] : null;
};

const envFlag = (name, fallback) => {
  const value = (process.env[name] ?? "").trim().toLowerCase();
  return value === "" ? fallback : value;
};

// Yalnızca ortamı okuyan seçim; render-spec.mjs import edilince süreç başlatmaz.
export const selectEncoder = (mode, probe) => {
  if (mode === "disable") return "libx264";
  // Bu ffmpeg derlemesinde h264_qsv yok; sıra NVENC → QSV → yazılım.
  const candidates = process.platform === "darwin" ? ["h264_videotoolbox"] : ["h264_nvenc", "h264_qsv"];
  for (const encoder of candidates) {
    if (probe(encoder)) return encoder;
  }
  if (mode === "required") throw new Error("Donanım kodlayıcısı istendi ancak kullanılamıyor.");
  return "libx264";
};

/** Render sonrası geçici dosyaları temizler; kurtarılabilir `.audio.m4a` korunur. */
const cleanupTemps = async (output, success = false) => {
  await Promise.allSettled(
    temps.scratch.concat(success ? temps.retry : []).map((suffix) =>
      rm(`${output}${suffix}`, { force: true }),
    ),
  );
};

/**
 * Çıktı gerçekten teslim edilebilir mi: dosya var, boyut > 0, video kareleri
 * çözülebiliyor ve ses bekleniyorsa ffprobe en az bir ses akışı görüyor.
 * Sessiz çıktı da doğrulanır; "dosya var" tek başına yeterli değildir.
 * Kural tek yerde (`loudness.mjs`) yaşar; matris betiği aynı yolu sınar.
 */
const verifyOutput = async (file, { expectAudio, probeBin, ffmpegBin }) => {
  const result = await verifyRenderOutput(file, { expectAudio, probeBin, ffmpegBin });
  if (!result.ok) {
    const error = new Error(result.reason);
    error.stage = "mux";
    error.code = -1;
    error.stderr = result.reason;
    throw error;
  }
  log(
    `Çıktı doğrulandı: ${result.videoStreams} video, ${result.audioStreams} ses akışı.`,
  );
};

/** Sahnelerde piksel efekti var mı? Varsa WebGL2 backend'i istenir. */
const specHasEffects = (spec) =>
  Array.isArray(spec?.scenes) &&
  spec.scenes.some((scene) => typeof scene?.effect === "string" && scene.effect !== "none");

/** Spec'te ses var mı? Yoksa sessiz ses kanalı eklemeyiz. */
const specHasAudio = (spec) =>
  Boolean(spec?.music) ||
  (Array.isArray(spec?.voiceovers) && spec.voiceovers.length > 0) ||
  (Array.isArray(spec?.sfx) && spec.sfx.length > 0);

try {
  const rawSpec = await readFile(absoluteSpec, "utf8");
  const parsed = JSON.parse(rawSpec.replace(/^\uFEFF/, ""));
  const spec = parsed && typeof parsed === "object" && parsed.spec ? parsed.spec : parsed;

  if (existsSync(absoluteOut)) {
    await rm(absoluteOut, { force: true });
  }

  log(`Spec okundu: ${path.basename(absoluteSpec)}`);
  log(`Çıktı: ${path.basename(absoluteOut)}`);

  emit({ type: "stage", stage: "bundle", message: "Remotion paketleniyor" });

  const serveUrl = await ensureBundle({
    root,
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

  const frameRange = parseFrameRange(process.env.KADRAJ_RENDER_RANGE);
  if (frameRange) {
    log(`Kare aralığı: ${frameRange[0]}–${frameRange[1]}`);
  }

  const effects = specHasEffects(spec);
  const hasAudio = specHasAudio(spec);
  const normalizationDisabled = /^(0|false|off)$/.test(envFlag("KADRAJ_AUDIO_NORMALIZE", "1"));
  const ffmpeg = hasAudio && !normalizationDisabled ? findFfmpeg() : null;
  const [audio, marker] = temps.retry.map((suffix) => absoluteOut + suffix);
  const separateAudio = ffmpeg ? audio : null;
  const key = separateAudio && createHash("sha256")
    .update(JSON.stringify([spec, compositionId, frameRange, await computeBundleKey(root)]))
    .digest("hex");
  const reuse = separateAudio && existsSync(audio) &&
    Date.now() - statSync(audio).mtimeMs < temps.ttlDays * 86400000 &&
    (await readFile(marker, "utf8").catch(() => null)) === key &&
    (await probeAudioStream(findFfprobe(ffmpeg), audio)).ok;
  if (reuse) {
    log("Korunan ses yeniden kullanılıyor; yalnızca video işlenecek.");
  } else if (separateAudio) {
    await rm(marker, { force: true });
    await rm(separateAudio, { force: true });
  }

  emit({
    type: "stage",
    stage: "render",
    message: "Kareler render ediliyor",
    durationInFrames: composition.durationInFrames,
  });

  let lastLogged = 0;
  const encoder = selectEncoder(envFlag("KADRAJ_HW_ACCEL", "if-possible"), (name) => {
    const probeArgs = (pixels) => [
      "-v", "error", "-i", path.relative(root, path.join(root, "public", "emoji", "fire-0.5x.mp4")),
      "-frames:v", "2", "-pix_fmt", "yuv420p", "-c:v", name, "-vf", `scale=${pixels}:-2`,
      ...(name === "h264_nvenc" ? ["-preset", "p4", "-qp", "26"] : ["-qp", "26"]), "-f", "null", "-",
    ];
    const probe = (pixels, timeout) => spawnSync(
      RenderInternals.getExecutablePath({ type: "ffmpeg", logLevel: "error", indent: false }),
      probeArgs(pixels), { windowsHide: true, timeout, encoding: "utf8" });
    // Derlemede bulunmak yetmez: sürücü ve 4:2:0 boyut sınırı gerçekten çalışmalı.
    const small = probe("640", 20000);
    const large = probe("2560", 30000);
    if (small.status === 0 && large.status === 0) return true;
    log(`${name} kullanılamıyor: ${(small.status === 0 ? large.stderr : small.stderr).trim().split("\n").pop()}`);
    return false;
  });
  const software = encoder === "libx264";
  let loggedEncoder = false;
  if (software) log("Video kodlayıcısı: libx264");
  if (!software) log(`Donanım kodlayıcısı seçildi: ${encoder}.`);
  else if (envFlag("KADRAJ_HW_ACCEL", "if-possible") !== "disable") {
    log("Donanım hızlandırması kullanılamıyor; yazılım kodlayıcısına geçildi.");
  }
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: absoluteOut,
    inputProps: { spec },
    overwrite: true,
    ...(software ? { crf: quality.crf } : {
      videoBitrate: quality === QUALITY.draft ? "4M" : quality === QUALITY.high ? "16M" : "8M",
    }),
    x264Preset: quality.x264Preset,
    scale: quality.scale,
    gopSize: quality.gopSize,
    colorSpace: "bt709",
    audioBitrate: "320k",
    audioCodec: "aac",
    sampleRate: 48000,
    hardwareAcceleration: software ? "disable" : "required",
    ffmpegOverride: ({ args }) => {
      // Remotion donanım için yalnızca NVENC adı üretir; QSV adı burada değişir.
      const command = args.map((arg) => arg === "h264_nvenc" ? encoder : arg);
      if (!software && command.includes(encoder)) {
        // x264 preset adları NVENC'te geçersiz; p1–p7 ön ayarına çevrilir.
        const at = command.indexOf("-preset");
        if (at >= 0) command[at + 1] = "p4";
        if (!loggedEncoder) log(`Video kodlayıcısı: ${encoder}`);
        loggedEncoder = true;
      }
      return command;
    },
    frameRange,
    muted: Boolean(reuse),
    separateAudioTo: reuse ? undefined : separateAudio ?? undefined,
    metadata: {
      title: typeof spec.name === "string" ? spec.name : "Kadraj",
      artist: "Kadraj",
      comment: "Remotion ile üretildi",
    },
    // Efektler WebGL2 ister; angle arka ucu headless Chrome'da güvenilir.
    chromiumOptions: effects ? { gl: "angle" } : undefined,
    preferredEffectBackend: effects ? "webgl2" : undefined,
    // <Artifact> çıktıları (ör. subtitles.srt) yalnızca bu geri çağrı ile
    // diske yazılır. Dosya adı kök dizinden arındırılır, video dosyasının
    // yanına yazılır.
    onArtifact: (artifact) => {
      const safeName = path.basename(artifact.filename);
      // Altyazı artefaktı her projede aynı adla gelir; her render'ın kendi
      // dosyasını alması için video adıyla eşleştirilir.
      const outBase = path.basename(absoluteOut, path.extname(absoluteOut));
      const fileName =
        safeName === "subtitles.srt" ? `${outBase}.srt` : safeName;
      const target = path.join(path.dirname(absoluteOut), fileName);
      try {
        writeFileSync(target, artifact.content);
        log(`Ek dosya yazıldı: ${target}`);
      } catch (error) {
        log(`Ek dosya yazılamadı (${fileName}): ${error.message}`);
      }
    },
    onBrowserLog: (entry) => {
      if (entry.type === "error" || entry.type === "warning") {
        log(`[tarayıcı:${entry.type}] ${entry.text}`);
      }
    },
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

  if (separateAudio && !reuse) writeFileSync(marker, key);
  try {
  if (separateAudio) {
    emit({ type: "stage", stage: "mux", message: "Ses videoya birleştiriliyor" });
    const result = await normalizeSeparateAudio({
      videoFile: absoluteOut,
      audioFile: separateAudio,
      ffmpeg,
      log,
      stage: (message) => emit({ type: "stage", stage: "audio", message }),
      targetBitrate: "320k",
    });
    if (!result.skipped && result.from !== undefined) {
      log(`Ses: ${result.from.toFixed(1)} → ${result.to} LUFS (${result.mode}).`);
    } else if (result.reason) {
      log(`Ses normalizasyonu: ${result.reason}; ses özgün seviyede birleştirildi.`);
    }
  } else if (!hasAudio) {
    log("Ses yok; ses normalizasyonu atlandı.");
  } else {
    const loudness = await normalizeLoudness(absoluteOut, {
      log,
      stage: (message) => emit({ type: "stage", stage: "audio", message }),
    });
    if (!loudness.skipped) {
      log(`Ses: ${loudness.from.toFixed(1)} → ${loudness.to} LUFS (${loudness.mode}).`);
    }
  }
  } catch (error) {
    // Ses normalizasyonu render'ı bozmamalı; ancak ses videoya hiç
    // birleştirilemediyse bu sessizce yutulmaz, mux hatası olarak raporlanır.
    if (error && error.stage === "mux") {
      throw error;
    }
    log(
      `Ses normalizasyonu atlandı: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  await verifyOutput(absoluteOut, {
    expectAudio: hasAudio,
    probeBin: findFfprobe(ffmpeg),
    ffmpegBin: ffmpeg ?? findFfmpeg(),
  });
  await cleanupTemps(absoluteOut, true);

  log(`Render tamamlandı: ${absoluteOut}`);
  emit({ type: "done", output: absoluteOut });
} catch (error) {
  if (outPath) {
    const output = path.resolve(outPath);
    // Birleştirme hatasında özgün ayrı ses kurtarılabilsin.
    await cleanupTemps(output);
  }
  const message = error instanceof Error ? error.message : String(error);
  if (error && error.stage === "mux") {
    const stderr = String(error.stderr ?? "");
    for (const line of stderr.split("\n")) {
      if (line.trim()) {
        log(`[mux] ${line.trim()}`);
      }
    }
    emit({
      type: "error",
      stage: "mux",
      code: error.code ?? -1,
      stderr,
      message,
    });
  } else {
    emit({ type: "error", message });
  }
  process.exit(1);
}
