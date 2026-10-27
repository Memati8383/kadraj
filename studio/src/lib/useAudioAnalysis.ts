import { useEffect, useState } from "react";
import type { AudioAnalysis } from "./audio";
import { analyzeAudio, getAudioAnalysis } from "./audio";

/** Ses dosyasının dalga formu verisini (önbellekli) döndürür. */
export const useAudioAnalysis = (src: string | null): AudioAnalysis | null => {
  const [analysis, setAnalysis] = useState<AudioAnalysis | null>(() =>
    src ? getAudioAnalysis(src) : null,
  );

  useEffect(() => {
    if (!src) {
      setAnalysis(null);
      return;
    }
    const cached = getAudioAnalysis(src);
    if (cached) {
      setAnalysis(cached);
      return;
    }
    let cancelled = false;
    void analyzeAudio(src).then((result) => {
      if (!cancelled) {
        setAnalysis(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  return analysis;
};
