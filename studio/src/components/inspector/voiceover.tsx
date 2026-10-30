/** Seslendirme paneli: motor, metin, üretim ve Whisper model yönetimi. */

import { useState } from "react";
import { Loader2, Mic, Music2, RefreshCw, Sparkles, Trash2, Volume2 } from "lucide-react";
import type { StudioClip, StudioSpec, TtsEngineId } from "../../../../src/videos/studio";
import { TTS_ENGINE_LABELS, TTS_ENGINES, newId, sceneStarts } from "../../../../src/videos/studio";
import { toMessage } from "../../lib/errors";
import { api } from "../../lib/api";
import type { TtsEngineStatus } from "../../lib/api";
import { measureAudioFrames } from "../../lib/audio";
import { formatSeconds, totalFrames } from "../../lib/spec";
import { AudioPicker } from "../AudioPicker";
import { Button, Field, IconButton, Slider, TextArea } from "../ui";
import { useAsyncProject, clipName, ClipTime, SilenceTrim, ClipTrimFields } from "./shared";

export const VoiceoverInspector: React.FC<{
  spec: StudioSpec;
  currentFrame: number;
  ttsEngines: TtsEngineStatus[];
  onChange: (partial: Partial<StudioSpec>) => void;
}> = ({ spec, currentFrame, ttsEngines, onChange }) => {
  const latest = useAsyncProject(spec, onChange);
  const [text, setText] = useState("");
  const [speed, setSpeed] = useState(0.95);
  const [busy, setBusy] = useState(false);
  const [regenId, setRegenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const offsets = sceneStarts(spec);
  const engine = spec.ttsEngine ?? "antalia";
  const engineStatus = ttsEngines.find((item) => item.id === engine);
  const engineReady = engineStatus?.ready ?? false;
  const engineLabel = TTS_ENGINE_LABELS[engine];

  const addClip = (clip: Omit<StudioClip, "id">): void => {
    if (!latest.current.mounted || latest.current.spec.id !== spec.id) return;
    latest.current.onChange({ voiceovers: [...latest.current.spec.voiceovers, { ...clip, id: newId("vo") }] });
  };

  const generate = async (): Promise<void> => {
    if (!text.trim()) {
      setError("Önce seslendirilecek metni yaz.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const path = await api.generateVoiceover(spec.id, text.trim(), speed, engine);
      if (!latest.current.mounted || latest.current.spec.id !== spec.id || latest.current.spec.fps !== spec.fps) return;
      const durationFrames = (await measureAudioFrames(path, spec.fps)) ?? undefined;
      addClip({
        src: path,
        startFrame: Math.min(currentFrame, Math.max(0, totalFrames(spec) - 1)),
        volume: 1,
        label: text.trim().slice(0, 80),
        durationFrames,
        text: text.trim(),
        speed,
        engine,
      });
      setText("");
    } catch (reason) {
      setError(toMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const patchClip = (id: string, partial: Partial<StudioClip>): void => {
    if (!latest.current.mounted || latest.current.spec.id !== spec.id) return;
    latest.current.onChange({
      voiceovers: latest.current.spec.voiceovers.map((clip) => (clip.id === id ? { ...clip, ...partial } : clip)),
    });
  };

  const regenerate = async (clip: StudioClip): Promise<void> => {
    const script = clip.text?.trim();
    if (!script) {
      return;
    }
    const clipEngine = clip.engine ?? engine;
    setRegenId(clip.id);
    setError(null);
    try {
      const path = await api.generateVoiceover(spec.id, script, clip.speed ?? 0.95, clipEngine);
      if (!latest.current.mounted || latest.current.spec.id !== spec.id || latest.current.spec.fps !== spec.fps) return;
      if (latest.current.spec.voiceovers.find((item) => item.id === clip.id)?.src !== clip.src) {
        setError("Ses klibi işlem sırasında değişti; eski sonuç uygulanmadı.");
        return;
      }
      const durationFrames = (await measureAudioFrames(path, spec.fps)) ?? undefined;
      patchClip(clip.id, {
        src: path,
        text: script,
        speed: clip.speed ?? 0.95,
        engine: clipEngine,
        durationFrames,
      });
    } catch (reason) {
      setError(toMessage(reason));
    } finally {
      setRegenId(null);
    }
  };

  return (
    <>
      <div className="inspector-section">
        <div className="section-head">
          <span className="eyebrow">Seslendirme · {engineLabel}</span>
          <span className={engineReady ? "status-pill ok" : "status-pill warn"}>
            {engineReady ? "hazır" : "kurulu değil"}
          </span>
        </div>
        <p className="section-note">
          Türkçe metni yaz, sesi doğrudan projeye ekle. Oluşan klip, oynatma imlecinin
          bulunduğu saniyeye yerleşir: <span className="mono">{formatSeconds(currentFrame, spec.fps)}</span>
        </p>

        <Field label="Seslendirme motoru">
          <select
            className="input select"
            value={engine}
            onChange={(event) =>
              onChange({ ttsEngine: event.target.value as TtsEngineId })
            }
          >
            {TTS_ENGINES.map((id) => {
              const status = ttsEngines.find((item) => item.id === id);
              return (
                <option key={id} value={id} disabled={Boolean(status && !status.ready)}>
                  {TTS_ENGINE_LABELS[id]}
                  {status && !status.ready ? " · kurulu değil" : ""}
                </option>
              );
            })}
          </select>
        </Field>
        <p className="section-note">
          {engineStatus?.detail ?? "Motor durumu alınamadı; uygulamayı yeniden başlat."}
        </p>

        <Field label="Seslendirme metni">
          <TextArea
            value={text}
            onChange={setText}
            rows={4}
            placeholder="Merhaba, bu videoda neler göreceğimizi kısaca anlatayım."
          />
        </Field>
        <Field label="Konuşma hızı" hint={speed.toFixed(2)}>
          <Slider value={speed} min={0.8} max={1.1} onChange={setSpeed} format={(v) => v.toFixed(2)} />
        </Field>

        {error ? <div className="alert">{error}</div> : null}

        <Button
          variant="primary"
          icon={busy ? undefined : Sparkles}
          onClick={generate}
          disabled={busy || !engineReady}
          full
        >
          {busy ? (
            <>
              <Loader2 size={15} className="spin" /> Ses üretiliyor…
            </>
          ) : (
            "Seslendir ve ekle"
          )}
        </Button>
        <Button variant="quiet" icon={Music2} onClick={() => setPicker(true)} full>
          Hazır sesten ekle
        </Button>
      </div>

      <div className="inspector-section">
        <div className="section-head">
          <span className="eyebrow">Klipler</span>
          <span className="section-count mono">{spec.voiceovers.length}</span>
        </div>

        {spec.voiceovers.length === 0 ? (
          <p className="section-note">Henüz seslendirme klibi yok.</p>
        ) : (
          <div className="clip-list">
            {[...spec.voiceovers]
              .sort((left, right) => left.startFrame - right.startFrame)
              .map((clip) => {
                const sceneIndex = offsets.reduce(
                  (found, start, index) => (clip.startFrame >= start ? index : found),
                  0,
                );
                return (
                  <div className="clip-card" key={clip.id}>
                    <div className="clip-head">
                      <Mic size={15} />
                      <div className="clip-copy">
                        <span className="clip-title">
                          {clip.label || clipName(clip.src)}
                        </span>
                        <span className="clip-sub">
                          {clip.engine ? TTS_ENGINE_LABELS[clip.engine] : "Hazır ses"}
                        </span>
                        <ClipTime clip={clip} fps={spec.fps} />
                      </div>
                      <IconButton
                        icon={Trash2}
                        label="Klibi sil"
                        tone="danger"
                        onClick={() =>
                          onChange({
                            voiceovers: spec.voiceovers.filter((item) => item.id !== clip.id),
                          })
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
                      {clip.text !== undefined ? (
                        <label className="mini-field full">
                          <span>Motor</span>
                          <select
                            className="input select"
                            value={clip.engine ?? engine}
                            onChange={(event) =>
                              patchClip(clip.id, {
                                engine: event.target.value as TtsEngineId,
                              })
                            }
                          >
                            {TTS_ENGINES.map((id) => (
                              <option key={id} value={id}>
                                {TTS_ENGINE_LABELS[id]}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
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
                              startFrame: Math.max(
                                0,
                                Math.round(Number(event.target.value) * spec.fps),
                              ),
                            })
                          }
                        />
                      </label>
                      <label className="mini-field">
                        <span>Sahne</span>
                        <input className="input mono" value={`${sceneIndex + 1}`} readOnly />
                      </label>
                    </div>
                    {clip.text !== undefined ? (
                      <div className="clip-script">
                        <label className="mini-field full">
                          <span>Metin</span>
                          <textarea
                            className="input"
                            rows={2}
                            value={clip.text}
                            onChange={(event) =>
                              patchClip(clip.id, { text: event.target.value })
                            }
                          />
                        </label>
                        <div className="clip-script-row">
                          <label className="mini-field">
                            <span>Hız</span>
                            <input
                              className="input mono"
                              type="number"
                              min={0.8}
                              max={1.2}
                              step={0.05}
                              value={clip.speed ?? 0.95}
                              onChange={(event) =>
                                patchClip(clip.id, {
                                  speed: Math.max(
                                    0.8,
                                    Math.min(1.2, Number(event.target.value) || 0.95),
                                  ),
                                })
                              }
                            />
                          </label>
                          <Button
                            variant="quiet"
                            icon={regenId === clip.id ? Loader2 : RefreshCw}
                            disabled={regenId !== null || !clip.text.trim()}
                            onClick={() => {
                              void regenerate(clip);
                            }}
                          >
                            {regenId === clip.id ? "Üretiliyor…" : "Yeniden üret"}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    <ClipTrimFields clip={clip} fps={spec.fps} onPatch={(partial) => patchClip(clip.id, partial)} />
                    <SilenceTrim clip={clip} fps={spec.fps} onPatch={(partial) => patchClip(clip.id, partial)} />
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
                );
              })}
          </div>
        )}
      </div>

      {picker ? (
        <AudioPicker
          mode="voice"
          projectId={spec.id}
          title="Hazır ses seç"
          onClose={() => setPicker(false)}
          onPick={(path) => {
            const startFrame = Math.min(currentFrame, Math.max(0, totalFrames(spec) - 1));
            void measureAudioFrames(path, spec.fps).then((durationFrames) =>
              addClip({
                src: path,
                startFrame,
                volume: 1,
                label: clipName(path),
                durationFrames: durationFrames ?? undefined,
              }),
            );
          }}
        />
      ) : null}
    </>
  );
};
