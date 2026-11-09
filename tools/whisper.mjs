#!/usr/bin/env node
/**
 * Yerel Whisper (whisper.cpp) köprüsü.
 *
 * Amaç: seslendirme dosyalarından gerçek zaman kodlu transkript üretmek.
 * Hiçbir zaman metin uydurmaz; model yoksa açık hata döner.
 *
 * Kullanım:
 *   node tools/whisper.mjs status [--model small]
 *   node tools/whisper.mjs install --model small [--cancel-file <yol>]
 *   node tools/whisper.mjs verify [--model small]
 *   node tools/whisper.mjs remove --model small
 *   node tools/whisper.mjs transcribe --input <ses> --model small [--language tr] [--output <json>]
 *
 * Çıktı: stdout'a tek satır JSON yazılır. Süreç günlükleri stderr'e gider.
 * Hata durumunda stdout `{ "error": "..." }` olur ve çıkış kodu 1'dir.
 *
 * Ortam değişkenleri:
 *   KADRAJ_WHISPER_DIR  model ve ikili dosyaların kökü (varsayılan .cache/whisper)
 *   KADRAJ_FFMPEG       ffmpeg yolu (loudness.mjs ile aynı çözümleyici)
 */
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { findFfmpeg } from "./loudness.mjs";
import {
  DEFAULT_MODEL,
  MODEL_CATALOG,
  MODEL_NAMES,
  WHISPER_CPP_VERSION,
  downloadModel,
  removeModel,
  verifyModelFile,
} from "./whisper-models.mjs";
import {
  isRuntimeVersionCurrent,
  markRuntimeVersion,
  normalizeRuntimeLayout,
  readRuntimeVersion,
  runtimeExecutablePath,
} from "./whisper-runtime.mjs";

const DEFAULT_LANGUAGE = "tr";
const MODELS = MODEL_NAMES;

const CACHE_DIR = path.resolve(
  process.env.KADRAJ_WHISPER_DIR?.trim() || path.join(".cache", "whisper"),
);
const BIN_DIR = path.join(CACHE_DIR, "whisper.cpp");
const MODEL_DIR = path.join(CACHE_DIR, "models");
const TMP_DIR = path.join(CACHE_DIR, "tmp");
/** Masaüstü “İptal” düğmesi bu dosyayı oluşturur; indirme 250 ms'de bir bakar. */
const DEFAULT_CANCEL_FILE = path.join(CACHE_DIR, "cancel.download");

const log = (message) => process.stderr.write(`${message}\n`);

const emit = (value) => {
  process.stdout.write(`${JSON.stringify(value)}\n`);
};

const fail = (message) => {
  emit({ error: message });
  process.exitCode = 1;
};

const parseArgs = (argv) => {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) {
      continue;
    }
    const key = arg.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      result[key] = next;
      index += 1;
    } else {
      result[key] = true;
    }
  }
  return result;
};

const isFile = (candidate) => {
  try {
    return statSync(candidate).isFile();
  } catch {
    return false;
  }
};

const modelSize = (filePath) => {
  try {
    return statSync(filePath).size;
  } catch {
    return 0;
  }
};

const normalizeModel = (value) => {
  const model = String(value ?? "").trim();
  return MODELS.includes(model) ? model : DEFAULT_MODEL;
};

const modelFile = (model) => path.join(MODEL_DIR, `ggml-${model}.bin`);

/** Hızlı durum kontrolü yalnızca boyuta bakar; tam özet `verify` komutundadır. */
const modelIsComplete = (model) =>
  modelSize(modelFile(model)) === MODEL_CATALOG[model].bytes;

const installedModels = () => MODELS.filter((model) => modelIsComplete(model));

const executablePath = () => runtimeExecutablePath(BIN_DIR, WHISPER_CPP_VERSION);

/**
 * Kurulu sayılmak için hem ikili dosya hem de doğru sürüm işareti gerekir.
 * 1.5.5 ile indirilmiş eski `main.exe` large-v3-turbo modelini çözemez; işaret
 * tutmadığında kurulum yenilenir.
 */
const whisperInstalled = () =>
  isFile(executablePath()) && isRuntimeVersionCurrent(BIN_DIR, WHISPER_CPP_VERSION);

