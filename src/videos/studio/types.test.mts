import assert from "node:assert/strict";
import test from "node:test";
import {
  convertSpecFps,
  createStudioSpec,
  normalizeSpec,
  sceneFrames,
  sceneStarts,
  studioDuration,
  transitionOverlap,
} from "./types.ts";

const base = createStudioSpec("editorial", "Test");

test("sceneFrames en az bir kare döndürür", () => {
  assert.equal(sceneFrames({ ...base.scenes[0], durationInFrames: 0 }), 1);
  assert.equal(sceneFrames({ ...base.scenes[0], durationInFrames: 89.6 }), 90);
});

test("geçiş örtüşmesi en kısa sahnenin yarısını aşmaz", () => {
  const spec = {
    ...base,
    scenes: base.scenes.map((scene) => ({ ...scene, durationInFrames: 40 })),
    transition: "fade" as const,
    transitionFrames: 30,
  };
  assert.equal(transitionOverlap(spec), 20);
  assert.equal(transitionOverlap({ ...spec, transition: "none" }), 0);
});

test("toplam süre örtüşmeleri düşer", () => {
  const spec = {
    ...base,
    scenes: base.scenes.map((scene) => ({ ...scene, durationInFrames: 120 })),
    transition: "fade" as const,
    transitionFrames: 12,
  };
  assert.equal(studioDuration(spec), 120 * 3 - 12 * 2);
});

test("sahne başlangıçları örtüşmeli hesaplanır", () => {
  const spec = {
    ...base,
    scenes: base.scenes.map((scene) => ({ ...scene, durationInFrames: 120 })),
    transition: "fade" as const,
    transitionFrames: 12,
  };
  assert.deepEqual(sceneStarts(spec), [0, 108, 216]);
});

test("normalizeSpec bozuk alanları güvenli değerlere çeker", () => {
  const broken = {
    ...base,
    fps: 0,
    width: -50,
    height: 99999,
    accent: "not-a-color",
    scenes: [
      {
        id: "same",
        layout: "bilinmeyen",
        durationInFrames: -4,
        bullets: "yanlış",
        images: ["../gizli.png", "niko/ok.png"],
      },
      {
        id: "same",
        layout: "feature",
        durationInFrames: 90,
        bullets: ["a"],
        images: [],
      },
    ],
    music: { src: "../kacak.mp3", volume: 5 },
    voiceovers: [{ id: "vo", src: "", startFrame: -2 }],
    transition: "bozuk",
    transitionFrames: 999,
    renderPreset: "ultra",
  };

  const normalized = normalizeSpec(broken as never);
  assert.equal(normalized.fps, 30);
  assert.equal(normalized.width, 320);
  assert.equal(normalized.height, 3840);
  assert.equal(normalized.accent, "#1F4FD8");
  assert.equal(normalized.scenes.length, 2);
  assert.equal(normalized.scenes[0].layout, "intro");
  assert.equal(normalized.scenes[0].durationInFrames, 1);
  assert.deepEqual(normalized.scenes[0].bullets, []);
  assert.deepEqual(normalized.scenes[0].images, ["niko/ok.png"]);
  assert.notEqual(normalized.scenes[0].id, normalized.scenes[1].id);
  assert.equal(normalized.music, null);
  assert.equal(normalized.voiceovers.length, 0);
  assert.equal(normalized.transition, "fade");
  assert.equal(normalized.transitionFrames, 60);
  assert.equal(normalized.renderPreset, "balanced");
});

test("normalizeSpec boş sahne listesini doldurur", () => {
  const normalized = normalizeSpec({ ...base, scenes: [] } as never);
  assert.equal(normalized.scenes.length, 1);
  assert.equal(normalized.scenes[0].layout, "intro");
});

test("normalizeSpec seslendirme motorunu doğrular ve klibe taşır", () => {
  const fallback = normalizeSpec({ ...base, ttsEngine: "bilinmeyen" } as never);
  assert.equal(fallback.ttsEngine, "antalia");

  const selected = normalizeSpec({ ...base, ttsEngine: "piper" } as never);
  assert.equal(selected.ttsEngine, "piper");

  const clip = normalizeSpec({
    ...base,
    voiceovers: [
      {
        id: "vo",
        src: "niko/audio/vo.wav",
        startFrame: 0,
        volume: 1,
        engine: "ema-lightning",
      },
      {
        id: "vo-2",
        src: "niko/audio/vo.wav",
        startFrame: 0,
        volume: 1,
        engine: "bozuk",
      },
    ],
  } as never);
  assert.equal(clip.voiceovers[0].engine, "ema-lightning");
  assert.equal(clip.voiceovers[1].engine, undefined);
});

test("fps dönüşümü saniye cinsinden zamanlamayı korur", () => {
  const spec = {
    ...base,
    fps: 30,
    transitionFrames: 12,
    scenes: base.scenes.map((scene) => ({ ...scene, durationInFrames: 150 })),
    voiceovers: [
      {
        id: "vo-1",
        src: "niko/audio/vo.wav",
        startFrame: 120,
        volume: 1,
        trimStart: 30,
        playFrames: 60,
      },
    ],
  };
  const converted = convertSpecFps(spec, 60);
  assert.equal(converted.fps, 60);
  assert.equal(converted.scenes[0].durationInFrames, 300);
  assert.equal(converted.transitionFrames, 24);
  assert.equal(converted.voiceovers[0].startFrame, 240);
  assert.equal(converted.voiceovers[0].trimStart, 60);
  assert.equal(converted.voiceovers[0].playFrames, 120);
  assert.equal(converted.voiceovers[0].startFrame / 60, spec.voiceovers[0].startFrame / 30);
});
