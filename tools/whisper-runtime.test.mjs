import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import {
  isRuntimeVersionCurrent,
  markRuntimeVersion,
  normalizeRuntimeLayout,
  parseVersion,
  readRuntimeVersion,
  runtimeExecutablePath,
  usesWhisperCli,
} from "./whisper-runtime.mjs";

const scratch = (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "kadraj-whisper-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test("parseVersion üç parçalı sürümü çözer, diğerlerini reddeder", () => {
  assert.deepEqual(parseVersion("1.7.6"), [1, 7, 6]);
  assert.equal(parseVersion("1.7"), null);
  assert.equal(parseVersion("1.7.6.1"), null);
  assert.equal(parseVersion("1.x.6"), null);
  assert.equal(parseVersion(""), null);
});

test("usesWhisperCli 1.7.4 sınırını uygular", () => {
  assert.equal(usesWhisperCli("1.5.5"), false);
  assert.equal(usesWhisperCli("1.7.3"), false);
  assert.equal(usesWhisperCli("1.7.4"), true);
  assert.equal(usesWhisperCli("1.7.6"), true);
  assert.equal(usesWhisperCli("1.8.0"), true);
  assert.equal(usesWhisperCli("2.0.0"), true);
  assert.equal(usesWhisperCli("geçersiz"), false);
});

test("runtimeExecutablePath sürüme göre main.exe veya whisper-cli.exe verir", () => {
  assert.equal(
    runtimeExecutablePath("C:/x", "1.5.5"),
    path.join("C:/x", "main.exe"),
  );
  assert.equal(
    runtimeExecutablePath("C:/x", "1.7.6"),
    path.join("C:/x", "build", "bin", "whisper-cli.exe"),
  );
});

test("normalizeRuntimeLayout Release klasörünü build/bin altına taşır", (t) => {
  const dir = scratch(t);
  const release = path.join(dir, "Release");
  mkdirSync(release, { recursive: true });
  writeFileSync(path.join(release, "whisper-cli.exe"), "exe");
  writeFileSync(path.join(release, "ggml.dll"), "dll");

  const moved = normalizeRuntimeLayout(dir, "1.7.6");

  assert.equal(moved, 2);
  assert.equal(existsSync(release), false);
  assert.equal(existsSync(path.join(dir, "build", "bin", "whisper-cli.exe")), true);
  assert.equal(existsSync(path.join(dir, "build", "bin", "ggml.dll")), true);
});

test("normalizeRuntimeLayout Release yoksa hiçbir şey yapmaz", (t) => {
  const dir = scratch(t);
  assert.equal(normalizeRuntimeLayout(dir, "1.7.6"), 0);
  assert.equal(existsSync(path.join(dir, "build")), false);
});

test("sürüm işareti yazılır ve okunur", (t) => {
  const dir = scratch(t);
  assert.equal(readRuntimeVersion(dir), null);
  assert.equal(isRuntimeVersionCurrent(dir, "1.7.6"), false);

  markRuntimeVersion(dir, "1.7.6");

  assert.equal(readRuntimeVersion(dir), "1.7.6");
  assert.equal(isRuntimeVersionCurrent(dir, "1.7.6"), true);
  assert.equal(isRuntimeVersionCurrent(dir, "1.5.5"), false);
});

test("boş işaret dosyası eski sürüm sayılır", (t) => {
  const dir = scratch(t);
  writeFileSync(path.join(dir, ".kadraj-runtime"), "\n", "utf8");
  assert.equal(readRuntimeVersion(dir), null);
  assert.equal(isRuntimeVersionCurrent(dir, "1.7.6"), false);
});

test("markRuntimeVersion klasörü yoksa oluşturur", (t) => {
  const dir = path.join(scratch(t), "yeni", "klasör");
  markRuntimeVersion(dir, "1.7.6");
  assert.equal(isRuntimeVersionCurrent(dir, "1.7.6"), true);
});
