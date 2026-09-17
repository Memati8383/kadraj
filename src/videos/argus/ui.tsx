import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties, ReactNode } from "react";
import { useId } from "react";
import {
  C,
  FONT_DISPLAY,
  FONT_MONO,
  rgba,
} from "./theme";

const NOISE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.92' numOctaves='2' stitchTiles='stitch'/></filter><rect width='260' height='260' filter='url(%23n)' opacity='0.62'/></svg>";

export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.05 }) => (
  <AbsoluteFill
    style={{
      // eslint-disable-next-line @remotion/no-background-image -- embedded data URI, no network load
      backgroundImage: `url("${NOISE}")`,
      backgroundRepeat: "repeat",
      opacity,
      mixBlendMode: "overlay",
      pointerEvents: "none",
    }}
  />
);

export const Scanlines: React.FC<{ opacity?: number; band?: boolean }> = ({
  opacity = 0.26,
  band = true,
}) => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(0,0,0,0.55) 0px, rgba(0,0,0,0.55) 1px, transparent 1px, transparent 4px)",
          opacity,
        }}
      />
      {band ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: `${((frame * 0.9) % 140) - 20}%`,
            height: 160,
            background: `linear-gradient(180deg, transparent, ${rgba(
              C.green,
              0.055,
            )} 45%, transparent)`,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.9 }) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse 72% 66% at 50% 46%, transparent 24%, ${rgba(
        "#000000",
        strength * 0.55,
      )} 78%, ${rgba("#000000", strength)} 100%)`,
      pointerEvents: "none",
    }}
  />
);

export const Backdrop: React.FC<{
  grid?: boolean;
  glow?: "green" | "cyan" | "amber" | "red";
  glowY?: number;
  children?: ReactNode;
}> = ({ grid = true, glow = "green", glowY = 46, children }) => {
  const frame = useCurrentFrame();
  const glowColor =
    glow === "cyan" ? C.cyan : glow === "amber" ? C.amber : glow === "red" ? C.red : C.green;
  const pulse = 0.9 + Math.sin(frame / 42) * 0.1;

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, fontFamily: FONT_DISPLAY }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(1000px 620px at 50% ${glowY}%, ${rgba(
            glowColor,
            0.16 * pulse,
          )}, transparent 66%), radial-gradient(800px 500px at 14% 94%, ${rgba(
            C.cyan,
            0.07,
          )}, transparent 70%)`,
        }}
      />
      {grid ? (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${rgba(
              C.ink,
              0.045,
            )} 1px, transparent 1px), linear-gradient(90deg, ${rgba(
              C.ink,
              0.045,
            )} 1px, transparent 1px)`,
            backgroundSize: "72px 72px",
            translate: `${-frame * 0.08}px ${-frame * 0.05}px`,
            maskImage:
              "radial-gradient(ellipse 84% 76% at 50% 48%, black 8%, transparent 82%)",
          }}
        />
      ) : null}
      {children}
      <Vignette />
      <Grain />
    </AbsoluteFill>
  );
};

export const CornerFrame: React.FC<{ inset?: number; color?: string; size?: number }> = ({
  inset = 34,
  color = rgba(C.green, 0.38),
  size = 30,
}) => {
  const corners = [
    { top: inset, left: inset, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}` },
    { top: inset, right: inset, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}` },
    { bottom: inset, left: inset, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}` },
    { bottom: inset, right: inset, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}` },
  ];

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {corners.map((style, index) => (
        <div
          key={index}
          style={{ position: "absolute", width: size, height: size, ...style }}
        />
      ))}
    </AbsoluteFill>
  );
};

export const TopHud: React.FC<{
  scene: string;
  right?: string;
  dark?: boolean;
}> = ({ scene, right = "SYS.ONLINE", dark = false }) => {
  const frame = useCurrentFrame();

  return (
    <div
      style={{
        position: "absolute",
        top: 52,
        left: 68,
        right: 68,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        fontFamily: FONT_MONO,
        fontSize: 13,
        letterSpacing: 3,
        textTransform: "uppercase",
        color: dark ? C.muted : C.muted,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: C.green,
            boxShadow: `0 0 12px ${C.greenGlow}`,
            opacity: 0.5 + Math.sin(frame / 8) * 0.5,
          }}
        />
        <span>ARGUS / RECON SUITE</span>
        <span style={{ color: C.faint }}>—</span>
        <span style={{ color: C.ink2 }}>{scene}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <span>{right}</span>
        <span style={{ color: C.green }}>v1.0.0</span>
      </div>
    </div>
  );
};

const TICKS = Array.from({ length: 144 }, (_, index) => index);

export const Eye: React.FC<{
  size: number;
  open: number;
  glow?: number;
  spin?: number;
  pulse?: number;
  style?: CSSProperties;
}> = ({ size, open, glow = 1, spin = 0.35, pulse = 0, style }) => {
  const frame = useCurrentFrame();
  const id = useId().replace(/:/g, "");
  const rotation = frame * spin;
  const counter = -frame * spin * 1.7;
  const pupil = 46 + pulse * 9 + Math.sin(frame / 11) * 2;
  const clipped = Math.max(0.001, open);

  return (
    <div style={{ width: size, height: size, position: "relative", ...style }}>
      <div
        style={{
          position: "absolute",
          inset: "8%",
          borderRadius: "50%",
          background: `radial-gradient(circle, ${rgba(
            C.green,
            0.28 * glow,
          )} 0%, ${rgba(C.green, 0.1 * glow)} 42%, transparent 68%)`,
          filter: "blur(26px)",
          opacity: open,
        }}
      />
      <svg
        width={size}
        height={size}
        viewBox="0 0 640 640"
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <defs>
          <radialGradient id={`iris-${id}`} cx="50%" cy="46%" r="58%">
            <stop offset="0%" stopColor="#d8fff0" stopOpacity="0.95" />
            <stop offset="16%" stopColor={C.green} stopOpacity="0.85" />
            <stop offset="52%" stopColor="#1d8f68" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#06120e" stopOpacity="0.95" />
          </radialGradient>
          <radialGradient id={`pupil-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#020604" />
            <stop offset="78%" stopColor="#04100b" />
            <stop offset="100%" stopColor="#0a2a1e" />
          </radialGradient>
          <clipPath id={`lens-${id}`}>
            <path
              d="M 20 320 Q 320 22 620 320 Q 320 618 20 320 Z"
              transform={`translate(320 320) scale(1 ${clipped}) translate(-320 -320)`}
            />
          </clipPath>
        </defs>

        <g clipPath={`url(#lens-${id})`}>
          <circle cx="320" cy="320" r="248" fill={`url(#iris-${id})`} opacity="0.2" />
          <circle
            cx="320"
            cy="320"
            r="236"
            fill="none"
            stroke={C.green}
            strokeWidth="1"
            strokeDasharray="1 7"
            opacity={0.5}
            transform={`rotate(${rotation} 320 320)`}
          />
          <circle
            cx="320"
            cy="320"
            r="204"
            fill="none"
            stroke={C.green}
            strokeWidth="1.4"
            strokeDasharray="42 26 8 26"
            opacity={0.55}
            transform={`rotate(${counter} 320 320)`}
          />
          <circle cx="320" cy="320" r="190" fill={`url(#iris-${id})`} />

          <g transform={`rotate(${rotation} 320 320)`}>
            {TICKS.map((tick) => {
              const angle = (tick / TICKS.length) * Math.PI * 2;
              const long = tick % 6 === 0;
              const inner = long ? 160 : 170;
              const outer = long ? 190 : 184;
              return (
                <line
                  key={tick}
                  x1={320 + Math.cos(angle) * inner}
                  y1={320 + Math.sin(angle) * inner}
                  x2={320 + Math.cos(angle) * outer}
                  y2={320 + Math.sin(angle) * outer}
                  stroke={C.green}
                  strokeWidth={long ? 2 : 1}
                  opacity={long ? 0.9 : 0.42}
                />
              );
            })}
          </g>

          <circle
            cx="320"
            cy="320"
            r="156"
            fill="none"
            stroke={rgba(C.ink, 0.22)}
            strokeWidth="8"
          />
          <circle
            cx="320"
            cy="320"
            r={pupil + 22}
            fill="none"
            stroke={C.ink}
            strokeWidth="1.5"
            strokeDasharray="4 10"
            opacity="0.5"
          />
          <circle cx="320" cy="320" r={pupil} fill={`url(#pupil-${id})`} />
          <circle
            cx="320"
            cy="320"
            r={pupil - 10}
            fill="none"
            stroke={rgba(C.green, 0.35)}
            strokeWidth="1"
          />

          <g transform={`rotate(${rotation * 2.4} 320 320)`}>
            <path
              d="M 320 320 L 320 96 A 224 224 0 0 1 470 152 Z"
              fill={rgba(C.green, 0.12)}
            />
            <line
              x1="320"
              y1="320"
              x2="320"
              y2="96"
              stroke={C.green}
              strokeWidth="1.5"
              opacity="0.75"
            />
          </g>

          <circle cx="278" cy="272" r="16" fill={rgba(C.white, 0.65)} />
          <circle cx="352" cy="300" r="7" fill={rgba(C.white, 0.32)} />
        </g>

        <path
          d="M 20 320 Q 320 22 620 320 Q 320 618 20 320 Z"
          fill="none"
          stroke={rgba(C.green, 0.6)}
          strokeWidth="1.6"
          transform={`translate(320 320) scale(1 ${clipped}) translate(-320 -320)`}
        />
        <path
          d="M 58 320 Q 320 58 582 320"
          fill="none"
          stroke={rgba(C.ink, 0.24)}
          strokeWidth="1"
          transform={`translate(320 320) scale(1 ${clipped}) translate(-320 -320)`}
        />
      </svg>
    </div>
  );
};

