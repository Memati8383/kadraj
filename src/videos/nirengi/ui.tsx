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
import { C, FONT_DISPLAY, FONT_MONO, rgba } from "./theme";

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

/* ------------------------------------------------------------------ */
/* Zemin                                                              */
/* ------------------------------------------------------------------ */

const topoPath = (cx: number, cy: number, base: number, phase: number) => {
  const points: string[] = [];
  for (let index = 0; index <= 200; index++) {
    const angle = (index / 200) * Math.PI * 2;
    const radius =
      base *
      (1 +
        0.1 * Math.sin(angle * 3 + phase) +
        0.045 * Math.sin(angle * 5 + phase * 1.7) +
        0.02 * Math.sin(angle * 7 + phase * 2.3));
    const x = cx + Math.cos(angle) * radius * 1.55;
    const y = cy + Math.sin(angle) * radius * 0.82;
    points.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M ${points.join(" L ")} Z`;
};

const TOPO = Array.from({ length: 9 }, (_, index) =>
  topoPath(980, 520, 120 + index * 92, index * 0.55),
);

export const Topo: React.FC<{
  progress?: number;
  opacity?: number;
  color?: string;
  style?: CSSProperties;
}> = ({ progress = 1, opacity = 0.16, color = C.accent, style }) => (
  <svg
    viewBox="0 0 1920 1080"
    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", ...style }}
  >
    {TOPO.map((path, index) => {
      const local = interpolate(progress, [0, 1], [0, 1], clamp);
      return (
        <path
          key={path}
          d={path}
          fill="none"
          stroke={color}
          strokeWidth={1}
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={1 - Math.max(0, local - index * 0.055)}
          opacity={opacity * (1 - index * 0.07)}
        />
      );
    })}
  </svg>
);

export const Grid: React.FC<{ opacity?: number }> = ({ opacity = 0.045 }) => (
  <AbsoluteFill
    style={{
      opacity,
      backgroundImage: `linear-gradient(${rgba(C.accent, 0.55)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(
        C.accent,
        0.55,
      )} 1px, transparent 1px)`,
      backgroundSize: "120px 120px",
      maskImage: "radial-gradient(ellipse at center, black 20%, transparent 78%)",
    }}
  />
);

export const Grain: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <Img
      src={staticFile("projects/nirengi/textures/grain.png")}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        opacity: 0.055,
        mixBlendMode: "overlay",
      }}
    />
  </AbsoluteFill>
);

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.72 }) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at center, transparent 42%, ${rgba("#000000", strength)} 100%)`,
      pointerEvents: "none",
    }}
  />
);

export const Glow: React.FC<{
  x?: string;
  y?: string;
  size?: number;
  color?: string;
  opacity?: number;
}> = ({ x = "50%", y = "50%", size = 900, color = C.accent, opacity = 0.16 }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: size,
      height: size,
      translate: "-50% -50%",
      borderRadius: "50%",
      background: `radial-gradient(circle, ${rgba(color, opacity)} 0%, transparent 66%)`,
      filter: "blur(20px)",
      pointerEvents: "none",
    }}
  />
);

export const FrameCorners: React.FC<{ inset?: number; color?: string }> = ({
  inset = 58,
  color = C.lineStrong,
}) => {
  const corners: CSSProperties[] = [
    { left: inset, top: inset, borderLeft: `1px solid ${color}`, borderTop: `1px solid ${color}` },
    { right: inset, top: inset, borderRight: `1px solid ${color}`, borderTop: `1px solid ${color}` },
    { left: inset, bottom: inset, borderLeft: `1px solid ${color}`, borderBottom: `1px solid ${color}` },
    { right: inset, bottom: inset, borderRight: `1px solid ${color}`, borderBottom: `1px solid ${color}` },
  ];
  return (
    <>
      {corners.map((corner, index) => (
        <div key={index} style={{ position: "absolute", width: 26, height: 26, ...corner }} />
      ))}
    </>
  );
};

/* ------------------------------------------------------------------ */
/* Marka                                                              */
/* ------------------------------------------------------------------ */

export const BrandMark: React.FC<{ size?: number; style?: CSSProperties }> = ({
  size = 96,
  style,
}) => (
  <Img
    src={staticFile("projects/nirengi/brand/app-icon-256.png")}
    style={{
      width: size,
      height: size,
      display: "block",
      filter: `drop-shadow(0 ${Math.round(size * 0.16)}px ${Math.round(size * 0.5)}px ${rgba(
        C.accent,
        0.3,
      )})`,
      ...style,
    }}
  />
);

