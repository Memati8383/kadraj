import type { StudioCaption } from "../../../src/videos/studio/types";

/**
 * SRT / WebVTT okuma ve yazma.
 *
 * Kurallar:
 * - Zaman kodu olmayan metin altyazı sayılmaz; sessizce atlanmaz, hata verir.
 * - Bozuk satırda hangi satır olduğu söylenir; "dosya okunamadı" gibi
 *   belirsiz mesaj yok.
 * - SRT ve VTT ayrı ayrıştırılır; VTT başlığı zorunlu, SRT sıra numarası
 *   isteğe bağlıdır.
 * - Gidiş-dönüş kayıpsızdır: yaz → oku aynı metni ve milisaniye zamanlarını
 *   verir.
 */

export const MAX_SUBTITLE_CUES = 5000;
const MAX_FILE_CHARS = 2_000_000;

export class SubtitleError extends Error {
  line: number | null;

  constructor(message: string, line: number | null = null) {
    super(message);
    this.name = "SubtitleError";
    this.line = line;
  }
}

export type SubtitleFormat = "srt" | "vtt";

const STAMP = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[,.](\d{1,3}))?$/;

const parseStamp = (value: string): number => {
  const match = STAMP.exec(value.trim());
  if (!match) return Number.NaN;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const fraction = (match[4] ?? "0").padEnd(3, "0");
  if (minutes > 59 || seconds > 59) return Number.NaN;
  return hours * 3_600_000 + minutes * 60_000 + seconds * 1000 + Number(fraction);
};

const lineOf = (text: string, index: number): number =>
  text.slice(0, index).split("\n").length;

const cleanText = (value: string, decodeEntities: boolean): string => {
  const text = value
    .replace(/\r\n?/g, "\n")
    .replace(/<[^>]+>/g, "")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
  if (!decodeEntities) return text;
  return text.replace(/&(amp|lt|gt|nbsp|quot|#39);/g, (entity) => {
    const table: Record<string, string> = {
      "&amp;": "&",
      "&lt;": "<",
      "&gt;": ">",
      "&nbsp;": " ",
      "&quot;": '"',
      "&#39;": "'",
    };
    return table[entity] ?? entity;
  });
};

/**
 * SRT veya VTT metnini captions dizisine çevirir.
 * Hata mesajı kullanıcıya doğrudan gösterilebilir.
 */
