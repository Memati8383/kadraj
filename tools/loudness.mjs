#!/usr/bin/env node
/**
 * Render çıktısındaki sesi EBU R128 / loudnorm ile hedefe çeker.
 *
 * Neden: Remotion kareleri ve sesi olduğu gibi kodlar; farklı sahnelerdeki
 * seslendirme, müzik ve efekt seviyeleri dışa aktarılan MP4'te tutarsız
 * kalabilir. Bu modül ffmpeg'in iki geçişli `loudnorm` filtresini uygular:
 *
 *   1. geçiş: dosyayı çözüp LUFS / true peak / LRA ölçer (çıktı yazmaz)
 *   2. geçiş: ölçülen değerlerle sesi yeniden kodlar, videoyu `copy` ile korur
 *
 * Hedef: -16 LUFS, -1.5 dBTP, LRA 11 (yaygın web/YouTube teslim aralığı).
 *
 * Davranış:
 * - Ses kanalı yoksa veya ölçüm başarısızsa render'ı bozmaz, atlar.
 * - ffmpeg bulunamazsa atlar; `KADRAJ_FFMPEG` ile yol verilebilir.
 * - `KADRAJ_AUDIO_NORMALIZE=0` ile tamamen kapatılabilir.
 */
import { spawn } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";

const require = createRequire(import.meta.url);
const FFMPEG_NAME = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
const FFMPEG_CANDIDATES = [
  process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg",
  "ffmpeg",
];

export const LOUDNESS_TARGET = {
  /** Hedef entegre ses yüksekliği (LUFS). */
  integrated: -16,
  /** Hedef true peak (dBTP). */
  truePeak: -1.5,
  /** Hedef ses aralığı (LU). */
  range: 11,
};

const filterBase = () =>
  `loudnorm=I=${LOUDNESS_TARGET.integrated}:TP=${LOUDNESS_TARGET.truePeak}:LRA=${LOUDNESS_TARGET.range}`;

const isDisabled = () => {
  const value = (process.env.KADRAJ_AUDIO_NORMALIZE ?? "").trim().toLowerCase();
  return value === "0" || value === "false" || value === "off";
};

const isFile = (candidate) => {
  try {
    return statSync(candidate).isFile();
  } catch {
    return false;
  }
};

/** `node_modules` kökünü çöz; hoisted/pnpm kurulumlarında da çalışır. */
const moduleRoots = () => {
  const roots = new Set();
  try {
    let dir = path.dirname(require.resolve("@remotion/renderer"));
    for (let depth = 0; depth < 6; depth += 1) {
      if (path.basename(dir) === "node_modules") {
        roots.add(dir);
        break;
      }
      const parent = path.dirname(dir);
      if (parent === dir) {
        break;
      }
      dir = parent;
    }
  } catch {
    // @remotion/renderer yoksa aşağıdaki yedek yollar denenir.
  }
  roots.add(path.resolve(process.cwd(), "node_modules"));
  return [...roots];
};

/** Remotion'ın kendi ffmpeg'ini (compositor paketi) veya PATH'i bulur. */
export const findFfmpeg = () => {
  const explicit = (process.env.KADRAJ_FFMPEG ?? "").trim();
  if (explicit && isFile(explicit)) {
    return explicit;
  }

  for (const root of moduleRoots()) {
    const scoped = path.join(root, "@remotion");
    let entries = [];
    try {
      entries = readdirSync(scoped, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !entry.name.startsWith("compositor-")) {
        continue;
      }
      const candidate = path.join(scoped, entry.name, FFMPEG_NAME);
      if (isFile(candidate)) {
        return candidate;
      }
    }
  }

  return findOnPath(FFMPEG_CANDIDATES[0]) || findOnPath(FFMPEG_CANDIDATES[1]);
};

/**
 * ffmpeg'in yanındaki (Remotion compositor paketi) veya PATH'teki ffprobe'u bulur.
 * Ses akışının gerçekten videoya bağlandığını doğrulamak için kullanılır.
 */
