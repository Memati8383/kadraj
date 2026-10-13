import { createHash } from "node:crypto";
import { readdir, stat, rm, rmdir } from "node:fs/promises";
import path from "node:path";

export const THUMB_CACHE_LIMIT = 500 * 1024 * 1024;

/** Include every non-audio visual setting, not a brittle allowlist. */
export const sceneCacheKey = ({ spec, index, frame, total, sourceKey, compositionId }) => {
  const { scenes, id, name, updatedAt, music, voiceovers, sfx, renderPreset, ttsEngine, ...visuals } = spec;
  void id; void name; void updatedAt; void music; void voiceovers; void sfx; void renderPreset; void ttsEngine;
  // At the midpoint, neighboring scenes matter only while transitions overlap.
  const duration = Math.max(1, Math.round(Number(scenes[index].durationInFrames) || 1));
  const requested = spec.transition && spec.transition !== "none" ? Number(spec.transitionFrames ?? 12) : 0;
  const shortest = Math.min(...scenes.map(scene => Math.max(1, Number(scene.durationInFrames) || 1)));
  const overlap = Math.min(requested, Math.max(0, Math.floor(shortest / 2)));
  const midpoint = Math.floor(duration / 2);
  return createHash("sha256").update(JSON.stringify({
    visuals, scene: scenes[index], frame, total, sourceKey, compositionId,
    previous: midpoint < overlap ? scenes[index - 1] : undefined,
    next: duration - midpoint <= overlap ? scenes[index + 1] : undefined,
  })).digest("hex");
};

/** Oldest access (mtime) first; active request files are never removed. */
export const pruneThumbCache = async (root, { limit = THUMB_CACHE_LIMIT, protect = [] } = {}) => {
  const files = [];
  const directories = [];
  const collect = async dir => {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); }
    catch (error) { if (error.code === "ENOENT") return; throw error; }
    for (const entry of entries) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) { await collect(file); directories.push(file); }
      else if (entry.isFile()) {
        try { const info = await stat(file); files.push({ file, size: info.size, time: info.mtimeMs }); }
        catch (error) { if (error.code !== "ENOENT") throw error; }
      }
    }
  };
  await collect(root);
  let bytes = files.reduce((sum, file) => sum + file.size, 0);
  for (const file of files.sort((a, b) => a.time - b.time)) {
    if (bytes <= limit) break;
    if (protect.some(dir => file.file === dir || file.file.startsWith(`${dir}${path.sep}`))) continue;
    await rm(file.file, { force: true });
    bytes -= file.size;
  }
  for (const dir of directories) {
    try { await rmdir(dir); } catch (error) {
      if (!["ENOTEMPTY", "ENOENT", "EEXIST"].includes(error.code)) throw error;
    }
  }
  return bytes;
};
