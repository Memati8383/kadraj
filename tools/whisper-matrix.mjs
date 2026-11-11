#!/usr/bin/env node
/**
 * B/09 model matrisi: her katalog modelini aynı ses fixture'ı üzerinde çalıştırır.
 *
 * Neden: `docs/kanit/B09-seslendirme-altyazi.md` içindeki 9/10 açığı, katalogda
 * tanımlı beş modelden yalnızca `tiny`'nin gerçek sesle denenmiş olmasıydı.
 * Bu betik her model için (1) kurulum/indirme, (2) SHA-256 doğrulaması,
 * (3) transkript ve (4) süre ölçümü yapar; kelime hatası oranını (WER) referans
 * metne göre hesaplar.
 *
 * Dürüstlük sınırı: fixture Windows SAPI ile üretilmiş **sentetik** konuşmadır ve
 * yalnızca İngilizcedir. WER bu yüzden gerçek mikrofon kaydındaki başarımı
 * değil, modellerin birbirine göre sırasını gösterir. Türkçe için kurulu ses
 * olmadığından Türkçe WER hâlâ ölçülmemiştir.
 *
 * Kullanım:
 *   node tools/whisper-matrix.mjs [--models tiny,base,small] [--language en]
 *                                 [--input <wav>] [--reference <metin>]
 *                                 [--json <yol>]
 */
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

import { MODEL_CATALOG, MODEL_NAMES, DEFAULT_MODEL, WHISPER_CPP_VERSION } from "./whisper-models.mjs";
import { wordErrorRate } from "./wer.mjs";

const DEFAULTS = {
  input: path.join("docs", "kanit", "B09", "matrix", "en-kadraj.wav"),
  reference: "Kadraj turns a folder of clips into a finished video with captions and music.",
  language: "en",
  json: path.join("docs", "kanit", "B09", "model-matrix.json"),
  models: [DEFAULT_MODEL],
};

const parseArgs = (argv) => {
  const options = { ...DEFAULTS };
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key.startsWith("--") || value === undefined) continue;
    index += 1;
    if (key === "--models") {
      options.models = value
        .split(",")
        .map((name) => name.trim())
        .filter((name) => MODEL_NAMES.includes(name));
    } else if (key === "--language") options.language = value;
    else if (key === "--input") options.input = value;
    else if (key === "--reference") options.reference = value;
    else if (key === "--reference-file") options.referenceFile = value;
    else if (key === "--json") options.json = value;
  }
  return options;
};

/** Sesten süreyi okur: 16 bit PCM WAV varsayımıyla `data` bloğu / bayt hızı. */
const wavSeconds = (file) => {
  const buffer = readFileSync(file);
  const channels = buffer.readUInt16LE(22);
  const sampleRate = buffer.readUInt32LE(24);
  const bits = buffer.readUInt16LE(34);
  const dataIndex = buffer.indexOf(Buffer.from("data", "ascii"));
  if (dataIndex < 0) return null;
  const dataBytes = buffer.readUInt32LE(dataIndex + 4);
  const bytesPerSecond = sampleRate * channels * (bits / 8);
  return bytesPerSecond > 0 ? dataBytes / bytesPerSecond : null;
};

/** Whisper token'larını düz metne çevirir (baştaki boşluk kelime sınırıdır). */
const tokensToText = (captions) =>
  captions
    .map((caption) => String(caption.text ?? ""))
    .join("")
    .replace(/\s+/g, " ")
    .trim();

/** `node tools/whisper.mjs …` çağırır; çıktının son JSON satırını ayrıştırır. */
const runWhisper = (args) => {
  const started = process.hrtime.bigint();
  const result = spawnSync(process.execPath, ["tools/whisper.mjs", ...args], {
    encoding: "utf8",
  });
  const seconds = Number(process.hrtime.bigint() - started) / 1e9;
  const stdout = (result.stdout ?? "").trim();
  const lastLine = stdout.split(/\r?\n/).filter(Boolean).pop() ?? "";
  let payload = null;
  try {
    payload = JSON.parse(lastLine);
  } catch {
    payload = { parseError: true, raw: lastLine.slice(0, 400) };
  }
  return {
    status: result.status,
    seconds: Number(seconds.toFixed(2)),
    payload,
    stderr: (result.stderr ?? "").trim(),
  };
};

const percent = (value) => `${(value * 100).toFixed(1)}%`;

