import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Video } from "@remotion/media";
import { AnimatedEmoji, getAvailableEmojis, type EmojiName } from "@remotion/animated-emoji";
import { fitText } from "@remotion/layout-utils";
import { interpolatePaths } from "@remotion/paths";
import { noise3D } from "@remotion/noise";
import { interpolateStyles, makeTransform, translateY } from "@remotion/animation-utils";
import {
  Box,
  Bracket,
  Circle,
  CrossedOff,
  Highlight,
  StrikeThrough,
  Underline,
} from "@remotion/rough-notation";
import { useMemo } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { StudioTheme } from "./theme";
import { alpha } from "./theme";
import { assetUrl } from "./assets";
import { useImageEffects } from "./effects";
import type { SceneAnnotation, StudioEffect } from "./types";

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
  // `interpolateStyles()` aynı spring değerini tek bir stil nesnesine çevirir;
  // hareket yine yalnızca opacity + transform üzerinde kalır.
  const enterStyle = interpolateStyles(
    enter,
    [0, 1],
    [
      { opacity: 0, transform: makeTransform([translateY(y)]) },
      { opacity: 1, transform: makeTransform([translateY(0)]) },
    ],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return <div style={{ ...enterStyle, ...style }}>{children}</div>;
};

/**
 * Başlığa el çizimi vurgu ekler (`@remotion/rough-notation`).
 * `progress` kareye bağlıdır; `seed` sabit olduğu için her render aynı çizgiyi
 * üretir. Vurgu yoksa çocuklar olduğu gibi döner.
 */
export const Annotate: React.FC<{
  kind?: SceneAnnotation;
  theme: StudioTheme;
  delay?: number;
  children: ReactNode;
}> = ({ kind, theme, delay = 12, children }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [delay, delay + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const shared = {
    progress,
    seed: 11,
    strokeWidth: 3,
    color: theme.accent,
  };

  switch (kind) {
    case "circle":
      return <Circle {...shared}>{children}</Circle>;
    case "highlight":
      // Fosforlu kalem görünümü: metin okunur kalsın diye yarı saydam vurgu.
      return (
        <Highlight progress={progress} seed={11} color={alpha(theme.accent, 0.38)}>
          {children}
        </Highlight>
      );
    case "underline":
      return <Underline {...shared}>{children}</Underline>;
    case "box":
      return <Box {...shared}>{children}</Box>;
    case "strike":
      return <StrikeThrough {...shared}>{children}</StrikeThrough>;
    case "bracket":
      return <Bracket {...shared}>{children}</Bracket>;
    case "crossed":
      return <CrossedOff {...shared}>{children}</CrossedOff>;
    case "none":
    default:
      return <>{children}</>;
  }
};

/**
 * Sahne zeminindeki renkli ışıma. Konumu deterministik gürültüyle
 * (`noise3D`) çok yavaş kayar; rastgelelik yoktur, aynı kare aynı sonucu verir.
 */
export const Glow: React.FC<{ theme: StudioTheme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const x = 82 + noise3D("kadraj-glow-x", frame / 90, 0, 0) * 7;
  const y = 18 + noise3D("kadraj-glow-y", 0, frame / 110, 0) * 6;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `radial-gradient(1000px 680px at ${x}% ${y}%, ${alpha(
          theme.accent,
          theme.dark ? 0.18 : 0.1,
        )}, transparent 64%)`,
        pointerEvents: "none",
      }}
    />
  );
};

/**
 * Başlığı gerçek font metrikleriyle sığdırır. Karakter sayısı tahmini yerine
 * `fitText()` kullanır; satır sonları korunur ve en dar satır ölçü alınır.
 */
export const SceneTitle: React.FC<{
  text: string;
  theme: StudioTheme;
  maxSize: number;
  withinWidth: number;
  as?: "h1" | "h2";
  italic?: boolean;
  weight?: number;
  lineHeight?: number;
  letterSpacing?: string;
  /** Başlığa eklenen el çizimi vurgu. */
  annotation?: SceneAnnotation;
  style?: CSSProperties;
}> = ({
  text,
  theme,
  maxSize,
  withinWidth,
  as = "h2",
  italic = false,
  weight = 600,
  lineHeight = 1.06,
  letterSpacing = "-0.025em",
  annotation,
  style,
}) => {
  const fontSize = useMemo(() => {
    const lines = text.split("\n").filter((line) => line.trim().length > 0);
    if (lines.length === 0) {
      return maxSize;
    }
    const fitted = lines.map(
      (line) =>
        fitText({
          text: line,
          withinWidth,
          fontFamily: theme.font.display,
          fontWeight: weight,
          letterSpacing,
          validateFontIsLoaded: false,
        }).fontSize,
    );
    return Math.max(22, Math.min(maxSize, ...fitted));
  }, [text, withinWidth, theme.font.display, weight, letterSpacing, maxSize]);

  const Tag = as;
  const title = (
    <Tag
      style={{
        margin: 0,
        fontFamily: theme.font.display,
        fontStyle: italic ? "italic" : "normal",
        fontSize,
        lineHeight,
        letterSpacing,
        fontWeight: weight,
        color: theme.ink,
        whiteSpace: "pre-line",
        ...style,
      }}
    >
      {text}
    </Tag>
  );

  if (!annotation || annotation === "none") {
    return title;
  }
  return (
    <Annotate kind={annotation} theme={theme}>
      {title}
    </Annotate>
  );
};

