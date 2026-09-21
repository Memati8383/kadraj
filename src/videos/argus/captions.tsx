import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, FONT_DISPLAY, rgba } from "./theme";
import { VOICE_LINES } from "./voice";

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

/**
 * Broadcast-style subtitles. Each line is held until the next one starts,
 * so the track never blinks between sentences.
 */
export const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const line = VOICE_LINES.find((item) => frame >= item.from && frame <= item.to);

  const opacity = line
    ? Math.min(
        interpolate(frame, [line.from, line.from + 6], [0, 1], clamp),
        interpolate(frame, [line.to - 5, line.to], [1, 0], clamp),
      )
    : 0;
  const lift = line ? interpolate(frame, [line.from, line.from + 8], [10, 0], clamp) : 10;

  if (!line) {
    return null;
  }

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 300,
          background: `linear-gradient(to top, ${rgba("#020504", 0.72)} 0%, ${rgba(
            "#020504",
            0.34,
          )} 45%, transparent 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 34,
          display: "flex",
          justifyContent: "center",
          opacity,
          translate: `0px ${lift}px`,
        }}
      >
        <div
          style={{
            maxWidth: 1480,
            border: `1px solid ${rgba(C.green, 0.24)}`,
            borderLeft: `2px solid ${rgba(C.green, 0.7)}`,
            backgroundColor: rgba("#030806", 0.82),
            boxShadow: `0 18px 50px ${rgba("#000", 0.45)}`,
            padding: "12px 30px 13px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: 29,
              fontWeight: 500,
              lineHeight: 1.32,
              letterSpacing: 0.2,
              color: "#f0f6f2",
              textAlign: "center",
            }}
          >
            {line.caption.map((row) => (
              <div key={row}>{row}</div>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
