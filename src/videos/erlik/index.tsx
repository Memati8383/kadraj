import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { VideoProject } from "../types";
import { ErlikIntro } from "./intro";
import { C } from "./theme";
import { ProgressBar } from "./ui";
import { SCENES, TOTAL_FRAMES, FPS, HEIGHT, WIDTH } from "./timeline";
import {
  DashboardScene,
  DevicesScene,
  Hook,
} from "./scenes1";
import {
  ApkScene,
  FilesScene,
  OutroScene,
  RemoteScene,
  SecurityScene,
} from "./scenes2";

const CutFlash: React.FC = () => {
  const frame = useCurrentFrame();
  const starts = SCENES.slice(1).map((scene) => scene.from);
  const intensity = starts.reduce((acc, start) => {
    const distance = frame - start;
    if (distance >= 0 && distance < 12) {
      return Math.max(acc, 1 - distance / 12);
    }
    return acc;
  }, 0);

  return (
    <>
      <AbsoluteFill
        style={{
          backgroundColor: "#D9FFFA",
          opacity: intensity * 0.08,
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: `${18 + (1 - intensity) * 64}%`,
          height: 2,
          background: `linear-gradient(90deg, transparent, ${C.cyan}, transparent)`,
          opacity: intensity * 0.55,
          pointerEvents: "none",
        }}
      />
    </>
  );
};

const SceneAudio: React.FC<{ file: string }> = ({ file }) => {
  return <Audio src={staticFile(`projects/erlik/voice/vo-${file}.wav`)} volume={1} />;
};

const scenes = [
  { id: "01", Component: Hook },
  { id: "02", Component: DashboardScene },
  { id: "03", Component: DevicesScene },
  { id: "04", Component: RemoteScene },
  { id: "05", Component: FilesScene },
  { id: "06", Component: ApkScene },
  { id: "07", Component: SecurityScene },
  { id: "08", Component: OutroScene },
] as const;

export const ErlikFilm: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.ink,
        fontFamily: "Space Grotesk, sans-serif",
      }}
    >
      <Audio
        src={staticFile("projects/erlik/audio/music.wav")}
        volume={(f) => {
          if (f < 60) {
            return (f / 60) * 0.2;
          }
          if (f > TOTAL_FRAMES - 110) {
            return Math.max(0, (TOTAL_FRAMES - f) / 110) * 0.2;
          }
          return 0.2;
        }}
      />
      <Sequence from={TOTAL_FRAMES - 160} durationInFrames={120}>
        <Audio src={staticFile("projects/erlik/audio/riser.wav")} volume={0.28} />
      </Sequence>

      {SCENES.map((scene, i) => {
        const { Component } = scenes[i];
        return (
          <Sequence
            key={scene.id}
            from={scene.from}
            durationInFrames={scene.durationInFrames}
          >
            <Component />
            <SceneAudio file={scene.id} />
          </Sequence>
        );
      })}

      {SCENES.slice(1).map((scene) => (
        <Sequence
          key={`whoosh-${scene.id}`}
          from={Math.max(0, scene.from - 8)}
          durationInFrames={36}
        >
          <Audio src={staticFile("projects/erlik/audio/whoosh.wav")} volume={0.32} />
        </Sequence>
      ))}

      <Sequence from={SCENES[3].from + 64} durationInFrames={30}>
        <Audio src={staticFile("projects/erlik/audio/click.wav")} volume={0.5} />
      </Sequence>
      <Sequence from={SCENES[5].from + 146} durationInFrames={30}>
        <Audio src={staticFile("projects/erlik/audio/click.wav")} volume={0.45} />
      </Sequence>

      <ProgressBar scenes={SCENES} />
      <CutFlash />
    </AbsoluteFill>
  );
};

export const erlikProject: VideoProject = {
  folder: "Erlik",
  compositions: [
    {
      id: "ErlikFilm",
      component: ErlikFilm,
      durationInFrames: TOTAL_FRAMES,
      fps: FPS,
      width: WIDTH,
      height: HEIGHT,
    },
    {
      id: "ErlikIntro",
      component: ErlikIntro,
      durationInFrames: 360,
      fps: 30,
      width: 1280,
      height: 720,
    },
  ],
};
