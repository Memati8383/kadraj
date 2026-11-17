#!/usr/bin/env node
/**
 * Mojibake ve bozuk kodlama denetimi.
 *
 * UTF-8'in yanlış yorumlanmasıyla oluşan tipik dizileri ve değiştirme
 * karakterini (U+FFFD) tarar. Amaç, "Zaman Ã§izelgesi" gibi hataların
 * yeniden sessizce dosyalara sızmasını engellemektir.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
// Paketleme çıktısı kaynak ağacının birebir kopyasıdır. Özellikle bu denetleyici
// kendi hata örneklerini içerir; yalnızca kaynak aslı denetlenmelidir.
const GENERATED_RUNTIME = path.join(ROOT, "src-tauri", "runtime");
const SKIP_DIRS = new Set([
  ".git",
  ".vite",
  "node_modules",
  "target",
  "dist",
  "out",
  "_archive",
  "studio-projects",
  "public",
]);
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".rs", ".md", ".json", ".css", ".html", ".py"]);
const SKIP_FILES = new Set([path.join(ROOT, "tools", "check-encoding.mjs")]);
const PATTERNS = [
  { label: "Ã", regex: /Ã/g },
  { label: "Å", regex: /Å/g },
  { label: "Ä", regex: /Ä/g },
  { label: "Â", regex: /Â/g },
  { label: "U+FFFD", regex: /\uFFFD/g },
];

const files = [];

const walk = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".") && entry.name !== ".gitignore") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (full === GENERATED_RUNTIME) continue;
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        await walk(full);
      }
      continue;
    }
    if (EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      if (!SKIP_FILES.has(full)) {
        files.push(full);
      }
    }
  }
};

await walk(ROOT);

const problems = [];
for (const file of files) {
  const text = await readFile(file, "utf8");
  if (text.includes("\uFEFF")) {
    problems.push({ file, line: 1, label: "BOM", sample: "UTF-8 BOM" });
  }
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const pattern of PATTERNS) {
      pattern.regex.lastIndex = 0;
      if (pattern.regex.test(line)) {
        problems.push({
          file: path.relative(ROOT, file),
          line: index + 1,
          label: pattern.label,
          sample: line.trim().slice(0, 120),
        });
      }
    }
  });
}

if (problems.length === 0) {
  console.log(`Kodlama kontrolü temiz (${files.length} dosya).`);
  process.exit(0);
}

for (const problem of problems) {
  console.error(
    `${problem.file}:${problem.line}  [${problem.label}]  ${problem.sample}`,
  );
}
console.error(`\n${problems.length} kodlama sorunu bulundu.`);
process.exit(1);
