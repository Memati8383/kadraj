export type StudioTemplate = "editorial" | "tech" | "minimal";
export type StudioFont = "editorial" | "modern" | "display";
export type StudioBackground = "light" | "dark";
export type SceneLayout =
  | "intro"
  | "feature"
  | "split"
  | "stats"
  | "gallery"
  | "quote"
  | "compare"
  | "list"
  | "outro";

export type StudioTransition =
  | "none"
  | "fade"
  | "slide"
  | "wipe"
  | "clockWipe"
  | "cube"
  | "flip"
  | "blurSlide"
  | "crossZoom"
  | "dreamyZoom"
  | "filmBurn"
  | "pushCut"
  | "dissolve"
  | "iris"
  | "bookFlip"
  | "ripple"
  | "swap"
  | "zoomBlur"
  | "zoomInOut";

/** Görsellere uygulanan piksel efektleri (`@remotion/effects`). */
export type StudioEffect =
  | "none"
  | "blur"
  | "grayscale"
  | "duotone"
  | "vignette"
  | "warm"
  | "grain"
  | "chromatic"
  | "lightLeak"
  | "cold";

/** Başlığa eklenen el çizimi vurgu (`@remotion/rough-notation`). */
export type SceneAnnotation =
  | "none"
  | "circle"
  | "highlight"
  | "underline"
  | "box"
  | "strike"
  | "bracket"
  | "crossed";

export type StudioCaption = {
  text: string;
  startMs: number;
  endMs: number;
  timestampMs?: number | null;
  confidence?: number | null;
};

export type StudioScene = {
  id: string;
  layout: SceneLayout;
  kicker: string;
  title: string;
  subtitle: string;
  bullets: string[];
  images: string[];
  durationInFrames: number;
  /**
   * Sahnenin birincil medyası olarak kullanılan sessiz video
   * (`public/` altında göreli yol). Medya yuvası olan düzenlerde görselin
   * yerini alır; diğer düzenlerde metnin arkasında döngüde oynar.
   */
  video?: string;
  /** Sahneye özel vurgu rengi; boşsa proje vurgusu kullanılır. */
  accent?: string;
  /** Sahneye özel zemin; boşsa proje zemini kullanılır. */
  background?: StudioBackground;
  /** Sahne görsellerine uygulanan efekt. */
  effect?: StudioEffect;
  /** Başlığa eklenen el çizimi vurgu. */
  annotation?: SceneAnnotation;
  /** Açılış/kapanış sahnelerinde oynatılan animasyonlu emoji adı. */
  emoji?: string;
};

export type TtsEngineId = "antalia" | "ema-lightning" | "piper";

/** Arayüzde ve klip etiketlerinde kullanılan seslendirme motoru adları. */
export const TTS_ENGINE_LABELS: Record<TtsEngineId, string> = {
  antalia: "Antalia-2 Mini",
  "ema-lightning": "EMA Lightning",
  piper: "Piper DFKI",
};

export const TTS_ENGINES: TtsEngineId[] = ["antalia", "ema-lightning", "piper"];

export type StudioClip = {
  id: string;
  src: string;
  startFrame: number;
  volume: number;
  label?: string;
  /** Kırpılacak kaynak başlangıcı (kare). */
  trimStart?: number;
  /** Kaynaktan çalınacak kare sayısı; boşsa sesin tamamı. */
  playFrames?: number;
  /** Kaynağın toplam süresi (kare); dalga formu ve ducking için ölçülür. */
  durationFrames?: number;
  /** Giriş ses seviyesi geçişi (saniye). */
  fadeInSeconds?: number;
  /** Çıkış ses seviyesi geçişi (saniye). */
  fadeOutSeconds?: number;
  /** Seslendirme üretiminde kullanılan metin; düzenlenip yeniden üretilebilir. */
  text?: string;
  /** Seslendirme üretiminde kullanılan konuşma hızı. */
  speed?: number;
  /** Klibi üreten seslendirme motoru; yeniden üretimde aynı motor kullanılır. */
  engine?: TtsEngineId;
};

export type StudioMusic = {
  src: string;
  volume: number;
  fadeInSeconds?: number;
  fadeOutSeconds?: number;
  /** Seslendirme sırasında müziği otomatik kıs. */
  ducking?: boolean;
  /** Ducking sırasında kalan ses oranı (0–1). */
  duckAmount?: number;
};

