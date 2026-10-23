import assert from "node:assert/strict";
import test from "node:test";
import { createStudioSpec } from "../../../src/videos/studio/types.ts";
import {
  activeJob,
  EMPTY_RENDER_QUEUE,
  nextQueuedJob,
  queueCounts,
  reduceRenderQueue,
  retryQueueJob,
  type RenderQueueAction,
  type RenderQueueJob,
  type RenderQueueState,
} from "./renderQueueState.ts";

const spec = createStudioSpec("editorial", "Kuyruk testi");

const makeJob = (key: string, projectId = key): RenderQueueJob => ({
  key,
  projectId,
  projectName: `Proje ${key}`,
  outputName: `${key}.mp4`,
  quality: "balanced",
  range: null,
  spec,
  status: "queued",
  progress: 0,
  stage: "",
  message: "",
  output: "",
  error: "",
  logs: [],
  queuedAt: 1,
  startedAt: 0,
  finishedAt: 0,
});

const run = (state: RenderQueueState, ...actions: RenderQueueAction[]): RenderQueueState =>
  actions.reduce(reduceRenderQueue, state);

test("kuyruk işleri ekleme sırasıyla çalıştırır", () => {
  let state = run(
    EMPTY_RENDER_QUEUE,
    { type: "enqueue", job: makeJob("a") },
    { type: "enqueue", job: makeJob("b") },
  );
  assert.deepEqual(queueCounts(state.jobs), { queued: 2, running: 0, done: 0, failed: 0 });
  assert.equal(nextQueuedJob(state)?.key, "a");

  state = run(state, { type: "start", key: "a", at: 10 });
  assert.equal(activeJob(state)?.key, "a");

  state = run(state, { type: "finish", key: "a", output: "out/a.mp4", at: 20 });
  assert.equal(activeJob(state), null);
  assert.equal(state.jobs[0].status, "done");
  assert.equal(state.jobs[0].progress, 1);
  assert.equal(nextQueuedJob(state)?.key, "b");

  state = run(state, { type: "start", key: "b", at: 30 });
  assert.equal(activeJob(state)?.key, "b");
});

test("ilerleme yalnızca çalışan projeye yazılır", () => {
  let state = run(EMPTY_RENDER_QUEUE, { type: "enqueue", job: makeJob("a") });
  state = run(state, { type: "start", key: "a", at: 10 });

  state = run(state, {
    type: "progress",
    projectId: "baska-proje",
    progress: 0.9,
    renderedFrames: 90,
    totalFrames: 100,
  });
  assert.equal(state.jobs[0].progress, 0);

  state = run(state, {
    type: "progress",
    projectId: "a",
    progress: 1.4,
    renderedFrames: 14,
    totalFrames: 10,
  });
  assert.equal(state.jobs[0].progress, 1);
  assert.equal(state.jobs[0].message, "14 / 10 kare");
});

test("iptal edilen iş kuyruğu tıkamaz", () => {
  let state = run(
    EMPTY_RENDER_QUEUE,
    { type: "enqueue", job: makeJob("a") },
    { type: "enqueue", job: makeJob("b") },
  );
  state = run(state, { type: "start", key: "a", at: 10 });
  state = run(state, {
    type: "fail",
    key: "a",
    error: "",
    cancelled: true,
    at: 20,
  });

  assert.equal(state.jobs[0].status, "cancelled");
  assert.equal(state.activeKey, null);
  assert.equal(nextQueuedJob(state)?.key, "b");
});