const loadWhisper = async () => {
  try {
    const module = await import("@remotion/install-whisper-cpp");
    return module.default ?? module;
  } catch {
    throw new Error(
      "Whisper paketi bulunamadı. Proje kökünde `npm install @remotion/install-whisper-cpp` çalıştır.",
    );
  }
};

const statusFor = async (model) => {
  const models = installedModels();
  let available = true;
  let reason = null;
  try {
    await loadWhisper();
  } catch (error) {
    available = false;
    reason = error.message;
  }
  const installed = available && whisperInstalled();
  if (!reason && !installed) {
    const runtimeVersion = readRuntimeVersion(BIN_DIR);
    reason =
      runtimeVersion && runtimeVersion !== WHISPER_CPP_VERSION
        ? `whisper.cpp çalışma zamanı eski (${runtimeVersion}); ${WHISPER_CPP_VERSION} gerekiyor.`
        : "whisper.cpp çalışma zamanı indirilmedi.";
  }
  if (!reason && !models.includes(model)) {
    reason = `${model} modeli indirilmedi.`;
  }
  return {
    available,
    installed,
    ready: available && installed && models.includes(model),
    model,
    models,
    detailed: MODEL_CATALOG,
    reason,
  };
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
      resolve({ ok: false, stderr: String(error) });
      return;
    }
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      resolve({ ok: false, stderr: `${stderr}${String(error)}` });
    });
    child.on("close", (code) => {
      resolve({ ok: code === 0, stderr });
    });
  });

/** whisper.cpp yalnızca 16 kHz mono WAV kabul eder. */
const convertToWav = async (inputPath) => {
  const ffmpeg = findFfmpeg();
  if (!ffmpeg) {
    throw new Error(
      "Ses dönüştürme için ffmpeg bulunamadı. `KADRAJ_FFMPEG` ile yol ver ya da ffmpeg kur.",
    );
  }
  mkdirSync(TMP_DIR, { recursive: true });
  const target = path.join(
    TMP_DIR,
    `whisper-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.wav`,
  );
  const result = await run(ffmpeg, [
    "-hide_banner",
    "-nostdin",
    "-y",
    "-i",
    inputPath,
    "-map",
    "0:a:0",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-c:a",
    "pcm_s16le",
    target,
  ]);
  if (!result.ok) {
    rmSync(target, { force: true });
    throw new Error(
      `Ses dosyası 16 kHz WAV'a çevrilemedi: ${result.stderr.trim().split("\n").pop() || "ffmpeg hatası"}`,
    );
  }
  return target;
};

/**
 * Whisper token'larını olduğu gibi bırakır (baştaki boşluk kelime sınırıdır).
 * Satır birleştirme arayüzde `groupCaptionTokens()` ile yapılır.
 */
const mapCaptions = (captions) =>
  captions
    .map((caption) => {
      const text = String(caption.text ?? "");
      const startMs = Math.max(0, Math.round(Number(caption.startMs) || 0));
      return {
        text,
        startMs,
        endMs: Math.max(startMs + 1, Math.round(Number(caption.endMs) || startMs + 1)),
        timestampMs:
          caption.timestampMs === null || caption.timestampMs === undefined
            ? null
            : Math.round(Number(caption.timestampMs)),
        confidence:
          caption.confidence === null || caption.confidence === undefined
            ? null
            : Math.max(0, Math.min(1, Number(caption.confidence))),
      };
    })
    .filter((caption) => caption.text.trim().length > 0);

const commandStatus = async (options) => {
  const model = normalizeModel(options.model);
  emit(await statusFor(model));
};

