#!/usr/bin/env node
/**
 * SBOM (Software Bill of Materials) üretimi — CycloneDX 1.5, JSON.
 *
 * Neden: dağıtılan paketin içinde hangi bileşenlerin hangi sürümle yer aldığını
 * makine-okur biçimde yayımlamak. Bir zafiyet duyurulduğunda "biz etkileniyor
 * muyuz?" sorusu bu dosyayla yanıtlanır; lisans envanteri de buradan çıkar.
 * Güvenlik taraması ayrı bir kapıdır: `npm run check:audit`.
 *
 * Çıktı: `docs/kanit/C04/sbom/`
 *   - `kadraj-rust.cdx.json`  (cargo-cyclonedx, src-tauri/Cargo.lock)
 *   - `kadraj-npm.cdx.json`   (npm sbom, package-lock.json)
 *
 * Araç yoksa üretim atlanır ve komut başarılı sayılır (render hattındaki ses
 * normalizasyonuyla aynı ilke): SBOM üretimi asıl işi bozmamalı. Atlama nedeni
 * her zaman yazdırılır.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "docs", "kanit", "C04", "sbom");
const RUST_MANIFEST = path.join("src-tauri", "Cargo.toml");

/** Windows'ta `.cmd`/`.exe` yollarını doğru çalıştırmak için kabuk kullanılır. */
function run(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: ROOT,
    encoding: "utf8",
    shell: process.platform === "win32",
    ...options,
  });
}

function countComponents(file) {
  try {
    const bom = JSON.parse(readFileSync(file, "utf8"));
    return Array.isArray(bom.components) ? bom.components.length : 0;
  } catch {
    return 0;
  }
}

function rustSbom() {
  const target = path.join(OUT_DIR, "kadraj-rust.cdx.json");
  const tool = run("cargo", ["cyclonedx", "--version"]);
  if (tool.status !== 0) {
    console.log("  rust: cargo-cyclonedx yok — atlandı (cargo install cargo-cyclonedx --locked)");
    return null;
  }

  const result = run("cargo", [
    "cyclonedx",
    "--manifest-path",
    RUST_MANIFEST,
    "--format",
    "json",
    "--spec-version",
    "1.5",
    "--override-filename",
    "kadraj-rust",
  ]);
  // cargo-cyclonedx paket köküne yazar (burada `src-tauri/kadraj-rust.json`).
  const produced = path.join(ROOT, "src-tauri", "kadraj-rust.json");
  if (result.status !== 0 || !existsSync(produced)) {
    console.log(`  rust: üretim başarısız — atlandı\n${(result.stderr || "").trim().split("\n")[0]}`);
    return null;
  }
  copyFileSync(produced, target);
  rmSync(produced, { force: true });
  return countComponents(target);
}

function npmSbom() {
  const target = path.join(OUT_DIR, "kadraj-npm.cdx.json");
  const result = run("npm", ["sbom", "--sbom-format", "cyclonedx", "--sbom-type", "application"]);
  if (result.status !== 0 || !result.stdout || !result.stdout.trim().startsWith("{")) {
    console.log("  npm: npm sbom üretemedi — atlandı (npm 10+ gerekir)");
    return null;
  }
  const bom = JSON.parse(result.stdout);
  writeFileSync(target, `${JSON.stringify(bom, null, 2)}\n`, "utf8");
  return Array.isArray(bom.components) ? bom.components.length : 0;
}

function main() {
  if (!existsSync(path.join(ROOT, "package-lock.json"))) {
    console.log("SBOM: package-lock.json yok — kaynak ağacı eksik, atlandı.");
    return 0;
  }
  mkdirSync(OUT_DIR, { recursive: true });
  console.log(`SBOM hedefi: ${path.relative(ROOT, OUT_DIR)}`);

  const rust = rustSbom();
  const npm = npmSbom();

  if (rust === null && npm === null) {
    console.log("SBOM: hiçbir bileşen listesi üretilemedi (araçlar kurulu değil).");
    return 0;
  }
  if (rust !== null) console.log(`  rust: ${rust} bileşen`);
  if (npm !== null) console.log(`  npm : ${npm} bileşen`);
  console.log("SBOM tamam.");
  return 0;
}

process.exit(main());
