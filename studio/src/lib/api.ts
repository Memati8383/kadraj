import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import type { StudioSpec, StudioTemplate, TtsEngineId } from "../../../src/videos/studio/types";
import { DEFAULT_STUDIO_SPEC, newId } from "../../../src/videos/studio/types";
import { setAssetResolver } from "../../../src/videos/studio/assets";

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

export type ProjectSummary = {
  id: string;
  name: string;
  template: StudioTemplate;
  updatedAt: string;
  sceneCount: number;
};

export type AssetItem = {
  path: string;
  label: string;
  group: string;
};

export type AssetLibrary = {
  images: AssetItem[];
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
};

export const DESKTOP_ONLY_MESSAGE =
  "Kadraj yalnızca masaüstü uygulaması olarak çalışır. `start-app.cmd` dosyasını veya `npm run app` komutunu kullan.";

export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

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
    return invoke<string>("save_project", { spec });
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

  async cleanupOrphans(remove: boolean): Promise<OrphanReport> {
    requireDesktop();
    return invoke<OrphanReport>("cleanup_orphans", { delete: remove });
  },

  async listAssets(): Promise<AssetLibrary> {
    requireDesktop();
    return invoke<AssetLibrary>("list_assets");
  },

  async importAsset(projectId: string, sourcePath: string, kind: "image" | "audio"): Promise<string> {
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
  ): Promise<string> {
    requireDesktop();
    return invoke<string>("render_project", { spec, outputName, quality });
  },

  async cancelRender(id: string): Promise<boolean> {
    requireDesktop();
    return invoke<boolean>("cancel_render", { id });
  },

  async quitApp(): Promise<void> {
    requireDesktop();
    return invoke<void>("quit_app");
  },

  async openPath(path: string): Promise<void> {
    requireDesktop();
    return invoke<void>("open_path", { path });
  },

  async pickFile(kind: "image" | "audio"): Promise<string | null> {
    requireDesktop();
    const filters =
      kind === "image"
        ? [{ name: "Görseller", extensions: ["png", "jpg", "jpeg", "webp", "avif"] }]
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
