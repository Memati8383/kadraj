import { useEffect, useState } from "react";
import {
  Check,
  Clapperboard,
  Clock3,
  Copy,
  FolderOpen,
  History,
  Loader2,
  Play,
  RefreshCw,
  Square,
  TriangleAlert,
} from "lucide-react";
import type { StudioRenderPreset, StudioSpec } from "../../../src/videos/studio";
import type { Environment, RenderHistoryItem } from "../lib/api";
import { api } from "../lib/api";
import {
  defaultOutputName,
  estimateRender,
  formatSeconds,
  totalFrames,
} from "../lib/spec";
import { Button, Field, Modal, Segmented, TextInput } from "./ui";

export type RenderUiState = {
  status: "idle" | "running" | "done" | "error" | "cancelled";
  progress: number;
  stage: string;
  message: string;
  output: string;
  error: string;
  logs: string[];
  startedAt: number;
};

export const IDLE_RENDER: RenderUiState = {
  status: "idle",
  progress: 0,
  stage: "",
  message: "",
  output: "",
  error: "",
  logs: [],
  startedAt: 0,
};

const STAGE_LABELS: Record<string, string> = {
  bundle: "Paketleniyor",
  select: "Sahne hazırlanıyor",
  render: "Kareler render ediliyor",
};

const clock = (seconds: number): string => {
  const safe = Math.max(0, Math.round(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
};

type Props = {
  spec: StudioSpec;
  env: Environment | null;
  state: RenderUiState;
  onClose: () => void;
  onStart: (outputName: string, quality: StudioRenderPreset) => void;
  onCancel: () => void;
  onOpenPath: (path: string) => void;
};

const PRESET_OPTIONS: Array<{ value: StudioRenderPreset; label: string; note: string }> = [
  { value: "draft", label: "Taslak", note: "hızlı, yarım çözünürlük" },
  { value: "balanced", label: "Dengeli", note: "önerilen" },
  { value: "high", label: "Yüksek", note: "en iyi kalite" },
];

const formatSize = (bytes: number): string => {
  if (!bytes) {
    return "0 KB";
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatWhen = (millis: number): string => {
  if (!millis) {
    return "-";
  }
  const date = new Date(millis);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

export const RenderPanel: React.FC<Props> = ({
  spec,
  env,
  state,
  onClose,
  onStart,
  onCancel,
  onOpenPath,
}) => {
  const [fileName, setFileName] = useState(defaultOutputName(spec));
  const [quality, setQuality] = useState<StudioRenderPreset>(spec.renderPreset ?? "balanced");
  const [history, setHistory] = useState<RenderHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const running = state.status === "running";
  const percent = Math.round(state.progress * 100);
  const elapsed = state.startedAt ? Math.max(0, (now - state.startedAt) / 1000) : 0;
  const eta =
    state.progress > 0.02 ? Math.max(0, (elapsed * (1 - state.progress)) / state.progress) : null;

  useEffect(() => {
    let cancelled = false;
    setHistoryLoading(true);
    void api
      .listRenders()
      .then((items) => {
        if (!cancelled) {
          setHistory(items);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHistory([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [historyRefresh, state.status]);

  useEffect(() => {
    if (!running) {
      return;
    }
    setNow(Date.now());
    const handle = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(handle);
  }, [running]);

  const copyLogs = async (): Promise<void> => {
    if (state.logs.length === 0) {
      return;
    }
    try {
      await navigator.clipboard.writeText(state.logs.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const footer = running ? (
    <div className="modal-actions">
      <Button variant="quiet" onClick={onClose} disabled>
        Render bitince kapanır
      </Button>
      <Button variant="danger" icon={Square} onClick={onCancel}>
        Render'ı iptal et
      </Button>
    </div>
  ) : state.status === "done" ? (
    <div className="modal-actions">
      <Button
        variant="quiet"
        icon={FolderOpen}
        onClick={() => onOpenPath(state.output.replace(/[\\/][^\\/]+$/, ""))}
      >
        Klasörü aç
      </Button>
      <Button variant="primary" icon={Play} onClick={() => onOpenPath(state.output)}>
        Videoyu aç
      </Button>
    </div>
  ) : (
    <div className="modal-actions">
      <Button variant="quiet" onClick={onClose}>
        Kapat
      </Button>
      <Button
        variant="primary"
        icon={Clapperboard}
        onClick={() => onStart(fileName, quality)}
      >
        {state.status === "idle" ? "Render al" : "Yeniden dene"}
      </Button>
    </div>
  );

  return (
    <Modal
      title="Videoyu üret"
      subtitle="Remotion, sahneleri sırayla render eder ve tek bir MP4 dosyası oluşturur."
      onClose={running ? () => undefined : onClose}
      width={640}
      footer={footer}
    >
      <div className="render-summary">
        <div className="render-fact">
          <span className="stat-value mono">{formatSeconds(totalFrames(spec), spec.fps)}</span>
          <span className="stat-label">süre</span>
        </div>
        <div className="render-fact">
          <span className="stat-value mono">{spec.width}×{spec.height}</span>
          <span className="stat-label">{spec.fps} fps · H.264</span>
        </div>
        <div className="render-fact">
          <span className="stat-value mono">{spec.scenes.length}</span>
          <span className="stat-label">sahne</span>
        </div>
        <div className="render-fact">
          <span className="stat-value mono">
            {running && eta !== null ? `~${clock(eta)}` : estimateRender(spec, quality)}
          </span>
          <span className="stat-label">{running ? "kalan tahmini" : "tahmini süre"}</span>
        </div>
      </div>

      <div className="render-body">
        <Field label="Dosya adı" hint="out/ klasörüne kaydedilir">
          <TextInput
            value={fileName}
            onChange={setFileName}
            mono
            placeholder="videom.mp4"
            disabled={running}
          />
        </Field>

        <Field
          label="Kalite"
          hint={PRESET_OPTIONS.find((option) => option.value === quality)?.note}
        >
          <Segmented
            value={quality}
            options={PRESET_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
            onChange={(value) => setQuality(value as StudioRenderPreset)}
            disabled={running}
          />
        </Field>

        <div className="render-dest mono">
          <span>HEDEF</span>
          <span className="render-dest-path">{env?.outDir ?? "out/"}\{fileName}</span>
        </div>

        {state.status !== "idle" ? (          <div className={`render-status ${state.status}`}>
            <div className="render-status-head">
              {state.status === "running" ? (
                <Loader2 size={16} className="spin" />
              ) : state.status === "done" ? (
                <Check size={16} />
              ) : state.status === "cancelled" ? (
                <Square size={15} />
              ) : (
                <TriangleAlert size={16} />
              )}
              <span>
                {state.status === "running"
                  ? (STAGE_LABELS[state.stage] ?? state.message) || "Render ediliyor"
                  : state.status === "done"
                    ? "Video hazır"
                    : state.status === "cancelled"
                      ? "Render iptal edildi"
                      : "Render başarısız"}
              </span>
              {state.status === "running" ? <span className="mono">{percent}%</span> : null}
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${state.status === "done" ? 100 : percent}%` }}
              />
            </div>

            {state.status === "running" ? (
              <div className="render-eta mono">
                <Clock3 size={11} /> geçen {clock(elapsed)}
                {eta !== null ? ` · kalan ~${clock(eta)}` : " · süre hesaplanıyor"}
              </div>
            ) : null}

            {state.status === "running" && state.message ? (
              <div className="render-message mono">{state.message}</div>
            ) : null}

            {state.status === "running" ? (
              <p className="render-note">
                Render sürerken dosya adı ve kalite kilitlidir. Bitmesini bekle ya da iptal edip
                ayarları değiştir.
              </p>
            ) : null}

            {state.status === "done" ? (
              <div className="render-output mono">{state.output}</div>
            ) : null}

            {state.status === "error" ? <div className="alert">{state.error}</div> : null}

            {state.status === "cancelled" ? (
              <p className="render-note">
                Yarım kalan dosya silindi. Ayarları değiştirip yeniden deneyebilirsin.
              </p>
            ) : null}

            {state.logs.length > 0 ? (
              <details className="render-logs">
                <summary>
                  <span>Teknik günlük</span>
                  <button
                    type="button"
                    className="log-copy"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      void copyLogs();
                    }}
                  >
                    <Copy size={11} /> {copied ? "Kopyalandı" : "Kopyala"}
                  </button>
                </summary>
                <pre>{state.logs.slice(-24).join("\n")}</pre>
              </details>
            ) : null}
          </div>
        ) : (
          <p className="render-note">
            İlk render biraz uzun sürebilir; sonrakiler daha hızlıdır. Render sürerken
            pencereyi kapatmak engellenir; iptal düğmesiyle güvenle durdurabilirsin.
          </p>
        )}

        <div className="render-history">
          <div className="render-history-head">
            <span className="eyebrow">
              <History size={11} /> Son renderlar
            </span>
            <button
              type="button"
              className="text-add"
              onClick={() => setHistoryRefresh((value) => value + 1)}
              disabled={historyLoading}
            >
              <RefreshCw size={11} className={historyLoading ? "spin" : ""} /> Yenile
            </button>
          </div>
          {history.length === 0 ? (
            <p className="render-note">
              {historyLoading ? "Render geçmişi okunuyor…" : "Henüz tamamlanmış render yok."}
            </p>
          ) : (
            <div className="render-history-list">
              {history.slice(0, 5).map((item) => (
                <button
                  key={item.path}
                  type="button"
                  className="render-history-row"
                  onClick={() => onOpenPath(item.path)}
                  title={item.path}
                >
                  <span className="render-history-name mono">{item.name}</span>
                  <span className="render-history-meta mono">
                    {formatSize(item.size)} · {formatWhen(item.modified)}
                  </span>
                  <Play size={12} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