export const Kicker: React.FC<{
  index: string;
  label: string;
  color?: string;
  style?: CSSProperties;
}> = ({ index, label, color = C.green, style }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 14,
      fontFamily: FONT_MONO,
      fontSize: 13,
      letterSpacing: 3.2,
      textTransform: "uppercase",
      color: C.muted,
      ...style,
    }}
  >
    <span style={{ width: 9, height: 9, backgroundColor: color, display: "inline-block" }} />
    <span>{index}</span>
    <span style={{ color: C.faint }}>—</span>
    <span style={{ color: C.ink2 }}>{label}</span>
  </div>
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
    config: { damping: 200, mass: 0.72, stiffness: 110 },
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
}> = ({ delay = 0, duration = 28, children, style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [delay, delay + duration], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div style={{ overflow: "hidden", paddingBottom: 8, ...style }}>
      <div style={{ translate: `0px ${(1 - p) * 110}%` }}>{children}</div>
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
  color = C.green,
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
        transformOrigin: "left center",
        ...style,
      }}
    />
  );
};

export const Typing: React.FC<{
  text: string;
  start: number;
  cps?: number;
  style?: CSSProperties;
  cursor?: boolean;
  cursorColor?: string;
}> = ({ text, start, cps = 34, style, cursor = true, cursorColor = C.green }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const count = Math.min(
    text.length,
    Math.max(0, Math.floor(((frame - start) / fps) * cps)),
  );
  const typing = frame >= start && count < text.length;
  const blink = Math.floor(frame / 9) % 2 === 0;

  return (
    <span style={{ ...style }}>
      {text.slice(0, count)}
      {cursor && (typing || blink) ? (
        <span style={{ color: cursorColor, opacity: typing ? 1 : 0.8 }}>▌</span>
      ) : null}
    </span>
  );
};