export const findFfprobe = (ffmpegPath) => {
  const name = process.platform === "win32" ? "ffprobe.exe" : "ffprobe";
  const explicit = (process.env.KADRAJ_FFPROBE ?? "").trim();
  if (explicit && isFile(explicit)) {
    return explicit;
  }
  if (ffmpegPath) {
    const sibling = path.join(path.dirname(ffmpegPath), name);
    if (isFile(sibling)) {
      return sibling;
    }
  }
  for (const root of moduleRoots()) {
    const scoped = path.join(root, "@remotion");
    let entries = [];
    try {
      entries = readdirSync(scoped, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !entry.name.startsWith("compositor-")) {
        continue;
      }
      const candidate = path.join(scoped, entry.name, name);
      if (isFile(candidate)) {
        return candidate;
      }
    }
  }
  return findOnPath(name);
};

const findOnPath = (name) => {
  const folders = (process.env.PATH ?? "").split(path.delimiter).filter(Boolean);
  const extensions = process.platform === "win32"
    ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";")
    : [""];
  for (const folder of folders) {
    for (const extension of extensions) {
      const candidate = path.join(folder, name.toLowerCase().endsWith(extension.toLowerCase()) ? name : `${name}${extension}`);
      if (isFile(candidate)) return candidate;
    }
  }
  return null;
};

const run = (bin, args) =>
  new Promise((resolve) => {
    let child;
    try {
      child = spawn(bin, args, {
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      resolve({ ok: false, code: -1, stdout: "", stderr: String(error) });
      return;
    }
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      resolve({
        ok: false,
        code: -1,
        stdout,
        stderr: `${stderr}${String(error)}`,
      });
    });
    child.on("close", (code) => {
      resolve({ ok: code === 0, code: code ?? -1, stdout, stderr });
    });
  });

/**
 * ffprobe ile medya dosyasını inceler. Akış ve süre bilgisi ucuzdur; gerçek
 * çözülebilirlik `decodeEdges` ile kenarlarda sınanır. `-count_frames` tüm
 * dosyayı çözdüğü için kullanılmaz (render ek yükü bütçesi).
 */
export const probeMedia = async (
  bin,
  file,
  { expectAudio = false, expectVideo = false } = {},
) => {
  const result = await run(bin, [
    "-v",
    "error",
    "-show_entries",
    "stream=codec_type,nb_frames,duration",
    "-of",
    "json",
    file,
  ]);
  if (!result.ok || result.stderr.trim()) {
    return {
      ok: false,
      streams: 0,
      audioStreams: 0,
      videoStreams: 0,
      duration: null,
      reason: `ffprobe çalıştırılamadı: ${(result.stderr || "").trim().split("\n").pop()}`,
    };
  }
  let streams = [];
  try {
    const parsed = JSON.parse(result.stdout || "{}");
    streams = Array.isArray(parsed.streams) ? parsed.streams : [];
  } catch {
    return {
      ok: false,
      streams: 0,
      audioStreams: 0,
      videoStreams: 0,
      duration: null,
      reason: "ffprobe çıktısı okunamadı",
    };
  }
  const playable = (s) => {
    const frames = Number(s?.nb_frames);
    const seconds = Number.parseFloat(String(s?.duration));
    return (Number.isFinite(frames) && frames > 0) || (Number.isFinite(seconds) && seconds > 0);
  };
  const audioStreams = streams.filter((s) => s?.codec_type === "audio");
  const videoStreams = streams.filter((s) => s?.codec_type === "video");
  const durations = streams
    .map((s) => Number.parseFloat(String(s?.duration)))
    .filter((value) => Number.isFinite(value) && value > 0);
  const duration = durations.length ? Math.max(...durations) : null;

  if (expectVideo && !videoStreams.some(playable)) {
    return {
      ok: false,
      streams: streams.length,
      audioStreams: audioStreams.length,
      videoStreams: videoStreams.length,
      duration,
      reason: "çıktıda çözülebilir video karesi yok",
    };
  }
  if (expectAudio && !audioStreams.some(playable)) {
    return {
      ok: false,
      streams: streams.length,
      audioStreams: audioStreams.length,
      videoStreams: videoStreams.length,
      duration,
      reason: "çıktıda ses akışı yok",
    };
  }
  return {
    ok: true,
    streams: streams.length,
    audioStreams: audioStreams.length,
    videoStreams: videoStreams.length,
    duration,
  };
};

/** Yalnızca ses akışı doğrulaması (ara M4A dosyaları için). */
export const probeAudioStream = async (bin, file) => {
  const result = await probeMedia(bin, file, { expectAudio: true });
  return result.ok
    ? { ok: true, streams: result.audioStreams }
    : { ok: false, reason: result.reason };
};

