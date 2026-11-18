/**
 * Tanılama kapısı (C/05).
 *
 * Neyi denetler:
 * 1. **Tek yazma kaynağı.** Rust kodunda `println!`, `dbg!` ve `eprintln!`
 *    yoktur; tanılama `diagnostics::record` üzerinden yazılır. Böylece her
 *    satır aynı biçimde (NDJSON), aynı maskeleme ve döndürme politikasıyla
 *    üretilir.
 * 2. **Kapsam ve seviye sözleşmesi.** `record` çağrılarındaki seviye
 *    `info|warn|error`, kapsam [`SCOPES`] içinden birebir metin olmalıdır;
 *    serbest metin kapsam kabul edilmez.
 * 3. **Maskeleme ve döndürme.** Günlük modülü ev dizini/e-posta/anahtar
 *    maskesini, boyut sınırını ve yedek dosya sayısını tanımlar.
 * 4. **Arayüz hata çıktısı.** `console.error` yalnız hata sınırında
 *    (ErrorBoundary) kullanılabilir; kullanıcıya gösterilen metin ayrı
 *    (`toMessage`) tutulur.
 * 5. **Depo hijyeni.** `logs/` sürüm kontrolüne girmez; `docs/tanilama.md`
 *    politikayı yazar.
 *
 * `tools/` betiklerinin stdout'u ürünün kendisidir; kural dışıdır.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Günlükte kabul edilen kapsamlar; `src-tauri/src/diagnostics.rs` ile aynı. */
export const SCOPES = ["app", "render", "project", "asset", "tts", "whisper", "repair"];
export const LEVELS = ["info", "warn", "error"];
/** `console.error` kullanmasına izin verilen dosyalar (gerekçeli). */
export const CONSOLE_ALLOWLIST = ["studio/src/components/ErrorBoundary.tsx"];
/** Günlük modülünün taşımak zorunda olduğu imzalar. */
export const REQUIRED_LOGGER_SYMBOLS = [
  "pub fn record",
  "pub fn tail",
  "pub fn summary",
  "pub fn export",
  "pub fn redact",
  "MAX_LOG_BYTES",
  "KEEP_LOGS",
];

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".rs", ".mjs", ".js"]);

/** Depodaki kaynak dosyaları toplar (node_modules, hedef klasörler hariç). */
export function collectSources(root, directories) {
  const files = {};
  const walk = (directory) => {
    for (const entry of readdirSync(path.join(root, directory), { withFileTypes: true })) {
      const relative = path.posix.join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(relative);
      } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
        files[relative] = readFileSync(path.join(root, relative), "utf8");
      }
    }
  };
  for (const directory of directories) {
    try {
      if (statSync(path.join(root, directory)).isDirectory()) walk(directory);
    } catch {
      // Klasör yoksa atlanır; eksik klasör ayrı bir bulgu değildir.
    }
  }
  return files;
}

/**
 * `diagnostics::record(` çağrısının tam metnini toplar: parantez dengesi ve
 * metin sabitleri izlenir, böylece `cargo fmt` çağrıyı birden çok satıra
 * böldüğünde de seviye/kapsam okunabilir. Metin içindeki parantez sayılmaz.
 */
export function collectCallText(lines, startLine, startColumn) {
  let text = "";
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = startLine; index < lines.length; index += 1) {
    const source = index === startLine ? lines[index].slice(startColumn) : `\n${lines[index]}`;
    for (const char of source) {
      text += char;
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === "(") depth += 1;
      else if (char === ")") {
        depth -= 1;
        if (depth === 0) return text;
      }
    }
  }
  return text;
}

/**
 * `diagnostics::record(<root>, "<level>", "<scope>", ...)` çağrılarını çözer.
 * Seviye/kapsam metin değilse veya sözleşme dışındaysa bulgu üretir.
 */
export function parseRecordCalls(files) {
  const calls = [];
  const problems = [];
  for (const [file, source] of Object.entries(files)) {
    if (!file.endsWith(".rs")) continue;
    const lines = source.split("\n");
    lines.forEach((line, index) => {
      const start = line.indexOf("diagnostics::record(");
      if (start === -1) return;
      const rest = collectCallText(lines, index, start);
      const literals = [...rest.matchAll(/"([^"\\]*)"/g)].map((match) => match[1]);
      const where = `${file}:${index + 1}`;
      if (literals.length < 2) {
        problems.push(`${where} seviye ve kapsam metin değil`);
        return;
      }
      const [level, scope] = literals;
      if (!LEVELS.includes(level)) {
        problems.push(`${where} bilinmeyen seviye "${level}" (${LEVELS.join("|")})`);
      }
      if (!SCOPES.includes(scope)) {
        problems.push(`${where} bilinmeyen kapsam "${scope}" (${SCOPES.join("|")})`);
      }
      calls.push({ file, line: index + 1, level, scope });
    });
  }
  return { calls, problems };
}