const main = () => {
  const options = parseArgs(process.argv.slice(2));
  if (!existsSync(options.input)) {
    console.error(`Fixture bulunamadı: ${options.input}`);
    return 2;
  }
  const audioSeconds = wavSeconds(options.input);
  if (options.referenceFile) {
    if (!existsSync(options.referenceFile)) {
      console.error(`Referans metin bulunamadı: ${options.referenceFile}`);
      return 2;
    }
    options.reference = readFileSync(options.referenceFile, "utf8").replace(/\s+/g, " ").trim();
  }
  options.referenceFile = options.referenceFile ?? null;
  const models = options.models.length > 0 ? options.models : [DEFAULT_MODEL];
  console.log(
    `Matris: ${models.length} model · fixture ${path.basename(options.input)}` +
      (audioSeconds ? ` (${audioSeconds.toFixed(2)} sn)` : "") +
      ` · dil ${options.language}`,
  );

  const rows = [];
  for (const model of models) {
    const entry = MODEL_CATALOG[model];
    console.log(`\n[${model}] ${entry.label} · ${Math.round(entry.bytes / 1e6)} MB`);

    const install = runWhisper(["install", "--model", model]);
    const installed = install.status === 0 && install.payload && !install.payload.parseError;
    console.log(
      installed
        ? `  kurulum: ${install.seconds} sn (${install.payload.installed ? "hazır" : "?"})`
        : `  kurulum BAŞARISIZ (çıkış ${install.status})`,
    );
    if (!installed) {
      rows.push({ model, label: entry.label, ok: false, stage: "install" });
      continue;
    }

    const verify = runWhisper(["verify", "--model", model]);
    const verified = verify.payload?.ok === true;
    console.log(`  doğrulama: ${verified ? "SHA-256 eşleşti" : "BAŞARISIZ"}`);
    if (!verified) {
      rows.push({ model, label: entry.label, ok: false, stage: "verify" });
      continue;
    }

    const transcribe = runWhisper([
      "transcribe",
      "--input",
      options.input,
      "--model",
      model,
      "--language",
      options.language,
    ]);
    const captions = transcribe.payload?.captions ?? [];
    if (transcribe.status !== 0 || captions.length === 0) {
      console.log(`  transkript BAŞARISIZ (çıkış ${transcribe.status})`);
      rows.push({ model, label: entry.label, ok: false, stage: "transcribe" });
      continue;
    }

    const hypothesis = tokensToText(captions);
    const score = wordErrorRate(options.reference, hypothesis, options.language);
    const realtimeFactor = audioSeconds ? transcribe.seconds / audioSeconds : null;
    console.log(
      `  transkript: ${transcribe.seconds} sn` +
        (realtimeFactor ? ` (${realtimeFactor.toFixed(2)}× gerçek zaman)` : "") +
        ` · WER ${percent(score.wer)}`,
    );
    console.log(`  "${hypothesis}"`);

    rows.push({
      model,
      label: entry.label,
      bytes: entry.bytes,
      sha256: entry.sha256,
      ok: true,
      installSeconds: install.seconds,
      transcribeSeconds: transcribe.seconds,
      realtimeFactor,
      captions: captions.length,
      wer: Number(score.wer.toFixed(4)),
      referenceWords: score.referenceWords,
      hypothesisWords: score.actualWords,
      hypothesis,
    });
  }

  const report = {
    capturedAt: new Date().toISOString().slice(0, 10),
    fixture: {
      file: options.input.split(path.sep).join("/"),
      audioSeconds: audioSeconds ? Number(audioSeconds.toFixed(2)) : null,
      source: "Windows SAPI (Microsoft Zira Desktop), sentetik konuşma",
      language: options.language,
      referenceFile: options.referenceFile
        ? options.referenceFile.split(path.sep).join("/")
        : null,
      reference: options.reference,
    },
    runtime: {
      whisperCppVersion: WHISPER_CPP_VERSION,
      note: "whisper.cpp 1.5.5 large-v3-turbo modelini çözemiyordu (unknown DTW preset); sürüm 1.7.6'ya yükseltildi.",
    },
    note:
      "Sentetik İngilizce fixture; WER modellerin birbirine göre sırasını gösterir, " +
      "gerçek kayıt/IoT başarımını değil. Türkçe WER ölçülmedi (kurulu Türkçe ses yok).",
    rows,
  };

  mkdirSync(path.dirname(options.json), { recursive: true });
  writeFileSync(options.json, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  console.log("\n| Model | Kurulum | Transkript | RTF | WER |");
  console.log("| --- | --- | --- | --- | --- |");
  for (const row of rows) {
    if (!row.ok) {
      console.log(`| ${row.label} | başarısız (${row.stage}) | — | — | — |`);
      continue;
    }
    console.log(
      `| ${row.label} | ${row.installSeconds} sn | ${row.transcribeSeconds} sn | ` +
        `${row.realtimeFactor?.toFixed(2)}× | ${percent(row.wer)} |`,
    );
  }
  console.log(`\nRapor: ${options.json}`);

  const failures = rows.filter((row) => !row.ok).length;
  return failures === 0 ? 0 : 1;
};

if (process.argv[1] && process.argv[1].endsWith("whisper-matrix.mjs")) {
  process.exit(main());
}
