import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, utimes, stat, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { sceneCacheKey, pruneThumbCache } from "./thumb-cache.mjs";

const spec = { id: "test", name: "Ad", transition: "fade", transitionFrames: 12,
  fps: 30, scenes: Array.from({ length: 3 }, (_, i) => ({ title: `Sahne ${i}`, durationInFrames: 90 })) };
const key = (value, index = 0, extra = {}) => sceneCacheKey({ spec: value, index, frame: 45 + index * 78, total: 246, sourceKey: "v1", compositionId: "StudioFilm", ...extra });
test("metin değişimi yalnızca ilgili sahneyi yeniler", () => {
  const changed = structuredClone(spec); changed.scenes[1].title = "Yeni";
  assert.equal(key(spec, 0), key(changed, 0));
  assert.notEqual(key(spec, 1), key(changed, 1));
  assert.equal(key(spec, 2), key(changed, 2));
});
test("altyazı, bulanıklık, kaynak ve kompozisyon önbelleği geçersiz kılar", () => {
  for (const change of [{ captionsEnabled: true }, { captions: [{ text: "Altyazı" }] }, { motionBlur: true }, { accent: "red" }]) {
    assert.notEqual(key(spec), key({ ...spec, ...change }));
  }
  assert.notEqual(key(spec), key(spec, 0, { sourceKey: "v2" }));
  assert.notEqual(key(spec), key(spec, 0, { compositionId: "Other" }));
});
test("kayıt zamanı, ad ve ses görsel anahtarı değiştirmez", () => {
  assert.equal(key(spec), key({ ...spec, name: "Yeni ad", updatedAt: "now", music: { src: "ses" } }));
});
test("LRU en eski dosyayı siler, aktif dosyayı ve sınırı korur", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kadraj-thumb-"));
  try {
    const old = path.join(dir, "old.png"), active = path.join(dir, "active.png"), recent = path.join(dir, "recent.png");
    for (const file of [old, active, recent]) await writeFile(file, Buffer.alloc(10));
    await utimes(old, new Date(0), new Date(0));
    assert.equal(await pruneThumbCache(dir, { limit: 20, protect: [active] }), 20);
    await assert.rejects(stat(old), { code: "ENOENT" });
    assert.equal((await stat(active)).size, 10);
    assert.equal((await stat(recent)).size, 10);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
