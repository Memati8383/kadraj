import { useCallback, useEffect, useRef, useState, lazy, Suspense } from "react";
import { toMessage } from "./lib/errors";
import type { StoryPresetId, StudioSpec, StudioTemplate } from "../../src/videos/studio";
import { createStudioSpecFromStory } from "../../src/videos/studio/stories";
import { normalizeSpec } from "../../src/videos/studio/types";
import {
  api,
  configureAssets,
  DESKTOP_ONLY_MESSAGE,
  isTauri,
  loadDemoSpec,
} from "./lib/api";
import type { Environment, OrphanReport, ProjectSummary } from "./lib/api";
import { Home } from "./screens/Home";
import { RenderQueue } from "./components/RenderQueue";
import { getRenderQueue, setRenderQueuePaused } from "./lib/renderQueue";
import { BrandMark } from "./components/BrandMark";
import { Button, Modal, Toast } from "./components/ui";

/** Düzenleyici ilk boyamaya girmez; yalnızca açıldığında yüklenir. */
const Editor = lazy(() =>
  import("./screens/Editor").then((module) => ({ default: module.Editor })),
);

const HISTORY_LIMIT = 50;
const COALESCE_MS = 600;

const DesktopOnly: React.FC = () => (
  <div className="desktop-only">
    <div className="desktop-only-card">
      <BrandMark />
      <span className="eyebrow">Kadraj</span>
      <h1>Masaüstü uygulaması</h1>
      <p>
        Bu arayüz bir web sitesi değil. Kadraj, Windows üzerinde kendi penceresinde çalışan
        yerel bir kurgu uygulamasıdır; görsel ve ses dosyaların bilgisayarından çıkmaz.
      </p>
      <p className="desktop-only-hint">
        Açmak için proje klasöründeki <code>start-app.cmd</code> dosyasına çift tıkla ya da
        terminalde <code>npm run app</code> çalıştır.
      </p>
      <p className="desktop-only-error mono">{DESKTOP_ONLY_MESSAGE}</p>
    </div>
  </div>
);

