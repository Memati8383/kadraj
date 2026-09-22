import {
  AbsoluteFill,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { CSSProperties, ReactNode } from "react";
import { C, caveat, mono, rgba } from "./theme";

const NOISE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='220' height='220' filter='url(%23n)' opacity='0.55'/></svg>";

const STARS = new Array(90).fill(null).map((_, i) => ({
  left: (i * 83 + 7) % 100,
  top: (i * 47 + 31) % 100,
  size: 1 + ((i * 7) % 3) * 0.9,
  phase: (i * 1.37) % 6.28,
}));

export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.05 }) => {
  return (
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
};

export const Backdrop: React.FC<{ accent: string; seed?: number }> = ({
  accent,
  seed = 0,
}) => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: C.ink }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(1300px 900px at ${38 + 7 * Math.sin(frame / 110 + seed)}% ${30 + 6 * Math.cos(frame / 130 + seed)}%, ${rgba(accent, 0.17)}, transparent 62%), radial-gradient(1000px 800px at 88% 88%, rgba(24,82,150,0.18), transparent 66%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(140,230,245,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(140,230,245,0.055) 1px, transparent 1px)",
          backgroundSize: "96px 96px",
          maskImage:
            "radial-gradient(circle at 52% 48%, black 8%, transparent 70%)",
          translate: `${-frame * 0.22}px ${-frame * 0.14}px`,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 780,
          height: 780,
          left: 980 + 60 * Math.sin(frame / 95 + seed),
          top: -220 + 40 * Math.cos(frame / 120 + seed),
          borderRadius: "50%",
          background: `radial-gradient(circle, ${rgba(accent, 0.22)}, transparent 66%)`,
          filter: "blur(80px)",
          opacity: 0.75,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 640,
          height: 640,
          left: -180 + 50 * Math.cos(frame / 110 + seed),
          top: 620 + 40 * Math.sin(frame / 100 + seed),
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(58,120,220,0.22), transparent 66%)",
          filter: "blur(80px)",
          opacity: 0.7,
        }}
      />
      {STARS.map((star, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${star.left}%`,
            top: `${star.top}%`,
            width: star.size,
            height: star.size,
            borderRadius: "50%",
            backgroundColor: "rgba(195,250,255,0.9)",
            opacity: 0.12 + 0.4 * Math.abs(Math.sin(frame / 22 + star.phase)),
          }}
        />
      ))}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 48%, transparent 38%, rgba(0,0,0,0.6) 100%)",
        }}
      />
      <Grain />
    </AbsoluteFill>
  );
};

export const Mark: React.FC<{ size: number; opacity?: number }> = ({
  size,
  opacity = 1,
}) => {
  return (
    <Img
      name="Erlik emblem"
      src={staticFile("projects/erlik/brand/mark.png")}
      style={{
        width: size,
        height: size,
        opacity,
        filter:
          "drop-shadow(0 0 34px rgba(90,240,230,0.4)) drop-shadow(0 0 6px rgba(255,255,255,0.35))",
      }}
    />
  );
};

export const Kicker: React.FC<{
  index: string;
  label: string;
  accent?: string;
  style?: CSSProperties;
}> = ({ index, label, accent = C.cyan, style }) => {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        fontFamily: mono.fontFamily,
        fontSize: 20,
        letterSpacing: 5,
        color: accent,
        ...style,
      }}
    >
      <span style={{ color: "rgba(200,235,235,0.45)" }}>{index}</span>
      <span
        style={{
          width: 58,
          height: 1,
          backgroundColor: accent,
          opacity: 0.8,
        }}
      />
      <span style={{ color: "rgba(225,248,246,0.88)" }}>{label}</span>
    </div>
  );
};

const ASPECT = 1060 / 664;

export const Shot: React.FC<{
  src: string;
  width: number;
  address?: string;
  style?: CSSProperties;
  children?: ReactNode;
  dim?: boolean;
}> = ({ src, width, address = "127.0.0.1:18445", style, children, dim }) => {
  const height = width / ASPECT + 42;
  return (
    <div
      style={{
        position: "absolute",
        width,
        height,
        borderRadius: 18,
        overflow: "hidden",
        border: "1px solid rgba(120,225,235,0.24)",
        backgroundColor: "#04090F",
        boxShadow:
          "0 60px 160px rgba(0,0,0,0.78), 0 0 90px rgba(58,220,225,0.10), inset 0 0 0 1px rgba(255,255,255,0.02)",
        ...style,
      }}
    >
      <div
        style={{
          height: 42,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "0 16px",
          backgroundColor: "#071018",
          borderBottom: "1px solid rgba(120,220,230,0.12)",
        }}
      >
        {[C.red, C.amber, C.green].map((color, i) => (
          <div
            key={i}
            style={{
              width: 9,
              height: 9,
              borderRadius: "50%",
              backgroundColor: color,
              opacity: 0.55,
            }}
          />
        ))}
        <div
          style={{
            marginLeft: 14,
            flex: 1,
            height: 22,
            borderRadius: 6,
            backgroundColor: "rgba(255,255,255,0.045)",
            display: "flex",
            alignItems: "center",
            paddingLeft: 12,
            fontFamily: mono.fontFamily,
            fontSize: 11.5,
            letterSpacing: 1.2,
            color: "rgba(200,235,235,0.55)",
          }}
        >
          {address}
        </div>
        <div
          style={{
            fontFamily: mono.fontFamily,
            fontSize: 11,
            letterSpacing: 1.6,
            color: "rgba(86,240,169,0.85)",
          }}
        >
          ● CANLI
        </div>
      </div>
      <Img
        name="Product screenshot"
        src={staticFile(`projects/erlik/shots/${src}`)}
        style={{ width: "100%", display: "block" }}
      />
      {dim ? (
        <AbsoluteFill
          style={{ backgroundColor: "rgba(2,7,12,0.55)" }}
        />
      ) : null}
      {children}
    </div>
  );
};

export const Pill: React.FC<{
  label: string;
  value?: string;
  color?: string;
  style?: CSSProperties;
}> = ({ label, value, color = C.cyan, style }) => {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        padding: "17px 24px",
        borderRadius: 14,
        backgroundColor: "rgba(5,14,20,0.82)",
        border: `1px solid ${rgba(color, 0.35)}`,
        boxShadow: `0 18px 50px rgba(0,0,0,0.5), 0 0 34px ${rgba(color, 0.12)}`,
        backdropFilter: "blur(8px)",
        ...style,
      }}
    >
      <div
        style={{
          width: 9,
          height: 9,
          borderRadius: "50%",
          backgroundColor: color,
          boxShadow: `0 0 14px ${color}`,
        }}
      />
      <div
        style={{
          fontFamily: mono.fontFamily,
          fontSize: 17,
          letterSpacing: 3,
          color: "rgba(220,245,244,0.8)",
        }}
      >
        {label}
      </div>
      {value ? (
        <div
          style={{
            marginLeft: 6,
            fontFamily: mono.fontFamily,
            fontSize: 26,
            fontWeight: 500,
            color,
          }}
        >
          {value}
        </div>
      ) : null}
    </div>
  );
};

export const Wordmark: React.FC<{ size: number; style?: CSSProperties }> = ({
  size,
  style,
}) => {
  return (
    <div
      style={{
        fontFamily: caveat.fontFamily,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 0.9,
        letterSpacing: size * 0.1,
        color: C.white,
        textShadow: "0 0 42px rgba(120,255,240,0.28)",
        ...style,
      }}
    >
      ERLİK
    </div>
  );
};

export const ProgressBar: React.FC<{
  scenes: { from: number; durationInFrames: number }[];
}> = ({ scenes }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: 120,
        right: 120,
        bottom: 34,
        display: "flex",
        gap: 10,
      }}
    >
      {scenes.map((scene, i) => {
        const progress = interpolate(
          frame,
          [scene.from, scene.from + scene.durationInFrames],
          [0, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        );
        const active = frame >= scene.from;
        return (
          <div
            key={i}
            style={{
              flex: 1,
              height: 2,
              backgroundColor: "rgba(160,220,225,0.14)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progress * 100}%`,
                height: "100%",
                backgroundColor: active ? C.cyan : "transparent",
                boxShadow: active ? `0 0 10px ${C.cyan}` : "none",
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

export const ChapterCounter: React.FC<{
  index: number;
  total: number;
  style?: CSSProperties;
}> = ({ index, total, style }) => {
  return (
    <div
      style={{
        position: "absolute",
        top: 64,
        right: 120,
        display: "flex",
        alignItems: "center",
        gap: 10,
        fontFamily: mono.fontFamily,
        fontSize: 17,
        letterSpacing: 3,
        color: "rgba(205,240,238,0.55)",
        ...style,
      }}
    >
      <span style={{ color: C.cyan }}>
        {String(index).padStart(2, "0")}
      </span>
      <span style={{ opacity: 0.5 }}>/</span>
      <span>{String(total).padStart(2, "0")}</span>
    </div>
  );
};

export const Frame: React.FC<{
  children: ReactNode;
  accent?: string;
  seed?: number;
}> = ({ children, accent = C.cyan, seed }) => {
  return (
    <AbsoluteFill>
      <Backdrop accent={accent} seed={seed} />
      {children}
    </AbsoluteFill>
  );
};
