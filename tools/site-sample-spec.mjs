/**
 * Sitedeki örnek video için şablon spec'ini üretir.
 * Kullanım: node tools/site-sample-spec.mjs <çıktı.json> [storyId]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { STORY_PRESETS, createStudioSpecFromStory } from "../src/videos/studio/stories.ts";
import { studioDuration } from "../src/videos/studio/types.ts";

const [, , outPath = ".cache/site-sample/spec.json", storyId = "product"] = process.argv;
const story = STORY_PRESETS[storyId];
if (!story) {
  console.error(`Bilinmeyen şablon: ${storyId}`);
  process.exit(1);
}

const spec = createStudioSpecFromStory(storyId, story.label);
spec.id = `site-sample-${storyId}`;
spec.name = story.label;

// Web örneği sessizdir: TTS ve müzik dosyası gerektirmez.
spec.music = null;
spec.voiceovers = [];
spec.sfx = [];
spec.captions = [];
spec.captionsEnabled = false;

const absolute = path.resolve(outPath);
mkdirSync(path.dirname(absolute), { recursive: true });
writeFileSync(absolute, `${JSON.stringify(spec, null, 2)}\n`);

const frames = studioDuration(spec);
console.log(
  `${outPath} · ${spec.width}×${spec.height} · ${spec.fps} fps · ${frames} kare ` +
    `(${Math.round(frames / spec.fps)} sn) · ${spec.scenes.length} sahne`,
);
