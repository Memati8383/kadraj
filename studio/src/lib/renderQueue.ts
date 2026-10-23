/**
 * Render kuyruğu: projeleri tek tek, ekleme sırasıyla render eder.
 *
 * Kuyruk uygulama ömrü boyunca bellekte tutulur; pencere kapanınca temizlenir.
 * Her iş, sıraya eklendiği andaki spec görüntüsüyle çalışır; sonradan yapılan
 * düzenlemeler devam eden işi değiştirmez. Aynı anda tek render çalıştığı için
 * Rust tarafındaki proje başına render kilidiyle çakışmaz.
 */
import type { StudioRenderPreset, StudioSpec } from "../../../src/videos/studio";
import { api, isTauri } from "./api";
import { toMessage } from "./errors";
import {
  activeJob,
  EMPTY_RENDER_QUEUE,
  nextQueuedJob,
  reduceRenderQueue,
  retryQueueJob,
  type RenderQueueAction,
  type RenderQueueJob,
  type RenderQueueState,
} from "./renderQueueState";

type EnqueueOptions = {
  outputName: string;
  quality: StudioRenderPreset;
  range?: [number, number];
};

let queueState: RenderQueueState = EMPTY_RENDER_QUEUE;
const listeners = new Set<() => void>();
let sequence = 0;
let pumping = false;
let attaching: Promise<void> | null = null;

const notify = (): void => {
  listeners.forEach((listener) => listener());
};

const dispatch = (action: RenderQueueAction): void => {
  const next = reduceRenderQueue(queueState, action);
  if (next === queueState) {
    return;
  }
  queueState = next;
  notify();
};

export const subscribeRenderQueue = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getRenderQueue = (): RenderQueueState => queueState;

const jobKey = (): string => {
  sequence += 1;
  return `rq-${Date.now().toString(36)}-${sequence.toString(36)}`;
};

/** Render olaylarını bir kez bağlar; hata olsa bile render akışı sürer. */
const attachEvents = async (): Promise<void> => {
  if (!isTauri()) {
    return;
  }
  if (!attaching) {
    attaching = (async () => {
      await api.onRenderProgress((payload) => {
        dispatch({
          type: "progress",
          projectId: payload.id,
          progress: payload.progress,
          renderedFrames: payload.renderedFrames,
          totalFrames: payload.totalFrames,
        });
      });
      await api.onRenderStage((payload) => {
        dispatch({
          type: "stage",
          projectId: payload.id,
          stage: payload.stage,
          message: payload.message,
        });
      });
      await api.onRenderLog((payload) => {
        dispatch({ type: "log", projectId: payload.id, line: payload.line });
      });
    })().catch(() => {
      // Olay köprüsü kurulamazsa ilerleme güncellenmez; render yine çalışır.
      attaching = null;
    });
  }
  await attaching;
};

/** Kuyruğu sırayla boşaltır. Zaten çalışıyorsa hemen döner. */
const pump = async (): Promise<void> => {
  if (pumping) {
    return;
  }
  pumping = true;
  try {
    while (!activeJob(queueState)) {
      const next = nextQueuedJob(queueState);
      if (!next) {
        return;
      }
      dispatch({ type: "start", key: next.key, at: Date.now() });
      const running = activeJob(queueState);
      if (!running || running.key !== next.key) {
        return;
      }
      await attachEvents();
      try {
        const output = await api.renderProject(
          running.spec,
          running.outputName,
          running.quality,
          running.range ?? undefined,
          running.key,
        );
        dispatch({ type: "finish", key: running.key, output, at: Date.now() });
      } catch (reason) {
        const message = toMessage(reason);
        const cancelled = message.toLowerCase().includes("iptal");
        dispatch({
          type: "fail",
          key: running.key,
          error: cancelled ? "" : message,
          cancelled,
          at: Date.now(),
        });
      }
    }
  } finally {
    pumping = false;
  }
};

/** İşi kuyruğa ekler ve sırası gelince başlatır. */
export const enqueueRender = (spec: StudioSpec, options: EnqueueOptions): string => {
  const key = jobKey();
  const job: RenderQueueJob = {
    key,
    projectId: spec.id,
    projectName: spec.name || "Adsız proje",
    outputName: options.outputName,
    quality: options.quality,
    range: options.range ?? null,
    spec,
    status: "queued",
    progress: 0,
    stage: "",
    message: "",
    output: "",
    error: "",
    logs: [],
    queuedAt: Date.now(),
    startedAt: 0,
    finishedAt: 0,
  };
  dispatch({ type: "enqueue", job });
  void pump();
  return key;
};

/** Kuyruktaki işi çıkarır; çalışan işi önce iptal eder. */
export const cancelRenderJob = async (key: string): Promise<void> => {
  const job = queueState.jobs.find((item) => item.key === key);
  if (!job) {
    return;
  }
  dispatch({ type: "cancel-request", key });
  if (job.status !== "running") {
    return;
  }
  try {
    const cancelled = await api.cancelRender(job.projectId, job.key);
    if (!cancelled && getRenderQueue().jobs.some((item) => item.key === key && item.status === "running")) {
      dispatch({ type: "note", key, message: "Render iptali tamamlanamadı; yeniden dene." });
    }
  } catch {
    dispatch({ type: "note", key, message: "Render durdurulamadı." });
  }
};

export const removeRenderJob = (key: string): void => {
  dispatch({ type: "remove", key });
};

/** Yalnızca bekleyen işleri taşır; devam eden render kesilmez. */
export const moveRenderJob = (key: string, direction: -1 | 1): void => {
  dispatch({ type: "move", key, direction });
};

/** Çalışan işi kesmez; yalnızca sıradaki işlerin başlamasını bekletir. */
export const setRenderQueuePaused = (paused: boolean): void => {
  dispatch({ type: "pause", paused });
  if (!paused) void pump();
};

/** Editördeki yeni değişiklikleri değil, başarısız işin kayıtlı ayarlarını kullanır. */
export const retryRenderJob = (key: string): void => {
  const previous = queueState.jobs.find((job) => job.key === key);
  if (!previous) return;
  const job = retryQueueJob(previous, jobKey(), Date.now());
  if (!job) return;
  dispatch({ type: "enqueue", job });
  void pump();
};

export const clearFinishedRenderJobs = (): void => {
  dispatch({ type: "clear-finished" });
};
