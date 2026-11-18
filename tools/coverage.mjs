#!/usr/bin/env node
/**
 * Test kapsamı kapısı.
 *
 * `npm run test` ile aynı test listesini Node'un yerleşik kapsam ölçümüyle
 * çalıştırır (ek bağımlılık yok), sonucu `docs/kanit/C01/coverage.json`
 * dosyasına yazar ve üç kuralı uygular:
 *
 * 1. Genel eşik: satır, dal ve fonksiyon yüzdeleri tabanın altına inemez.
 * 2. Dosya eşiği: kapsam raporundaki her dosyanın kendi eşiği olmalı;
 *    tanımsız dosya kapıyı kırar (yeni kod ölçümsüz kalamaz).
 * 3. Kilit: önceki ölçüme göre 0,5 puandan fazla düşüş kabul edilmez.
 *    Bilinçli düşüş `--update` ile kayda geçirilir.
 *
 * Kullanım:
 *   node tools/coverage.mjs            # ölç, denetle
 *   node tools/coverage.mjs --update   # ölçümü yeni taban çizgisi yap
 *   node tools/coverage.mjs --json     # yalnız JSON raporu yazdır
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const THRESHOLDS = join(ROOT, "tools", "coverage-thresholds.json");
const BASELINE = join(ROOT, "tools", "coverage-baseline.json");
const REPORT = join(ROOT, "docs", "kanit", "C01", "coverage.json");
const TOLERANCE = 0.5;

const INCLUDE = [
  "studio/src/lib/**",
  "tools/**",
  "src/videos/studio/**",
];

const toPosix = (value) => value.split(sep).join("/");

/** `npm test` listesini tek kaynaktan alır; ikinci bir liste tutulmaz. */
export const testFiles = (root = ROOT) => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const script = pkg.scripts?.test ?? "";
  const match = /^node --test\s+(.+)$/.exec(script.trim());
  if (!match) throw new Error("package.json içindeki test betiği beklenen biçimde değil.");
  return match[1].trim().split(/\s+/);
};

/**
 * Node'un kapsam tablosunu ayrıştırır. Satır biçimi:
 *   `<ad> | 87.40 | 77.59 | 87.21 | 12-15`
 * Dizin başlıklarında yüzdeler boştur ve atlanır.
 */
export const parseCoverageTable = (text) => {
  const files = new Map();
  let overall = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.includes("|")) continue;
    const parts = line.split("|").map((part) => part.trim());
    if (parts.length < 4) continue;
    const numbers = parts.slice(1, 4).map(Number);
    if (numbers.some((value) => !Number.isFinite(value))) continue;
    const name = parts[0].replace(/^[^A-Za-z0-9_.-]+/, "").trim();
    if (!name) continue;
    // Dizin başlıkları ("src", "lib" …) yüzde taşımaz; yalnız dosyalar sayılır.
    if (name !== "all files" && !/\.(mjs|mts|tsx?)$/.test(name)) continue;
    const entry = {
      lines: numbers[0],
      branches: numbers[1],
      functions: numbers[2],
      uncovered: parts[4] ?? "",
    };
    if (name === "all files") overall = entry;
    else files.set(name, entry);
  }
  return { files, overall };
};

/** Kapsam raporu yalnız dosya adı verir; depo yolunu burada çözeriz. */
export const sourceIndex = (root = ROOT) => {
  const roots = ["studio/src/lib", "tools", "src/videos/studio"];
  const index = new Map();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(mjs|mts|ts|tsx)$/.test(entry.name)) continue;
      if (/\.test\./.test(entry.name)) continue;
      const key = entry.name.replace(/\.(mts|tsx)$/, ".ts").replace(/\.mjs$/, ".mjs");
      const value = toPosix(relative(root, full));
      const current = index.get(key);
      if (!current || value.length < current.length) index.set(key, value);
    }
  };
  for (const dir of roots) {
    const full = join(root, dir);
    try {
      if (statSync(full).isDirectory()) walk(full);
    } catch {
      /* klasör yoksa sessizce atla */
    }
  }
  return index;
};

const METRICS = ["lines", "branches", "functions"];

