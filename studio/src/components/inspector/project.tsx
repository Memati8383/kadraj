/** Proje paneli: kimlik, tipografi, geçiş, altyazı, marka ve yedekler. */

import { useCallback, useEffect, useState } from "react";
import { Download, History, Loader2, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import type { StudioSpec, StudioTemplate } from "../../../../src/videos/studio";
import { FONT_LABELS, RENDER_PRESET_LABELS, STORY_ORDER, STORY_PRESETS, TEMPLATE_PRESETS, TRANSITION_LABELS, applyStoryToSpec, assetUrl, convertSpecFps } from "../../../../src/videos/studio";
import type { StoryApplyMode, StoryPresetId, StudioRenderPreset, StudioTransition } from "../../../../src/videos/studio";
import { detectFormat, parseSubtitles, toSrt, toVtt } from "../../lib/subtitles";
import { toMessage } from "../../lib/errors";
import { api, isTauri } from "../../lib/api";
import type { ProjectVersion, WhisperProgress, WhisperStatus } from "../../lib/api";
import { captionsFromTranscripts, sortCaptions } from "../../lib/whisper";
import { addBrandKit, kitFromSpec, loadBrandKits, removeBrandKit } from "../../lib/brand";
import type { BrandKit } from "../../lib/brand";
import { formatSeconds, resolutionPresets, totalFrames } from "../../lib/spec";
import { CaptionEditor } from "../CaptionEditor";
import { BrandKitTransfer } from "../BrandKitTransfer";
import { ImagePicker } from "../ImagePicker";
import { Button, Field, Segmented, Slider, TextInput } from "../ui";
import { useAsyncProject, WHISPER_MODELS } from "./shared";

export const ProjectInspector: React.FC<{
  spec: StudioSpec;
  currentFrame: number;
  onChange: (partial: Partial<StudioSpec>) => void;
  onReplace: (next: StudioSpec) => void;
  onRestoreBackup: () => Promise<boolean>;
  onRestoreVersion: (name: string) => Promise<boolean>;
}> = ({ spec, currentFrame, onChange, onReplace, onRestoreBackup, onRestoreVersion }) => {
  const latest = useAsyncProject(spec, onChange);
  const [restoreState, setRestoreState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [versionsBusy, setVersionsBusy] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);

  const [captionError, setCaptionError] = useState<string | null>(null);
  const [srtPath, setSrtPath] = useState<string | null>(null);
  const [storyId, setStoryId] = useState<StoryPresetId>("product");
  const [storyConfirm, setStoryConfirm] = useState<StoryApplyMode | null>(null);
  const [kits, setKits] = useState<BrandKit[]>(() => loadBrandKits());
  const [kitName, setKitName] = useState("");
  const [kitError, setKitError] = useState<string | null>(null);
  const [logoPicker, setLogoPicker] = useState(false);

  const desktop = isTauri();
  const [whisperModel, setWhisperModel] = useState("small");
  const [whisper, setWhisper] = useState<WhisperStatus | null>(null);
  const [whisperBusy, setWhisperBusy] = useState<"install" | "transcribe" | null>(
    null,
  );
  const [whisperError, setWhisperError] = useState<string | null>(null);
  const [whisperProgress, setWhisperProgress] = useState<WhisperProgress | null>(
    null,
  );

  useEffect(() => {
    if (!desktop) {
      return;
    }
    let cancelled = false;
    api
      .whisperStatus(whisperModel)
      .then((status) => {
        if (!cancelled) {
          setWhisper(status);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setWhisper({
            available: false,
            installed: false,
            ready: false,
            model: whisperModel,
            models: [],
            reason: toMessage(error),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [desktop, whisperModel, spec.id]);

  useEffect(() => {
    if (!desktop) {
      return;
    }
    let disposed = false;
    let stop: (() => void) | undefined;
    void api
      .onWhisperProgress((payload) => {
        if (!disposed) {
          setWhisperProgress(payload);
        }
      })
      .then((unlisten) => {
        if (disposed) {
          unlisten();
        } else {
          stop = unlisten;
        }
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      stop?.();
    };
  }, [desktop]);

  const installWhisper = async (): Promise<void> => {
    setWhisperBusy("install");
    setWhisperError(null);
    try {
      const status = await api.installWhisper(whisperModel);
      setWhisper(status);
      if (!status.ready) {
        setWhisperError(status.reason ?? "Whisper kurulumu tamamlanamadı.");
      }
    } catch (error) {
      setWhisperError(toMessage(error));
    } finally {
      setWhisperBusy(null);
    }
  };

  const cancelWhisper = async (): Promise<void> => {
    try {
      await api.cancelWhisperDownload();
    } catch (error) {
      setWhisperError(toMessage(error));
    }
  };

  const verifyWhisper = async (): Promise<void> => {
    setWhisperBusy("install");
    setWhisperError(null);
    try {
      const result = await api.verifyWhisper(whisperModel);
      if (!result.ok) {
        setWhisperError(result.reason ?? "Model doğrulanamadı.");
        setWhisper(await api.whisperStatus(whisperModel));
      } else {
        setWhisperProgress(null);
        setWhisper(await api.whisperStatus(whisperModel));
      }
    } catch (error) {
      setWhisperError(toMessage(error));
    } finally {
      setWhisperBusy(null);
    }
  };

  const removeWhisper = async (): Promise<void> => {
    setWhisperBusy("install");
    setWhisperError(null);
    try {
      setWhisper(await api.removeWhisper(whisperModel));
    } catch (error) {
      setWhisperError(toMessage(error));
    } finally {
      setWhisperBusy(null);
    }
  };

  const transcribeVoiceovers = async (
    mode: "replace" | "append",
  ): Promise<void> => {
    if (spec.voiceovers.length === 0) {
      setWhisperError("Önce bir seslendirme ekle.");
      return;
    }
    setWhisperBusy("transcribe");
    setWhisperError(null);
    setWhisperProgress({
      stage: "transcribing",
      index: 0,
      total: spec.voiceovers.length,
    });
    try {
      const groups = await api.transcribeVoiceovers(
        spec.voiceovers.map((clip) => clip.src),
        whisperModel,
      );
      if (!latest.current.mounted || latest.current.spec.id !== spec.id) return;
      if (latest.current.spec.fps !== spec.fps ||
          JSON.stringify(latest.current.spec.voiceovers) !== JSON.stringify(spec.voiceovers) ||
          (mode === "replace" && latest.current.spec.captions !== spec.captions)) {
        setWhisperError("Çözümleme sırasında seslendirme veya altyazı değişti. Sonuç uygulanmadı; tekrar dene.");
        return;
      }
      const generated = captionsFromTranscripts(groups, spec.voiceovers, spec.fps);
      if (generated.length === 0) {
        setWhisperError(
          "Seslendirmelerde konuşma bulunamadı. Sessiz ya da çok kısa klipleri kontrol et.",
        );
        return;
      }
      const captions =
        mode === "append"
          ? sortCaptions([...(latest.current.spec.captions ?? []), ...generated])
          : generated;
      setCaptionError(null);
      onChange({ captions, captionsEnabled: true });
    } catch (error) {
      setWhisperError(toMessage(error));
    } finally {
      setWhisperBusy(null);
      setWhisperProgress(null);
    }
  };

  const restore = async (): Promise<void> => {
    setRestoreState("busy");
    const ok = await onRestoreBackup();
    setRestoreState(ok ? "done" : "error");
    window.setTimeout(() => setRestoreState("idle"), 3000);
  };

  /** Sürüm geçmişi: `.bak` ve anlık görüntüler aynı listede, adla geri yüklenir. */
  const loadVersions = useCallback(async (): Promise<void> => {
    if (!desktop) return;
    setVersionsBusy(true);
    setVersionsError(null);
    try {
      setVersions(await api.listProjectVersions(spec.id));
    } catch (error) {
      setVersionsError(toMessage(error));
    } finally {
      setVersionsBusy(false);
    }
  }, [desktop, spec.id]);

  useEffect(() => {
    void loadVersions();
  }, [loadVersions]);

  const restoreVersion = async (name: string): Promise<void> => {
    setRestoreState("busy");
    const ok = await onRestoreVersion(name);
    setRestoreState(ok ? "done" : "error");
    window.setTimeout(() => setRestoreState("idle"), 3000);
    if (ok) void loadVersions();
  };

  const versionTime = (savedAt: number): string =>
    savedAt > 0
      ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(
          new Date(savedAt),
        )
      : "bilinmiyor";

  /** Gerçek zaman kodlu SRT/VTT dosyasını altyazı katmanına aktarır. */
  const importCaptions = async (file: File): Promise<void> => {
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("Altyazı dosyası 10 MB sınırını aşıyor.");
      }
      const input = await file.text();
      if (!latest.current.mounted || latest.current.spec.id !== spec.id) return;
      if (latest.current.spec.captions !== spec.captions) {
        throw new Error("Dosya okunurken altyazılar değişti; tekrar dene.");
      }
      const format = detectFormat(file.name, input);
      const captions = parseSubtitles(input, format);
      setCaptionError(null);
      onChange({ captions, captionsEnabled: true });
    } catch (error) {
      setCaptionError(toMessage(error, "Altyazı dosyası okunamadı."));
    }
  };
  const exportSrt = async (format: "srt" | "vtt" = "srt"): Promise<void> => {
    const captions = spec.captions ?? [];
    if (captions.length === 0) {
      setCaptionError("Dışa aktarılacak altyazı yok.");
      return;
    }
    setCaptionError(null);
    try {
      const content = format === "vtt" ? toVtt(captions) : toSrt(captions);
      if (!content.trim()) throw new Error("Dışa aktarılabilir zaman kodlu altyazı yok.");
      const path = await api.exportCaptions(spec, content, format);
      setSrtPath(path);
    } catch (error) {
      setCaptionError(toMessage(error));
    }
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

  const applyStory = (mode: StoryApplyMode): void => {
    onReplace(applyStoryToSpec(spec, storyId, mode));
    setStoryConfirm(null);
  };

  const saveKit = (): void => {
    try {
      setKits(addBrandKit(kits, kitFromSpec(spec, kitName.trim() || `${spec.name} kiti`)));
      setKitName("");
      setKitError(null);
    } catch (error) { setKitError(toMessage(error)); }
  };

  const applyKit = (kit: BrandKit): void => {
    onChange({
      accent: kit.accent,
      background: kit.background,
      font: kit.font,
      watermark: kit.watermark,
      logo: kit.logo,
    });
  };

  const clearSceneOverrides = (): void => {
    onReplace({
      ...spec,
      scenes: spec.scenes.map((scene) => ({
        ...scene,
        accent: undefined,
        background: undefined,
      })),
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
        <span className="field-label">Görünüm</span>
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
        <p className="section-note">Görünüm değişince renk, zemin ve yazı tipi birlikte güncellenir.</p>
      </div>

      <div className="inspector-section">
        <Field label="Hikâye akışı">
          <select
            className="input select"
            value={storyId}
            onChange={(event) => {
              setStoryId(event.target.value as StoryPresetId);
              setStoryConfirm(null);
            }}
          >
            {STORY_ORDER.map((id) => (
              <option key={id} value={id}>
                {STORY_PRESETS[id].label}
              </option>
            ))}
          </select>
        </Field>
        <div className="story-apply">
          <Button
            variant="quiet"
            icon={Plus}
            onClick={() => setStoryConfirm("append")}
          >
            Sona ekle
          </Button>
          <Button
            variant="quiet"
            icon={Sparkles}
            onClick={() => setStoryConfirm("replace")}
          >
            Akışı değiştir
          </Button>
        </div>
        {storyConfirm ? (
          <div className="story-confirm">
            <p>
              {storyConfirm === "replace"
                ? `${STORY_PRESETS[storyId].scenes.length} sahne mevcut akışın yerine geçecek.`
                : `${STORY_PRESETS[storyId].scenes.length} sahne akışın sonuna eklenecek.`}{" "}
              Proje adı, görünüm ve ses katmanları korunur.
            </p>
            <div className="story-confirm-actions">
              <Button variant="ghost" onClick={() => setStoryConfirm(null)}>
                Vazgeç
              </Button>
              <Button
                variant="primary"
                onClick={() => applyStory(storyConfirm)}
              >
                Uygula
              </Button>
            </div>
          </div>
        ) : (
          <p className="section-note">
            Sahne metinleri ve geçişler şablondan gelir. Mevcut sahnelerin
            üzerine yazmadan önce onay istenir.
          </p>
        )}
      </div>

      <div className="inspector-section">
        <span className="field-label">Marka kiti</span>
        <div className="brand-logo-row">
          {spec.logo ? (
            <>
              {/* eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz logosu, render edilmez */}
              <img
                className="brand-logo-preview"
                src={assetUrl(spec.logo)}
                alt="Marka logosu"
              />
            </>
          ) : (
            <span className="brand-logo-empty">Logo yok</span>
          )}
          <Button variant="quiet" icon={Plus} onClick={() => setLogoPicker(true)}>
            {spec.logo ? "Değiştir" : "Logo seç"}
          </Button>
          {spec.logo ? (
            <Button variant="ghost" onClick={() => onChange({ logo: "" })}>
              Kaldır
            </Button>
          ) : null}
        </div>
        <Field label="Kit adı">
          <TextInput
            value={kitName}
            onChange={setKitName}
            placeholder={`${spec.name} kiti`}
          />
        </Field>
        <div className="brand-actions">
          <Button variant="quiet" icon={Sparkles} disabled={kits.length >= 24} onClick={saveKit}>
            Kiti kaydet
          </Button>
          <Button variant="ghost" onClick={clearSceneOverrides}>
            Sahne sapmalarını temizle
          </Button>
        </div>
        {kits.length >= 24 ? <p className="section-note">24 kit sınırına ulaştın. Yeni kit kaydetmek için önce bir kiti yedekleyip sil; mevcut kitler otomatik kaldırılmaz.</p> : null}
        {kits.length === 0 ? (
          <p className="section-note">
            Henüz kayıtlı marka kiti yok. Renk, zemin, yazı tipi, logo ve marka
            satırını kit olarak saklayıp başka projelere uygula.
          </p>
        ) : (
          <div className="brand-kits">
            {kits.map((kit) => (
              <div className="brand-kit" key={kit.id}>
                <span
                  className="brand-kit-swatch"
                  style={{ background: kit.accent }}
                  aria-hidden="true"
                />
                <div className="brand-kit-copy">
                  <strong>{kit.name}</strong>
                  <span>
                    {kit.background === "dark" ? "Koyu" : "Açık"} ·{" "}
                    {FONT_LABELS[kit.font]}
                  </span>
                </div>
                <Button variant="quiet" onClick={() => applyKit(kit)}>
                  Uygula
                </Button>
                <button
                  type="button"
                  className="caption-remove"
                  onClick={() => {
                    try { setKits(removeBrandKit(kits, kit.id)); setKitError(null); }
                    catch (error) { setKitError(toMessage(error)); }
                  }}
                  aria-label={`${kit.name} marka kitini sil`}
                  title="Marka kitini sil"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
        {kitError ? <p className="section-note error" role="alert">{kitError}</p> : null}
        <BrandKitTransfer kits={kits} onImport={setKits} />
        {logoPicker ? (
          <ImagePicker
            projectId={spec.id}
            title="Marka logosu seç"
            onClose={() => setLogoPicker(false)}
            onPick={(path) => onChange({ logo: path })}
          />
        ) : null}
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
        <Field label="Hareket bulanıklığı" hint="deneysel · kare başına 6 örnek">
          <Segmented
            value={spec.motionBlur ? "on" : "off"}
            options={[
              { value: "off", label: "Kapalı" },
              { value: "on", label: "Açık" },
            ]}
            onChange={(value) => onChange({ motionBlur: value === "on" })}
          />
        </Field>
        <Field label="Marka satırı" hint="sağ altta, küçük">
          <TextInput
            value={spec.watermark ?? ""}
            onChange={(watermark) => onChange({ watermark })}
            placeholder="kadraj.studio"
          />
        </Field>
      </div>

      <div className="inspector-section">
        <div className="section-head">
          <span className="eyebrow">Altyazı</span>
          <span className="field-hint">{spec.captions?.length ?? 0} satır</span>
        </div>
        <Field
          label="Altyazı katmanı"
          hint={spec.captionsEnabled ? "görünür" : "kapalı"}
        >
          <Segmented
            value={spec.captionsEnabled ? "on" : "off"}
            options={[
              { value: "off", label: "Kapalı" },
              { value: "on", label: "Açık" },
            ]}
            onChange={(value) => onChange({ captionsEnabled: value === "on" })}
          />
        </Field>
        <Field label="SRT / VTT dosyası" hint="zaman kodu zorunlu">
          <input
            className="input"
            type="file"
            accept=".srt,.vtt,text/plain,text/vtt"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void importCaptions(file);
              }
              event.target.value = "";
            }}
          />
        </Field>
        <div className="whisper-actions">
          <Button
            variant="quiet"
            icon={Download}
            disabled={!desktop || (spec.captions?.length ?? 0) === 0}
            onClick={() => {
              void exportSrt();
            }}
          >
            .srt olarak kaydet
          </Button>
          <Button variant="quiet" icon={Download}
            disabled={!desktop || (spec.captions?.length ?? 0) === 0}
            onClick={() => { void exportSrt("vtt"); }}>
            .vtt olarak kaydet
          </Button>
        </div>
        {srtPath ? (
          <p className="section-note" role="status">
            Altyazı yazıldı: <span className="mono">{srtPath}</span>
          </p>
        ) : null}

        <div className="whisper-block">
          <div className="whisper-head">
            <span className="eyebrow">Whisper · yerel</span>
            <span className={whisper?.ready ? "whisper-state ready" : "whisper-state"}>
              {!desktop
                ? "masaüstü"
                : whisper === null
                  ? "kontrol ediliyor"
                  : whisper.ready
                    ? "hazır"
                    : "kurulum"}
            </span>
          </div>
          {!desktop ? (
            <p className="section-note">
              Yerel transkript yalnızca masaüstü uygulamasında çalışır.
            </p>
          ) : (
            <>
              <Field label="Model" hint="çok dilli">
                <select
                  className="input select"
                  value={whisperModel}
                  onChange={(event) => setWhisperModel(event.target.value)}
                  disabled={whisperBusy !== null}
                >
                  {WHISPER_MODELS.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label}
                    </option>
                  ))}
                </select>
              </Field>
              {whisper && !whisper.available ? (
                <p className="section-note error">
                  {whisper.reason ?? "Whisper kullanılamıyor."}
                </p>
              ) : null}
              {whisper && whisper.available && !whisper.ready ? (
                <>
                  <p className="section-note">
                    {whisper.reason ?? "Model indirilmedi."} İndirme tek seferliktir;
                    dosyalar `.cache/whisper` altında kalır.
                  </p>
                  <Button
                    icon={Download}
                    full
                    disabled={whisperBusy !== null}
                    onClick={() => void installWhisper()}
                  >
                    {whisperBusy === "install" ? "Model indiriliyor…" : "Modeli indir"}
                  </Button>
                  {whisperBusy === "install" ? (
                    <Button variant="quiet" full onClick={() => void cancelWhisper()}>
                      İndirmeyi iptal et
                    </Button>
                  ) : null}
                </>
              ) : null}
              {whisper?.ready ? (
                <>
                  <p className="section-note">
                    Seslendirmeler gerçek transkripte çevrilir ve zaman kodları klip
                    başlangıcına göre kaydırılır. Model çıktısını yayına almadan önce
                    dinle ve düzelt.
                  </p>
                  <div className="whisper-actions">
                    <Button
                      variant="primary"
                      icon={Sparkles}
                      disabled={whisperBusy !== null || spec.voiceovers.length === 0}
                      onClick={() => void transcribeVoiceovers("replace")}
                    >
                      {whisperBusy === "transcribe"
                        ? "Çözümleniyor…"
                        : "Altyazıya dönüştür"}
                    </Button>
                    <Button
                      disabled={whisperBusy !== null || spec.voiceovers.length === 0}
                      onClick={() => void transcribeVoiceovers("append")}
                    >
                      Mevcut altyazıya ekle
                    </Button>
                  </div>
                  <div className="whisper-actions">
                    <Button
                      variant="quiet"
                      disabled={whisperBusy !== null}
                      onClick={() => void verifyWhisper()}
                    >
                      Modeli doğrula
                    </Button>
                    <Button
                      variant="quiet"
                      disabled={whisperBusy !== null}
                      onClick={() => void removeWhisper()}
                    >
                      Modeli kaldır
                    </Button>
                  </div>
                </>
              ) : null}
              {whisper?.ready && spec.voiceovers.length === 0 ? (
                <p className="section-note">
                  Önce seslendirme ekle; ses dosyası olmadan transkript üretilemez.
                </p>
              ) : null}
              {whisperBusy === "transcribe" && whisperProgress ? (
                <p className="section-note" role="status">
                  {whisperProgress.stage === "done"
                    ? "Transkript tamamlandı."
                    : `${Math.min(whisperProgress.index + 1, whisperProgress.total)}/${whisperProgress.total} seslendirme çözümleniyor…`}
                </p>
              ) : null}
              {whisperError ? (
                <p className="section-note error" role="alert">
                  {whisperError}
                </p>
              ) : null}
            </>
          )}
        </div>

        {captionError ? <p className="section-note error">{captionError}</p> : null}
        {spec.captions && spec.captions.length > 0 ? (
          <CaptionEditor
            captions={spec.captions}
            fps={spec.fps}
            totalFrames={totalFrames(spec)}
            currentFrame={currentFrame}
            onChange={(captions) => onChange({ captions })}
          />
        ) : (
          <p className="section-note">
            Altyazı yalnızca gerçek transkriptten üretilir. Zaman kodu olmayan
            metin başlık olarak kalır, altyazı gibi sunulmaz.
          </p>
        )}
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
        <Field
          label="Sürüm geçmişi"
          hint={
            versionsError
              ? versionsError
              : versionsBusy
                ? "yükleniyor…"
                : versions.length > 0
                  ? `${versions.length} kayıt · her 2 dakikada bir anlık görüntü`
                  : "henüz yedek yok"
          }
        >
          <Button
            variant="quiet"
            icon={RefreshCw}
            onClick={() => {
              void loadVersions();
            }}
            disabled={versionsBusy}
          >
            {versionsBusy ? "Yükleniyor…" : "Sürümleri yenile"}
          </Button>
        </Field>
        {versions.length > 0 ? (
          <ul className="version-list" aria-label="Sürüm geçmişi">
            {versions.slice(0, 10).map((version) => (
              <li key={version.name} className="version-row">
                <span className="version-meta">
                  {version.kind === "backup" ? "Son kayıt öncesi" : "Anlık görüntü"}
                  <span className="version-time">{versionTime(version.savedAt)}</span>
                </span>
                <Button
                  variant="quiet"
                  icon={History}
                  onClick={() => {
                    void restoreVersion(version.name);
                  }}
                  disabled={restoreState === "busy"}
                >
                  Geri yükle
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
};

/**
 * Inspector'ın ağır bölümleri oynatma sırasında her karede yeniden çizilmesin.
 * Seslendirme/efekt sekmesi oynatma imlecini canlı gösterdiği için yalnızca
 * bu iki sekmede kare değişimi yeniden çizime yol açar.
 */
