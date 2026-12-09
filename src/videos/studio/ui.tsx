import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties, ReactNode } from "react";
import type { StudioTheme } from "./theme";
import { alpha } from "./theme";
import { assetUrl } from "./assets";

const NOISE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='260' height='260' filter='url(%23n)' opacity='0.65'/></svg>";

export const Grain: React.FC<{ opacity?: number; dark?: boolean }> = ({
  opacity = 0.05,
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

export const Reveal: React.FC<{
  children: ReactNode;
  delay?: number;
  y?: number;
  style?: CSSProperties;
}> = ({ children, delay = 0, y = 26, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: frame - delay,
    fps,
    config: { damping: 22, stiffness: 120, mass: 0.9 },
  });

  return (
    <div
      style={{
        opacity: enter,
        transform: `translateY(${(1 - enter) * y}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const Kicker: React.FC<{
  children: ReactNode;
  theme: StudioTheme;
  style?: CSSProperties;
}> = ({ children, theme, style }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 14,
      fontFamily: theme.font.mono,
      fontSize: 19,
      letterSpacing: 4,
      textTransform: "uppercase",
      color: theme.muted,
      ...style,
    }}
  >
    <span
      style={{
        width: 10,
        height: 10,
        backgroundColor: theme.accent,
        display: "inline-block",
      }}
    />
    {children}
  </div>
);

export const Rule: React.FC<{
  theme: StudioTheme;
  delay?: number;
  width?: number | string;
  height?: number;
}> = ({ theme, delay = 10, width = "100%", height = 3 }) => {
  const frame = useCurrentFrame();
  const grow = interpolate(frame, [delay, delay + 34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        width,
        height,
        backgroundColor: theme.accent,
        transform: `scaleX(${grow})`,
        transformOrigin: "left center",
      }}
    />
  );
};

export const Placeholder: React.FC<{
  theme: StudioTheme;
  label?: string;
  height?: number;
}> = ({ theme, label = "Görsel seç", height = 420 }) => (
  <div
    style={{
      height,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "column",
      gap: 14,
      backgroundColor: alpha(theme.ink, theme.dark ? 0.05 : 0.035),
      border: `1px dashed ${theme.line}`,
      color: theme.muted,
      fontFamily: theme.font.mono,
      fontSize: 16,
      letterSpacing: 2,
      textTransform: "uppercase",
    }}
  >
    <div
      style={{
        width: 54,
        height: 54,
        borderRadius: 999,
        border: `1px solid ${theme.line}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 28,
        color: theme.accent,
      }}
    >
      +
    </div>
    {label}
  </div>
);

export const BrowserFrame: React.FC<{
  src?: string;
  label?: string;
  theme: StudioTheme;
  style?: CSSProperties;
  chrome?: boolean;
}> = ({ src, label = "studio.local", theme, style, chrome = true }) => (
  <div
    style={{
      borderRadius: 20,
      overflow: "hidden",
      border: `1px solid ${theme.line}`,
      backgroundColor: theme.panel,
      boxShadow: theme.dark
        ? "0 34px 90px rgba(0, 0, 0, 0.50)"
        : "0 34px 90px rgba(23, 21, 18, 0.16)",
      ...style,
    }}
  >
    {chrome ? (
      <div
        style={{
          height: 46,
          display: "flex",
          alignItems: "center",
          gap: 9,
          padding: "0 18px",
          borderBottom: `1px solid ${theme.line}`,
          backgroundColor: alpha(theme.ink, theme.dark ? 0.04 : 0.025),
        }}
      >
        {["#FF5F57", "#FEBC2E", "#28C840"].map((color) => (
          <span
            key={color}
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              backgroundColor: color,
              opacity: theme.dark ? 0.85 : 0.7,
            }}
          />
        ))}
        <div
          style={{
            flex: 1,
            height: 24,
            marginLeft: 10,
            borderRadius: 999,
            backgroundColor: alpha(theme.ink, theme.dark ? 0.07 : 0.045),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: theme.font.mono,
            fontSize: 11,
            color: theme.muted,
          }}
        >
          {label}
        </div>
      </div>
    ) : null}
    {src ? (
      <Img
        name="Studio screenshot"
        src={assetUrl(src)}
        style={{ width: "100%", display: "block" }}
      />
    ) : (
      <Placeholder theme={theme} height={430} />
    )}
  </div>
);

export const PhoneFrame: React.FC<{
  src?: string;
  theme: StudioTheme;
  style?: CSSProperties;
}> = ({ src, theme, style }) => (
  <div
    style={{
      width: 300,
      borderRadius: 38,
      padding: 10,
      backgroundColor: theme.dark ? "#05070A" : "#171512",
      boxShadow: theme.dark
        ? "0 34px 80px rgba(0, 0, 0, 0.55)"
        : "0 34px 80px rgba(23, 21, 18, 0.22)",
      ...style,
    }}
  >
    <div
      style={{
        position: "relative",
        borderRadius: 30,
        overflow: "hidden",
        backgroundColor: theme.panel,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 10,
          left: "50%",
          transform: "translateX(-50%)",
          width: 92,
          height: 22,
          borderRadius: 999,
          backgroundColor: theme.dark ? "#05070A" : "#171512",
          zIndex: 2,
        }}
      />
      {src ? (
        <Img
          name="Studio mobile screenshot"
          src={assetUrl(src)}
          style={{ width: "100%", display: "block" }}
        />
      ) : (
        <Placeholder theme={theme} height={560} label="Mobil görsel" />
      )}
    </div>
  </div>
);

export const SceneNumber: React.FC<{
  index: number;
  total: number;
  theme: StudioTheme;
}> = ({ index, total, theme }) => (
  <div
    style={{
      fontFamily: theme.font.mono,
      fontSize: 16,
      letterSpacing: 3,
      color: theme.muted,
    }}
  >
    {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
  </div>
);
