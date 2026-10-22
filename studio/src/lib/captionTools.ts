import type { StudioCaption } from "../../../src/videos/studio/types";
import { toVtt } from "./subtitles";

/** Editör yardımcısıdır; ses çözümlemesi veya yeni zaman kodu üretmez. */
export const captionWarnings = (captions: StudioCaption[], totalMs: number): string[][] => {
  const warnings = captions.map(() => [] as string[]);
  const ordered = captions.map((caption, index) => ({ caption, index }))
    .sort((a, b) => a.caption.startMs - b.caption.startMs);
  let furthestEnd = -Infinity;
  for (const { caption, index } of ordered) {
    const duration = caption.endMs - caption.startMs;
    if (!Number.isFinite(caption.startMs) || !Number.isFinite(caption.endMs) || duration <= 0) {
      warnings[index].push("Geçersiz zaman aralığı");
      continue;
    }
    if (caption.startMs < 0 || caption.endMs > totalMs) warnings[index].push("Video sınırları dışında");
    if (caption.startMs < furthestEnd) warnings[index].push("Önceki bir satırla çakışıyor");
    furthestEnd = Math.max(furthestEnd, caption.endMs);
    if (!caption.text.trim()) warnings[index].push("Boş metin");
    const characters = Array.from(caption.text.trim()).length;
    if (characters / (duration / 1000) > 20) warnings[index].push("Hızlı okuma: 20 karakter/sn üzerinde");
    if (caption.text.split(/\r?\n/).some((line) => Array.from(line).length > 42)) {
      warnings[index].push("Uzun satır: 42 karakter üzerinde");
    }
  }
  return warnings;
};

/** Düz metin değiştirme; düzenli ifade ve $ özel anlamları kullanılmaz. */
export const replaceCaptionText = (
  captions: StudioCaption[], search: string, replacement: string,
): StudioCaption[] => search ? captions.map((caption) => ({
  ...caption, text: caption.text.split(search).join(replacement),
})) : captions;

/** Gerçek zamanları ölçeklemez; yalnızca video dışındaki kısımları kırpar. */
export const trimCaptionsToVideo = (captions: StudioCaption[], totalMs: number): StudioCaption[] =>
  captions.filter((caption) => Number.isFinite(caption.startMs) && Number.isFinite(caption.endMs))
    .map((caption) => ({ ...caption, startMs: Math.max(0, caption.startMs), endMs: Math.min(totalMs, caption.endMs) }))
    .filter((caption) => caption.endMs > caption.startMs);

/** WebVTT yazımı tek kaynaktan gelir: `subtitles.ts`. */
export const captionsToVtt = toVtt;
