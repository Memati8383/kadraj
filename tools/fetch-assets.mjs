import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";import { dirname } from "node:path";
import { gunzipSync } from "node:zlib";
import manifest from "../assets/media.json" with { type: "json" };

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
for (const [file, hash] of Object.entries(manifest.files)) {
  const target = `public/${file}`;
  if (existsSync(target) && digest(readFileSync(target)) === hash) continue;
  if (!manifest.packed.includes(file) || existsSync(target)) {
    throw new Error(`Hazır medya eksik veya değişmiş: ${target}. Git kopyasını kontrol edin.`);
  }
  const name = file.replaceAll("/", "-") + ".gz";
  const archive = `assets/${manifest.tag}/${name}`;
  try {
    let bytes;
    if (existsSync(archive)) {
      bytes = readFileSync(archive);
    } else {
      const response = await fetch(`https://github.com/Memati8383/kadraj/releases/download/${manifest.tag}/${name}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      bytes = Buffer.from(await response.arrayBuffer());
    }
    const data = gunzipSync(bytes);
    if (digest(data) !== hash) throw new Error("SHA-256 eşleşmedi");
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data, { flag: "wx" });
  } catch (error) {
    throw new Error(`${target} hazırlanamadı. ${archive} dosyasını geri yükleyin: ${error.message}`);
  }
}
console.log(`${manifest.tag}: ${Object.keys(manifest.files).length} medya dosyası doğrulandı.`);
// İç içe boş klasörler git'te tutulmaz; çalışma zamanı klasörleri burada kurulur.
for (const dir of ["public/studio", "out", "_archive"]) mkdirSync(dir, { recursive: true });
