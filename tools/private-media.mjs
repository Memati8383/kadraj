/**
 * Özel proje medyası (D/03 + gizlilik politikası).
 *
 * `public/` altındaki dört klasör istemci/kişisel proje dosyalarını taşır.
 * Bu dosyalar depoya ve GitHub'a **girmez**; yalnız geliştiricinin diskinde
 * kalır. Temiz bir klonda bu kompozisyonlar render edilemez.
 *
 * Kural tek yerde yaşar: varlık envanteri, medya doğrulama ve kapılar bu
 * listeyi kullanır.
 */
export const PRIVATE_MEDIA_PREFIXES = ["projects/argus/", "projects/erlik/", "projects/niko/", "projects/nirengi/"];

/** Yol `public/` göreliyse ve özel proje klasöründeyse true döner. */
export function isPrivateMedia(file) {
  return PRIVATE_MEDIA_PREFIXES.some((prefix) => file.startsWith(prefix));
}

/** `staticFile()` başvurusu özel proje medyasına mı gidiyor? */
export function isPrivateReference(ref) {
  return isPrivateMedia(ref);
}
