#!/usr/bin/env node
/**
 * D/03 — Varlık envanteri ve bütünlük kapısı.
 *
 * 1. `assets/media.json` içindeki her dosyanın varlığını ve SHA-256'sını doğrular.
 * 2. `public/` altında manifest dışında kalan dosyaları (fontlar) listeler.
 * 3. Kaynakta `staticFile("sabit/yol")` ile istenen dosyaların var olduğunu denetler.
 *
 * Kullanım: node tools/asset-inventory.mjs [--json]
 * Çıktı: docs/kanit/D03-varlik-envanteri.json
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { isPrivateMedia } from "./private-media.mjs";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const manifest = JSON.parse(readFileSync(path.join(ROOT, "assets", "media.json"), "utf8"));

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(path.relative(PUBLIC, full).split(path.sep).join("/"));
  }
  return out;
};

const digest = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

const publicFiles = walk(PUBLIC);
const publicSet = new Set(publicFiles);
// Özel proje medyası depoda tutulmaz; envanter onu "eksik" saymaz.
const trackedFiles = publicFiles.filter((file) => !isPrivateMedia(file));
const mediaFiles = Object.keys(manifest.files);

const missing = mediaFiles.filter((file) => !publicSet.has(file));
const mismatched = [];
let totalBytes = 0;
for (const file of mediaFiles) {
  if (!publicSet.has(file)) continue;
  const full = path.join(PUBLIC, file);
  totalBytes += statSync(full).size;
  const actual = digest(full);
  if (actual !== manifest.files[file]) mismatched.push({ file, expected: manifest.files[file], actual });
}

const manifestSet = new Set(mediaFiles);
const extra = trackedFiles.filter((file) => !manifestSet.has(file));
// Fontlar npm ile eşitlenir, README.md düzendir; ikisi de "medya" değildir.
const unreferenced = extra.filter(
  (file) => !/^fonts\/.+\.woff2$/.test(file) && file !== "README.md",
);

// Kaynakta sabit `staticFile("...")` çağrıları.
const sourceRoots = ["src", "studio/src"];
const sourceFiles = [];
const collect = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) collect(full);
    else if (/\.(tsx?|mts)$/.test(full)) sourceFiles.push(full);
  }
};
for (const root of sourceRoots) if (existsSync(root)) collect(root);

const literalRefs = [];
const dynamicRefs = [];
for (const file of sourceFiles) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/staticFile\(\s*(["'])([^"']*)\1\s*\)/g)) {
    literalRefs.push({ source: path.relative(ROOT, file), path: match[2] });
  }
  for (const match of source.matchAll(/staticFile\(\s*`([^`]*\$\{[^`]*)`\s*\)/g)) {
    dynamicRefs.push({ source: path.relative(ROOT, file), pattern: match[1] });
  }
}

const privateRefs = literalRefs.filter((ref) => isPrivateMedia(ref.path));
// Özel medya temiz klonda yoktur; yine de yerelde eksik olan varsa görünür olsun.
const privateMissing = privateRefs.filter((ref) => !existsSync(path.join(PUBLIC, ref.path)));
const brokenRefs = literalRefs.filter(
  (ref) => !isPrivateMedia(ref.path) && !existsSync(path.join(PUBLIC, ref.path)),
);

const report = {
  generatedAt: new Date().toISOString(),
  manifestTag: manifest.tag,
  counts: {
    publicFiles: publicFiles.length,
    trackedPublicFiles: trackedFiles.length,
    privateReferences: privateRefs.length,
    privateMissing: privateMissing.length,
    manifestFiles: mediaFiles.length,
    extraFonts: extra.length - unreferenced.length,
    literalReferences: literalRefs.length,
    dynamicReferences: dynamicRefs.length,
  },
  totalMediaBytes: totalBytes,
  missing,
  mismatched,
  unreferenced,
  brokenRefs,
  privateRefs,
  privateMissing,
  dynamicRefs,
  ok: missing.length === 0 && mismatched.length === 0 && brokenRefs.length === 0 && unreferenced.length === 0,
};

const outFile = path.join(ROOT, "docs", "kanit", "D03-varlik-envanteri.json");
writeFileSync(outFile, JSON.stringify(report, null, 2));

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(
    `Varlık envanteri: ${mediaFiles.length} medya (${(totalBytes / 1024 / 1024).toFixed(1)} MB) · ` +
      `${literalRefs.length} sabit referans · ${missing.length} eksik · ${mismatched.length} bozuk hash`,
  );
  for (const ref of brokenRefs) console.log(`- Eksik staticFile: ${ref.path} (${ref.source})`);
  for (const file of unreferenced) console.log(`- Manifest dışı dosya: ${file}`);
  console.log(`Rapor: ${path.relative(ROOT, outFile)}`);
}

process.exit(report.ok ? 0 : 1);