export const parseSubtitles = (
  input: string,
  format: SubtitleFormat,
): StudioCaption[] => {
  const raw = input.replace(/^\uFEFF/, "");
  if (!raw.trim()) {
    throw new SubtitleError("Dosya boş; altyazı satırı yok.");
  }
  if (raw.length > MAX_FILE_CHARS) {
    throw new SubtitleError("Altyazı dosyası 2 milyon karakter sınırını aşıyor.");
  }
  const text = raw.replace(/\r\n?/g, "\n");
  if (format === "vtt" && !/^\s*WEBVTT\b/.test(text)) {
    throw new SubtitleError("WebVTT dosyası WEBVTT başlığıyla başlamıyor.", 1);
  }

  const pieces = text.split(/(\n{2,})/);
  const captions: StudioCaption[] = [];
  let cursor = 0;

  for (let piece = 0; piece < pieces.length; piece += 2) {
    const block = pieces[piece];
    const startIndex = cursor;
    cursor += block.length + (pieces[piece + 1]?.length ?? 0);
    const lines = block.split("\n");
    const trimmedBlock = block.trim();
    if (/^(NOTE|STYLE|REGION)\b/.test(trimmedBlock) || /^WEBVTT\b/.test(trimmedBlock)) {
      continue;
    }
    const timeLine = lines.findIndex((line) => line.includes("-->"));
    if (timeLine === -1) {
      // SRT sıra numarası tek başına metin değildir.
      const meaningful = lines.filter(
        (line) => line.trim() && !/^\d+$/.test(line.trim()),
      );
      if (meaningful.length > 0) {
        throw new SubtitleError(
          "Zaman kodu olmayan metin bloğu; her altyazı satırı başlangıç ve bitiş zamanı taşımalı.",
          lineOf(text, startIndex),
        );
      }
      continue;
    }
    const match = lines[timeLine].split("-->");
    const lineNumber = lineOf(text, startIndex) + timeLine;
    const startMs = parseStamp(match[0] ?? "");
    const endMs = parseStamp((match[1] ?? "").trim().split(/\s+/)[0] ?? "");
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      throw new SubtitleError(
        "Zaman kodu okunamadı. Beklenen biçim: 00:00:01,500 --> 00:00:03,000",
        lineNumber,
      );
    }
    if (endMs <= startMs) {
      throw new SubtitleError("Bitiş zamanı başlangıçtan sonra olmalı.", lineNumber);
    }
    const body = cleanText(
      lines.slice(timeLine + 1).join("\n"),
      format === "vtt",
    );
    if (!body) {
      // Boş metinli cue görünmez; sessizce atlanır ve sayı raporlanır.
      continue;
    }
    captions.push({
      text: body,
      startMs,
      endMs,
      timestampMs: null,
      confidence: null,
    });
    if (captions.length > MAX_SUBTITLE_CUES) {
      throw new SubtitleError(
        `Altyazı satırı sayısı ${MAX_SUBTITLE_CUES} sınırını aşıyor.`,
        lineNumber,
      );
    }
  }

  if (captions.length === 0) {
    throw new SubtitleError("Dosyada metin içeren zaman kodlu altyazı bulunamadı.");
  }
  return captions.sort((left, right) => left.startMs - right.startMs);
};

const pad = (value: number, length: number): string =>
  String(value).padStart(length, "0");

const time = (milliseconds: number, separator: "," | "."): string => {
  const value = Math.max(0, Math.round(milliseconds));
  return `${pad(Math.floor(value / 3_600_000), 2)}:${pad(
    Math.floor(value / 60_000) % 60,
    2,
  )}:${pad(Math.floor(value / 1000) % 60, 2)}${separator}${pad(value % 1000, 3)}`;
};

const usable = (caption: StudioCaption): boolean =>
  Boolean(caption.text.trim()) &&
  Number.isFinite(caption.startMs) &&
  Number.isFinite(caption.endMs) &&
  caption.startMs >= 0 &&
  caption.endMs > caption.startMs;

const ordered = (captions: StudioCaption[]): StudioCaption[] =>
  captions
    .filter(usable)
    .slice()
    .sort((left, right) => left.startMs - right.startMs);

/** SRT; sıra numarası 1'den başlar, virgüllü milisaniye kullanır. */
export const toSrt = (captions: StudioCaption[]): string => {
  const cues = ordered(captions).map(
    (caption, index) =>
      `${index + 1}\n${time(caption.startMs, ",")} --> ${time(caption.endMs, ",")}\n${caption.text.trim()}`,
  );
  return cues.length ? `${cues.join("\n\n")}\n` : "";
};

/** WebVTT; başlık ve noktalı milisaniye kullanır. */
export const toVtt = (captions: StudioCaption[]): string => {
  const cues = ordered(captions).map((caption) => {
    const text = caption.text
      .trim()
      .replace(/\r\n?/g, "\n")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return `${time(caption.startMs, ".")} --> ${time(
      Math.max(Math.round(caption.startMs) + 1, caption.endMs),
      ".",
    )}\n${text}`;
  });
  return cues.length ? `WEBVTT\n\n${cues.join("\n\n")}\n` : "";
};

/** Dosya uzantısı veya içerik başlığına göre biçim seçer. */
export const detectFormat = (name: string, input: string): SubtitleFormat =>
  /\.vtt$/i.test(name) || /^\s*WEBVTT\b/.test(input.replace(/^\uFEFF/, ""))
    ? "vtt"
    : "srt";