export const Terminal: React.FC<{
  title: string;
  width: number | string;
  height?: number;
  children: ReactNode;
  style?: CSSProperties;
  right?: string;
  active?: boolean;
}> = ({ title, width, height, children, style, right = "argus — 1.0.0", active = true }) => {
  const frame = useCurrentFrame();

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 12,
        overflow: "hidden",
        border: `1px solid ${rgba(C.green, 0.22)}`,
        backgroundColor: rgba(C.panel, 0.96),
        boxShadow: `0 40px 120px ${rgba("#000000", 0.55)}, 0 0 0 1px ${rgba(
          C.green,
          0.04,
        )} inset, 0 0 70px ${rgba(C.green, active ? 0.07 : 0.02)}`,
        ...style,
      }}
    >
      <div
        style={{
          height: 46,
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "0 18px",
          backgroundColor: rgba(C.panel2, 0.96),
          borderBottom: `1px solid ${rgba(C.green, 0.12)}`,
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          {[C.red, C.amber, C.green].map((color) => (
            <span
              key={color}
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: color,
                opacity: 0.75,
              }}
            />
          ))}
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            justifyContent: "center",
            fontFamily: FONT_MONO,
            fontSize: 13,
            letterSpacing: 1.2,
            color: C.muted,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: 1.6,
            color: C.muted,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: active ? C.green : C.amber,
              opacity: 0.5 + Math.sin(frame / 7) * 0.5,
            }}
          />
          {right}
        </div>
      </div>
      {children}
    </div>
  );
};

