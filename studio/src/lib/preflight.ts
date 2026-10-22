import type { StudioClip, StudioScene, StudioSpec } from "../../../src/videos/studio/types.ts";
import {
  clipLengthFrames,
  sceneFrames,
  sceneStarts,
  studioDuration,
  transitionOverlap,
} from "../../../src/videos/studio/types.ts";

export type PreflightSeverity = "error" | "warning";

export type PreflightIssue = {
  code: string;
  severity: PreflightSeverity;
  title: string;
  detail: string;
  /** Sorun belirli bir sahneye aitse sıfır tabanlı dizin. */
  sceneIndex?: number;
};

export type PreflightOptions = {
  /**
   * Projede kullanılabilen medya yolları (`public/` altındaki göreli yollar).
   * `null`/`undefined` verilirse eksik dosya kontrolü atlanır; kütüphane
   * okunamayan ortamlarda yanlış hata üretmemek için.
   */
  knownAssets?: Set<string> | null;
};

const normalizeAsset = (value: string): string =>
  value.trim().replace(/\\/g, "/").replace(/^\/+/, "");

const sceneName = (scene: StudioScene, index: number): string => {
  const title = scene.title.split("\n")[0]?.trim();
  return title || `Sahne ${index + 1}`;
};

const overlaps = (
  leftStart: number,
  leftEnd: number,
  rightStart: number,
  rightEnd: number,
): boolean => leftStart < rightEnd && rightStart < leftEnd;

/**
 * Render öncesi teslim kontrolü. Saf fonksiyondur; aynı spec için aynı sonucu
 * verir ve hiçbir dosyaya yazmaz. Hatalar render'ı engellemek, uyarılar ise
 * yalnızca bilgi vermek için kullanılır.
 */
