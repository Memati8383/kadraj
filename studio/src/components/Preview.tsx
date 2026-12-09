import { useEffect, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Repeat,
  ScanLine,
  Volume2,
  VolumeX,
} from "lucide-react";
import { StudioFilm } from "../../../src/videos/studio";
import type { StudioSpec } from "../../../src/videos/studio";
import { formatTimecode, starts, totalFrames } from "../lib/spec";

type Props = {
  spec: StudioSpec;
  playerRef: React.RefObject<PlayerRef | null>;
  currentFrame: number;
  onFrame: (frame: number) => void;
  onPlaying: (playing: boolean) => void;
  playing: boolean;
  sceneTitle: string;
  sceneIndex: number;
  initialFrame: number;
  muted: boolean;
  onToggleMute: () => void;
  loopScene: boolean;
  onToggleLoopScene: () => void;
};

export const Preview: React.FC<Props> = ({
  spec,
  playerRef,
  currentFrame,
  onFrame,
  onPlaying,
  playing,
  sceneTitle,
  sceneIndex,
  initialFrame,
  muted,
  onToggleMute,
  loopScene,
  onToggleLoopScene,
}) => {
  const [safeArea, setSafeArea] = useState(false);
  const duration = Math.max(1, totalFrames(spec));
  const sceneStart = starts(spec)[sceneIndex] ?? 0;

  useEffect(() => {
    const player = playerRef.current;
    if (!player) {
      return;
    }

    const handleFrame = (event: { detail: { frame: number } }): void => onFrame(event.detail.frame);
    const handlePlay = (): void => onPlaying(true);
    const handlePause = (): void => onPlaying(false);

    player.addEventListener("frameupdate", handleFrame);
    player.addEventListener("play", handlePlay);
    player.addEventListener("pause", handlePause);
    player.addEventListener("ended", handlePause);

    return () => {
      player.removeEventListener("frameupdate", handleFrame);
      player.removeEventListener("play", handlePlay);
      player.removeEventListener("pause", handlePause);
      player.removeEventListener("ended", handlePause);
    };
  }, [playerRef, onFrame, onPlaying]);

  const toggle = (): void => {
    playerRef.current?.toggle();
  };

  const seek = (frame: number): void => {
    const next = Math.max(0, Math.min(duration - 1, frame));
    playerRef.current?.seekTo(next);
    onFrame(next);
  };

  return (
    <section className="preview">
      <div className="preview-meta">
        <div className="preview-scene">
          <span className="mono preview-scene-no">{String(sceneIndex + 1).padStart(2, "0")}</span>
          <span className="preview-scene-title">{sceneTitle || "Sahne"}</span>
        </div>
        <div className="preview-badges">
          <span className="badge">{spec.width}×{spec.height}</span>
          <span className="badge">{spec.fps} fps</span>
          <span className="badge badge-live">canlı</span>
        </div>
      </div>

      <div className="player-stage">
        <div
          className="player-frame"
          style={
            {
              "--stage-ratio": spec.width / spec.height,
              aspectRatio: `${spec.width} / ${spec.height}`,
            } as React.CSSProperties
          }
        >
          <Player
            ref={playerRef}
            component={StudioFilm}
            inputProps={{ spec }}
            durationInFrames={duration}
            compositionWidth={spec.width}
            compositionHeight={spec.height}
            fps={spec.fps}
            controls={false}
            clickToPlay={false}
            doubleClickToFullscreen={false}
            spaceKeyToPlayOrPause={false}
            acknowledgeRemotionLicense
            initialFrame={initialFrame}
            style={{ width: "100%", height: "100%" }}
          />
          {safeArea ? (
            <div className="safe-area" aria-hidden="true">
              <div className="safe-area-outer" />
              <div className="safe-area-inner" />
            </div>
          ) : null}
          <button
            type="button"
            className="stage-play"
            onClick={toggle}
            aria-label={playing ? "Duraklat" : "Oynat"}
          >
            {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          </button>
        </div>
      </div>

      <div className="transport">
        <div className="transport-row">
          <button
            type="button"
            className="transport-play"
            onClick={toggle}
            aria-label={playing ? "Duraklat" : "Oynat"}
          >
            {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
          </button>

          <div className="transport-step">
            <button
              type="button"
              className="transport-icon"
              onClick={() => seek(currentFrame - 1)}
              aria-label="Bir kare geri"
              title="Bir kare geri (←)"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="transport-icon"
              onClick={() => seek(currentFrame + 1)}
              aria-label="Bir kare ileri"
              title="Bir kare ileri (→)"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <span className="transport-time mono">
            {formatTimecode(currentFrame, spec.fps)}
            <span className="transport-total"> / {formatTimecode(duration, spec.fps)}</span>
          </span>

          <span className="transport-scene mono">
            sahne {String(sceneIndex + 1).padStart(2, "0")}
          </span>

          <div className="transport-spacer" />

          <button
            type="button"
            className={loopScene ? "transport-icon active" : "transport-icon"}
            onClick={onToggleLoopScene}
            aria-label="Sahneyi döngüde oynat"
            title="Sahneyi döngüde oynat"
          >
            <Repeat size={15} />
          </button>
          <button
            type="button"
            className={safeArea ? "transport-icon active" : "transport-icon"}
            onClick={() => setSafeArea((value) => !value)}
            aria-label="Güvenli alanı göster"
            title="Güvenli alan (%5 / %10)"
          >
            <ScanLine size={15} />
          </button>
          <button
            type="button"
            className="transport-icon"
            onClick={onToggleMute}
            aria-label={muted ? "Sesi aç" : "Sesi kapat"}
            title="Sessize al (M)"
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            type="button"
            className="transport-icon"
            onClick={() => playerRef.current?.requestFullscreen()}
            aria-label="Tam ekran"
          >
            <Maximize2 size={15} />
          </button>
        </div>

        <input
          className="scrubber"
          type="range"
          min={0}
          max={duration - 1}
          step={1}
          value={Math.min(currentFrame, duration - 1)}
          onChange={(event) => seek(Number(event.target.value))}
          aria-label="Video konumu"
          aria-valuetext={`${formatTimecode(currentFrame, spec.fps)} / ${formatTimecode(duration, spec.fps)}`}
          style={
            {
              "--fill": `${(Math.min(currentFrame, duration - 1) / Math.max(1, duration - 1)) * 100}%`,
              "--scene": `${(sceneStart / Math.max(1, duration - 1)) * 100}%`,
            } as React.CSSProperties
          }
        />
      </div>
    </section>
  );
};
