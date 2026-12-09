import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  Film,
  Maximize2,
  Mic,
  Minus,
  Music2,
  Plus,
  Sparkles,
} from "lucide-react";
import type { StudioClip, StudioSpec } from "../../../src/videos/studio";
import {
  clipLengthFrames,
  sceneFrames,
  sceneStarts,
  studioDuration,
  transitionOverlap,
} from "../../../src/videos/studio";
import { formatSeconds } from "../lib/spec";
import { trackName } from "../lib/audio";
import { useAudioAnalysis } from "../lib/useAudioAnalysis";
import type { Selection } from "./SceneRail";

const MIN_ZOOM = 24;
const MAX_ZOOM = 360;
const DEFAULT_ZOOM = 62;
const SNAP_PIXELS = 7;

type Props = {
  spec: StudioSpec;
  selection: Selection;
  currentFrame: number;
  onSeek: (frame: number) => void;
  onSelect: (selection: Selection) => void;
  onPatch: (partial: Partial<StudioSpec>, structural?: boolean) => void;
  onReorder: (from: number, to: number) => void;
};

type ClipKind = "voiceover" | "sfx";

type ClipDrag =
  | {
      mode: "move";
      kind: ClipKind;
      id: string;
      startX: number;
      originalStart: number;
    }
  | {
      mode: "trim-start";
      kind: ClipKind;
      id: string;
      startX: number;
      originalStart: number;
      originalTrim: number;
      originalLength: number;
    }
  | {
      mode: "trim-end";
      kind: ClipKind;
      id: string;
      startX: number;
      originalLength: number;
    };

const clipName = (path: string): string => path.split("/").pop()?.replace(/\.[^.]+$/, "") ?? path;