export const decodeEdges = async (ffmpeg, file, duration) => {
  if (!ffmpeg) {
    return { ok: true, skipped: "ffmpeg yok" };
  }
  const seconds = Math.min(1, Math.max(0.3, Number(duration) || 1));
  // Kesilmiş dosyada ffmpeg sıfır kare çözüp EXIT=0 verebilir; bu yüzden
  // ilerleme çıktısındaki `frame=` sayısı da doğrulanır.
  const decode = async (args, label) => {
    const result = await run(ffmpeg, [
      "-v", "error", "-nostdin", ...args, "-map", "0:v:0", "-c:v", "rawvideo",
      "-progress", "pipe:1", "-nostats", "-f", "null", "-",
    ]);
    const frames = [...result.stdout.matchAll(/^frame=(\d+)/gm)]
      .map((match) => Number(match[1]))
      .pop() ?? 0;
    if (!result.ok || result.stderr.trim() || frames < 1) {
      const detail = result.stderr.trim().split("\n").pop() || "çözülebilir kare yok";
      return { ok: false, reason: `${label}: ${detail}` };
    }
    return { ok: true, frames };
  };
  const head = await decode(["-t", String(seconds), "-i", file], "baş kareleri çözülemedi");
  if (!head.ok) return head;
  const tail = await decode(["-sseof", `-${seconds}`, "-i", file], "son kareleri çözülemedi");
  if (!tail.ok) return tail;
  return { ok: true, headFrames: head.frames, tailFrames: tail.frames };
};

/**
 * Teslim öncesi çıktı denetimi: dosya, kareler ve beklenen ses. Hem render
 * hattının hem de matris betiğinin kullandığı tek doğrulama yoludur; böylece
 * "render başarılı" ile "çıktı doğrulandı" aynı kodla sınanır.
 */
export const verifyRenderOutput = async (
  file,
  { expectAudio = false, probeBin, ffmpegBin } = {},
) => {
  if (!existsSync(file)) {
    return { ok: false, reason: "Render tamamlandı ancak çıktı dosyası bulunamadı." };
  }
  if (statSync(file).size <= 0) {
    return { ok: false, reason: "Çıktı dosyası boş yazıldı." };
  }
  if (!probeBin) {
    return {
      ok: false,
      missingProbe: true,
      reason: "Çıktı doğrulanamadı: ffprobe bulunamadı (KADRAJ_FFPROBE ile yol verin).",
    };
  }
  const probe = await probeMedia(probeBin, file, { expectVideo: true, expectAudio });
  if (!probe.ok) {
    return { ok: false, reason: `Çıktı doğrulanamadı: ${probe.reason}` };
  }
  const edges = await decodeEdges(ffmpegBin, file, probe.duration);
  if (!edges.ok) {
    return { ok: false, reason: `Çıktı bozuk: ${edges.reason}` };
  }
  return {
    ok: true,
    videoStreams: probe.videoStreams,
    audioStreams: probe.audioStreams,
    duration: probe.duration,
  };
};

const numberOrNull = (value) => {
  const parsed = Number.parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : null;
};

/** ffmpeg'in loudnorm JSON çıktısını stderr içinden ayıklar. */
export const parseLoudnorm = (stderr) => {
  const match = stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
  if (!match) {
    return null;
  }
  try {
    const raw = JSON.parse(match[0]);
    return {
      integrated: numberOrNull(raw.input_i),
      truePeak: numberOrNull(raw.input_tp),
      range: numberOrNull(raw.input_lra),
      threshold: numberOrNull(raw.input_thresh),
      offset: numberOrNull(raw.target_offset),
    };
  } catch {
    return null;
  }
};

