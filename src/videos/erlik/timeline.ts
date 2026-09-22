import timings from "./vo-timings.json";

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export type SceneId = keyof typeof timings;

export const ORDER = [
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
] as const;

const TAILS: Record<SceneId, number> = {
  "01": 1.8,
  "02": 1.25,
  "03": 1.25,
  "04": 1.3,
  "05": 1.2,
  "06": 1.25,
  "07": 1.25,
  "08": 3.2,
};

export type SceneTiming = {
  id: SceneId;
  index: number;
  from: number;
  durationInFrames: number;
  voice: number;
};

let cursor = 0;
export const SCENES: SceneTiming[] = ORDER.map((id, index) => {
  const voice = timings[id];
  const durationInFrames = Math.round((voice + TAILS[id]) * FPS);
  const scene = {
    id,
    index: index + 1,
    from: cursor,
    durationInFrames,
    voice,
  };
  cursor += durationInFrames;
  return scene;
});

export const TOTAL_FRAMES = cursor;

export const sceneAt = (frame: number) => {
  const scene = SCENES.find(
    (item) =>
      frame >= item.from && frame < item.from + item.durationInFrames,
  );
  return scene ?? SCENES[SCENES.length - 1];
};