/* ------------------------------------------------------------------ */
/* Hareket                                                            */
/* ------------------------------------------------------------------ */

export const Rise: React.FC<{
  children: ReactNode;
  delay?: number;
  distance?: number;
  duration?: number;
  style?: CSSProperties;
}> = ({ children, delay = 0, distance = 26, duration = 22, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const value = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 22, mass: 0.7, stiffness: 118 },
    durationInFrames: duration,
  });
  return (
    <div
      style={{
        opacity: value,
        transform: `translateY(${(1 - value) * distance}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const Fade: React.FC<{
  children: ReactNode;
  delay?: number;
  duration?: number;
  style?: CSSProperties;
}> = ({ children, delay = 0, duration = 18, style }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [delay, delay + duration], [0, 1], clamp);
  return <div style={{ opacity, ...style }}>{children}</div>;
};

export const Kicker: React.FC<{
  children: ReactNode;
  color?: string;
  style?: CSSProperties;
}> = ({ children, color = C.accent, style }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 14,
      fontFamily: FONT_MONO,
      fontSize: 13,
      fontWeight: 500,
      letterSpacing: 4.2,
      textTransform: "uppercase",
      color,
      ...style,
    }}
  >
    <span style={{ width: 30, height: 1, backgroundColor: color, opacity: 0.7 }} />
    {children}
  </div>
);

export const Rule: React.FC<{
  width: number;
  delay?: number;
  color?: string;
  thickness?: number;
}> = ({ width, delay = 0, color = C.lineStrong, thickness = 1 }) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [delay, delay + 26], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  return (
    <div
      style={{
        width,
        height: thickness,
        backgroundColor: color,
        transform: `scaleX(${scale})`,
        transformOrigin: "left center",
      }}
    />
  );
};

export const Counter: React.FC<{
  value: number;
  start?: number;
  duration?: number;
  suffix?: string;
  style?: CSSProperties;
}> = ({ value, start = 0, duration = 34, suffix = "", style }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [start, start + duration], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const current = Math.round(value * progress);
  return (
    <span style={style}>
      {current.toLocaleString("tr-TR", { maximumFractionDigits: 0 })}
      {suffix}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Görsel araçları                                                    */
/* ------------------------------------------------------------------ */

export type Camera = { scale: number; x: number; y: number };

export const CameraImage: React.FC<{
  src: string;
  from: Camera;
  to: Camera;
  easing?: (value: number) => number;
  style?: CSSProperties;
  children?: ReactNode;
}> = ({ src, from, to, easing = Easing.inOut(Easing.cubic), style, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    ...clamp,
    easing,
  });
  const scale = interpolate(progress, [0, 1], [from.scale, to.scale]);
  const x = interpolate(progress, [0, 1], [from.x, to.x]);
  const y = interpolate(progress, [0, 1], [from.y, to.y]);

  return (
    <AbsoluteFill style={{ overflow: "hidden", ...style }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
          transformOrigin: "center center",
        }}
      >
        <Img
          src={staticFile(src)}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
        />
        {children}
      </div>
    </AbsoluteFill>
  );
};

export const Scrim: React.FC<{
  side?: "left" | "right" | "bottom" | "top";
  strength?: number;
  size?: string;
}> = ({ side = "left", strength = 0.92, size = "56%" }) => {
  const direction =
    side === "left"
      ? "90deg"
      : side === "right"
        ? "270deg"
        : side === "top"
          ? "180deg"
          : "0deg";
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${direction}, ${rgba("#04080f", strength)} 0%, ${rgba(
          "#04080f",
          strength * 0.62,
        )} 36%, transparent ${size})`,
        pointerEvents: "none",
      }}
    />
  );
};

export const ScanLine: React.FC<{
  start?: number;
  travel?: number;
  opacity?: number;
  color?: string;
}> = ({ start = 10, travel = 190, opacity = 0.34, color = C.cyan }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [start, start + travel], [0, 1], clamp);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: interpolate(progress, [0, 1], [-80, 1160]),
        height: 2,
        background: `linear-gradient(90deg, transparent, ${rgba(color, 0.5)} 18%, ${rgba(
          color,
          0.9,
        )} 50%, ${rgba(color, 0.5)} 82%, transparent)`,
        boxShadow: `0 0 28px ${rgba(color, 0.35)}`,
        opacity: interpolate(progress, [0, 0.08, 0.9, 1], [0, opacity, opacity, 0], clamp),
        pointerEvents: "none",
      }}
    />
  );
};

