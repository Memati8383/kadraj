import type { StoryPresetId } from "../../../src/videos/studio";

/**
 * Ana ekrandaki şablon kartlarının önizlemesi.
 *
 * Her kart, şablonun kendi kompozisyonundan alınmış gerçek bir kareyi
 * gösterir. Görüntüler `tools/template-stills.mjs` ile üretilir ve
 * `public/templates/` altında tutulur; yani kartta görünen şey, şablonun
 * kendisidir, sonradan çizilmiş bir temsil değildir.
 *
 * Kare yeniden üretmek için:
 *   node tools/template-stills.mjs
 */
const FRAMES: Record<StoryPresetId, { src: string; desktop: boolean }> = {
  product: { src: "/templates/product.jpg", desktop: true },
  social: { src: "/templates/social.jpg", desktop: false },
  howto: { src: "/templates/howto.jpg", desktop: true },
  event: { src: "/templates/event.jpg", desktop: true },
  testimonial: { src: "/templates/testimonial.jpg", desktop: true },
  campaign: { src: "/templates/campaign.jpg", desktop: false },
  company: { src: "/templates/company.jpg", desktop: true },
};

/** Dikey/kare şablonlar harflendirilir; yataylar kartı doldurur. */
export const TemplatePoster: React.FC<{ storyId: StoryPresetId; priority?: boolean }> = ({
  storyId,
  priority = false,
}) => {
  const frame = FRAMES[storyId];
  if (!frame) return null;

  return (
    <div className={`poster poster-frame${frame.desktop ? " poster-frame--wide" : ""}`}>
      {!frame.desktop && (
        /* eslint-disable-next-line @remotion/warn-native-media-tag -- şablon karesi arka planı, render edilmez */
        <img className="poster-backdrop" src={frame.src} alt="" aria-hidden="true" loading="lazy" decoding="async" />
      )}
      {/* İlk satırdaki kartlar kaydırmadan önce görünür; onlar bekletilmez. */}
      {/* eslint-disable-next-line @remotion/warn-native-media-tag -- şablon karesi, render edilmez */}
      <img
        className="poster-photo"
        src={frame.src}
        alt=""
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
      />
    </div>
  );
};
