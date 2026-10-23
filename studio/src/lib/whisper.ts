import type {
  StudioCaption,
  StudioClip,
} from "../../../src/videos/studio/types";

export const MAX_WHISPER_CAPTIONS = 5000;

/** Whisper'ın kelime token'larını okunabilir altyazı satırlarına birleştirir. */
const MAX_LINE_CHARS = 42;
const MAX_LINE_MS = 4500;
const MAX_WORD_GAP_MS = 700;
const SENTENCE_END = /[.!?…]$/;

export const groupCaptionTokens = (tokens: StudioCaption[]): StudioCaption[] => {
  const lines: StudioCaption[] = [];
  let current:
    | {
        text: string;
        startMs: number;
        endMs: number;
        timestampMs: number | null;
        weightedConfidence: number;
        confidenceWeight: number;
      }
    | null = null;

  const flush = (): void => {
    if (current) {
      const text = current.text.trim().replace(/\s+/g, " ");
      if (text) {
        lines.push({
          text,
          startMs: current.startMs,
          endMs: Math.max(current.startMs + 1, current.endMs),
          timestampMs: current.timestampMs,
          confidence:
            current.confidenceWeight > 0
              ? current.weightedConfidence / current.confidenceWeight
              : null,
        });
      }
    }
    current = null;
  };

  tokens.forEach((token) => {
    const raw = String(token.text ?? "");
    const word = raw.trim();
    if (!word) {
      return;
    }
    const startsWord = /^\s/.test(raw);
    const previousText = current?.text.trimEnd() ?? "";
    const previousChar = previousText.slice(-1);
    const startsSentence =
      Boolean(current) &&
      startsWord &&
      (SENTENCE_END.test(previousChar) ||
        token.startMs - (current?.endMs ?? 0) > MAX_WORD_GAP_MS ||
        (current?.text.trim().length ?? 0) + word.length + 1 > MAX_LINE_CHARS ||
        token.startMs - (current?.startMs ?? 0) > MAX_LINE_MS);

    if (startsSentence) {
      flush();
    }
    if (!current) {
      current = {
        text: "",
        startMs: token.startMs,
        endMs: token.endMs,
        timestampMs: token.timestampMs ?? null,
        weightedConfidence: 0,
        confidenceWeight: 0,
      };
    }
    current.text += raw;
    current.endMs = Math.max(current.endMs, token.endMs);
    if (typeof token.confidence === "number") {
      const weight = Math.max(1, token.endMs - token.startMs);
      current.weightedConfidence += token.confidence * weight;
      current.confidenceWeight += weight;
    }
  });

  flush();
  return lines;
};

/** Altyazıları başlangıç, sonra bitiş zamanına göre sıralar. */
export const sortCaptions = (captions: StudioCaption[]): StudioCaption[] =>
  [...captions]
    .sort((left, right) => left.startMs - right.startMs || left.endMs - right.endMs)
    .slice(0, MAX_WHISPER_CAPTIONS);

/**
 * Whisper'ın klip içi (kaynak zamanı) altyazılarını zaman çizelgesine taşır.
 *
 * `trimStart` kaynağın neresinden çalınmaya başladığını, `playFrames` ise ne
 * kadarının çalınacağını belirler. Klip dışında kalan satırlar atılır; hiçbir
 * zaman kodu tahmin edilmez, yalnızca ölçülen transkript kaydırılır.
 */
export const captionsFromTranscripts = (
  groups: StudioCaption[][],
  clips: StudioClip[],
  fps: number,
): StudioCaption[] => {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const merged: StudioCaption[] = [];

  groups.forEach((captions, index) => {
    const clip = clips[index];
    if (!clip || !Array.isArray(captions)) {
      return;
    }
    const trimMs = (Math.max(0, Math.round(clip.trimStart ?? 0)) / safeFps) * 1000;
    const playMs =
      clip.playFrames === undefined || clip.playFrames === null
        ? null
        : (Math.max(1, Math.round(clip.playFrames)) / safeFps) * 1000;
    const sourceEnd = playMs === null ? Number.POSITIVE_INFINITY : trimMs + playMs;
    const startMs = (Math.max(0, Math.round(clip.startFrame)) / safeFps) * 1000;
    const offsetMs = startMs - trimMs;

    groupCaptionTokens(captions).forEach((caption) => {
      const text = caption.text.trim();
      if (!text) {
        return;
      }
      // Kaynak penceresinin dışına taşan kısım kırpılır.
      const clippedStart = Math.max(caption.startMs, trimMs);
      const clippedEnd = Math.min(caption.endMs, sourceEnd);
      if (clippedEnd <= clippedStart) {
        return;
      }
      const timelineStart = Math.max(0, clippedStart + offsetMs);
      const timelineEnd = clippedEnd + offsetMs;
      if (timelineEnd <= 0) {
        return;
      }
      const normalizedStart = Math.round(timelineStart);
      merged.push({
        text,
        startMs: normalizedStart,
        endMs: Math.max(normalizedStart + 1, Math.round(timelineEnd)),
        timestampMs:
          caption.timestampMs === undefined || caption.timestampMs === null
            ? null
            : Math.max(0, Math.round(caption.timestampMs + offsetMs)),
        confidence:
          caption.confidence === undefined || caption.confidence === null
            ? null
            : caption.confidence,
      });
    });
  });

  return sortCaptions(merged);
};