/** Sahne görsellerine efekt uygulayan ince `<Img>` sarmalayıcısı. */
export const EffectImg: React.FC<{
  src: string;
  theme: StudioTheme;
  effect?: StudioEffect;
  name?: string;
  style?: CSSProperties;
}> = ({ src, theme, effect, name = "Studio image", style }) => {
  const effects = useImageEffects(effect, theme);
  return <Img name={name} src={assetUrl(src)} effects={effects} style={style} />;
};

/**
 * Sahne videolarını kare hassas çizen sarmalayıcı. `@remotion/media` kullanır;
 * ses her zaman kapalıdır, böylece müzik ve seslendirme zinciri bozulmaz.
 */
export const EffectVideo: React.FC<{
  src: string;
  theme: StudioTheme;
  effect?: StudioEffect;
  loop?: boolean;
  muted?: boolean;
  premountFor?: number;
  style?: CSSProperties;
}> = ({
  src,
  theme,
  effect,
  loop = true,
  muted = true,
  premountFor,
  style,
}) => {
  const effects = useImageEffects(effect, theme);
  const { fps } = useVideoConfig();
  return (
    <Video
      src={assetUrl(src)}
      muted={muted}
      loop={loop}
      effects={effects}
      premountFor={premountFor ?? fps}
      objectFit="cover"
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        ...style,
      }}
    />
  );
};

const AVAILABLE_EMOJI = new Set(getAvailableEmojis().map((item) => item.name));

/** Sahne için seçilmiş animasyonlu emoji; ağdan yüklenir. */
export const SceneEmoji: React.FC<{
  emoji?: string;
  scale?: "0.5" | "1" | "2";
  style?: CSSProperties;
}> = ({ emoji, scale = "0.5", style }) => {
  if (!emoji || !AVAILABLE_EMOJI.has(emoji as EmojiName)) {
    return null;
  }
  return (
    <AnimatedEmoji
      emoji={emoji as EmojiName}
      scale={scale}
      style={{ position: "absolute", ...style }}
    />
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
  video?: string;
  label?: string;
  theme: StudioTheme;
  style?: CSSProperties;
  chrome?: boolean;
  effect?: StudioEffect;
}> = ({ src, video, label = "studio.local", theme, style, chrome = true, effect }) => {
  const effects = useImageEffects(effect, theme);
  return (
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
      {video ? (
        <EffectVideo
          src={video}
          theme={theme}
          effect={effect}
          style={{ width: "100%", height: "auto", aspectRatio: "16 / 9" }}
        />
      ) : src ? (
        <Img
          name="Studio screenshot"
          src={assetUrl(src)}
          effects={effects}
          style={{ width: "100%", display: "block" }}
        />
      ) : (
        <Placeholder theme={theme} height={430} />
      )}
    </div>
  );
};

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

/**
 * SVG path morph: iki uyumlu path arasında kareye bağlı geçiş.
 * `@remotion/paths` `interpolatePaths()` kullanır.
 */
export const MorphLine: React.FC<{
  theme: StudioTheme;
  width?: number;
  height?: number;
  delay?: number;
}> = ({ theme, width = 360, height = 36, delay = 10 }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const from = "M 0 18 C 90 18 180 18 360 18";
  const to = "M 0 18 C 90 -8 180 44 360 18";
  const progress = interpolate(
    frame,
    [delay, Math.max(delay + 1, durationInFrames)],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const path = interpolatePaths(progress, [0, 1], [from, to], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 360 36"
      style={{ display: "block", overflow: "visible" }}
    >
      <path
        d={path}
        fill="none"
        stroke={theme.accent}
        strokeWidth={4}
        strokeLinecap="round"
      />
    </svg>
  );
};
