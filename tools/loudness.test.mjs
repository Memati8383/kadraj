import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { normalizeSeparateAudio } from "./loudness.mjs";

test("birleştirme girdisi eksikse başarı dönmez ve özgün ses silinmez", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kadraj-audio-test-"));
  const audioFile = path.join(dir, "original.m4a");
  try {
    await writeFile(audioFile, "original audio");
    await assert.rejects(normalizeSeparateAudio({
      videoFile: path.join(dir, "missing.mp4"), audioFile, ffmpeg: "unused-ffmpeg",
    }), /ses\/video dosyası yok/);
    assert.equal(await readFile(audioFile, "utf8"), "original audio");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("ffmpeg çalışmazsa mux hatası aşama/kod/stderr ile döner ve ses korunur", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kadraj-audio-test-"));
  const videoFile = path.join(dir, "video.mp4");
  const audioFile = path.join(dir, "original.m4a");
  const broken = path.join(dir, "calismayan-ffmpeg.exe");
  try {
    await writeFile(videoFile, "fake video");
    await writeFile(audioFile, "original audio");
    const error = await normalizeSeparateAudio({
      videoFile,
      audioFile,
      ffmpeg: broken,
    }).then(
      () => null,
      (reason) => reason,
    );
    assert.ok(error, "mux başarısızken hata beklenir");
    assert.equal(error.stage, "mux");
    assert.equal(error.code, -1);
    assert.ok(error.stderr.length > 0, "stderr taşınmalı");
    assert.match(error.message, /birleştirilemedi/);
    assert.equal(await readFile(audioFile, "utf8"), "original audio");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
