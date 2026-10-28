import type { FC } from "react";

/**
 * Kadraj işareti: dikey film şeridi ve amber kesim kolu birleşince K okunur.
 * Çizim tamamen CSS'tedir (`theme/02-home.css` → `.brand-mark*`); kaynak
 * uygulama ikonuyla aynı geometridir, bkz. `docs/marka-kilavuzu.md`.
 */
export const BrandMark: FC<{ small?: boolean }> = ({ small = false }) => (
  <span className={`brand-mark${small ? " small" : ""}`} aria-hidden="true">
    <span className="brand-mark-arm up" />
    <span className="brand-mark-arm down" />
    <span className="brand-mark-strip" />
  </span>
);
