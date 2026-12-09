import { useEffect, useRef, useState, memo } from "react";
import {
  Clock3,
  Film,
  History,
  Loader2,
  Mic,
  Music2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import type {
  SceneLayout,
  StudioClip,
  StudioScene,
  StudioSpec,
  StudioTemplate,
  TtsEngineId,
} from "../../../src/videos/studio";
import {
  FONT_LABELS,
  LAYOUT_LABELS,
  RENDER_PRESET_LABELS,
  TEMPLATE_PRESETS,
  TRANSITION_LABELS,
  TTS_ENGINE_LABELS,
  TTS_ENGINES,
  assetUrl,
  convertSpecFps,
  newId,
  sceneStarts,
} from "../../../src/videos/studio";
import type { StudioRenderPreset, StudioTransition } from "../../../src/videos/studio";
import { api, type TtsEngineStatus } from "../lib/api";
import {
  measureAudioFrames,
  previewClock,
  trackExtension,
  trackFolder,
  trackName,
} from "../lib/audio";
import { useAudioPreview } from "../lib/useAudioPreview";
import {
  formatSeconds,
  resolutionPresets,
  sceneDurationSeconds,
  totalFrames,
} from "../lib/spec";
import type { Selection } from "./SceneRail";
import { AudioPicker } from "./AudioPicker";
import { ImagePicker } from "./ImagePicker";
import { Button, Field, IconButton, Segmented, Slider, TextArea, TextInput } from "./ui";

type Props = {
  spec: StudioSpec;
  selection: Selection;
  currentFrame: number;
  onChange: (next: StudioSpec) => void;
  ttsEngines: TtsEngineStatus[];
  onSelect: (selection: Selection) => void;
  onRestoreBackup: () => Promise<boolean>;
};

const clipName = (path: string): string => path.split("/").pop() ?? path;

const InspectorBase: React.FC<Props> = ({
  spec,
  selection,
  currentFrame,
  onChange,
  ttsEngines,
  onSelect,
  onRestoreBackup,
}) => {
  const patch = (partial: Partial<StudioSpec>): void => {
    onChange({ ...spec, ...partial, updatedAt: new Date().toISOString() });
  };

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
    <aside className="inspector">
      <div className="inspector-head">
        <span className="eyebrow">Künye</span>
        <h2>{selectionTitle}</h2>
      </div>

      <div className="inspector-tabs" role="tablist" aria-label="Künye sekmeleri">
        <button
          type="button"
          role="tab"
          aria-selected={selection.kind === "scene"}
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
          className={selection.kind === "project" ? "inspector-tab active" : "inspector-tab"}
          onClick={() => onSelect({ kind: "project" })}
        >
          <Settings2 size={14} />
          <span>Proje</span>
        </button>
      </div>

      <div className="inspector-body">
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
            onChange={patch}
            onReplace={(next) =>
              onChange({ ...next, updatedAt: new Date().toISOString() })
            }
            onRestoreBackup={onRestoreBackup}
          />
        ) : null}
      </div>
    </aside>
  );
};

