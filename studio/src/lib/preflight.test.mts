import assert from "node:assert/strict";
import test from "node:test";
import { createStudioSpec, studioDuration } from "../../../src/videos/studio/types.ts";
import type { StudioScene, StudioSpec } from "../../../src/videos/studio/types.ts";
import { preflightCounts, runPreflight } from "./preflight.ts";

const base = createStudioSpec("editorial", "Teslim testi");
const scene = (partial: Partial<StudioScene>): StudioScene => ({
  ...base.scenes[0],
  durationInFrames: 60,
  ...partial,
});

const codes = (issues: ReturnType<typeof runPreflight>): string[] =>
  issues.map((issue) => issue.code);

test("video yolu eksikse teslim kontrolü hata verir", () => {
  const spec = {
    ...base,
    scenes: [
      scene({
        layout: "feature",
        video: "studio/proje/video/yok.mp4",
        images: [],
      }),
    ],
  };
  const issues = runPreflight(spec, {
    knownAssets: new Set(["studio/proje/video/var.mp4"]),
  });
  const missing = issues.filter((issue) => issue.code === "missing-asset");
  assert.equal(missing.length, 1);
  assert.match(missing[0].detail, /yok\.mp4/);
  assert.match(missing[0].detail, /videosu/);
});

test("video varsa görsel uyarısı çıkmaz", () => {
  const spec = {
    ...base,
    scenes: [
      scene({
        layout: "gallery",
        video: "studio/proje/video/var.mp4",
        images: [],
      }),
    ],
  };
  const issues = runPreflight(spec, {
    knownAssets: new Set(["studio/proje/video/var.mp4"]),
  });
  assert.deepEqual(codes(issues), []);
});

test("video ve görsel yoksa görsel uyarısı korunur", () => {
  const spec = {
    ...base,
    scenes: [scene({ layout: "split", images: [] })],
  };
  const issues = runPreflight(spec);
  assert.ok(codes(issues).includes("missing-image"));
});

test("kütüphane okunamazsa eksik medya hatası üretilmez", () => {
  const spec = {
    ...base,
    scenes: [scene({ layout: "feature", video: "studio/proje/video/x.mp4" })],
  };
  const issues = runPreflight(spec, { knownAssets: null });
  assert.ok(!codes(issues).includes("missing-asset"));
});

test("eksik marka logosu teslim kontrolünde gösterilir", () => {
  const spec = { ...base, logo: "studio/marka/logo.png" };
  const missing = runPreflight(spec, { knownAssets: new Set() })
    .filter((issue) => issue.code === "missing-asset")
    .filter((issue) => /Marka logosu/.test(issue.detail));
  assert.equal(missing.length, 1);
  assert.match(missing[0].detail, /logo\.png/);
});

/* -------------------------------------------------------------------------
 * Aşağıdaki testler `runPreflight` içindeki her kuralı en az bir kez
 * tetikler. Amaç: teslim kapısının bir dalı sessizce ölü kalmasın.
 * ---------------------------------------------------------------------- */

const clip = (partial: Partial<StudioSpec["voiceovers"][number]>) => ({
  id: "clip",
  src: "studio/proje/ses/a.mp3",
  startFrame: 0,
  volume: 1,
  ...partial,
});

test("sahne yoksa tek hata döner ve diğer kurallar çalışmaz", () => {
  const issues = runPreflight({ ...base, scenes: [] });
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "no-scenes");
  assert.equal(issues[0].severity, "error");
});

test("bir saniyeden kısa sahne uyarı üretir", () => {
  const spec = { ...base, scenes: [scene({ durationInFrames: 12, title: "Kısa" })] };
  const short = runPreflight(spec).find((issue) => issue.code === "short-scene");
  assert.ok(short);
  assert.match(short.detail, /Kısa/);
});

test("rakam ve karşılaştırma düzenlerinde ayırıcısız madde uyarır", () => {
  const stats = { ...base, scenes: [scene({ layout: "stats", bullets: ["%98|memnuniyet", "ayırıcısız"] })] };
  const compare = { ...base, scenes: [scene({ layout: "compare", bullets: ["Önce", "Sonra|hızlı"] })] };
  assert.ok(codes(runPreflight(stats)).includes("stats-format"));
  assert.ok(codes(runPreflight(compare)).includes("compare-format"));
});

test("maddesiz liste düzeni uyarı üretir", () => {
  const spec = { ...base, scenes: [scene({ layout: "list", bullets: ["  ", ""] })] };
  assert.ok(codes(runPreflight(spec)).includes("empty-bullets"));
});

test("başlıksız sahneler tek uyarıda toplanır", () => {
  const spec = {
    ...base,
    scenes: [scene({ title: "" }), scene({ id: "b", title: "  " }), scene({ id: "c", title: "Dolu" })],
  };
  const untitled = runPreflight(spec).filter((issue) => issue.code === "untitled-scenes");
  assert.equal(untitled.length, 1);
  assert.match(untitled[0].detail, /^2 sahnede/);
});

test("istenen geçiş süresi kırpılacaksa haber verilir", () => {
  const spec: StudioSpec = {
    ...base,
    transition: "fade",
    transitionFrames: 20,
    scenes: [scene({ durationInFrames: 20 }), scene({ id: "b", durationInFrames: 20 })],
  };
  const clamped = runPreflight(spec).find((issue) => issue.code === "transition-clamped");
  assert.ok(clamped);
  assert.match(clamped.detail, /20 kare/);
  assert.match(clamped.detail, /10 kareye/);
});

