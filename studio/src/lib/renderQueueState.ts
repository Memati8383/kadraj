/**
 * Render kuyruğunun saf durum katmanı.
 *
 * Kuyruk tek işi aynı anda çalıştırır; işler eklendikleri sırayla ilerler.
 * Burada React, Tauri veya zamanlayıcı yoktur; böylece davranış birim
 * testleriyle doğrulanabilir.
 */
import type { StudioRenderPreset, StudioSpec } from "../../../src/videos/studio";

export type RenderQueueStatus = "queued" | "running" | "done" | "error" | "cancelled";

export type RenderQueueJob = {
  /** Kuyruk içinde benzersiz anahtar. */
  key: string;
  projectId: string;
  projectName: string;
  outputName: string;
  quality: StudioRenderPreset;
  range: [number, number] | null;
  /** İşin sıraya eklendiği andaki proje görüntüsü. */
  spec: StudioSpec;
  status: RenderQueueStatus;
  progress: number;
  stage: string;
  message: string;
  output: string;
  error: string;
  logs: string[];
  queuedAt: number;
  startedAt: number;
  finishedAt: number;
};

export type RenderQueueState = {
  jobs: RenderQueueJob[];
  activeKey: string | null;
  paused: boolean;
};

export const EMPTY_RENDER_QUEUE: RenderQueueState = {
  jobs: [],
  activeKey: null,
  paused: false,
};

const LOG_LIMIT = 80;

export type RenderQueueAction =
  | { type: "enqueue"; job: RenderQueueJob }
  | { type: "start"; key: string; at: number }
  | {
      type: "progress";
      projectId: string;
      progress: number;
      renderedFrames: number;
      totalFrames: number;
    }
  | { type: "stage"; projectId: string; stage: string; message: string }
  | { type: "log"; projectId: string; line: string }
  | { type: "finish"; key: string; output: string; at: number }
  | { type: "fail"; key: string; error: string; cancelled: boolean; at: number }
  | { type: "note"; key: string; message: string }
  | { type: "cancel-request"; key: string }
  | { type: "remove"; key: string }
  | { type: "move"; key: string; direction: -1 | 1 }
  | { type: "clear-finished" }
  | { type: "pause"; paused: boolean };

const patchJob = (
  state: RenderQueueState,
  key: string,
  change: Partial<RenderQueueJob>,
): RenderQueueState => ({
  ...state,
  jobs: state.jobs.map((job) => (job.key === key ? { ...job, ...change } : job)),
});

/** Yalnızca çalışan işi günceller; eski render olayları yok sayılır. */
const patchRunning = (
  state: RenderQueueState,
  projectId: string,
  change: Partial<RenderQueueJob>,
): RenderQueueState => {
  const running = activeJob(state);
  if (!running || running.projectId !== projectId) {
    return state;
  }
  return patchJob(state, running.key, change);
};

export const activeJob = (state: RenderQueueState): RenderQueueJob | null =>
  state.jobs.find((job) => job.key === state.activeKey) ?? null;

export const nextQueuedJob = (state: RenderQueueState): RenderQueueJob | null =>
  state.paused ? null : state.jobs.find((job) => job.status === "queued") ?? null;

/** Başarısız işin özgün ayarlarıyla yeni bir kuyruk işi oluşturur. */
export const retryQueueJob = (
  job: RenderQueueJob,
  key: string,
  at: number,
): RenderQueueJob | null => {
  if (job.status !== "error" && job.status !== "cancelled") return null;
  return {
    ...structuredClone(job), key, status: "queued", progress: 0,
    stage: "", message: "", output: "", error: "", logs: [],
    queuedAt: at, startedAt: 0, finishedAt: 0,
  };
};

export const queueCounts = (
  jobs: RenderQueueJob[],
): { queued: number; running: number; done: number; failed: number } => {
  let queued = 0;
  let running = 0;
  let done = 0;
  let failed = 0;
  for (const job of jobs) {
    if (job.status === "queued") {
      queued += 1;
    } else if (job.status === "running") {
      running += 1;
    } else if (job.status === "done") {
      done += 1;
    } else {
      failed += 1;
    }
  }
  return { queued, running, done, failed };
};

const clampProgress = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
};

