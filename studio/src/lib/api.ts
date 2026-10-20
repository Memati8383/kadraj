import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  StudioCaption,
  StudioSpec,
  StudioTemplate,
  TtsEngineId,
} from "../../../src/videos/studio/types";
import { DEFAULT_STUDIO_SPEC, newId } from "../../../src/videos/studio/types";
import { setAssetResolver } from "../../../src/videos/studio/assets";
import { protectedBrandAssets } from "./brand";

export type TtsEngineStatus = {
  id: string;
  label: string;
  ready: boolean;
  detail: string;
};

export type Environment = {
  projectRoot: string;
  outDir: string;
  nodeVersion: string | null;
  nodeSupported: boolean;
  antaliaReady: boolean;
  ttsEngines: TtsEngineStatus[];
  version: string;
};

export type HealthStatus = "ok" | "warn" | "error" | "optional";

export type HealthCheck = {
  id: string;
  label: string;
  status: HealthStatus;
  detail: string;
  fixable: boolean;
};

export type HealthReport = {
  checks: HealthCheck[];
  ok: boolean;
  checkedAt: number;
};

export type RepairReport = {
  actions: string[];
  health: HealthReport;
};

/** Yerel tanılama günlüğü satırı (NDJSON satırı). */
export type DiagnosticLine = {
  ts: number;
  level: "info" | "warn" | "error";
  scope: string;
  message: string;
};

export type DiagnosticsSummary = {
  version: string;
  logPath: string;
  logBytes: number;
  rotated: number;
  maxBytes: number;
  lines: DiagnosticLine[];
};

export type ProjectSummary = {
  id: string;
  name: string;
  template: StudioTemplate;
  updatedAt: string;
  sceneCount: number;
  cover?: string | null;
};

/** Proje sürüm geçmişi: son elle/anlık görüntü ve anlık görüntüler. */
export type ProjectVersion = {
  name: string;
  savedAt: number;
  bytes: number;
  kind: "backup" | "snapshot";
};

export type ThumbnailSet = {
  cover: string;
  scenes: string[];
};

export type AssetItem = {
  path: string;
  label: string;
  group: string;
};

export type AssetLibrary = {
  images: AssetItem[];
  videos: AssetItem[];
  audio: AssetItem[];
};

export type RenderProgress = {
  id: string;
  progress: number;
  renderedFrames: number;
  totalFrames: number;
};

export type RenderStage = {
  id: string;
  stage: string;
  message: string;
};

export type RenderLog = {
  id: string;
  line: string;
};

export type WhisperStatus = {
  available: boolean;
  installed: boolean;
  ready: boolean;
  model: string;
  models: string[];
  reason?: string | null;
};

export type WhisperVerify = {
  ok: boolean;
  size: number;
  expected: string;
  actual?: string | null;
  reason?: string | null;
  model: string;
  path: string;
};

export type WhisperProgress = {
  stage: "transcribing" | "done" | string;
  index: number;
  total: number;
};

/** `getSilentParts()` çıktısı: saniye cinsinden aralıklar. */
export type SilenceRange = {
  startInSeconds: number;
  endInSeconds: number;
};

export type SilenceReport = {
  audibleParts: SilenceRange[];
  silentParts: SilenceRange[];
  durationInSeconds: number;
};

export type RenderHistoryItem = {
  name: string;
  path: string;
  size: number;
  modified: number;
};

export type OrphanReport = {
  files: Array<{ path: string; size: number }>;
  totalSize: number;
  deleted: boolean;
  failures?: Array<{ path: string; error: string }>;
  error?: string;
};

export const DESKTOP_ONLY_MESSAGE =
  "Kadraj yalnızca masaüstü uygulaması olarak çalışır. `start-app.cmd` dosyasını veya `npm run app` komutunu kullan.";

export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

// IPC komutlarının iş parçacığına alınma sırası kayıt sırası garantisi değildir.
let saveTail: Promise<unknown> = Promise.resolve();

/** `out/` altındaki bir dosyayı asset protokolüyle gösterilebilir URL'ye çevirir. */
export const fileSrc = (absolutePath: string): string => {
  if (!absolutePath) {
    return "";
  }
  return convertFileSrc(absolutePath.replace(/\\/g, "/"));
};

const requireDesktop = (): void => {
  if (!isTauri()) {
    throw new Error(DESKTOP_ONLY_MESSAGE);
  }
};

/**
 * Önizlemedeki görsel ve sesleri proje kökündeki `public/` klasörüne bağlar.
 * Render tarafı varsayılan `staticFile()` çözücüsünü kullanmaya devam eder.
 */
export const configureAssets = (projectRoot: string): void => {
  if (!isTauri()) {
    return;
  }
  const root = projectRoot.replace(/\\/g, "/").replace(/\/+$/, "");
  setAssetResolver((src) => convertFileSrc(`${root}/public/${src.replace(/^\/+/, "")}`));
};

