/**
 * Kullanıcıya gösterilen hata metinlerinin tek kaynağı.
 *
 * Kural: her hata iki şey söyler — **ne oldu** ve **ne yapmalı**. Ham teknik
 * metin (`os error 5`, `invalid args`) kullanıcıya çıplak gösterilmez; bilinen
 * durumlar Türkçe karşılığa ve bir sonraki adıma çevrilir. Bilinmeyen hata
 * gizlenmez: `detail` alanında ham metin korunur, ekranda okunabilir hâli
 * gösterilir.
 */

export type ErrorInfo = {
  /** Kullanıcıya gösterilecek neden. */
  message: string;
  /** Kullanıcının atabileceği somut adım. */
  action: string;
  /** Ham teknik metin; günlük ve tanılama içindir, ekranda tek başına gösterilmez. */
  detail: string;
};

type Rule = {
  id: string;
  match: RegExp;
  message: string;
  action: string;
};

/** Bilinen hata aileleri; sıra önemlidir, ilk eşleşen kazanır. */
const RULES: Rule[] = [
  {
    id: "disk-full",
    match: /os error 112|no space left|disk (is )?full|yeterli yer yok|yer kalmadı/i,
    message: "Diskte yeterli boş yer yok.",
    action: "Eski render çıktılarını silip tekrar dene.",
  },
  {
    id: "permission",
    match: /os error 5\b|os error 32\b|access is denied|erişim engellendi|permission denied|eprem|being used by another process/i,
    message: "Dosya başka bir program tarafından kullanılıyor veya yazma izni yok.",
    action: "Dosyayı açan programı kapat, sonra tekrar dene.",
  },
  {
    id: "missing-file",
    match: /os error 2\b|enoent|no such file|bulunamadı|bulunamıyor|does not exist|kayıp/i,
    message: "Aranan dosya diskte yok.",
    action: "Dosyayı yeniden seç; taşındıysa yerine kopyala.",
  },
  {
    id: "render-busy",
    match: /zaten render|already rendering|render sürüyor|meşgul|busy/i,
    message: "Bu proje için zaten bir render çalışıyor.",
    action: "Bitmesini bekle veya önce onu iptal et.",
  },
  {
    id: "ffmpeg",
    match: /ffmpeg|compositor|codec|kodlayıcı/i,
    message: "Video kodlayıcı çalıştırılamadı.",
    action: "Render'ı yeniden dene; sürerse uygulamayı kapatıp aç.",
  },
  {
    id: "model-missing",
    match: /modeli kurulu değil|model missing|model bulunamadı/i,
    message: "Seçili Whisper modeli kurulu değil.",
    action: "Modeli indir düğmesini kullan.",
  },
  {
    id: "language",
    match: /geçersiz dil kodu/i,
    message: "Dil kodu tanınmadı.",
    action: "Üç harfli bir kod kullan (tr, en, de).",
  },
  {
    id: "checksum",
    match: /özet|sha-?256|checksum|bozuk indirme/i,
    message: "İndirilen dosyanın sağlama toplamı tutmadı.",
    action: "İndirmeyi silip baştan başlat.",
  },
  {
    id: "offline",
    match: /network|ağ hatası|failed to fetch|internet|dns|connect/i,
    message: "Ağ bağlantısı kurulamadı.",
    action: "Bağlantını kontrol edip tekrar dene.",
  },
  {
    id: "invalid-args",
    match: /invalid args|failed to deserialize|missing required key/i,
    message: "İstek beklenen biçimde gelmedi.",
    action: "Aynı işlemi tekrar dene; sürerse uygulamayı yeniden başlat.",
  },
  {
    id: "storage",
    match: /quota|storage|localstorage|depolama/i,
    message: "Tarayıcı deposuna yazılamadı.",
    action: "Yer aç veya özel pencere kullanmadan tekrar dene.",
  },
  {
    id: "clipboard",
    match: /clipboard|pano/i,
    message: "Panoya erişilemedi.",
    action: "Metni elle seçip kopyala.",
  },
];

/** Teknik önekleri ve gürültüyü temizler; anlamı değiştirmez. */
export const cleanErrorText = (value: string): string => {
  let text = value.replace(/\s+/g, " ").trim();
  // Tauri sarmalayıcısı iç içe olabilir: "Error invoking ...: Error: neden".
  for (let guard = 0; guard < 4; guard += 1) {
    const next = text
      .replace(/^(?:Error|TypeError|RangeError)\s*:\s*/i, "")
      .replace(/^Error invoking remote method '[^']*'\s*:\s*/i, "")
      .replace(/^IPC:\s*/i, "")
      .trim();
    if (next === text) break;
    text = next;
  }
  return text;
};

const toRaw = (error: unknown): string => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message || error.name;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  if (error === undefined || error === null) return "";
  return String(error);
};

/** Bilinen hatayı nedene ve sonraki adıma çevirir. */
export const describeError = (
  error: unknown,
  fallback = "İşlem tamamlanamadı.",
): ErrorInfo => {
  const detail = cleanErrorText(toRaw(error));
  if (!detail) {
    return {
      message: fallback,
      action: "İşlemi tekrar dene; sürerse uygulamayı yeniden başlat.",
      detail: "",
    };
  }
  const rule = RULES.find((candidate) => candidate.match.test(detail));
  if (rule) {
    return { message: rule.message, action: rule.action, detail };
  }
  // Tanınmayan hata gizlenmez; kendi metni gösterilir, adım eklenir.
  return {
    message: detail.length > 240 ? `${detail.slice(0, 240)}…` : detail,
    action: "İşlemi tekrar dene; sürerse projeyi dışa aktarıp yeniden başlat.",
    detail,
  };
};

/**
 * Hata durumunu tek satırlık ekran metnine çevirir: neden + adım.
 * Dar alanlarda (bildirim, modal altı) kullanılır.
 */
export const toMessage = (
  error: unknown,
  fallback = "İşlem tamamlanamadı.",
): string => {
  const { message, action } = describeError(error, fallback);
  return message.endsWith(".") ? `${message} ${action}` : `${message}. ${action}`;
};
