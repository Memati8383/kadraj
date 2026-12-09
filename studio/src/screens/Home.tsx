import { useState } from "react";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  Check,
  Clapperboard,
  Copy,
  Download,
  Eraser,
  Film,
  Loader2,
  Pencil,
  Sparkles,
  TriangleAlert,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import type { StudioTemplate } from "../../../src/videos/studio";
import { LAYOUT_LABELS, TEMPLATE_PRESETS } from "../../../src/videos/studio";
import type { Environment, OrphanReport, ProjectSummary } from "../lib/api";
import { shortDate } from "../lib/spec";
import { Button, Modal, TextInput } from "../components/ui";

type Props = {
  projects: ProjectSummary[];
  env: Environment | null;
  loading: boolean;
  creating: boolean;
  onCreate: (template: StudioTemplate, name: string) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDemo: () => void;
  onExport: (id: string) => void;
  onImport: () => void;
  onScanOrphans: () => Promise<OrphanReport>;
  onCleanupOrphans: () => Promise<OrphanReport>;
};

const TEMPLATE_ORDER: StudioTemplate[] = ["editorial", "tech", "minimal"];

const stagger = (index: number): CSSProperties =>
  ({ "--i": index } as CSSProperties);

const formatSize = (bytes: number): string => {
  if (!bytes) {
    return "0 KB";
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const TemplatePreview: React.FC<{ template: StudioTemplate }> = ({ template }) => {
  if (template === "tech") {
    return (
      <div className="tp tp-tech">
        <div className="tp-tech-glow" />
        <div className="tp-kicker">TEKNOLOJİ · 01</div>
        <div className="tp-tech-title">Kontrol senden.</div>
        <div className="tp-tech-rule" />
        <div className="tp-tech-grid">
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }

  if (template === "minimal") {
    return (
      <div className="tp tp-minimal">
        <div className="tp-kicker dark">YENİ</div>
        <div className="tp-minimal-title">Sade ve net.</div>
        <div className="tp-minimal-bar" />
        <div className="tp-minimal-line" />
        <div className="tp-minimal-line short" />
      </div>
    );
  }

  return (
    <div className="tp tp-editorial">
      <div className="tp-kicker dark">EDİTORYAL · TANITIM</div>
      <div className="tp-serif">Mürekkep &amp; kâğıt.</div>
      <div className="tp-editorial-rule" />
      <div className="tp-editorial-line" />
      <div className="tp-editorial-line short" />
      <div className="tp-page">01</div>
    </div>
  );
};

export const Home: React.FC<Props> = ({
  projects,
  env,
  loading,
  creating,
  onCreate,
  onOpen,
  onDelete,
  onDuplicate,
  onRename,
  onDemo,
  onExport,
  onImport,
  onScanOrphans,
  onCleanupOrphans,
}) => {
  const [name, setName] = useState("Yeni video");
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const [pendingRename, setPendingRename] = useState<ProjectSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [orphans, setOrphans] = useState<OrphanReport | null>(null);
  const [orphanBusy, setOrphanBusy] = useState(false);
  const nodeMissing = Boolean(env && !env.nodeVersion);
  const nodeUnsupported = Boolean(env?.nodeVersion && !env.nodeSupported);
  const ttsEngines = env?.ttsEngines ?? [];
  const ttsReady = ttsEngines.some((engine) => engine.ready);
  const ttsMissing = Boolean(env && !ttsReady);
  const showEnvBanner = nodeMissing || nodeUnsupported || ttsMissing;

  const create = (template: StudioTemplate): void => {
    onCreate(template, name.trim() || `${TEMPLATE_PRESETS[template].label} videosu`);
  };

  const startRename = (project: ProjectSummary): void => {
    setPendingRename(project);
    setRenameValue(project.name);
  };

  const scanOrphans = async (): Promise<void> => {
    setOrphanBusy(true);
    try {
      setOrphans(await onScanOrphans());
    } finally {
      setOrphanBusy(false);
    }
  };

  const cleanupOrphans = async (): Promise<void> => {
    setOrphanBusy(true);
    try {
      setOrphans(await onCleanupOrphans());
    } finally {
      setOrphanBusy(false);
    }
  };

  return (
    <div className="home">
      <div className="home-grain" aria-hidden="true" />
      <div className="home-vignette" aria-hidden="true" />

      <header className="home-top">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            K
          </span>
          <span className="brand-word mono">KADRAJ</span>
          <span className="brand-rule" />
          <span className="brand-sub">gece stüdyosu · yerel</span>
        </div>
        <div className="home-top-right">
          <div className="home-actions">
            <button
              type="button"
              className="home-action"
              onClick={onImport}
              disabled={creating}
              title="Başka bir bilgisayarda hazırlanan Kadraj projesini içe aktar"
            >
              <Upload size={13} /> <span>İçe aktar</span>
            </button>
            <button
              type="button"
              className="home-action"
              onClick={() => {
                setOrphans(null);
                void scanOrphans();
              }}
              disabled={creating || orphanBusy}
              title="Kullanılmayan proje görsellerini ve seslerini tara ve temizle"
            >
              <Eraser size={13} /> <span>Temizlik</span>
            </button>
          </div>
          <span className="home-spec mono">24 FPS · 1920×1080</span>
          <span className="local-pill mono">
            <span className="dot on" /> yalnızca bu bilgisayar
          </span>
        </div>
      </header>

      <main className="home-main">
        {showEnvBanner ? (
          <div className="env-banner" role="status">
            <TriangleAlert size={16} />
            <div className="env-banner-copy">
              {nodeMissing ? (
                <p>
                  <strong>Node.js bulunamadı.</strong> Render ve video üretimi çalışmaz.{" "}
                  <span className="mono">node --version</span> komutunu dene; yoksa Node
                  20.19+, 22.13+ ya da 24+ kur.
                </p>
              ) : null}
              {nodeUnsupported ? (
                <p>
                  <strong>Node.js sürümü desteklenmiyor.</strong> Render için Node{" "}
                  <span className="mono">20.19+</span>, <span className="mono">22.13+</span> ya
                  da <span className="mono">24+</span> gerekir. Kurulu sürüm:{" "}
                  <span className="mono">{env?.nodeVersion}</span>.
                </p>
              ) : null}
              {ttsMissing ? (
                <p>
                  <strong>Seslendirme motoru bulunamadı.</strong> Seslendirme kapalı; yazı,
                  görsel, müzik ve render çalışmaya devam eder. Kurmak için{" "}
                  <span className="mono">pip install antalia-mini</span>,{" "}
                  <span className="mono">pip install ema-lightning</span> veya{" "}
                  <span className="mono">pip install piper-tts</span>.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        <section className="hero">
          <div className="hero-copy">
            <div className="hero-kicker">
              <span className="eyebrow">Kadraj · gece stüdyosu</span>
              <span className="hero-kicker-rule" aria-hidden="true" />
              <span className="hero-kicker-no mono">SAHNE 01 / 03</span>
            </div>
            <h1>
              Kurgu <em>masası.</em>
            </h1>
            <p>
              Şablonu seç, metni yaz, görseli bırak. Seslendirmeyi Antalia üretsin, kareleri
              Remotion birleştirsin. Her şey bu bilgisayarda kalır.
            </p>
            <div className="hero-status mono">
              <span className="hero-status-item">
                <span className="dot on" /> yerel
              </span>
              <span className="hero-status-item">3 şablon</span>
              <span className="hero-status-item">
                {Object.keys(LAYOUT_LABELS).length} sahne düzeni
              </span>
              <span className="hero-status-item">MP4 · H.264</span>
            </div>
          </div>

          <aside className="hero-side">
            <div className="slate-perf" aria-hidden="true" />
            <div className="hero-side-label mono">
              <span className="hero-side-take">ÇEKİM 01</span>
              <span>YENİ PROJE</span>
            </div>
            <input
              className="hero-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Videonun adı"
              aria-label="Videonun adı"
            />
            <p className="hero-side-hint">
              Bir şablon seçtiğinde proje bu adla oluşturulur. Sonra her şeyi değiştirebilirsin.
            </p>
            <div className="hero-side-foot">
              <button type="button" className="demo-link" onClick={onDemo} disabled={creating}>
                <Sparkles size={14} /> Örnek projeyle başla
              </button>
              <span className="hero-side-mark mono">ŞABLON SEÇ ↓</span>
            </div>
          </aside>
        </section>

        <div className="home-section-head">
          <span className="eyebrow">Başlangıç noktası</span>
          <span className="section-count mono">03 ŞABLON</span>
        </div>

        <section className="templates">
          {TEMPLATE_ORDER.map((template, index) => {
            const preset = TEMPLATE_PRESETS[template];
            return (
              <button
                key={template}
                type="button"
                className="template-card"
                onClick={() => create(template)}
                disabled={creating}
                style={stagger(index)}
              >
                <div className="template-visual">
                  <TemplatePreview template={template} />
                  <span className="film-edge top" aria-hidden="true" />
                  <span className="film-edge bottom" aria-hidden="true" />
                  <span className="template-index mono">FRAME 0{index + 1}</span>
                  <span className="template-cta mono">
                    Şablonu aç <ArrowRight size={13} />
                  </span>
                </div>
                <div className="template-meta">
                  <div className="template-meta-head">
                    <h2>{preset.label}</h2>
                    <ArrowRight size={17} className="template-arrow" />
                  </div>
                  <p>{preset.description}</p>
                  <div className="template-tags mono">
                    <span>{preset.background === "dark" ? "koyu" : "açık"} zemin</span>
                    <span>·</span>
                    <span>{preset.accent}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </section>

        {projects.length === 0 && !loading ? (
          <section className="quickstart">
            <span className="eyebrow">İlk video · üç adım</span>
            <div className="quickstart-steps">
              <div className="quickstart-step" style={stagger(0)}>
                <span className="quickstart-no mono">01</span>
                <strong>Şablon seç</strong>
                <p>Yukarıdaki üç karttan birine tıkla. Proje hemen oluşur.</p>
              </div>
              <div className="quickstart-step" style={stagger(1)}>
                <span className="quickstart-no mono">02</span>
                <strong>Metni ve görseli düzenle</strong>
                <p>Soldan sahne seç, sağdaki Inspector'dan her şeyi değiştir.</p>
              </div>
              <div className="quickstart-step" style={stagger(2)}>
                <span className="quickstart-no mono">03</span>
                <strong>Render al</strong>
                <p>Sağ üstteki düğme videoyu MP4 olarak out/ klasörüne yazar.</p>
              </div>
            </div>
          </section>
        ) : null}

        <section className="recents">
          <div className="recents-head">
            <span className="eyebrow">Son projeler</span>
            <span className="recents-count mono">
              {String(projects.length).padStart(2, "0")} KAYIT
            </span>
          </div>

          {loading ? (
            <div className="loading-row">
              <Loader2 size={15} className="spin" /> Projeler okunuyor…
            </div>
          ) : projects.length === 0 ? (
            <div className="recents-empty">
              <span className="recents-empty-no mono">00</span>
              <div>
                <p>Henüz proje yok.</p>
                <span>Yukarıdan bir şablon seçerek ilk videonu oluştur.</span>
              </div>
              <Film size={20} className="recents-empty-icon" />
            </div>
          ) : (
            <div className="recent-list">
              {projects.map((project, index) => (
                <div className="recent-row" key={project.id} style={stagger(index)}>
                  <span className="recent-no mono">{String(index + 1).padStart(2, "0")}</span>
                  <button type="button" className="recent-main" onClick={() => onOpen(project.id)}>
                    <span className="recent-icon">
                      <Clapperboard size={17} />
                    </span>
                    <span className="recent-copy">
                      <span className="recent-name">{project.name}</span>
                      <span className="recent-sub mono">
                        {TEMPLATE_PRESETS[project.template]?.label ?? project.template} ·{" "}
                        {project.sceneCount} sahne · {project.id}
                      </span>
                    </span>
                    <span className="recent-date mono">{shortDate(project.updatedAt)}</span>
                    <ArrowRight size={16} className="recent-arrow" />
                  </button>
                  <button
                    type="button"
                    className="recent-tool"
                    onClick={() => onExport(project.id)}
                    aria-label={`${project.name} projesini dışa aktar`}
                    title="Projeyi dışa aktar"
                  >
                    <Download size={13} />
                  </button>
                  <button
                    type="button"
                    className="recent-tool"
                    onClick={() => startRename(project)}
                    aria-label={`${project.name} projesini yeniden adlandır`}
                    title="Yeniden adlandır"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="recent-tool"
                    onClick={() => onDuplicate(project.id)}
                    aria-label={`${project.name} projesini çoğalt`}
                    title="Projeyi çoğalt"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="recent-tool danger"
                    onClick={() => setPendingDelete(project)}
                    aria-label={`${project.name} projesini sil`}
                    title="Projeyi sil"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="home-foot">
        <div className="foot-item">
          <span className="foot-label mono">PROJE KÖKÜ</span>
          <span className="foot-value mono" title={env?.projectRoot}>
            {env?.projectRoot ?? "—"}
          </span>
        </div>
        <div className="foot-item">
          <span className="foot-label mono">NODE</span>
          <span className="foot-value mono">
            {env?.nodeVersion ?? "bulunamadı"}
            {env?.nodeSupported ? <Check size={12} className="ok-icon" /> : null}
          </span>
        </div>
        <div className="foot-item">
          <span className="foot-label mono">SESLENDİRME</span>
          <span className="foot-value mono">
            {env
              ? `${ttsEngines.filter((engine) => engine.ready).length}/${ttsEngines.length} motor hazır`
              : "bulunamadı"}
            {ttsReady ? <Check size={12} className="ok-icon" /> : null}
          </span>
        </div>
        <div className="foot-item grow">
          <span className="foot-label mono">ÇIKTI</span>
          <span className="foot-value mono">out/ · MP4 / H.264</span>
        </div>
        <span className="foot-version mono">v{env?.version ?? "0.1.0"}</span>
      </footer>

      {pendingRename ? (
        <Modal
          title="Projeyi yeniden adlandır"
          subtitle="Yalnızca görünen ad değişir; proje kimliği ve dosyalar aynı kalır."
          onClose={() => setPendingRename(null)}
          width={440}
          footer={
            <div className="modal-actions">
              <Button variant="quiet" onClick={() => setPendingRename(null)}>
                Vazgeç
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  onRename(pendingRename.id, renameValue);
                  setPendingRename(null);
                }}
                disabled={!renameValue.trim()}
              >
                Adı kaydet
              </Button>
            </div>
          }
        >
          <label className="field">
            <span className="field-label">Proje adı</span>
            <TextInput value={renameValue} onChange={setRenameValue} />
          </label>
        </Modal>
      ) : null}

      {pendingDelete ? (
        <Modal
          title="Projeyi sil"
          subtitle="Bu işlem proje dosyasını ve kopyalanan varlıkları siler."
          onClose={() => setPendingDelete(null)}
          width={460}
          footer={
            <div className="modal-actions">
              <Button variant="quiet" onClick={() => setPendingDelete(null)}>
                Vazgeç
              </Button>
              <Button
                variant="danger"
                icon={Trash2}
                onClick={() => {
                  onDelete(pendingDelete.id);
                  setPendingDelete(null);
                }}
              >
                Projeyi sil
              </Button>
            </div>
          }
        >
          <p className="confirm-text">
            <strong>{pendingDelete.name}</strong> kalıcı olarak silinecek. Emin misin?
          </p>
        </Modal>
      ) : null}

      {orphans ? (
        <Modal
          title="Depolama temizliği"
          subtitle="public/studio altındaki proje görselleri ve sesleri arasında hiçbir projede kullanılmayanları bulur."
          onClose={() => setOrphans(null)}
          width={520}
          footer={
            <div className="modal-actions">
              <Button variant="quiet" onClick={() => setOrphans(null)}>
                {orphans.deleted ? "Kapat" : "Vazgeç"}
              </Button>
              {!orphans.deleted ? (
                <Button
                  variant="danger"
                  icon={Trash2}
                  onClick={() => {
                    void cleanupOrphans();
                  }}
                  disabled={orphanBusy || orphans.files.length === 0}
                >
                  {orphans.files.length === 0
                    ? "Silinecek dosya yok"
                    : `${orphans.files.length} dosyayı sil`}
                </Button>
              ) : null}
            </div>
          }
        >
          {orphans.deleted ? (
            <p className="confirm-text">
              {orphans.files.length} kullanılmayan dosya silindi; yaklaşık{" "}
              <strong>{formatSize(orphans.totalSize)}</strong> alan boşaltıldı.
            </p>
          ) : orphans.files.length === 0 ? (
            <p className="confirm-text">
              Her şey yerinde. Kullanılmayan dosya bulunmadı.
            </p>
          ) : (
            <>
              <p className="confirm-text">
                <strong>{orphans.files.length}</strong> kullanılmayan dosya bulundu, toplam{" "}
                <strong>{formatSize(orphans.totalSize)}</strong>. Silmek istediğine emin misin?
              </p>
              <ul className="orphan-list mono">
                {orphans.files.slice(0, 8).map((file) => (
                  <li key={file.path}>
                    <span>{file.path.replace(/^studio\//, "")}</span>
                    <span>{formatSize(file.size)}</span>
                  </li>
                ))}
                {orphans.files.length > 8 ? (
                  <li>
                    <span>… {orphans.files.length - 8} dosya daha</span>
                    <span />
                  </li>
                ) : null}
              </ul>
              <p className="section-note">
                Kapsam: <span className="mono">public/studio</span>. Render
                çıktıları (<span className="mono">out/</span>), paylaşılan
                kütüphane dosyaları ve proje JSON'ları taranmaz.
              </p>
            </>
          )}
        </Modal>
      ) : null}

      {creating ? (
        <div className="creating-overlay">
          <div className="creating-card">
            <Wand2 size={20} className="spin-slow" />
            <span>Proje hazırlanıyor…</span>
          </div>
        </div>
      ) : null}
    </div>
  );
};