/** Günlük modülünün sözleşmeyi taşıyıp taşımadığını denetler. */
export function auditLogger(source) {
  const problems = [];
  for (const symbol of REQUIRED_LOGGER_SYMBOLS) {
    if (!source.includes(symbol)) problems.push(`diagnostics.rs içinde "${symbol}" yok`);
  }
  if (!/"ts"/.test(source) || !/"level"/.test(source) || !/"message"/.test(source)) {
    problems.push("NDJSON satırı ts/level/message alanlarını taşımıyor");
  }
  if (!/SCOPES\.contains/.test(source)) {
    problems.push("bilinmeyen kapsam yazımdan önce reddedilmiyor");
  }
  if (!/serde_json::from_str/.test(source)) {
    problems.push("bozuk satır kuyruk okumasında atlanmıyor");
  }
  return problems;
}

/** Ham hata ayıklama çıktısını (Rust) arar. */
export function auditRustOutput(files) {
  const problems = [];
  const banned = [
    { id: "println!", pattern: /\bprintln!\s*\(/ },
    { id: "eprintln!", pattern: /\beprintln!\s*\(/ },
    { id: "dbg!", pattern: /\bdbg!\s*\(/ },
  ];
  for (const [file, source] of Object.entries(files)) {
    if (!file.endsWith(".rs")) continue;
    source.split("\n").forEach((line, index) => {
      if (line.trimStart().startsWith("//")) return;
      for (const rule of banned) {
        if (rule.pattern.test(line)) {
          problems.push(`${file}:${index + 1} ${rule.id} yerine diagnostics::record kullanılmalı`);
        }
      }
    });
  }
  return problems;
}

/** Arayüzde izin verilmeyen konsol çıktısını arar. */
export function auditConsoleOutput(files) {
  const problems = [];
  for (const [file, source] of Object.entries(files)) {
    if (!/\.(ts|tsx|mts)$/.test(file)) continue;
    source.split("\n").forEach((line, index) => {
      const start = line.indexOf("console.");
      if (start === -1) return;
      const match = /console\.(\w+)/.exec(line.slice(start));
      if (!match) return;
      const method = match[1];
      if (method === "error" && CONSOLE_ALLOWLIST.includes(file)) return;
      if (["log", "debug", "warn", "table", "info", "trace"].includes(method)) {
        problems.push(`${file}:${index + 1} üretimde console.${method} yasak`);
      } else if (method === "error") {
        problems.push(`${file}:${index + 1} console.error yalnız ErrorBoundary'de`);
      }
    });
  }
  return problems;
}

/** Depo hijyeni ve politika belgesi. */
export function auditPolicy({ gitignore, docs }) {
  const problems = [];
  if (!/^\s*logs\/?\s*$/m.test(gitignore)) {
    problems.push('.gitignore "logs/" girdisini taşımıyor');
  }
  const required = ["512 KiB", "kadraj.1.jsonl", "NDJSON", "maskelen", "logs/"];
  for (const phrase of required) {
    if (!docs.includes(phrase)) problems.push(`docs/tanilama.md "${phrase}" ifadesini içermiyor`);
  }
  return problems;
}

/** Birleşik rapor: tüm kurallar + özet sayılar. */
export function auditRepo({ files, logger, gitignore, docs }) {
  const problems = [
    ...auditLogger(logger),
    ...auditRustOutput(files),
    ...auditConsoleOutput(files),
    ...auditPolicy({ gitignore, docs }),
  ];
  const { calls, problems: recordProblems } = parseRecordCalls(files);
  problems.push(...recordProblems);
  return {
    ok: problems.length === 0,
    files: Object.keys(files).length,
    records: calls.length,
    scopes: [...new Set(calls.map((call) => call.scope))].sort(),
    problems,
  };
}

function main() {
  const root = process.cwd();
  const files = collectSources(root, ["src-tauri/src", "studio/src", "src"]);
  const report = auditRepo({
    files,
    logger: readFileSync(path.join(root, "src-tauri", "src", "diagnostics.rs"), "utf8"),
    gitignore: readFileSync(path.join(root, ".gitignore"), "utf8"),
    docs: readFileSync(path.join(root, "docs", "tanilama.md"), "utf8"),
  });
  if (process.argv.includes("--json")) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else if (report.ok) {
    process.stdout.write(
      `Tanılama: ${report.files} dosya · ${report.records} kayıt · ` +
        `${report.scopes.length} kapsam · 0 bulgu\n`,
    );
  } else {
    process.stdout.write(`Tanılama kapısı kırıldı (${report.problems.length} bulgu):\n`);
    for (const problem of report.problems) process.stdout.write(`- ${problem}\n`);
  }
  process.exit(report.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
