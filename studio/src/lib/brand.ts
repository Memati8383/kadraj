import type { StudioBackground, StudioFont, StudioSpec } from "../../../src/videos/studio/types";

/**
 * Projeler arasında yeniden kullanılabilen marka ayarları. Tarayıcıda
 * saklanır; medya dosyaları kopyalanmaz, yalnızca `public/` altındaki göreli
 * logo yolu ve görünüm ayarları taşınır.
 */
export type BrandKit = {
  id: string;
  name: string;
  accent: string;
  background: StudioBackground;
  font: StudioFont;
  watermark: string;
  logo: string;
};

export type BrandKitInput = Omit<BrandKit, "id">;

const STORAGE_KEY = "kadraj.brandKits.v1";
const MAX_KITS = 24;

/** Silme öncesi depolama okunamıyorsa güvenli tarafta kal: temizliği durdur. */
export const protectedBrandAssets = (): string[] => {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  const kits: unknown = JSON.parse(raw);
  if (!Array.isArray(kits)) throw new Error("Marka kütüphanesi okunamadı; medya temizliği durduruldu.");
  return kits.map((kit: unknown) => {
    if (!kit || typeof kit !== "object" || !("logo" in kit) || typeof kit.logo !== "string") {
      throw new Error("Marka kütüphanesi bozuk; medya temizliği durduruldu.");
    }
    return kit.logo;
  });
};

const readKitInput = (value: unknown): BrandKitInput | null => {
  if (!value || typeof value !== "object") return null;
  const kit = value as Record<string, unknown>;
  if (typeof kit.name !== "string" || !kit.name.trim() || kit.name.length > 120 ||
    typeof kit.accent !== "string" || !/^#[\da-f]{6}$/i.test(kit.accent) ||
    (kit.background !== "light" && kit.background !== "dark") ||
    (kit.font !== "editorial" && kit.font !== "modern" && kit.font !== "display") ||
    typeof kit.watermark !== "string" || kit.watermark.length > 500 ||
    typeof kit.logo !== "string" || kit.logo.length > 1024) return null;
  // Kit dosyası uzak adres veya üst dizine çıkan medya yolu taşıyamaz.
  const logo = kit.logo.replace(/\\/g, "/");
  const hasControl = [...logo].some((character) => {
    const code = character.codePointAt(0) ?? 32;
    return code < 32 || (code >= 0x7f && code <= 0x9f);
  });
  if (logo && (logo.startsWith("/") || /[:?#]/.test(logo) || hasControl ||
    logo.split("/").some((part) => part === ".." || part === "." || !part))) return null;
  return { name: kit.name.trim(), accent: kit.accent.toLowerCase(),
    background: kit.background, font: kit.font, watermark: kit.watermark, logo };
};

export const loadBrandKits = (): BrandKit[] => {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is BrandKit => {
        if (!item || typeof item !== "object") {
          return false;
        }
        const kit = item as Partial<BrandKit>;
        return (
          typeof kit.id === "string" &&
          typeof kit.name === "string" &&
          typeof kit.accent === "string" &&
          (kit.background === "light" || kit.background === "dark") &&
          (kit.font === "editorial" || kit.font === "modern" || kit.font === "display") &&
          typeof kit.watermark === "string" &&
          typeof kit.logo === "string"
        );
      })
      .slice(0, MAX_KITS);
  // Depolama okunamazsa kütüphane boş başlar; kaydetme hatası ayrıca bildirilir.
  } catch {
    return [];
  }
};

const persist = (kits: BrandKit[]): void => {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(kits.slice(0, MAX_KITS)));
  } catch {
    throw new Error("Marka kütüphanesi kaydedilemedi. Depolama alanını ve izinleri kontrol et; değişiklik uygulanmadı.");
  }
};

const makeId = (): string => {
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Date.now().toString(36);
  return `brand-${uuid}`;
};

export const kitFromSpec = (spec: StudioSpec, name: string): BrandKitInput => ({
  name: name.trim() || "Marka kiti",
  accent: spec.accent,
  background: spec.background,
  font: spec.font,
  watermark: spec.watermark ?? "",
  logo: spec.logo ?? "",
});

export const addBrandKit = (kits: BrandKit[], input: BrandKitInput): BrandKit[] => {
  // Kapasite dolunca en eski kullanıcı kitini sessizce silme.
  if (kits.length >= MAX_KITS) return kits;
  const next = [{ ...input, id: makeId() }, ...kits];
  persist(next);
  return next;
};

export const removeBrandKit = (kits: BrandKit[], id: string): BrandKit[] => {
  const next = kits.filter((kit) => kit.id !== id);
  persist(next);
  return next;
};

/** Medyayı değil, yalnızca ayarları ve göreli logo yolunu yedekler. */
export const serializeBrandKits = (kits: BrandKit[]): string => JSON.stringify({
  application: "kadraj", version: 1,
  kits: kits.map(({ name, accent, background, font, watermark, logo }) => ({
    name, accent, background, font, watermark, logo,
  })),
}, null, 2);

const kitFingerprint = (kit: BrandKitInput): string => JSON.stringify([
  kit.name.trim(), kit.accent.toLowerCase(), kit.background, kit.font, kit.watermark, kit.logo.replace(/\\/g, "/"),
]);

export const importBrandKits = (current: BrandKit[], text: string): {
  kits: BrandKit[]; added: number; duplicates: number; saved: boolean;
} => {
  if (text.length > 1024 * 1024) throw new Error("Marka yedeği 1 MB sınırını aşıyor.");
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error("Dosya geçerli JSON içermiyor."); }
  if (!parsed || typeof parsed !== "object") throw new Error("Geçerli bir Kadraj marka yedeği seç.");
  const backup = parsed as Record<string, unknown>;
  if (backup.application !== "kadraj" || backup.version !== 1 || !Array.isArray(backup.kits) ||
    backup.kits.length === 0 || backup.kits.length > MAX_KITS) {
    throw new Error("Yedek biçimi desteklenmiyor veya kit sayısı 1–24 aralığında değil.");
  }
  // Önce dosyanın tamamı doğrulanır; hatalı dosya kısmen uygulanmaz.
  const inputs = backup.kits.map((value, index) => {
    const input = readKitInput(value);
    if (!input) throw new Error(`${index + 1}. marka kitinin ayarları geçersiz.`);
    return input;
  });
  const seen = new Set(current.map(kitFingerprint));
  const additions: BrandKit[] = [];
  let duplicates = 0;
  for (const input of inputs) {
    const fingerprint = kitFingerprint(input);
    if (seen.has(fingerprint)) { duplicates += 1; continue; }
    seen.add(fingerprint);
    additions.push({ ...input, id: makeId() });
  }
  if (current.length + additions.length > MAX_KITS) {
    throw new Error(`En fazla ${MAX_KITS} kit saklanabilir. ${additions.length} yeni kit için önce yer aç; hiçbir kit değiştirilmedi.`);
  }
  const kits = [...current, ...additions];
  if (!additions.length) return { kits: current, added: 0, duplicates, saved: true };
  let saved = false;
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(kits));
      saved = true;
    }
  } catch { /* Arayüz yalnızca oturumda saklandığını açıklar. */ }
  return { kits, added: additions.length, duplicates, saved };
};
