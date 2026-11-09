/**
 * whisper.cpp çalışma zamanının (ikili dosya) yerleşimi.
 *
 * Neden ayrı modül: `tools/whisper.mjs` komut satırı aracıdır, içe aktarıldığında
 * çalışmaya başlar. Yerleşim mantığı ise saf dosya işlemidir ve test edilebilir
 * olmalıdır.
 *
 * Neden gerekli: whisper.cpp 1.7.4'ten sonra `main.exe` adını `whisper-cli.exe`
 * yaptı ve Windows arşivi `Release/` klasörüne açılıyor; `@remotion/install-whisper-cpp`
 * ise ikiliyi `build/bin/` altında arıyor. Bu modül aradaki farkı kapatır.
 *
 * Ayrıca sürüm işareti tutulur: 1.5.5 ile indirilmiş eski bir `main.exe` yeni
 * modelleri (large-v3-turbo) çözemez. İşaret dosyası sürüm tutmuyorsa kurulum
 * yenilenir; sessizce eski ikiliyle çalışılmaz.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

export const RUNTIME_MARKER = ".kadraj-runtime";

/** `a.b.c` biçimindeki sürümleri sayı dizisine çevirir; geçersizse null. */
export const parseVersion = (version) => {
  const parts = String(version ?? "").trim().split(".");
  if (parts.length !== 3) return null;
  const numbers = parts.map((part) => Number(part));
  return numbers.every((value) => Number.isInteger(value) && value >= 0) ? numbers : null;
};

/** whisper.cpp 1.7.4+ `main.exe` yerine `whisper-cli.exe` kullanır. */
export const usesWhisperCli = (version) => {
  const parsed = parseVersion(version);
  if (!parsed) return false;
  const [major, minor, patch] = parsed;
  if (major !== 1) return major > 1;
  if (minor !== 7) return minor > 7;
  return patch >= 4;
};

/** Çalıştırılabilir dosyanın beklenen yolu. */
export const runtimeExecutablePath = (binDir, version) =>
  usesWhisperCli(version)
    ? path.join(binDir, "build", "bin", "whisper-cli.exe")
    : path.join(binDir, "main.exe");

const isDirectory = (target) => {
  try {
    return statSync(target).isDirectory();
  } catch {
    return false;
  }
};

/**
 * Arşivin açtığı `Release/` klasörünü beklenen `build/bin/` konumuna taşır.
 * Taşınan dosya sayısını döner; `Release/` yoksa 0 (Unix derlemeleri böyle).
 */
export const normalizeRuntimeLayout = (binDir, version) => {
  const release = path.join(binDir, "Release");
  if (!isDirectory(release)) return 0;
  const target = path.dirname(runtimeExecutablePath(binDir, version));
  mkdirSync(target, { recursive: true });
  const entries = readdirSync(release);
  for (const entry of entries) {
    renameSync(path.join(release, entry), path.join(target, entry));
  }
  rmSync(release, { recursive: true, force: true });
  return entries.length;
};

/** Kurulan ikilinin sürümünü işaretler; sonraki açılışta doğrulanır. */
export const markRuntimeVersion = (binDir, version) => {
  mkdirSync(binDir, { recursive: true });
  writeFileSync(path.join(binDir, RUNTIME_MARKER), `${version}\n`, "utf8");
};

/** İşaret dosyasındaki sürüm; yoksa null. */
export const readRuntimeVersion = (binDir) => {
  const file = path.join(binDir, RUNTIME_MARKER);
  if (!existsSync(file)) return null;
  return readFileSync(file, "utf8").trim() || null;
};

/** İşaret beklenen sürümle aynı mı? Eski sürüm kurulumu `false` döner. */
export const isRuntimeVersionCurrent = (binDir, version) => readRuntimeVersion(binDir) === version;
