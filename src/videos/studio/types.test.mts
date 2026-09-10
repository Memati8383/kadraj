import assert from "node:assert/strict";
import test from "node:test";
import {
  convertSpecFps,
  createStudioSpec,
  normalizeSpec,
  sceneFrames,
  sceneStarts,
  studioDuration,
  clipLengthFrames,
  trimClipStart,
  TEMPLATE_PRESETS,
  transitionOverlap,
} from "./types.ts";
import {
  applyStoryToSpec,
  createStudioSpecFromStory,
  STORY_ORDER,
  STORY_PRESETS,
  storyDurationFrames,
} from "./stories.ts";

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
        images: ["../gizli.png", "projects/niko/ok.png"],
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
  assert.deepEqual(normalized.scenes[0].images, ["projects/niko/ok.png"]);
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

test("normalizeSpec sahne video yolunu doğrular", () => {
  const normalized = normalizeSpec({
    ...base,
    scenes: [
      { ...base.scenes[0], video: "studio/proje/video/klip.mp4" },
      { ...base.scenes[1], video: "../kacak.mp4" },
      { ...base.scenes[2], video: "C:/gizli.mp4" },
    ],
  } as never);
  assert.equal(normalized.scenes[0].video, "studio/proje/video/klip.mp4");
  assert.equal(normalized.scenes[1].video, undefined);
  assert.equal(normalized.scenes[2].video, undefined);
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
        src: "projects/niko/audio/vo.wav",
        startFrame: 0,
        volume: 1,
        engine: "ema-lightning",
      },
      {
        id: "vo-2",
        src: "projects/niko/audio/vo.wav",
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
        src: "projects/niko/audio/vo.wav",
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

test("her hazır hikâye geçerli ve medyasız bir spec üretir", () => {
  for (const id of STORY_ORDER) {
    const preset = STORY_PRESETS[id];
    const spec = createStudioSpecFromStory(id, `Test ${id}`);

    assert.ok(spec.scenes.length > 0, `${id}: sahne yok`);
    assert.equal(spec.width, preset.width);
    assert.equal(spec.height, preset.height);
    assert.equal(spec.fps, preset.fps);
    assert.equal(spec.transition, preset.transition);
    assert.equal(spec.transitionFrames, preset.transitionFrames);
    assert.equal(studioDuration(spec), storyDurationFrames(preset));
    assert.equal(spec.music, null);
    assert.equal(spec.voiceovers.length, 0);
    assert.equal(spec.sfx.length, 0);
    assert.equal(spec.captions?.length, 0);

    const ids = new Set(spec.scenes.map((scene) => scene.id));
    assert.equal(ids.size, spec.scenes.length, `${id}: sahne kimlikleri benzersiz değil`);

    for (const scene of spec.scenes) {
      assert.ok(scene.durationInFrames >= 1, `${id}: geçersiz sahne süresi`);
      assert.deepEqual(scene.images, [], `${id}: şablon medya gömüyor`);
      assert.ok(scene.title.trim().length > 0, `${id}: başlık boş`);
    }
  }
});

test("dikey sosyal şablon 9:16 ve 15 saniyedir", () => {
  const spec = createStudioSpecFromStory("social", "Dikey");
  assert.equal(spec.width, 1080);
  assert.equal(spec.height, 1920);
  assert.equal(studioDuration(spec), 450);
  assert.equal(studioDuration(spec) / spec.fps, 15);
  assert.equal(spec.motionBlur, true);
  assert.equal(spec.captionsEnabled, false);
  assert.ok((spec.watermark ?? "").length > 0);
});

test("görünüm seçimi yalnızca görsel alanları değiştirir", () => {
  const editorial = createStudioSpecFromStory("product", "Ürün", "editorial");
  const tech = createStudioSpecFromStory("product", "Ürün", "tech");

  assert.equal(editorial.template, "editorial");
  assert.equal(tech.template, "tech");
  assert.equal(tech.accent, TEMPLATE_PRESETS.tech.accent);
  assert.equal(tech.background, TEMPLATE_PRESETS.tech.background);
  assert.equal(tech.font, TEMPLATE_PRESETS.tech.font);
  assert.equal(tech.scenes.length, editorial.scenes.length);
  assert.equal(tech.transition, editorial.transition);
  assert.equal(
    tech.scenes.map((scene) => scene.title).join("|"),
    editorial.scenes.map((scene) => scene.title).join("|"),
  );
});

test("applyStoryToSpec akışı değiştirir ve kimliği korur", () => {
  const source = createStudioSpecFromStory("product", "Kaynak");
  const next = applyStoryToSpec(source, "howto", "replace");
  assert.equal(next.id, source.id);
  assert.equal(next.name, source.name);
  assert.equal(next.scenes.length, STORY_PRESETS.howto.scenes.length);
  assert.equal(next.scenes[0].title, STORY_PRESETS.howto.scenes[0].title);
  assert.equal(next.voiceovers.length, source.voiceovers.length);
});

test("kırpılmış klibin varsayılan süresi kaynakta kalan karelerle sınırlanır", () => {
  const clip = { id: "vo", src: "ses.wav", startFrame: 0, volume: 1, durationFrames: 300, trimStart: 240 };
  assert.equal(clipLengthFrames(clip, 30), 60);
  assert.equal(clipLengthFrames({ ...clip, playFrames: 120 }, 30), 60);
});

test("başlangıç kırpması kaynak sonunu ve zaman çizelgesi başını aşmaz", () => {
  const clip = { id: "vo", src: "ses.wav", startFrame: 4, volume: 1, durationFrames: 100, trimStart: 90, playFrames: 10 };
  assert.deepEqual(trimClipStart(clip, 30, 30), { ...clip, startFrame: 13, trimStart: 99, playFrames: 1 });
  assert.deepEqual(trimClipStart(clip, 30, -30), { ...clip, startFrame: 0, trimStart: 86, playFrames: 14 });
});

test("normalizeSpec bozuk kök nesneyi anlaşılır hatayla reddeder", () => {
  assert.throws(() => normalizeSpec(null), /proje nesnesi bekleniyor/);
});

test("applyStoryToSpec akışın sonuna ekler ve kimlikleri benzersiz tutar", () => {
  const source = createStudioSpecFromStory("event", "Etkinlik");
  const next = applyStoryToSpec(source, "company", "append");
  assert.equal(
    next.scenes.length,
    source.scenes.length + STORY_PRESETS.company.scenes.length,
  );
  assert.equal(new Set(next.scenes.map((scene) => scene.id)).size, next.scenes.length);
});

test("applyStoryToSpec kare hızını korur ve süreleri ölçekler", () => {
  const source = { ...createStudioSpecFromStory("product", "Ölçek"), fps: 60 };
  const next = applyStoryToSpec(source, "product", "replace");
  assert.equal(next.fps, 60);
  const ratio = 60 / STORY_PRESETS.product.fps;
  assert.equal(
    next.scenes[0].durationInFrames,
    Math.round(STORY_PRESETS.product.scenes[0].durationInFrames * ratio),
  );
  assert.equal(next.transition, STORY_PRESETS.product.transition);
});
