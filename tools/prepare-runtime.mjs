#!/usr/bin/env node
/** Kurulum için kaynak motoru üretir; kullanıcı medyası/çıktıları dahil edilmez. */
import { cp, readFile, writeFile, mkdtemp, rename, rm, readdir } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import path from "node:path";

// Fontlar `assets/fonts/` altında izlenir; paketlemeden önce `public/fonts` üretilir.
await import("./sync-fonts.mjs");

const root = process.cwd();
const target = path.join(root, "src-tauri", "runtime");
const dest = await mkdtemp(path.join(root, "src-tauri", ".runtime-build-"));
try {
for (const name of ["src", "tools", "remotion.config.ts", "tsconfig.json"]) {
  await cp(path.join(root, name), path.join(dest, name), { recursive: true });
}
await cp(path.join(root, "public"), path.join(dest, "public"), {
  recursive: true,
  filter: (source) => !source.startsWith(path.join(root, "public", "studio")),
});
const pkg = JSON.parse(await readFile("package.json", "utf8"));
// Webpack TypeScript yükleyicisi üretimde de TypeScript ister.
pkg.dependencies.typescript = pkg.devDependencies.typescript;
pkg.devDependencies = {};
pkg.scripts = {};
await writeFile(path.join(dest, "package.json"), JSON.stringify(pkg, null, 2));
// Reuse the repository's exact dependency resolution, then omit build-time tools.
const sourceLock = JSON.parse(await readFile(path.join(root, "package-lock.json"), "utf8"));
sourceLock.packages[""].dependencies = pkg.dependencies;
sourceLock.packages[""].devDependencies = {};
await writeFile(path.join(dest, "package-lock.json"), JSON.stringify(sourceLock, null, 2));
const result = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], {
  cwd: dest, stdio: "inherit", shell: process.platform === "win32",
});
if (result.status !== 0) throw new Error(`Çalışma zamanı bağımlılıkları kurulamadı: ${result.status ?? result.error}`);
// Aynı uygulama sürümünün farklı derlemeleri de motoru yenilemeli.
const runtimeId = createHash("sha256").update(await readFile(path.join(dest, "package-lock.json")))
  .update(randomUUID()).digest("hex");
await writeFile(path.join(dest, ".runtime-id"), runtimeId);
const managed = [];
const inventory = async (dir, prefix = "") => {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) await inventory(path.join(dir, entry.name), relative);
    else if (entry.isFile()) managed.push(relative);
  }
};
await inventory(dest);
await writeFile(path.join(dest, ".runtime-files.json"), JSON.stringify(managed));
const previous = `${target}.previous`;
await rm(previous, { recursive: true, force: true });
let moved = false;
try {
  try { await rename(target, previous); moved = true; }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  await rename(dest, target);
} catch (error) {
  if (moved) await rename(previous, target);
  throw error;
}
await rm(previous, { recursive: true, force: true });
console.log("Paket çalışma zamanı hazır: src-tauri/runtime");
} finally {
  await rm(dest, { recursive: true, force: true });
}
