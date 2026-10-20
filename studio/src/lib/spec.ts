import type { StudioScene, StudioSpec } from "../../../src/videos/studio/types";
import { sceneFrames, sceneStarts, studioDuration } from "../../../src/videos/studio/types";

export const formatSeconds = (frames: number, fps: number): string => {
  const total = frames / fps;
  const minutes = Math.floor(total / 60);
  const seconds = total - minutes * 60;
  return `${minutes}:${seconds.toFixed(1).padStart(4, "0")}`;
};

export const formatTimecode = (frames: number, fps: number): string => {
  const safeFrames = Math.max(0, Math.round(frames));
  const totalSeconds = Math.floor(safeFrames / fps);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const rest = safeFrames % fps;
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}:${pad(rest)}`;
};

export const totalFrames = (spec: StudioSpec): number => studioDuration(spec);

export const starts = (spec: StudioSpec): number[] => sceneStarts(spec);

export const sceneDurationSeconds = (scene: StudioScene, fps: number): number =>
  Math.round((sceneFrames(scene) / fps) * 10) / 10;

export const sceneAtFrame = (spec: StudioSpec, frame: number): number => {
  const offsets = sceneStarts(spec);
  let index = 0;
  offsets.forEach((start, position) => {
    if (frame >= start) {
      index = position;
    }
  });
  return index;
};

export const shortDate = (iso: string): string => {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

export const estimateRender = (
  spec: StudioSpec,
  quality: StudioSpec["renderPreset"] = spec.renderPreset ?? "balanced",
): string => {
  const seconds = totalFrames(spec) / spec.fps;
  const pixels = Math.max(1, spec.width * spec.height);
  const resolutionFactor = pixels / (1920 * 1080);
  const fpsFactor = spec.fps / 30;
  const qualityFactor = quality === "draft" ? 0.4 : quality === "high" ? 1.9 : 1;
  const estimate = Math.max(
    6,
    Math.round(seconds * 0.55 * resolutionFactor * fpsFactor * qualityFactor + 4),
  );
  return `yaklaşık ${estimate} sn`;
};

export const resolutionPresets = [
  { label: "Yatay · 1920×1080", width: 1920, height: 1080, note: "YouTube, web" },
  { label: "Dikey · 1080×1920", width: 1080, height: 1920, note: "Reels, Shorts, TikTok" },
  { label: "Kare · 1080×1080", width: 1080, height: 1080, note: "Instagram gönderisi" },
  { label: "4K · 3840×2160", width: 3840, height: 2160, note: "Sinema, arşiv" },
] as const;

export const slugForFile = (value: string): string => {
  const map: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    İ: "i",
    ö: "o",
    ş: "s",
    ü: "u",
    Ç: "c",
    Ğ: "g",
    Ö: "o",
    Ş: "s",
    Ü: "u",
  };
  return (
    value
      .split("")
      .map((char) => map[char] ?? char)
      .join("")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "video"
  );
};

export const defaultOutputName = (spec: StudioSpec): string => {
  const stamp = new Date();
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${slugForFile(spec.name)}-${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(
    stamp.getDate(),
  )}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}.mp4`;
};
