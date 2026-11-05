import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  Check,
  Clapperboard,
  Clock3,
  Copy,
  FolderOpen,
  History,
  Loader2,
  ListPlus,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  TriangleAlert,
} from "lucide-react";
import type { StudioRenderPreset, StudioSpec } from "../../../src/videos/studio";
import type { Environment, RenderHistoryItem } from "../lib/api";
import { api, isTauri } from "../lib/api";
import { toMessage } from "../lib/errors";
import { preflightCounts, runPreflight } from "../lib/preflight";
import {
  defaultOutputName,
  estimateRender,
  formatSeconds,
  sceneAtFrame,
  starts,
  totalFrames,
} from "../lib/spec";
import { Button, Field, Modal, Segmented, TextInput, Toast } from "./ui";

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
  audio: "Ses normalize ediliyor",
};

const clock = (seconds: number): string => {
  const safe = Math.max(0, Math.round(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
};

type Props = {
  spec: StudioSpec;
  env: Environment | null;
  state: RenderUiState;
  currentFrame: number;
  onClose: () => void;
  onStart: (
    outputName: string,
    quality: StudioRenderPreset,
    range?: [number, number],
  ) => void;
  onQueue: (
    outputName: string,
    quality: StudioRenderPreset,
    range?: [number, number],
  ) => void;
  onCancel: () => Promise<void>;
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
  currentFrame,
  onClose,
  onStart,
  onQueue,
  onCancel,
  onOpenPath,
}) => {
  const [fileName, setFileName] = useState(defaultOutputName(spec));
  const [quality, setQuality] = useState<StudioRenderPreset>(spec.renderPreset ?? "balanced");
  const [scope, setScope] = useState<"full" | "scene">("full");
  const [history, setHistory] = useState<RenderHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [stillFrame, setStillFrame] = useState(() =>
    String(Math.max(0, Math.round(currentFrame))),
  );
  const [still, setStill] = useState<{
    status: "idle" | "busy" | "done" | "error";
    path: string;
    error: string;
  }>({ status: "idle", path: "", error: "" });
  const [knownAssets, setKnownAssets] = useState<Set<string> | null>(null);
  const [ignoreErrors, setIgnoreErrors] = useState(false);
  const [queued, setQueued] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [pendingCancelClose, setPendingCancelClose] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const running = state.status === "running";
  useEffect(() => {
    setQueued(false);
  }, [fileName, quality, scope, spec]);
  const percent = Math.round(state.progress * 100);
  const elapsed = state.startedAt ? Math.max(0, (now - state.startedAt) / 1000) : 0;
  const eta =
    state.progress > 0.02 ? Math.max(0, (elapsed * (1 - state.progress)) / state.progress) : null;
  const issues = useMemo(
    () => runPreflight(spec, { knownAssets }),
    [spec, knownAssets],
  );
  const counts = preflightCounts(issues);
  const nodeBlocked = Boolean(env && !env.nodeSupported);
  const blocked = nodeBlocked || (counts.errors > 0 && !ignoreErrors);
  const sceneRange = useMemo(() => {
    const index = sceneAtFrame(spec, currentFrame);
    const offsets = starts(spec);
    const start = Math.max(0, offsets[index] ?? 0);
    const end = Math.max(start, (offsets[index + 1] ?? totalFrames(spec)) - 1);
    return { index, start, end };
  }, [spec, currentFrame]);
  const sceneLabel =
    spec.scenes[sceneRange.index]?.title.split("\n")[0]?.trim() || `Sahne ${sceneRange.index + 1}`;
  const outputName =
    scope === "scene"
      ? `${fileName.replace(/\.mp4$/i, "")}-sahne-${String(sceneRange.index + 1).padStart(2, "0")}.mp4`
      : fileName;
  const renderRange: [number, number] | undefined =
    scope === "scene" ? [sceneRange.start, sceneRange.end] : undefined;
  const [targetName, setTargetName] = useState(outputName);
  useEffect(() => {
    let active = true;
    if (!isTauri()) {
      setTargetName(outputName);
      return;
    }
    void api.previewOutputName(outputName).then((name) => {
      if (active) setTargetName(name);
    }).catch(() => { if (active) setTargetName(outputName); });
    return () => { active = false; };
  }, [outputName, state.status]);

  // Kütüphane yalnızca masaüstünde okunur; önizlemede eksik dosya kontrolü
  // sessizce atlanır. Böylece yanlış "medya yok" hatası üretilmez.
  useEffect(() => {
    if (!isTauri()) {
      setKnownAssets(null);
      return;
    }
    let cancelled = false;
    api
      .listAssets()
      .then((library) => {
        if (!cancelled) {
          setKnownAssets(
            new Set(
              [...library.images, ...library.videos, ...library.audio].map(
                (item) => item.path,
              ),
            ),
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setKnownAssets(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

  // "Render'ı iptal et ve kapat" onayı: iptal gerçekten tamamlanınca paneli
  // kapat, başarısız olursa onay penceresinde hatayı göster.
  useEffect(() => {
    if (!pendingCancelClose) {
      return;
    }
    if (state.status === "cancelled" || state.status === "done") {
      setPendingCancelClose(false);
      setConfirmClose(false);
      onClose();
    } else if (state.status === "error") {
      setPendingCancelClose(false);
      setCancelError(state.error || "Render iptal edilemedi.");
    }
  }, [pendingCancelClose, state.status, state.error, onClose]);

  const handleBeforeClose = (): boolean => {
    if (!running) {
      return true;
    }
    setCancelError("");
    setConfirmClose(true);
    return false;
  };

  const cancel = async (closeAfter: boolean): Promise<void> => {
    setCancelError("");
    setPendingCancelClose(closeAfter);
    try {
      await onCancel();
    } catch (error) {
      setPendingCancelClose(false);
      setCancelError(toMessage(error, "Render iptal edilemedi."));
    }
  };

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

  /** Seçili kareyi Remotion `renderStill` ile PNG olarak alır. */
  const exportStill = async (): Promise<void> => {
    setStill({ status: "busy", path: "", error: "" });
    try {
      const output = await api.renderStill(spec, Number(stillFrame));
      setStill({ status: "done", path: output, error: "" });
    } catch (error) {
      setStill({
        status: "error",
        path: "",
        error: toMessage(error, "Kapak karesi alınamadı."),
      });
    }
  };

  const footer = running ? (
    <div className="modal-actions">
      <Button variant="quiet" onClick={onClose} disabled>
        Render bitince kapanır
      </Button>
      <Button variant="danger" icon={Square} onClick={() => void cancel(false)}>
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
        variant="ghost"
        icon={ListPlus}
        onClick={() => {
          onQueue(outputName, quality, renderRange);
          setQueued(true);
        }}
        disabled={blocked}
      >
        Sıraya ekle
      </Button>
      <Button
        variant="primary"
        icon={Clapperboard}
        onClick={() => onStart(outputName, quality, renderRange)}
        disabled={blocked}
      >
        {state.status === "idle" ? "Render al" : "Yeniden dene"}
      </Button>
    </div>
  );

  return (
    <>
    <Modal
      title="Videoyu üret"
      subtitle="Remotion, sahneleri sırayla render eder ve tek bir MP4 dosyası oluşturur."
      onClose={onClose}
      onBeforeClose={handleBeforeClose}
      width={640}
      footer={footer}
    >
      <div className="render-summary">
        {nodeBlocked ? <p role="alert">Video üretimi için desteklenen Node.js gerekir. <button type="button" className="text-add" onClick={() => void api.openPath("https://nodejs.org/")}>Node.js indir</button></p> : null}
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

      <div className="render-scope">
        <Field label="Kapsam">
          <Segmented
            value={scope}
            options={[
              { value: "full", label: "Tüm video" },
              { value: "scene", label: "Seçili sahne" },
            ]}
            onChange={(value) => setScope(value === "scene" ? "scene" : "full")}
            disabled={running}
          />
        </Field>
        {scope === "scene" ? (
          <p className="section-note">
            <strong>{sceneLabel}</strong> ·{" "}
            {formatSeconds(sceneRange.end - sceneRange.start + 1, spec.fps)} · yalnızca bu
            sahne dışa aktarılır. Ses kliplerinden bu aralığa düşenler çalar.
          </p>
        ) : null}
      </div>

      <div
        className={`preflight ${
          counts.errors > 0 ? "has-errors" : counts.warnings > 0 ? "has-warnings" : "is-clear"
        }`}
      >
        <div className="preflight-head">
          <span className="eyebrow">
            {counts.errors > 0 || counts.warnings > 0 ? (
              <TriangleAlert size={11} />
            ) : (
              <ShieldCheck size={11} />
            )}{" "}
            Teslim kontrolü
          </span>
          <span className="preflight-count mono">
            {counts.errors} hata · {counts.warnings} uyarı
          </span>
        </div>

        {issues.length === 0 ? (
          <p className="preflight-clear">
            Otomatik kontroller temiz. Son olarak videoyu izleyip ses-senkron ve
            metin taşmasını kontrol et.
          </p>
        ) : (
          <ul className="preflight-list">
            {issues.slice(0, 8).map((issue, index) => (
              <li
                key={`${issue.code}-${issue.sceneIndex ?? "all"}-${index}`}
                className={`preflight-item ${issue.severity}`}
              >
                <TriangleAlert size={12} aria-hidden="true" />
                <span className="preflight-copy">
                  <strong>
                    {issue.title}
                    {typeof issue.sceneIndex === "number" ? (
                      <span className="preflight-scene mono">
                        {" "}
                        · sahne {String(issue.sceneIndex + 1).padStart(2, "0")}
                      </span>
                    ) : null}
                  </strong>
                  <span>{issue.detail}</span>
                </span>
              </li>
            ))}
            {issues.length > 8 ? (
              <li className="preflight-more mono">+{issues.length - 8} kontrol daha</li>
            ) : null}
          </ul>
        )}

        {counts.errors > 0 ? (
          <label className="preflight-override">
            <input
              type="checkbox"
              checked={ignoreErrors}
              onChange={(event) => setIgnoreErrors(event.target.checked)}
              disabled={running}
            />
            <span>Hatalara rağmen render al (çıktı eksik olabilir)</span>
          </label>
        ) : null}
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
          <span className="render-dest-path">{state.output || `${env?.outDir ?? "out/"}\\${targetName}`}</span>
        </div>

        <div className="still-export">
          <Field label="Kapak karesi" hint="geçerli kareyi PNG olarak dışa aktar">
            <div className="still-row">
              <TextInput
                value={stillFrame}
                onChange={setStillFrame}
                mono
                placeholder="0"
                disabled={running || still.status === "busy"}
              />
              <Button
                variant="quiet"
                icon={Camera}
                onClick={() => void exportStill()}
                disabled={running || still.status === "busy"}
              >
                {still.status === "busy" ? "Hazırlanıyor…" : "PNG al"}
              </Button>
            </div>
          </Field>
          {still.status === "done" ? (
            <div className="still-result mono">
              <span className="still-result-path">{still.path}</span>
              <button
                type="button"
                className="text-add"
                onClick={() => onOpenPath(still.path)}
              >
                Aç
              </button>
            </div>
          ) : null}
          {still.status === "error" ? (
            <p className="section-note error">{still.error}</p>
          ) : null}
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
              <span aria-live="polite">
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

            <div className="progress-track" role="progressbar" aria-label="Video üretim ilerlemesi"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.status === "done" ? 100 : percent}>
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
          <div className="render-note-stack">
            {queued ? (
              <p className="section-note">
                Kuyruğa eklendi. Render arka planda sürer; sağ alttaki kuyruk panelinden
                izleyebilir, bu pencereyi kapatabilirsin.
              </p>
            ) : null}
            <p className="render-note">
              İlk render biraz uzun sürebilir; sonrakiler daha hızlıdır. Render sürerken
              pencereyi kapatmak engellenir; iptal düğmesiyle güvenle durdurabilirsin.
            </p>
          </div>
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
    {confirmClose ? (
      <Modal
        title="Render sürüyor"
        subtitle="Kapatmak için render'ı iptal etmen gerekir."
        onClose={() => setConfirmClose(false)}
        width={440}
        footer={
          <div className="modal-actions">
            <Button
              variant="primary"
              initialFocus
              onClick={() => setConfirmClose(false)}
            >
              Bekle
            </Button>
            <Button
              variant="danger"
              icon={Square}
              disabled={pendingCancelClose}
              onClick={() => void cancel(true)}
            >
              Render'ı iptal et ve kapat
            </Button>
          </div>
        }
      >
        <p className="render-note">
          Kapatmak için render'ı iptal etmen gerekir. Beklemek istersen panel açık
          kalır ve ilerleme devam eder.
        </p>
        {cancelError ? <div className="alert">{cancelError}</div> : null}
      </Modal>
    ) : null}
    {cancelError ? (
      <Toast tone="alert" message={`Render iptal edilemedi: ${cancelError}`} onClose={() => setCancelError("")} />
    ) : null}
    </>
  );
};
