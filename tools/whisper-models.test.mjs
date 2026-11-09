import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  downloadSource,
  verifyFile,
} from "./whisper-models.mjs";

const PAYLOAD = Buffer.alloc(96 * 1024);
for (let index = 0; index < PAYLOAD.length; index += 1) {
  PAYLOAD[index] = (index * 31 + 7) % 256;
}
const SHA = createHash("sha256").update(PAYLOAD).digest("hex");

/** Küçük model sunucusu: Range destekler, ilk isteği yarıda kesebilir. */
const startServer = async ({ truncateFirst = false, ignoreRange = false, corrupt = false } = {}) => {
  const state = { ranges: [], requests: 0 };
  const body = corrupt
    ? Buffer.from(PAYLOAD.map((value) => value ^ 0xff))
    : PAYLOAD;
  const server = createServer((request, response) => {
    state.requests += 1;
    const range = request.headers.range;
    state.ranges.push(range ?? null);
    let start = 0;
    if (range && !ignoreRange) {
      start = Number(/bytes=(\d+)-/.exec(range)?.[1] ?? 0);
      response.writeHead(206, {
        "content-type": "application/octet-stream",
        "content-length": String(body.length - start),
        "content-range": `bytes ${start}-${body.length - 1}/${body.length}`,
      });
    } else {
      response.writeHead(200, {
        "content-type": "application/octet-stream",
        "content-length": String(body.length),
      });
    }
    if (truncateFirst && state.requests === 1) {
      response.write(body.subarray(start, Math.floor(body.length / 2)));
      setTimeout(() => response.destroy(), 20);
      return;
    }
    response.end(body.subarray(start));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    state,
    url: `http://127.0.0.1:${port}/model.bin`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
};

const withTempDir = (run) => {
  const dir = mkdtempSync(path.join(tmpdir(), "kadraj-whisper-"));
  return Promise.resolve(run(dir)).finally(() => rmSync(dir, { recursive: true, force: true }));
};

test("tam indirme baytları yazar ve SHA-256 doğrular", () =>
  withTempDir(async (dir) => {
    const server = await startServer();
    try {
      const result = await downloadSource({
        model: "fixture",
        url: server.url,
        bytes: PAYLOAD.length,
        sha256: SHA,
        target: path.join(dir, "ggml-fixture.bin"),
        part: path.join(dir, "ggml-fixture.bin.part"),
      });
      assert.equal(result.reused, false);
      assert.deepEqual(readFileSync(result.path), PAYLOAD);
      const verified = await verifyFile(result.path, {
        bytes: PAYLOAD.length,
        sha256: SHA,
      });
      assert.equal(verified.ok, true);
    } finally {
      await server.close();
    }
  }));

test("kesilen indirme Range ile kaldığı yerden devam eder", () =>
  withTempDir(async (dir) => {
    const server = await startServer({ truncateFirst: true });
    try {
      const result = await downloadSource({
        model: "fixture",
        url: server.url,
        bytes: PAYLOAD.length,
        sha256: SHA,
        target: path.join(dir, "ggml-fixture.bin"),
        part: path.join(dir, "ggml-fixture.bin.part"),
        retries: 3,
      });
      assert.deepEqual(readFileSync(result.path), PAYLOAD);
      assert.equal(server.state.requests >= 2, true);
      assert.equal(
        server.state.ranges.some((range) => range && range.startsWith("bytes=")),
        true,
      );
    } finally {
      await server.close();
    }
  }));

test("sunucu Range'i yok sayarsa baştan yazar, bozuk dosya bırakmaz", () =>
  withTempDir(async (dir) => {
    const server = await startServer({ ignoreRange: true });
    try {
      const part = path.join(dir, "ggml-fixture.bin.part");
      const { writeFileSync } = await import("node:fs");
      writeFileSync(part, PAYLOAD.subarray(0, 1000));
      const result = await downloadSource({
        model: "fixture",
        url: server.url,
        bytes: PAYLOAD.length,
        sha256: SHA,
        target: path.join(dir, "ggml-fixture.bin"),
        part,
      });
      assert.deepEqual(readFileSync(result.path), PAYLOAD);
    } finally {
      await server.close();
    }
  }));

test("özet uyuşmazsa model kurulmaz ve yarım dosya silinir", () =>
  withTempDir(async (dir) => {
    const server = await startServer({ corrupt: true });
    try {
      const part = path.join(dir, "ggml-fixture.bin.part");
      await assert.rejects(
        downloadSource({
          model: "fixture",
          url: server.url,
          bytes: PAYLOAD.length,
          sha256: SHA,
          target: path.join(dir, "ggml-fixture.bin"),
          part,
          retries: 0,
        }),
        /özeti eşleşmedi/,
      );
      assert.equal(
        (await import("node:fs")).existsSync(path.join(dir, "ggml-fixture.bin")),
        false,
      );
      assert.equal((await import("node:fs")).existsSync(part), false);
    } finally {
      await server.close();
    }
  }));

test("iptal edilen indirme .part dosyasını korur", () =>
  withTempDir(async (dir) => {
    const server = await startServer();
    const controller = new AbortController();
    try {
      await assert.rejects(
        downloadSource({
          model: "fixture",
          url: server.url,
          bytes: PAYLOAD.length,
          sha256: SHA,
          target: path.join(dir, "ggml-fixture.bin"),
          part: path.join(dir, "ggml-fixture.bin.part"),
          signal: controller.signal,
          onProgress: () => controller.abort(),
        }),
        /iptal/,
      );
      const { existsSync, statSync } = await import("node:fs");
      assert.equal(existsSync(path.join(dir, "ggml-fixture.bin")), false);
      assert.equal(existsSync(path.join(dir, "ggml-fixture.bin.part")), true);
      assert.ok(statSync(path.join(dir, "ggml-fixture.bin.part")).size > 0);
    } finally {
      await server.close();
    }
  }));

test("verifyFile eksik boyutu ve bozuk özeti ayırt eder", () =>
  withTempDir(async (dir) => {
    const file = path.join(dir, "model.bin");
    const { writeFileSync } = await import("node:fs");
    writeFileSync(file, PAYLOAD);
    const short = await verifyFile(file, {
      bytes: PAYLOAD.length + 1,
      sha256: SHA,
    });
    assert.equal(short.ok, false);
    assert.match(short.reason, /eksik indirilmiş/);
    const wrong = await verifyFile(file, {
      bytes: PAYLOAD.length,
      sha256: "0".repeat(64),
    });
    assert.equal(wrong.ok, false);
    assert.match(wrong.reason, /özeti eşleşmedi/);
  }));
