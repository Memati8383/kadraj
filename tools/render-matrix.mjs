#!/usr/bin/env node
/**
 * A/01 render güvenilirlik matrisi.
 *
 * Her satır gerçek bir render çalıştırır ve render-spec.mjs'in ürettiği olay
 * akışını denetler: geçerli çıktı EXIT=0 + tam olarak bir `done`; bozuk çıktı
 * EXIT≠0 + `error`, `done` yok. Ardından çıktı, render hattının kullandığı aynı
 * doğrulama yoluyla (`verifyRenderOutput`) ffprobe akış dökümüyle sınanır.
 *
 * Kullanım:
 *   node tools/render-matrix.mjs [--mode quick|full] [--only <alt dizgi>]
 *
 * quick: 8 render + 8 bozuk dosya (~2 dk)
 * full : 80 render + 20 bozuk dosya = 100 senaryo
 *
 * Sonuç: .cache/render-matrix/<zaman>/results.json
 */
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { findFfmpeg, findFfprobe, probeMedia, verifyRenderOutput } from "./loudness.mjs";

const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const MODE = argValue("--mode", "quick");
const ONLY = argValue("--only", "");
const ROOT = process.cwd();
const RUN_ID = new Date().toISOString().replace(/[:.]/g, "-");
const OUT_DIR = path.join(ROOT, ".cache", "render-matrix", RUN_ID);
const VIDEO_DIR = path.join(OUT_DIR, "videos");
const SPEC_DIR = path.join(OUT_DIR, "specs");
const RENDER_SPEC = path.join(ROOT, "tools", "render-spec.mjs");
const FFPROBE = findFfprobe(findFfmpeg());

const scene = (id, index) => ({
  id,
  layout: [
    "intro",
    "feature",
    "split",
    "stats",
    "gallery",
    "quote",
    "compare",
    "list",
    "outro",
  ][index % 9],
  kicker: `Bölüm ${index + 1}`,
  title: `Matris sahnesi ${index + 1}`,
  subtitle: "Render güvenilirlik matrisi için üretilmiş içerik.",
  bullets: ["Doğrulama", "Kare sayımı", "Ses akışı"],
  images: [],
  durationInFrames: 30,
});

const buildSpec = (id, { width, height, frames, audio }) => {
  const scenes = [];
  let left = frames;
  let index = 0;
  while (left > 0) {
    const duration = Math.min(30, left);
    scenes.push({ ...scene(`${id}-s${index}`, index), durationInFrames: duration });
    left -= duration;
    index += 1;
  }
  const hasVoice = audio === "voice" || audio === "voice-music";
  const hasMusic = audio === "music" || audio === "voice-music";
  const hasSfx = audio === "sfx";
  return {
    version: 2,
    id,
    name: `Matris ${id}`,
    template: "editorial",
    font: "editorial",
    background: "dark",
    accent: "#f2c14e",
    width,
    height,
    fps: 30,
    scenes,
    music: hasMusic
      ? { src: "projects/erlik/audio/riser.wav", volume: 0.25, fadeInSeconds: 0.3, fadeOutSeconds: 0.3 }
      : null,
    voiceovers: hasVoice
      ? [{
          id: `${id}-vo`,
          src: "projects/argus/voice/vo-01.wav",
          startFrame: 0,
          volume: 1,
          label: "Matris seslendirmesi",
          playFrames: Math.min(frames, 120),
        }]
      : [],
    sfx: hasSfx
      ? [{
          id: `${id}-sfx`,
          src: "projects/erlik/audio/whoosh.wav",
          startFrame: 0,
          volume: 0.8,
          label: "Matris efekti",
          playFrames: Math.min(frames, 60),
        }]
      : [],
    updatedAt: new Date().toISOString(),
  };
};

const cases = () => {
  const audioKinds = MODE === "full"
    ? ["silent", "voice", "music", "sfx", "voice-music"]
    : ["silent", "voice"];
  const resolutions = [[1280, 720], [1920, 1080]];
  const lengths = MODE === "full" ? [90, 450] : [90];
  const encoders = MODE === "full" ? ["gpu", "cpu"] : ["cpu"];
  const normalization = MODE === "full" ? ["on", "off"] : ["on"];
  const list = [];
  for (const audio of audioKinds) {
    for (const norm of normalization) {
      for (const [width, height] of resolutions) {
        for (const frames of lengths) {
          for (const encoder of encoders) {
            const id = [audio, `n${norm}`, `${width}x${height}`, `f${frames}`, encoder]
              .join("-")
              .replace(/[^a-z0-9-]/gi, "-");
            if (ONLY && !id.includes(ONLY)) continue;
            list.push({
              kind: "render",
              id,
              audio,
              width,
              height,
              frames,
              encoder,
              normalization: norm,
              preset: MODE === "full" ? "balanced" : "draft",
            });
          }
        }
      }
    }
  }
  // Tanımdaki 100 render eşiği: 80 temel satır + 20 yüksek kalite satırı
  // (normalizasyon kapalı, GPU) = 100 render.
  if (MODE === "full" && !ONLY) {
    for (const audio of audioKinds) {
      for (const [width, height] of resolutions) {
        for (const frames of lengths) {
          const id = ["high", audio, `${width}x${height}`, `f${frames}`]
            .join("-")
            .replace(/[^a-z0-9-]/gi, "-");
          list.push({
            kind: "render",
            id,
            audio,
            width,
            height,
            frames,
            encoder: "gpu",
            normalization: "off",
            preset: "high",
          });
        }
      }
    }
  }
  return list;
};

const parseEvents = (stdout) =>
  stdout
    .split(/\r?\n/)
    .filter((line) => line.trim().startsWith("{"))
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

