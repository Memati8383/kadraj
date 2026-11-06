import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  Activity,
  ArrowRight,
  Check,
  Clapperboard,
  Copy,
  Download,
  Eraser,
  FileText,
  Film,
  Loader2,
  Pencil,
  Sparkles,
  TriangleAlert,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { BrandMark } from "../components/BrandMark";
import type { StudioTemplate } from "../../../src/videos/studio/types";
import { LAYOUT_LABELS, TEMPLATE_PRESETS } from "../../../src/videos/studio/types";
import type { StoryPreset, StoryPresetId } from "../../../src/videos/studio/stories";
import {
  STORY_ORDER,
  STORY_PRESETS,
  storyDurationSeconds,
} from "../../../src/videos/studio/stories";
import type {
  DiagnosticsSummary,
  Environment,
  HealthReport,
  OrphanReport,
  ProjectSummary,
} from "../lib/api";
import { api, fileSrc } from "../lib/api";
import { toMessage } from "../lib/errors";
import { shortDate } from "../lib/spec";
import { APP_VERSION } from "../lib/version";
import { DiagnosticsModal, HealthModal, HEALTH_LABELS } from "../components/HomePanels";
import { TemplatePoster } from "../components/TemplatePoster";
import { Button, Modal, TextInput } from "../components/ui";

