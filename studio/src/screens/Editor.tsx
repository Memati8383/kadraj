import { useEffect, useMemo, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import {
  ChevronLeft,
  Clapperboard,
  Loader2,
  Mic,
  Redo2,
  Save,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import type { SceneLayout, StudioRenderPreset, StudioSpec } from "../../../src/videos/studio";
import { createScene, newId, normalizeSpec, sceneFrames } from "../../../src/videos/studio";
import type { Environment, RenderLog, RenderProgress, RenderStage } from "../lib/api";
import { api } from "../lib/api";
import { formatSeconds, sceneAtFrame, starts, totalFrames } from "../lib/spec";
import { Preview } from "../components/Preview";
import { SceneRail, type Selection } from "../components/SceneRail";
import { Timeline } from "../components/Timeline";
import { Inspector } from "../components/Inspector";
import { IDLE_RENDER, RenderPanel, type RenderUiState } from "../components/RenderPanel";
import { Button, Modal } from "../components/ui";

type Props = {
  spec: StudioSpec;
  env: Environment | null;
  saveState: "saved" | "saving" | "error";
  onChange: (spec: StudioSpec, structural?: boolean) => void;
  onBack: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

export const Editor: React.FC<Props> = ({
  spec,
  env,
  saveState,
  onChange,
  onBack,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}) => {
  const playerRef = useRef<PlayerRef | null>(null);
  const ttsEngines = env?.ttsEngines ?? [];
  const ttsReady = ttsEngines.some((engine) => engine.ready);
  const pendingSeekRef = useRef<number | null>(null);
  const [selection, setSelection] = useState<Selection>({ kind: "scene", index: 0 });
  const [currentFrame, setCurrentFrame] = useState(() => {
    const total = spec.scenes.reduce((sum, scene) => sum + sceneFrames(scene), 0);
    return Math.min(24, Math.max(0, total - 1));
  });
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loopScene, setLoopScene] = useState(false);
  const [renderOpen, setRenderOpen] = useState(false);
  const [render, setRender] = useState<RenderUiState>(IDLE_RENDER);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [pathError, setPathError] = useState<string | null>(null);
  const pathErrorTimer = useRef<number | null>(null);

  const offsets = useMemo(() => starts(spec), [spec]);
  const duration = Math.max(1, totalFrames(spec));
  const playheadScene = sceneAtFrame(spec, currentFrame);
  const initialFrame = Math.min(24, Math.max(0, duration - 1));
  const rendering = render.status === "running";

  const patch = (partial: Partial<StudioSpec>, structural = false): void => {
    onChange({ ...spec, ...partial, updatedAt: new Date().toISOString() }, structural);
  };

  const seek = (frame: number): void => {
    const next = Math.max(0, Math.min(duration - 1, Math.round(frame)));
    playerRef.current?.seekTo(next);
    setCurrentFrame(next);
  };

  const select = (next: Selection, jump = false): void => {
    setSelection(next);
    if (jump && next.kind === "scene") {
      const start = offsets[next.index] ?? 0;
      const end = start + sceneFrames(spec.scenes[next.index]) - 1;
      const frame = Math.min(start + 24, end);
      seek(frame);
    }
  };

  const toggleMute = (): void => {
    const player = playerRef.current;
    if (!player) {
      return;
    }
    if (player.isMuted()) {
      player.unmute();
      setMuted(false);
    } else {
      player.mute();
      setMuted(true);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const disposers: Array<() => void> = [];

    const attach = async (): Promise<void> => {
      const progressDispose = await api.onRenderProgress((payload: RenderProgress) => {
        if (payload.id !== spec.id) {
          return;
        }
        setRender((state) => ({
          ...state,
          status: "running",
          progress: payload.progress,
          message: `${payload.renderedFrames} / ${payload.totalFrames} kare`,
        }));
      });
      const stageDispose = await api.onRenderStage((payload: RenderStage) => {
        if (payload.id !== spec.id) {
          return;
        }
        setRender((state) => ({
          ...state,
          status: "running",
          stage: payload.stage,
          message: payload.message || state.message,
        }));
      });
      const logDispose = await api.onRenderLog((payload: RenderLog) => {
        if (payload.id !== spec.id) {
          return;
        }
        setRender((state) => ({
          ...state,
          logs: [...state.logs.slice(-90), payload.line],
        }));
      });

      if (cancelled) {
        progressDispose();
        stageDispose();
        logDispose();
        return;
      }
      disposers.push(progressDispose, stageDispose, logDispose);
    };

    void attach();
    return () => {
      cancelled = true;
      disposers.forEach((dispose) => dispose());
    };
  }, [spec.id]);

  useEffect(() => {
    if (selection.kind === "scene" && selection.index >= spec.scenes.length) {
      setSelection({ kind: "scene", index: Math.max(0, spec.scenes.length - 1) });
    }
    if (currentFrame > duration - 1) {
      setCurrentFrame(duration - 1);
      playerRef.current?.seekTo(duration - 1);
    }
  }, [spec.scenes.length, duration, selection, currentFrame]);

  useEffect(() => {
    const pending = pendingSeekRef.current;
    if (pending === null) {
      return;
    }
    pendingSeekRef.current = null;
    const next = Math.max(0, Math.min(duration - 1, pending));
    playerRef.current?.seekTo(next);
    setCurrentFrame(next);
  }, [duration]);

  useEffect(() => {
    if (!loopScene || !playing || selection.kind !== "scene") {
      return;
    }
    const scene = spec.scenes[selection.index];
    if (!scene) {
      return;
    }
    const start = offsets[selection.index] ?? 0;
    const end = start + sceneFrames(scene);
    if (currentFrame >= end) {
      seek(start);
    }
  }, [currentFrame, loopScene, playing, selection, offsets, spec.scenes, duration]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
        return;
      }
      if (modifier && event.key.toLowerCase() === "y") {
        event.preventDefault();
        onRedo();
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        playerRef.current?.toggle();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        seek(currentFrame - (event.shiftKey ? spec.fps : 1));
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        seek(currentFrame + (event.shiftKey ? spec.fps : 1));
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        seek(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        seek(duration - 1);
        return;
      }
      if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        toggleMute();
        return;
      }
      if (event.key === "Delete" && selection.kind === "scene" && spec.scenes.length > 1) {
        event.preventDefault();
        setPendingDelete(selection.index);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    onUndo,
    onRedo,
    currentFrame,
    duration,
    spec.fps,
    spec.scenes.length,
    selection,
  ]);

  const addScene = (layout: SceneLayout): void => {
    const insertAt = selection.kind === "scene" ? selection.index + 1 : spec.scenes.length;
    const scene = createScene(layout);
    const scenes = [...spec.scenes.slice(0, insertAt), scene, ...spec.scenes.slice(insertAt)];
    patch({ scenes }, true);
    setSelection({ kind: "scene", index: insertAt });
    const nextStarts = starts({ ...spec, scenes });
    const start = nextStarts[insertAt] ?? 0;
    const nextTotal = Math.max(1, totalFrames({ ...spec, scenes }));
    const frame = Math.min(
      start + Math.min(24, Math.round(spec.fps * 0.6)),
      nextTotal - 1,
    );
    playerRef.current?.seekTo(frame);
    setCurrentFrame(frame);
    pendingSeekRef.current = frame;
  };

  const duplicateScene = (index: number): void => {
    const source = spec.scenes[index];
    const copy = {
      ...source,
      id: newId(source.layout),
      bullets: [...source.bullets],
      images: [...source.images],
    };
    const scenes = [...spec.scenes.slice(0, index + 1), copy, ...spec.scenes.slice(index + 1)];
    patch({ scenes }, true);
    setSelection({ kind: "scene", index: index + 1 });
  };

  const deleteScene = (index: number): void => {
    const scenes = spec.scenes.filter((_, position) => position !== index);
    patch({ scenes }, true);
    setPendingDelete(null);
    setSelection({ kind: "scene", index: Math.max(0, index - 1) });
  };

  const moveScene = (index: number, direction: -1 | 1): void => {
    const target = index + direction;
    if (target < 0 || target >= spec.scenes.length) {
      return;
    }
    const scenes = [...spec.scenes];
    [scenes[index], scenes[target]] = [scenes[target], scenes[index]];
    patch({ scenes }, true);
    setSelection({ kind: "scene", index: target });
  };

  const reorderScene = (from: number, to: number): void => {
    if (from === to || from < 0 || from >= spec.scenes.length) {
      return;
    }
    const insert = to > from ? to - 1 : to;
    if (insert === from) {
      return;
    }
    const scenes = [...spec.scenes];
    const [moved] = scenes.splice(from, 1);
    scenes.splice(insert, 0, moved);
    patch({ scenes }, true);

    if (selection.kind === "scene") {
      if (selection.index === from) {
        setSelection({ kind: "scene", index: insert });
      } else {
        let index = selection.index;
        if (from < index) {
          index -= 1;
        }
        if (insert <= index) {
          index += 1;
        }
        setSelection({ kind: "scene", index });
      }
    }
  };

  const startRender = async (
    outputName: string,
    quality: StudioRenderPreset,
  ): Promise<void> => {
    if (spec.renderPreset !== quality) {
      patch({ renderPreset: quality });
    }
    setRender({
      ...IDLE_RENDER,
      status: "running",
      message: "Hazırlanıyor…",
      startedAt: Date.now(),
    });
    try {
      const output = await api.renderProject(spec, outputName, quality);
      setRender((state) => ({
        ...state,
        status: "done",
        progress: 1,
        output,
      }));
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      const cancelled = message.toLowerCase().includes("iptal");
      setRender((state) => ({
        ...state,
        status: cancelled ? "cancelled" : "error",
        error: cancelled ? "" : message,
        message: cancelled ? "Render iptal edildi." : state.message,
      }));
    }
  };

  const cancelRender = async (): Promise<void> => {
    try {
      await api.cancelRender(spec.id);
    } catch {
      setRender((state) => ({ ...state, message: "Render durdurulamadı." }));
    }
  };

  const restoreBackup = async (): Promise<boolean> => {
    try {
      const restored = await api.restoreProjectBackup(spec.id);
      onChange(normalizeSpec(restored), true);
      return true;
    } catch {
      return false;
    }
  };

  const openPath = async (path: string): Promise<void> => {
    try {
      await api.openPath(path);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setPathError(`Dosya açılamadı: ${message}`);
      if (pathErrorTimer.current !== null) {
        window.clearTimeout(pathErrorTimer.current);
      }
      pathErrorTimer.current = window.setTimeout(() => {
        setPathError(null);
        pathErrorTimer.current = null;
      }, 5000);
    }
  };

  useEffect(
    () => () => {
      if (pathErrorTimer.current !== null) {
        window.clearTimeout(pathErrorTimer.current);
      }
    },
    [],
  );

  const saveLabel =
    saveState === "saving" ? "Kaydediliyor…" : saveState === "error" ? "Kaydedilemedi" : "Kaydedildi";

  return (
    <div className="editor">
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="back-button"
            onClick={onBack}
            disabled={rendering}
            title={rendering ? "Render sürerken projelere dönülemez" : "Projelere dön"}
            aria-label="Projelere dön"
          >
            <ChevronLeft size={17} />
          </button>
          <div className="brand compact">
            <span className="brand-mark small">K</span>
            <span className="brand-word mono">KADRAJ</span>
          </div>
          <span className="topbar-divider" />
          <div className="project-title">
            <span className="project-name">{spec.name}</span>
            <span
              className={`save-state mono ${saveState}`}
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {saveState === "saving" ? (
                <Loader2 size={11} className="spin" />
              ) : saveState === "error" ? (
                <TriangleAlert size={11} />
              ) : (
                <Save size={11} />
              )}
              {saveLabel}
            </span>
          </div>
          <div className="history-buttons">
            <button
              type="button"
              className="history-button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Geri al (Ctrl+Z)"
              aria-label="Geri al"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              className="history-button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Yinele (Ctrl+Y)"
              aria-label="Yinele"
            >
              <Redo2 size={14} />
            </button>
          </div>
        </div>

        <div className="topbar-right">
          <span className="topbar-duration mono">
            {formatSeconds(duration, spec.fps)} · {spec.scenes.length} sahne
          </span>
          <Button
            variant="primary"
            icon={Clapperboard}
            onClick={() => {
              setRenderOpen(true);
              if (render.status === "done" || render.status === "error" || render.status === "cancelled") {
                setRender(IDLE_RENDER);
              }
            }}
          >
            Render al
          </Button>
        </div>
      </header>

      {env && (!env.nodeVersion || !env.nodeSupported || !ttsReady) ? (
        <div className="editor-alert">
          {!env.nodeVersion ? (
            <span>
              <TriangleAlert size={12} /> Node.js bulunamadı; render çalışmaz.
            </span>
          ) : null}
          {env.nodeVersion && !env.nodeSupported ? (
            <span>
              <TriangleAlert size={12} /> Node {env.nodeVersion} desteklenmiyor; Node 20.19+,
              22.13+ ya da 24+ kur.
            </span>
          ) : null}
          {!ttsReady ? (
            <span>
              <Mic size={12} /> Seslendirme motoru bulunamadı; seslendirme kapalı.
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="workspace">
        <SceneRail
          spec={spec}
          selection={selection}
          activeIndex={playheadScene}
          onSelect={(next) => select(next, next.kind === "scene")}
          onAddScene={addScene}
          onDuplicate={duplicateScene}
          onDelete={(index) => setPendingDelete(index)}
          onMove={moveScene}
          onReorder={reorderScene}
          projectId={spec.id}
        />

        <main className="canvas-column">
          <Preview
            spec={spec}
            playerRef={playerRef}
            currentFrame={currentFrame}
            onFrame={setCurrentFrame}
            onPlaying={setPlaying}
            playing={playing}
            sceneTitle={spec.scenes[playheadScene]?.title.split("\n")[0] ?? "Sahne"}
            sceneIndex={playheadScene}
            initialFrame={initialFrame}
            muted={muted}
            onToggleMute={toggleMute}
            loopScene={loopScene}
            onToggleLoopScene={() => setLoopScene((value) => !value)}
          />

          <Timeline
            spec={spec}
            selection={selection}
            currentFrame={currentFrame}
            onSeek={seek}
            onSelect={(next) => select(next)}
            onPatch={patch}
            onReorder={reorderScene}
          />
        </main>

        <Inspector
          spec={spec}
          selection={selection}
          currentFrame={currentFrame}
          onChange={onChange}
          ttsEngines={ttsEngines}
          onSelect={(next) => select(next, next.kind === "scene")}
          onRestoreBackup={restoreBackup}
        />
      </div>

      {renderOpen ? (
        <RenderPanel
          spec={spec}
          env={env}
          state={render}
          onClose={() => setRenderOpen(false)}
          onStart={startRender}
          onCancel={() => {
            void cancelRender();
          }}
          onOpenPath={(path) => {
            void openPath(path);
          }}
        />
      ) : null}

      {pendingDelete !== null ? (
        <Modal
          title="Sahneyi sil"
          subtitle="Sahne ve içindeki metinler silinir. Seslendirme klipleri projede kalır."
          onClose={() => setPendingDelete(null)}
          width={460}
          footer={
            <div className="modal-actions">
              <Button variant="quiet" onClick={() => setPendingDelete(null)}>
                Vazgeç
              </Button>
              <Button variant="danger" onClick={() => deleteScene(pendingDelete)}>
                Sahneyi sil
              </Button>
            </div>
          }
        >
          <p className="confirm-text">
            <strong>{spec.scenes[pendingDelete]?.title.split("\n")[0] || "Sahne"}</strong> silinecek.
          </p>
        </Modal>
      ) : null}

      {pathError ? (
        <div className="toast" role="alert">
          <span>{pathError}</span>
          <button
            type="button"
            onClick={() => {
              setPathError(null);
              if (pathErrorTimer.current !== null) {
                window.clearTimeout(pathErrorTimer.current);
                pathErrorTimer.current = null;
              }
            }}
            aria-label="Kapat"
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
};
