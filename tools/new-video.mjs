#!/usr/bin/env node
/**
 * Yeni bir video projesi iskeleti oluşturur.
 *
 * Kullanım:
 *   npm run new:video -- <slug> ["Başlık"] [süre-saniye]
 *
 * Örnek:
 *   npm run new:video -- acme-tanitim "Acme Tanıtım" 30
 *
 * Yaptıkları:
 *   - src/videos/<slug>/ altına şablon dosyalarını kopyalar
 *   - public/<slug>/shots ve public/<slug>/audio klasörlerini açar
 *   - src/videos/registry.ts dosyasına projeyi kaydeder
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const [slug, titleArg, secondsArg] = args;

const fail = (message) => {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
};

if (!slug) {
  fail(
    'Kullanım: npm run new:video -- <slug> ["Başlık"] [süre-saniye]\n' +
      'Örnek:  npm run new:video -- acme-tanitim "Acme Tanıtım" 30',
  );
}

if (!/^[a-z][a-z0-9-]*$/.test(slug)) {
  fail("Slug yalnızca küçük harf, rakam ve tire içerebilir (örn. acme-tanitim).");
}

const pascal = slug
  .split("-")
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join("");
const camel = pascal.charAt(0).toLowerCase() + pascal.slice(1);
const title = titleArg?.trim() || pascal;
const seconds = secondsArg === undefined ? 6 : Number(secondsArg);

if (!Number.isFinite(seconds) || seconds <= 0) {
  fail("Süre pozitif bir sayı olmalı (saniye).");
}

const fps = 30;
const frames = Math.max(1, Math.round(seconds * fps));
const filmName = `${pascal}Film`;
const projectName = `${camel}Project`;

const projectDir = path.join(root, "src", "videos", slug);
if (existsSync(projectDir)) {
  fail(`src/videos/${slug} zaten var. Başka bir slug seç veya klasörü sil.`);
}

const templateDir = path.join(root, "src", "videos", "_template");
const registryPath = path.join(root, "src", "videos", "registry.ts");

const templateFiles = ["index.tsx", "theme.ts", "scenes.tsx"];
await mkdir(projectDir, { recursive: true });

for (const file of templateFiles) {
  const source = await readFile(path.join(templateDir, file), "utf8");
  let output = source;

  if (file === "index.tsx") {
    output = output
      .replaceAll("TemplateFilm", filmName)
      .replaceAll("templateProject", projectName)
      .replace('folder: "Template"', `folder: ${JSON.stringify(pascal)}`)
      .replace('const TITLE = "Yeni video"', `const TITLE = ${JSON.stringify(title)}`)
      .replace("const DURATION = 180", `const DURATION = ${frames}`);
  }

  await writeFile(path.join(projectDir, file), output, "utf8");
}

for (const folder of ["shots", "audio"]) {
  const dir = path.join(root, "public", slug, folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, ".gitkeep"), "", "utf8");
}

let registry = await readFile(registryPath, "utf8");

if (registry.includes(`from "./${slug}"`)) {
  fail(`registry.ts içinde "./${slug}" zaten kayıtlı.`);
}

const importLine = `import { ${projectName} } from "./${slug}";`;
registry = registry.replace(
  "// @new-video-imports",
  `${importLine}\n// @new-video-imports`,
);
registry = registry.replace(
  "  // @new-video-registry",
  `  ${projectName},\n  // @new-video-registry`,
);
await writeFile(registryPath, registry, "utf8");

console.log(`
✔ Proje oluşturuldu: ${slug}
  kod:      src/videos/${slug}/
  görseller: public/${slug}/shots/
  ses:      public/${slug}/audio/
  kayıt:    src/videos/registry.ts
  composition: ${filmName}  (${frames} kare / ${seconds}s @ ${fps}fps)

Sonraki adımlar:
  1. npm run dev
  2. ${filmName} kompozisyonunu Studio'da aç
  3. src/videos/${slug}/scenes.tsx içeriğini yaz
  4. npm run render -- ${filmName} out/${slug}.mp4
`);
