#!/usr/bin/env node
/**
 * İş akışı hijyen kapısı (C/02).
 *
 * `.github/workflows/*.yml` dosyalarını satır bazında denetler; YAML
 * ayrıştırıcıya bağımlı değildir ve kuralları açıkça adlandırır:
 *
 * 1. `pull_request_target` yasak (ayrıcalıklı bağlamda fork kodu).
 * 2. Dış action'lar 40 haneli commit SHA'sına sabitlenmiş olmalı.
 * 3. İş akışı düzeyinde `permissions:` beyan edilmeli (en az yetki).
 * 4. Her işin `timeout-minutes` değeri olmalı (yeniden kullanılan iş akışı
 *    çağıran işler hariç; GitHub bu alana izin vermez).
 * 5. `run:` içine `${{ github.event… }}` veya `${{ inputs… }}` gömülemez
 *    (script injection).
 * 6. `verify.yml` zorunlu kapıları koşmalı; `release.yml` ve `pages.yml`
 *    yayından önce `verify.yml`'i çağırmalı.
 *
 * Kullanım: node tools/check-workflows.mjs [--json]
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const WORKFLOW_DIR = path.join(ROOT, ".github", "workflows");

export const REQUIRED_GATES = [
  "npm run verify",
  "npm run check:coverage",
  "npm run check:ipc",
  "npm run check:assets",
  "npm run check:errors",
  "npm run check:brand",
  "npm run check:version",
  "npm run check:health",
  "npm run check:security",
  "npm run check:diagnostics",
  "npm run check:privacy",
  "npm audit",
  "npm run check:audit",
  "cargo clippy",
  "npm run check:workflows",
  "npm run app:web:build",
  "npm run bench",
  "npm run bench:gate",
  "npm run site:build",
  "npm run check:site",
  "reuse lint",
  "cargo check",
  "cargo fmt",
  "cargo test",
];

/** `verify.yml`'i çağırması gereken iş akışları. */
export const REQUIRED_CALLERS = ["pages.yml", "release.yml"];

const SHA_PIN = /^[^@\s]+@[0-9a-f]{40}(?:#.*)?$/;
const DANGEROUS_EXPRESSION = /\$\{\{[^}]*\b(github\.event|github\.head_ref|inputs\.)/;

/** `run:` satırlarını ve bloklarını (satır numarasıyla) döndürür. */
export const collectRunLines = (source) => {
  const lines = source.split(/\r?\n/);
  const runs = [];
  for (let index = 0; index < lines.length; index += 1) {
    const match = /^(\s*)(?:-\s+)?run:\s*(.*)$/.exec(lines[index]);
    if (!match) continue;
    const baseIndent = match[1].length;
    const rest = match[2].trim();
    if (rest === "|" || rest === ">" || rest.startsWith("|") || rest.startsWith(">")) {
      for (let inner = index + 1; inner < lines.length; inner += 1) {
        const line = lines[inner];
        if (line.trim() !== "" && line.length - line.trimStart().length <= baseIndent) break;
        runs.push({ line: inner + 1, text: line });
      }
    } else if (rest) {
      runs.push({ line: index + 1, text: rest });
    }
  }
  return runs;
};

/** `jobs:` altındaki işleri ve gövde satırlarını döndürür. */
export const collectJobs = (source) => {
  const lines = source.split(/\r?\n/);
  const jobs = [];
  let inJobs = false;
  let current = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^jobs:\s*$/.test(line)) {
      inJobs = true;
      continue;
    }
    if (!inJobs) continue;
    if (line.trim() !== "" && !line.startsWith(" ")) break;
    const header = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (header) {
      current = { name: header[1], line: index + 1, body: [] };
      jobs.push(current);
      continue;
    }
    if (current) current.body.push(line);
  }
  return jobs.map((job) => ({ ...job, body: job.body.join("\n") }));
};

/** Tek iş akışı dosyasını denetler. */
export const auditWorkflow = (file, source) => {
  const problems = [];
  const lines = source.split(/\r?\n/);

  if (!/^on:/m.test(source)) problems.push(`${file}: tetikleyici (on:) yok`);
  if (/^\s*pull_request_target:/m.test(source)) {
    problems.push(`${file}: pull_request_target kullanılamaz`);
  }
  if (!/^permissions:/m.test(source)) {
    problems.push(`${file}: iş akışı düzeyinde permissions: beyanı yok`);
  }

  lines.forEach((line, index) => {
    const uses = /^\s*(?:-\s+)?uses:\s*(\S+)/.exec(line);
    if (!uses) return;
    const value = uses[1].replace(/^["']|["']$/g, "");
    if (value.startsWith("./")) return;
    if (!SHA_PIN.test(value)) {
      problems.push(`${file}:${index + 1}: action SHA'ya sabitlenmemiş (${value})`);
    }
  });

  for (const job of collectJobs(source)) {
    const callsReusable = /^\s*(?:-\s+)?uses:\s*\.\/\.github\/workflows\//m.test(job.body);
    if (!callsReusable && !/^\s*timeout-minutes:\s*\d+/m.test(job.body)) {
      problems.push(`${file}:${job.line}: "${job.name}" işinde timeout-minutes yok`);
    }
  }

  for (const run of collectRunLines(source)) {
    if (DANGEROUS_EXPRESSION.test(run.text)) {
      problems.push(`${file}:${run.line}: run içine güvenilmeyen ifade gömülmüş`);
    }
  }

  return problems;
};

/** Depodaki tüm iş akışlarını birlikte denetler. */
export const auditRepo = (workflows) => {
  const problems = [];
  for (const [file, source] of Object.entries(workflows)) {
    problems.push(...auditWorkflow(file, source));
  }

  const verify = workflows["verify.yml"];
  if (!verify) {
    problems.push("verify.yml bulunamadı");
  } else {
    const runText = collectRunLines(verify).map((run) => run.text).join("\n");
    for (const gate of REQUIRED_GATES) {
      if (!runText.includes(gate)) problems.push(`verify.yml: zorunlu kapı koşmuyor (${gate})`);
    }
  }

  for (const caller of REQUIRED_CALLERS) {
    const source = workflows[caller];
    if (!source) {
      problems.push(`${caller} bulunamadı`);
      continue;
    }
    if (!/uses:\s*\.\/\.github\/workflows\/verify\.yml/.test(source)) {
      problems.push(`${caller}: yayından önce verify.yml çağrılmıyor`);
    }
  }

  const pinned = Object.values(workflows)
    .flatMap((source) => source.split(/\r?\n/))
    .filter((line) => /^\s*(?:-\s+)?uses:\s*\S+@[0-9a-f]{40}/.test(line)).length;

  return { ok: problems.length === 0, files: Object.keys(workflows).sort(), pinned, problems };
};

const main = () => {
  let names = [];
  try {
    names = readdirSync(WORKFLOW_DIR).filter((name) => name.endsWith(".yml") || name.endsWith(".yaml")).sort();
  } catch {
    /* klasör yoksa boş kalır ve bulgu üretir */
  }
  const workflows = Object.fromEntries(
    names.map((name) => [name, readFileSync(path.join(WORKFLOW_DIR, name), "utf8")]),
  );
  const report = auditRepo(workflows);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else if (report.ok) {
    console.log(`İş akışları: ${report.files.length} dosya · ${report.pinned} SHA sabitli action · 0 bulgu`);
  } else {
    console.log(`İş akışı kapısı kırıldı (${report.problems.length} bulgu):`);
    for (const problem of report.problems) console.log(`- ${problem}`);
  }
  process.exit(report.ok ? 0 : 1);
};

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) main();
