import { useCallback, useEffect, useRef, useState } from "react";
import { assetUrl } from "../../../src/videos/studio";

export type AudioPreview = {
  path: string | null;
  playing: boolean;
  duration: number;
  position: number;
  error: string | null;
  /** Aynı parçaya basınca duraklatır/devam ettirir, başka parçaya basınca baştan çalar. */
  toggle: (path: string) => void;
  seek: (seconds: number) => void;
  stop: () => void;
};

/**
 * Seçim ekranlarındaki tek parça önizlemesi. Tarayıcıda tek bir Audio nesnesi
 * tutar; Tauri asset protokolü üzerinden çalar, dosya değişince baştan başlar.
 */
export const useAudioPreview = (): AudioPreview => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pathRef = useRef<string | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const ensure = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = "metadata";
      audio.addEventListener("timeupdate", () =>
        setPosition(audio.currentTime),
      );
      audio.addEventListener("loadedmetadata", () =>
        setDuration(Number.isFinite(audio.duration) ? audio.duration : 0),
      );
      audio.addEventListener("play", () => setPlaying(true));
      audio.addEventListener("pause", () => setPlaying(false));
      audio.addEventListener("ended", () => {
        setPlaying(false);
        setPosition(0);
      });
      audio.addEventListener("error", () => {
        setPlaying(false);
        setError("Bu dosya önizlenemedi.");
      });
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  useEffect(
    () => () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.src = "";
      }
    },
    [],
  );

  const toggle = useCallback(
    (next: string) => {
      const audio = ensure();
      setError(null);
      if (pathRef.current === next) {
        if (audio.paused) {
          void audio.play().catch(() => {
            if (pathRef.current === next) {
              setError("Önizleme başlatılamadı.");
            }
          });
        } else {
          audio.pause();
        }
        return;
      }
      pathRef.current = next;
      setPath(next);
      setPosition(0);
      setDuration(0);
      audio.src = assetUrl(next);
      void audio.play().catch(() => {
        if (pathRef.current === next) {
          setPlaying(false);
          setError("Önizleme başlatılamadı.");
        }
      });
    },
    [ensure],
  );

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    audio.currentTime = seconds;
    setPosition(seconds);
  }, []);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    setPlaying(false);
  }, []);

  return { path, playing, duration, position, error, toggle, seek, stop };
};