export const PulseRing: React.FC<{
  x: number;
  y: number;
  size?: number;
  color?: string;
  delay?: number;
}> = ({ x, y, size = 88, color = C.amber, delay = 0 }) => {
  const frame = useCurrentFrame();
  const local = Math.max(0, frame - delay);
  const pulse = (local % 52) / 52;
  const scale = interpolate(pulse, [0, 1], [0.55, 1.5]);
  const opacity = interpolate(pulse, [0, 0.2, 1], [0, 0.8, 0], clamp);
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          width: size,
          height: size,
          translate: "-50% -50%",
          borderRadius: "50%",
          border: `1.5px solid ${rgba(color, opacity)}`,
          transform: `scale(${scale})`,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          width: 12,
          height: 12,
          translate: "-50% -50%",
          borderRadius: "50%",
          backgroundColor: color,
          boxShadow: `0 0 22px ${rgba(color, 0.9)}`,
          pointerEvents: "none",
        }}
      />
    </>
  );
};

export const FocusRect: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  delay?: number;
  radius?: number;
}> = ({ x, y, width, height, color = C.accent, delay = 0, radius = 10 }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [delay, delay + 16], [0, 1], clamp);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        height,
        borderRadius: radius,
        border: `1.5px solid ${rgba(color, 0.8 * progress)}`,
        boxShadow: `0 0 0 6px ${rgba(color, 0.1 * progress)}, 0 0 42px ${rgba(color, 0.18 * progress)}`,
        opacity: progress,
        pointerEvents: "none",
      }}
    />
  );
};

export const StatCard: React.FC<{
  label: string;
  value: ReactNode;
  suffix?: string;
  delay?: number;
  accent?: string;
  width?: number;
}> = ({ label, value, suffix, delay = 0, accent = C.accent, width = 300 }) => (
  <Rise delay={delay} distance={16}>
    <div
      style={{
        width,
        padding: "18px 22px 17px",
        borderRadius: 14,
        border: `1px solid ${rgba(C.accent, 0.16)}`,
        borderLeft: `2px solid ${rgba(accent, 0.82)}`,
        background: `linear-gradient(135deg, ${rgba("#0b1526", 0.92)}, ${rgba("#070d18", 0.86)})`,
        boxShadow: `0 18px 50px ${rgba("#000000", 0.34)}`,
        backdropFilter: "blur(12px)",
      }}
    >
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 11,
          letterSpacing: 2.6,
          textTransform: "uppercase",
          color: C.muted,
        }}
      >
        {label}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 7,
          marginTop: 7,
          fontFamily: FONT_DISPLAY,
          fontSize: 39,
          fontWeight: 600,
          lineHeight: 1,
          color: C.ink,
          letterSpacing: -0.6,
        }}
      >
        {value}
        {suffix ? (
          <span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 400, color: C.muted }}>
            {suffix}
          </span>
        ) : null}
      </div>
    </div>
  </Rise>
);

export const ToggleSwitch: React.FC<{ on: number; style?: CSSProperties }> = ({ on, style }) => (
  <div
    style={{
      width: 108,
      height: 52,
      borderRadius: 30,
      border: `1px solid ${rgba(C.accent, 0.36)}`,
      backgroundColor: `rgba(${on > 0.5 ? "122,162,255" : "10,20,36"}, 0.5)`,
      display: "flex",
      alignItems: "center",
      padding: 5,
      justifyContent: on > 0.5 ? "flex-end" : "flex-start",
      boxShadow: `inset 0 1px 0 ${rgba("#ffffff", 0.08)}`,
      ...style,
    }}
  >
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: "50%",
        backgroundColor: on > 0.5 ? C.accent : C.ink2,
        boxShadow: `0 6px 18px ${rgba("#000000", 0.4)}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke={on > 0.5 ? "#07101f" : C.bg} strokeWidth={2}>
        {on > 0.5 ? (
          <circle cx="12" cy="12" r="4" />
        ) : (
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
        )}
      </svg>
    </div>
  </div>
);

export const Chrome: React.FC<{ children: ReactNode; color?: string }> = ({
  children,
  color = C.accent,
}) => (
  <div
    style={{
      fontFamily: FONT_MONO,
      fontSize: 11,
      letterSpacing: 2.6,
      textTransform: "uppercase",
      color: rgba(color, 0.7),
    }}
  >
    {children}
  </div>
);