export type StudioRenderPreset = "draft" | "balanced" | "high";

export type StudioSpec = {
  version: 1 | 2;
  id: string;
  name: string;
  template: StudioTemplate;
  font: StudioFont;
  background: StudioBackground;
  accent: string;
  width: number;
  height: number;
  fps: number;
  scenes: StudioScene[];
  music: StudioMusic | null;
  voiceovers: StudioClip[];
  sfx: StudioClip[];
  updatedAt: string;
  /** Sahneler arası geçiş türü. */
  transition?: StudioTransition;
  /** Geçiş süresi (kare). */
  transitionFrames?: number;
  /** Render kalite ön ayarı. */
  renderPreset?: StudioRenderPreset;
  /** Yeni seslendirmelerde varsayılan motor. */
  ttsEngine?: TtsEngineId;
  /** Gerçek transkriptten gelen zaman kodlu altyazılar. */
  captions?: StudioCaption[];
  /** Altyazı katmanını göster. */
  captionsEnabled?: boolean;
  /** Geçişlerde ve sahnelerde deneysel hareket bulanıklığı. */
  motionBlur?: boolean;
  /** Son karede küçük bir marka satırı göster. */
  watermark?: string;
  /** Sağ üstte gösterilen marka logosu (public/ altında göreli yol). */
  logo?: string;
};

export type TemplatePreset = {
  label: string;
  description: string;
  accent: string;
  background: StudioBackground;
  font: StudioFont;
};

export const TEMPLATE_PRESETS: Record<StudioTemplate, TemplatePreset> = {
  editorial: {
    label: "Editoryal",
    description: "Kâğıt dokusu, serif başlıklar ve kobalt vurgu.",
    accent: "#1F4FD8",
    background: "light",
    font: "editorial",
  },
  tech: {
    label: "Tech",
    description: "Koyu zemin, neon vurgu ve modern sans başlıklar.",
    accent: "#35E0D0",
    background: "dark",
    font: "modern",
  },
  minimal: {
    label: "Minimal",
    description: "Genel kullanım. Sade, yüksek kontrast ve turuncu vurgu.",
    accent: "#FF5C35",
    background: "light",
    font: "display",
  },
};

export const FONT_LABELS: Record<StudioFont, string> = {
  editorial: "Editoryal serif",
  modern: "Modern sans",
  display: "Cesur başlık",
};

export const LAYOUT_LABELS: Record<SceneLayout, string> = {
  intro: "Açılış",
  feature: "Özellik",
  split: "Bölünmüş",
  stats: "İstatistik",
  gallery: "Galeri",
  quote: "Alıntı",
  compare: "Karşılaştırma",
  list: "Numaralı liste",
  outro: "Kapanış",
};

export const TRANSITION_LABELS: Record<StudioTransition, string> = {
  none: "Yok",
  fade: "Kararma",
  slide: "Kaydırma",
  wipe: "Perde",
  clockWipe: "Saat perdesi",
  cube: "Küp dönüşü",
  flip: "Kapak dönüşü",
  blurSlide: "Bulanık kayma",
  crossZoom: "Çapraz zoom",
  dreamyZoom: "Rüya zoom",
  filmBurn: "Film yanığı",
  pushCut: "İtişli kesme",
  dissolve: "Çözülme",
  iris: "İris",
  bookFlip: "Kitap sayfası",
  ripple: "Dalgalanma",
  swap: "Takas",
  zoomBlur: "Zoom bulanıklığı",
  zoomInOut: "İçeri-dışarı zoom",
};

export const EFFECT_LABELS: Record<StudioEffect, string> = {
  none: "Yok",
  blur: "Yumuşak odak",
  grayscale: "Siyah beyaz",
  duotone: "İki renk",
  vignette: "Vinyet",
  warm: "Sıcak ton",
  grain: "Film greni",
  chromatic: "Renk kayması",
  lightLeak: "Işık sızması",
  cold: "Soğuk ton",
};

export const ANNOTATION_LABELS: Record<SceneAnnotation, string> = {
  none: "Yok",
  circle: "Daire",
  highlight: "Fosforlu",
  underline: "Altı çizili",
  box: "Kutu",
  strike: "Üstü çizili",
  bracket: "Köşeli parantez",
  crossed: "Çarpı",
};

