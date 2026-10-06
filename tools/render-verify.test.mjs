import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, open, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  decodeEdges,
  findFfmpeg,
  findFfprobe,
  probeAudioStream,
  probeMedia,
} from "./loudness.mjs";

/**
 * A/01: Çıktı doğrulaması gerçek dosyalarla sınanır. Geçerli sessiz çıktı
 * kabul, sesi eksik çıktı ve kesilmiş çıktı reddedilmelidir.
 */
const ffmpeg = findFfmpeg();
const ffprobe = findFfprobe(ffmpeg);
const source = path.join(process.cwd(), "public", "emoji", "fire-0.5x.mp4");

const run = (args) => {
  const result = spawnSync(ffmpeg, ["-v", "error", "-y", ...args], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
};

test("geçerli sessiz video kabul edilir, seste ısrar edilirse reddedilir", { skip: !ffmpeg || !ffprobe }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kadraj-verify-"));
  const silent = path.join(dir, "sessiz.mp4");
  try {
    run(["-t", "2", "-i", source, "-c", "copy", silent]);
    const videoOnly = await probeMedia(ffprobe, silent, { expectVideo: true });
    assert.equal(videoOnly.ok, true, videoOnly.reason);
    assert.ok(videoOnly.videoStreams >= 1);
    assert.ok(videoOnly.duration > 0);

    const wantsAudio = await probeMedia(ffprobe, silent, { expectVideo: true, expectAudio: true });
    assert.equal(wantsAudio.ok, false);
    assert.match(wantsAudio.reason, /ses/);
    assert.equal((await probeAudioStream(ffprobe, silent)).ok, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("sesli video iki doğrulamadan da geçer", { skip: !ffmpeg || !ffprobe }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kadraj-verify-"));
  const video = path.join(dir, "sesli.mp4");
  try {
    run(["-t", "2", "-i", source, "-f", "lavfi", "-i", "sine=frequency=440:duration=2:sample_rate=48000", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", video]);
    const result = await probeMedia(ffprobe, video, { expectVideo: true, expectAudio: true });
    assert.equal(result.ok, true, result.reason);
    assert.equal(result.audioStreams, 1);
    assert.equal((await probeAudioStream(ffprobe, video)).ok, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("kesilmiş dosya kenar çözümünde reddedilir", { skip: !ffmpeg || !ffprobe }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kadraj-verify-"));
  const complete = path.join(dir, "tam.mp4");
  const truncated = path.join(dir, "kesik.mp4");
  try {
    run(["-t", "3", "-i", source, "-c", "copy", complete]);
    const bytes = await readFile(complete);
    await writeFile(truncated, bytes.subarray(0, Math.floor(bytes.length * 0.55)));
    assert.ok((await stat(truncated)).size > 0);

    const probe = await probeMedia(ffprobe, truncated, { expectVideo: true });
    const edges = probe.ok ? await decodeEdges(ffmpeg, truncated, probe.duration) : probe;
    assert.equal(edges.ok, false, "kesik dosya kabul edilmemeli");
    assert.ok(String(edges.reason ?? "").length > 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("boş dosya reddedilir", { skip: !ffmpeg || !ffprobe }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kadraj-verify-"));
  const empty = path.join(dir, "bos.mp4");
  try {
    const handle = await open(empty, "w");
    await handle.close();
    const probe = await probeMedia(ffprobe, empty, { expectVideo: true });
    assert.equal(probe.ok, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
