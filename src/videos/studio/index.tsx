import {
  AbsoluteFill,
  Artifact,
  Audio,
  Img,
  Sequence,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { CameraMotionBlur } from "@remotion/motion-blur";
import { assetUrl } from "./assets";
import { CaptionOverlay, captionsToSrt } from "./captions";
import { SceneRenderer } from "./scenes";
import { getSceneTheme, getTheme } from "./theme";
import { SceneTransitionSeries } from "./transitions";
import type { StudioClip, StudioSpec } from "./types";
import { clipLengthFrames, studioDuration } from "./types";

export type {
  SceneAnnotation,
  SceneLayout,
  StudioBackground,
  StudioCaption,
  StudioClip,
  StudioEffect,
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
  ANNOTATION_LABELS,
  clipIsAudibleAt,
  clipLengthFrames,
  convertSpecFps,
  createScene,
  createStudioSpec,
  DEFAULT_STUDIO_SPEC,
  EFFECT_LABELS,
  FONT_LABELS,
  LAYOUT_LABELS,
  newId,
  normalizeSpec,
  RENDER_PRESET_LABELS,
  SCENE_EMOJIS,
  sceneFrames,
  sceneStarts,
  slugify,
  studioDuration,
  trimClipStart,
  TEMPLATE_PRESETS,
  TRANSITION_LABELS,
  transitionOverlap,
  TTS_ENGINE_LABELS,
  TTS_ENGINES,
} from "./types";
export type { StoryApplyMode, StoryPreset, StoryPresetId, StorySceneBlueprint } from "./stories";
export {
  applyStoryToSpec,
  createStudioSpecFromStory,
  STORY_ORDER,
  STORY_PRESETS,
  storyDurationFrames,
  storyDurationSeconds,
} from "./stories";
export { getSceneTheme, getTheme } from "./theme";
export { captionsToSrt } from "./captions";
export { assetUrl, setAssetResolver } from "./assets";
export { STUDIO_SFX, STUDIO_SFX_CATEGORY_LABELS } from "./sfx";
export type { StudioSfxCategory, StudioSfxPreset } from "./sfx";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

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

/** Sağ altta sürekli görünen, ilk saniyede beliren marka satırı. */
const Watermark: React.FC<{ text: string; spec: StudioSpec }> = ({ text, spec }) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, Math.round(spec.fps * 0.9)], [0, 1], clamp);
  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "flex-end",
        padding: "0 54px 40px",
        pointerEvents: "none",
        opacity: enter * 0.72,
      }}
    >
      <div
        style={{
          fontFamily: getTheme(spec).font.mono,
          fontSize: 17,
          letterSpacing: 3,
          textTransform: "uppercase",
          color: getTheme(spec).ink,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

/** Sağ üstte sürekli görünen marka logosu; ilk saniyede belirir. */
const BrandLogo: React.FC<{ src: string; spec: StudioSpec }> = ({ src, spec }) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, Math.round(spec.fps * 0.9)], [0, 1], clamp);
  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-start",
        alignItems: "flex-end",
        padding: "42px 54px",
        pointerEvents: "none",
        opacity: enter,
      }}
    >
      <Img
        name="Marka logosu"
        src={assetUrl(src)}
        style={{ maxHeight: 64, maxWidth: 220, objectFit: "contain" }}
      />
    </AbsoluteFill>
  );
};

export const StudioFilm: React.FC<{ spec: StudioSpec }> = ({ spec }) => {
  const theme = getTheme(spec);
  const total = studioDuration(spec);
  const frame = useCurrentFrame();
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

  const renderScene = (scene: StudioSpec["scenes"][number], index: number): React.ReactNode => (
    <SceneRenderer
      scene={scene}
      theme={getSceneTheme(spec, scene)}
      index={index}
      total={spec.scenes.length}
    />
  );

  const wrapScene = (content: React.ReactNode): React.ReactNode =>
    spec.motionBlur ? (
      <CameraMotionBlur samples={6} shutterAngle={180}>
        {content}
      </CameraMotionBlur>
    ) : (
      content
    );

  return (
    <AbsoluteFill style={{ backgroundColor: theme.paper }}>
      {music ? (
        <Audio src={assetUrl(music.src)} volume={musicVolume} loop />
      ) : null}

      <SceneTransitionSeries
        spec={spec}
        renderScene={renderScene}
        wrapScene={wrapScene}
      />

      {spec.captionsEnabled && spec.captions && spec.captions.length > 0 ? (
        <CaptionOverlay captions={spec.captions} theme={theme} />
      ) : null}

      {/*
       * Altyazı varsa render sırasında videonun yanına `.srt` dosyası yazılır.
       * Yalnızca gerçek transkript satırları kullanıldığı için uydurma zaman
       * kodu üretilmez.
       */}
      {frame === 0 && spec.captions && spec.captions.length > 0 ? (
        <Artifact filename="subtitles.srt" content={captionsToSrt(spec.captions)} />
      ) : null}

      {spec.logo ? <BrandLogo src={spec.logo} spec={spec} /> : null}

      {spec.watermark ? <Watermark text={spec.watermark} spec={spec} /> : null}

      {spec.voiceovers.map((clip) => (
        <Sequence
          key={clip.id}
          from={clip.startFrame === 0 ? undefined : clip.startFrame}
          durationInFrames={clip.playFrames || (clip.durationFrames ? clipLengthFrames(clip, spec.fps) : undefined)}
          name={`VO ${clip.id}`}
        >
          <Audio
            src={assetUrl(clip.src)}
            volume={(frame) => clipVolume(clip, frame, spec.fps)}
            trimBefore={clip.trimStart || undefined}
          />
        </Sequence>
      ))}

      {spec.sfx.map((clip) => (
        <Sequence
          key={clip.id}
          from={clip.startFrame === 0 ? undefined : clip.startFrame}
          durationInFrames={clip.playFrames || (clip.durationFrames ? clipLengthFrames(clip, spec.fps) : undefined)}
          name={`SFX ${clip.id}`}
        >
          <Audio
            src={assetUrl(clip.src)}
            volume={(frame) => clipVolume(clip, frame, spec.fps)}
            trimBefore={clip.trimStart || undefined}
          />
        </Sequence>
      ))}

    </AbsoluteFill>
  );
};
