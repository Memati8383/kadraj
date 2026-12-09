import { AbsoluteFill, Sequence } from "remotion";
import type { VideoProject } from "../types";
import { OutroScene, TitleScene } from "./scenes";
import { C } from "./theme";

const TITLE = "Yeni video";
const DURATION = 180;
const INTRO = Math.round(DURATION * 0.67);
const OUTRO = DURATION - INTRO;

export const TemplateFilm: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.paper }}>
      <Sequence durationInFrames={INTRO} name="01 Başlık">
        <TitleScene title={TITLE} />
      </Sequence>
      <Sequence from={INTRO} durationInFrames={OUTRO} name="02 Kapanış">
        <OutroScene title={TITLE} />
      </Sequence>
    </AbsoluteFill>
  );
};

export const templateProject: VideoProject = {
  folder: "Template",
  compositions: [
    {
      id: "TemplateFilm",
      component: TemplateFilm,
      durationInFrames: DURATION,
      fps: 30,
      width: 1920,
      height: 1080,
    },
  ],
};
