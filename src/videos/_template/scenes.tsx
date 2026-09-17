import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, FONT_DISPLAY, FONT_MONO, FONT_UI } from "./theme";

const fadeIn = (frame: number, from: number, to: number) =>
  interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

export const TitleScene: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 18, mass: 0.7 } });
  const rule = fadeIn(frame, 14, 52);
  const kicker = fadeIn(frame, 0, 18);
  const subtitle = fadeIn(frame, 30, 60);

  return (
    <AbsoluteFill style={{ padding: 140, justifyContent: "center" }}>
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 22,
          letterSpacing: 6,
          color: C.muted,
          opacity: kicker,
        }}
      >
        VİDEO ŞABLONU
      </div>
      <h1
        style={{
          fontFamily: FONT_DISPLAY,
          fontSize: 150,
          lineHeight: 1.02,
          color: C.ink,
          margin: "26px 0 0",
          opacity: enter,
          transform: `translateY(${(1 - enter) * 30}px)`,
        }}
      >
        {title}
      </h1>
      <div
        style={{
          height: 3,
          width: `${rule * 100}%`,
          backgroundColor: C.accent,
          marginTop: 34,
        }}
      />
      <p
        style={{
          fontFamily: FONT_UI,
          fontSize: 30,
          color: C.muted,
          marginTop: 30,
          opacity: subtitle,
        }}
      >
        Bu dosyayı kopyalayarak yeni bir proje başlat.
      </p>
    </AbsoluteFill>
  );
};

export const OutroScene: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const fade = fadeIn(frame, 0, 18);
  const rise = fadeIn(frame, 4, 28);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.ink,
        alignItems: "center",
        justifyContent: "center",
        opacity: fade,
      }}
    >
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 20,
          letterSpacing: 7,
          color: C.paper,
          opacity: 0.55,
          transform: `translateY(${(1 - rise) * 14}px)`,
        }}
      >
        SON
      </div>
      <div
        style={{
          fontFamily: FONT_DISPLAY,
          fontSize: 96,
          color: C.paper,
          marginTop: 18,
          transform: `translateY(${(1 - rise) * 22}px)`,
        }}
      >
        {title}
      </div>
    </AbsoluteFill>
  );
};
