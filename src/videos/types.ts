import type { FC } from "react";

/**
 * One Remotion composition. `id` must be unique across the whole project,
 * because it is the name you pass to `remotion render` / `remotion still`.
 */
export type VideoComposition = {
  id: string;
  component: FC;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
};

/**
 * A video project = one folder in the Remotion sidebar.
 * Keep every project self-contained under `src/videos/<slug>/`.
 */
export type VideoProject = {
  folder: string;
  compositions: VideoComposition[];
};
