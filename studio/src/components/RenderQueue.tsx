import { useState, useSyncExternalStore } from "react";
import {
  Check,
  ChevronDown,
  Clapperboard,
  ListVideo,
  Loader2,
  Play,
  TriangleAlert,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import {
  cancelRenderJob,
  clearFinishedRenderJobs,
  getRenderQueue,
  removeRenderJob,
  moveRenderJob,
  retryRenderJob,
  setRenderQueuePaused,
  subscribeRenderQueue,
} from "../lib/renderQueue";
import { queueCounts, type RenderQueueJob } from "../lib/renderQueueState";

const STATUS_LABELS: Record<RenderQueueJob["status"], string> = {
  queued: "Sırada",
  running: "Render ediliyor",
  done: "Hazır",
  error: "Başarısız",
  cancelled: "İptal edildi",
};

const STATUS_ICONS = {
  queued: Clapperboard,
  running: Loader2,
  done: Check,
  error: TriangleAlert,
  cancelled: X,
} as const;

const percentOf = (job: RenderQueueJob): number => Math.round(job.progress * 100);

/**
 * Sağ altta duran render kuyruğu. Hem ana ekranda hem düzenleyicide görünür;
 * böylece render sürerken başka projeye geçilebilir.
 */
export const RenderQueue: React.FC = () => {
  const state = useSyncExternalStore(subscribeRenderQueue, getRenderQueue);
  const [open, setOpen] = useState(true);
  const jobs = state.jobs;

  if (jobs.length === 0) {
    return null;
  }

  const active = jobs.find((job) => job.status === "running") ?? null;
  const counts = queueCounts(jobs);
  const pending = counts.queued + counts.running;
  const queuedKeys = jobs.filter((job) => job.status === "queued").map((job) => job.key);
  const finished = counts.done + counts.failed;
  const subtitle = active
    ? `${active.projectName} · %${percentOf(active)}`
    : state.paused && counts.queued > 0
      ? `${counts.queued} iş bekletiliyor`
    : counts.queued > 0
      ? `${counts.queued} iş sırada`
      : "Kuyruk tamamlandı";

  const openOutput = (job: RenderQueueJob): void => {
    if (job.output) {
      void api.openPath(job.output).catch(() => undefined);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        className="render-queue-pill"
        onClick={() => setOpen(true)}
        aria-label="Render kuyruğunu aç"
      >
        {active ? (
          <Loader2 size={13} className="spin" />
        ) : (
          <Clapperboard size={13} />
        )}
        <span>Render kuyruğu</span>
        <span className="mono">{pending > 0 ? `${pending} iş` : `${finished} sonuç`}</span>
        {active ? <span className="mono">%{percentOf(active)}</span> : null}
      </button>
    );
  }

  return (
    <aside className="render-queue" aria-label="Render kuyruğu">
      <header className="render-queue-head">
        <div className="render-queue-title">
          <span className="eyebrow">
            <ListVideo size={11} /> Render kuyruğu
          </span>
          <p className="render-queue-sub mono">{subtitle}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={() => setOpen(false)}
          aria-label="Kuyruğu daralt"
          title="Daralt"
        >
          <ChevronDown size={15} />
        </button>
      </header>

      <ul className="render-queue-list">
        {jobs.map((job) => {
          const Icon = STATUS_ICONS[job.status];
          return (
            <li key={job.key} className={`render-queue-row ${job.status}`}>
              <div className="render-queue-row-head">
                <span className="render-queue-name">{job.projectName}</span>
                <span className={`render-queue-state ${job.status}`} aria-live="polite">
                  <Icon
                    size={10}
                    className={job.status === "running" ? "spin" : undefined}
                    aria-hidden="true"
                  />
                  {STATUS_LABELS[job.status]}
                  <span aria-hidden="true">{job.status === "running" ? ` %${percentOf(job)}` : null}</span>
                </span>
              </div>
              <span className="render-queue-file mono" title={job.output || job.outputName}>
                {job.output || job.outputName}
              </span>

              {job.status === "running" ? (
                <div className="progress-track" role="progressbar" aria-label={`${job.projectName} üretim ilerlemesi`}
                  aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentOf(job)}>
                  <div className="progress-fill" style={{ width: `${percentOf(job)}%` }} />
                </div>
              ) : null}

              {job.status === "running" && job.message ? (
                <span className="render-queue-message mono">{job.message}</span>
              ) : null}

              {job.status === "error" ? (
                <span className="render-queue-error">{job.error}</span>
              ) : null}

              <div className="render-queue-row-actions">
                {job.status === "queued" ? (
                  <>
                    <button type="button" className="text-add"
                      disabled={queuedKeys[0] === job.key}
                      aria-label={`${job.projectName} işini sırada öne taşı`}
                      onClick={() => moveRenderJob(job.key, -1)}>Öne taşı</button>
                    <button type="button" className="text-add"
                      disabled={queuedKeys[queuedKeys.length - 1] === job.key}
                      aria-label={`${job.projectName} işini sırada geriye taşı`}
                      onClick={() => moveRenderJob(job.key, 1)}>Geriye taşı</button>
                  </>
                ) : null}
                {job.status === "error" || job.status === "cancelled" ? (
                  <button type="button" className="text-add" onClick={() => retryRenderJob(job.key)}
                    aria-label={`${job.projectName} işini aynı ayarlarla yeniden sıraya ekle`}>
                    Yeniden sıraya ekle
                  </button>
                ) : null}
                {job.status === "running" ? (
                  <button
                    type="button"
                    className="text-add danger"
                    onClick={() => void cancelRenderJob(job.key)}
                  >
                    İptal et
                  </button>
                ) : null}
                {job.status === "queued" ? (
                  <button
                    type="button"
                    className="text-add"
                    onClick={() => void cancelRenderJob(job.key)}
                  >
                    Kuyruktan çıkar
                  </button>
                ) : null}
                {job.status === "done" ? (
                  <button type="button" className="text-add" onClick={() => openOutput(job)}>
                    <Play size={10} /> Videoyu aç
                  </button>
                ) : null}
                {job.status !== "running" ? (
                  <button
                    type="button"
                    className="text-add quiet"
                    onClick={() => removeRenderJob(job.key)}
                  >
                    Kaldır
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <footer className="render-queue-foot">
        {pending > 0 ? (
          <button type="button" className="text-add" aria-pressed={state.paused}
            onClick={() => setRenderQueuePaused(!state.paused)}>
            {state.paused ? "Kuyruğa devam et" : "Sonraki işleri beklet"}
          </button>
        ) : null}
        <span className="mono">
          {counts.running} çalışıyor · {counts.queued} sırada · {counts.done} hazır
          {counts.failed > 0 ? ` · ${counts.failed} sorunlu` : ""}
        </span>
        {finished > 0 ? (
          <button type="button" className="text-add" onClick={clearFinishedRenderJobs}>
            Bitmişleri temizle
          </button>
        ) : null}
      </footer>
      <p className="render-queue-note">
        {state.paused ? "Kuyruk bekletiliyor. Çalışan iş varsa tamamlanır; sıradaki işler sen devam edene kadar başlamaz. " : ""}
        Kuyruk sırayla çalışır; her iş sıraya eklendiği hâliyle render edilir. Uygulama açık
        kalmalı.
      </p>
    </aside>
  );
};