const measure = async (bin, file) => {
  const result = await run(bin, [
    "-hide_banner",
    "-nostdin",
    "-i",
    file,
    "-map",
    "0:a:0",
    "-af",
    `${filterBase()}:print_format=json`,
    "-f",
    "null",
    "-",
  ]);
  if (!result.ok) {
    if (result.code === -1 || /ENOENT|not recognized/i.test(result.stderr)) {
      return { ok: false, reason: "ffmpeg çalıştırılamadı" };
    }
    if (
      /matches no streams|does not contain any stream|no audio/i.test(
        result.stderr,
      )
    ) {
      return { ok: false, reason: "ses kanalı bulunamadı" };
    }
    return { ok: false, reason: "ffmpeg hatası" };
  }
  const measured = parseLoudnorm(result.stderr);
  if (!measured || measured.integrated === null || measured.truePeak === null) {
    return { ok: false, reason: "ses seviyesi ölçülemedi" };
  }
  return { ok: true, measured };
};

const encode = async (bin, file, tmp, measured) => {
  const linear =
    measured.integrated !== null &&
    measured.truePeak !== null &&
    measured.range !== null &&
    measured.threshold !== null &&
    measured.offset !== null
      ? `${filterBase()}:measured_I=${measured.integrated}:measured_TP=${measured.truePeak}:measured_LRA=${measured.range}:measured_thresh=${measured.threshold}:offset=${measured.offset}:linear=true`
      : filterBase();

  const baseArgs = [
    "-hide_banner",
    "-nostdin",
    "-y",
    "-i",
    file,
    "-map",
    "0:v:0",
    "-map",
    "0:a:0",
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-b:a",
    "320k",
    "-ar",
    "48000",
    "-movflags",
    "+faststart",
  ];

  const first = await run(bin, [...baseArgs, "-af", linear, tmp]);
  if (first.ok) {
    return { ok: true };
  }
  // `linear=true` bazı ölçümlerde uygulanamaz; dinamik moda düş.
  const second = await run(bin, [...baseArgs, "-af", filterBase(), tmp]);
  return second.ok
    ? { ok: true, mode: "dynamic" }
    : {
        ok: false,
        reason: (second.stderr || first.stderr || "").trim().split("\n").pop(),
      };
};

/**
 * Dosyayı yerinde normalleştirir. Render'ı asla bozmaz: her hata `skipped` döner.
 *
 * @param {string} file
 * @param {{ log?: (line: string) => void, stage?: (message: string) => void }} [hooks]
 */
export const normalizeLoudness = async (file, hooks = {}) => {
  const log = hooks.log ?? (() => undefined);
  const stage = hooks.stage ?? (() => undefined);

  if (isDisabled()) {
    log("Ses normalizasyonu kapalı (KADRAJ_AUDIO_NORMALIZE).");
    return { skipped: true, reason: "disabled" };
  }

  const tmp = `${file}.loudness.tmp.mp4`;
  const backup = `${file}.loudness.bak`;

  // Önceki çalıştırma tam ortada kesildiyse yedeği geri al ve artıkları temizle.
  if (!existsSync(file) && existsSync(backup)) {
    await rename(backup, file).catch(() => undefined);
  }
  await rm(tmp, { force: true }).catch((error) => log(`Geçici ses dosyası temizlenemedi: ${error.message}`));
  if (!existsSync(file)) {
    return { skipped: true, reason: "dosya yok" };
  }
  await rm(backup, { force: true }).catch((error) => log(`Eski yedek temizlenemedi: ${error.message}`));

  stage("Ses yüksekliği ölçülüyor");
  const bin = findFfmpeg();
  if (!bin) {
    log(
      "Ses normalizasyonu atlandı: ffmpeg bulunamadı (KADRAJ_FFMPEG ile yol verin).",
    );
    return { skipped: true, reason: "ffmpeg yok" };
  }

  const measured = await measure(bin, file);
  if (!measured.ok) {
    log(`Ses normalizasyonu atlandı: ${measured.reason}.`);
    return { skipped: true, reason: measured.reason };
  }

  const { integrated, truePeak, range } = measured.measured;
  if (![integrated, truePeak, range].every(Number.isFinite)) {
    return { skipped: true, reason: "ses ölçümü geçersiz" };
  }
  const alreadyOnTarget =
    Math.abs(integrated - LOUDNESS_TARGET.integrated) <= 0.3 &&
    truePeak <= LOUDNESS_TARGET.truePeak + 0.3;

  log(
    `Ses ölçümü: ${integrated.toFixed(1)} LUFS · tepe ${truePeak.toFixed(1)} dBTP · aralık ${range.toFixed(1)} LU`,
  );

  if (alreadyOnTarget) {
    log("Ses zaten hedefte; yeniden kodlanmadı.");
    return { skipped: true, reason: "hedefte", integrated, truePeak };
  }

  stage(
    `Ses ${integrated.toFixed(1)} LUFS → ${LOUDNESS_TARGET.integrated} LUFS normalize ediliyor`,
  );

  const encoded = await encode(bin, file, tmp, measured.measured);
  if (!encoded.ok) {
    await rm(tmp, { force: true });
    log(`Ses normalizasyonu atlandı: ${encoded.reason || "ffmpeg hatası"}.`);
    return { skipped: true, reason: encoded.reason };
  }

  await rm(backup, { force: true }).catch((error) => log(`Önceki yedek temizlenemedi: ${error.message}`));
  try {
    await rename(file, backup);
    await rename(tmp, file);
  } catch (error) {
    await rename(backup, file).catch(() => undefined);
    await rm(tmp, { force: true });
    log(`Ses normalizasyonu uygulanamadı: ${String(error)}`);
    return { skipped: true, reason: "değiştirme hatası" };
  }
  await rm(backup, { force: true }).catch((error) => log(`Yedek silinemedi: ${error.message}`));

  log(
    `Ses normalize edildi: ${integrated.toFixed(1)} → ${LOUDNESS_TARGET.integrated} LUFS${encoded.mode ? " (dinamik)" : ""}.`,
  );
  return {
    skipped: false,
    from: integrated,
    to: LOUDNESS_TARGET.integrated,
    truePeak,
    mode: encoded.mode ?? "linear",
  };
};

