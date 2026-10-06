import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { findFfmpeg, findFfprobe, normalizeSeparateAudio, probeAudioStream } from "./loudness.mjs";

/**
 * Gerçek ffmpeg ile uçtan uca ses birleştirme. K-01'deki gibi sürüme bağlı bir
 * ffprobe seçeneği geri gelirse bu test kırmızı olur; sahte dosya kullanılmaz.
 */
const ffmpeg = findFfmpeg();
const ffprobe = findFfprobe(ffmpeg);

const run = (args) => {
  const result = spawnSync(ffmpeg, ["-v", "error", "-y", ...args], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
};

test("gerçek ffmpeg: sesi birleştirir, doğrular ve sessiz dosyayı reddeder", { skip: !ffmpeg || !ffprobe }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kadraj-audio-"));
  const video = path.join(dir, "kaynak.mp4");
  const audio = path.join(dir, "kaynak.mp4.audio.m4a");
  const silent = path.join(dir, "sessiz.mp4");
  const source = path.join(process.cwd(), "public", "emoji", "fire-0.5x.mp4");
  try {
    // Compositor ffmpeg'i kaynak üretici filtreleri içermez; depo medyası kullanılır.
    run(["-t", "2", "-i", source, "-c", "copy", video]);
    run(["-t", "2", "-i", source, "-c", "copy", silent]);
    run(["-f", "lavfi", "-i", "sine=frequency=440:duration=2:sample_rate=48000", "-c:a", "aac", "-b:a", "192k", "-f", "mp4", audio]);
    assert.equal((await probeAudioStream(ffprobe, audio)).ok, true);

    let stages = [];
    const result = await normalizeSeparateAudio({ videoFile: video, audioFile: audio, ffmpeg, stage: (s) => stages.push(s) });
    assert.equal(result.skipped, false, result.reason);

    const check = await probeAudioStream(ffprobe, video);
    assert.equal(check.ok, true, check.reason);
    const probe = spawnSync(ffprobe, ["-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_name", "-of", "csv=p=0", video], { encoding: "utf8" });
    assert.match(probe.stdout.trim(), /^aac/);
    assert.ok((await stat(video)).size > 0);
    assert.ok(stages.length > 0);

    // Birleştirme başarısız olursa özgün ses korunur.
    const broken = path.join(dir, "bozuk.audio.m4a");
    await rm(broken, { force: true });
    run(["-t", "2", "-i", source, "-c", "copy", silent]);
    const failure = await normalizeSeparateAudio({ videoFile: silent, audioFile: broken, ffmpeg }).catch((error) => error);
    assert.ok(failure instanceof Error);
    assert.equal((await readFile(silent)).length > 0, true);
    assert.equal((await probeAudioStream(ffprobe, silent)).ok, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
