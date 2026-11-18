import assert from "node:assert/strict";
import test from "node:test";
import {
  baselineFrom,
  blockingViolations,
  buildReport,
  describe as describeViolation,
  evaluate,
  parseCoverageTable,
  summaryLines,
  testFiles,
} from "./coverage.mjs";

const sample = [
  "---------------------------------------------",
  "file        | line % | branch % | funcs % | uncovered lines",
  "src         |        |          |         |",
  " lib        |        |          |         |",
  "  errors.ts |  97.58 |    75.00 |  100.00 | 123-125 127",
  "  brand.ts  |  96.81 |    84.95 |  100.00 | 31-32",
  "all files   |  87.40 |    77.59 |   87.21 |",
].join("\n");

const thresholds = {
  overall: { lines: 85, branches: 75, functions: 85 },
  files: {
    "studio/src/lib/errors.ts": { lines: 95, branches: 70, functions: 95 },
    "studio/src/lib/brand.ts": { lines: 90, branches: 75, functions: 95 },
  },
};

const measured = () => parseCoverageTable(sample);

const kinds = (violations) => violations.map((violation) => violation.kind);

test("kapsam tablosu dosyaları ve genel satırı ayrıştırır", () => {
  const parsed = measured();
  assert.equal(parsed.files.size, 2);
  assert.deepEqual(parsed.files.get("errors.ts"), {
    lines: 97.58,
    branches: 75,
    functions: 100,
    uncovered: "123-125 127",
  });
  assert.equal(parsed.overall?.lines, 87.4);
  assert.equal(parsed.overall?.uncovered, "");
});

test("dizin başlıkları ve tablo başlığı dosya sayılmaz", () => {
  const parsed = measured();
  for (const name of ["src", "lib", "file"]) {
    assert.equal(parsed.files.has(name), false, name);
  }
});

test("kapsamı yeterli ölçüm hiçbir bulgu üretmez", () => {
  const { violations } = evaluate({ measurements: measured(), thresholds, baseline: null });
  assert.deepEqual(violations, []);
});

test("eşiğin altına inen dosya ve genel kapsam ayrı ayrı raporlanır", () => {
  const parsed = measured();
  parsed.files.set("errors.ts", { lines: 90, branches: 60, functions: 100, uncovered: "" });
  parsed.overall.lines = 80;
  const { violations } = evaluate({ measurements: parsed, thresholds, baseline: null });
  const below = violations.filter((violation) => violation.kind === "below-threshold");
  assert.ok(below.some((violation) => violation.scope === "studio/src/lib/errors.ts" && violation.metric === "lines"));
  assert.ok(below.some((violation) => violation.scope === "overall" && violation.metric === "lines"));
});

test("eşiği olmayan yeni dosya kapıyı kırar", () => {
  const parsed = measured();
  parsed.files.set("yeni.ts", { lines: 100, branches: 100, functions: 100, uncovered: "" });
  const { violations } = evaluate({ measurements: parsed, thresholds, baseline: null });
  assert.deepEqual(kinds(violations), ["unmeasured-file"]);
  assert.match(violations[0].scope, /yeni\.ts/);
});

test("tanımlı ama ölçülmeyen dosya sessizce geçmez", () => {
  const parsed = measured();
  parsed.files.delete("brand.ts");
  const { violations } = evaluate({ measurements: parsed, thresholds, baseline: null });
  assert.deepEqual(kinds(violations), ["missing-measurement"]);
});

test("önceki ölçüme göre düşüş regresyon sayılır", () => {
  const parsed = measured();
  const baseline = {
    overall: { lines: 87.4, branches: 77.59, functions: 87.21 },
    files: { "studio/src/lib/errors.ts": { lines: 99, branches: 75, functions: 100 } },
  };
  const { violations } = evaluate({ measurements: parsed, thresholds, baseline });
  assert.deepEqual(kinds(violations), ["regression"]);
});

test("tolerans içindeki küçük dalgalanma kabul edilir", () => {
  const parsed = measured();
  const baseline = {
    files: { "studio/src/lib/errors.ts": { lines: 97.9, branches: 75, functions: 100 } },
  };
  const { violations } = evaluate({ measurements: parsed, thresholds, baseline });
  assert.deepEqual(violations, []);
});