test("çalışan iş kaldırılamaz, bitmişler temizlenebilir", () => {
  let state = run(
    EMPTY_RENDER_QUEUE,
    { type: "enqueue", job: makeJob("a") },
    { type: "enqueue", job: makeJob("b") },
    { type: "enqueue", job: makeJob("c") },
  );
  state = run(state, { type: "start", key: "a", at: 10 });

  state = run(state, { type: "remove", key: "a" });
  assert.equal(state.jobs.length, 3);

  state = run(state, { type: "remove", key: "b" });
  assert.deepEqual(
    state.jobs.map((job) => job.key),
    ["a", "c"],
  );

  state = run(
    state,
    { type: "finish", key: "a", output: "out/a.mp4", at: 20 },
    { type: "clear-finished" },
  );
  assert.deepEqual(
    state.jobs.map((job) => job.key),
    ["c"],
  );
  assert.equal(state.jobs[0].status, "queued");
});

test("kuyruktaki iş iptal edilince beklemez", () => {
  let state = run(
    EMPTY_RENDER_QUEUE,
    { type: "enqueue", job: makeJob("a") },
    { type: "enqueue", job: makeJob("b") },
  );
  state = run(state, { type: "cancel-request", key: "a" });
  assert.equal(state.jobs[0].status, "cancelled");
  assert.equal(nextQueuedJob(state)?.key, "b");
});

test("kuyruğa eklenen proje ve kare aralığı sonraki değişikliklerden korunur", () => {
  const job = makeJob("snapshot");
  job.spec = structuredClone(spec);
  job.range = [0, 30];
  const originalTitle = job.spec.scenes[0].title;
  const state = run(EMPTY_RENDER_QUEUE, { type: "enqueue", job });
  job.spec.scenes[0].title = "Sonradan değişti";
  job.range[1] = 90;
  job.outputName = "degisti.mp4";
  assert.equal(state.jobs[0].spec.scenes[0].title, originalTitle);
  assert.deepEqual(state.jobs[0].range, [0, 30]);
  assert.equal(state.jobs[0].outputName, "snapshot.mp4");
});

test("geç gelen sonuç bitmiş veya başlamamış işi değiştirmez", () => {
  let state = run(EMPTY_RENDER_QUEUE,
    { type: "enqueue", job: makeJob("a") },
    { type: "enqueue", job: makeJob("b") },
    { type: "start", key: "a", at: 10 },
    { type: "finish", key: "a", output: "out/a.mp4", at: 20 },
    { type: "start", key: "b", at: 30 });
  const before = state;
  state = run(state, { type: "fail", key: "a", error: "Eski hata", cancelled: false, at: 40 });
  assert.equal(state, before);
  assert.equal(activeJob(state)?.key, "b");
  const queued = run(EMPTY_RENDER_QUEUE, { type: "enqueue", job: makeJob("c") });
  assert.equal(run(queued, { type: "finish", key: "c", output: "out/c.mp4", at: 50 }), queued);
});

test("yeniden deneme özgün ayarları korur, eski sonucu ve süreleri sıfırlar", () => {
  const job = { ...makeJob("old"), status: "error" as const, error: "Disk dolu",
    progress: 0.7, output: "eski.mp4", startedAt: 2, finishedAt: 3, logs: ["hata"] };
  const retry = retryQueueJob(job, "new", 100);
  assert.ok(retry);
  assert.equal(retry.key, "new");
  assert.equal(retry.status, "queued");
  assert.equal(retry.queuedAt, 100);
  assert.equal(retry.startedAt, 0);
  assert.equal(retry.finishedAt, 0);
  assert.equal(retry.progress, 0);
  assert.equal(retry.output, "");
  assert.equal(retry.error, "");
  assert.deepEqual(retry.logs, []);
  assert.deepEqual(retry.spec, job.spec);
  assert.notEqual(retry.spec, job.spec);
  assert.equal(retry.outputName, job.outputName);
  assert.equal(job.error, "Disk dolu");
});

test("çalışan, bekleyen veya başarılı iş yeniden deneme ile çoğaltılmaz", () => {
  for (const status of ["running", "queued", "done"] as const) {
    assert.equal(retryQueueJob({ ...makeJob("a"), status }, "b", 10), null);
  }
  assert.equal(retryQueueJob({ ...makeJob("a"), status: "cancelled" }, "b", 10)?.status, "queued");
});