/** Animasyonlu emoji seçicide gösterilen kısa liste. */
export const SCENE_EMOJIS = [
  "sparkles",
  "fire",
  "rocket",
  "star-struck",
  "red-heart",
  "glowing-star",
  "party-popper",
  "light-bulb",
] as const;

export const RENDER_PRESET_LABELS: Record<StudioRenderPreset, string> = {
  draft: "Taslak · hızlı",
  balanced: "Dengeli · 1080p",
  high: "Yüksek · net",
};

const idSeed = Date.now().toString(36);
let idCounter = 0;

export const newId = (prefix = "id"): string =>
  `${prefix}-${idSeed}-${(idCounter++).toString(36)}`;

export const slugify = (value: string): string => {
  const map: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    İ: "i",
    ö: "o",
    ş: "s",
    ü: "u",
    Ç: "c",
    Ğ: "g",
    Ö: "o",
    Ş: "s",
    Ü: "u",
  };
  const normalized = value
    .split("")
    .map((char) => map[char] ?? char)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "video";
};

export const sceneFrames = (scene: StudioScene): number =>
  Math.max(1, Math.round(scene.durationInFrames));

export const clipLengthFrames = (clip: StudioClip, fps: number, fallbackSeconds = 3): number => {
  const trim = Math.max(0, Math.round(clip.trimStart ?? 0));
  const remaining = clip.durationFrames && clip.durationFrames > 0
    ? Math.max(1, Math.round(clip.durationFrames) - trim)
    : Number.POSITIVE_INFINITY;
  const requested = clip.playFrames ?? (Number.isFinite(remaining) ? remaining : Math.max(1, fps * fallbackSeconds));
  return Math.max(1, Math.round(Math.min(remaining, requested)));
};

/** Start-trim helper shared by pointer and keyboard editing. */
export const trimClipStart = (clip: StudioClip, fps: number, shift: number, fallbackSeconds = 3): StudioClip => {
  const trim = Math.max(0, Math.round(clip.trimStart ?? 0));
  const length = clipLengthFrames(clip, fps, fallbackSeconds);
  const bounded = Math.max(-Math.min(trim, clip.startFrame), Math.min(length - 1, Math.round(shift)));
  const nextTrim = trim + bounded;
  const nextLength = Math.max(1, length - bounded);
  const sourceRemaining = clip.durationFrames && clip.durationFrames > 0
    ? Math.max(1, Math.round(clip.durationFrames) - nextTrim)
    : nextLength;
  return {
    ...clip,
    startFrame: clip.startFrame + bounded,
    trimStart: nextTrim > 0 ? nextTrim : undefined,
    playFrames: Math.min(nextLength, sourceRemaining),
  };
};

export const transitionOverlap = (spec: StudioSpec): number => {
  if (!spec.transition || spec.transition === "none" || spec.scenes.length < 2) {
    return 0;
  }
  const requested = Math.max(0, Math.round(spec.transitionFrames ?? 12));
  const shortest = Math.min(...spec.scenes.map(sceneFrames));
  return Math.min(requested, Math.max(0, Math.floor(shortest / 2)));
};

export const studioDuration = (spec: StudioSpec): number =>
  Math.max(
    1,
    spec.scenes.reduce((total, scene) => total + sceneFrames(scene), 0) -
      transitionOverlap(spec) * Math.max(0, spec.scenes.length - 1),
  );

export const sceneStarts = (spec: StudioSpec): number[] => {
  const overlap = transitionOverlap(spec);
  let cursor = 0;
  return spec.scenes.map((scene, index) => {
    const from = cursor - overlap * index;
    cursor += sceneFrames(scene);
    return from;
  });
};

export const clipIsAudibleAt = (
  clip: StudioClip,
  fps: number,
  frame: number,
  fallbackSeconds = 3,
): boolean => {
  const start = Math.max(0, clip.startFrame);
  return frame >= start && frame < start + clipLengthFrames(clip, fps, fallbackSeconds);
};