export const App: React.FC = () => {
  const [env, setEnv] = useState<Environment | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [spec, setSpec] = useState<StudioSpec | null>(null);
  const [route, setRoute] = useState<"home" | "editor">("home");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [closeBlocked, setCloseBlocked] = useState(false);
  const [closeSaveError, setCloseSaveError] = useState<string | null>(null);
  const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 });

  const specRef = useRef<StudioSpec | null>(null);
  const pendingRef = useRef(false);
  const pastRef = useRef<StudioSpec[]>([]);
  const futureRef = useRef<StudioSpec[]>([]);
  const lastChangeRef = useRef(0);
  const closingRef = useRef(false);
  const retryRef = useRef(0);
  const queuedEditsRef = useRef<Array<() => void>>([]);
  const drainingRef = useRef(false);

  specRef.current = spec;
  pendingRef.current = pending;

  const syncHistory = (): void => {
    setHistoryCounts({ past: pastRef.current.length, future: futureRef.current.length });
  };

  const resetHistory = (): void => {
    pastRef.current = [];
    futureRef.current = [];
    lastChangeRef.current = 0;
    syncHistory();
  };

  /**
   * Kapanış sürerken gelen düzenlemeyi kaybetmek yerine sıraya alır.
   * Kapanış başarısız olursa ya da kaydetme beklerken yeni düzenleme gelirse
   * sıra boşaltılır; böylece hiçbir değişiklik sessizce yutulmaz.
   */
  const deferEdit = useCallback((edit: () => void): boolean => {
    if (!closingRef.current || drainingRef.current) {
      return false;
    }
    queuedEditsRef.current = [...queuedEditsRef.current.slice(-(HISTORY_LIMIT - 1)), edit];
    return true;
  }, []);

  const drainQueuedEdits = useCallback((): void => {
    if (queuedEditsRef.current.length === 0) {
      return;
    }
    const queued = queuedEditsRef.current;
    queuedEditsRef.current = [];
    drainingRef.current = true;
    try {
      for (const edit of queued) {
        edit();
      }
    } finally {
      drainingRef.current = false;
    }
  }, []);

  const refreshProjects = useCallback(async (): Promise<void> => {
    if (!isTauri()) {
      return;
    }
    try {
      setProjects(await api.listProjects());
    } catch (reason) {
      setNotice(toMessage(reason));
    }
  }, []);

  useEffect(() => {
    if (!isTauri()) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const boot = async (): Promise<void> => {
      try {
        const [environment, list] = await Promise.all([api.getEnvironment(), api.listProjects()]);
        configureAssets(environment.projectRoot);
        if (cancelled) {
          return;
        }
        setEnv(environment);
        setProjects(list);
      } catch (reason) {
        if (!cancelled) {
          setNotice(toMessage(reason));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isTauri()) {
      return;
    }
    let dispose: (() => void) | undefined;
    void api.onRenderCloseBlocked(() => {
      // Kapanma render yüzünden engellendi: bayrağı burada bırakma; yoksa
      // "iptal et ve kapat" düğmesi ve tüm düzenlemeler sessizce ölü kalır.
      closingRef.current = false;
      setCloseBlocked(true);
    }).then((cleanup) => {
      dispose = cleanup;
    });
    return () => dispose?.();
  }, []);

  const flushProject = useCallback(async () => {
    for (;;) {
      drainQueuedEdits();
      const current = specRef.current;
      if (!current) return;
      await api.saveProject(current);
      if (queuedEditsRef.current.length || current !== specRef.current) continue;
      pendingRef.current = false;
      setPending(false);
      setSaveState("saved");
      return;
    }
  }, [drainQueuedEdits]);

  useEffect(() => {
    const flush = () => {
      if (!pendingRef.current || closingRef.current) return;
      void flushProject().catch((error) => setCloseSaveError(String(error)));
    };
    const hidden = () => { if (document.hidden) flush(); };
    const unload = (event: BeforeUnloadEvent) => {
      if (!pendingRef.current) return;
      event.preventDefault();
      event.returnValue = true;
      flush();
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("beforeunload", unload);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("beforeunload", unload);
    };
  }, [flushProject]);

  const requestQuit = useCallback(async (): Promise<void> => {
    if (closingRef.current) {
      return;
    }
    closingRef.current = true;
    const wasPaused = getRenderQueue().paused;
    setRenderQueuePaused(true);
    let closed = false;
    try {
      await flushProject();
      await api.quitApp();
      closed = true;
    } catch (reason) {
      setRenderQueuePaused(wasPaused);
      setCloseSaveError(toMessage(reason));
    } finally {
      // Kapanış gerçekleşmediyse kilit açılır; bekleyen düzenlemeler uygulanır.
      closingRef.current = false;
      if (!closed) {
        drainQueuedEdits();
      }
    }
  }, [drainQueuedEdits, flushProject]);

  useEffect(() => {
    if (!isTauri()) {
      return;
    }
    let dispose: (() => void) | undefined;
    void api.onCloseRequested(() => {
      void requestQuit();
    }).then((cleanup) => {
      dispose = cleanup;
    });
    return () => dispose?.();
  }, [requestQuit]);

  useEffect(() => {
    if (!pending || !spec) {
      return;
    }
    let cancelled = false;
    let retryTimer: number | undefined;
    retryRef.current = 0;

    const persist = async (): Promise<void> => {
      if (closingRef.current || specRef.current !== spec) return;
      try {
        const snapshot = spec;
        await api.saveProject(spec);
        if (cancelled) {
          return;
        }
        if (specRef.current !== snapshot) return;
        retryRef.current = 0;
        setSaveState("saved");
        setPending(false);
        await refreshProjects();
      } catch {
        if (cancelled) {
          return;
        }
        retryRef.current += 1;
        setSaveState("error");
        if (retryRef.current <= 3) {
          const delay = 1000 * 2 ** (retryRef.current - 1);
          retryTimer = window.setTimeout(() => {
            void persist();
          }, delay);
        } else {
          setNotice("Proje kaydedilemedi. Disk alanını ve klasör izinlerini kontrol et.");
        }
      }
    };

    const handle = window.setTimeout(() => {
      void persist();
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
      if (retryTimer) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [spec, pending, refreshProjects]);

  useEffect(() => {
    if (!notice) {
      return;
    }
    const handle = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(handle);
  }, [notice]);

  const applySpecChange = (next: StudioSpec, forceStructural = false): void => {
    const current = specRef.current;
    if (!current || current.id !== next.id) {
      return;
    }
    const now = Date.now();
    const structural =
      forceStructural ||
      current.scenes.length !== next.scenes.length ||
      current.voiceovers.length !== next.voiceovers.length ||
      current.sfx.length !== next.sfx.length ||
      current.template !== next.template ||
      current.fps !== next.fps ||
      current.width !== next.width ||
      current.height !== next.height ||
      current.captions !== next.captions ||
      (current.music === null) !== (next.music === null);
    const coalesce =
      !structural && now - lastChangeRef.current < COALESCE_MS && pastRef.current.length > 0;

    if (!coalesce) {
      pastRef.current = [...pastRef.current.slice(-(HISTORY_LIMIT - 1)), current];
    }
    futureRef.current = [];
    lastChangeRef.current = now;
    syncHistory();

    setSpec(next);
    specRef.current = next;
    setPending(true);
    setSaveState("saving");
  };

  const changeSpec = (next: StudioSpec, forceStructural = false): void => {
    if (deferEdit(() => applySpecChange(next, forceStructural))) return;
    applySpecChange(next, forceStructural);
  };

  const runUndo = useCallback((): void => {
    const previous = pastRef.current[pastRef.current.length - 1];
    const current = specRef.current;
    if (!previous || !current) {
      return;
    }
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [current, ...futureRef.current].slice(0, HISTORY_LIMIT);
    lastChangeRef.current = 0;
    syncHistory();
    setSpec(previous);
    specRef.current = previous;
    setPending(true);
    setSaveState("saving");
  }, []);

  const undo = useCallback((): void => {
    if (deferEdit(runUndo)) return;
    runUndo();
  }, [deferEdit, runUndo]);

  const runRedo = useCallback((): void => {
    const next = futureRef.current[0];
    const current = specRef.current;
    if (!next || !current) {
      return;
    }
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current.slice(-(HISTORY_LIMIT - 1)), current];
    lastChangeRef.current = 0;
    syncHistory();
    setSpec(next);
    specRef.current = next;
    setPending(true);
    setSaveState("saving");
  }, []);

  const redo = useCallback((): void => {
    if (deferEdit(runRedo)) return;
    runRedo();
  }, [deferEdit, runRedo]);

  const openProject = async (id: string): Promise<void> => {
    setCreating(true);
    try {
      const loaded = await api.loadProject(id);
      setSpec(normalizeSpec(loaded));
      setSaveState("saved");
      setPending(false);
      resetHistory();
      setRoute("editor");
    } catch (reason) {
      setNotice(toMessage(reason));
    } finally {
      setCreating(false);
    }
  };

  const createProject = async (
    story: StoryPresetId,
    template: StudioTemplate,
    name: string,
  ): Promise<void> => {
    setCreating(true);
    try {
      const created = createStudioSpecFromStory(story, name, template);
      await api.saveProject(created);
      setSpec(created);
      setSaveState("saved");
      setPending(false);
      resetHistory();
      setRoute("editor");
      await refreshProjects();
    } catch (reason) {
      setNotice(toMessage(reason));
    } finally {
      setCreating(false);
    }
  };

  const openDemo = async (): Promise<void> => {
    setCreating(true);
    try {
      const demo = loadDemoSpec();
      await api.saveProject(demo);
      setSpec(demo);
      setSaveState("saved");
      setPending(false);
      resetHistory();
      setRoute("editor");
      await refreshProjects();
    } catch (reason) {
      setNotice(toMessage(reason));
    } finally {
      setCreating(false);
    }
  };

  const deleteProject = async (id: string): Promise<void> => {
    try {
      await api.deleteProject(id);
      await refreshProjects();
      if (spec?.id === id) {
        setSpec(null);
        setRoute("home");
        resetHistory();
      }
    } catch (reason) {
      setNotice(toMessage(reason));
    }
  };

  const duplicateProject = async (id: string): Promise<void> => {
    setCreating(true);
    try {
      const copy = await api.duplicateProject(id);
      const stamped = { ...copy, updatedAt: new Date().toISOString() };
      await api.saveProject(stamped);
      setSpec(stamped);
      setSaveState("saved");
      setPending(false);
      resetHistory();
      setRoute("editor");
      await refreshProjects();
    } catch (reason) {
      setNotice(toMessage(reason));
    } finally {
      setCreating(false);
    }
  };

  const renameProject = async (id: string, name: string): Promise<void> => {
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }
    try {
      const loaded = await api.loadProject(id);
      const next = {
        ...normalizeSpec(loaded),
        name: trimmed,
        updatedAt: new Date().toISOString(),
      };
      await api.saveProject(next);
      if (spec?.id === id) {
        setSpec(next);
        setPending(false);
        setSaveState("saved");
      }
      await refreshProjects();
      setNotice(`Proje adı "${trimmed}" olarak güncellendi.`);
    } catch (reason) {
      setNotice(toMessage(reason));
    }
  };

  const importProject = async (): Promise<void> => {
    setCreating(true);
    try {
      const dir = await api.pickFolder();
      if (!dir) {
        return;
      }
      const imported = await api.importProject(dir);
      const next = { ...normalizeSpec(imported), updatedAt: new Date().toISOString() };
      await api.saveProject(next);
      setSpec(next);
      setSaveState("saved");
      setPending(false);
      resetHistory();
      setRoute("editor");
      await refreshProjects();
      setNotice(`"${next.name}" içe aktarıldı.`);
    } catch (reason) {
      setNotice(toMessage(reason));
    } finally {
      setCreating(false);
    }
  };

  const exportProject = async (id: string): Promise<void> => {
    try {
      const dir = await api.pickFolder();
      if (!dir) {
        return;
      }
      const target = await api.exportProject(id, dir);
      setNotice(`Proje dışa aktarıldı: ${target}`);
    } catch (reason) {
      setNotice(toMessage(reason));
    }
  };

  const scanOrphans = async (): Promise<OrphanReport> => {
    try {
      return await api.cleanupOrphans(false, getRenderQueue().jobs.map((job) => job.spec));
    } catch (reason) {
      setNotice(toMessage(reason));
      return { files: [], totalSize: 0, deleted: false, error: String(reason) };
    }
  };

  const cleanupOrphans = async (): Promise<OrphanReport> => {
    try {
      const report = await api.cleanupOrphans(true, getRenderQueue().jobs.map((job) => job.spec));
      setNotice(
        report.files.length > 0
          ? `${report.files.length} kullanılmayan dosya silindi. ${report.failures?.length ?? 0} dosya silinemedi.`
          : "Silinecek dosya yoktu.",
      );
      return report;
    } catch (reason) {
      setNotice(toMessage(reason));
      return { files: [], totalSize: 0, deleted: false, error: String(reason) };
    }
  };

  const goHome = async (): Promise<void> => {
    if (spec && pendingRef.current) {
      try {
        await api.saveProject(spec);
      } catch (reason) {
        setSaveState("error");
        setNotice(`Proje kaydedilemedi; düzenleyici açık bırakıldı. ${String(reason)}`);
        return;
      }
      if (specRef.current !== spec) return;
    }
    setPending(false);
    setRoute("home");
    await refreshProjects();
  };

  if (!isTauri()) {
    return <DesktopOnly />;
  }

  const closeModal = closeBlocked ? (
    <Modal
      title="Render sürüyor"
      subtitle="Uygulamayı kapatmadan önce devam eden render'ı durdurmalısın."
      onClose={() => setCloseBlocked(false)}
      width={460}
      footer={
        <div className="modal-actions">
          <Button variant="quiet" onClick={() => setCloseBlocked(false)}>
            Vazgeç
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              void requestQuit();
            }}
          >
            Render'ı iptal et ve kapat
          </Button>
        </div>
      }
    >
      <p className="confirm-text">
        Kapatırsan yarım kalan MP4 dosyası silinir. Render'ın bitmesini beklemek için
        pencereyi açık bırak.
      </p>
    </Modal>
  ) : null;

  const closeSaveModal = closeSaveError ? (
    <Modal
      title="Kaydedilemedi"
      subtitle="Kadraj kapanmadan önce son değişiklikleri kaydetmeye çalıştı ama başaramadı."
      onClose={() => {
        closingRef.current = false;
        setCloseSaveError(null);
      }}
      width={480}
      footer={
        <div className="modal-actions">
          <Button
            variant="quiet"
            onClick={() => {
              closingRef.current = false;
              setCloseSaveError(null);
            }}
          >
            Vazgeç
          </Button>
          <Button
            onClick={() => {
              setCloseSaveError(null);
              void requestQuit();
            }}
          >
            Tekrar dene
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setRenderQueuePaused(true);
              void api.quitApp().catch((reason: unknown) => {
                setCloseSaveError(String(reason));
              });
            }}
          >
            Kaydetmeden kapat
          </Button>
        </div>
      }
    >
      <p className="confirm-text">
        Disk dolu olabilir ya da proje klasörü salt okunur. Son değişiklikleri kaybetmemek
        için sorunu giderip tekrar dene.
      </p>
      <p className="confirm-text mono">{closeSaveError}</p>
    </Modal>
  ) : null;

  if (route === "editor" && spec) {
    return (
      <>
        <div className="route-frame" key="editor">
          <Suspense
            fallback={
              <div className="route-loading">
                <span className="mono">Düzenleyici hazırlanıyor…</span>
              </div>
            }
          >
            <Editor
              spec={spec}
              env={env}
              saveState={saveState}
              onChange={changeSpec}
              onBack={() => {
                void goHome();
              }}
              onUndo={undo}
              onRedo={redo}
              canUndo={historyCounts.past > 0}
              canRedo={historyCounts.future > 0}
            />
          </Suspense>
        </div>
        {notice ? <Toast message={notice} onClose={() => setNotice(null)} /> : null}
        <RenderQueue />
        {closeModal}
        {closeSaveModal}
      </>
    );
  }

  return (
    <>
      <div className="route-frame" key="home">
        <Home
          projects={projects}
          env={env}
          loading={loading}
          creating={creating}
          onCreate={createProject}
          onOpen={(id) => {
            void openProject(id);
          }}
          onDelete={deleteProject}
          onDuplicate={(id) => {
            void duplicateProject(id);
          }}
          onRename={(id, name) => {
            void renameProject(id, name);
          }}
          onDemo={openDemo}
          onExport={(id) => {
            void exportProject(id);
          }}
          onImport={() => {
            void importProject();
          }}
          onScanOrphans={scanOrphans}
          onCleanupOrphans={cleanupOrphans}
        />
      </div>
      {notice ? <Toast message={notice} onClose={() => setNotice(null)} /> : null}
      <RenderQueue />
      {closeModal}
      {closeSaveModal}
    </>
  );
};
