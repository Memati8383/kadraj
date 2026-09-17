import type {
  SceneLayout,
  StudioEffect,
  StudioRenderPreset,
  StudioScene,
  StudioSpec,
  StudioTemplate,
  StudioTransition,
} from "./types.ts";
import { createScene, newId, slugify, TEMPLATE_PRESETS } from "./types.ts";

export type StoryPresetId =
  | "product"
  | "social"
  | "howto"
  | "event"
  | "testimonial"
  | "campaign"
  | "company";

/**
 * Hazır hikâye şablonundaki tek sahnenin metin ve süre planı.
 * Medya gömülmez; yalnızca kurgu, metin ve süre taşınır.
 */
export type StorySceneBlueprint = {
  layout: SceneLayout;
  kicker: string;
  title: string;
  subtitle: string;
  bullets?: string[];
  durationInFrames: number;
  effect?: StudioEffect;
  emoji?: string;
};

export type StoryPreset = {
  label: string;
  description: string;
  width: number;
  height: number;
  fps: number;
  scenes: StorySceneBlueprint[];
  transition: StudioTransition;
  transitionFrames: number;
  /** Yeni proje için önerilen görünüm; kullanıcı başka bir görünüm seçebilir. */
  template: StudioTemplate;
  captionsEnabled?: boolean;
  watermark?: string;
  motionBlur?: boolean;
  renderPreset?: StudioRenderPreset;
};

export const STORY_ORDER: StoryPresetId[] = [
  "product",
  "social",
  "howto",
  "event",
  "testimonial",
  "campaign",
  "company",
];