const LAYOUTS: SceneLayout[] = [
  "intro",
  "feature",
  "split",
  "stats",
  "gallery",
  "quote",
  "compare",
  "list",
  "outro",
];
const TEMPLATES: StudioTemplate[] = ["editorial", "tech", "minimal"];
const FONTS: StudioFont[] = ["editorial", "modern", "display"];
const BACKGROUNDS: StudioBackground[] = ["light", "dark"];
const TRANSITIONS: StudioTransition[] = [
  "none",
  "fade",
  "slide",
  "wipe",
  "clockWipe",
  "cube",
  "flip",
  "blurSlide",
  "crossZoom",
  "dreamyZoom",
  "filmBurn",
  "pushCut",
  "dissolve",
  "iris",
  "bookFlip",
  "ripple",
  "swap",
  "zoomBlur",
  "zoomInOut",
];
const EFFECTS: StudioEffect[] = [
  "none",
  "blur",
  "grayscale",
  "duotone",
  "vignette",
  "warm",
  "grain",
  "chromatic",
  "lightLeak",
  "cold",
];
const ANNOTATIONS: SceneAnnotation[] = [
  "none",
  "circle",
  "highlight",
  "underline",
  "box",
  "strike",
  "bracket",
  "crossed",
];
const PRESETS: StudioRenderPreset[] = ["draft", "balanced", "high"];
const FPS_OPTIONS = [24, 30, 60];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asText = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

const asNumber = (value: unknown, fallback = 0): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const asClamped = (value: unknown, min: number, max: number, fallback: number): number =>
  Math.min(max, Math.max(min, asNumber(value, fallback)));

const asEven = (value: number): number => Math.max(2, Math.round(value / 2) * 2);

const asHex = (value: unknown, fallback: string): string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

const cleanAssetPath = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().replace(/\\/g, "/");
  if (!trimmed || trimmed.startsWith("/") || /^[a-z]:/i.test(trimmed)) {
    return null;
  }
  if (trimmed.split("/").some((part) => part === "..")) {
    return null;
  }
  return trimmed;
};

const normalizeClip = (value: unknown, prefix: string): StudioClip | null => {
  if (!isRecord(value)) {
    return null;
  }
  const src = cleanAssetPath(value.src);
  if (!src) {
    return null;
  }
  const clip: StudioClip = {
    id: asText(value.id).trim() || newId(prefix),
    src,
    startFrame: Math.max(0, Math.round(asNumber(value.startFrame, 0))),
    volume: asClamped(value.volume, 0, 1, 1),
  };
  const label = asText(value.label).trim();
  if (label) {
    clip.label = label;
  }
  const trim = Math.max(0, Math.round(asNumber(value.trimStart, 0)));
  if (trim > 0) {
    clip.trimStart = trim;
  }
  const play = Math.max(0, Math.round(asNumber(value.playFrames, 0)));
  if (play > 0) {
    clip.playFrames = play;
  }
  const duration = Math.max(0, Math.round(asNumber(value.durationFrames, 0)));
  if (duration > 0) {
    clip.durationFrames = duration;
  }
  const fadeIn = asClamped(value.fadeInSeconds, 0, 10, 0);
  const fadeOut = asClamped(value.fadeOutSeconds, 0, 10, 0);
  if (fadeIn > 0) {
    clip.fadeInSeconds = fadeIn;
  }
  if (fadeOut > 0) {
    clip.fadeOutSeconds = fadeOut;
  }
  const text = asText(value.text).trim();
  if (text) {
    clip.text = text;
  }
  const speed = asNumber(value.speed, 0);
  if (speed >= 0.8 && speed <= 1.2) {
    clip.speed = speed;
  }
  if (TTS_ENGINES.includes(value.engine as TtsEngineId)) {
    clip.engine = value.engine as TtsEngineId;
  }
  return clip;
};