export const StreamLine: React.FC<{
  delay: number;
  children: ReactNode;
  status?: "ok" | "warn" | "err" | "dot" | "none";
  indent?: number;
  size?: number;
  style?: CSSProperties;
}> = ({ delay, children, status = "dot", indent = 0, size = 21, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 200, mass: 0.5, stiffness: 140 },
    durationInFrames: 18,
  });
  const mark =
    status === "ok"
      ? "✓"
      : status === "warn"
        ? "!"
        : status === "err"
          ? "×"
          : status === "dot"
            ? "›"
            : "";
  const markColor =
    status === "ok"
      ? C.green
      : status === "warn"
        ? C.amber
        : status === "err"
          ? C.red
          : C.green;

  return (
    <div
      style={{
        display: "flex",
        gap: 12,
        alignItems: "baseline",
        opacity: p,
        translate: `${(1 - p) * -14}px 0px`,
        fontFamily: FONT_MONO,
        fontSize: size,
        lineHeight: 1.6,
        paddingLeft: indent,
        color: C.ink2,
        ...style,
      }}
    >
      <span style={{ color: markColor, width: 16, flexShrink: 0 }}>{mark}</span>
      <span style={{ flex: 1 }}>{children}</span>
    </div>
  );
};

export const Pill: React.FC<{
  children: ReactNode;
  color?: string;
  filled?: boolean;
  style?: CSSProperties;
}> = ({ children, color = C.green, filled = false, style }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
      border: `1px solid ${rgba(color, filled ? 0.4 : 0.32)}`,
      backgroundColor: filled ? rgba(color, 0.14) : "transparent",
      color: filled ? color : C.ink2,
      padding: "7px 12px",
      borderRadius: 4,
      fontFamily: FONT_MONO,
      fontSize: 12,
      letterSpacing: 1.6,
      textTransform: "uppercase",
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    <span style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
    {children}
  </span>
);

export const Counter: React.FC<{
  to: number;
  start: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  style?: CSSProperties;
}> = ({ to, start, duration = 26, suffix = "", prefix = "", style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [start, start + duration], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const value = Math.round(to * p);

  return (
    <span style={{ ...style }}>
      {prefix}
      {value.toString()}
      {suffix}
    </span>
  );
};

export const GithubIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 40,
  color = C.ink,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M12 .5C5.73.5.5 5.74.5 12.02c0 5.09 3.29 9.4 7.86 10.93.58.1.79-.25.79-.56v-2.17c-3.2.7-3.88-1.36-3.88-1.36-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.2 1.77 1.2 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.7 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.43-2.7 5.4-5.26 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56a11.53 11.53 0 0 0 7.85-10.93C23.5 5.74 18.27.5 12 .5Z" />
  </svg>
);

