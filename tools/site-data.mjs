#!/usr/bin/env node
/**
 * `src/videos/studio/stories.ts` içindeki gerçek şablon verisini
 * `site/templates.json` dosyasına yazar. Site bu dosyayı okuyarak
 * şablon detaylarını gösterir; veri elle kopyalanmaz.
 *
 * Kullanım: npm run site:data
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import {
  EFFECT_LABELS,
  LAYOUT_LABELS,
  TEMPLATE_PRESETS,
  TRANSITION_LABELS,
} from "../src/videos/studio/types.ts";
import {
  STORY_ORDER,
  STORY_PRESETS,
  storyDurationSeconds,
} from "../src/videos/studio/stories.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const stories = STORY_ORDER.map((id) => {
  const story = STORY_PRESETS[id];
  const look = TEMPLATE_PRESETS[story.template];

  return {
    id,
    label: story.label,
    description: story.description,
    seconds: storyDurationSeconds(story),
    width: story.width,
    height: story.height,
    fps: story.fps,
    look: story.template,
    lookLabel: look.label,
    lookDescription: look.description,
    transition: story.transition,
    transitionLabel: TRANSITION_LABELS[story.transition],
    captions: story.captionsEnabled ?? false,
    watermark: story.watermark ?? "",
    scenes: story.scenes.map((scene) => ({
      layout: scene.layout,
      layoutLabel: LAYOUT_LABELS[scene.layout],
      kicker: scene.kicker,
      title: scene.title,
      subtitle: scene.subtitle,
      bullets: scene.bullets ?? [],
      effect: scene.effect ?? null,
      effectLabel: scene.effect ? EFFECT_LABELS[scene.effect] : null,
      seconds: Math.round((scene.durationInFrames / story.fps) * 10) / 10,
    })),
  };
});

const payload = {
  note: "src/videos/studio/stories.ts dosyasından üretildi. Elle düzenlemeyin.",
  stories,
};

const target = path.join(root, "site", "templates.json");
writeFileSync(target, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`site/templates.json yazıldı (${stories.length} şablon).`);
if (!process.stdout.isTTY) {
  // GitHub Actions gibi ortamlarda log sade kalsın.
}
