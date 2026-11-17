#!/usr/bin/env node
/**
 * Sürüm tekilliği kapısı (C/02).
 *
 * Aynı sürüm numarası beş yerde yaşar: `package.json`, `src-tauri/Cargo.toml`,
 * `src-tauri/Cargo.lock`, `src-tauri/tauri.conf.json` ve tanıtım sitesinin
 * JSON-LD `softwareVersion` alanı. Biri güncellenmeden öbürü kalırsa kurulum
 * paketi ile arayüz farklı sürüm söyler; bu kapı kaymayı birleşmeden kırar.
 *
 * Kullanım: node tools/check-version.mjs [--json]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();

export const SOURCES = [
  { id: "package.json", file: "package.json" },
  { id: "Cargo.toml", file: path.join("src-tauri", "Cargo.toml") },
  { id: "Cargo.lock", file: path.join("src-tauri", "Cargo.lock") },
  { id: "tauri.conf.json", file: path.join("src-tauri", "tauri.conf.json") },
  { id: "site", file: path.join("site", "index.html") },
];

const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/** `Cargo.toml` içindeki `[package]` bloğunun sürümünü döndürür. */
export const cargoTomlVersion = (source) => {
  let inPackage = false;
  for (const line of source.split(/\r?\n/)) {
    const header = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (header) {
      inPackage = header[1].trim() === "package";
      continue;
    }
    if (!inPackage) continue;
    const version = /^\s*version\s*=\s*"([^"]+)"/.exec(line);
    if (version) return version[1];
  }
  return null;
};

/** `Cargo.lock` içinde `name = "kadraj"` paketinin sürümünü döndürür. */
export const cargoLockVersion = (source, crate = "kadraj") => {
  const blocks = source.split(/^\[\[package\]\]$/m);
  for (const block of blocks) {
    if (!new RegExp(`^\\s*name\\s*=\\s*"${crate}"\\s*$`, "m").test(block)) continue;
    const version = /^\s*version\s*=\s*"([^"]+)"/m.exec(block);
    if (version) return version[1];
  }
  return null;
};

/** JSON-LD `softwareVersion` alanını okur; site HTML'inde tek kaynaktır. */
export const siteVersion = (source) => {
  const match = /"softwareVersion"\s*:\s*"([^"]+)"/.exec(source);
  return match ? match[1] : null;
};

/** Dosya içeriğinden sürümü çıkarır; okunamayan alan `null` döner. */
export const extractVersion = (id, source) => {
  switch (id) {
    case "package.json":
    case "tauri.conf.json": {
      try {
        const parsed = JSON.parse(source);
        return typeof parsed.version === "string" ? parsed.version : null;
      } catch {
        return null;
      }
    }
    case "Cargo.toml":
      return cargoTomlVersion(source);
    case "Cargo.lock":
      return cargoLockVersion(source);
    case "site":
      return siteVersion(source);
    default:
      return null;
  }
};

/**
 * Sürümleri karşılaştırır. Kurallar:
 * - her kaynak okunabilmeli ve semver olmalı,
 * - tüm kaynaklar aynı sürümü söylemeli.
 */
export const auditVersions = (entries) => {
  const problems = [];
  const versions = new Map();
  for (const { id, version } of entries) {
    if (!version) {
      problems.push(`${id}: sürüm alanı okunamadı`);
      continue;
    }
    if (!SEMVER.test(version)) {
      problems.push(`${id}: "${version}" semver değil`);
      continue;
    }
    versions.set(id, version);
  }
  const distinct = [...new Set(versions.values())];
  if (distinct.length > 1) {
    const detail = [...versions.entries()].map(([id, value]) => `${id}=${value}`).join(", ");
    problems.push(`sürümler ayrıştı: ${detail}`);
  }
  return {
    ok: problems.length === 0,
    version: distinct.length === 1 ? distinct[0] : null,
    sources: Object.fromEntries(versions),
    problems,
  };
};

const main = () => {
  const entries = SOURCES.map(({ id, file }) => {
    let source = null;
    try {
      source = readFileSync(path.join(ROOT, file), "utf8");
    } catch {
      /* eksik dosya aşağıda bulgu olur */
    }
    return { id, version: source === null ? null : extractVersion(id, source) };
  });
  const report = auditVersions(entries);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ ...report, files: SOURCES }, null, 2));
  } else if (report.ok) {
    console.log(`Sürüm: ${report.version} · ${entries.length} kaynak aynı`);
  } else {
    console.log(`Sürüm kapısı kırıldı (${report.problems.length} bulgu):`);
    for (const problem of report.problems) console.log(`- ${problem}`);
  }
  process.exit(report.ok ? 0 : 1);
};

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) main();