/** Ölçümleri eşiklerle ve önceki taban çizgisiyle karşılaştırır. */
export const evaluate = ({ measurements, thresholds, baseline, tolerance = TOLERANCE }) => {
  const violations = [];
  const resolved = new Map();
  for (const [name, value] of measurements.files) {
    const path = sourceIndex().get(name) ?? name;
    resolved.set(path, value);
  }

  for (const metric of METRICS) {
    const minimum = thresholds.overall?.[metric];
    const actual = measurements.overall?.[metric];
    if (typeof minimum !== "number") {
      violations.push({ kind: "threshold-missing", scope: "overall", metric });
    } else if (typeof actual !== "number" || actual + 1e-9 < minimum) {
      violations.push({
        kind: "below-threshold",
        scope: "overall",
        metric,
        actual: actual ?? null,
        minimum,
      });
    }
  }

  const known = new Map(Object.entries(thresholds.files ?? {}));
  for (const [path, value] of resolved) {
    const limits = known.get(path);
    if (!limits) {
      violations.push({ kind: "unmeasured-file", scope: path });
      continue;
    }
    for (const metric of METRICS) {
      const minimum = limits[metric];
      if (typeof minimum !== "number") {
        violations.push({ kind: "threshold-missing", scope: path, metric });
      } else if (value[metric] + 1e-9 < minimum) {
        violations.push({
          kind: "below-threshold",
          scope: path,
          metric,
          actual: value[metric],
          minimum,
        });
      }
      const previous = baseline?.files?.[path]?.[metric];
      if (typeof previous === "number" && value[metric] + tolerance < previous) {
        violations.push({
          kind: "regression",
          scope: path,
          metric,
          actual: value[metric],
          previous,
          tolerance,
        });
      }
    }
  }
  for (const path of known.keys()) {
    if (!resolved.has(path)) violations.push({ kind: "missing-measurement", scope: path });
  }

  // Genel kapsam da geriye gidemez.
  if (baseline?.overall) {
    for (const metric of METRICS) {
      const previous = baseline.overall[metric];
      const actual = measurements.overall?.[metric];
      if (typeof previous === "number" && typeof actual === "number" && actual + tolerance < previous) {
        violations.push({
          kind: "regression",
          scope: "overall",
          metric,
          actual,
          previous,
          tolerance,
        });
      }
    }
  }

  return { violations, resolved };
};

const measure = () => {
  // Test dosyaları ölçüme girmez: Node 24 onları kendiliğinden dışlar, Node 22
  // dışlamaz. Açık bayrak olmadan aynı kod farklı Node sürümünde farklı
  // "ölçülmemiş dosya" listesi üretiyordu (CI'da 48 dosya, yerelde 23).
  const args = [
    "--test",
    "--experimental-test-coverage",
    "--test-coverage-exclude=**/*.test.*",
    ...INCLUDE.map((glob) => `--test-coverage-include=${glob}`),
    ...testFiles(),
  ];
  const started = Date.now();
  const run = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  });
  const output = `${run.stdout ?? ""}\n${run.stderr ?? ""}`;
  return {
    status: run.status ?? 1,
    output,
    parsed: parseCoverageTable(output),
    seconds: Math.round((Date.now() - started) / 100) / 10,
  };
};

const readJson = (path, fallback) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
};

const format = (value) => (typeof value === "number" ? value.toFixed(2) : "—");

export const describe = (violation) => {
  switch (violation.kind) {
    case "below-threshold":
      return `${violation.scope} · ${violation.metric}: ${format(violation.actual)} < ${format(violation.minimum)}`;
    case "regression":
      return `${violation.scope} · ${violation.metric}: ${format(violation.previous)} → ${format(violation.actual)} (tolerans ${violation.tolerance})`;
    case "unmeasured-file":
      return `${violation.scope}: kapsam raporunda var ama eşik tablosunda yok`;
    case "missing-measurement":
      return `${violation.scope}: eşik tanımlı ama hiç ölçülmedi (test kapsamı dışında kalmış)`;
    case "threshold-missing":
      return `${violation.scope} · ${violation.metric}: eşik tanımlı değil`;
    default:
      return `${violation.kind}: ${violation.scope ?? ""}`;
  }
};

/**
 * Kapıyı kıran bulgular. `--update` yalnız regresyonları affeder; eşik altı ve
 * ölçülmemiş dosya bilinçli güncellemede de engeller.
 */
