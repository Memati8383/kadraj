/// <reference types="vite/client" />
import type { StudioTemplate } from "../../../src/videos/studio";
import { createStudioSpec, newId } from "../../../src/videos/studio";
import type { AssetLibrary, Environment, ProjectSummary } from "./api";

/**
 * Tarayıcıda tasarım önizlemesi: `npm run app:web -- --open "/?preview=1"`.
 * Yalnızca geliştirme derlemesinde devreye girer; masaüstü uygulamasını etkilemez.
 * Tauri IPC katmanını bellek içi bir sahte arka uçla değiştirir.
 */

const TEMPLATES: StudioTemplate[] = ["editorial", "tech", "minimal"];
const NAMES = [
  "Gece Yarısı Notları",
  "Kontrol Sende",
  "Sade ve Net",
  "Uzun isimli bir proje denemesi",
];

const SPECS = new Map<string, ReturnType<typeof createStudioSpec>>();
NAMES.forEach((name, index) => {
  const spec = createStudioSpec(TEMPLATES[index % TEMPLATES.length], name);
  spec.id = `preview-${index + 1}`;
  spec.updatedAt = new Date(Date.now() - index * 36 * 60 * 60 * 1000).toISOString();
  SPECS.set(spec.id, spec);
});

const ENVIRONMENT: Environment = {
  projectRoot: "C:/Kadraj",
  outDir: "out/",
  nodeVersion: "22.13.0",
  nodeSupported: true,
  antaliaReady: true,
  ttsEngines: [
    { id: "antalia", label: "Antalia", ready: true, detail: "hazır" },
    { id: "ema", label: "EMA Lightning", ready: true, detail: "hazır" },
  ],
  version: "0.1.0",
};

const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d2430"/><stop offset="1" stop-color="#0a0c11"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><g stroke="#f4a63f" stroke-opacity=".18" stroke-width="2"><path d="M0 700 L1600 380"/><path d="M0 760 L1600 440"/><path d="M0 820 L1600 500"/></g><text x="80" y="150" fill="#f4a63f" fill-opacity=".75" font-family="monospace" font-size="34" letter-spacing="10">KADRAJ · ÖNİZLEME</text><text x="80" y="230" fill="#f5f0e4" fill-opacity=".5" font-family="sans-serif" font-size="52">görsel yer tutucu</text></svg>`,
)}`;

const summarize = (): ProjectSummary[] =>
  [...SPECS.values()]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((spec) => ({
      id: spec.id,
      name: spec.name,
      template: spec.template,
      updatedAt: spec.updatedAt,
      sceneCount: spec.scenes.length,
    }));

const firstSpec = (): ReturnType<typeof createStudioSpec> => {
  const found = SPECS.values().next().value;
  if (!found) {
    throw new Error("Önizleme projesi bulunamadı.");
  }
  return found;
};

export const installPreview = (): void => {
  if (!import.meta.env.DEV) {
    return;
  }
  if (new URLSearchParams(window.location.search).get("preview") !== "1") {
    return;
  }
  if ("__TAURI_INTERNALS__" in window) {
    return;
  }

  let callbackId = 1;

  const invoke = async (
    command: string,
    args: Record<string, unknown> = {},
  ): Promise<unknown> => {
    switch (command) {
      case "get_environment":
        return ENVIRONMENT;
      case "list_projects":
        return summarize();
      case "load_project":
        return SPECS.get(String(args.id)) ?? firstSpec();
      case "save_project": {
        const spec = args.spec as ReturnType<typeof createStudioSpec>;
        SPECS.set(spec.id, spec);
        return spec.id;
      }
      case "delete_project":
        SPECS.delete(String(args.id));
        return null;
      case "duplicate_project": {
        const source = SPECS.get(String(args.id)) ?? firstSpec();
        const copy = {
          ...source,
          id: newId("preview"),
          name: `${source.name} kopya`,
          updatedAt: new Date().toISOString(),
        };
        SPECS.set(copy.id, copy);
        return copy;
      }
      case "restore_project_backup":
        return SPECS.get(String(args.id)) ?? firstSpec();
      case "list_renders":
        return [];
      case "cleanup_orphans":
        return { files: [], totalSize: 0, deleted: Boolean(args.delete) };
      case "list_assets":
        return { images: [], audio: [] } satisfies AssetLibrary;
      case "import_asset":
        return args.sourcePath;
      case "import_project":
        return firstSpec();
      case "export_project":
        return `${String(args.targetDir)}/kadraj-onizleme`;
      case "render_project":
        throw new Error("Tarayıcı önizlemesinde render kapalı. Masaüstü uygulamasını kullan.");
      case "cancel_render":
        return true;
      case "quit_app":
      case "open_path":
        return null;
      default:
        if (command.startsWith("plugin:")) {
          return null;
        }
        throw new Error(`Önizleme arka ucu bu komutu tanımıyor: ${command}`);
    }
  };

  (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {
    invoke,
    transformCallback: () => {
      callbackId += 1;
      return callbackId;
    },
    convertFileSrc: () => PLACEHOLDER,
    metadata: {
      currentWindow: { label: "main" },
      currentWebview: { windowLabel: "main", label: "main" },
    },
  };
};
