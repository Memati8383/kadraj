#!/usr/bin/env node
/**
 * `assets/fonts/` altındaki WOFF2 dosyalarını `public/fonts/` içine kopyalar.
 *
 * Video kompozisyonları fontları `staticFile("fonts/…")` ile yüklüyor; yani
 * dosyaların çalışma anında `public/` altında olması gerekir. `public/` medya
 * deposu git dışında tutulduğu için fontların asıl kopyası `assets/fonts/`
 * altında izlenir, `public/` altındaki kopya bu betikle üretilir.
 *
 *   node tools/sync-fonts.mjs
 *
 * `npm install` sonrası (`postinstall`) ve paketleme öncesi otomatik çalışır.
 * İçerik aynıysa dosyaya dokunmaz.
 */
import { copyFile, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "assets", "fonts");
const target = path.join(root, "public", "fonts");

const sameContent = async (a, b) => {
  try {
    const [left, right] = await Promise.all([readFile(a), readFile(b)]);
    return left.equals(right);
  } catch {
    return false;
  }
};

await mkdir(target, { recursive: true });
const entries = await readdir(source, { withFileTypes: true });
let copied = 0;
for (const entry of entries) {
  if (!entry.isFile()) continue;
  const from = path.join(source, entry.name);
  const to = path.join(target, entry.name);
  if (await sameContent(from, to)) continue;
  await copyFile(from, to);
  copied += 1;
}
console.log(
  copied === 0
    ? `Fontlar güncel (${entries.length} dosya).`
    : `public/fonts güncellendi (${copied}/${entries.length} dosya).`,
);
