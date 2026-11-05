import { Download, Loader2, RefreshCw, Wrench } from "lucide-react";
import type {
  DiagnosticsSummary,
  HealthReport,
  HealthStatus,
} from "../lib/api";
import { Button, Modal } from "./ui";

export const HEALTH_LABELS: Record<HealthStatus, string> = {
  ok: "Hazır",
  warn: "Dikkat",
  error: "Engel",
  optional: "İsteğe bağlı",
};

type HealthModalProps = {
  open: boolean;
  health: HealthReport | null;
  error: string | null;
  busy: boolean;
  repairBusy: boolean;
  repairActions: string[] | null;
  onClose: () => void;
  onRefresh: () => void;
  onRepair: () => void;
};

/** Ortam sağlığı paneli: denetim listesi, onarım sonucu ve yenileme. */
export function HealthModal({
  open,
  health,
  error,
  busy,
  repairBusy,
  repairActions,
  onClose,
  onRefresh,
  onRepair,
}: HealthModalProps) {
  if (!open) return null;
  return (
    <Modal
      title="Ortam sağlığı"
      subtitle="Kadraj çalışma klasörlerini, Node.js'i ve isteğe bağlı araçları denetler; onarılabilir sorunları tek tıkla giderir."
      onClose={onClose}
      width={580}
      footer={
        <div className="modal-actions">
          <Button variant="quiet" onClick={onClose}>
            Kapat
          </Button>
          <Button icon={RefreshCw} onClick={onRefresh} disabled={busy || repairBusy}>
            {busy ? "Denetleniyor…" : "Yeniden denetle"}
          </Button>
          <Button
            variant="primary"
            icon={Wrench}
            onClick={onRepair}
            disabled={busy || repairBusy || !health?.checks.some((check) => check.fixable)}
          >
            {repairBusy ? "Onarım sürüyor…" : "Sorunları onar"}
          </Button>
        </div>
      }
    >
      {error ? (
        <p className="confirm-text" role="alert">
          {error}
        </p>
      ) : null}
      {repairActions ? (
        <div className="health-repair" role="status">
          <strong>Onarım tamamlandı.</strong>
          {repairActions.length === 0 ? (
            <p>Yapılacak bir şey yoktu; ortam zaten temizdi.</p>
          ) : (
            <ul className="health-repair-list">
              {repairActions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      {health ? (
        <>
          <p className="health-summary">
            {health.ok
              ? "Engelleyici bir sorun yok."
              : "Render veya seslendirme için bir engel var; aşağıdaki ayrıntılara bak."}
          </p>
          <ul className="health-list">
            {health.checks.map((check) => (
              <li key={check.id} className={`health-row ${check.status}`}>
                <span className={`health-dot ${check.status}`} aria-hidden="true" />
                <span className="health-copy">
                  <span className="health-label">{check.label}</span>
                  <span className="health-detail">{check.detail}</span>
                </span>
                <span className={`health-status ${check.status}`}>
                  {HEALTH_LABELS[check.status]}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : !error && busy ? (
        <div className="loading-row">
          <Loader2 size={15} className="spin" /> Ortam denetleniyor…
        </div>
      ) : null}
    </Modal>
  );
}

type DiagnosticsModalProps = {
  open: boolean;
  summary: DiagnosticsSummary | null;
  busy: boolean;
  error: string | null;
  saved: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onSave: () => void;
};

/** Yerel tanılama günlüğü: son satırlar ve dosyaya kaydetme. */
export function DiagnosticsModal({
  open,
  summary,
  busy,
  error,
  saved,
  onClose,
  onRefresh,
  onSave,
}: DiagnosticsModalProps) {
  if (!open) return null;
  return (
    <Modal
      title="Tanılama"
      subtitle="Yerel günlük yalnızca bu bilgisayarda kalır; ev dizini, e-posta ve uzun anahtarlar maskelenir. Destek için dosyayı sen paylaşmadıkça hiçbir yere gönderilmez."
      onClose={onClose}
      width={620}
      footer={
        <div className="modal-actions">
          <Button variant="quiet" onClick={onClose}>
            Kapat
          </Button>
          <Button icon={RefreshCw} onClick={onRefresh}>
            Yenile
          </Button>
          <Button variant="primary" icon={Download} onClick={onSave} disabled={busy}>
            {busy ? "Kaydediliyor…" : "Dosyaya kaydet"}
          </Button>
        </div>
      }
    >
      {error ? (
        <p className="confirm-text" role="alert">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="health-summary" role="status">
          Tanılama dosyası kaydedildi: <span className="mono">{saved}</span>
        </p>
      ) : null}
      {summary ? (
        <>
          <p className="health-summary">
            Sürüm {summary.version} · {summary.lines.length} satır ·{" "}
            {(summary.logBytes / 1024).toFixed(1)} KiB /{" "}
            {(summary.maxBytes / 1024).toFixed(0)} KiB · {summary.rotated} yedek dosya
          </p>
          <ul className="health-list">
            {summary.lines
              .slice(-40)
              .reverse()
              .map((line) => (
                <li
                  key={`${line.ts}-${line.scope}-${line.message}`}
                  className={`health-row ${
                    line.level === "error" ? "error" : line.level === "warn" ? "warn" : "ok"
                  }`}
                >
                  <span className="health-copy">
                    <span className="health-label mono">
                      {new Date(line.ts).toLocaleTimeString("tr-TR")} · {line.scope}
                    </span>
                    <span className="health-detail">{line.message}</span>
                  </span>
                </li>
              ))}
          </ul>
          {summary.lines.length === 0 ? (
            <p className="health-detail">Henüz günlük satırı yok.</p>
          ) : null}
        </>
      ) : !error ? (
        <div className="loading-row">
          <Loader2 size={15} className="spin" /> Günlük okunuyor…
        </div>
      ) : null}
    </Modal>
  );
}
