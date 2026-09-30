import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT_DISPLAY, FONT_MONO, rgba } from "./theme";
import { VOICE_LINES } from "./voice";

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

/**
 * Altyazı katmanı. Satırlar bir sonraki cümle başlayana kadar tutulur;
 * böylece ses ile yazı arasında boşluk oluşmaz.
 */
export const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const endOf = (line: (typeof VOICE_LINES)[number]) => line.from + line.duration + 12;
  const line = VOICE_LINES.find((item) => frame >= item.from && frame <= endOf(item));

  const opacity = line
    ? Math.min(
        interpolate(frame, [line.from, line.from + 6], [0, 1], clamp),
        interpolate(frame, [endOf(line) - 6, endOf(line)], [1, 0], clamp),
      )
    : 0;
  const lift = line ? interpolate(frame, [line.from, line.from + 9], [12, 0], clamp) : 12;
  const progress = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 290,
          background: `linear-gradient(to top, ${rgba("#03070f", 0.78)} 0%, ${rgba(
            "#03070f",
            0.32,
          )} 46%, transparent 100%)`,
        }}
      />

      {line ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 36,
            display: "flex",
            justifyContent: "center",
            opacity,
            translate: `0px ${lift}px`,
          }}
        >
          <div
            style={{
              maxWidth: 1460,
              borderRadius: 10,
              border: `1px solid ${rgba(C.accent, 0.22)}`,
              borderLeft: `2px solid ${rgba(C.accent, 0.78)}`,
              backgroundColor: rgba("#040914", 0.86),
              boxShadow: `0 20px 56px ${rgba("#000000", 0.5)}`,
              backdropFilter: "blur(8px)",
              padding: "13px 34px 14px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                marginBottom: 5,
                fontFamily: FONT_MONO,
                fontSize: 8.5,
                letterSpacing: 3,
                textTransform: "uppercase",
                color: rgba(C.accent, 0.85),
              }}
            >
              <span style={{ width: 14, height: 1, backgroundColor: C.accent, opacity: 0.8 }} />
              Nirengi
            </div>
            {line.caption.map((row, index) => (
              <div
                key={row}
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: index === 0 ? 30 : 27,
                  fontWeight: index === 0 ? 500 : 400,
                  lineHeight: 1.32,
                  letterSpacing: 0.1,
                  color: index === 0 ? "#f2f7ff" : C.ink2,
                }}
              >
                {row}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          height: 2,
          width: `${progress * 100}%`,
          backgroundColor: rgba(C.accent, 0.55),
          boxShadow: `0 0 14px ${rgba(C.accent, 0.5)}`,
        }}
      />
    </AbsoluteFill>
  );
};