export const runPreflight = (
  spec: StudioSpec,
  options: PreflightOptions = {},
): PreflightIssue[] => {
  const issues: PreflightIssue[] = [];
  const known = options.knownAssets ?? null;
  const totalFrames = studioDuration(spec);
  const totalMs = (totalFrames / Math.max(1, spec.fps)) * 1000;
  const starts = sceneStarts(spec);

  if (spec.scenes.length === 0) {
    issues.push({
      code: "no-scenes",
      severity: "error",
      title: "Sahne yok",
      detail: "En az bir sahne eklemeden video üretilemez.",
    });
    return issues;
  }

  const checkAsset = (path: string, context: string, sceneIndex?: number): void => {
    if (!known || !path.trim()) {
      return;
    }
    if (!known.has(normalizeAsset(path))) {
      issues.push({
        code: "missing-asset",
        severity: "error",
        title: "Medya bulunamadı",
        detail: `${context}: ${path} dosyası public/ altında yok. Sahneyi düzenle ya da dosyayı yeniden ekle.`,
        sceneIndex,
      });
    }
  };

  const needsImage = new Set<StudioScene["layout"]>(["feature", "split", "gallery"]);
  let untitled = 0;

  spec.scenes.forEach((scene, index) => {
    const name = sceneName(scene, index);
    if (!scene.title.trim()) {
      untitled += 1;
    }
    if (sceneFrames(scene) < spec.fps) {
      issues.push({
        code: "short-scene",
        severity: "warning",
        title: "Kısa sahne",
        detail: `${name} bir saniyeden kısa. Metin okunmadan geçebilir.`,
        sceneIndex: index,
      });
    }
    if (
      needsImage.has(scene.layout) &&
      !scene.video &&
      scene.images.filter(Boolean).length === 0
    ) {
      issues.push({
        code: "missing-image",
        severity: "warning",
        title: "Görsel seçilmedi",
        detail: `${name} sahnesinde render'a "GÖRSEL SEÇ" yer tutucusu girecek.`,
        sceneIndex: index,
      });
    }
    if (scene.video) {
      checkAsset(scene.video, `${name} videosu`, index);
    }
    scene.images.filter(Boolean).forEach((image) => {
      checkAsset(image, `${name} görseli`, index);
    });
    if (scene.layout === "stats") {
      const broken = scene.bullets.filter(
        (bullet) => bullet.trim() && !bullet.includes("|"),
      );
      if (broken.length > 0) {
        issues.push({
          code: "stats-format",
          severity: "warning",
          title: "Rakam biçimi",
          detail: `${name}: ${broken.length} satırda "değer|etiket" ayırıcısı yok.`,
          sceneIndex: index,
        });
      }
    }
    if (scene.layout === "compare") {
      const broken = scene.bullets.filter(
        (bullet) => bullet.trim() && !bullet.includes("|"),
      );
      if (broken.length > 0) {
        issues.push({
          code: "compare-format",
          severity: "warning",
          title: "Karşılaştırma biçimi",
          detail: `${name}: ${broken.length} satırda "başlık|açıklama" ayırıcısı yok.`,
          sceneIndex: index,
        });
      }
    }
    if (
      (scene.layout === "list" || scene.layout === "compare" || scene.layout === "stats") &&
      scene.bullets.filter((bullet) => bullet.trim()).length === 0
    ) {
      issues.push({
        code: "empty-bullets",
        severity: "warning",
        title: "Madde yok",
        detail: `${name} düzeni maddelerle çalışır; en az bir madde ekle.`,
        sceneIndex: index,
      });
    }
  });

  if (untitled > 0) {
    issues.push({
      code: "untitled-scenes",
      severity: "warning",
      title: "Başlıksız sahne",
      detail: `${untitled} sahnede başlık boş. Rayda ve videoda okunaklı bir başlık kullan.`,
    });
  }

  const requestedOverlap = Math.max(0, Math.round(spec.transitionFrames ?? 12));
  const effectiveOverlap = transitionOverlap(spec);
  if (
    spec.transition &&
    spec.transition !== "none" &&
    spec.scenes.length > 1 &&
    requestedOverlap > effectiveOverlap
  ) {
    issues.push({
      code: "transition-clamped",
      severity: "warning",
      title: "Geçiş süresi kırpılacak",
      detail: `İstenen ${requestedOverlap} kare, en kısa sahnenin yarısına göre ${effectiveOverlap} kareye indirilecek.`,
    });
  }

  const audioEntries: Array<{ clip: StudioClip; label: string }> = [
    ...spec.voiceovers.map((clip, index) => ({
      clip,
      label: clip.label?.trim() || `Seslendirme ${index + 1}`,
    })),
    ...spec.sfx.map((clip, index) => ({
      clip,
      label: clip.label?.trim() || `Efekt ${index + 1}`,
    })),
  ];

  spec.voiceovers.forEach((clip, index) => {
    checkAsset(clip.src, `Seslendirme ${index + 1}`);
  });
  spec.sfx.forEach((clip, index) => {
    checkAsset(clip.src, `Ses efekti ${index + 1}`);
  });
  if (spec.music) {
    checkAsset(spec.music.src, "Müzik");
  }
  if (spec.logo) {
    checkAsset(spec.logo, "Marka logosu");
  }

  audioEntries.forEach(({ clip, label }) => {
    const start = Math.max(0, clip.startFrame);
    const length = clipLengthFrames(clip, spec.fps);
    const end = start + length;
    if (start >= totalFrames) {
      issues.push({
        code: "clip-outside",
        severity: "error",
        title: "Ses video dışında",
        detail: `${label} ${start}. karede başlıyor; video ${totalFrames} kare.`,
      });
    } else if (end > totalFrames) {
      issues.push({
        code: "clip-overflow",
        severity: "warning",
        title: "Ses süresi taşıyor",
        detail: `${label} ${(length / spec.fps).toFixed(1)} sn; kalan süre ${(
          (totalFrames - start) /
          spec.fps
        ).toFixed(1)} sn. Klip kırpılacak.`,
      });
    }
  });

  const voiceovers = [...spec.voiceovers].sort(
    (left, right) => left.startFrame - right.startFrame,
  );
  voiceovers.forEach((clip, index) => {
    const next = voiceovers[index + 1];
    if (!next) {
      return;
    }
    const leftEnd = clip.startFrame + clipLengthFrames(clip, spec.fps);
    if (next.startFrame < leftEnd) {
      issues.push({
        code: "voiceover-overlap",
        severity: "warning",
        title: "Seslendirmeler üst üste",
        detail: "İki seslendirme aynı anda çalıyor; anlaşılırlık düşebilir.",
      });
    }
  });

  const captions = spec.captions ?? [];
  if (spec.captionsEnabled && captions.length === 0) {
    issues.push({
      code: "captions-empty",
      severity: "warning",
      title: "Altyazı açık ama boş",
      detail: "Altyazı katmanı açık; SRT/VTT içe aktar ya da katmanı kapat.",
    });
  }
  captions.forEach((caption, index) => {
    if (caption.startMs >= caption.endMs) {
      issues.push({
        code: "caption-invalid",
        severity: "warning",
        title: "Altyazı zamanı geçersiz",
        detail: `${index + 1}. satırda bitiş, başlangıçtan önce veya eşit.`,
      });
    }
    if (caption.startMs >= totalMs) {
      issues.push({
        code: "caption-outside",
        severity: "warning",
        title: "Altyazı video dışında",
        detail: `${index + 1}. satır ${(caption.startMs / 1000).toFixed(1)} sn'de; video ${(
          totalMs / 1000
        ).toFixed(1)} sn.`,
      });
    } else if (caption.endMs > totalMs + 1) {
      issues.push({
        code: "caption-overflow",
        severity: "warning",
        title: "Altyazı süresi taşıyor",
        detail: `${index + 1}. satır videonun sonunu ${(
          (caption.endMs - totalMs) /
          1000
        ).toFixed(1)} sn aşıyor.`,
      });
    }
    const previous = captions[index - 1];
    if (previous && overlaps(previous.startMs, previous.endMs, caption.startMs, caption.endMs)) {
      issues.push({
        code: "caption-overlap",
        severity: "warning",
        title: "Altyazılar çakışıyor",
        detail: `${index}. ve ${index + 1}. satırların zaman aralıkları üst üste.`,
      });
    }
  });

  if (totalFrames < spec.fps * 2) {
    issues.push({
      code: "too-short",
      severity: "warning",
      title: "Video çok kısa",
      detail: `Toplam süre ${(totalFrames / spec.fps).toFixed(1)} sn. En az 2 sn önerilir.`,
    });
  }
  if (totalFrames > spec.fps * 300) {
    issues.push({
      code: "too-long",
      severity: "warning",
      title: "Video uzun",
      detail: `Toplam süre ${(totalFrames / spec.fps / 60).toFixed(1)} dk. Render ve dosya boyutu büyür.`,
    });
  }
  if (spec.width * spec.height >= 3840 * 2160) {
    issues.push({
      code: "4k",
      severity: "warning",
      title: "4K render",
      detail: "4K çıktı 1080p'ye göre belirgin biçimde yavaş ve büyük olur.",
    });
  }

  // Sahne başlangıçları ile seslerin ilk saniyede çakışması yaygın bir hatadır;
  // yalnızca ilk sahnenin başlangıcından önce başlayan klipleri bildir.
  if (starts.length > 0) {
    spec.voiceovers.forEach((clip, index) => {
      if (clip.startFrame < 0) {
        issues.push({
          code: "negative-start",
          severity: "warning",
          title: "Negatif ses başlangıcı",
          detail: `Seslendirme ${index + 1} negatif karede başlıyor; 0'a çekilecek.`,
        });
      }
    });
  }

  return issues.sort((left, right) => {
    if (left.severity !== right.severity) {
      return left.severity === "error" ? -1 : 1;
    }
    return left.title.localeCompare(right.title, "tr");
  });
};

export const preflightCounts = (
  issues: PreflightIssue[],
): { errors: number; warnings: number } => ({
  errors: issues.filter((issue) => issue.severity === "error").length,
  warnings: issues.filter((issue) => issue.severity === "warning").length,
});