export const STORY_PRESETS: Record<StoryPresetId, StoryPreset> = {
  product: {
    label: "Ürün tanıtımı",
    description:
      "Kanca, öne çıkan özellik, rakamla kanıt ve kapanış çağrısı. Yeni bir ürünü 30 saniyede anlatır.",
    width: 1920,
    height: 1080,
    fps: 30,
    template: "tech",
    transition: "fade",
    transitionFrames: 12,
    scenes: [
      {
        layout: "intro",
        kicker: "YENİ",
        title: "İşini hızlandıran\nyeni bir araç.",
        subtitle: "Ne yaptığını tek cümlede söyle; gerisini sahneler anlatsın.",
        durationInFrames: 180,
      },
      {
        layout: "feature",
        kicker: "ÖZELLİK",
        title: "Kurulumdan sonuca,\ntek akış.",
        subtitle: "Günlük işleri tek yerde topla; dağınık araçları bırak.",
        bullets: ["Tek tıkla kurulum", "Sessiz ve hızlı", "Her cihazda"],
        durationInFrames: 300,
      },
      {
        layout: "stats",
        kicker: "KANIT",
        title: "Rakamlarla.",
        subtitle: "",
        bullets: ["2 dk|Kurulum süresi", "%40|Daha az bekleme", "7/24|Destek"],
        durationInFrames: 240,
      },
      {
        layout: "outro",
        kicker: "ŞİMDİ",
        title: "Denemeye hazır.",
        subtitle: "Ücretsiz başla; istediğin zaman yükselt.",
        durationInFrames: 216,
      },
    ],
  },
  social: {
    label: "Dikey sosyal video",
    description:
      "9:16, 15 saniyelik hızlı akış: kanca, üç madde ve kapanış. Altyazıyı kendi transkriptinden ekle.",
    width: 1080,
    height: 1920,
    fps: 30,
    template: "minimal",
    transition: "slide",
    transitionFrames: 8,
    watermark: "seninmarkan.com",
    motionBlur: true,
    scenes: [
      {
        layout: "intro",
        kicker: "DUR",
        title: "Bunu neden\nşimdi görmelisin?",
        subtitle: "Tek fikir, hızlı tempo.",
        durationInFrames: 150,
      },
      {
        layout: "list",
        kicker: "3 MADDE",
        title: "Neden değerli?",
        subtitle: "",
        bullets: ["Tek fikir", "Hızlı tempo", "Net kapanış"],
        durationInFrames: 180,
      },
      {
        layout: "outro",
        kicker: "CTA",
        title: "Kaydet,\nsonra izle.",
        subtitle: "Devamı profilde.",
        durationInFrames: 136,
      },
    ],
  },
  howto: {
    label: "Eğitim · 3 adım",
    description:
      "Adım adım anlatım: açılış, numaralı adımlar, detay ve kapanış. Bir konuyu 40 saniyede öğretir.",
    width: 1920,
    height: 1080,
    fps: 30,
    template: "editorial",
    transition: "fade",
    transitionFrames: 12,
    scenes: [
      {
        layout: "intro",
        kicker: "NASIL",
        title: "Üç adımda\nhalledin.",
        subtitle: "Önce neye ihtiyacın olduğunu netleştir.",
        durationInFrames: 180,
      },
      {
        layout: "list",
        kicker: "ADIMLAR",
        title: "Yol haritası",
        subtitle: "",
        bullets: ["Hazırla", "Uygula", "Doğrula"],
        durationInFrames: 420,
      },
      {
        layout: "split",
        kicker: "DETAY",
        title: "En sık yapılan hata",
        subtitle: "Görseli solda, çözümü sağda kullan. Adımları kısa tut.",
        bullets: ["Kısa tut", "Tek fikir", "Somut örnek"],
        durationInFrames: 360,
      },
      {
        layout: "outro",
        kicker: "SONUÇ",
        title: "Sıra sende.",
        subtitle: "Kaydet, sonra dene.",
        durationInFrames: 276,
      },
    ],
  },
  event: {
    label: "Etkinlik duyurusu",
    description:
      "Tarih, konu ve kayıt çağrısı. Webinar, lansman veya buluşmayı 20 saniyede duyurur.",
    width: 1920,
    height: 1080,
    fps: 30,
    template: "minimal",
    transition: "clockWipe",
    transitionFrames: 10,
    scenes: [
      {
        layout: "intro",
        kicker: "WEBINAR",
        title: "Canlı yayın:\nürün turu.",
        subtitle: "Tarih ve saati buraya yaz.",
        durationInFrames: 150,
      },
      {
        layout: "feature",
        kicker: "NE OLACAK",
        title: "Soru-cevap dahil",
        subtitle: "Canlıda ekranı paylaş; izleyiciden gelen soruları yanıtla.",
        bullets: ["Canlı demo", "Soru-cevap"],
        durationInFrames: 180,
      },
      {
        layout: "stats",
        kicker: "AYRINTILAR",
        title: "Kaydet",
        subtitle: "",
        bullets: ["12 Ara|20:00", "45 dk|Canlı", "Ücretsiz|Kayıt"],
        durationInFrames: 180,
      },
      {
        layout: "outro",
        kicker: "KAYIT",
        title: "Yerini ayır.",
        subtitle: "Bağlantı açıklamada.",
        durationInFrames: 120,
      },
    ],
  },
  testimonial: {
    label: "Müşteri yorumu",
    description:
      "Tek bir müşteri sözü, öncesi-sonrası ve rakamla kanıt. Örnek metinleri gerçek yorumla değiştir.",
    width: 1920,
    height: 1080,
    fps: 30,
    template: "editorial",
    transition: "dissolve",
    transitionFrames: 14,
    scenes: [
      {
        layout: "intro",
        kicker: "MÜŞTERİ",
        title: "“İş akışımızı\ntek akşamda değiştirdi.”",
        subtitle: "Ada Yılmaz · Nova Studio",
        durationInFrames: 150,
      },
      {
        layout: "split",
        kicker: "ÖNCE",
        title: "Onaylar e-postada kayboluyordu.",
        subtitle: "Her revizyon yeni bir dosya, yeni bir tartışma demekti.",
        bullets: ["Dağınık geri bildirim", "Belirsiz teslim tarihi"],
        durationInFrames: 240,
      },
      {
        layout: "stats",
        kicker: "SONUÇ",
        title: "Altı haftada.",
        subtitle: "",
        bullets: ["3×|Daha hızlı teslim", "%68|Daha az revizyon", "5/5|Ekip memnuniyeti"],
        durationInFrames: 210,
      },
      {
        layout: "quote",
        kicker: "ALINTI",
        title: "“Artık herkes aynı kareye bakıyor.”",
        subtitle: "Ada Yılmaz · Nova Studio",
        durationInFrames: 180,
      },
      {
        layout: "outro",
        kicker: "SIRA SENDE",
        title: "Kendi hikâyeni anlat.",
        subtitle: "İlk video on dakikadan kısa sürer.",
        durationInFrames: 180,
      },
    ],
  },
  campaign: {
    label: "Kampanya · indirim",
    description:
      "Kare format, büyük rakam ve net son tarih. İndirim, lansman veya erken kayıt duyurusu için.",
    width: 1080,
    height: 1080,
    fps: 30,
    template: "minimal",
    transition: "pushCut",
    transitionFrames: 8,
    scenes: [
      {
        layout: "intro",
        kicker: "72 SAAT",
        title: "Yılın\nen net indirimi.",
        subtitle: "Tüm yıllık planlarda %40.",
        durationInFrames: 120,
      },
      {
        layout: "stats",
        kicker: "TEKLİF",
        title: "Kısaca.",
        subtitle: "",
        bullets: ["%40|Tüm planlar", "72 saat|Süre", "0 kod|Gerek yok"],
        durationInFrames: 150,
      },
      {
        layout: "list",
        kicker: "NELER DAHİL",
        title: "Yıllık planda",
        subtitle: "",
        bullets: ["Sınırsız render", "Yedi şablon", "Öncelikli destek"],
        durationInFrames: 180,
      },
      {
        layout: "outro",
        kicker: "SON GÜN",
        title: "Bu gece bitiyor.",
        subtitle: "kadraj.example/kampanya",
        durationInFrames: 150,
      },
    ],
  },
  company: {
    label: "Şirket özeti",
    description:
      "Kurum tanıtımı: konumlandırma, rakamlar, önce-sonra ve vizyon. Yatırımcıya 40 saniyede özet.",
    width: 1920,
    height: 1080,
    fps: 30,
    template: "editorial",
    transition: "fade",
    transitionFrames: 12,
    scenes: [
      {
        layout: "intro",
        kicker: "HAKKIMIZDA",
        title: "On yıldır\nişi büyütüyoruz.",
        subtitle: "Tek cümlelik konumlandırma: kime, neyi, nasıl?",
        durationInFrames: 180,
      },
      {
        layout: "stats",
        kicker: "RAKAMLAR",
        title: "Büyüme",
        subtitle: "",
        bullets: ["120+|Ekip", "18|Ülke", "%99|Erişilebilirlik"],
        durationInFrames: 240,
      },
      {
        layout: "compare",
        kicker: "ÖNCE / SONRA",
        title: "Nereden nereye",
        subtitle: "",
        bullets: ["2015|Tek masada başladık", "2025|Küresel ekiplerle çalışıyoruz"],
        durationInFrames: 240,
      },
      {
        layout: "feature",
        kicker: "VİZYON",
        title: "Sıradaki on yıl",
        subtitle: "Aynı disiplinle daha çok ülke, daha çok ekip.",
        bullets: ["Sürdürülebilir", "Ölçülebilir", "İnsan odaklı"],
        durationInFrames: 300,
      },
      {
        layout: "outro",
        kicker: "İLETİŞİM",
        title: "Birlikte çalışalım.",
        subtitle: "adres@ornek.com",
        durationInFrames: 288,
      },
    ],
  },
};

