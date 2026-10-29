/**
 * Inspector panellerinin ortak parçaları.
 *
 * `Inspector.tsx` içinden birebir taşındı; davranış değişmedi. Yeni ortak
 * parça buraya eklenir, paneller birbirinden import etmez.
 */

import { useEffect, useRef, useState } from "react";
import { Clock3, Loader2, Scissors } from "lucide-react";
import type { StudioClip, StudioSpec } from "../../../../src/videos/studio";
import { toMessage } from "../../lib/errors";
import { api, isTauri } from "../../lib/api";
import { formatSeconds } from "../../lib/spec";
import { Button } from "../ui";

export const useAsyncProject = (spec: StudioSpec, onChange: (partial: Partial<StudioSpec>) => void) => {
  const latest = useRef({ spec, onChange, mounted: true });
  latest.current.spec = spec;
  latest.current.onChange = (partial) => {
    latest.current.spec = { ...latest.current.spec, ...partial };
    onChange(partial);
  };
  useEffect(() => {
    const state = latest.current;
    state.mounted = true;
    return () => { state.mounted = false; };
  }, []);
  return latest;
};

export const clipName = (path: string): string => path.split("/").pop() ?? path;

/** Yerel Whisper'da seçilebilen çok dilli modeller; boyutlar katalogla aynıdır. */
export const WHISPER_MODELS = [
  { id: "tiny", label: "tiny · 78 MB · hızlı, düşük doğruluk" },
  { id: "base", label: "base · 148 MB" },
  { id: "small", label: "small · 488 MB · önerilen" },
  { id: "medium", label: "medium · 1,53 GB · yavaş" },
  { id: "large-v3-turbo", label: "large-v3-turbo · 1,62 GB" },
] as const;
export const ClipTime: React.FC<{ clip: StudioClip; fps: number }> = ({ clip, fps }) => (
  <span className="clip-time mono">
    <Clock3 size={12} /> {formatSeconds(clip.startFrame, fps)}
  </span>
);

export const tenth = (value: number): string => String(Math.round(value * 10) / 10);

/**
 * Seslendirmenin başındaki/sonundaki sessizliği `getSilentParts()` ile ölçüp
 * kırpma alanlarını doldurur. Ölçüm başarısız olursa mevcut değerler korunur.
 */
export const SilenceTrim: React.FC<{
  clip: StudioClip;
  fps: number;
  onPatch: (partial: Partial<StudioClip>) => void;
}> = ({ clip, fps, onPatch }) => {
  const latest = useRef({ clip, fps, onPatch, mounted: true });
  latest.current.clip = clip;
  latest.current.fps = fps;
  latest.current.onPatch = onPatch;
  useEffect(() => {
    const state = latest.current;
    state.mounted = true;
    return () => { state.mounted = false; };
  }, []);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const measure = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const report = await api.detectSilence(clip.src);
      if (!latest.current.mounted || latest.current.clip.src !== clip.src || latest.current.fps !== fps) return;
      const first = report.audibleParts[0];
      const last = report.audibleParts[report.audibleParts.length - 1];
      if (!first || !last) {
        setNote("Duyulur konuşma bulunamadı; kırpma değişmedi.");
        return;
      }
      const start = Math.max(0, Math.floor(first.startInSeconds * fps));
      const end = Math.ceil(last.endInSeconds * fps);
      latest.current.onPatch({
        trimStart: start > 0 ? start : undefined,
        playFrames: Math.max(1, end - start),
      });
      setNote(
        `Konuşma ${(start / fps).toFixed(2)}–${(end / fps).toFixed(2)} sn arasında.`,
      );
    } catch (reason) {
      setError(toMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="clip-silence">
      <Button
        variant="quiet"
        icon={busy ? Loader2 : Scissors}
        disabled={busy || !isTauri()}
        onClick={() => {
          void measure();
        }}
      >
        {busy ? "Ölçülüyor…" : "Sessizliği kırp"}
      </Button>
      {note ? <span className="field-hint">{note}</span> : null}
      {error ? (
        <p className="section-note error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
};

export const ClipTrimFields: React.FC<{
  clip: StudioClip;
  fps: number;
  onPatch: (partial: Partial<StudioClip>) => void;
}> = ({ clip, fps, onPatch }) => {  const trimInput = useRef<HTMLInputElement>(null);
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
