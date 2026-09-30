import { Composition, Folder } from "remotion";
import { PROJECTS } from "./videos/registry";
import {
  DEFAULT_STUDIO_SPEC,
  StudioFilm,
  studioDuration,
} from "./videos/studio";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Studio">
        <Composition
          id="StudioFilm"
          component={StudioFilm}
          durationInFrames={studioDuration(DEFAULT_STUDIO_SPEC)}
          fps={DEFAULT_STUDIO_SPEC.fps}
          width={DEFAULT_STUDIO_SPEC.width}
          height={DEFAULT_STUDIO_SPEC.height}
          defaultProps={{ spec: DEFAULT_STUDIO_SPEC }}
          calculateMetadata={({ props }) => ({
            durationInFrames: studioDuration(props.spec),
            fps: props.spec.fps,
            width: props.spec.width,
            height: props.spec.height,
            defaultCodec: "h264",
            defaultVideoImageFormat: "jpeg",
            defaultPixelFormat: "yuv420p",
            defaultSampleRate: 48000,
          })}
        />
      </Folder>
      {PROJECTS.map((project) => (
        <Folder key={project.folder} name={project.folder}>
          {project.compositions.map(
            ({ id, component, durationInFrames, fps, width, height }) => (
              <Composition
                key={id}
                id={id}
                component={component}
                durationInFrames={durationInFrames}
                fps={fps}
                width={width}
                height={height}
              />
            ),
          )}
        </Folder>
      ))}
    </>
  );
};
