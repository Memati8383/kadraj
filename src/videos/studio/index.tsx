import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { assetUrl } from "./assets";
import { SceneRenderer } from "./scenes";
import { getSceneTheme, getTheme } from "./theme";
import type { StudioClip, StudioSpec, StudioTransition } from "./types";
import {
  clipLengthFrames,
  sceneFrames,
  sceneStarts,
  studioDuration,
  transitionOverlap,
} from "./types";

export type {
  SceneLayout,
  StudioBackground,
  StudioClip,
  StudioFont,
  StudioMusic,
  StudioRenderPreset,
  StudioScene,
  StudioSpec,
  StudioTemplate,
  StudioTransition,
  TtsEngineId,
} from "./types";
export {
  clipIsAudibleAt,
  clipLengthFrames,
  convertSpecFps,
  createScene,
  createStudioSpec,
  DEFAULT_STUDIO_SPEC,
  FONT_LABELS,
  LAYOUT_LABELS,
  newId,
  normalizeSpec,
  RENDER_PRESET_LABELS,
  sceneFrames,
  sceneStarts,
  slugify,
  studioDuration,
  TEMPLATE_PRESETS,
  TRANSITION_LABELS,
  transitionOverlap,
  TTS_ENGINE_LABELS,
  TTS_ENGINES,
} from "./types";
export { getSceneTheme, getTheme } from "./theme";
export { assetUrl, setAssetResolver } from "./assets";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/**
 * Yerel @fontsource yüzleri CSS ile gelir. Google Fonts yükleyicilerinin
 * yaptığı gibi modül yüklenirken render'ı askıya al ve font seti hazır olunca
 * bırak; böylece ilk kare yedek fontla yakalanmaz.
 */
const STUDIO_FONT_FAMILIES = [
  "Newsreader",
  "Space Grotesk",
  "IBM Plex Mono",
  "Bricolage Grotesque",
];

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const handle = delayRender("Yazı tipleri yükleniyor");
  let released = false;
  const release = (): void => {
    if (!released) {
      released = true;
      continueRender(handle);
    }
  };
  const timer = window.setTimeout(release, 5000);
  const ready =
    "fonts" in document
      ? Promise.all(
          STUDIO_FONT_FAMILIES.map((family) => document.fonts.load(`16px "${family}"`)),
        ).then(() => document.fonts.ready)
      : Promise.resolve();
  void ready
    .catch(() => undefined)
    .finally(() => {
      window.clearTimeout(timer);
      release();
    });
}

const SceneTransition: React.FC<{
  kind: StudioTransition | undefined;
  frames: number;
  children: React.ReactNode;
}> = ({ kind, frames, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const span = Math.min(frames, Math.max(0, Math.floor(durationInFrames / 2)));

  if (!kind || kind === "none" || span <= 0) {
    return <>{children}</>;
  }

  const enter = interpolate(frame, [0, span], [0, 1], clamp);

  if (kind === "fade") {
    return <AbsoluteFill style={{ opacity: enter }}>{children}</AbsoluteFill>;
  }

  if (kind === "slide") {
    return (
      <AbsoluteFill
        style={{
          transform: `translateX(${(1 - enter) * 26}%)`,
          opacity: Math.min(1, enter * 3),
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        clipPath: `inset(0 ${ (1 - enter) * 100 }% 0 0)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const clipVolume = (clip: StudioClip, localFrame: number, fps: number): number => {
  const length = clipLengthFrames(clip, fps);
  const fadeIn = Math.min(length, Math.round((clip.fadeInSeconds ?? 0) * fps));
  const fadeOut = Math.min(length, Math.round((clip.fadeOutSeconds ?? 0) * fps));
  let factor = 1;
  if (fadeIn > 0) {
    factor = Math.min(factor, localFrame / fadeIn);
  }
  if (fadeOut > 0) {
    factor = Math.min(factor, (length - localFrame) / fadeOut);
  }
  return clip.volume * Math.max(0, Math.min(1, factor));
};

export const StudioFilm: React.FC<{ spec: StudioSpec }> = ({ spec }) => {
  const theme = getTheme(spec);
  const starts = sceneStarts(spec);
  const total = studioDuration(spec);
  const overlap = transitionOverlap(spec);
  const music = spec.music;
  const ducking = music?.ducking !== false;
  const duckTarget = Math.max(0.05, Math.min(1, music?.duckAmount ?? 0.5));

  const duckFactor = (frame: number): number => {
    if (!ducking || duckTarget >= 1 || spec.voiceovers.length === 0) {
      return 1;
    }
    const ramp = Math.max(1, Math.round(spec.fps * 0.2));
    let factor = 1;
    for (const clip of spec.voiceovers) {
      const start = Math.max(0, clip.startFrame);
      const end = start + clipLengthFrames(clip, spec.fps);
      if (frame < start - ramp || frame > end + ramp) {
        continue;
      }
      let level = duckTarget;
      if (frame < start) {
        level = interpolate(frame, [start - ramp, start], [1, duckTarget], clamp);
      } else if (frame > end) {
        level = interpolate(frame, [end, end + ramp], [duckTarget, 1], clamp);
      }
      factor = Math.min(factor, level);
    }
    return factor;
  };

  const musicVolume = (frame: number): number => {
    if (!music) {
      return 0;
    }
    const fadeIn = Math.max(0, Math.round((music.fadeInSeconds ?? 0) * spec.fps));
    const fadeOut = Math.max(0, Math.round((music.fadeOutSeconds ?? 0) * spec.fps));
    let factor = 1;
    if (fadeIn > 0) {
      factor = Math.min(factor, frame / fadeIn);
    }
    if (fadeOut > 0) {
      factor = Math.min(factor, (total - frame) / fadeOut);
    }
    return music.volume * Math.max(0, Math.min(1, factor)) * duckFactor(frame);
  };

  return (
    <AbsoluteFill style={{ backgroundColor: theme.paper }}>
      {music ? (
        <Audio src={assetUrl(music.src)} volume={musicVolume} loop />
      ) : null}

      {spec.scenes.map((scene, index) => {
        const from = starts[index];
        return (
          <Sequence
            key={scene.id}
            from={from === 0 ? undefined : from}
            durationInFrames={sceneFrames(scene)}
            name={`${String(index + 1).padStart(2, "0")} ${scene.layout}`}
            premountFor={30}
          >
            <SceneTransition
              kind={index === 0 ? "none" : spec.transition}
              frames={overlap}
            >
              <SceneRenderer
                scene={scene}
                theme={getSceneTheme(spec, scene)}
                index={index}
                total={spec.scenes.length}
              />
            </SceneTransition>
          </Sequence>
        );
      })}

      {spec.voiceovers.map((clip) => (
        <Sequence
          key={clip.id}
          from={clip.startFrame === 0 ? undefined : clip.startFrame}
          name={`VO ${clip.id}`}
        >
          <Audio
            src={assetUrl(clip.src)}
            volume={(frame) => clipVolume(clip, frame, spec.fps)}
            trimBefore={clip.trimStart || undefined}
            durationInFrames={clip.playFrames || undefined}
          />
        </Sequence>
      ))}

      {spec.sfx.map((clip) => (
        <Sequence
          key={clip.id}
          from={clip.startFrame === 0 ? undefined : clip.startFrame}
          name={`SFX ${clip.id}`}
        >
          <Audio
            src={assetUrl(clip.src)}
            volume={(frame) => clipVolume(clip, frame, spec.fps)}
            trimBefore={clip.trimStart || undefined}
            durationInFrames={clip.playFrames || undefined}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