/** Yeni dosyayı eskisinin üzerine güvenli biçimde taşır. */
const replaceFile = async (target, tmp) => {
  const backup = `${target}.swap.bak`;
  await rm(backup, { force: true });
  try {
    await rename(target, backup);
    await rename(tmp, target);
    await rm(backup, { force: true });
    return true;
  } catch {
    await rename(backup, target).catch(() => undefined);
    await rm(tmp, { force: true });
    return false;
  }
};

/** Ses dosyasını videoya kopyalar (yeniden kodlamadan). */
const muxAudio = async (bin, videoFile, audioFile, outputFile) => {
  const result = await run(bin, [
    "-hide_banner",
    "-nostdin",
    "-y",
    "-i",
    videoFile,
    "-i",
    audioFile,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-c:v",
    "copy",
    "-c:a",
    "copy",
    "-shortest",
    "-movflags",
    "+faststart",
    outputFile,
  ]);
  return result;
};

/** Mux hatasını aşama/kod/stderr bilgisiyle taşır; render hattı bunu ayırt eder. */
const muxError = (message, result, keptFile) => {
  const error = new Error(message);
  error.stage = "mux";
  error.code = result?.code ?? -1;
  error.stderr = String(result?.stderr ?? "").trim();
  if (keptFile) {
    error.keptFile = keptFile;
  }
  return error;
};

/**
 * `renderMedia({ separateAudioTo })` ile ayrı üretilen sesi işler.
 *
 * Akış: AAC → PCM WAV (senkron için ara format) → iki geçişli loudnorm →
 * yüksek bitrate AAC → videoya remux. Herhangi bir adım başarısız olursa
 * özgün ses videoya kopyalanır; render asla sesini kaybetmez.
 */