type Props = {
  projects: ProjectSummary[];
  env: Environment | null;
  loading: boolean;
  creating: boolean;
  onCreate: (story: StoryPresetId, template: StudioTemplate, name: string) => void;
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

type FormatFilter = "all" | "landscape" | "portrait" | "square";

type Format = Exclude<FormatFilter, "all">;

const formatOf = (story: StoryPreset): Format => {
  if (story.width === story.height) {
    return "square";
  }
  return story.width < story.height ? "portrait" : "landscape";
};

const FORMAT_META: Record<Format, { label: string; short: string }> = {
  landscape: { label: "Yatay", short: "16:9 yatay" },
  portrait: { label: "Dikey", short: "9:16 dikey" },
  square: { label: "Kare", short: "1:1 kare" },
};

const FORMAT_FILTERS: Array<{ id: FormatFilter; label: string }> = [
  { id: "all", label: "Tümü" },
  { id: "landscape", label: "Yatay" },
  { id: "portrait", label: "Dikey" },
  { id: "square", label: "Kare" },
];

const stagger = (index: number): CSSProperties =>
  ({ "--i": index } as CSSProperties);

/**
 * Şablon kartındaki sıcak ışığı imlecin altına taşır.
 *
 * Işık, kendi katmanındaki sabit boyutlu bir dairedir; yalnızca `transform`
 * yazılır, yani kartın torunlarının tarzı yeniden hesaplanmaz. Yazma işi
 * kare başına bir kez yapılır (rAF), böylece yüksek yenileme hızlı farelerde
 * bile imleç başına bir boş boyama oluşmaz.
 */
type GlowNode = HTMLElement & {
  __pending?: { x: number; y: number };
  __frame?: number;
};

const trackSpotlight = (event: React.PointerEvent<HTMLButtonElement>): void => {
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    return;
  }
  const glow = card.querySelector<GlowNode>(".template-glow");
  if (!glow) {
    return;
  }
  glow.__pending = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
  if (glow.__frame) {
    return;
  }
  glow.__frame = requestAnimationFrame(() => {
    glow.__frame = 0;
    const point = glow.__pending;
    if (!point) {
      return;
    }
    glow.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) translate(-50%, -50%)`;
  });
};

const formatSize = (bytes: number): string => {
  if (!bytes) {
    return "0 KB";
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const ONBOARDING_KEY = "kadraj.onboarding.v1";

const readOnboarded = (): boolean => {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "1";
  // Depolama okunamazsa ilk açılış paneli tekrar gösterilmez.
  } catch {
    return true;
  }
};

const rememberOnboarded = (): void => {
  try {
    localStorage.setItem(ONBOARDING_KEY, "1");
  } catch {
    // Depolama kapalıysa sihirbaz yalnızca bu oturumda kapanır.
  }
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
  const [look, setLook] = useState<StudioTemplate>("editorial");
  const [filter, setFilter] = useState<FormatFilter>("all");
  const [projectQuery, setProjectQuery] = useState("");
  const [projectSort, setProjectSort] = useState("recent");
  const visibleProjects = useMemo(() => {
    const query = projectQuery.trim().toLocaleLowerCase("tr-TR");
    return projects.filter((project) =>
      `${project.name} ${project.id} ${TEMPLATE_PRESETS[project.template]?.label ?? ""}`
        .toLocaleLowerCase("tr-TR").includes(query),
    ).sort((a, b) => {
      if (projectSort === "name") return a.name.localeCompare(b.name, "tr");
      if (projectSort === "scenes") return b.sceneCount - a.sceneCount || a.name.localeCompare(b.name, "tr");
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [projects, projectQuery, projectSort]);
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const [pendingRename, setPendingRename] = useState<ProjectSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [orphans, setOrphans] = useState<OrphanReport | null>(null);
  const [orphanBusy, setOrphanBusy] = useState(false);
  const [health, setHealth] = useState<HealthReport | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthBusy, setHealthBusy] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [repairBusy, setRepairBusy] = useState(false);
  const [repairActions, setRepairActions] = useState<string[] | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsSummary | null>(null);
  const [diagOpen, setDiagOpen] = useState(false);
  const [diagBusy, setDiagBusy] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);
  const [diagSaved, setDiagSaved] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(() => !readOnboarded());
  const nodeMissing = Boolean(env && !env.nodeVersion);
  const nodeUnsupported = Boolean(env?.nodeVersion && !env.nodeSupported);
  const ttsEngines = env?.ttsEngines ?? [];
  const ttsReady = ttsEngines.some((engine) => engine.ready);
  const ttsMissing = Boolean(env && !ttsReady);
  const showEnvBanner = nodeMissing || nodeUnsupported || ttsMissing;

  useEffect(() => {
    let live = true;
    api
      .getHealth()
      .then((report) => {
        if (live) {
          setHealth(report);
          setHealthError(null);
        }
      })
      .catch((error: unknown) => {
        if (live) {
          setHealthError(toMessage(error));
        }
      });
    return () => {
      live = false;
    };
  }, []);

  const refreshHealth = async (): Promise<void> => {
    setHealthBusy(true);
    try {
      setHealth(await api.getHealth());
      setHealthError(null);
    } catch (error) {
      setHealthError(toMessage(error));
    } finally {
      setHealthBusy(false);
    }
  };

  const refreshDiagnostics = async (): Promise<void> => {
    try {
      setDiagnostics(await api.getDiagnostics());
      setDiagError(null);
    } catch (error) {
      setDiagError(toMessage(error));
    }
  };

  /**
   * Tanılama dosyasını kullanıcının seçtiği klasöre yazar. Günlük hiçbir
   * yere gönderilmez; yalnız yerel dosya üretilir.
   */
  const saveDiagnostics = async (): Promise<void> => {
    setDiagSaved(null);
    const target = await api.pickFolder();
    if (!target) return;
    setDiagBusy(true);
    try {
      setDiagSaved(await api.exportDiagnostics(target));
      setDiagError(null);
      await refreshDiagnostics();
    } catch (error) {
      setDiagError(toMessage(error));
    } finally {
      setDiagBusy(false);
    }
  };

  const repair = async (): Promise<void> => {
    setRepairBusy(true);
    try {
      const report = await api.repairEnvironment();
      setHealth(report.health);
      setRepairActions(report.actions);
      setHealthError(null);
    } catch (error) {
      setHealthError(toMessage(error));
    } finally {
      setRepairBusy(false);
    }
  };

  const dismissOnboarding = (): void => {
    rememberOnboarded();
    setShowOnboarding(false);
  };

  const startFromOnboarding = (): void => {
    dismissOnboarding();
    onDemo();
  };

  const counts = useMemo<Record<FormatFilter, number>>(() => {
    const rows: Record<FormatFilter, number> = {
      all: STORY_ORDER.length,
      landscape: 0,
      portrait: 0,
      square: 0,
    };
    for (const id of STORY_ORDER) {
      rows[formatOf(STORY_PRESETS[id])] += 1;
    }
    return rows;
  }, []);

  const visibleStories = useMemo(
    () =>
      STORY_ORDER.filter(
        (id) => filter === "all" || formatOf(STORY_PRESETS[id]) === filter,
      ),
    [filter],
  );

  const create = (story: StoryPresetId): void => {
    const preset = STORY_PRESETS[story];
    // "Dikey sosyal video" + "videosu" ikilemesini önle.
    const fallback = /video$/i.test(preset.label)
      ? `${preset.label}su`
      : `${preset.label} videosu`;
    onCreate(story, look, name.trim() || fallback);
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

      <header className="home-top">
        <div className="brand">
          <BrandMark />
          <span className="brand-word mono">KADRAJ</span>
          <span className="brand-rule" aria-hidden="true" />
          <span className="brand-sub">yerel video atölyesi</span>
        </div>
        <div className="home-top-right">
          <span className="home-count mono">
            {String(projects.length).padStart(2, "0")} proje
          </span>
          <div className="home-actions">
            <button
              type="button"
              className="home-action"
              onClick={() => {
                setHealthOpen(true);
                void refreshHealth();
              }}
              title="Ortam sağlığını denetle ve onar"
            >
              <Activity size={13} /> <span>Sağlık</span>
            </button>
            <button
              type="button"
              className="home-action"
              onClick={() => {
                setDiagOpen(true);
                void refreshDiagnostics();
              }}
              title="Yerel tanılama günlüğünü görüntüle ve dışa aktar"
            >
              <FileText size={13} /> <span>Tanılama</span>
              {health && !health.ok ? (
                <span className="health-badge" aria-label="Sorun var">
                  !
                </span>
              ) : null}
            </button>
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
          <span className="local-pill mono">
            <span className="dot on" /> yalnızca bu bilgisayar
          </span>
        </div>
      </header>

      <main className="home-main">
        {showOnboarding && health ? (
          <section className="first-run" aria-labelledby="first-run-heading">
            <div className="first-run-copy">
              <span className="eyebrow">İlk kurulum · v{env?.version ?? APP_VERSION}</span>
              <h2 id="first-run-heading">
                {health.ok ? "Kadraj bu bilgisayarda hazır." : "Kadraj için birkaç adım kaldı."}
              </h2>
              <p>
                {health.ok
                  ? "Çalışma klasörleri ve araçlar hazır. Bir şablon seçerek başlayabilir ya da örnek projeyi açabilirsin."
                  : "Aşağıdaki kalemleri gözden geçir; onarılabilir sorunları tek tıkla giderebilirsin. Yazı, görsel ve müzik düzenleme Node.js olmadan da çalışır."}
              </p>
            </div>
            <ul className="health-list compact">
              {health.checks.map((check) => (
                <li key={check.id} className={`health-row ${check.status}`}>
                  <span className={`health-dot ${check.status}`} aria-hidden="true" />
                  <span className="health-label">{check.label}</span>
                  <span className={`health-status ${check.status}`}>
                    {HEALTH_LABELS[check.status]}
                  </span>
                </li>
              ))}
            </ul>
            <div className="first-run-actions">
              <Button variant="primary" icon={Sparkles} onClick={startFromOnboarding}>
                Örnek projeyle başla
              </Button>
              <Button
                icon={Activity}
                onClick={() => {
                  setHealthOpen(true);
                  void refreshHealth();
                }}
              >
                Sağlık raporu
              </Button>
              <Button variant="quiet" onClick={dismissOnboarding}>
                Atla
              </Button>
            </div>
          </section>
        ) : null}

        {healthError ? (
          <div className="env-banner" role="alert">
            <TriangleAlert size={16} />
            <div className="env-banner-copy">
              <p>
                <strong>Ortam denetlenemedi.</strong> {healthError}
              </p>
            </div>
          </div>
        ) : null}

        {showEnvBanner ? (
          <div className="env-banner" role="status">
            <TriangleAlert size={16} />
            <div className="env-banner-copy">
              {nodeMissing ? (
                <p>
                  <strong>Node.js bulunamadı.</strong> Render ve video üretimi çalışmaz.{" "}
                  <span className="mono">node --version</span> komutunu dene; yoksa Node
                  22.18+ (22.x) ya da 24+ kur.
                  {" "}<button type="button" className="text-add" onClick={() => void api.openPath("https://nodejs.org/")}>Node.js indir</button>
                </p>
              ) : null}
              {nodeUnsupported ? (
                <p>
                  <strong>Node.js sürümü desteklenmiyor.</strong> Render için Node{" "}
                  <span className="mono">22.18+ (22.x)</span> ya
                  da <span className="mono">24+</span> gerekir. Kurulu sürüm:{" "}
                  <span className="mono">{env?.nodeVersion}</span>.
                </p>
              ) : null}
              {ttsMissing ? (
                <p>
                  <strong>Seslendirme motoru bulunamadı.</strong> Seslendirme kapalı; yazı,
                  görsel ve müzik düzenleme kullanılabilir. Video üretimi ayrıca desteklenen Node.js gerektirir. Kurmak için{" "}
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
              <span className="hero-kicker-no mono">
                {String(STORY_ORDER.length).padStart(2, "0")} AKIŞ · 3 GÖRÜNÜM
              </span>
            </div>
            <h1>
              Şablonu seç,
              <br />
              gerisini <em>anlat.</em>
            </h1>
            <p>
              Metni yaz, gerisini Kadraj yerel olarak üretsin — dosyaların
              bilgisayarından çıkmaz. Ürün lansmanından dikey reele, müşteri
              yorumundan kampanyaya yedi hazır akış; seslendirmeyi ve kareleri
              Kadraj halleder.
            </p>
            <div className="hero-status mono">
              <span className="hero-status-item">
                <span className="dot on" /> yerel
              </span>
              <span className="hero-status-item">{STORY_ORDER.length} şablon</span>
              <span className="hero-status-item">
                {Object.keys(LAYOUT_LABELS).length} sahne düzeni
              </span>
              <span className="hero-status-item">MP4 · H.264</span>
            </div>
          </div>

          <aside className="hero-side">
            <div className="hero-side-label mono">
              <span className="hero-side-take">YENİ PROJE</span>
              <span>01</span>
            </div>
            <label className="hero-name-label" htmlFor="new-project-name">
              Proje adı
            </label>
            <input
              id="new-project-name"
              className="hero-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Örn. Bahar kampanyası"
            />
            <div className="hero-look">
              <span className="hero-look-label mono">GÖRÜNÜM</span>
              <div className="look-strip" role="group" aria-label="Yeni proje görünümü">
                {TEMPLATE_ORDER.map((template) => {
                  const preset = TEMPLATE_PRESETS[template];
                  return (
                    <button
                      key={template}
                      type="button"
                      className={look === template ? "look-option active" : "look-option"}
                      onClick={() => setLook(template)}
                      aria-pressed={look === template}
                      title={preset.description}
                      disabled={creating}
                    >
                      <span
                        className="look-swatch"
                        style={{ background: preset.accent }}
                        aria-hidden="true"
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="hero-look-hint">{TEMPLATE_PRESETS[look].description}</p>
            </div>
            <div className="hero-side-foot">
              <button type="button" className="demo-link" onClick={onDemo} disabled={creating}>
                <Sparkles size={14} /> Örnek projeyle başla
              </button>
              <span className="hero-side-mark mono">ŞABLON SEÇ ↓</span>
            </div>
          </aside>
        </section>

        <section className="template-section" aria-labelledby="template-heading">
          <div className="home-section-head">
            <div className="home-section-title">
              <span className="eyebrow">Kütüphane</span>
              <h2 id="template-heading">Yedi hazır akış.</h2>
            </div>
            <div className="template-filters" role="group" aria-label="Şablonları biçime göre filtrele">
              {FORMAT_FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={filter === item.id ? "filter-chip active" : "filter-chip"}
                  onClick={() => setFilter(item.id)}
                  aria-pressed={filter === item.id}
                >
                  {item.label}
                  <span className="mono">{counts[item.id]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="templates template-wall">
            {visibleStories.map((storyId, index) => {
              const story = STORY_PRESETS[storyId];
              const format = formatOf(story);
              return (
                <button
                  key={storyId}
                  type="button"
                  className={`template-card card-${storyId}`}
                  onClick={() => create(storyId)}
                  onPointerMove={trackSpotlight}
                  disabled={creating}
                  style={stagger(index)}
                  title={`${story.label} şablonunu aç`}
                >
                  <div className="template-visual">
                    <TemplatePoster storyId={storyId} priority={index < 2} />
                    <span className="template-scrim" aria-hidden="true" />
                    <span className="template-glow" aria-hidden="true" />
                    <div className="template-info">
                      <span className="template-meta-line mono">
                        {FORMAT_META[format].short} · {storyDurationSeconds(story)} sn ·{" "}
                        {story.scenes.length} sahne
                      </span>
                      <h3>{story.label}</h3>
                      <p>{story.description}</p>
                      <span className="template-cta mono">
                        Şablonu aç <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="recents" aria-labelledby="recents-heading">
          <div className="recents-head">
            <div className="home-section-title">
              <span className="eyebrow">Arşiv</span>
              <h2 id="recents-heading">Son projeler</h2>
            </div>
            <span className="recents-count mono">
              {String(projects.length).padStart(2, "0")} KAYIT
            </span>
          </div>

          {projects.length > 0 ? (
            <div className="project-tools">
              <label className="field">
                <span className="field-label">Projelerde ara</span>
                <input type="search" className="text-input" value={projectQuery}
                  placeholder="Proje adı, kimliği veya görünümü"
                  onChange={(event) => setProjectQuery(event.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">Sıralama</span>
                <select className="text-input" value={projectSort} onChange={(event) => setProjectSort(event.target.value)}>
                  <option value="recent">Son düzenlenen</option>
                  <option value="name">Proje adı · A–Z</option>
                  <option value="scenes">Sahne sayısı · çoktan aza</option>
                </select>
              </label>
              <span className="mono" role="status">{visibleProjects.length} / {projects.length} proje</span>
            </div>
          ) : null}

          {loading ? (
            <div className="loading-row">
              <Loader2 size={15} className="spin" /> Projeler okunuyor…
            </div>
          ) : projects.length === 0 ? (
            <div className="recents-empty">
              <span className="recents-empty-no mono">00</span>
              <div>
                <p>Henüz proje yok.</p>
                <span>Yukarıdan bir şablon seç; ilk videon burada görünsün.</span>
              </div>
              <Film size={20} className="recents-empty-icon" />
            </div>
          ) : visibleProjects.length === 0 ? (
            <div className="recents-empty">
              <p>Bu aramayla eşleşen proje yok.</p>
              <Button variant="quiet" onClick={() => setProjectQuery("")}>Aramayı temizle</Button>
            </div>
          ) : (
            <div className="recent-list">
              {visibleProjects.map((project, index) => (
                <div className="recent-row" key={project.id} style={stagger(index)}>
                  <span className="recent-no mono">{String(index + 1).padStart(2, "0")}</span>
                  <button type="button" className="recent-main" onClick={() => onOpen(project.id)}>
                    <span className={project.cover ? "recent-icon has-cover" : "recent-icon"}>
                      {project.cover ? (
                        <>
                          {/* eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz kapağı, render edilmez */}
                          <img src={fileSrc(project.cover)} alt="" loading="lazy" />
                        </>
                      ) : (
                        <Clapperboard size={17} />
                      )}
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
        <span className="foot-version mono">v{env?.version ?? APP_VERSION}</span>
      </footer>

      <HealthModal
        open={healthOpen}
        health={health}
        error={healthError}
        busy={healthBusy}
        repairBusy={repairBusy}
        repairActions={repairActions}
        onClose={() => setHealthOpen(false)}
        onRefresh={() => void refreshHealth()}
        onRepair={() => void repair()}
      />

      <DiagnosticsModal
        open={diagOpen}
        summary={diagnostics}
        busy={diagBusy}
        error={diagError}
        saved={diagSaved}
        onClose={() => setDiagOpen(false)}
        onRefresh={() => void refreshDiagnostics()}
        onSave={() => void saveDiagnostics()}
      />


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
          subtitle="Proje ve yedekleri silinir. Medya, diğer projeler ve marka kitleri için korunur; depolama temizliğiyle kaldırılabilir."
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
                  disabled={orphanBusy || orphans.files.length === 0 || Boolean(orphans.error)}
                >
                  {orphans.files.length === 0
                    ? "Silinecek dosya yok"
                    : `${orphans.files.length} dosyayı sil`}
                </Button>
              ) : null}
            </div>
          }
        >
          {orphans.error ? <p className="confirm-text" role="alert">{orphans.error}</p> : null}
          {orphans.failures?.length ? <p className="confirm-text" role="alert">
            {orphans.failures.length} dosya silinemedi. Dosyalar korundu; izinleri kontrol edip tekrar tara.
          </p> : null}
          {orphans.deleted ? (
            <p className="confirm-text">
              {orphans.files.length} kullanılmayan dosya silindi; yaklaşık{" "}
              <strong>{formatSize(orphans.totalSize)}</strong> alan boşaltıldı.
            </p>
          ) : orphans.error ? null : orphans.files.length === 0 ? (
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
