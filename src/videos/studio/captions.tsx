import { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import {
  createTikTokStyleCaptions,
  serializeSrt,
  type Caption,
  type TikTokPage,
  type TikTokToken,
} from "@remotion/captions";
import { measureText } from "@remotion/layout-utils";
import { createRoundedTextBox } from "@remotion/rounded-text-box";
import type { StudioCaption } from "./types";
import type { StudioTheme } from "./theme";
import { alpha } from "./theme";

const FONT_SIZE = 40;
const LINE_HEIGHT = 1.28;
const HORIZONTAL_PADDING = 28;
const BORDER_RADIUS = 18;
/** Satır başına hedef karakter sayısı; `measureText()` gerçek genişliği ölçer. */
const MAX_CHARS_PER_LINE = 28;

const toCaption = (caption: StudioCaption): Caption => ({
  text: caption.text,
  startMs: caption.startMs,
  endMs: caption.endMs,
  timestampMs: caption.timestampMs ?? caption.startMs,
  confidence: caption.confidence ?? null,
  /*
   * SRT/VTT cue'ları cümle cümle gelir; kelime bazlı Whisper çıktısı gibi
   * birleştirilmemeleri için her cue kendi sayfasında gösterilir.
   */
  pageBreakAfter: true,
});

const activePage = (pages: TikTokPage[], timeMs: number): TikTokPage | null => {
  for (const page of pages) {
    if (timeMs >= page.startMs && timeMs < page.startMs + page.durationMs) {
      return page;
    }
  }
  return null;
};

/**
 * Kelime token'larını okunur satırlara böler. Uzunluk tahmini yerine
 * `measureText()` kullanıldığı için satır sonu kararı yalnızca taşmayı
 * engellemek için verilir.
 */
const buildLines = (tokens: TikTokToken[]): TikTokToken[][] => {
  const lines: TikTokToken[][] = [];
  let current: TikTokToken[] = [];
  let length = 0;
  for (const token of tokens) {
    const text = token.text;
    const nextLength = length + text.length;
    if (current.length > 0 && nextLength > MAX_CHARS_PER_LINE) {
      lines.push(current);
      current = [];
      length = 0;
    }
    current.push(token);
    length += text.length;
  }
  if (current.length > 0) {
    lines.push(current);
  }
  return lines;
};

/**
 * Gerçek transkript satırlarını SRT metnine çevirir. Zaman kodları
 * `startMs`/`endMs` alanlarından geldiği için uydurma zaman kodu üretilmez.
 */
export const captionsToSrt = (captions: StudioCaption[]): string =>
  serializeSrt({ lines: [captions.map(toCaption)] });

/**
 * Gerçek transkriptten gelen zaman kodlu altyazı katmanı.
 * Zaman kodu olmayan metin asla altyazı gibi gösterilmez.
 *
 * Arka plan, `createRoundedTextBox()` ile satır ölçülerinden üretilen
 * yuvarlatılmış SVG yoludur; satırlar farklı uzunlukta olsa da kutu tek
 * parça gibi görünür.
 */
export const CaptionOverlay: React.FC<{
  captions: StudioCaption[];
  theme: StudioTheme;
}> = ({ captions, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeMs = (frame / fps) * 1000;

  const pages = useMemo(
    () =>
      createTikTokStyleCaptions({
        captions: captions.map(toCaption),
        combineTokensWithinMilliseconds: 1400,
        breakOnSilenceAfterMilliseconds: 700,
      }).pages,
    [captions],
  );

  const page = activePage(pages, timeMs);

  const layout = useMemo(() => {
    if (!page) {
      return null;
    }
    const lines = buildLines(page.tokens);
    const measurements = lines.map((line) => {
      const text = line.map((token) => token.text).join("").trim();
      return measureText({
        text,
        fontFamily: theme.font.body,
        fontSize: FONT_SIZE,
        fontWeight: "500",
        letterSpacing: "normal",
        additionalStyles: { lineHeight: LINE_HEIGHT },
        validateFontIsLoaded: false,
      });
    });
    const { d, boundingBox } = createRoundedTextBox({
      textMeasurements: measurements,
      textAlign: "center",
      horizontalPadding: HORIZONTAL_PADDING,
      borderRadius: BORDER_RADIUS,
    });
    return { lines, d, boundingBox };
  }, [page, theme.font.body]);

  if (!page || !layout) {
    return null;
  }

  const { lines, d, boundingBox } = layout;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        padding: "0 80px 92px",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "relative",
          width: boundingBox.width,
          height: boundingBox.height,
          maxWidth: 1280,
        }}
      >
        <svg
          viewBox={boundingBox.viewBox}
          style={{
            position: "absolute",
            width: boundingBox.width,
            height: boundingBox.height,
            overflow: "visible",
          }}
          aria-hidden="true"
        >
          <path
            d={d}
            fill={alpha(theme.dark ? "#05070A" : "#171512", theme.dark ? 0.72 : 0.82)}
          />
        </svg>
        <div style={{ position: "relative" }}>
          {lines.map((line, lineIndex) => (
            <div
              key={`${page.startMs}-${lineIndex}`}
              style={{
                fontFamily: theme.font.body,
                fontSize: FONT_SIZE,
                fontWeight: 500,
                lineHeight: LINE_HEIGHT,
                textAlign: "center",
                paddingLeft: HORIZONTAL_PADDING,
                paddingRight: HORIZONTAL_PADDING,
                whiteSpace: "pre",
                color: "#FFFFFF",
                textShadow: "0 2px 14px rgba(0,0,0,0.35)",
              }}
            >
              {line.map((token, index) => {
                const active = timeMs >= token.fromMs && timeMs < token.toMs;
                const spoken = timeMs >= token.toMs;
                return (
                  <span
                    key={`${token.fromMs}-${index}`}
                    style={{
                      color: active ? theme.accent : spoken ? "#FFFFFF" : "rgba(255,255,255,0.72)",
                      opacity: spoken || active ? 1 : 0.6,
                    }}
                  >
                    {token.text}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