const SceneInspector: React.FC<{
  spec: StudioSpec;
  scene: StudioScene;
  index: number;
  onChange: (partial: Partial<StudioSpec>) => void;
}> = ({ spec, scene, index, onChange }) => {
  const [picker, setPicker] = useState<{ slot: number } | null>(null);

  const patchScene = (partial: Partial<StudioScene>): void => {
    onChange({
      scenes: spec.scenes.map((item, position) =>
        position === index ? { ...item, ...partial } : item,
      ),
    });
  };

  const supportsBullets =
    scene.layout === "feature" ||
    scene.layout === "split" ||
    scene.layout === "stats" ||
    scene.layout === "compare" ||
    scene.layout === "list";
  const supportsImages =
    scene.layout === "feature" || scene.layout === "split" || scene.layout === "gallery";
  const maxImages = scene.layout === "gallery" ? 4 : 1;
  const isStats = scene.layout === "stats";
  const isCompare = scene.layout === "compare";
  const isList = scene.layout === "list";
  const maxBullets = isStats ? 3 : isCompare ? 2 : 5;
  const bulletPlaceholder = isStats
    ? "12|Kullanıcı"
    : isCompare
      ? "Başlık|Açıklama"
      : "Kısa madde";

  const setBullet = (position: number, value: string): void => {
    patchScene({
      bullets: scene.bullets.map((item, at) => (at === position ? value : item)),
    });
  };

  const addBullet = (): void => {
    patchScene({
      bullets: [
        ...scene.bullets,
        isStats ? "12|Etiket" : isCompare ? "Başlık|Açıklama" : "Yeni madde",
      ],
    });
  };

  const removeBullet = (position: number): void => {
    patchScene({ bullets: scene.bullets.filter((_, at) => at !== position) });
  };

  const setImage = (slot: number, path: string): void => {
    const next = [...scene.images];
    next[slot] = path;
    patchScene({ images: next.filter((item) => Boolean(item)) });
  };

  const removeImage = (slot: number): void => {
    patchScene({ images: scene.images.filter((_, at) => at !== slot) });
  };

  const duration = sceneDurationSeconds(scene, spec.fps);

  return (
    <>
      <div className="inspector-section">
        <Field label="Şablon düzeni">
          <select
            className="input select"
            value={scene.layout}
            onChange={(event) => {
              const layout = event.target.value as SceneLayout;
              const fallbackBullets =
                layout === "stats" && scene.bullets.length === 0
                  ? ["12|Kullanıcı", "99|Memnuniyet", "3|Dakika"]
                  : scene.bullets;
              patchScene({ layout, bullets: fallbackBullets });
            }}
          >
            {Object.entries(LAYOUT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Üst etiket" hint="küçük başlık">
          <TextInput
            value={scene.kicker}
            onChange={(kicker) => patchScene({ kicker })}
            placeholder="ÖZELLİK"
          />
        </Field>

        <Field label="Başlık" hint="satır atmak için Enter">
          <TextArea
            value={scene.title}
            onChange={(title) => patchScene({ title })}
            rows={2}
            serif
            placeholder="Büyük başlık"
          />
        </Field>

        <Field label="Alt metin">
          <TextArea
            value={scene.subtitle}
            onChange={(subtitle) => patchScene({ subtitle })}
            rows={3}
            placeholder="Tek cümlelik açıklama"
          />
        </Field>
      </div>

      {supportsBullets ? (
        <div className="inspector-section">
          <div className="section-head">
            <span className="eyebrow">{isStats ? "Rakamlar" : "Maddeler"}</span>
            <span className="section-count mono">{scene.bullets.length}</span>
          </div>
          {isStats ? (
            <p className="section-note">
              Her satırı <span className="mono">değer|etiket</span> biçiminde yaz. Örn:{" "}
              <span className="mono">50|Saniye</span>
            </p>
          ) : isCompare ? (
            <p className="section-note">
              İki sütun için iki satır yaz. Her satırı{" "}
              <span className="mono">başlık|açıklama</span> biçiminde gir.
            </p>
          ) : isList ? (
            <p className="section-note">Her satıra bir adım yaz; numaralar otomatik.</p>
          ) : null}
          <div className="bullet-list">
            {scene.bullets.map((bullet, position) => (
              <div className="bullet-row" key={`${scene.id}-bullet-${position}`}>
                <span className="bullet-index mono">{String(position + 1).padStart(2, "0")}</span>
                <input
                  className="input bullet-input"
                  value={bullet}
                  placeholder={bulletPlaceholder}
                  onChange={(event) => setBullet(position, event.target.value)}
                />
                <IconButton
                  icon={X}
                  label="Maddeyi sil"
                  tone="danger"
                  onClick={() => removeBullet(position)}
                />
              </div>
            ))}
          </div>
          {scene.bullets.length < maxBullets ? (
            <button type="button" className="text-add" onClick={addBullet}>
              <Plus size={13} /> {isStats ? "Rakam ekle" : isCompare ? "Karşılaştırma ekle" : "Madde ekle"}
            </button>
          ) : null}
        </div>
      ) : null}

      {supportsImages ? (
        <div className="inspector-section">
          <div className="section-head">
            <span className="eyebrow">Görseller</span>
            <span className="section-count mono">
              {scene.images.length}/{maxImages}
            </span>
          </div>
          <div className={maxImages === 1 ? "image-grid single" : "image-grid"}>
            {scene.images.slice(0, maxImages).map((image, slot) => (
              <div className="image-slot filled" key={`${image}-${slot}`}>
                {/* eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz küçük resmi, render edilmez */}
                <img src={assetUrl(image)} alt="" />
                <div className="image-slot-bar">
                  <span className="mono">{clipName(image)}</span>
                  <button
                    type="button"
                    className="image-remove"
                    onClick={() => removeImage(slot)}
                    aria-label="Görseli kaldır"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
            {scene.images.length < maxImages ? (
              <button
                type="button"
                className="image-slot add"
                onClick={() => setPicker({ slot: scene.images.length })}
              >
                <Plus size={18} />
                <span>Görsel ekle</span>
              </button>
            ) : null}
          </div>
          <p className="section-note">
            Ekran görüntünü tarayıcıdan alıp buraya ekleyebilirsin. Uzun kenar 1600 px idealdir.
          </p>
        </div>
      ) : null}

      <div className="inspector-section">
        <Field label="Sahne süresi" hint={`${duration.toFixed(1)} saniye`}>
          <Slider
            value={duration}
            min={2}
            max={15}
            step={0.1}
            onChange={(value) =>
              patchScene({ durationInFrames: Math.round(value * spec.fps) })
            }
            format={(value) => `${value.toFixed(1)}s`}
          />
        </Field>
      </div>

      <div className="inspector-section">
        <div className="section-head">
          <span className="eyebrow">Sahne görünümü</span>
          {scene.accent || scene.background ? (
            <button
              type="button"
              className="text-add"
              onClick={() => patchScene({ accent: undefined, background: undefined })}
            >
              Projeye dön
            </button>
          ) : null}
        </div>
        <Field
          label="Vurgu rengi"
          hint={scene.accent ? scene.accent.toUpperCase() : "proje rengi"}
        >
          <div className="color-row">
            <input
              className="color-input"
              type="color"
              value={scene.accent ?? spec.accent}
              onChange={(event) => patchScene({ accent: event.target.value })}
            />
            <span className="mono color-value">
              {(scene.accent ?? spec.accent).toUpperCase()}
            </span>
          </div>
        </Field>
        <Field label="Zemin">
          <Segmented
            value={scene.background ?? "auto"}
            options={[
              { value: "auto", label: "Proje" },
              { value: "light", label: "Açık" },
              { value: "dark", label: "Koyu" },
            ]}
            onChange={(value) =>
              patchScene({
                background: value === "auto" ? undefined : (value as StudioScene["background"]),
              })
            }
          />
        </Field>
      </div>

      {picker ? (
        <ImagePicker
          projectId={spec.id}
          title="Sahne görseli seç"
          onClose={() => setPicker(null)}
          onPick={(path) => setImage(picker.slot, path)}
        />
      ) : null}
    </>
  );
};

const ClipTime: React.FC<{ clip: StudioClip; fps: number }> = ({ clip, fps }) => (
  <span className="clip-time mono">
    <Clock3 size={12} /> {formatSeconds(clip.startFrame, fps)}
  </span>
);

const tenth = (value: number): string => String(Math.round(value * 10) / 10);

const ClipTrimFields: React.FC<{
  clip: StudioClip;
  fps: number;
  onPatch: (partial: Partial<StudioClip>) => void;
}> = ({ clip, fps, onPatch }) => {
  const trimInput = useRef<HTMLInputElement>(null);
  const playInput = useRef<HTMLInputElement>(null);
  const [trim, setTrim] = useState(() => (clip.trimStart ? tenth(clip.trimStart / fps) : ""));
  const [play, setPlay] = useState(() =>
    clip.playFrames ? tenth(clip.playFrames / fps) : "",
  );

  useEffect(() => {
    if (document.activeElement !== trimInput.current) {
      setTrim(clip.trimStart ? tenth(clip.trimStart / fps) : "");
    }
  }, [clip.trimStart, fps]);

  useEffect(() => {
    if (document.activeElement !== playInput.current) {
      setPlay(clip.playFrames ? tenth(clip.playFrames / fps) : "");
    }
  }, [clip.playFrames, fps]);

  const applyTrim = (raw: string): void => {
    setTrim(raw);
    if (!raw.trim()) {
      onPatch({ trimStart: undefined });
      return;
    }
    const seconds = Number(raw.replace(",", "."));
    if (Number.isFinite(seconds)) {
      onPatch({ trimStart: Math.max(0, Math.round(seconds * fps)) || undefined });
    }
  };

  const applyPlay = (raw: string): void => {
    setPlay(raw);
    if (!raw.trim()) {
      onPatch({ playFrames: undefined });
      return;
    }
    const seconds = Number(raw.replace(",", "."));
    if (Number.isFinite(seconds)) {
      onPatch({
        playFrames: seconds > 0 ? Math.max(1, Math.round(seconds * fps)) : undefined,
      });
    }
  };

  return (
    <div className="clip-fields">
      <label className="mini-field">
        <span>Kırpma başı (sn)</span>
        <input
          ref={trimInput}
          className="input mono"
          type="number"
          step={0.1}
          min={0}
          placeholder="0"
          value={trim}
          onChange={(event) => applyTrim(event.target.value)}
        />
      </label>
      <label className="mini-field">
        <span>Çalma süresi (sn)</span>
        <input
          ref={playInput}
          className="input mono"
          type="number"
          step={0.1}
          min={0}
          placeholder="tamamı"
          value={play}
          onChange={(event) => applyPlay(event.target.value)}
        />
      </label>
      <label className="mini-field">
        <span>Giriş fade (sn)</span>
        <input
          className="input mono"
          type="number"
          step={0.1}
          min={0}
          max={5}
          value={tenth(clip.fadeInSeconds ?? 0)}
          onChange={(event) =>
            onPatch({ fadeInSeconds: Math.max(0, Number(event.target.value) || 0) })
          }
        />
      </label>
      <label className="mini-field">
        <span>Çıkış fade (sn)</span>
        <input
          className="input mono"
          type="number"
          step={0.1}
          min={0}
          max={5}
          value={tenth(clip.fadeOutSeconds ?? 0)}
          onChange={(event) =>
            onPatch({ fadeOutSeconds: Math.max(0, Number(event.target.value) || 0) })
          }
        />
      </label>
    </div>
  );
};

const MusicInspector: React.FC<{
  spec: StudioSpec;
  onChange: (partial: Partial<StudioSpec>) => void;
}> = ({ spec, onChange }) => {
  const [picker, setPicker] = useState(false);
  const preview = useAudioPreview();
  const music = spec.music;
  const active = Boolean(music) && preview.path === music?.src;
  const muted = music ? trackName(clipName(music.src).replace(/\.[^.]+$/, "")) : "";

  const removeMusic = (): void => {
    preview.stop();
    onChange({ music: null });
  };

  return (
    <>
      <div className="inspector-section">
        <p className="section-note">
          Tüm video boyunca döngüde çalan tek parça. Ses seviyesini kısık tutmak konuşmayı
          öne çıkarır.
        </p>

        {music ? (
          <div className={active && preview.playing ? "music-card playing" : "music-card"}>
            <div className="music-head">
              <button
                type="button"
                className="music-play"
                aria-label={active && preview.playing ? "Müziği duraklat" : "Müziği dinle"}
                onClick={() => preview.toggle(music.src)}
              >
                {active && preview.playing ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <div className="music-copy">
                <span className="music-title">{muted}</span>
                <span className="music-meta mono">
                  {trackExtension(music.src)} · {trackFolder(music.src)} · döngü
                </span>
              </div>
              <IconButton
                icon={Trash2}
                label="Müziği kaldır"
                tone="danger"
                onClick={removeMusic}
              />
            </div>

            <div className="music-strip">
              <span className="music-time mono">
                {active ? previewClock(preview.position) : "0:00"}
              </span>
              <span className="music-scrub">
                <span
                  className="music-scrub-fill"
                  style={{
                    width: `${active && preview.duration > 0 ? (preview.position / preview.duration) * 100 : 0}%`,
                  }}
                />
              </span>
              <span className="music-time mono">
                {active && preview.duration > 0 ? previewClock(preview.duration) : "—"}
              </span>
            </div>

            <div className="music-mix">
              <span className="eyebrow">Miks</span>
              <Field label="Ses seviyesi" hint={`${Math.round(music.volume * 100)}%`}>
                <Slider
                  value={music.volume}
                  min={0}
                  max={1}
                  onChange={(volume) => onChange({ music: { ...music, volume } })}
                  format={(value) => `${Math.round(value * 100)}%`}
                />
              </Field>
              <Field
                label="Giriş fade"
                hint={`${(music.fadeInSeconds ?? 0).toFixed(1)} sn`}
              >
                <Slider
                  value={music.fadeInSeconds ?? 0}
                  min={0}
                  max={5}
                  step={0.1}
                  onChange={(value) => onChange({ music: { ...music, fadeInSeconds: value } })}
                  format={(value) => `${value.toFixed(1)}s`}
                />
              </Field>
              <Field
                label="Çıkış fade"
                hint={`${(music.fadeOutSeconds ?? 0).toFixed(1)} sn`}
              >
                <Slider
                  value={music.fadeOutSeconds ?? 0}
                  min={0}
                  max={5}
                  step={0.1}
                  onChange={(value) => onChange({ music: { ...music, fadeOutSeconds: value } })}
                  format={(value) => `${value.toFixed(1)}s`}
                />
              </Field>
              <Field
                label="Konuşurken kıs"
                hint={music.ducking === false ? "kapalı" : `%${Math.round((music.duckAmount ?? 0.5) * 100)} seviye`}
              >
                <Segmented
                  value={music.ducking === false ? "off" : "on"}
                  options={[
                    { value: "on", label: "Otomatik" },
                    { value: "off", label: "Kapalı" },
                  ]}
                  onChange={(value) =>
                    onChange({ music: { ...music, ducking: value === "on" } })
                  }
                />
              </Field>
              {music.ducking !== false ? (
                <Field
                  label="Ducking seviyesi"
                  hint={`${Math.round((music.duckAmount ?? 0.5) * 100)}%`}
                >
                  <Slider
                    value={music.duckAmount ?? 0.5}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    onChange={(value) => onChange({ music: { ...music, duckAmount: value } })}
                    format={(value) => `${Math.round(value * 100)}%`}
                  />
                </Field>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="empty-card">
            <Music2 size={22} />
            <div className="empty-copy">
              <span className="eyebrow">Parça yok</span>
              <p>
                Kütüphaneyi aç, parçaları dinleyerek karşılaştır. Seçtiğin parça videonun
                tamamında döngüde çalar.
              </p>
            </div>
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => {
                preview.stop();
                setPicker(true);
              }}
              full
            >
              Müzik seç
            </Button>
          </div>
        )}

        {music ? (
          <Button
            variant="quiet"
            icon={Music2}
            onClick={() => {
              preview.stop();
              setPicker(true);
            }}
            full
          >
            Parça değiştir
          </Button>
        ) : null}
      </div>

      {picker ? (
        <AudioPicker
          mode="music"
          projectId={spec.id}
          title="Müzik seç"
          onClose={() => setPicker(false)}
          onPick={(path) => {
            preview.stop();
            onChange({
              music: music
                ? { ...music, src: path }
                : { src: path, volume: 0.16, ducking: true, duckAmount: 0.5 },
            });
          }}
        />
      ) : null}
    </>
  );
};

const VoiceoverInspector: React.FC<{
  spec: StudioSpec;
  currentFrame: number;
  ttsEngines: TtsEngineStatus[];
  onChange: (partial: Partial<StudioSpec>) => void;
}> = ({ spec, currentFrame, ttsEngines, onChange }) => {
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
    onChange({ voiceovers: [...spec.voiceovers, { ...clip, id: newId("vo") }] });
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
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const patchClip = (id: string, partial: Partial<StudioClip>): void => {
    onChange({
      voiceovers: spec.voiceovers.map((clip) => (clip.id === id ? { ...clip, ...partial } : clip)),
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
      const durationFrames = (await measureAudioFrames(path, spec.fps)) ?? undefined;
      patchClip(clip.id, {
        src: path,
        text: script,
        speed: clip.speed ?? 0.95,
        engine: clipEngine,
        durationFrames,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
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

const SfxInspector: React.FC<{
  spec: StudioSpec;
  currentFrame: number;
  onChange: (partial: Partial<StudioSpec>) => void;
}> = ({ spec, currentFrame, onChange }) => {
  const [picker, setPicker] = useState(false);

  const addClip = (path: string): void => {
    const startFrame = Math.min(currentFrame, Math.max(0, totalFrames(spec) - 1));
    void measureAudioFrames(path, spec.fps).then((durationFrames) => {
      onChange({
        sfx: [
          ...spec.sfx,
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

const ProjectInspector: React.FC<{
  spec: StudioSpec;
  onChange: (partial: Partial<StudioSpec>) => void;
  onReplace: (next: StudioSpec) => void;
  onRestoreBackup: () => Promise<boolean>;
}> = ({ spec, onChange, onReplace, onRestoreBackup }) => {
  const [restoreState, setRestoreState] = useState<"idle" | "busy" | "done" | "error">("idle");

  const restore = async (): Promise<void> => {
    setRestoreState("busy");
    const ok = await onRestoreBackup();
    setRestoreState(ok ? "done" : "error");
    window.setTimeout(() => setRestoreState("idle"), 3000);
  };
  const applyTemplate = (template: StudioTemplate): void => {
    const preset = TEMPLATE_PRESETS[template];
    onChange({
      template,
      accent: preset.accent,
      background: preset.background,
      font: preset.font,
    });
  };

  return (
    <>
      <div className="inspector-section">
        <Field label="Proje adı">
          <TextInput value={spec.name} onChange={(name) => onChange({ name })} />
        </Field>

        <div className="stat-row">
          <div className="stat">
            <span className="stat-value mono">{formatSeconds(totalFrames(spec), spec.fps)}</span>
            <span className="stat-label">süre</span>
          </div>
          <div className="stat">
            <span className="stat-value mono">{spec.scenes.length}</span>
            <span className="stat-label">sahne</span>
          </div>
          <div className="stat">
            <span className="stat-value mono">{spec.width}×{spec.height}</span>
            <span className="stat-label">çözünürlük</span>
          </div>
        </div>
      </div>

      <div className="inspector-section">
        <span className="field-label">Şablon</span>
        <div className="template-choice">
          {(Object.keys(TEMPLATE_PRESETS) as StudioTemplate[]).map((template) => (
            <button
              key={template}
              type="button"
              className={spec.template === template ? "template-mini active" : "template-mini"}
              onClick={() => applyTemplate(template)}
            >
              <span
                className="template-mini-swatch"
                style={{ background: TEMPLATE_PRESETS[template].accent }}
              />
              <span>{TEMPLATE_PRESETS[template].label}</span>
            </button>
          ))}
        </div>
        <p className="section-note">Şablon değişince renk, zemin ve yazı tipi birlikte güncellenir.</p>
      </div>

      <div className="inspector-section">
        <Field label="Yazı tipi">
          <select
            className="input select"
            value={spec.font}
            onChange={(event) => onChange({ font: event.target.value as StudioSpec["font"] })}
          >
            {Object.entries(FONT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Zemin">
          <Segmented
            value={spec.background}
            options={[
              { value: "light", label: "Açık" },
              { value: "dark", label: "Koyu" },
            ]}
            onChange={(value) => onChange({ background: value as StudioSpec["background"] })}
          />
        </Field>

        <Field label="Vurgu rengi">
          <div className="color-row">
            <input
              className="color-input"
              type="color"
              value={spec.accent}
              onChange={(event) => onChange({ accent: event.target.value })}
            />
            <span className="mono color-value">{spec.accent.toUpperCase()}</span>
          </div>
          <div className="swatch-row">
            {["#1F4FD8", "#35E0D0", "#FF5C35", "#E4B95B", "#B37BFF"].map((color) => (
              <button
                key={color}
                type="button"
                className={spec.accent.toLowerCase() === color.toLowerCase() ? "swatch active" : "swatch"}
                style={{ background: color }}
                onClick={() => onChange({ accent: color })}
                aria-label={`Vurgu rengi ${color}`}
              />
            ))}
          </div>
        </Field>
      </div>

      <div className="inspector-section">
        <Field label="Sahne geçişi">
          <select
            className="input select"
            value={spec.transition ?? "none"}
            onChange={(event) =>
              onChange({ transition: event.target.value as StudioTransition })
            }
          >
            {Object.entries(TRANSITION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        {spec.transition && spec.transition !== "none" ? (
          <Field
            label="Geçiş süresi"
            hint={`${(spec.transitionFrames ?? 12)} kare`}
          >
            <Slider
              value={spec.transitionFrames ?? 12}
              min={4}
              max={30}
              step={1}
              onChange={(value) => onChange({ transitionFrames: Math.round(value) })}
              format={(value) => `${Math.round(value)}k`}
            />
          </Field>
        ) : null}
      </div>

      <div className="inspector-section">
        <Field label="Çözünürlük">
          <select
            className="input select"
            value={`${spec.width}x${spec.height}`}
            onChange={(event) => {
              const preset = resolutionPresets.find(
                (item) => `${item.width}x${item.height}` === event.target.value,
              );
              if (preset) {
                onChange({ width: preset.width, height: preset.height });
              }
            }}
          >
            {resolutionPresets.map((preset) => (
              <option key={preset.label} value={`${preset.width}x${preset.height}`}>
                {preset.label} — {preset.note}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Kare hızı">
          <Segmented
            value={String(spec.fps)}
            options={[
              { value: "24", label: "24" },
              { value: "30", label: "30" },
              { value: "60", label: "60" },
            ]}
            onChange={(value) => {
              const fps = Number(value);
              if (fps !== spec.fps) {
                onReplace(convertSpecFps(spec, fps));
              }
            }}
          />
        </Field>
        <p className="section-note">
          Kare hızı değişince sahne, geçiş ve ses kliplerinin saniye cinsinden
          zamanlaması korunur; yalnızca kare sayıları yeniden hesaplanır.
        </p>

        <Field label="Proje kimliği">
          <input className="input mono" value={spec.id} readOnly />
        </Field>
      </div>

      <div className="inspector-section">
        <span className="eyebrow">Teslimat</span>
        <Field
          label="Render kalitesi"
          hint={RENDER_PRESET_LABELS[spec.renderPreset ?? "balanced"]}
        >
          <Segmented
            value={spec.renderPreset ?? "balanced"}
            options={(Object.keys(RENDER_PRESET_LABELS) as StudioRenderPreset[]).map((preset) => ({
              value: preset,
              label: RENDER_PRESET_LABELS[preset],
            }))}
            onChange={(value) => onChange({ renderPreset: value as StudioRenderPreset })}
          />
        </Field>
        <p className="section-note">
          Taslak yarım çözünürlükte hızlı deneme, dengeli günlük kullanım, yüksek ise
          yayın kalitesinde MP4 üretir. Render penceresinde anlık olarak değiştirebilirsin.
        </p>
        <Field
          label="Yedek"
          hint={
            restoreState === "done"
              ? "geri yüklendi"
              : restoreState === "error"
                ? "yedek bulunamadı"
                : "her kayıtta önceki sürüm saklanır"
          }
        >
          <Button
            variant="quiet"
            icon={restoreState === "busy" ? Loader2 : History}
            onClick={() => {
              void restore();
            }}
            disabled={restoreState === "busy"}
          >
            {restoreState === "busy"
              ? "Geri yükleniyor…"
              : restoreState === "done"
                ? "Yedek geri yüklendi"
                : "Son yedeğe dön"}
          </Button>
        </Field>
      </div>
    </>
  );
};

/**
 * Inspector'ın ağır bölümleri oynatma sırasında her karede yeniden çizilmesin.
 * Seslendirme/efekt sekmesi oynatma imlecini canlı gösterdiği için yalnızca
 * bu iki sekmede kare değişimi yeniden çizime yol açar.
 */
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