test("ses, efekt, müzik ve logo dosyaları tek tek denetlenir", () => {
  const spec = {
    ...base,
    scenes: [scene({ video: undefined, images: [] })],
    voiceovers: [clip({ src: "ses/vo.mp3" })],
    sfx: [clip({ id: "sfx", src: "ses/sfx.mp3" })],
    music: { src: "ses/muzik.mp3", volume: 0.3 },
    logo: "marka/logo.png",
  };
  const missing = runPreflight(spec, { knownAssets: new Set() })
    .filter((issue) => issue.code === "missing-asset")
    .map((issue) => issue.detail);
  assert.equal(missing.length, 4);
  assert.ok(missing.some((detail) => /Seslendirme 1/.test(detail)));
  assert.ok(missing.some((detail) => /Ses efekti 1/.test(detail)));
  assert.ok(missing.some((detail) => /Müzik/.test(detail)));
  assert.ok(missing.some((detail) => /Marka logosu/.test(detail)));
});

test("ters bölü ve baştaki eğik çizgi medya yolunu eşleştirmeyi bozmaz", () => {
  const spec = {
    ...base,
    scenes: [scene({ video: "\\studio\\proje\\video\\var.mp4", images: [] })],
  };
  const issues = runPreflight(spec, { knownAssets: new Set(["studio/proje/video/var.mp4"]) });
  assert.ok(!codes(issues).includes("missing-asset"));
});

test("video dışında başlayan ses hata, taşan ses uyarı üretir", () => {
  const total = studioDuration({ ...base, voiceovers: [] });
  const spec = {
    ...base,
    voiceovers: [
      clip({ id: "late", startFrame: total }),
      clip({ id: "over", startFrame: total - 10, playFrames: 120 }),
    ],
  };
  const issues = runPreflight(spec);
  assert.ok(issues.some((issue) => issue.code === "clip-outside" && issue.severity === "error"));
  assert.ok(issues.some((issue) => issue.code === "clip-overflow" && issue.severity === "warning"));
});

test("üst üste binen seslendirmeler uyarılır", () => {
  const spec = {
    ...base,
    voiceovers: [
      clip({ id: "a", startFrame: 0, playFrames: 300 }),
      clip({ id: "b", startFrame: 100, playFrames: 120 }),
    ],
  };
  assert.ok(codes(runPreflight(spec)).includes("voiceover-overlap"));
});

test("altyazı katmanı açıkken boş liste uyarır", () => {
  const spec = { ...base, captionsEnabled: true, captions: [] };
  assert.ok(codes(runPreflight(spec)).includes("captions-empty"));
});

test("geçersiz, dışarıda ve taşan altyazı zamanları ayrı ayrı bildirilir", () => {
  const totalMs = (studioDuration(base) / base.fps) * 1000;
  const spec = {
    ...base,
    captionsEnabled: true,
    captions: [
      { text: "ters", startMs: 500, endMs: 400 },
      { text: "dışarıda", startMs: totalMs + 100, endMs: totalMs + 900 },
      { text: "taşan", startMs: totalMs - 800, endMs: totalMs + 700 },
    ],
  };
  const found = codes(runPreflight(spec));
  assert.ok(found.includes("caption-invalid"));
  assert.ok(found.includes("caption-outside"));
  assert.ok(found.includes("caption-overflow"));
});

test("çakışan altyazı satırları uyarılır", () => {
  const spec = {
    ...base,
    captionsEnabled: true,
    captions: [
      { text: "bir", startMs: 0, endMs: 1500 },
      { text: "iki", startMs: 1000, endMs: 2000 },
    ],
  };
  assert.ok(codes(runPreflight(spec)).includes("caption-overlap"));
});

test("çok kısa ve çok uzun videolar süre uyarısı üretir", () => {
  const short = runPreflight({ ...base, scenes: [scene({ durationInFrames: 20 })] });
  assert.ok(codes(short).includes("too-short"));
  const long = runPreflight({
    ...base,
    scenes: [scene({ durationInFrames: base.fps * 310 })],
  });
  assert.ok(codes(long).includes("too-long"));
});

test("4K çözünürlük uyarı üretir", () => {
  const spec = { ...base, width: 3840, height: 2160 };
  assert.ok(codes(runPreflight(spec)).includes("4k"));
});

test("negatif karede başlayan seslendirme uyarılır", () => {
  const spec = { ...base, voiceovers: [clip({ startFrame: -5 })] };
  assert.ok(codes(runPreflight(spec)).includes("negative-start"));
});

test("hatalar uyarılardan önce sıralanır", () => {
  const spec = {
    ...base,
    scenes: [scene({ durationInFrames: 12, layout: "split", images: [] })],
  };
  const issues = runPreflight(spec, { knownAssets: new Set() });
  const firstWarning = issues.findIndex((issue) => issue.severity === "warning");
  const lastError = issues.map((issue) => issue.severity).lastIndexOf("error");
  assert.ok(firstWarning === -1 || lastError < firstWarning);
});

test("preflightCounts hata ve uyarıları ayrı sayar", () => {
  const counts = preflightCounts([
    { code: "a", severity: "error", title: "A", detail: "" },
    { code: "b", severity: "warning", title: "B", detail: "" },
    { code: "c", severity: "warning", title: "C", detail: "" },
  ]);
  assert.deepEqual(counts, { errors: 1, warnings: 2 });
});

test("temiz proje hiçbir kuralı tetiklemez", () => {
  const spec = {
    ...base,
    scenes: [scene({ layout: "feature", video: "studio/proje/video/var.mp4", images: [] })],
    logo: "studio/proje/logo.png",
    voiceovers: [],
  };
  const issues = runPreflight(spec, {
    knownAssets: new Set(["studio/proje/video/var.mp4", "studio/proje/logo.png"]),
  });
  assert.deepEqual(issues, []);
});