const runRender = (testCase) =>
  new Promise((resolve) => {
    const specPath = path.join(SPEC_DIR, `${testCase.id}.json`);
    const outPath = path.join(VIDEO_DIR, `${testCase.id}.mp4`);
    const started = Date.now();
    const child = spawn(
      process.execPath,
      [RENDER_SPEC, specPath, outPath, "StudioFilm", testCase.preset],
      {
        cwd: ROOT,
        windowsHide: true,
        env: {
          ...process.env,
          KADRAJ_AUDIO_NORMALIZE: testCase.normalization === "off" ? "0" : "1",
          KADRAJ_HW_ACCEL: testCase.encoder === "cpu" ? "disable" : "if-possible",
        },
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("close", (code) => {
      const events = parseEvents(stdout);
      resolve({
        code: code ?? -1,
        events,
        stderr,
        outPath,
        seconds: Math.round((Date.now() - started) / 100) / 10,
      });
    });
  });

const probeDump = async (file) => {
  if (!FFPROBE) return null;
  const media = await probeMedia(FFPROBE, file, { expectVideo: true });
  return {
    ok: media.ok,
    reason: media.reason ?? null,
    duration: media.duration,
    videoStreams: media.videoStreams,
    audioStreams: media.audioStreams,
  };
};

const corrupt = async (source, target, variant) => {
  const bytes = await readFile(source);
  if (variant === "truncate-55") {
    await writeFile(target, bytes.subarray(0, Math.floor(bytes.length * 0.55)));
  } else if (variant === "truncate-10") {
    await writeFile(target, bytes.subarray(0, Math.floor(bytes.length * 0.1)));
  } else if (variant === "empty") {
    await writeFile(target, Buffer.alloc(0));
  } else {
    await writeFile(target, Buffer.from("kadraj bozuk dosya testi".repeat(64)));
  }
  return verifyRenderOutput(target, {
    expectAudio: false,
    probeBin: FFPROBE,
    ffmpegBin: findFfmpeg(),
  });
};

const main = async () => {
  await mkdir(VIDEO_DIR, { recursive: true });
  await mkdir(SPEC_DIR, { recursive: true });
  const results = {
    mode: MODE,
    startedAt: new Date().toISOString(),
    ffprobe: FFPROBE,
    renders: [],
    brokenFiles: [],
  };

  const pending = cases();
  console.log(`Matris: ${pending.length} render · mod=${MODE}`);
  for (const [index, testCase] of pending.entries()) {
    const spec = buildSpec(testCase.id, testCase);
    const specPath = path.join(SPEC_DIR, `${testCase.id}.json`);
    await writeFile(specPath, JSON.stringify(spec, null, 2));

    const run = await runRender(testCase);
    const done = run.events.filter((event) => event.type === "done");
    const errors = run.events.filter((event) => event.type === "error");
    const expectsAudio = testCase.audio !== "silent";
    const probe = run.code === 0 && done.length === 1
      ? await probeDump(run.outPath)
      : null;
    const verified = run.code === 0
      ? await verifyRenderOutput(run.outPath, {
          expectAudio: expectsAudio,
          probeBin: FFPROBE,
          ffmpegBin: findFfmpeg(),
        })
      : { ok: false, reason: "render EXIT≠0" };
    const pass =
      run.code === 0 &&
      done.length === 1 &&
      errors.length === 0 &&
      probe?.ok === true &&
      verified.ok === true &&
      (!expectsAudio || probe.audioStreams >= 1);

    results.renders.push({
      ...testCase,
      outPath: run.outPath,
      exit: run.code,
      doneEvents: done.length,
      errorEvents: errors.length,
      errorMessage: errors[0]?.message ?? null,
      seconds: run.seconds,
      verified,
      probe,
      pass,
    });
    await writeFile(path.join(OUT_DIR, "results.json"), JSON.stringify(results, null, 2));
    console.log(
      `${pass ? "PASS" : "FAIL"} ${index + 1}/${pending.length} ${testCase.id} (${run.seconds}s)`,
    );
  }

  // Bozuk çıktı senaryoları: render hattının doğrulaması reddetmeli.
  const good = results.renders.filter((row) => row.pass).slice(0, MODE === "full" ? 5 : 2);
  const variants = ["truncate-55", "truncate-10", "empty", "random-bytes"];
  let brokenIndex = 0;
  for (const row of good) {
    for (const variant of variants) {
      const target = path.join(OUT_DIR, "broken", `${row.id}-${variant}.mp4`);
      await mkdir(path.dirname(target), { recursive: true });
      const verdict = await corrupt(row.outPath, target, variant);
      brokenIndex += 1;
      results.brokenFiles.push({
        id: `${row.id}-${variant}`,
        rejected: verdict.ok === false,
        reason: verdict.reason ?? null,
      });
      await writeFile(path.join(OUT_DIR, "results.json"), JSON.stringify(results, null, 2));
    }
  }

  const renderPass = results.renders.filter((row) => row.pass).length;
  const brokenPass = results.brokenFiles.filter((row) => row.rejected).length;
  results.summary = {
    renders: `${renderPass}/${results.renders.length}`,
    brokenRejected: `${brokenPass}/${results.brokenFiles.length}`,
    scenarios: results.renders.length + results.brokenFiles.length,
    allPass:
      renderPass === results.renders.length &&
      brokenPass === results.brokenFiles.length,
    finishedAt: new Date().toISOString(),
  };
  await writeFile(path.join(OUT_DIR, "results.json"), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results.summary, null, 2));
  process.exit(results.summary.allPass ? 0 : 1);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
