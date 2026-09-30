import type { VideoProject } from "./types";
import { templateProject } from "./_template";
import { nikoProject } from "./niko";
import { erlikProject } from "./erlik";
import { argusProject } from "./argus";
import { nirengiProject } from "./nirengi";

// @new-video-imports

/**
 * The only place that decides what shows up in Remotion Studio.
 * `npm run new:video` appends new projects here automatically.
 */
export const PROJECTS: VideoProject[] = [
  templateProject,
  nikoProject,
  erlikProject,
  argusProject,
  nirengiProject,
  // @new-video-registry
];