export const api = {
  async getEnvironment(): Promise<Environment> {
    requireDesktop();
    return invoke<Environment>("get_environment");
  },

  /** Çalışma klasörlerini, Node.js'i ve isteğe bağlı araçları denetler. */
  async getHealth(): Promise<HealthReport> {
    requireDesktop();
    return invoke<HealthReport>("get_health");
  },

  /** Onarılabilir ortam sorunlarını (eksik klasör, eski geçici dosya) giderir. */
  async repairEnvironment(): Promise<RepairReport> {
    requireDesktop();
    return invoke<RepairReport>("repair_environment");
  },

  /** Yerel tanılama günlüğünün özeti (son satırlar, yol, boyut). */
  async getDiagnostics(): Promise<DiagnosticsSummary> {
    requireDesktop();
    return invoke<DiagnosticsSummary>("diagnostics_summary");
  },

  /** Tanılama özetini seçilen klasöre JSON olarak yazar; yolu döndürür. */
  async exportDiagnostics(targetDir: string): Promise<string> {
    requireDesktop();
    return invoke<string>("export_diagnostics", { targetDir });
  },

  async listProjects(): Promise<ProjectSummary[]> {
    requireDesktop();
    return invoke<ProjectSummary[]>("list_projects");
  },

  async loadProject(id: string): Promise<StudioSpec> {
    requireDesktop();
    return invoke<StudioSpec>("load_project", { id });
  },

  async saveProject(spec: StudioSpec): Promise<string> {
    requireDesktop();
    const snapshot = structuredClone(spec);
    const task = saveTail.catch(() => undefined).then(() => invoke<string>("save_project", { spec: snapshot }));
    saveTail = task;
    return task;
  },

  async deleteProject(id: string): Promise<void> {
    requireDesktop();
    return invoke<void>("delete_project", { id });
  },

  async duplicateProject(id: string): Promise<StudioSpec> {
    requireDesktop();
    return invoke<StudioSpec>("duplicate_project", { id });
  },

  async restoreProjectBackup(id: string): Promise<StudioSpec> {
    requireDesktop();
    return invoke<StudioSpec>("restore_project_backup", { id });
  },

  async listProjectVersions(id: string): Promise<ProjectVersion[]> {
    requireDesktop();
    return invoke<ProjectVersion[]>("list_project_versions", { id });
  },

  async restoreProjectVersion(id: string, name: string): Promise<StudioSpec> {
    requireDesktop();
    return invoke<StudioSpec>("restore_project_version", { id, name });
  },

  async exportProject(id: string, targetDir: string): Promise<string> {
    requireDesktop();
    return invoke<string>("export_project", { id, targetDir });
  },

  async importProject(sourceDir: string): Promise<StudioSpec> {
    requireDesktop();
    return invoke<StudioSpec>("import_project", { sourceDir });
  },

  async listRenders(): Promise<RenderHistoryItem[]> {
    requireDesktop();
    return invoke<RenderHistoryItem[]>("list_renders");
  },

  async cleanupOrphans(remove: boolean, queuedSpecs: StudioSpec[] = []): Promise<OrphanReport> {
    requireDesktop();
    const queuedAssets: string[] = [];
    const collect = (value: unknown): void => {
      if (typeof value === "string") queuedAssets.push(value.replace(/\\/g, "/"));
      else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") Object.values(value).forEach(collect);
    };
    queuedSpecs.forEach(collect);
    return invoke<OrphanReport>("cleanup_orphans", {
      delete: remove, protectedAssets: [...protectedBrandAssets(), ...queuedAssets],
    });
  },

  async listAssets(): Promise<AssetLibrary> {
    requireDesktop();
    return invoke<AssetLibrary>("list_assets");
  },

  async importAsset(
    projectId: string,
    sourcePath: string,
    kind: "image" | "video" | "audio",
  ): Promise<string> {
    requireDesktop();
    return invoke<string>("import_asset", { projectId, sourcePath, kind });
  },

  async generateVoiceover(
    projectId: string,
    text: string,
    speed: number,
    engine?: TtsEngineId,
  ): Promise<string> {
    requireDesktop();
    return invoke<string>("generate_voiceover", { projectId, text, speed, engine });
  },

  async renderProject(
    spec: StudioSpec,
    outputName: string,
    quality: "draft" | "balanced" | "high" = "balanced",
    range?: [number, number],
    renderToken?: string,
  ): Promise<string> {
    requireDesktop();
    return invoke<string>("render_project", {
      spec,
      outputName,
      quality,
      range: range ?? null,
      renderToken: renderToken ?? null,
    });
  },

  async previewOutputName(name: string): Promise<string> {
    requireDesktop();
    return invoke<string>("preview_output_name", { name });
  },

  /** Seçili kareyi PNG kapak görseli olarak dışa aktarır. */
  async renderStill(spec: StudioSpec, frame: number): Promise<string> {
    requireDesktop();
    return invoke<string>("render_still", {
      spec,
      frame: Math.max(0, Math.round(Number(frame) || 0)),
    });
  },

  /** Sahne küçük resimlerini ve proje kapağını üretir. */
  async renderThumbs(spec: StudioSpec): Promise<ThumbnailSet> {
    requireDesktop();
    return invoke<ThumbnailSet>("render_thumbs", { spec });
  },

  /** Yerel Whisper kurulumunun ve seçili modelin durumunu döndürür. */
  async whisperStatus(model?: string): Promise<WhisperStatus> {
    requireDesktop();
    return invoke<WhisperStatus>("whisper_status", { model: model ?? null });
  },

  /** Whisper.cpp çalışma zamanını ve seçili modeli indirir. */
  async installWhisper(model = "small"): Promise<WhisperStatus> {
    requireDesktop();
    return invoke<WhisperStatus>("whisper_install", { model });
  },

  /** Devam eden model indirmesini iptal eder; yarım dosya sonraki denemede sürer. */
  async cancelWhisperDownload(): Promise<string> {
    requireDesktop();
    return invoke<string>("whisper_cancel");
  },

  /** Kurulu modeli boyut ve SHA-256 ile doğrular. */
  async verifyWhisper(model = "small"): Promise<WhisperVerify> {
    requireDesktop();
    return invoke<WhisperVerify>("whisper_verify", { model });
  },

  /** Kurulu modeli ve yarım indirmeyi diskten siler. */
  async removeWhisper(model = "small"): Promise<WhisperStatus> {
    requireDesktop();
    return invoke<WhisperStatus>("whisper_remove", { model });
  },

  /** Verilen seslendirme dosyalarını sırayla gerçek transkripte çevirir. */
  async transcribeVoiceovers(
    clips: string[],
    model = "small",
  ): Promise<StudioCaption[][]> {
    requireDesktop();
    return invoke<StudioCaption[][]>("transcribe_voiceovers", {
      clips,
      model,
      language: "tr",
    });
  },

  /** Altyazı metnini `out/` klasörüne SRT veya WebVTT olarak yazar. */
  async exportCaptions(spec: StudioSpec, content: string, format: "srt" | "vtt" = "srt"): Promise<string> {
    requireDesktop();
    return invoke<string>("export_captions", { spec, content, format });
  },

  /** Ses dosyasındaki duyulur aralıkları ölçer (sessizlik kırpma). */
  async detectSilence(src: string): Promise<SilenceReport> {
    requireDesktop();
    return invoke<SilenceReport>("detect_silence", { src });
  },

  async cancelRender(id: string, renderToken?: string): Promise<boolean> {
    requireDesktop();
    return invoke<boolean>("cancel_render", { id, renderToken: renderToken ?? null });
  },

  async quitApp(): Promise<void> {
    requireDesktop();
    return invoke<void>("quit_app");
  },

  async openPath(path: string): Promise<void> {
    requireDesktop();
    return invoke<void>("open_path", { path });
  },

  async pickFile(kind: "image" | "video" | "audio"): Promise<string | null> {
    requireDesktop();
    const filters =
      kind === "image"
        ? [{ name: "Görseller", extensions: ["png", "jpg", "jpeg", "webp", "avif"] }]
        : kind === "video"
          ? [{ name: "Videolar", extensions: ["mp4", "webm", "mov", "m4v"] }]
          : [{ name: "Ses dosyaları", extensions: ["wav", "mp3", "m4a", "ogg", "flac"] }];
    const selection = await open({ multiple: false, directory: false, filters });
    return typeof selection === "string" ? selection : null;
  },

  async pickFolder(): Promise<string | null> {
    requireDesktop();
    const selection = await open({ multiple: false, directory: true });
    return typeof selection === "string" ? selection : null;
  },

  async onRenderProgress(handler: (payload: RenderProgress) => void): Promise<() => void> {
    requireDesktop();
    return listen<RenderProgress>("render-progress", (event) => handler(event.payload));
  },

  async onRenderStage(handler: (payload: RenderStage) => void): Promise<() => void> {
    requireDesktop();
    return listen<RenderStage>("render-stage", (event) => handler(event.payload));
  },

  async onRenderLog(handler: (payload: RenderLog) => void): Promise<() => void> {
    requireDesktop();
    return listen<RenderLog>("render-log", (event) => handler(event.payload));
  },

  async onWhisperProgress(handler: (payload: WhisperProgress) => void): Promise<() => void> {
    requireDesktop();
    return listen<WhisperProgress>("whisper-progress", (event) => handler(event.payload));
  },

  async onRenderCloseBlocked(handler: () => void): Promise<() => void> {
    requireDesktop();
    return listen("render-close-blocked", () => handler());
  },

  async onCloseRequested(handler: () => void): Promise<() => void> {
    requireDesktop();
    return listen("app-close-requested", () => handler());
  },
};

export const loadDemoSpec = (): StudioSpec => ({
  ...DEFAULT_STUDIO_SPEC,
  // Her açılışta yeni kimlik: örnek proje öncekinin üzerine yazmaz.
  id: newId("demo"),
  updatedAt: new Date().toISOString(),
});
