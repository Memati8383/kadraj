import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BUDGET_EXCEPTIONS,
  auditFile,
  auditRepo,
  budgetFor,
  collectFiles,
  inScope,
  relative,
} from "./check-code-health.mjs";

test("bütçe dosya ağacından gelir, istisna varsayılanı ezer", () => {
  assert.equal(budgetFor("studio/src/components/Inspector.tsx"), 1000);
  assert.equal(budgetFor("src/videos/niko/scenes.tsx"), 2600);
  assert.equal(budgetFor("tools/coverage.mjs"), 1000);
  assert.equal(budgetFor("src-tauri/src/lib.rs"), BUDGET_EXCEPTIONS["src-tauri/src/lib.rs"].lines);
});

test("bütçeyi aşan dosya bulgu üretir", () => {
  const source = "// satır\n".repeat(1001);
  const result = auditFile("studio/src/kocaman.ts", source);
  assert.equal(result.problems.length, 1);
  assert.match(result.problems[0], /1002 satır, bütçe 1000 — bölünmeli/);
});

test("bütçe sınırındaki dosya geçer", () => {
  const result = auditFile("studio/src/tam.ts", "// satır\n".repeat(999));
  assert.deepEqual(result.problems, []);
  assert.equal(result.lines, 1000);
});

test("@ts-ignore yasak, @ts-expect-error gerekçesiyle serbest", () => {
  const ignored = auditFile("studio/src/a.ts", "// @ts-ignore\nconst x = 1;\n");
  assert.equal(ignored.problems.length, 1);
  assert.match(ignored.problems[0], /@ts-ignore yasak/);

  const expected = auditFile(
    "studio/src/a.ts",
    "// @ts-expect-error -- tarayıcı API'si tip bildiriminde yok\nconst x = 1;\n",
  );
  assert.deepEqual(expected.problems, []);
});

test("gerekçesiz eslint-disable bulgu üretir, gerekçeli geçer", () => {
  const bare = auditFile("studio/src/a.tsx", "// eslint-disable-next-line kural\n");
  assert.equal(bare.problems.length, 1);
  assert.match(bare.problems[0], /gerekçesiz bastırma \(eslint-disable\)/);

  const explained = auditFile(
    "studio/src/a.tsx",
    "// eslint-disable-next-line kural -- gömülü veri URI'si\n",
  );
  assert.deepEqual(explained.problems, []);
});

test("gerekçesiz #[allow(...)] bulgu üretir", () => {
  const bare = auditFile("src-tauri/src/lib.rs", "#[allow(dead_code)]\nfn a() {}\n");
  assert.equal(bare.problems.length, 1);
  assert.match(bare.problems[0], /rust-allow/);

  const explained = auditFile(
    "src-tauri/src/lib.rs",
    "#[allow(dead_code)] // -- Windows'a özgü yol, Linux'ta kullanılmaz\nfn a() {}\n",
  );
  assert.deepEqual(explained.problems, []);
});

test("arayüzde console.log yasak, console.error serbest", () => {
  const debug = auditFile("studio/src/a.ts", "console.log('x');\n");
  assert.equal(debug.problems.length, 1);
  assert.match(debug.problems[0], /console\.log/);

  const error = auditFile("studio/src/a.ts", "console.error('x', error);\n");
  assert.deepEqual(error.problems, []);
});

test("CLI betiklerinde console.log ürün çıktısıdır, yasak değil", () => {
  const result = auditFile("tools/bir-betik.mjs", "console.log('rapor');\n");
  assert.deepEqual(result.problems, []);
});

test("Rust'ta println! ve dbg! yasak, eprintln! serbest", () => {
  const printed = auditFile("src-tauri/src/lib.rs", "println!(\"x\");\n");
  assert.equal(printed.problems.length, 1);
  assert.match(printed.problems[0], /println/);

  const debug = auditFile("src-tauri/src/lib.rs", "let x = dbg!(1);\n");
  assert.equal(debug.problems.length, 1);
  assert.match(debug.problems[0], /dbg/);

  const logged = auditFile("src-tauri/src/lib.rs", "eprintln!(\"x\");\n");
  assert.deepEqual(logged.problems, []);
});

test("kural metnini taşıyan kendi dosyası taranmaz ama bütçeye uyar", () => {
  const self = auditFile("tools/check-code-health.mjs", "console.log('x'); // @ts-ignore\n");
  assert.deepEqual(self.problems, []);
  const oversize = auditFile("tools/check-code-health.mjs", "// x\n".repeat(1001));
  assert.equal(oversize.problems.length, 1);
});

test("kapsam kontrolü önek sınırında ayrım yapar", () => {
  assert.equal(inScope(["studio/src"], "studio/src/a.ts"), true);
  assert.equal(inScope(["studio/src"], "studio/srcx/a.ts"), false);
  assert.equal(inScope(["src"], "src/videos/a.tsx"), true);
});

test("depodaki dosyalar kapıdan geçer ve istisnalar belgelidir", () => {
  const files = Object.fromEntries(
    collectFiles(process.cwd()).map((file) => [relative(process.cwd(), file), readFileSync(file, "utf8")]),
  );
  const report = auditRepo(files);
  assert.deepEqual(report.problems, []);
  assert.ok(report.files > 100, `taranan dosya az: ${report.files}`);
  for (const [id, exception] of Object.entries(BUDGET_EXCEPTIONS)) {
    assert.ok(files[id], `istisna dosyası yok: ${id}`);
    assert.ok(exception.reason.length > 20, `gerekçe kısa: ${id}`);
    assert.match(exception.until, /^\d+\.\d+\.\d+$/);
  }
});
