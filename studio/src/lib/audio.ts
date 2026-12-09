import type { AssetItem } from "./api";
import { assetUrl } from "../../../src/videos/studio";

export type AudioRole = "music" | "sfx" | "voice";

export type AudioAnalysis = {
  peaks: number[];
  duration: number;
};

const analysisCache = new Map<string, AudioAnalysis>();
const analysisPending = new Map<string, Promise<AudioAnalysis | null>>();
const ANALYSIS_LIMIT = 8;

export const getAudioAnalysis = (src: string): AudioAnalysis | null =>
  analysisCache.get(src) ?? null;

/**
 * Ses dosyasını bir kez çözüp dalga formu tepe noktalarını önbelleğe alır.
 * Büyük dosyalarda bellek şişmesini önlemek için en fazla 8 dosya tutulur.
 */
export const analyzeAudio = async (src: string, peakCount = 240): Promise<AudioAnalysis | null> => {
  const cached = analysisCache.get(src);
  if (cached) {
    return cached;
  }
  const pending = analysisPending.get(src);
  if (pending) {
    return pending;
  }

  const task = (async (): Promise<AudioAnalysis | null> => {
    try {
      const response = await fetch(assetUrl(src));
      const buffer = await response.arrayBuffer();
      const Context =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Context) {
        return null;
      }
      const context = new Context();
      const decoded = await context.decodeAudioData(buffer);
      const channel = decoded.getChannelData(0);
      const block = Math.max(1, Math.floor(channel.length / peakCount));
      const peaks: number[] = [];
      for (let index = 0; index < peakCount; index += 1) {
        let peak = 0;
        const start = index * block;
        for (let offset = 0; offset < block; offset += 2) {
          const value = Math.abs(channel[start + offset] ?? 0);
          if (value > peak) {
            peak = value;
          }
        }
        peaks.push(peak);
      }
      const loudest = Math.max(0.0001, ...peaks);
      const analysis: AudioAnalysis = {
        peaks: peaks.map((peak) => Math.min(1, peak / loudest)),
        duration: decoded.duration,
      };
      await context.close();
      analysisCache.set(src, analysis);
      if (analysisCache.size > ANALYSIS_LIMIT) {
        const oldest = analysisCache.keys().next().value;
        if (oldest !== undefined) {
          analysisCache.delete(oldest);
        }
      }
      return analysis;
    } catch {
      return null;
    } finally {
      analysisPending.delete(src);
    }
  })();

  analysisPending.set(src, task);
  return task;
};

/** Sesin toplam süresini video karesi cinsinden verir. */
export const measureAudioFrames = async (src: string, fps: number): Promise<number | null> => {
  const analysis = await analyzeAudio(src);
  if (!analysis || !Number.isFinite(analysis.duration)) {
    return null;
  }
  return Math.max(1, Math.round(analysis.duration * fps));
};

export const ROLE_LABELS: Record<AudioRole, string> = {
  music: "Müzik",
  sfx: "Efekt",
  voice: "Seslendirme",
};

/** Dosya adını okunur bir parça adına çevirir: "vo-01-intro" → "Vo 01 intro". */
export const trackName = (label: string): string => {
  const clean = label.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) {
    return label;
  }
  return clean.charAt(0).toLocaleUpperCase("tr-TR") + clean.slice(1);
};

export const trackExtension = (path: string): string => {
  const dot = path.lastIndexOf(".");
  return dot >= 0 ? path.slice(dot + 1).toUpperCase() : "SES";
};

/** "erlik/audio/music.wav" → "erlik / audio" */
export const trackFolder = (path: string): string => {
  const parts = path.split("/");
  return parts.length > 1 ? parts.slice(0, -1).join(" / ") : "Diğer";
};

export const classifyAudio = (item: AssetItem): AudioRole => {
  const path = item.path.toLowerCase();
  const name = item.label.toLowerCase();
  if (
    path.includes("/vo/") ||
    /(^|\/)vo[-_]/.test(path) ||
    /voice|seslendirme|narration|anlatim|anlatım/.test(name)
  ) {
    return "voice";
  }
  if (/music|score|theme|ambient|soundtrack|melodi|bed|loop/.test(name)) {
    return "music";
  }
  return "sfx";
};

export const previewClock = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "0:00";
  }
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, "0")}`;
};