export const normalizeSpec = (spec: unknown): StudioSpec => {
  if (!isRecord(spec)) {
    throw new Error("Proje dosyasının biçimi geçersiz; bir proje nesnesi bekleniyor.");
  }
  const source = spec;
  const template: StudioTemplate = TEMPLATES.includes(source.template as StudioTemplate)
    ? (source.template as StudioTemplate)
    : "editorial";
  const preset = TEMPLATE_PRESETS[template];
  const width = asEven(asClamped(source.width, 320, 3840, 1920));
  const height = asEven(asClamped(source.height, 320, 3840, 1080));
  const requestedFps = asNumber(source.fps, 30);
  const fps = requestedFps > 0
    ? FPS_OPTIONS.reduce(
        (closest, option) =>
          Math.abs(option - requestedFps) < Math.abs(closest - requestedFps) ? option : closest,
        30,
      )
    : 30;

  const seenSceneIds = new Set<string>();
  const rawScenes = Array.isArray(source.scenes) ? source.scenes : [];
  const scenes: StudioScene[] = rawScenes.map((entry) => {
    const record = isRecord(entry) ? entry : {};
    const layout: SceneLayout = LAYOUTS.includes(record.layout as SceneLayout)
      ? (record.layout as SceneLayout)
      : "intro";
    let id = asText(record.id).trim() || newId(layout);
    if (seenSceneIds.has(id)) {
      id = newId(layout);
    }
    seenSceneIds.add(id);
    return {
      id,
      layout,
      kicker: asText(record.kicker),
      title: asText(record.title),
      subtitle: asText(record.subtitle),
      bullets: Array.isArray(record.bullets)
        ? record.bullets.filter((item): item is string => typeof item === "string")
        : [],
      images: Array.isArray(record.images)
        ? record.images
            .map(cleanAssetPath)
            .filter((item): item is string => item !== null)
        : [],
      video: cleanAssetPath(record.video) ?? undefined,
      durationInFrames: Math.max(
        1,
        Math.round(asNumber(record.durationInFrames, 120)),
      ),
      accent:
        typeof record.accent === "string" && /^#[0-9a-f]{6}$/i.test(record.accent)
          ? record.accent
          : undefined,
      background: BACKGROUNDS.includes(record.background as StudioBackground)
        ? (record.background as StudioBackground)
        : undefined,
      effect: EFFECTS.includes(record.effect as StudioEffect)
        ? (record.effect as StudioEffect)
        : undefined,
      annotation: ANNOTATIONS.includes(record.annotation as SceneAnnotation)
        ? (record.annotation as SceneAnnotation)
        : undefined,
      emoji:
        typeof record.emoji === "string" && record.emoji.trim()
          ? record.emoji.trim().slice(0, 40)
          : undefined,
    };
  });

  if (scenes.length === 0) {
    scenes.push(createScene("intro"));
  }

  const seenClipIds = new Set<string>();
  const clips = (rows: unknown, prefix: string): StudioClip[] =>
    (Array.isArray(rows) ? rows : [])
      .map((row) => normalizeClip(row, prefix))
      .filter((clip): clip is StudioClip => clip !== null)
      .map((clip) => {
        if (seenClipIds.has(clip.id)) {
          return { ...clip, id: newId(prefix) };
        }
        seenClipIds.add(clip.id);
        return clip;
      });

  const rawMusic = isRecord(source.music) ? source.music : null;
  const musicSrc = rawMusic ? cleanAssetPath(rawMusic.src) : null;
  const music: StudioMusic | null = musicSrc
    ? {
        src: musicSrc,
        volume: asClamped(rawMusic?.volume, 0, 1, 0.16),
        fadeInSeconds: asClamped(rawMusic?.fadeInSeconds, 0, 10, 0),
        fadeOutSeconds: asClamped(rawMusic?.fadeOutSeconds, 0, 10, 0),
        ducking: rawMusic?.ducking !== false,
        duckAmount: asClamped(rawMusic?.duckAmount, 0.05, 1, 0.5),
      }
    : null;

  return {
    version: 2,
    id: asText(source.id).trim() || `studio-${newId("p")}`,
    name: asText(source.name).trim() || "Adsız proje",
    template,
    font: FONTS.includes(source.font as StudioFont)
      ? (source.font as StudioFont)
      : preset.font,
    background: BACKGROUNDS.includes(source.background as StudioBackground)
      ? (source.background as StudioBackground)
      : preset.background,
    accent: asHex(source.accent, preset.accent),
    width,
    height,
    fps,
    scenes,
    music,
    voiceovers: clips(source.voiceovers, "vo").map((clip) => clip.durationFrames
      ? { ...clip, playFrames: clipLengthFrames(clip, fps) } : clip),
    sfx: clips(source.sfx, "sfx").map((clip) => clip.durationFrames
      ? { ...clip, playFrames: clipLengthFrames(clip, fps) } : clip),
    updatedAt: asText(source.updatedAt) || new Date().toISOString(),
    transition: TRANSITIONS.includes(source.transition as StudioTransition)
      ? (source.transition as StudioTransition)
      : source.version === 1
        ? "none"
        : "fade",
    transitionFrames: Math.max(
      0,
      Math.min(60, Math.round(asNumber(source.transitionFrames, 12))),
    ),
    renderPreset: PRESETS.includes(source.renderPreset as StudioRenderPreset)
      ? (source.renderPreset as StudioRenderPreset)
      : "balanced",
    ttsEngine: TTS_ENGINES.includes(source.ttsEngine as TtsEngineId)
      ? (source.ttsEngine as TtsEngineId)
      : "antalia",
    captions: Array.isArray(source.captions)
      ? source.captions
          .map((entry): StudioCaption | null => {
            if (!isRecord(entry)) {
              return null;
            }
            const text = asText(entry.text).trim();
            const startMs = Math.max(0, Math.round(asNumber(entry.startMs, 0)));
            const endMs = Math.max(startMs + 1, Math.round(asNumber(entry.endMs, startMs + 1)));
            if (!text) {
              return null;
            }
            return {
              text,
              startMs,
              endMs,
              timestampMs:
                entry.timestampMs === null
                  ? null
                  : Math.round(asNumber(entry.timestampMs, startMs)),
              confidence:
                entry.confidence === null
                  ? null
                  : asClamped(entry.confidence, 0, 1, 0),
            };
          })
          .filter((entry): entry is StudioCaption => entry !== null)
          .slice(0, 5000)
      : [],
    captionsEnabled: source.captionsEnabled === true,
    motionBlur: source.motionBlur === true,
    watermark: asText(source.watermark).trim().slice(0, 80),
    logo: asText(source.logo).trim().slice(0, 400),
  };
};