/** Şablonun toplam süresi; `transitionOverlap` ile aynı kırpma kuralını izler. */
export const storyDurationFrames = (preset: StoryPreset): number => {
  const total = preset.scenes.reduce(
    (sum, scene) => sum + Math.max(1, Math.round(scene.durationInFrames)),
    0,
  );
  if (preset.scenes.length < 2 || preset.transition === "none") {
    return Math.max(1, total);
  }
  const shortest = Math.min(
    ...preset.scenes.map((scene) => Math.max(1, Math.round(scene.durationInFrames))),
  );
  const overlap = Math.min(
    Math.max(0, Math.round(preset.transitionFrames)),
    Math.max(0, Math.floor(shortest / 2)),
  );
  return Math.max(1, total - overlap * (preset.scenes.length - 1));
};

export const storyDurationSeconds = (preset: StoryPreset): number =>
  Math.round(storyDurationFrames(preset) / preset.fps);

/**
 * Hikâye sahnelerini projenin kare hızına ölçekleyerek üretir. Şablonlar
 * 30 fps için yazılmıştır; proje 24/60 fps ise süreler saniye cinsinden
 * korunacak şekilde yeniden hesaplanır.
 */
const buildStoryScenes = (story: StoryPreset, fps: number): StudioScene[] => {
  const ratio = fps / story.fps;
  return story.scenes.map((blueprint) => {
    const base = createScene(blueprint.layout);
    return {
      ...base,
      id: newId(blueprint.layout),
      kicker: blueprint.kicker,
      title: blueprint.title,
      subtitle: blueprint.subtitle,
      bullets: blueprint.bullets ? [...blueprint.bullets] : [],
      durationInFrames: Math.max(1, Math.round(blueprint.durationInFrames * ratio)),
      ...(blueprint.effect ? { effect: blueprint.effect } : {}),
      ...(blueprint.emoji ? { emoji: blueprint.emoji } : {}),
    };
  });
};

