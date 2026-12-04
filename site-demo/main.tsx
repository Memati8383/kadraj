import type { ComponentType } from "react";

/**
 * Remotion `staticFile()` varsayılan olarak kök mutlak yol üretir
 * (`/fonts/...`). Site GitHub Pages'te bir alt dizin altında yayınlandığı
 * için taban yolu, oynatıcının bulunduğu klasöre ayarlanır. Bu değer,
 * video bileşenleri yüklenmeden önce yazılmalıdır.
 */
const staticBase = new URL(".", window.location.href).pathname.replace(/\/$/, "");
(window as unknown as { remotion_staticBase?: string }).remotion_staticBase = staticBase;

/**
 * `@remotion/player` dinamik olarak yüklendiği için bileşenin `inputProps`
 * jeneriği kayboluyor; oynatıcıyı geniş bir bileşen tipine indirgeyip
 * prop'ları doğrudan veriyoruz.
 */
type AnyPlayer = ComponentType<Record<string, unknown>>;

async function boot() {
  const root = document.getElementById("root");
  if (!root) return;

  const [{ StrictMode, createElement }, { createRoot }, studio, player] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/videos/studio"),
    import("@remotion/player"),
  ]);

  const { StudioFilm, STORY_PRESETS, STORY_ORDER, createStudioSpecFromStory, studioDuration } =
    studio;
  const Player = player.Player as unknown as AnyPlayer;

  const params = new URLSearchParams(window.location.search);
  const requested = params.get("story") ?? "";
  const storyId = (STORY_ORDER as string[]).includes(requested)
    ? (requested as (typeof STORY_ORDER)[number])
    : STORY_ORDER[0];

  const story = STORY_PRESETS[storyId];
  const spec = createStudioSpecFromStory(storyId, story.label);
  const durationInFrames = studioDuration(spec);
  const embed = params.has("embed");

  if (embed) document.documentElement.dataset.embed = "true";

  /* Oynatıcı odaktayken Esc tarayıcıya değil iframe'e gider; pencereyi
     kapatma isteğini üst sayfaya ilet. */
  if (embed) {
    window.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      window.parent.postMessage({ type: "kadraj:close-template" }, window.location.origin);
    });
  }

  createRoot(root).render(
    createElement(
      StrictMode,
      null,
      createElement(
        "main",
        { className: "stage" },
        createElement(
          "div",
          {
            className: "frame",
            style: { aspectRatio: `${spec.width} / ${spec.height}` },
          },
          createElement(Player, {
            component: StudioFilm,
            inputProps: { spec },
            durationInFrames,
            fps: spec.fps,
            compositionWidth: spec.width,
            compositionHeight: spec.height,
            controls: true,
            loop: true,
            autoPlay: true,
            clickToPlay: true,
            doubleClickToFullscreen: true,
            style: { width: "100%", height: "100%" },
            acknowledgeRemotionLicense: true,
          }),
        ),
        embed
          ? null
          : createElement(
              "p",
              { className: "hint" },
              `${story.label} · ${Math.round(durationInFrames / spec.fps)} sn · tarayıcı önizlemesi`,
            ),
      ),
    ),
  );
}

void boot();