/**
 * Kare hızını değiştirirken tüm kare tabanlı zamanlamaları oranlar.
 * Böylece sahnelerin ve ses kliplerinin saniye cinsinden konumu korunur.
 */
export const convertSpecFps = (spec: StudioSpec, nextFps: number): StudioSpec => {
  if (!FPS_OPTIONS.includes(nextFps) || nextFps === spec.fps) {
    return spec;
  }
  const ratio = nextFps / spec.fps;
  const scale = (value: number): number => Math.round(value * ratio);
  const scaleOptional = (value: number | undefined): number | undefined =>
    value === undefined ? undefined : Math.max(0, scale(value));

  const scaleClip = (clip: StudioClip): StudioClip => ({
    ...clip,
    startFrame: Math.max(0, scale(clip.startFrame)),
    trimStart: scaleOptional(clip.trimStart),
    playFrames: scaleOptional(clip.playFrames),
    durationFrames: scaleOptional(clip.durationFrames),
  });

  return {
    ...spec,
    fps: nextFps,
    scenes: spec.scenes.map((scene) => ({
      ...scene,
      durationInFrames: Math.max(1, scale(scene.durationInFrames)),
    })),
    transitionFrames:
      spec.transitionFrames === undefined
        ? undefined
        : Math.max(0, scale(spec.transitionFrames)),
    voiceovers: spec.voiceovers.map(scaleClip),
    sfx: spec.sfx.map(scaleClip),
    updatedAt: new Date().toISOString(),
  };
};

export const createScene = (layout: SceneLayout): StudioScene => {
  const defaults: Record<SceneLayout, Omit<StudioScene, "id" | "layout">> = {
    intro: {
      kicker: "TANITIM",
      title: "Yeni bir başlangıç",
      subtitle: "Kısa, net ve akılda kalan bir açılış.",
      bullets: [],
      images: [],
      durationInFrames: 120,
    },
    feature: {
      kicker: "ÖZELLİK",
      title: "Öne çıkan özellik",
      subtitle: "Bu özelliğin ne yaptığını tek cümleyle anlat.",
      bullets: ["Hızlı", "Güvenli", "Kolay"],
      images: [],
      durationInFrames: 180,
    },
    split: {
      kicker: "DETAY",
      title: "Detayları göster",
      subtitle: "Görseli solda, anlatımı sağda kullan.",
      bullets: [],
      images: [],
      durationInFrames: 180,
    },
    stats: {
      kicker: "RAKAMLAR",
      title: "Tek bakışta",
      subtitle: "",
      bullets: ["12|Kullanıcı", "99|Memnuniyet", "3|Dakika"],
      images: [],
      durationInFrames: 120,
    },
    gallery: {
      kicker: "GALERİ",
      title: "Ekranlara göz at",
      subtitle: "",
      bullets: [],
      images: [],
      durationInFrames: 180,
    },
    quote: {
      kicker: "ALINTI",
      title: "“Az, çoktur.”",
      subtitle: "— Mies van der Rohe",
      bullets: [],
      images: [],
      durationInFrames: 150,
    },
    compare: {
      kicker: "KARŞILAŞTIRMA",
      title: "Önce ve sonra",
      subtitle: "İki yaklaşımı yan yana koy.",
      bullets: ["Eski yol|Yavaş ve dağınık", "Yeni yol|Hızlı ve derli toplu"],
      images: [],
      durationInFrames: 180,
    },
    list: {
      kicker: "ADIMLAR",
      title: "Üç adımda başla",
      subtitle: "",
      bullets: ["Şablonu seç", "Metni yaz", "Render al"],
      images: [],
      durationInFrames: 180,
    },
    outro: {
      kicker: "KAPANIŞ",
      title: "Şimdi yayında",
      subtitle: "Hemen deneyin.",
      bullets: [],
      images: [],
      durationInFrames: 120,
    },
  };

  return {
    id: newId(layout),
    layout,
    ...defaults[layout],
  };
};