export const InstagramIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 40,
  color = C.ink,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="1.8"
    strokeLinecap="round"
  >
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.4" />
    <circle cx="12" cy="12" r="4.4" />
    <circle cx="17.6" cy="6.4" r="1.15" fill={color} stroke="none" />
  </svg>
);

export const ModuleIcon: React.FC<{
  name:
    | "osint"
    | "accounts"
    | "webscan"
    | "utils"
    | "proxies"
    | "sysrecon"
    | "settings"
    | "kali";
  size?: number;
  color?: string;
}> = ({ name, size = 30, color = C.green }) => {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 32 32",
    fill: "none",
    stroke: color,
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "osint":
      return (
        <svg {...common}>
          <path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16Z" />
          <circle cx="16" cy="16" r="4.6" />
          <circle cx="16" cy="16" r="1.4" fill={color} stroke="none" />
        </svg>
      );
    case "accounts":
      return (
        <svg {...common}>
          <circle cx="16" cy="11" r="5.2" />
          <path d="M5.5 28c.8-5.4 5.2-8.2 10.5-8.2S25.7 22.6 26.5 28" />
          <path d="M23 5.2 24.4 8l3.1.4-2.3 2.1.6 3-2.8-1.5-2.7 1.5.5-3-2.2-2.1 3.1-.4Z" />
        </svg>
      );
    case "webscan":
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="12" />
          <circle cx="16" cy="16" r="7" />
          <path d="M16 4v6M16 22v6M4 16h6M22 16h6" />
          <circle cx="16" cy="16" r="1.4" fill={color} stroke="none" />
        </svg>
      );
    case "utils":
      return (
        <svg {...common}>
          <path d="m6 26 6.5-6.5" />
          <path d="M13 19.8 19.1 13.7a5.4 5.4 0 0 0 6.9-6.9l-3.2 3.2-2.8-.7-.7-2.8 3.2-3.2a5.4 5.4 0 0 0-6.9 6.9L9.5 16.3Z" />
          <path d="M5 21h5v5H5z" />
        </svg>
      );
    case "proxies":
      return (
        <svg {...common}>
          <circle cx="7" cy="16" r="3.2" />
          <circle cx="25" cy="7" r="3.2" />
          <circle cx="25" cy="25" r="3.2" />
          <path d="M10 15 22 8.4M10 17l12 6.6" />
          <path d="M14 11.6h5M14 20.4h5" strokeDasharray="2 3" />
        </svg>
      );
    case "sysrecon":
      return (
        <svg {...common}>
          <rect x="8" y="8" width="16" height="16" rx="2.5" />
          <rect x="13" y="13" width="6" height="6" rx="1" />
          <path d="M12 4v4M16 4v4M20 4v4M12 24v4M16 24v4M20 24v4M4 12h4M4 16h4M4 20h4M24 12h4M24 16h4M24 20h4" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <path d="M5 9h22M5 16h22M5 23h22" />
          <circle cx="11" cy="9" r="2.6" fill={C.panel} />
          <circle cx="21" cy="16" r="2.6" fill={C.panel} />
          <circle cx="14" cy="23" r="2.6" fill={C.panel} />
        </svg>
      );
    case "kali":
      return (
        <svg {...common}>
          <path d="M4 26 13 7l5 9 4-5 6 15Z" />
          <path d="M9 20h13" strokeDasharray="2 3" />
          <circle cx="13" cy="24" r="1.3" fill={color} stroke="none" />
        </svg>
      );
  }
};
