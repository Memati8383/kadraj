#!/usr/bin/env node
/**
 * A/03 — IPC sözleşmesi kapısı.
 *
 * Rust'taki `generate_handler!` listesini, komut imzalarını ve arayüzdeki
 * `invoke<...>("ad", { ... })` çağrılarını karşılaştırır. Amaç: iki dilde
 * tanımsız komut adı, eksik/fazla argüman ve kopyalanmış liste bırakmamak.
 * Tipli üretim (specta/ts-rs) gelene kadar bu, kaymayı CI'da kırar.
 *
 * Kullanım: node tools/check-ipc.mjs [--json]
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const RUST = path.join(ROOT, "src-tauri", "src");
const TS = path.join(ROOT, "studio", "src");

const read = (file) => readFileSync(file, "utf8");

const walk = (dir, extension, out = []) => {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, extension, out);
    else if (full.endsWith(extension)) out.push(full);
  }
  return out;
};

const camel = (name) => name.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

// Tauri tarafında arayüzden gelmeyen enjekte parametreleri.
const INJECTED = new Set(["app", "window", "state", "webview"]);

/** Rust kaynağından komut listesi ve camelCase parametre imzalarını çıkarır. */
export const parseRust = (rustSource) => {
  const handlerBlock = /generate_handler!\s*\[([\s\S]*?)\]/.exec(rustSource);
  if (!handlerBlock) {
    throw new Error("Rust tarafında generate_handler! listesi bulunamadı.");
  }
  // Modül yolu ile kaydedilen komutlar (`diagnostics::export_diagnostics`)
  // Tauri'de komut adı olarak yalnız son parçayı taşır; arayüz `invoke` çağrısı
  // da o adı kullanır. Karşılaştırmadan önce modül önekini ayır.
  const registered = new Set(
    handlerBlock[1]
      .split(",")
      .map((name) => name.trim().split("::").pop().trim())
      .filter(Boolean),
  );

  const signatures = new Map();
  const fnPattern = /fn\s+(\w+)\s*\(([^)]*)\)/g;
  for (const match of rustSource.matchAll(fnPattern)) {
    const [, name, raw] = match;
    const params = raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => part.split(":")[0].trim())
      .filter((param) => !param.startsWith("&") && param !== "self")
      .map((param) => param.replace(/^mut\s+/, ""))
      .map(camel)
      .filter((param) => !INJECTED.has(param));
    signatures.set(name, params);
  }
  return { registered, signatures };
};

/** Dengeli parantezle invoke argüman nesnesinin üst düzey anahtarlarını alır. */
export const argsAt = (source, openIndex) => {
  let depth = 0;
  let segment = "";
  const segments = [];
  for (let index = openIndex; index < source.length; index += 1) {
    const char = source[index];
    if (char === "{" || char === "[" || char === "(") {
      depth += 1;
      if (depth === 1) continue;
    } else if (char === "}" || char === "]" || char === ")") {
      depth -= 1;
      if (depth === 0) break;
    }
    if (depth === 1 && char === ",") {
      segments.push(segment);
      segment = "";
      continue;
    }
    if (depth >= 1) segment += char;
  }
  segments.push(segment);
  return segments
    .map((part) => part.trim())
    .map((part) => {
      // `key: value` ya da kısa yazım `key`
      const named = /^([A-Za-z_$][\w$]*)\s*:/.exec(part);
      if (named) return camel(named[1]);
      const shorthand = /^([A-Za-z_$][\w$]*)\s*$/.exec(part);
      return shorthand ? camel(shorthand[1]) : null;
    })
    .filter(Boolean);
};

/** TypeScript kaynağındaki invoke çağrılarını çıkarır. */
export const parseTypeScript = (tsSource) => {
  const invokes = [];
  const invokePattern = /invoke(?:<[^>]*>)?\(\s*["'`]([\w-]+)["'`]\s*(,\s*\{)?/g;
  for (const match of tsSource.matchAll(invokePattern)) {
    const [, command, brace] = match;
    const args = brace ? argsAt(tsSource, match.index + match[0].length - 1) : [];
    invokes.push({ command, args });
  }
  return invokes;
};

/** İki kaynağı karşılaştırır; saf fonksiyon, test edilebilir. */
export const buildReport = (rustSource, tsSource) => {
  const { registered, signatures } = parseRust(rustSource);
  const invokes = parseTypeScript(tsSource);
  const problems = [];

  const unknown = [...new Set(invokes.map((call) => call.command))].filter(
    (command) => !registered.has(command),
  );
  for (const command of unknown) {
    problems.push(`Arayüz tanımsız komut çağırıyor: ${command}`);
  }

  const invokedNames = new Set(invokes.map((call) => call.command));
  for (const command of registered) {
    if (!invokedNames.has(command)) {
      problems.push(`Komut arayüzde çağrılmıyor (gözden geçir): ${command}`);
    }
  }

  for (const call of invokes) {
    const params = signatures.get(call.command);
    if (!params) {
      problems.push(`Komut gövdesi bulunamadı: ${call.command}`);
      continue;
    }
    const missing = params.filter((param) => !call.args.includes(param));
    const extra = call.args.filter((param) => !params.includes(param));
    if (missing.length > 0) {
      problems.push(`${call.command}: eksik argüman ${missing.join(", ")}`);
    }
    if (extra.length > 0) {
      problems.push(`${call.command}: Rust'ta olmayan argüman ${extra.join(", ")}`);
    }
  }

  return {
    registered: registered.size,
    invoked: invokedNames.size,
    callSites: invokes.length,
    problems,
    ok: problems.length === 0,
  };
};

const main = () => {
  const rustSource = walk(RUST, ".rs").map(read).join("\n");
  const tsSource = walk(TS, ".ts")
    .concat(walk(TS, ".tsx"))
    .filter((file) => !file.endsWith(".test.mts"))
    .map(read)
    .join("\n");
  const report = buildReport(rustSource, tsSource);

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `IPC: ${report.callSites} çağrı · ${report.invoked}/${report.registered} komut · ${report.problems.length} bulgu`,
    );
    for (const problem of report.problems) console.log(`- ${problem}`);
  }
  process.exit(report.ok ? 0 : 1);
};

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) main();
