/** Ses efekti paneli: kütüphane, zamanlama ve düzey. */

import { useState } from "react";
import { Plus, Sparkles, Trash2, Volume2 } from "lucide-react";
import type { StudioClip, StudioSpec } from "../../../../src/videos/studio";
import { newId } from "../../../../src/videos/studio";
import { measureAudioFrames } from "../../lib/audio";
import { totalFrames } from "../../lib/spec";
import { AudioPicker } from "../AudioPicker";
import { Button, IconButton, Slider } from "../ui";
import { useAsyncProject, clipName, ClipTime, ClipTrimFields } from "./shared";

export const SfxInspector: React.FC<{
  spec: StudioSpec;
  currentFrame: number;
  onChange: (partial: Partial<StudioSpec>) => void;
}> = ({ spec, currentFrame, onChange }) => {
  const latest = useAsyncProject(spec, onChange);
  const [picker, setPicker] = useState(false);

  const addClip = (path: string): void => {
    const startFrame = Math.min(currentFrame, Math.max(0, totalFrames(spec) - 1));
    void measureAudioFrames(path, spec.fps).then((durationFrames) => {
      if (!latest.current.mounted || latest.current.spec.id !== spec.id) return;
      latest.current.onChange({
        sfx: [
          ...latest.current.spec.sfx,
          {
            id: newId("sfx"),
            src: path,
            startFrame,
            volume: 0.7,
            label: clipName(path),
            durationFrames: durationFrames ?? undefined,
          },
        ],
      });
    });
  };

  const patchClip = (id: string, partial: Partial<StudioClip>): void => {
    onChange({ sfx: spec.sfx.map((clip) => (clip.id === id ? { ...clip, ...partial } : clip)) });
  };

  return (
    <>
      <div className="inspector-section">
        <p className="section-note">
          Geçiş, tıklama ve vurgu sesleri. Efekt, oynatma imlecinin bulunduğu saniyeye eklenir.
        </p>
        <Button variant="primary" icon={Plus} onClick={() => setPicker(true)} full>
          Ses efekti ekle
        </Button>
      </div>

      <div className="inspector-section">
        <div className="section-head">
          <span className="eyebrow">Efektler</span>
          <span className="section-count mono">{spec.sfx.length}</span>
        </div>

        {spec.sfx.length === 0 ? (
          <p className="section-note">Henüz ses efekti yok.</p>
        ) : (
          <div className="clip-list">
            {[...spec.sfx]
              .sort((left, right) => left.startFrame - right.startFrame)
              .map((clip) => (
                <div className="clip-card" key={clip.id}>
                  <div className="clip-head">
                    <Sparkles size={15} />
                    <div className="clip-copy">
                      <span className="clip-title">{clip.label || clipName(clip.src)}</span>
                      <ClipTime clip={clip} fps={spec.fps} />
                    </div>
                    <IconButton
                      icon={Trash2}
                      label="Efekti sil"
                      tone="danger"
                      onClick={() =>
                        onChange({ sfx: spec.sfx.filter((item) => item.id !== clip.id) })
                      }
                    />
                  </div>
                  <div className="clip-fields">
                    <label className="mini-field full">
                      <span>Etiket</span>
                      <input
                        className="input"
                        value={clip.label ?? ""}
                        placeholder={clipName(clip.src)}
                        onChange={(event) => patchClip(clip.id, { label: event.target.value })}
                      />
                    </label>
                    <label className="mini-field">
                      <span>Başlangıç (sn)</span>
                      <input
                        className="input mono"
                        type="number"
                        step={0.1}
                        min={0}
                        value={Math.round((clip.startFrame / spec.fps) * 10) / 10}
                        onChange={(event) =>
                          patchClip(clip.id, {
                            startFrame: Math.max(0, Math.round(Number(event.target.value) * spec.fps)),
                          })
                        }
                      />
                    </label>
                  </div>
                  <ClipTrimFields clip={clip} fps={spec.fps} onPatch={(partial) => patchClip(clip.id, partial)} />
                  <div className="clip-volume">
                    <Volume2 size={13} />
                    <Slider
                      value={clip.volume}
                      min={0}
                      max={1}
                      onChange={(volume) => patchClip(clip.id, { volume })}
                      format={(value) => `${Math.round(value * 100)}%`}
                    />
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {picker ? (
        <AudioPicker
          mode="sfx"
          projectId={spec.id}
          title="Ses efekti seç"
          onClose={() => setPicker(false)}
          onPick={addClip}
        />
      ) : null}
    </>
  );
};
