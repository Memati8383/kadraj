#!/usr/bin/env node
/**
 * Kod sağlığı kapısı (C/03).
 *
 * Üç kural, üç ölçülebilir sinyal:
 *
 * 1. **Dosya bütçesi.** Bir dosya bütçesini aşarsa bölünmesi gerekir. Varsayılan
 *    bütçe 1000 satır; kompozisyonlar (`src/videos/**`), Rust ve `tools/`
 *    bütçeleri `BUDGETS` içinde ayrı tanımlıdır. Bilinçli istisnalar
 *    `BUDGET_EXCEPTIONS` içinde gerekçesiyle durur ve büyümeyi engeller.
 * 2. **Gerekçeli bastırma.** `@ts-ignore` yasak (`@ts-expect-error` kullanılır);
 *    her `@ts-expect-error`, `eslint-disable…` ve `#[allow(...)]` satırı
 *    `-- gerekçe` taşımalı. Gerekçesiz bastırma sessiz borçtur.
 * 3. **Üretimde hata ayıklama çıktısı yok.** Arayüz ve kompozisyon kodunda
 *    `console.log/debug/warn/table`; Rust'ta `dbg!` ve `println!` yasak.
 *    `console.error` (ErrorBoundary) ve `eprintln!` tanılama için serbesttir
 *    (C/05). `tools/` betiklerinin stdout'u ürünün kendisidir, kural dışıdır.
 *
 * Kullanım: node tools/check-code-health.mjs [--json]
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();

/** Taranan ağaçlar ve uzantılar. */
export const TREES = [
  { dir: "studio/src", extensions: [".ts", ".tsx", ".mts"] },
  { dir: "src", extensions: [".ts", ".tsx"] },
  { dir: "tools", extensions: [".mjs", ".mts"] },
  { dir: path.join("src-tauri", "src"), extensions: [".rs"] },
];

/** Uzantı ve ağaç bazlı varsayılan bütçeler (satır). */
export const BUDGETS = {
  "studio/src": 1000,
  src: 1000,
  "src/videos": 2600,
  tools: 1000,
  "src-tauri/src": 1200,
};

/**
 * Varsayılan bütçeyi aşmasına bilinçli olarak izin verilen dosyalar.
 * Her giriş gerekçe ve hedef sürüm taşır; süre bitince bütçe düşürülür.
 */
export const BUDGET_EXCEPTIONS = {
  "src-tauri/src/lib.rs": {
    // 15 Aralık 2026: `cargo fmt` aynı kodu satırlara böldü (+297 satır, mantık
    // değişmedi). Bütçe yeni satır sayısına sabitlendi; ek pay verilmedi, çünkü
    // dosya hâlâ bölünmeyi bekliyor. Bir sonraki ekleme kapıyı yine kırar.
    lines: 3854,
    reason:
      "Tauri komut yüzeyi tek dosyada; modül ayrımı generate_handler listesini ve IPC sözleşmesini birlikte değiştirir — 1.1.0'da bölünecek (biçimlendirme bütçeyi 3560 → 3854 taşıdı)",
    until: "1.1.0",
  },
  "src/videos/argus/scenes.tsx": {
    lines: 2530,
    reason: "Argus filmi sahne listesi; her sahne kendi bileşeni, veri ağırlıklı",
    until: "1.1.0",
  },
};

/** Bu dosyalar kendi kural metnini taşıdığı için taranmaz (bütçe hariç). */
export const SELF = ["tools/check-code-health.mjs", "tools/check-code-health.test.mjs"];

