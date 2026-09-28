import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import type { VideoProject } from "../types";
import { C } from "./theme";
import {
  AdminScene,
  AuthScene,
  ChatScene,
  IntroScene,
  MobileScene,
  OutroScene,
  ThemeScene,
} from "./scenes";

const SCENES = [
  { id: "intro", from: 0, duration: 138, name: "01 Giriş", Component: IntroScene },
  { id: "chat", from: 138, duration: 276, name: "02 Sohbet", Component: ChatScene },
  { id: "theme", from: 414, duration: 216, name: "03 Tema", Component: ThemeScene },
  { id: "auth", from: 630, duration: 246, name: "04 Giriş ekranları", Component: AuthScene },
  { id: "admin", from: 876, duration: 282, name: "05 Yönetim", Component: AdminScene },
  { id: "mobile", from: 1158, duration: 174, name: "06 Mobil", Component: MobileScene },
  { id: "outro", from: 1332, duration: 168, name: "07 Kapanış", Component: OutroScene },
] as const;

const VOICE = [
  { from: 0, delay: 6, src: "projects/niko/voice/vo-01-intro.wav" },
  { from: 138, delay: 10, src: "projects/niko/voice/vo-02-chat.wav" },
  { from: 414, delay: 9, src: "projects/niko/voice/vo-03-theme.wav" },
  { from: 630, delay: 10, src: "projects/niko/voice/vo-04-auth.wav" },
  { from: 876, delay: 12, src: "projects/niko/voice/vo-05-admin.wav" },
  { from: 1158, delay: 4, src: "projects/niko/voice/vo-06-mobile.wav" },
  { from: 1332, delay: 3, src: "projects/niko/voice/vo-07-outro.wav" },
] as const;

export const NIKO_TOTAL_FRAMES = 1500;

export const NikoFilm: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.paper }}>
      <Audio src={staticFile("projects/niko/audio/music.wav")} volume={0.2} />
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
      {VOICE.map(({ from, delay, src }) => (
        <Sequence key={src} from={from + delay} name={`VO ${src.slice(-11, -4)}`}>
          <Audio src={staticFile(src)} volume={0.85} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const nikoProject: VideoProject = {
  folder: "Niko",
  compositions: [
    {
      id: "NikoShowcase",
      component: NikoFilm,
      durationInFrames: NIKO_TOTAL_FRAMES,
      fps: 30,
      width: 1920,
      height: 1080,
    },
  ],
};