const commandInstall = async (options) => {
  const model = normalizeModel(options.model);
  const whisper = await loadWhisper();
  mkdirSync(MODEL_DIR, { recursive: true });

  if (!whisperInstalled()) {
    // Eski ya da yarım kalmış çalışma zamanı paketleyiciyi kilitler: klasör
    // varken beklenen ikili yoksa `installWhisperCpp` hata döner. Modeller
    // başka klasörde olduğu için silmek indirilmiş modelleri etkilemez.
    rmSync(BIN_DIR, { recursive: true, force: true });
    log("whisper.cpp çalışma zamanı indiriliyor…");
    await whisper.installWhisperCpp({
      to: BIN_DIR,
      version: WHISPER_CPP_VERSION,
      printOutput: false,
    });
    // Windows arşivi `Release/` altına açılır; beklenen yer `build/bin/`.
    normalizeRuntimeLayout(BIN_DIR, WHISPER_CPP_VERSION);
    markRuntimeVersion(BIN_DIR, WHISPER_CPP_VERSION);
  }
  if (!whisperInstalled()) {
    throw new Error("whisper.cpp indirildi ancak çalıştırılabilir dosya bulunamadı.");
  }

  if (!modelIsComplete(model)) {
    const entry = MODEL_CATALOG[model];
    const cancelFile =
      typeof options["cancel-file"] === "string"
        ? path.resolve(options["cancel-file"])
        : DEFAULT_CANCEL_FILE;
    log(`${model} modeli indiriliyor (${Math.round(entry.bytes / 1e6)} MB)…`);
    const download = await downloadModel({
      model,
      dir: MODEL_DIR,
      cancelFile,
      onProgress: (downloaded, total, resuming) => {
        const percent = total > 0 ? Math.floor((downloaded / total) * 100) : 0;
        log(`${resuming ? "devam" : "indirme"} %${percent} (${downloaded}/${total})`);
      },
    });
    log(`${download.reused ? "doğrulanmış model yeniden kullanıldı" : "model indirildi"}.`);
  } else {
    // Boyut doğru; özet de doğrulanmadan “kurulu” sayılmaz.
    const verified = await verifyModelFile(modelFile(model), model);
    if (!verified.ok) {
      rmSync(modelFile(model), { force: true });
      throw new Error(verified.reason);
    }
  }

  emit(await statusFor(model));
};

const commandVerify = async (options) => {
  const model = normalizeModel(options.model);
  const verified = await verifyModelFile(modelFile(model), model);
  emit({
    ...verified,
    model,
    path: modelFile(model),
    entry: MODEL_CATALOG[model],
  });
  if (!verified.ok) {
    process.exitCode = 1;
  }
};

const commandRemove = async (options) => {
  const model = normalizeModel(options.model);
  const result = removeModel(MODEL_DIR, model);
  emit({ ...result, status: await statusFor(model) });
};

const commandTranscribe = async (options) => {
  const model = normalizeModel(options.model);
  const language = String(options.language ?? DEFAULT_LANGUAGE)
    .trim()
    .toLowerCase();
  const input = path.resolve(String(options.input ?? ""));
  if (!input || !isFile(input)) {
    throw new Error("Transkript için geçerli bir ses dosyası verilmedi.");
  }
  if (!/^[a-z]{2,3}$/.test(language)) {
    throw new Error("Geçersiz dil kodu. Örnek: tr, en, de.");
  }
  if (!whisperInstalled()) {
    throw new Error("whisper.cpp çalışma zamanı kurulu değil.");
  }
  if (!modelIsComplete(model)) {
    throw new Error(`${model} modeli kurulu değil.`);
  }

  const whisper = await loadWhisper();
  // Paket geçici JSON'u `cwd/tmp` altına yazar.
  mkdirSync(path.join(process.cwd(), "tmp"), { recursive: true });

  const wav = await convertToWav(input);
  try {
    const result = await whisper.transcribe({
      inputPath: wav,
      whisperPath: BIN_DIR,
      whisperCppVersion: WHISPER_CPP_VERSION,
      model,
      modelFolder: MODEL_DIR,
      tokenLevelTimestamps: true,
      language,
      printOutput: false,
    });
    const captions = mapCaptions(
      whisper.toCaptions({ whisperCppOutput: result }).captions,
    );
    if (options.output) {
      const output = path.resolve(String(options.output));
      mkdirSync(path.dirname(output), { recursive: true });
      await writeFile(output, `${JSON.stringify(captions, null, 2)}\n`, "utf8");
    }
    emit({ captions });
  } finally {
    rmSync(wav, { force: true });
  }
};

const main = async () => {
  const [command, ...rest] = process.argv.slice(2);
  const options = parseArgs(rest);
  try {
    if (command === "status") {
      await commandStatus(options);
    } else if (command === "install") {
      await commandInstall(options);
    } else if (command === "verify") {
      await commandVerify(options);
    } else if (command === "remove") {
      await commandRemove(options);
    } else if (command === "transcribe") {
      await commandTranscribe(options);
    } else {
      throw new Error(`Bilinmeyen komut: ${command ?? "(yok)"}`);
    }
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
};

void main();
