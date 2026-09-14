import { Easing, Sequence, isHtmlInCanvasSupported } from "remotion";
import {
  TransitionSeries,
  linearTiming,
  type TransitionPresentation,
} from "@remotion/transitions";
import { bookFlip } from "@remotion/transitions/book-flip";
import { blurSlide } from "@remotion/transitions/blur-slide";
import { clockWipe } from "@remotion/transitions/clock-wipe";
import { crossZoom } from "@remotion/transitions/cross-zoom";
import { cube } from "@remotion/transitions/cube";
import { dissolve } from "@remotion/transitions/dissolve";
import { dreamyZoom } from "@remotion/transitions/dreamy-zoom";
import { fade } from "@remotion/transitions/fade";
import { filmBurn } from "@remotion/transitions/film-burn";
import { flip } from "@remotion/transitions/flip";
import { iris } from "@remotion/transitions/iris";
import { pushCut } from "@remotion/transitions/push-cut";
import { ripple } from "@remotion/transitions/ripple";
import { slide } from "@remotion/transitions/slide";
import { swap } from "@remotion/transitions/swap";
import { wipe } from "@remotion/transitions/wipe";
import { zoomBlur } from "@remotion/transitions/zoom-blur";
import { zoomInOut } from "@remotion/transitions/zoom-in-out";
import type { StudioScene, StudioSpec, StudioTransition } from "./types";
import { sceneFrames, sceneStarts, transitionOverlap } from "./types";

type AnyPresentation = TransitionPresentation<Record<string, unknown>>;

const asPresentation = (presentation: unknown): AnyPresentation =>
  presentation as AnyPresentation;

/**
 * HtmlInCanvas tabanlı geçişler Chrome 149+ ve kapalı bir deneysel bayrak
 * gerektirir. Bu ortamda desteklenmiyorsa görünür bir geçişe düşeriz; böylece
 * render hatası yerine her zaman oynatılabilir bir sonuç çıkar.
 */
const htmlInCanvasReady = (): boolean => {
  try {
    return isHtmlInCanvasSupported();
  } catch {
    return false;
  }
};

/** Seçilen geçişi `@remotion/transitions` sunumuna çevirir. */
export const getTransitionPresentation = (
  kind: StudioTransition,
  width: number,
  height: number,
): AnyPresentation => {
  const advanced = htmlInCanvasReady();

  switch (kind) {
    case "fade":
      return asPresentation(fade());
    case "slide":
      return asPresentation(slide({ direction: "from-right" }));
    case "wipe":
      return asPresentation(wipe({ direction: "from-left" }));
    case "clockWipe":
      return asPresentation(clockWipe({ width, height }));
    case "cube":
      return asPresentation(cube({ direction: "from-right" }));
    case "flip":
      return asPresentation(flip({ direction: "from-right" }));
    case "blurSlide":
      return advanced
        ? asPresentation(blurSlide({ direction: "from-right", blur: 18 }))
        : asPresentation(slide({ direction: "from-right" }));
    case "crossZoom":
      return advanced
        ? asPresentation(crossZoom({ strength: 1.4 }))
        : asPresentation(cube({ direction: "from-right" }));
    case "dreamyZoom":
      return advanced
        ? asPresentation(dreamyZoom({ rotation: 0.04, scale: 1.2 }))
        : asPresentation(fade());
    case "filmBurn":
      return advanced ? asPresentation(filmBurn({ seed: 42 })) : asPresentation(fade());
    case "pushCut":
      return asPresentation(
        pushCut({ cutProgress: 0.5, flashColor: "#FFFFFF", flashOpacity: 0.35 }),
      );
    case "dissolve":
      return advanced
        ? asPresentation(dissolve({ intensity: 0.8 }))
        : asPresentation(fade());
    case "iris":
      return asPresentation(iris({ width, height }));
    case "bookFlip":
      return advanced
        ? asPresentation(bookFlip({ direction: "from-right" }))
        : asPresentation(flip({ direction: "from-right" }));
    case "ripple":
      return advanced ? asPresentation(ripple({})) : asPresentation(fade());
    case "swap":
      return advanced ? asPresentation(swap({})) : asPresentation(cube({ direction: "from-right" }));
    case "zoomBlur":
      return advanced ? asPresentation(zoomBlur({})) : asPresentation(crossZoom({ strength: 1.2 }));
    case "zoomInOut":
      return advanced ? asPresentation(zoomInOut({})) : asPresentation(fade());
    case "none":
    default:
      return asPresentation(fade());
  }
};

/**
 * Sahneleri gerçek A/B geçişleriyle birleştirir.
 *
 * Süre hesabı `studioDuration()` ile aynı kalır: her geçiş iki sahnenin
 * arasında `overlap` kare yer kaplar, toplam süre `toplam - overlap × (n-1)`.
 * Geçiş yoksa sıralı `Sequence`'lere düşer.
 */
export const SceneTransitionSeries: React.FC<{
  spec: StudioSpec;
  renderScene: (scene: StudioScene, index: number) => React.ReactNode;
  wrapScene?: (content: React.ReactNode, scene: StudioScene, index: number) => React.ReactNode;
}> = ({ spec, renderScene, wrapScene }) => {
  const overlap = transitionOverlap(spec);
  const kind = spec.transition ?? "none";
  const scenes = spec.scenes;
  const starts = sceneStarts(spec);

  const content = (scene: StudioScene, index: number): React.ReactNode => {
    const rendered = renderScene(scene, index);
    return wrapScene ? wrapScene(rendered, scene, index) : rendered;
  };

  if (scenes.length === 0) {
    return null;
  }

  if (scenes.length === 1 || overlap <= 0 || kind === "none") {
    return (
      <>
        {scenes.map((scene, index) => (
          <Sequence
            key={scene.id}
            from={starts[index] === 0 ? undefined : starts[index]}
            durationInFrames={sceneFrames(scene)}
            name={`${String(index + 1).padStart(2, "0")} ${scene.layout}`}
            premountFor={30}
          >
            {content(scene, index)}
          </Sequence>
        ))}
      </>
    );
  }

  const presentation = getTransitionPresentation(kind, spec.width, spec.height);
  const timing = linearTiming({
    durationInFrames: overlap,
    easing: Easing.inOut(Easing.cubic),
  });

  const nodes: React.ReactNode[] = [];
  scenes.forEach((scene, index) => {
    nodes.push(
      <TransitionSeries.Sequence
        key={scene.id}
        durationInFrames={sceneFrames(scene)}
        premountFor={30}
        name={`${String(index + 1).padStart(2, "0")} ${scene.layout}`}
      >
        {content(scene, index)}
      </TransitionSeries.Sequence>,
    );
    if (index < scenes.length - 1) {
      nodes.push(
        <TransitionSeries.Transition
          key={`transition-${scene.id}`}
          presentation={presentation}
          timing={timing}
        />,
      );
    }
  });

  return <TransitionSeries>{nodes}</TransitionSeries>;
};
