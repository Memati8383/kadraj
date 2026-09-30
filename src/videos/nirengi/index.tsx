import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import type { VideoProject } from "../types";
import { C } from "./theme";
import { Captions } from "./captions";
import { VOICE_LINES } from "./voice";
import {
  DistrictScene,
  FreeScene,
  IntroScene,
  LayersScene,
  MapHeroScene,
  OutroScene,
  SearchScene,
  ThemeScene,
} from "./scenes";
import { Grain, Vignette } from "./ui";

const SCENES = [
  { id: "intro", from: 0, duration: 160, name: "01 Açılış", Component: IntroScene },
  { id: "hero", from: 160, duration: 196, name: "02 Tek harita", Component: MapHeroScene },
  { id: "layers", from: 356, duration: 216, name: "03 Katmanlar", Component: LayersScene },
  { id: "search", from: 572, duration: 192, name: "04 Arama", Component: SearchScene },
  { id: "district", from: 764, duration: 186, name: "05 Kadıköy", Component: DistrictScene },
  { id: "theme", from: 950, duration: 216, name: "06 Temalar", Component: ThemeScene },
  { id: "free", from: 1166, duration: 138, name: "07 Maliyet", Component: FreeScene },
  { id: "outro", from: 1304, duration: 256, name: "08 Kapanış", Component: OutroScene },
] as const;

const CUTS = SCENES.slice(1).map((scene) => scene.from);

const CutFlashes: React.FC = () => {
  const frame = useCurrentFrame();
  const distance = CUTS.reduce(
    (best, cut) => Math.min(best, Math.abs(frame - cut)),
    Number.POSITIVE_INFINITY,
  );
  const intensity = interpolate(distance, [0, 8], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.accent,
        opacity: intensity * 0.055,
        mixBlendMode: "screen",
        pointerEvents: "none",
      }}
    />
  );
};

export const NIRENGI_TOTAL_FRAMES = 1560;

export const NirengiFilm: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <Audio src={staticFile("projects/nirengi/audio/music.wav")} volume={0.2} />

      {SCENES.map(({ id, from, duration, name, Component }) => (
        <Sequence key={id} from={from} durationInFrames={duration} name={name} premountFor={30}>
          <Component />
        </Sequence>
      ))}

      {VOICE_LINES.map((line) => (
        <Sequence
          key={`vo-${line.id}`}
          from={line.from}
          durationInFrames={line.duration + 10}
          name={`VO ${line.id}`}
        >
          <Audio src={staticFile(`projects/nirengi/voice/vo-${line.id}.wav`)} />
        </Sequence>
      ))}

      <Grain />
      <Vignette strength={0.5} />
      <CutFlashes />
      <Captions />
    </AbsoluteFill>
  );
};

export const nirengiProject: VideoProject = {
  folder: "Nirengi",
  compositions: [
    {
      id: "NirengiFilm",
      component: NirengiFilm,
      durationInFrames: NIRENGI_TOTAL_FRAMES,
      fps: 30,
      width: 1920,
      height: 1080,
    },
  ],
};
