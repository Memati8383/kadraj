import { useCallback, useEffect, useRef, useState, memo } from "react";
import { Film, Mic, Music2, Settings2, Sparkles } from "lucide-react";
import type { StudioSpec } from "../../../src/videos/studio";
import { LAYOUT_LABELS } from "../../../src/videos/studio";
import type { TtsEngineStatus } from "../lib/api";
import type { Selection } from "./SceneRail";
import { SceneInspector } from "./inspector/scene";
import { MusicInspector } from "./inspector/music";
import { VoiceoverInspector } from "./inspector/voiceover";
import { SfxInspector } from "./inspector/sfx";
import { ProjectInspector } from "./inspector/project";

type Props = {
  spec: StudioSpec;
  selection: Selection;
  currentFrame: number;
  onChange: (next: StudioSpec, structural?: boolean) => void;
  ttsEngines: TtsEngineStatus[];
  onSelect: (selection: Selection) => void;
  onRestoreBackup: () => Promise<boolean>;
  onRestoreVersion: (name: string) => Promise<boolean>;
};

const InspectorBase: React.FC<Props> = ({
  spec,
  selection,
  currentFrame,
  onChange,
  ttsEngines,
  onSelect,
  onRestoreBackup,
  onRestoreVersion,
}) => {
  const latest = useRef({ spec, onChange });
  latest.current = { spec, onChange };
  const patch = useCallback((partial: Partial<StudioSpec>): void => {
    const next = { ...latest.current.spec, ...partial, updatedAt: new Date().toISOString() };
    latest.current.spec = next;
    latest.current.onChange(next);
  }, []);

  const [lastScene, setLastScene] = useState(
    selection.kind === "scene" ? selection.index : 0,
  );
  useEffect(() => {
    if (selection.kind === "scene") {
      setLastScene(selection.index);
    }
  }, [selection]);

  const selectionTitle =
    selection.kind === "scene"
      ? `Sahne ${String(selection.index + 1).padStart(2, "0")} · ${
          LAYOUT_LABELS[spec.scenes[selection.index]?.layout ?? "intro"]
        }`
      : selection.kind === "music"
        ? "Müzik"
        : selection.kind === "voiceover"
          ? "Seslendirme"
          : selection.kind === "sfx"
            ? "Ses efektleri"
            : "Proje ayarları";

  return (
    <aside className="inspector" aria-label="Özellik paneli">
      <div className="inspector-head">
        <span className="eyebrow">Künye</span>
        <h2>{selectionTitle}</h2>
      </div>

      <div className="inspector-tabs" role="tablist" aria-label="Künye sekmeleri"
        onKeyDown={(event) => {
          const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
          const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
          const next = event.key === "ArrowRight" ? (index + 1) % tabs.length
            : event.key === "ArrowLeft" ? (index - 1 + tabs.length) % tabs.length
              : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
          if (next < 0) return;
          event.preventDefault();
          event.stopPropagation();
          tabs[next].focus();
          tabs[next].click();
        }}>
        <button
          type="button"
          role="tab"
          aria-selected={selection.kind === "scene"}
          id="inspector-tab-scene"
          aria-controls="inspector-panel"
          tabIndex={selection.kind === "scene" ? 0 : -1}
          className={selection.kind === "scene" ? "inspector-tab active" : "inspector-tab"}
          onClick={() => onSelect({ kind: "scene", index: lastScene })}
        >
          <Film size={14} />
          <span>Sahne</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={selection.kind === "voiceover"}
          id="inspector-tab-voiceover"
          aria-controls="inspector-panel"
          tabIndex={selection.kind === "voiceover" ? 0 : -1}
          className={selection.kind === "voiceover" ? "inspector-tab active" : "inspector-tab"}
          onClick={() => onSelect({ kind: "voiceover" })}
        >
          <Mic size={14} />
          <span>Ses</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={selection.kind === "music"}
          id="inspector-tab-music"
          aria-controls="inspector-panel"
          tabIndex={selection.kind === "music" ? 0 : -1}
          className={selection.kind === "music" ? "inspector-tab active" : "inspector-tab"}
          onClick={() => onSelect({ kind: "music" })}
        >
          <Music2 size={14} />
          <span>Müzik</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={selection.kind === "sfx"}
          id="inspector-tab-sfx"
          aria-controls="inspector-panel"
          tabIndex={selection.kind === "sfx" ? 0 : -1}
          className={selection.kind === "sfx" ? "inspector-tab active" : "inspector-tab"}
          onClick={() => onSelect({ kind: "sfx" })}
        >
          <Sparkles size={14} />
          <span>Efekt</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={selection.kind === "project"}
          id="inspector-tab-project"
          aria-controls="inspector-panel"
          tabIndex={selection.kind === "project" ? 0 : -1}
          className={selection.kind === "project" ? "inspector-tab active" : "inspector-tab"}
          onClick={() => onSelect({ kind: "project" })}
        >
          <Settings2 size={14} />
          <span>Proje</span>
        </button>
      </div>

      <div className="inspector-body" role="tabpanel" id="inspector-panel"
        aria-labelledby={`inspector-tab-${selection.kind}`} tabIndex={0}>
        {selection.kind === "scene" && spec.scenes[selection.index] ? (
          <SceneInspector
            spec={spec}
            scene={spec.scenes[selection.index]}
            index={selection.index}
            onChange={patch}
          />
        ) : null}

        {selection.kind === "music" ? <MusicInspector spec={spec} onChange={patch} /> : null}

        {selection.kind === "voiceover" ? (
          <VoiceoverInspector
            spec={spec}
            currentFrame={currentFrame}
            ttsEngines={ttsEngines}
            onChange={patch}
          />
        ) : null}

        {selection.kind === "sfx" ? (
          <SfxInspector spec={spec} currentFrame={currentFrame} onChange={patch} />
        ) : null}

        {selection.kind === "project" ? (
          <ProjectInspector
            spec={spec}
            currentFrame={currentFrame}
            onChange={patch}
            onReplace={(next) =>
              onChange({ ...next, updatedAt: new Date().toISOString() }, true)
            }
            onRestoreBackup={onRestoreBackup}
            onRestoreVersion={onRestoreVersion}
          />
        ) : null}
      </div>
    </aside>
  );
};
export const Inspector = memo(
  InspectorBase,
  (previous, next) => {
    if (
      previous.spec !== next.spec ||
      previous.selection !== next.selection ||
      previous.ttsEngines !== next.ttsEngines
    ) {
      return false;
    }
    const frameSensitive =
      next.selection.kind === "voiceover" || next.selection.kind === "sfx";
    return !frameSensitive || previous.currentFrame === next.currentFrame;
  },
);