test("eşik tablosu eksik metrik taşıyamaz", () => {
  const parsed = measured();
  const broken = {
    overall: { lines: 85, branches: 75, functions: 85 },
    files: {
      "studio/src/lib/errors.ts": { lines: 95, branches: 70 },
      "studio/src/lib/brand.ts": { lines: 90, branches: 75, functions: 95 },
    },
  };
  const { violations } = evaluate({ measurements: parsed, thresholds: broken, baseline: null });
  assert.deepEqual(kinds(violations), ["threshold-missing"]);
});

test("test listesi package.json ile tek kaynaktan gelir", () => {  const files = testFiles();
  assert.ok(files.length >= 18);
  assert.ok(files.every((file) => file.endsWith(".test.mts") || file.endsWith(".test.mjs")));
  assert.ok(files.includes("studio/src/lib/errors.test.mts"));
});

test("--update yalnız regresyonu affeder, eşik altını affetmez", () => {
  const violations = [
    { kind: "regression", scope: "a.ts", metric: "lines" },
    { kind: "below-threshold", scope: "b.ts", metric: "lines" },
    { kind: "unmeasured-file", scope: "c.ts" },
  ];
  assert.deepEqual(blockingViolations(violations, false), violations);
  assert.deepEqual(
    blockingViolations(violations, true).map((violation) => violation.kind),
    ["below-threshold", "unmeasured-file"],
  );
});

test("buildReport dosyaları sıralar, eşiği ve bulguları rapora taşır", () => {
  const parsed = measured();
  const { violations, resolved } = evaluate({ measurements: parsed, thresholds, baseline: null });
  const { report, files } = buildReport({
    overall: parsed.overall,
    thresholds,
    violations,
    resolved,
    tests: 26,
    node: "v22.0.0",
  });
  assert.equal(report.tests, 26);
  assert.equal(report.generatedBy, "tools/coverage.mjs");
  assert.equal(report.overall.lines, 87.4);
  assert.equal(report.thresholds.tolerance, 0.5);
  assert.deepEqual(report.violations, []);
  assert.deepEqual(files.map((file) => file.path), ["studio/src/lib/brand.ts", "studio/src/lib/errors.ts"]);
  assert.equal(files[0].functions, 100);
});

test("baselineFrom dosya eşiklerini taban çizgisine yazar", () => {
  const parsed = measured();
  const { violations, resolved } = evaluate({ measurements: parsed, thresholds, baseline: null });
  const { report } = buildReport({ overall: parsed.overall, thresholds, violations, resolved });
  const baseline = baselineFrom(report);
  assert.equal(baseline.generatedBy, "tools/coverage.mjs --update");
  assert.equal(baseline.overall.branches, 77.59);
  assert.deepEqual(baseline.files["studio/src/lib/errors.ts"], { lines: 97.58, branches: 75, functions: 100 });
});

test("summaryLines genel özeti ve en düşük üç dosyayı yazar", () => {
  const parsed = measured();
  const { violations, resolved } = evaluate({ measurements: parsed, thresholds, baseline: null });
  const { report } = buildReport({ overall: parsed.overall, thresholds, violations, resolved });
  const lines = summaryLines(report, 2.5);
  assert.match(lines[0], /^Kapsam: satır %87\.40 · dal %77\.59 · fonksiyon %87\.21 · 2 dosya · 2\.5s$/);
  assert.equal(lines.length, 3);
  assert.match(lines[1], /en düşük: studio\/src\/lib\/brand\.ts/);
});

test("bulgu metinleri yol, metrik ve değerleri içerir", () => {
  const cases = [
    [{ kind: "below-threshold", scope: "a.ts", metric: "lines", actual: 80, minimum: 90 }, /a\.ts · lines: 80\.00 < 90/],
    [{ kind: "regression", scope: "a.ts", metric: "branches", actual: 70, previous: 80, tolerance: 0.5 }, /80\.00 → 70\.00 \(tolerans 0\.5\)/],
    [{ kind: "unmeasured-file", scope: "yeni.ts" }, /yeni\.ts: kapsam raporunda var/],
    [{ kind: "missing-measurement", scope: "eski.ts" }, /eski\.ts: eşik tanımlı ama hiç ölçülmedi/],
    [{ kind: "threshold-missing", scope: "a.ts", metric: "functions" }, /functions: eşik tanımlı değil/],
    [{ kind: "bilinmeyen", scope: "a.ts" }, /bilinmeyen: a\.ts/],
  ];
  for (const [violation, expected] of cases) {
    assert.match(describeViolation(violation), expected);
  }
  assert.match(describeViolation({ kind: "below-threshold", scope: "a.ts", metric: "lines" }), /— < —/);
});