export const normalizeSeparateAudio = async ({
  videoFile,
  audioFile,
  ffmpeg,
  log = () => undefined,
  stage = () => undefined,
  targetBitrate = "320k",
}) => {
  const bin = ffmpeg || findFfmpeg();
  if (!bin) {
    throw new Error(`Ses birleştirilemedi: ffmpeg bulunamadı. Özgün ses korundu: ${audioFile}`);
  }
  if (!existsSync(videoFile) || !existsSync(audioFile)) {
    throw new Error(`Ses birleştirilemedi: ses/video dosyası yok. Mevcut dosyalar korundu: ${audioFile}`);
  }

  const pcm = `${videoFile}.pcm.tmp.wav`;
  const encoded = `${videoFile}.audio.tmp.mp4`;
  const muxed = `${videoFile}.mux.tmp.mp4`;
  await rm(pcm, { force: true });
  await rm(encoded, { force: true });
  await rm(muxed, { force: true });

  const finishOriginal = async (reason) => {
    const result = await muxAudio(bin, videoFile, audioFile, muxed);
    if (result.ok && (await replaceFile(videoFile, muxed))) {
      return { skipped: true, reason };
    }
    await rm(muxed, { force: true });
    throw muxError(
      `${reason}; ses videoya birleştirilemedi. Video ve özgün ses korundu: ${audioFile}`,
      result,
      audioFile,
    );
  };

  if (isDisabled()) {
    log("Ses normalizasyonu kapalı (KADRAJ_AUDIO_NORMALIZE).");
    return finishOriginal("normalizasyon kapalı");
  }

  stage("Ses PCM'e çözülüyor");
  const decoded = await run(bin, [
    "-hide_banner",
    "-nostdin",
    "-y",
    "-i",
    audioFile,
    "-vn",
    "-ac",
    "2",
    "-ar",
    "48000",
    "-c:a",
    "pcm_s16le",
    pcm,
  ]);
  if (!decoded.ok) {
    log("Ses normalizasyonu atlandı: PCM dönüşümü başarısız.");
    await rm(pcm, { force: true });
    return finishOriginal("PCM dönüşümü başarısız");
  }

  stage("Ses yüksekliği ölçülüyor");
  const measured = await measure(bin, pcm);
  if (!measured.ok) {
    await rm(pcm, { force: true });
    log(`Ses normalizasyonu atlandı: ${measured.reason}.`);
    return finishOriginal(measured.reason);
  }

  const { integrated, truePeak, range } = measured.measured;
  if (![integrated, truePeak, range].every(Number.isFinite)) {
    await rm(pcm, { force: true }).catch(() => undefined);
    return finishOriginal("ses ölçümü geçersiz");
  }
  log(
    `Ses ölçümü: ${integrated.toFixed(1)} LUFS · tepe ${truePeak.toFixed(1)} dBTP · aralık ${range.toFixed(1)} LU`,
  );

  const alreadyOnTarget =
    Math.abs(integrated - LOUDNESS_TARGET.integrated) <= 0.3 &&
    truePeak <= LOUDNESS_TARGET.truePeak + 0.3;

  if (alreadyOnTarget) {
    await rm(pcm, { force: true });
    log("Ses zaten hedefte; yeniden kodlanmadı.");
    return finishOriginal("hedefte");
  }

  stage(
    `Ses ${integrated.toFixed(1)} LUFS → ${LOUDNESS_TARGET.integrated} LUFS normalize ediliyor`,
  );

  const linear =
    measured.measured.threshold !== null && measured.measured.offset !== null
      ? `${filterBase()}:measured_I=${integrated}:measured_TP=${truePeak}:measured_LRA=${range}:measured_thresh=${measured.measured.threshold}:offset=${measured.measured.offset}:linear=true`
      : filterBase();

  const encodeArgs = (filter) => [
    "-hide_banner",
    "-nostdin",
    "-y",
    "-i",
    pcm,
    "-af",
    filter,
    "-c:a",
    "aac",
    "-b:a",
    targetBitrate,
    "-ar",
    "48000",
    "-movflags",
    "+faststart",
    encoded,
  ];

  let mode = "linear";
  let encodedOk = (await run(bin, encodeArgs(linear))).ok;
  if (!encodedOk) {
    mode = "dynamic";
    encodedOk = (await run(bin, encodeArgs(filterBase()))).ok;
  }
  await rm(pcm, { force: true });

  if (!encodedOk) {
    await rm(encoded, { force: true });
    log("Ses normalizasyonu atlandı: AAC kodlama başarısız.");
    return finishOriginal("AAC kodlama başarısız");
  }

  const muxedResult = await muxAudio(bin, videoFile, encoded, muxed);
  await rm(encoded, { force: true });
  if (!muxedResult.ok || !(await replaceFile(videoFile, muxed))) {
    await rm(muxed, { force: true });
    log("Normalize ses videoya birleştirilemedi; özgün ses kullanılıyor.");
    return finishOriginal("remux başarısız");
  }

  log(
    `Ses normalize edildi: ${integrated.toFixed(1)} → ${LOUDNESS_TARGET.integrated} LUFS${mode === "dynamic" ? " (dinamik)" : ""}.`,
  );
  return {
    skipped: false,
    from: integrated,
    to: LOUDNESS_TARGET.integrated,
    truePeak,
    mode,
  };
};