const WaveformBase: React.FC<{ peaks: number[]; className?: string }> = ({ peaks, className }) => {
  if (peaks.length === 0) {
    return null;
  }
  const width = peaks.length;
  const top = peaks.map((value, index) => `${index},${50 - value * 45}`).join(" ");
  const bottom = peaks
    .map((_, index) => `${width - 1 - index},${50 + peaks[width - 1 - index] * 45}`)
    .join(" ");
  return (
    <svg
      className={className ? `clip-wave ${className}` : "clip-wave"}
      viewBox={`0 0 ${width} 100`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon points={`0,50 ${top} ${bottom}`} />
    </svg>
  );
};

const Waveform = memo(WaveformBase);

const slicePeaks = (
  peaks: number[],
  trimFrames: number,
  lengthFrames: number,
  fps: number,
  durationSeconds: number,
): number[] => {
  if (peaks.length === 0 || durationSeconds <= 0) {
    return peaks;
  }
  const startFraction = Math.max(0, Math.min(1, trimFrames / fps / durationSeconds));
  const endFraction = Math.max(
    startFraction,
    Math.min(1, (trimFrames / fps + lengthFrames / fps) / durationSeconds),
  );
  const from = Math.floor(startFraction * peaks.length);
  const to = Math.max(from + 1, Math.ceil(endFraction * peaks.length));
  return peaks.slice(from, to);
};

const AudioClipBase: React.FC<{
  clip: StudioClip;
  kind: ClipKind;
  fps: number;
  px: number;
  duration: number;
  selected: boolean;
  snap: (frame: number, length: number, alt: boolean, exclude: string) => number;
  onSelect: (selection: Selection) => void;
  onSeek: (frame: number) => void;
  onGrab: () => void;
  onUpdate: (clip: StudioClip) => void;
}> = ({ clip, kind, fps, px, duration, selected, snap, onSelect, onSeek, onGrab, onUpdate }) => {
  const analysis = useAudioAnalysis(clip.src);
  const drag = useRef<ClipDrag | null>(null);
  const length = clipLengthFrames(clip, fps, kind === "voiceover" ? 3 : 1.2);
  const trim = Math.max(0, clip.trimStart ?? 0);
  const left = (clip.startFrame / fps) * px;
  const width = Math.max(24, (length / fps) * px);
  const peaks = useMemo(
    () =>
      analysis
        ? slicePeaks(analysis.peaks, trim, length, fps, analysis.duration)
        : [],
    [analysis, trim, length, fps],
  );

  const begin = (
    event: ReactPointerEvent<HTMLElement>,
    mode: ClipDrag["mode"],
  ): void => {
    event.preventDefault();
    event.stopPropagation();
    const base = {
      kind,
      id: clip.id,
      startX: event.clientX,
      originalStart: clip.startFrame,
      originalTrim: trim,
      originalLength: length,
    };
    drag.current =
      mode === "move"
        ? { mode, kind, id: clip.id, startX: event.clientX, originalStart: clip.startFrame }
        : mode === "trim-start"
          ? { ...base, mode }
          : { mode, kind, id: clip.id, startX: event.clientX, originalLength: length };
    event.currentTarget.setPointerCapture(event.pointerId);
    onGrab();
    onSelect(kind === "voiceover" ? { kind: "voiceover" } : { kind: "sfx" });
    onSeek(clip.startFrame);
  };

  const move = (event: ReactPointerEvent<HTMLElement>): void => {
    const state = drag.current;
    if (!state) {
      return;
    }
    const delta = Math.round(((event.clientX - state.startX) / px) * fps);

    if (state.mode === "move") {
      const next = snap(
        Math.max(0, state.originalStart + delta),
        length,
        event.altKey,
        state.id,
      );
      onUpdate({
        ...clip,
        startFrame: Math.max(0, Math.min(duration - 1, next)),
      });
      onSeek(next);
      return;
    }

    if (state.mode === "trim-start") {
      const maximum = state.originalStart + state.originalLength - 1;
      const nextStart = Math.max(
        0,
        Math.min(maximum, snap(state.originalStart + delta, 1, event.altKey, state.id)),
      );
      const shift = nextStart - state.originalStart;
      const nextTrim = Math.max(0, state.originalTrim + shift);
      const realShift = nextTrim - state.originalTrim;
      const nextLength = Math.max(1, state.originalLength - realShift);
      onUpdate({
        ...clip,
        startFrame: state.originalStart + realShift,
        trimStart: nextTrim > 0 ? nextTrim : undefined,
        playFrames: nextLength,
      });
      onSeek(state.originalStart + realShift);
      return;
    }

    const sourceLimit =
      clip.durationFrames && clip.durationFrames > 0
        ? Math.max(1, clip.durationFrames - (clip.trimStart ?? 0))
        : state.originalLength + Math.round(fps * 60);
    const nextLength = Math.max(
      1,
      Math.min(sourceLimit, state.originalLength + delta),
    );
    onUpdate({ ...clip, playFrames: nextLength });
  };

  const end = (event: ReactPointerEvent<HTMLElement>): void => {
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const step = (event: React.KeyboardEvent, big: boolean): number => {
    const amount = big ? fps : 1;
    if (event.key === "ArrowLeft") {
      return -amount;
    }
    if (event.key === "ArrowRight") {
      return amount;
    }
    return 0;
  };

  const onClipKey = (event: React.KeyboardEvent<HTMLElement>): void => {
    if (event.target !== event.currentTarget) {
      return;
    }
    const delta = step(event, event.shiftKey);
    if (delta === 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onGrab();
    onSelect(kind === "voiceover" ? { kind: "voiceover" } : { kind: "sfx" });
    const next = Math.max(0, Math.min(duration - 1, clip.startFrame + delta));
    onUpdate({ ...clip, startFrame: next });
    onSeek(next);
  };

  const onTrimKey = (mode: "start" | "end") => (event: React.KeyboardEvent<HTMLElement>): void => {
    const delta = step(event, event.shiftKey);
    if (delta === 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onGrab();
    if (mode === "start") {
      const nextTrim = Math.max(0, trim + delta);
      const shift = nextTrim - trim;
      const nextLength = Math.max(1, length - shift);
      onUpdate({
        ...clip,
        startFrame: Math.max(0, clip.startFrame + shift),
        trimStart: nextTrim > 0 ? nextTrim : undefined,
        playFrames: nextLength,
      });
      onSeek(clip.startFrame + shift);
      return;
    }
    const limit =
      clip.durationFrames && clip.durationFrames > 0
        ? Math.max(1, clip.durationFrames - (clip.trimStart ?? 0))
        : length + Math.round(fps * 60);
    const nextLength = Math.max(1, Math.min(limit, length + delta));
    onUpdate({ ...clip, playFrames: nextLength });
  };

  return (
    <div
      className={[
        "audio-clip",
        kind === "voiceover" ? "vo" : "sfx",
        selected ? "selected" : "",
        analysis ? "has-wave" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ left, width }}
      tabIndex={0}
      role="group"
      aria-label={`${clip.label ?? clipName(clip.src)} ses klibi`}
      title={`${clip.label ?? clipName(clip.src)} · ${formatSeconds(clip.startFrame, fps)} · sürükle veya kenardan kırp`}
      onKeyDown={onClipKey}
      onPointerDown={(event) => begin(event, "move")}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => onSeek(clip.startFrame)}
    >
      <Waveform peaks={peaks} />
      <span className="clip-grip" aria-hidden="true" />
      <span className="clip-label">{clip.label ?? clipName(clip.src)}</span>
      <span
        className="clip-trim left"
        title="Baştan kırp"
        role="slider"
        aria-label="Klibin başlangıcını kırp"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, clip.startFrame + length - 1)}
        aria-valuenow={trim}
        tabIndex={0}
        onKeyDown={onTrimKey("start")}
        onPointerDown={(event) => begin(event, "trim-start")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <span
        className="clip-trim right"
        title="Sondan kırp"
        role="slider"
        aria-label="Klibin bitişini kırp"
        aria-valuemin={1}
        aria-valuemax={Math.max(1, length)}
        aria-valuenow={length}
        tabIndex={0}
        onKeyDown={onTrimKey("end")}
        onPointerDown={(event) => begin(event, "trim-end")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
    </div>
  );
};

const AudioClip = memo(
  AudioClipBase,
  (previous, next) =>
    previous.clip === next.clip &&
    previous.kind === next.kind &&
    previous.fps === next.fps &&
    previous.px === next.px &&
    previous.duration === next.duration &&
    previous.selected === next.selected,
);

export const Timeline: React.FC<Props> = ({
  spec,
  selection,
  currentFrame,
  onSeek,
  onSelect,
  onPatch,
  onReorder,
}) => {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [dragging, setDragging] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragScene = useRef<number | null>(null);
  const frozenPlayhead = useRef(0);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const duration = Math.max(1, studioDuration(spec));
  const seconds = duration / spec.fps;
  const starts = useMemo(() => sceneStarts(spec), [spec]);
  const overlap = transitionOverlap(spec);
  const canvasWidth = Math.max(320, seconds * zoom + 48);
  const px = zoom;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    const onWheel = (event: WheelEvent): void => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      event.preventDefault();
      const delta = event.deltaY < 0 ? 8 : -8;
      setZoom((value) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value + delta)));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    const x = (currentFrame / spec.fps) * zoom;
    const padding = 48;
    if (x < viewport.scrollLeft + padding) {
      viewport.scrollLeft = Math.max(0, x - padding);
    } else if (x > viewport.scrollLeft + viewport.clientWidth - padding) {
      viewport.scrollLeft = Math.max(0, x - viewport.clientWidth + padding * 2);
    }
  }, [currentFrame, spec.fps, zoom]);

  const frameAt = (clientX: number): number => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return 0;
    }
    const rect = viewport.getBoundingClientRect();
    const x = clientX - rect.left + viewport.scrollLeft;
    return Math.max(0, Math.min(duration - 1, Math.round((x / zoom) * spec.fps)));
  };

  const seekAt = (event: ReactPointerEvent<HTMLElement>): void => {
    if (event.button !== 0) {
      return;
    }
    const target = (event.target as HTMLElement).closest(
      ".audio-clip, .tl-scene, .clip-trim",
    );
    if (target) {
      return;
    }
    onSeek(frameAt(event.clientX));
  };

  const beginPlayhead = (event: ReactPointerEvent<HTMLElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    const move = (moveEvent: PointerEvent): void => {
      onSeek(frameAt(moveEvent.clientX));
    };
    const up = (): void => {
      setDragging(false);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    setDragging(true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    move(event.nativeEvent);
  };

  const snap = (frame: number, length: number, alt: boolean, exclude: string): number => {
    if (alt) {
      return frame;
    }
    const threshold = Math.max(1, Math.round((SNAP_PIXELS / zoom) * spec.fps));
    const start = Math.max(0, frame);
    const end = start + length;
    const targets: number[] = [0, frozenPlayhead.current, duration - 1];
    spec.scenes.forEach((scene, index) => {
      targets.push(starts[index]);
      targets.push(starts[index] + sceneFrames(scene));
    });
    [...spec.voiceovers, ...spec.sfx].forEach((clip) => {
      if (clip.id === exclude) {
        return;
      }
      targets.push(clip.startFrame);
      targets.push(clip.startFrame + clipLengthFrames(clip, spec.fps));
    });

    let bestDelta = Number.POSITIVE_INFINITY;
    let bestValue = frame;
    targets.forEach((target) => {
      const startDelta = target - start;
      if (Math.abs(startDelta) <= threshold && Math.abs(startDelta) < Math.abs(bestDelta)) {
        bestDelta = startDelta;
        bestValue = target;
      }
      const endDelta = target - end;
      if (Math.abs(endDelta) <= threshold && Math.abs(endDelta) < Math.abs(bestDelta)) {
        bestDelta = endDelta;
        bestValue = target - length;
      }
    });

    return Math.max(0, bestValue);
  };

  const ticks = useMemo(() => {
    const step = zoom >= 110 ? 1 : zoom >= 55 ? 2 : zoom >= 30 ? 5 : 10;
    const items: number[] = [];
    for (let second = 0; second <= Math.ceil(seconds); second += step) {
      items.push(second);
    }
    return items;
  }, [seconds, zoom]);

  const fit = (): void => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, (viewport.clientWidth - 32) / Math.max(1, seconds))));
  };

  const sceneDropIndex = (clientX: number): number => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return 0;
    }
    const frame = frameAt(clientX);
    let index = 0;
    spec.scenes.forEach((scene, position) => {
      const middle = starts[position] + sceneFrames(scene) / 2;
      if (frame >= middle) {
        index = position + 1;
      }
    });
    return index;
  };

  const updateClip = (kind: ClipKind, next: StudioClip): void => {
    onPatch(
      kind === "voiceover"
        ? { voiceovers: spec.voiceovers.map((clip) => (clip.id === next.id ? next : clip)) }
        : { sfx: spec.sfx.map((clip) => (clip.id === next.id ? next : clip)) },
    );
  };

  const playheadLeft = (currentFrame / spec.fps) * zoom;

  const renderClip = (clip: StudioClip, kind: ClipKind): React.ReactNode => (
    <AudioClip
      key={clip.id}
      clip={clip}
      kind={kind}
      fps={spec.fps}
      px={px}
      duration={duration}
      selected={
        (kind === "voiceover" && selection.kind === "voiceover") ||
        (kind === "sfx" && selection.kind === "sfx")
      }
      snap={snap}
      onSelect={onSelect}
      onSeek={onSeek}
      onGrab={() => {
        frozenPlayhead.current = currentFrame;
      }}
      onUpdate={(next) => updateClip(kind, next)}
    />
  );

  return (
    <div className="timeline">
      <div className="tl-head">
        <div className="tl-title">
          <span className="eyebrow">Zaman çizelgesi</span>
          <span className="tl-duration mono">{formatSeconds(duration, spec.fps)}</span>
        </div>
        <div className="tl-legend mono">
          {spec.voiceovers.length > 0 ? (
            <span className="legend-item">
              <span className="legend-dot vo" /> {spec.voiceovers.length} ses
            </span>
          ) : null}
          {spec.sfx.length > 0 ? (
            <span className="legend-item">
              <span className="legend-dot sfx" /> {spec.sfx.length} efekt
            </span>
          ) : null}
          {spec.music ? (
            <span className="legend-item">
              <span className="legend-dot music" /> müzik
            </span>
          ) : null}
        </div>
        <div className="tl-zoom">
          <button
            type="button"
            className="tl-zoom-btn"
            onClick={() => setZoom((value) => Math.max(MIN_ZOOM, value - 12))}
            aria-label="Uzaklaştır"
            title="Uzaklaştır"
          >
            <Minus size={13} />
          </button>
          <span className="tl-zoom-value mono">{Math.round(zoom)}</span>
          <button
            type="button"
            className="tl-zoom-btn"
            onClick={() => setZoom((value) => Math.min(MAX_ZOOM, value + 12))}
            aria-label="Yakınlaştır"
            title="Yakınlaştır (Ctrl + tekerlek)"
          >
            <Plus size={13} />
          </button>
          <button
            type="button"
            className="tl-zoom-btn"
            onClick={fit}
            aria-label="Sığdır"
            title="Zaman çizelgesini sığdır"
          >
            <Maximize2 size={12} />
          </button>
        </div>
      </div>

      <div className="tl-body">
        <div className="tl-gutter" aria-hidden="true">
          <div className="tl-gutter-ruler" />
          <div className="tl-gutter-cell scene">
            <Film size={11} /> SAHNE
          </div>
          <div className="tl-gutter-cell audio">
            <Music2 size={10} /> MÜZİK
          </div>
          <div className="tl-gutter-cell audio">
            <Mic size={10} /> SES
          </div>
          <div className="tl-gutter-cell audio">
            <Sparkles size={10} /> EFEKT
          </div>
        </div>

        <div className="tl-viewport" ref={viewportRef}>
          <div
            className={`tl-canvas${dragging ? " dragging" : ""}`}
            style={{ width: canvasWidth }}
            onPointerDown={seekAt}
          >
            <div className="tl-ruler">
              {ticks.map((second) => (
                <span
                  key={second}
                  className="tl-tick"
                  style={{ left: second * zoom }}
                >
                  <span className="tl-tick-line" />
                  <span className="tl-tick-label mono">
                    {Math.floor(second / 60)}:{String(second % 60).padStart(2, "0")}
                  </span>
                </span>
              ))}
            </div>

            <div className="tl-row scenes">
              {spec.scenes.map((scene, index) => {
                const selected = selection.kind === "scene" && selection.index === index;
                const width = Math.max(26, (sceneFrames(scene) / spec.fps) * zoom);
                return (
                  <button
                    key={scene.id}
                    type="button"
                    className={[
                      "tl-scene",
                      selected ? "selected" : "",
                      index === 0 ? "first" : "",
                    ].join(" ")}
                    style={{
                      left: (starts[index] / spec.fps) * zoom,
                      width,
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect({ kind: "scene", index });
                      onSeek(starts[index]);
                    }}
                    draggable
                    onDragStart={(event) => {
                      dragScene.current = index;
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", String(index));
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDropAt(sceneDropIndex(event.clientX));
                    }}
                    onDragLeave={() => setDropAt(null)}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (dragScene.current !== null && dropAt !== null) {
                        onReorder(dragScene.current, dropAt);
                      }
                      dragScene.current = null;
                      setDropAt(null);
                    }}
                    onDragEnd={() => {
                      dragScene.current = null;
                      setDropAt(null);
                    }}
                  >
                    <span className="tl-scene-no mono">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="tl-scene-title">{scene.title.split("\n")[0]}</span>
                    <span className="tl-scene-time mono">
                      {(sceneFrames(scene) / spec.fps).toFixed(1)}s
                    </span>
                    {overlap > 0 && index < spec.scenes.length - 1 ? (
                      <span className="tl-scene-overlap" title="Geçiş alanı" />
                    ) : null}
                  </button>
                );
              })}
              {dropAt !== null ? (
                <span
                  className="tl-drop"
                  style={{
                    left:
                      ((dropAt < spec.scenes.length ? starts[dropAt] : duration) / spec.fps) *
                      zoom,
                  }}
                />
              ) : null}
            </div>

            <div className="tl-row audio music">
              {spec.music ? (
                <button
                  type="button"
                  className={`tl-music${selection.kind === "music" ? " selected" : ""}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect({ kind: "music" });
                  }}
                  style={{ width: Math.max(60, canvasWidth - 16) }}
                >
                  <span className="clip-label">{trackName(clipName(spec.music.src))}</span>
                </button>
              ) : (
                <span className="tl-empty mono">müzik yok</span>
              )}
            </div>

            <div className="tl-row audio">
              {spec.voiceovers.length === 0 ? (
                <span className="tl-empty mono">seslendirme yok</span>
              ) : (
                spec.voiceovers.map((clip) => renderClip(clip, "voiceover"))
              )}
            </div>

            <div className="tl-row audio">
              {spec.sfx.length === 0 ? (
                <span className="tl-empty mono">efekt yok</span>
              ) : (
                spec.sfx.map((clip) => renderClip(clip, "sfx"))
              )}
            </div>

            <div
              className={`tl-playhead${dragging ? " dragging" : ""}`}
              style={{ left: playheadLeft }}
              onPointerDown={beginPlayhead}
              title="Sürükleyerek konumlan"
            >
              <span className="tl-playhead-head" />
              <span className="tl-playhead-line" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

