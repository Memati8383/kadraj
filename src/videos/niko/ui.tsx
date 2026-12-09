import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties, ReactNode } from "react";
import {
  C,
  FONT_MONO,
  FONT_READ,
  FONT_READ_ITALIC,
  FONT_UI,
  rgba,
} from "./theme";

const NOISE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='260' height='260' filter='url(%23n)' opacity='0.65'/></svg>";

export const Grain: React.FC<{ opacity?: number; dark?: boolean }> = ({
  opacity = 0.055,
  dark = false,
}) => (
  <AbsoluteFill
    style={{
      // eslint-disable-next-line @remotion/no-background-image -- embedded data URI, no network load
      backgroundImage: `url("${NOISE}")`,
      backgroundRepeat: "repeat",
      opacity,
      mixBlendMode: dark ? "overlay" : "multiply",
      pointerEvents: "none",
    }}
  />
);

export const Paper: React.FC<{
  dark?: boolean;
  children?: ReactNode;
  grid?: boolean;
}> = ({ dark = false, grid = false, children }) => (
  <AbsoluteFill
    style={{
      backgroundColor: dark ? C.dark : C.paper,
      color: dark ? C.darkInk : C.ink,
      fontFamily: FONT_UI,
    }}
  >
    {grid ? (
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${
            dark ? rgba(C.darkInk, 0.045) : rgba(C.ink, 0.04)
          } 1px, transparent 1px), linear-gradient(90deg, ${
            dark ? rgba(C.darkInk, 0.045) : rgba(C.ink, 0.04)
          } 1px, transparent 1px)`,
          backgroundSize: "96px 96px",
          maskImage:
            "radial-gradient(ellipse 80% 70% at 50% 45%, black 10%, transparent 78%)",
        }}
      />
    ) : null}
    {children}
    <Grain dark={dark} />
  </AbsoluteFill>
);

export const Rise: React.FC<{
  delay?: number;
  distance?: number;
  children: ReactNode;
  style?: CSSProperties;
}> = ({ delay = 0, distance = 28, children, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 200, mass: 0.7, stiffness: 110 },
    durationInFrames: 30,
  });

  return (
    <div
      style={{
        opacity: p,
        translate: `0px ${(1 - p) * distance}px`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const Fade: React.FC<{
  delay?: number;
  duration?: number;
  children: ReactNode;
  style?: CSSProperties;
}> = ({ delay = 0, duration = 20, children, style }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [delay, delay + duration], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return <div style={{ opacity, ...style }}>{children}</div>;
};

export const LineReveal: React.FC<{
  delay?: number;
  duration?: number;
  children: ReactNode;
  style?: CSSProperties;
}> = ({ delay = 0, duration = 26, children, style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [delay, delay + duration], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div style={{ overflow: "hidden", paddingBottom: 10, ...style }}>
      <div style={{ translate: `0px ${(1 - p) * 108}%` }}>{children}</div>
    </div>
  );
};

export const Rule: React.FC<{
  width: number | string;
  delay?: number;
  duration?: number;
  color?: string;
  thickness?: number;
  style?: CSSProperties;
}> = ({
  width,
  delay = 0,
  duration = 26,
  color = C.cobalt,
  thickness = 2,
  style,
}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [delay, delay + duration], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        width: typeof width === "number" ? width * p : width,
        height: thickness,
        backgroundColor: color,
        scale: typeof width === "number" ? `1 1` : `1 1`,
        transformOrigin: "left center",
        ...style,
      }}
    />
  );
};

export const Kicker: React.FC<{
  index: string;
  label: string;
  dark?: boolean;
  accent?: string;
  style?: CSSProperties;
}> = ({ index, label, dark = false, accent = C.cobalt, style }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 14,
      fontFamily: FONT_MONO,
      fontSize: 14,
      letterSpacing: 3.4,
      textTransform: "uppercase",
      color: dark ? C.darkMuted : C.muted,
      ...style,
    }}
  >
    <span
      style={{
        width: 9,
        height: 9,
        backgroundColor: accent,
        display: "inline-block",
      }}
    />
    <span>{index}</span>
    <span style={{ color: dark ? C.darkLine : C.lineStrong }}>—</span>
    <span style={{ color: dark ? C.darkInk : C.ink }}>{label}</span>
  </div>
);

export const PageMark: React.FC<{
  page: string;
  total?: string;
  dark?: boolean;
  style?: CSSProperties;
}> = ({ page, total = "05", dark = false, style }) => (
  <div
    style={{
      fontFamily: FONT_MONO,
      fontSize: 12,
      letterSpacing: 2.4,
      color: dark ? C.darkMuted : C.muted,
      ...style,
    }}
  >
    {page} / {total}
  </div>
);

export const TopMark: React.FC<{
  dark?: boolean;
  label?: string;
  style?: CSSProperties;
}> = ({ dark = false, label = "Niko AI · Tanıtım", style }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 14,
      fontFamily: FONT_MONO,
      fontSize: 13,
      letterSpacing: 2.6,
      textTransform: "uppercase",
      color: dark ? C.darkMuted : C.muted,
      ...style,
    }}
  >
    <div
      style={{
        width: 34,
        height: 34,
        border: `1px solid ${dark ? C.darkLine : C.lineStrong}`,
        borderRadius: 6,
        display: "grid",
        placeItems: "center",
        color: dark ? C.darkInk : C.ink,
        fontFamily: FONT_UI,
        fontWeight: 700,
        fontSize: 19,
        letterSpacing: 0,
      }}
    >
      N
    </div>
    <span>{label}</span>
  </div>
);

export const SceneCurtain: React.FC<{
  color?: string;
  line?: string;
  duration?: number;
}> = ({ color = C.paper, line = C.cobalt, duration = 13 }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, duration], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  if (p >= 1) return null;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 60 }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: color,
          translate: `0px ${-112 * p}%`,
          borderBottom: `${3 * (1 - p) + 1}px solid ${line}`,
        }}
      />
    </AbsoluteFill>
  );
};

const CHROME = 36;

export const BrowserFrame: React.FC<{
  src: string;
  width: number;
  dark?: boolean;
  style?: CSSProperties;
  chrome?: boolean;
}> = ({ src, width, dark = false, chrome = true, style }) => {
  const contentHeight = width / 1.6;

  return (
    <div
      style={{
        width,
        borderRadius: 14,
        overflow: "hidden",
        border: `1px solid ${dark ? C.darkLine : C.line}`,
        backgroundColor: dark ? C.dark2 : C.surface,
        boxShadow: dark
          ? "0 34px 80px rgba(0,0,0,0.5)"
          : `0 34px 80px ${rgba(C.ink, 0.17)}, 0 2px 0 ${rgba(C.ink, 0.04)}`,
        ...style,
      }}
    >
      {chrome ? (
        <div
          style={{
            height: CHROME,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 14px",
            backgroundColor: dark ? C.dark2 : C.paper2,
            borderBottom: `1px solid ${dark ? C.darkLine : C.line}`,
          }}
        >
          <div style={{ display: "flex", gap: 6 }}>
            {["#c98d80", "#cdb47f", "#8fae97"].map((dot) => (
              <span
                key={dot}
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: dot,
                  opacity: dark ? 0.55 : 0.75,
                }}
              />
            ))}
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11,
                letterSpacing: 0.4,
                color: dark ? C.darkMuted : C.muted,
                border: `1px solid ${dark ? C.darkLine : C.line}`,
                backgroundColor: dark ? C.darkSurface : C.surface,
                borderRadius: 5,
                padding: "4px 16px",
              }}
            >
              niko-with-gemini.vercel.app
            </div>
          </div>
          <div style={{ width: 38 }} />
        </div>
      ) : null}

      <Img
        src={staticFile(src)}
        style={{
          display: "block",
          width,
          height: contentHeight,
          objectFit: "cover",
        }}
      />
    </div>
  );
};

export const PhoneFrame: React.FC<{
  src: string;
  width: number;
  style?: CSSProperties;
  dark?: boolean;
}> = ({ src, width, dark = false, style }) => {
  const bezel = Math.max(7, width * 0.028);
  const height = width * (844 / 390);

  return (
    <div
      style={{
        width,
        height,
        borderRadius: width * 0.14,
        padding: bezel,
        backgroundColor: dark ? "#0b0d10" : "#16181c",
        boxShadow: `0 34px 70px ${rgba(C.ink, 0.32)}, 0 4px 12px ${rgba(
          C.ink,
          0.16,
        )}`,
        border: `1px solid ${rgba("#ffffff", 0.14)}`,
        ...style,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: width * 0.11,
          overflow: "hidden",
          backgroundColor: dark ? C.dark : C.surface,
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </div>
    </div>
  );
};

export const Monogram: React.FC<{
  size: number;
  dark?: boolean;
  filled?: boolean;
  style?: CSSProperties;
}> = ({ size, dark = false, filled = false, style }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size * 0.1,
      border: `1.5px solid ${
        filled ? "transparent" : dark ? C.darkLine : C.lineStrong
      }`,
      backgroundColor: filled ? C.cobalt : "transparent",
      color: filled ? "#ffffff" : dark ? C.darkInk : C.ink,
      display: "grid",
      placeItems: "center",
      fontFamily: FONT_UI,
      fontWeight: 700,
      fontSize: size * 0.52,
      letterSpacing: -1,
      ...style,
    }}
  >
    N
  </div>
);

export const Stamp: React.FC<{
  children: ReactNode;
  color?: string;
  rotate?: number;
  style?: CSSProperties;
}> = ({ children, color = C.cobalt, rotate = 3, style }) => (
  <div
    style={{
      display: "inline-block",
      border: `1.5px solid ${color}`,
      color,
      padding: "10px 16px",
      fontFamily: FONT_MONO,
      fontSize: 11,
      lineHeight: 1.5,
      letterSpacing: 2.4,
      textTransform: "uppercase",
      rotate: `${rotate}deg`,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Annotation: React.FC<{
  label: string;
  note?: string;
  dark?: boolean;
  color?: string;
  width?: number;
  style?: CSSProperties;
}> = ({ label, note, dark = false, color = C.cobalt, width = 120, style }) => (
  <div style={{ ...style }}>
    <div
      style={{
        width,
        height: 1.5,
        backgroundColor: color,
        marginBottom: 9,
      }}
    />
    <div
      style={{
        fontFamily: FONT_MONO,
        fontSize: 12,
        letterSpacing: 2,
        textTransform: "uppercase",
        color: dark ? C.darkInk : C.ink,
      }}
    >
      {label}
    </div>
    {note ? (
      <div
        style={{
          marginTop: 4,
          fontFamily: FONT_UI,
          fontSize: 15,
          color: dark ? C.darkMuted : C.muted,
          maxWidth: 240,
          lineHeight: 1.35,
        }}
      >
        {note}
      </div>
    ) : null}
  </div>
);

export const SoftPage: React.FC<{
  children: ReactNode;
  dark?: boolean;
}> = ({ children, dark = false }) => (
  <AbsoluteFill
    style={{
      fontFamily: FONT_UI,
      color: dark ? C.darkInk : C.ink,
    }}
  >
    {children}
    <Grain dark={dark} opacity={0.05} />
  </AbsoluteFill>
);

export const Read: React.FC<{
  children: ReactNode;
  style?: CSSProperties;
}> = ({ children, style }) => (
  <span
    style={{
      fontFamily: FONT_READ,
      ...style,
    }}
  >
    {children}
  </span>
);

export const Italic: React.FC<{
  children: ReactNode;
  style?: CSSProperties;
}> = ({ children, style }) => (
  <span
    style={{
      fontFamily: FONT_READ_ITALIC,
      fontStyle: "italic",
      ...style,
    }}
  >
    {children}
  </span>
);
