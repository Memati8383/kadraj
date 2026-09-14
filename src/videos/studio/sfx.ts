/**
 * Yerel ses efekti kataloğu.
 *
 * `@remotion/sfx` paketindeki dosyalar `public/sfx/` altına kopyalandı; böylece
 * masaüstü uygulaması çevrimdışıyken de render sesi bulur. Dosyalar -3 dB peak
 * seviyesine normalize edilmiştir.
 */
export type StudioSfxCategory = "click" | "transition" | "accent";

export type StudioSfxPreset = {
  /** `public/` altındaki göreli yol. */
  src: string;
  label: string;
  category: StudioSfxCategory;
};

export const STUDIO_SFX_CATEGORY_LABELS: Record<StudioSfxCategory, string> = {
  click: "Tıklama",
  transition: "Geçiş",
  accent: "Vurgu",
};

export const STUDIO_SFX: StudioSfxPreset[] = [
  { src: "sfx/whoosh.wav", label: "Whoosh", category: "transition" },
  { src: "sfx/whip.wav", label: "Whip", category: "transition" },
  { src: "sfx/page-turn.wav", label: "Sayfa çevirme", category: "transition" },
  { src: "sfx/switch.wav", label: "Arayüz anahtarı", category: "click" },
  { src: "sfx/mouse-click.wav", label: "Fare tıklaması", category: "click" },
  { src: "sfx/shutter-modern.wav", label: "Modern deklanşör", category: "accent" },
  { src: "sfx/shutter-old.wav", label: "Retro deklanşör", category: "accent" },
  { src: "sfx/ding.wav", label: "Ding", category: "accent" },
  { src: "sfx/record-scratch.wav", label: "Plak cızırtısı", category: "accent" },
  { src: "sfx/loading-lag.wav", label: "Yükleniyor takılması", category: "accent" },
];
