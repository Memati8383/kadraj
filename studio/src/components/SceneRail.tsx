import { memo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Mic,
  Music2,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { SceneLayout, StudioSpec } from "../../../src/videos/studio";
import { LAYOUT_LABELS } from "../../../src/videos/studio";
import { fileSrc } from "../lib/api";
import { sceneDurationSeconds } from "../lib/spec";

export type Selection =
  | { kind: "scene"; index: number }
  | { kind: "music" }
  | { kind: "voiceover" }
  | { kind: "sfx" }
  | { kind: "project" };

const LAYOUTS: SceneLayout[] = [
  "intro",
  "feature",
  "split",
  "stats",
  "gallery",
  "quote",
  "compare",
  "list",
  "outro",
];

type Props = {
  spec: StudioSpec;
  selection: Selection;
  activeIndex: number;
  onSelect: (selection: Selection) => void;
  onAddScene: (layout: SceneLayout) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onReorder: (from: number, to: number) => void;
  projectId: string;
  /** Sahne sırasına göre mutlak küçük resim yolları. */
  thumbs?: string[];
  onRefreshThumbs?: () => void;
  thumbing?: boolean;
  thumbError?: string;
};

const SceneRailBase: React.FC<Props> = ({
  spec,
  selection,
  activeIndex,
  onSelect,
  onAddScene,
  onDuplicate,
  onDelete,
  onMove,
  onReorder,
  projectId,
  thumbs,
  onRefreshThumbs,
  thumbing = false,
  thumbError,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [drag, setDrag] = useState<{ from: number; at: number } | null>(null);
  const playingIndex = Math.max(0, Math.min(activeIndex, spec.scenes.length - 1));
  const musicName = spec.music?.src.split("/").pop() ?? "Eklenmedi";

  const dragStart = (event: React.DragEvent<HTMLButtonElement>, index: number): void => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
    setDrag({ from: index, at: index });
  };

  const dragOver = (event: React.DragEvent<HTMLDivElement>, index: number): void => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const rect = event.currentTarget.getBoundingClientRect();
    const at = event.clientY < rect.top + rect.height / 2 ? index : index + 1;
    setDrag((previous) => (previous ? { ...previous, at } : previous));
  };

  const drop = (event: React.DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    if (drag) {
      onReorder(drag.from, drag.at);
    }
    setDrag(null);
  };

  return (
    <aside className="rail" aria-label="Sahne listesi">
      <div className="rail-head">
        <span className="eyebrow">Sahneler</span>
        <span className="rail-head-tools">
          {onRefreshThumbs ? (
            <button
              type="button"
              className="rail-icon"
              onClick={onRefreshThumbs}
              disabled={thumbing}
              title={thumbError || "Küçük resimleri yenile"}
              aria-label={thumbError ? "Küçük resimler üretilemedi; yeniden dene" : "Küçük resimleri yenile"}
            >
              <RefreshCw size={12} className={thumbing ? "spin" : undefined} />
              {thumbError ? <span aria-hidden="true">!</span> : null}
            </button>
          ) : null}
          <span className="count mono">{String(spec.scenes.length).padStart(2, "0")}</span>
        </span>
      </div>

      <div className="scene-list">
        {spec.scenes.map((scene, index) => {
          const selected = selection.kind === "scene" && selection.index === index;
          const dropClass =
            drag?.at === index
              ? " drop-before"
              : drag && drag.at === spec.scenes.length && index === spec.scenes.length - 1
                ? " drop-after"
                : "";
          return (
            <div
              key={scene.id}
              className={`scene-card${selected ? " selected" : ""}${
                playingIndex === index ? " playing" : ""
              }${dropClass}`}
              onDragOver={(event) => dragOver(event, index)}
              onDrop={drop}
            >
              <button
                type="button"
                className="scene-main"
                onClick={() => onSelect({ kind: "scene", index })}
                draggable
                onDragStart={(event) => dragStart(event, index)}
                onDragEnd={() => setDrag(null)}
                title={`${scene.title} · sürükleyerek sırala`}
              >
                <span className="scene-grip" aria-hidden="true">
                  <GripVertical size={11} />
                </span>
                <span className="scene-thumb" aria-hidden="true">
                  {thumbs?.[index] ? (
                    <>
                      {/* eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz küçük resmi, render edilmez */}
                      <img src={fileSrc(thumbs[index])} alt="" loading="lazy" />
                    </>
                  ) : (
                    <ImageIcon size={13} />
                  )}
                </span>
                <span className="scene-no mono">{String(index + 1).padStart(2, "0")}</span>
                <span className="scene-copy">
                  <span className="scene-kind mono">{LAYOUT_LABELS[scene.layout]}</span>
                  <span className="scene-title">
                    {(scene.title || "Başlıksız sahne").split("\n")[0]}
                  </span>
                </span>
                <span className="scene-duration mono">
                  {sceneDurationSeconds(scene, spec.fps).toFixed(1)}s
                </span>
              </button>

              {selected ? (
                <div className="scene-tools">
                  <button
                    type="button"
                    className="scene-tool"
                    title="Sahneyi yukarı taşı"
                    aria-label="Sahneyi yukarı taşı"
                    onClick={() => onMove(index, -1)}
                    disabled={index === 0}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="scene-tool"
                    title="Sahneyi aşağı taşı"
                    aria-label="Sahneyi aşağı taşı"
                    onClick={() => onMove(index, 1)}
                    disabled={index === spec.scenes.length - 1}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className="scene-tool"
                    title="Sahneyi çoğalt"
                    onClick={() => onDuplicate(index)}
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="scene-tool danger"
                    title="Sahneyi sil"
                    onClick={() => onDelete(index)}
                    disabled={spec.scenes.length <= 1}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="add-scene-wrap">
        <button
          type="button"
          className={menuOpen ? "add-scene open" : "add-scene"}
          onClick={() => setMenuOpen((value) => !value)}
        >
          <span>+ Sahne ekle</span>
          <ChevronDown size={14} />
        </button>
        {menuOpen ? (
          <div className="add-menu">
            {LAYOUTS.map((layout) => (
              <button
                key={layout}
                type="button"
                className="add-menu-item"
                onClick={() => {
                  onAddScene(layout);
                  setMenuOpen(false);
                }}
              >
                <span>{LAYOUT_LABELS[layout]}</span>
                <span className="mono">{layout}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="rail-sep" />

      <div className="rail-head">
        <span className="eyebrow">Ses katmanları</span>
        <Layers size={13} className="rail-head-icon" />
      </div>

      <div className="layer-list">
        <button
          type="button"
          className={`layer${selection.kind === "music" ? " selected" : ""}`}
          onClick={() => onSelect({ kind: "music" })}
        >
          <Music2 size={16} />
          <span className="layer-copy">
            <span className="layer-name">Müzik</span>
            <span className="layer-value">{musicName}</span>
          </span>
          {spec.music ? <span className="dot on" /> : <span className="dot" />}
        </button>

        <button
          type="button"
          className={`layer${selection.kind === "voiceover" ? " selected" : ""}`}
          onClick={() => onSelect({ kind: "voiceover" })}
        >
          <Mic size={16} />
          <span className="layer-copy">
            <span className="layer-name">Seslendirme</span>
            <span className="layer-value">
              {spec.voiceovers.length > 0 ? `${spec.voiceovers.length} klip` : "Henüz yok"}
            </span>
          </span>
          {spec.voiceovers.length > 0 ? <span className="dot on" /> : <span className="dot" />}
        </button>

        <button
          type="button"
          className={`layer${selection.kind === "sfx" ? " selected" : ""}`}
          onClick={() => onSelect({ kind: "sfx" })}
        >
          <Sparkles size={16} />
          <span className="layer-copy">
            <span className="layer-name">Ses efektleri</span>
            <span className="layer-value">
              {spec.sfx.length > 0 ? `${spec.sfx.length} klip` : "Henüz yok"}
            </span>
          </span>
          {spec.sfx.length > 0 ? <span className="dot on" /> : <span className="dot" />}
        </button>
      </div>

      <div className="rail-spacer" />

      <button
        type="button"
        className={`project-card${selection.kind === "project" ? " selected" : ""}`}
        onClick={() => onSelect({ kind: "project" })}
      >
        <Settings2 size={16} />
        <span className="layer-copy">
          <span className="layer-name">Proje ayarları</span>
          <span className="layer-value mono">{projectId}</span>
        </span>
      </button>
    </aside>
  );
};

export const SceneRail = memo(
  SceneRailBase,
  (previous, next) =>
    previous.spec === next.spec &&
    previous.selection === next.selection &&
    previous.activeIndex === next.activeIndex &&
    previous.projectId === next.projectId &&
    previous.thumbs === next.thumbs &&
    previous.thumbing === next.thumbing && previous.thumbError === next.thumbError &&
    previous.onRefreshThumbs === next.onRefreshThumbs,
);