export const reduceRenderQueue = (
  state: RenderQueueState,
  action: RenderQueueAction,
): RenderQueueState => {
  switch (action.type) {
    case "pause":
      return state.paused === action.paused ? state : { ...state, paused: action.paused };
    case "enqueue": {
      if (state.jobs.some((job) => job.key === action.job.key)) {
        return state;
      }
      // Proje düzenlenmeye devam edebilir; kuyruk dışarıdaki nesneleri paylaşmaz.
      return { ...state, jobs: [...state.jobs, structuredClone(action.job)] };
    }
    case "start": {
      if (state.activeKey || state.paused) {
        return state;
      }
      const job = state.jobs.find((item) => item.key === action.key);
      if (!job || job.status !== "queued") {
        return state;
      }
      return {
        ...state,
        jobs: state.jobs.map((item) =>
          item.key === action.key
            ? {
                ...item,
                status: "running",
                progress: 0,
                stage: "bundle",
                message: "Hazırlanıyor…",
                error: "",
                output: "",
                logs: [],
                startedAt: action.at,
              }
            : item,
        ),
        activeKey: action.key,
      };
    }
    case "progress": {
      const progress = clampProgress(action.progress);
      const total = Math.round(action.totalFrames);
      const rendered = Math.round(action.renderedFrames);
      return patchRunning(state, action.projectId, {
        progress,
        message: total > 0 ? `${rendered} / ${total} kare` : "Kareler render ediliyor",
      });
    }
    case "stage":
      return patchRunning(state, action.projectId, {
        stage: action.stage,
        message: action.message || "Render ediliyor",
      });
    case "log":
      return patchRunning(state, action.projectId, {
        logs: [...(activeJob(state)?.logs ?? []).slice(-(LOG_LIMIT - 1)), action.line],
      });
    case "finish": {
      const job = state.jobs.find((item) => item.key === action.key);
      if (!job || job.status !== "running" || state.activeKey !== action.key) {
        return state;
      }
      return {
        ...state,
        jobs: state.jobs.map((item) =>
          item.key === action.key
            ? {
                ...item,
                status: "done",
                progress: 1,
                output: action.output,
                message: "Video hazır",
                finishedAt: action.at,
              }
            : item,
        ),
        activeKey: state.activeKey === action.key ? null : state.activeKey,
      };
    }
    case "fail": {
      const job = state.jobs.find((item) => item.key === action.key);
      if (!job || job.status !== "running" || state.activeKey !== action.key) {
        return state;
      }
      return {
        ...state,
        jobs: state.jobs.map((item) =>
          item.key === action.key
            ? {
                ...item,
                status: action.cancelled ? "cancelled" : "error",
                error: action.cancelled ? "" : action.error,
                message: action.cancelled ? "Render iptal edildi" : "Render başarısız",
                finishedAt: action.at,
              }
            : item,
        ),
        activeKey: state.activeKey === action.key ? null : state.activeKey,
      };
    }
    case "note":
      return patchJob(state, action.key, { message: action.message });
    case "cancel-request": {
      const job = state.jobs.find((item) => item.key === action.key);
      if (!job) {
        return state;
      }
      if (job.status === "queued") {
        return patchJob(state, action.key, {
          status: "cancelled",
          message: "Kuyruktan çıkarıldı",
        });
      }
      if (job.status !== "running") {
        return state;
      }
      return patchJob(state, action.key, { message: "İptal ediliyor…" });
    }
    case "move": {
      const index = state.jobs.findIndex((job) => job.key === action.key && job.status === "queued");
      if (index < 0) return state;
      let target = index + action.direction;
      while (target >= 0 && target < state.jobs.length && state.jobs[target].status !== "queued") {
        target += action.direction;
      }
      if (target < 0 || target >= state.jobs.length) return state;
      const jobs = [...state.jobs];
      [jobs[index], jobs[target]] = [jobs[target], jobs[index]];
      return { ...state, jobs };
    }
    case "remove": {
      if (state.activeKey === action.key) {
        return state;
      }
      const next = state.jobs.filter((job) => job.key !== action.key);
      return next.length === state.jobs.length ? state : { ...state, jobs: next };
    }
    case "clear-finished": {
      const next = state.jobs.filter(
        (job) => job.status === "queued" || job.status === "running",
      );
      return next.length === state.jobs.length ? state : { ...state, jobs: next };
    }
    default:
      return state;
  }
};