export const createStudioSpecFromStory = (
  storyId: StoryPresetId,
  name: string,
  template?: StudioTemplate,
): StudioSpec => {
  const story = STORY_PRESETS[storyId];
  const look = template ?? story.template;
  const lookPreset = TEMPLATE_PRESETS[look];

  const scenes = buildStoryScenes(story, story.fps);

  return {
    version: 2,
    id: `${slugify(name).slice(0, 40)}-${newId("p")}`,
    name,
    template: look,
    font: lookPreset.font,
    background: lookPreset.background,
    accent: lookPreset.accent,
    width: story.width,
    height: story.height,
    fps: story.fps,
    scenes,
    music: null,
    voiceovers: [],
    sfx: [],
    transition: story.transition,
    transitionFrames: story.transitionFrames,
    renderPreset: story.renderPreset ?? "balanced",
    ttsEngine: "antalia",
    captions: [],
    captionsEnabled: story.captionsEnabled ?? false,
    motionBlur: story.motionBlur ?? false,
    watermark: story.watermark ?? "",
    updatedAt: new Date().toISOString(),
  };
};

export type StoryApplyMode = "replace" | "append";

/**
 * Açık bir projeye hazır hikâye akışı uygular.
 *
 * - `replace`: sahne akışını şablonla değiştirir. Proje adı, kimlik, görünüm
 *   ve ses katmanları korunur.
 * - `append`: şablon sahnelerini mevcut akışın sonuna ekler.
 *
 * Şablonun çözünürlüğü ve geçiş ayarları uygulanır; kare hızı korunur ve
 * sahne süreleri saniye cinsinden eşlenecek şekilde ölçeklenir.
 */
export const applyStoryToSpec = (
  spec: StudioSpec,
  storyId: StoryPresetId,
  mode: StoryApplyMode = "replace",
): StudioSpec => {
  const story = STORY_PRESETS[storyId];
  const ratio = spec.fps / story.fps;
  const scenes = buildStoryScenes(story, spec.fps);
  const nextScenes: StudioScene[] = mode === "append" ? [...spec.scenes, ...scenes] : scenes;

  return {
    ...spec,
    width: story.width,
    height: story.height,
    scenes: nextScenes,
    transition: story.transition,
    transitionFrames: Math.max(1, Math.round(story.transitionFrames * ratio)),
    motionBlur: story.motionBlur ?? spec.motionBlur,
    updatedAt: new Date().toISOString(),
  };
};
