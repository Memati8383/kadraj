#!/usr/bin/env node
/**
 * Ses dosyasındaki sessiz/duyulur aralıkları bulur.
 *
 * `@remotion/renderer` `getSilentParts()` kullanır; tahmin yapmaz, dosyayı
 * gerçekten ölçer. Çıktı stdout'a tek satır JSON olarak yazılır:
 *   { "audibleParts": [{startInSeconds,endInSeconds}], "silentParts": [...],
 *     "durationInSeconds": number }
 *
 * Neden ara MP3: Remotion'un Rust compositor'ı mono WAV dosyalarının
 * `channel_layout=unknown` başlığını okuyamıyor ve "Invalid channel layout"
 * hatası veriyor. Bu yüzden ölçümden önce ses, compositor'ın kendi ffmpeg'i ile
 * mono MP3'e çevrilir (MP3 başlığı kanal düzenini taşır).
 *
 * Kullanım:
 *   node tools/silence.mjs --input <ses> [--threshold -20] [--min 1]
 *
 * Hata durumunda stdout `{ "error": "..." }` olur ve çıkış kodu 1'dir.
 */
import path from "node:path";
import os from "node:os";
import process from "node:process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const emit = (value) => {
  process.stdout.write(`${JSON.stringify(value)}\n`);
};

const fail = (message) => {
  emit({ error: message });
  process.exit(1);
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

const compositorPackages = () => {
  const { platform, arch } = process;
  if (platform === "win32") {
    return [`@remotion/compositor-win32-${arch}-msvc`];
  }
  if (platform === "darwin") {
    return [`@remotion/compositor-darwin-${arch}`];
  }
  return [
    `@remotion/compositor-linux-${arch}-gnu`,
    `@remotion/compositor-linux-${arch}-musl`,
  ];
};

const findBundledFfmpeg = () => {
  for (const name of compositorPackages()) {
    try {
      const dir = require(name).dir;
      const binary = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
      const candidate = path.join(dir, binary);
      if (existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Paket bu platformda yok; sıradakini dene.
    }
  }
  return null;
};

const toMeasurableMp3 = (input, workDir) => {
  const ffmpeg = findBundledFfmpeg();
  if (!ffmpeg) {
    return null;
  }
  const output = path.join(workDir, "silence-input.mp3");
  const result = spawnSync(
    ffmpeg,
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-i",
      input,
      "-ac",
      "1",
      "-ar",
      "48000",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "192k",
      output,
    ],
    { stdio: "ignore" },
  );
  if (result.status !== 0 || !existsSync(output)) {
    return null;
  }
  return output;
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const input = typeof args.input === "string" ? path.resolve(args.input) : null;
  if (!input) {
    fail("--input zorunlu.");
  }
  if (!existsSync(input)) {
    fail(`Ses dosyası bulunamadı: ${input}`);
  }

  const threshold =
    typeof args.threshold === "string" ? Number(args.threshold) : -20;
  const minDuration = typeof args.min === "string" ? Number(args.min) : 1;

  const workDir = mkdtempSync(path.join(os.tmpdir(), "kadraj-silence-"));
  const cleanup = () => rmSync(workDir, { recursive: true, force: true });
  try {
    // Compositor mono WAV'ı okuyamıyor; ölçülebilir bir kopya hazırla.
    const source = toMeasurableMp3(input, workDir) ?? input;

    // getSilentParts uzun ömürlü bir compositor süreci başlatır; sonuç veya
    // hata alındığında process.exit ile süreç kapatılır, aksi hâlde Node asılı
    // kalır.
    const { getSilentParts } = await import("@remotion/renderer");
    const result = await getSilentParts({
      src: source,
      noiseThresholdInDecibels: Number.isFinite(threshold) ? threshold : -20,
      minDurationInSeconds: Number.isFinite(minDuration) ? minDuration : 1,
      logLevel: "error",
    });
    emit({
      audibleParts: result.audibleParts,
      silentParts: result.silentParts,
      durationInSeconds: result.durationInSeconds,
    });
    cleanup();
    process.exit(0);
  } catch (error) {
    emit({ error: error instanceof Error ? error.message : String(error) });
    cleanup();
    process.exit(1);
  }
};

void main();