/** `--` sonrası boş olmayan gerekçe isteyen bastırma kalıpları. */
const SUPPRESSION = [
  { id: "eslint-disable", pattern: /\beslint-disable(?:-next-line|-line)?\b/ },
  { id: "ts-expect-error", pattern: /@ts-expect-error\b/ },
  { id: "ts-ignore", pattern: /@ts-ignore\b/ },
  { id: "rust-allow", pattern: /#\[allow\(/ },
];

/** Üretimde yasak hata ayıklama çıktısı; kapsam `scope` ile sınırlı. */
const DEBUG_OUTPUT = [
  {
    id: "console.log",
    pattern: /\bconsole\.(?:log|debug|warn|table)\s*\(/,
    scope: ["studio/src", "src"],
  },
  { id: "dbg", pattern: /\bdbg!\s*\(/, scope: ["src-tauri/src"] },
  { id: "println", pattern: /\bprintln!\s*\(/, scope: ["src-tauri/src"] },
];

const REASON = /\s--\s+\S/;
const COMMENT = /^\s*(\/\/|\/\*|\*|#)/;

/** Depodaki taranan dosyaları döndürür (test dosyaları dahil). */
export const collectFiles = (root = ROOT) => {
  const files = [];
  const walk = (dir) => {
    let entries = [];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else files.push(full);
    }
  };
  for (const tree of TREES) walk(path.join(root, tree.dir));
  return files
    .filter((file) => {
      const extension = path.extname(file);
      return TREES.some((tree) => tree.extensions.includes(extension));
    })
    .sort();
};

/** Depo köküne göre göreli, `/` ayraçlı yol. */
export const relative = (root, file) => path.relative(root, file).split(path.sep).join("/");

/** Dosyanın ait olduğu ağacın bütçesini bulur (en özgül önek kazanır). */
export const budgetFor = (id) => {
  const exception = BUDGET_EXCEPTIONS[id];
  if (exception) return exception.lines;
  const prefix = Object.keys(BUDGETS)
    .filter((key) => id === key || id.startsWith(`${key}/`))
    .sort((left, right) => right.length - left.length)[0];
  return prefix ? BUDGETS[prefix] : BUDGETS["studio/src"];
};

/** Kalıbın dosya yolunda kapsam içinde olup olmadığını söyler. */
export const inScope = (scope, id) =>
  scope.some((key) => id === key || id.startsWith(`${key}/`));

/** Tek dosyayı denetler. */
export const auditFile = (id, source) => {
  const problems = [];
  const lines = source.split(/\r?\n/);
  const budget = budgetFor(id);
  const lineCount = lines.length;
  const self = SELF.includes(id);

  if (lineCount > budget) {
    problems.push(`${id}: ${lineCount} satır, bütçe ${budget} — bölünmeli (docs/kod-sagligi.md §2)`);
  }
  if (self) return { id, lines: lineCount, budget, problems };

  lines.forEach((line, index) => {
    const where = `${id}:${index + 1}`;
    for (const rule of SUPPRESSION) {
      if (!rule.pattern.test(line)) continue;
      if (rule.id === "ts-ignore") {
        problems.push(`${where}: @ts-ignore yasak — @ts-expect-error -- gerekçe kullan`);
        continue;
      }
      if (!REASON.test(line)) {
        problems.push(`${where}: gerekçesiz bastırma (${rule.id}) — "-- gerekçe" ekle`);
      }
    }
    if (COMMENT.test(line)) return;
    for (const rule of DEBUG_OUTPUT) {
      if (!inScope(rule.scope, id)) continue;
      if (rule.pattern.test(line)) {
        problems.push(`${where}: üretimde hata ayıklama çıktısı (${rule.id})`);
      }
    }
  });

  return { id, lines: lineCount, budget, problems };
};

/** Tüm dosyaları denetler ve özet üretir. */
export const auditRepo = (files) => {
  const problems = [];
  const report = [];
  for (const [id, source] of Object.entries(files)) {
    const result = auditFile(id, source);
    report.push({ id: result.id, lines: result.lines, budget: result.budget });
    problems.push(...result.problems);
  }
  report.sort((left, right) => right.lines - left.lines);
  return {
    ok: problems.length === 0,
    files: report.length,
    totalLines: report.reduce((sum, entry) => sum + entry.lines, 0),
    largest: report.slice(0, 5),
    suppressions: Object.fromEntries(
      SUPPRESSION.map((rule) => [
        rule.id,
        Object.entries(files)
          .filter(([id]) => !SELF.includes(id))
          .reduce(
            (count, [, source]) =>
              count + (source.match(new RegExp(rule.pattern.source, "g")) ?? []).length,
            0,
          ),
      ]),
    ),
    problems,
  };
};

const main = () => {
  const files = Object.fromEntries(
    collectFiles(ROOT).map((file) => [relative(ROOT, file), readFileSync(file, "utf8")]),
  );
  const report = auditRepo(files);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else if (report.ok) {
    const largest = report.largest[0];
    console.log(
      `Kod sağlığı: ${report.files} dosya · ${report.totalLines} satır · en büyük ${largest.id} (${largest.lines}/${largest.budget}) · 0 bulgu`,
    );
  } else {
    console.log(`Kod sağlığı kapısı kırıldı (${report.problems.length} bulgu):`);
    for (const problem of report.problems) console.log(`- ${problem}`);
  }
  process.exit(report.ok ? 0 : 1);
};

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) main();