export const blockingViolations = (violations, update) =>
  update ? violations.filter((violation) => violation.kind !== "regression") : violations;

/** Ölçümden JSON raporunu ve sıralı dosya listesini kurar (saf). */
export const buildReport = ({
  overall,
  thresholds,
  violations,
  resolved,
  tests = testFiles().length,
  node = process.version,
}) => {
  const files = [...resolved.entries()]
    .sort(([left], [right]) => left.localeCompare(right, "tr"))
    .map(([path, value]) => ({
      path,
      lines: value.lines,
      branches: value.branches,
      functions: value.functions,
    }));
  const report = {
    generatedBy: "tools/coverage.mjs",
    node,
    tests,
    overall: {
      lines: overall.lines,
      branches: overall.branches,
      functions: overall.functions,
    },
    thresholds: {
      overall: thresholds.overall,
      tolerance: TOLERANCE,
      files: thresholds.files,
    },
    violations: violations.map(describe),
    files,
  };
  return { report, files };
};

/** Taban çizgisi dosyasının içeriği (saf). */
export const baselineFrom = (report) => ({
  generatedBy: "tools/coverage.mjs --update",
  tolerance: TOLERANCE,
  overall: report.overall,
  files: Object.fromEntries(report.files.map((file) => [file.path, {
    lines: file.lines,
    branches: file.branches,
    functions: file.functions,
  }])),
});

/** İnsan için konsol özeti satırları (saf). */
export const summaryLines = (report, seconds) => {
  const lines = [
    `Kapsam: satır %${format(report.overall.lines)} · dal %${format(report.overall.branches)} · fonksiyon %${format(report.overall.functions)} · ${report.files.length} dosya · ${seconds}s`,
  ];
  const weakest = [...report.files].sort((left, right) => left.lines - right.lines).slice(0, 3);
  for (const file of weakest) {
    lines.push(`  en düşük: ${file.path} · satır %${format(file.lines)} · dal %${format(file.branches)}`);
  }
  return lines;
};

const main = () => {
  const argv = process.argv.slice(2);
  const update = argv.includes("--update");
  const jsonOnly = argv.includes("--json");

  const thresholds = readJson(THRESHOLDS, null);
  if (!thresholds) {
    console.error(`Eşik dosyası okunamadı: ${toPosix(relative(ROOT, THRESHOLDS))}`);
    return 1;
  }
  const baseline = readJson(BASELINE, null);

  const result = measure();
  if (result.status !== 0 || !result.parsed.overall) {
    console.error("Testler geçmedi; kapsam ölçülemedi.");
    const tail = result.output.trim().split(/\r?\n/).slice(-25).join("\n");
    console.error(tail);
    return 1;
  }

  const { violations, resolved } = evaluate({
    measurements: result.parsed,
    thresholds,
    baseline,
  });

  const { report } = buildReport({
    overall: result.parsed.overall,
    thresholds,
    violations,
    resolved,
  });

  // `--update` bilinçli düşüşü kayda geçirir: regresyon bulguları rapora yazılır
  // ama kapıyı kırmaz; eşik altı ve ölçülmemiş dosya yine engeller.
  const blocking = blockingViolations(violations, update);

  if (blocking.length === 0) {
    mkdirSync(dirname(REPORT), { recursive: true });
    writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    if (update) {
      writeFileSync(BASELINE, `${JSON.stringify(baselineFrom(report), null, 2)}\n`, "utf8");
    }
  }

  if (jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
    return blocking.length === 0 ? 0 : 1;
  }

  for (const line of summaryLines(report, result.seconds)) console.log(line);

  if (blocking.length > 0) {
    console.error(`\nKapsam kapısı kırıldı (${blocking.length} bulgu):`);
    for (const violation of blocking) console.error(`  - ${describe(violation)}`);
    if (update) {
      console.error("--update verildi ama önce eşikler sağlanmalı; taban çizgisi yazılmadı.");
    }
    return 1;
  }

  for (const violation of violations) {
    console.warn(`  kabul edildi (--update): ${describe(violation)}`);
  }

  console.log(`Kapsam kapısı geçti · rapor: ${toPosix(relative(ROOT, REPORT))}${update ? " · taban çizgisi güncellendi" : ""}`);
  return 0;
};

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  process.exit(main());
}
