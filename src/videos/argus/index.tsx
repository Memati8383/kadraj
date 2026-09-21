import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import type { VideoProject } from "../types";
import { C } from "./theme";
import { Captions } from "./captions";
import { VOICE_LINES } from "./voice";
import {
  DomainScene,
  EvidenceScene,
  IntroScene,
  ModulesScene,
  OutroScene,
  ProblemScene,
  ProxyScene,
  QualityScene,
} from "./scenes";

const SCENES = [
  { id: "intro", from: 0, duration: 210, name: "01 Açılış", Component: IntroScene },
  { id: "problem", from: 210, duration: 180, name: "02 Problem", Component: ProblemScene },
  { id: "domain", from: 390, duration: 270, name: "03 Domain taraması", Component: DomainScene },
  { id: "modules", from: 660, duration: 300, name: "04 Modüller", Component: ModulesScene },
  { id: "proxy", from: 960, duration: 180, name: "05 Fail-closed proxy", Component: ProxyScene },
  { id: "evidence", from: 1140, duration: 240, name: "06 Raporlar", Component: EvidenceScene },
  { id: "quality", from: 1380, duration: 150, name: "07 Kalite", Component: QualityScene },
  { id: "outro", from: 1530, duration: 300, name: "08 Kapanış", Component: OutroScene },
] as const;

const CUTS = SCENES.slice(1).map((scene) => scene.from);

const CutFlashes: React.FC = () => {
  const frame = useCurrentFrame();
  const distance = CUTS.reduce(
    (best, cut) => Math.min(best, Math.abs(frame - cut)),
    Number.POSITIVE_INFINITY,
  );
  const intensity = interpolate(distance, [0, 7], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.green,
        opacity: intensity * 0.07,
        mixBlendMode: "screen",
        pointerEvents: "none",
      }}
    />
  );
};

export const ARGUS_TOTAL_FRAMES = 1830;

export const ArgusFilm: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <Audio src={staticFile("projects/argus/audio/music.wav")} volume={0.28} />
      {SCENES.map(({ id, from, duration, name, Component }) => (
        <Sequence
          key={id}
          from={from}
          durationInFrames={duration}
          name={name}
          premountFor={30}
        >
          <Component />
        </Sequence>
      ))}
      {VOICE_LINES.map((line) => (
        <Sequence
          key={`vo-${line.id}`}
          from={line.from}
          durationInFrames={line.duration + 8}
          name={`VO ${line.id}`}
        >
          <Audio src={staticFile(`projects/argus/voice/vo-${line.id}.wav`)} />
        </Sequence>
      ))}
      <CutFlashes />
      <Captions />
    </AbsoluteFill>
  );
};

export const argusProject: VideoProject = {
  folder: "Argus",
  compositions: [
    {
      id: "ArgusFilm",
      component: ArgusFilm,
      durationInFrames: ARGUS_TOTAL_FRAMES,
      fps: 30,
      width: 1920,
      height: 1080,
    },
  ],
};
