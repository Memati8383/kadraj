import { useEffect, useMemo, useState } from "react";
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
import { toMessage } from "../lib/errors";
import type { StudioSpec } from "../../../src/videos/studio";
import { assetUrl } from "../../../src/videos/studio";
import { preloadAudio, preloadImage, preloadVideo } from "@remotion/preload";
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
  const [rate, setRate] = useState(1);
  const duration = Math.max(1, totalFrames(spec));
  const sceneStart = starts(spec)[sceneIndex] ?? 0;
  const scene = spec.scenes[sceneIndex];
  /*
   * Player `outFrame` dahil (inclusive) son karedir ve en fazla
   * `durationInFrames - 1` olabilir. Son sahnenin bitişi tam süreye denk
   * geldiği için üst sınırla kırpılıyor; aksi halde sahne döngüsü hata verir.
   */
  const sceneEnd = scene
    ? Math.min(
        duration - 1,
        sceneStart + Math.max(1, Math.round(scene.durationInFrames)) - 1,
      )
    : null;
  const RATES = [0.5, 1, 1.5, 2];

  const cycleRate = (): void => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    setRate(next);
  };

  useEffect(() => {
    const player = playerRef.current;
    if (!player) {
      return;
    }

    const handleFrame = (event: { detail: { frame: number } }): void => onFrame(event.detail.frame);    const handlePlay = (): void => onPlaying(true);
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

  /*
   * İlk sahne(lar)in medyasını önizlemede önden çeker. `@remotion/preload`
   * yalnızca tarayıcı önbelleğini kullanır; render davranışını değiştirmez.
   * Proje veya sahne medyası değiştiğinde liste yeniden hesaplanır.
   */
  const preloadSources = useMemo(() => {
    const sources = new Set<string>();
    for (const scene of spec.scenes.slice(0, 2)) {
      if (scene.video) {
        sources.add(scene.video);
      }
      for (const image of scene.images.slice(0, 4)) {
        sources.add(image);
      }
    }
    for (const clip of spec.voiceovers.slice(0, 2)) {
      sources.add(clip.src);
    }
    return [...sources];
  }, [spec.scenes, spec.voiceovers]);

  useEffect(() => {
    const disposers: (() => void)[] = [];
    for (const src of preloadSources) {
      const url = assetUrl(src);
      if (!url) {
        continue;
      }
      try {
        if (/\.(mp4|m4v|mov|webm|mkv)$/i.test(src)) {
          disposers.push(preloadVideo(url));
        } else if (/\.(wav|mp3|m4a|ogg|flac|aac)$/i.test(src)) {
          disposers.push(preloadAudio(url));
        } else {
          disposers.push(preloadImage(url));
        }
      } catch {
        // Ön yükleme desteklenmiyorsa oynatma normal akışına döner.
      }
    }

    return () => {
      for (const dispose of disposers) {
        dispose();
      }
    };
  }, [preloadSources]);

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
          aria-hidden="true"
          inert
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
            playbackRate={rate}
            preservePitch
            audioContextMode="keep-alive"
            numberOfSharedAudioTags={8}
            defaultPremountInSeconds={1.5}
            moveToBeginningWhenEnded
            preferredEffectBackend="auto"
            loop={loopScene}
            inFrame={loopScene ? sceneStart : null}
            outFrame={loopScene ? sceneEnd : null}
            renderLoading={() => (
              <div className="player-loading mono">kare hazırlanıyor…</div>
            )}
            errorFallback={({ error }) => (
              <div className="player-error">
                <span className="mono">önizleme hatası</span>
                <p>{toMessage(error)}</p>
              </div>
            )}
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
            className={rate === 1 ? "transport-icon" : "transport-icon active"}
            onClick={cycleRate}
            aria-label={`Oynatma hızı ${rate.toString().replace(".", ",")}×`}
            title="Oynatma hızı (0,5× / 1× / 1,5× / 2×)"
          >
            <span className="transport-rate mono">{rate.toString().replace(".", ",")}×</span>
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
