/**
 * Remotion paketini kaynak ve `public/` içeriğine göre önbellekler.
 *
 * Aynı içerikle ikinci render'da webpack yeniden çalışmaz; hazır paket
 * klasörü doğrudan `serveUrl` olarak kullanılır. İçerik değişirse anahtar
 * değişir ve paket yeniden üretilir.
 *
 * `KADRAJ_BUNDLE_CACHE=0` hem webpack önbelleğini hem de hazır paket
 * yeniden kullanımını kapatır.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { mkdir, readdir, mkdtemp, rename, rm } from "node:fs/promises";
import path from "node:path";
import { bundle } from "@remotion/bundler";

const SOURCE_DIRS = ["src", "studio/src", "public"];
const SOURCE_FILES = [
  "package.json",
  "package-lock.json",
  "node_modules/remotion/package.json",
  "remotion.config.ts",
  "tsconfig.json",
  "vite.config.ts",
  "studio/vite.config.ts",
];

const walk = async (absolute, relative, hash) => {
  let entries;
  try {
    entries = await readdir(absolute, { withFileTypes: true });
  } catch {
    return;
  }
  entries.sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    const childRelative = `${relative}/${entry.name}`;
    const childAbsolute = path.join(absolute, entry.name);
    if (entry.isDirectory()) {
      hash.update(`d:${childRelative}\n`);
      await walk(childAbsolute, childRelative, hash);
      continue;
    }
    if (!entry.isFile()) {
      continue;
    }
    try {
      const stat = statSync(childAbsolute);
      hash.update(`f:${childRelative}:${stat.size}:${stat.mtimeMs}\n`);
    } catch {
      // Okunamayan dosya anahtara katılmaz; render yine çalışır.
    }
  }
};

export const computeBundleKey = async (root) => {
  const hash = createHash("sha1");
  for (const relative of SOURCE_DIRS) {
    await walk(path.join(root, relative), relative, hash);
  }
  for (const relative of SOURCE_FILES) {
    const absolute = path.join(root, relative);
    if (!existsSync(absolute)) {
      continue;
    }
    try {
      const stat = statSync(absolute);
      hash.update(`c:${relative}:${stat.size}:${stat.mtimeMs}\n`);
    } catch {
      // Atla.
    }
  }
  return hash.digest("hex").slice(0, 16);
};

const cacheEnabled = () =>
  (process.env.KADRAJ_BUNDLE_CACHE ?? "1").trim().toLowerCase() !== "0";

/**
 * Hazır paketi döndürür. Önbellek kapalıysa geçici bir paket üretir.
 *
 * @param {object} options
 * @param {string} options.root Proje kökü.
 * @param {(progress: number) => void} [options.onProgress] Paketleme ilerlemesi.
 * @returns {Promise<string>} `serveUrl`.
 */
export const ensureBundle = async ({ root, onProgress }) => {
  const entryPoint = path.resolve(root, "src/index.ts");
  const publicDir = path.resolve(root, "public");
  const enabled = cacheEnabled();

  if (!enabled) {
    return bundle({
      entryPoint,
      publicDir,
      enableCaching: false,
      onProgress,
    });
  }

  const key = await computeBundleKey(root);
  const cacheRoot = path.join(root, ".cache", "remotion-bundles-v2");
  const outDir = path.join(cacheRoot, key);
  const keyFile = path.join(outDir, "bundle-key.txt");

  if (
    existsSync(keyFile) &&
    existsSync(path.join(outDir, "index.html")) &&
    readFileSync(keyFile, "utf8").trim() === key
  ) {
    return outDir;
  }

  await mkdir(cacheRoot, { recursive: true });
  const staging = await mkdtemp(path.join(cacheRoot, ".building-"));
  try {
    await bundle({
      entryPoint, publicDir, outDir: staging,
      // Eşzamanlı süreçlerin webpack önbelleğini de paylaşmasına izin verme.
      enableCaching: false, onProgress,
    });
    writeFileSync(path.join(staging, "bundle-key.txt"), `${key}\n`, "utf8");
    try { await rename(staging, outDir); }
    catch (error) {
      // Başka süreç aynı anahtarı önce tamamlamış olabilir. Hazır dizin değişmez.
      if (!existsSync(keyFile) || !existsSync(path.join(outDir, "index.html")) ||
          readFileSync(keyFile, "utf8").trim() !== key) throw error;
    }
    return outDir;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
};