export const createStudioSpec = (
  template: StudioTemplate,
  name: string,
): StudioSpec => {
  const preset = TEMPLATE_PRESETS[template];
  return {
    version: 2,
    id: `${slugify(name).slice(0, 40)}-${newId("p")}`,
    name,
    template,
    font: preset.font,
    background: preset.background,
    accent: preset.accent,
    width: 1920,
    height: 1080,
    fps: 30,
    scenes: [
      {
        ...createScene("intro"),
        kicker: "YENİ PROJE",
        title: name,
        subtitle: "Birkaç düzenlemeyle hazır.",
      },
      createScene("feature"),
      createScene("outro"),
    ],
    music: null,
    voiceovers: [],
    sfx: [],
    transition: "fade",
    transitionFrames: 12,
    renderPreset: "balanced",
    ttsEngine: "antalia",
    captions: [],
    captionsEnabled: false,
    motionBlur: false,
    watermark: "",
    logo: "",
    updatedAt: new Date().toISOString(),
  };
};

export const DEFAULT_STUDIO_SPEC: StudioSpec = {
  version: 2,
  id: "studio-demo",
  name: "Kadraj — Örnek Proje",
  template: "editorial",
  font: "editorial",
  background: "light",
  accent: "#1F4FD8",
  width: 1920,
  height: 1080,
  fps: 30,
  scenes: [
    {
      id: "demo-intro",
      layout: "intro",
      kicker: "KADRAJ · TANITIM",
      title: "Mürekkep &\nkâğıt.",
      subtitle: "Yapay zekâ sohbeti, okunabilir bir editoryal deneyime dönüşüyor.",
      bullets: [],
      images: [],
      durationInFrames: 120,
    },
    {
      id: "demo-feature",
      layout: "feature",
      kicker: "01 — SOHBET",
      title: "Yazışma,\nkâğıda dökülmüş gibi.",
      subtitle:
        "Uzun yanıtlar Newsreader ile okunur, kod blokları IBM Plex Mono ile hizalanır.",
      bullets: ["Gerçek zamanlı yanıt", "Akıllı web araması", "Açık ve koyu tema"],
      images: ["projects/niko/shots/chat-thread-light.png"],
      durationInFrames: 180,
    },
    {
      id: "demo-stats",
      layout: "stats",
      kicker: "02 — RAKAMLAR",
      title: "Tek bakışta",
      subtitle: "",
      bullets: ["7|Sahne", "50|Saniye", "3|Tema"],
      images: [],
      durationInFrames: 120,
    },
    {
      id: "demo-outro",
      layout: "outro",
      kicker: "KAPANIŞ",
      title: "Şimdi yayında",
      subtitle: "yerel video atölyesi",
      bullets: [],
      images: [],
      durationInFrames: 120,
    },
  ],
  music: null,
  voiceovers: [],
  sfx: [],
  transition: "fade",
  transitionFrames: 12,
  renderPreset: "balanced",
  ttsEngine: "antalia",
  captions: [],
  captionsEnabled: false,
  motionBlur: false,
  watermark: "",
  logo: "",
  updatedAt: new Date().toISOString(),
};
