import type { VideoProject } from "./types";
import { templateProject } from "./_template";
import { nikoProject } from "./niko";
import { erlikProject } from "./erlik";

// @new-video-imports

/**
 * The only place that decides what shows up in Remotion Studio.
 * `npm run new:video` appends new projects here automatically.
 */
export const PROJECTS: VideoProject[] = [
  templateProject,
  nikoProject,
  erlikProject,
  // @new-video-registry
];
