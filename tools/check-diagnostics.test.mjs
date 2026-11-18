import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  auditConsoleOutput,
  auditLogger,
  auditPolicy,
  auditRepo,
  auditRustOutput,
  collectCallText,
  collectSources,
  parseRecordCalls,
} from "./check-diagnostics.mjs";

const LOGGER = `pub const MAX_LOG_BYTES: u64 = 512 * 1024;
pub const KEEP_LOGS: usize = 3;
pub const SCOPES: [&str; 1] = ["app"];
pub fn redact(text: &str) -> String { text.to_string() }
pub fn record(root: &Path, level: &str, scope: &str, message: &str) {
    if !SCOPES.contains(&scope) { return; }
    let line = json!({ "ts": 1, "level": level, "scope": scope, "message": message });
}
pub fn tail(root: &Path, limit: usize) -> Vec<Value> {
    serde_json::from_str(line).ok()
}
pub fn summary() {}
pub fn export() {}
`;

const DOCS = "logs/ NDJSON 512 KiB kadraj.1.jsonl maskelen";

test("kapsam listesi günlük modülüyle aynı", () => {
  const source = readFileSync(path.join("src-tauri", "src", "diagnostics.rs"), "utf8");
  assert.deepEqual(source.match(/SCOPES[^=]*= \[([^\]]+)\]/s)[1].match(/"[a-z]+"/g).map((s) => s.slice(1, -1)), [
    "app",
    "render",
    "project",
    "asset",
    "tts",
    "whisper",
    "repair",
  ]);
});

test("günlük modülü sözleşmeyi taşır", () => {
  assert.deepEqual(auditLogger(LOGGER), []);
});

test("eksik imza ve alan bulgu üretir", () => {
  const problems = auditLogger("pub fn record() {}");
  assert.ok(problems.some((problem) => problem.includes('"pub fn tail" yok')));
  assert.ok(problems.some((problem) => problem.includes("ts/level/message")));
  assert.ok(problems.some((problem) => problem.includes("bilinmeyen kapsam")));
  assert.ok(problems.some((problem) => problem.includes("bozuk satır")));
});

test("record çağrıları seviye ve kapsamla çözülür", () => {
  const files = {
    "src-tauri/src/lib.rs": [
      'diagnostics::record(root, "info", "app", "açıldı");',
      'diagnostics::record(&root, "warn", "render", &format!("x {id}"));',
    ].join("\n"),
  };
  const { calls, problems } = parseRecordCalls(files);
  assert.deepEqual(problems, []);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map((call) => call.scope), ["app", "render"]);
  assert.equal(calls[1].line, 2);
});

test("bilinmeyen seviye ve kapsam reddedilir", () => {
  const { problems } = parseRecordCalls({
    "src-tauri/src/lib.rs": [
      'diagnostics::record(root, "debug", "app", "x");',
      'diagnostics::record(root, "info", "serbest", "x");',
    ].join("\n"),
  });
  assert.equal(problems.length, 2);
  assert.match(problems[0], /bilinmeyen seviye "debug"/);
  assert.match(problems[1], /bilinmeyen kapsam "serbest"/);
});

test("metin olmayan seviye reddedilir", () => {
  const { problems } = parseRecordCalls({
    "src-tauri/src/lib.rs": "diagnostics::record(root, seviye, kapsam, metin);",
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /metin değil/);
});

test("Rust ham çıktısı ve yorum satırı ayrımı", () => {
  const files = {
    "src-tauri/src/a.rs": [
      "// eprintln! yorumda serbest",
      'eprintln!("ham");',
      'println!("ham");',
      "dbg!(x);",
    ].join("\n"),
    "studio/src/a.tsx": "println! sayılmaz",
  };
  const problems = auditRustOutput(files);
  assert.equal(problems.length, 3);
  assert.ok(problems.every((problem) => problem.startsWith("src-tauri/src/a.rs:")));
});

test("arayüz konsol çıktısı allowlist dışında reddedilir", () => {  const files = {
    "studio/src/components/ErrorBoundary.tsx": "console.error('a', error);",
    "studio/src/lib/api.ts": "console.warn('x');\nconsole.error('y');",
    "studio/src/ok.tsx": "// not",
  };
  const problems = auditConsoleOutput(files);
  assert.equal(problems.length, 2);
  assert.ok(problems[0].includes("console.warn"));
  assert.ok(problems[1].includes("yalnız ErrorBoundary"));
});

test("depo hijyeni ve politika ifadeleri denetlenir", () => {
  assert.deepEqual(auditPolicy({ gitignore: "node_modules\nlogs/\n", docs: DOCS }), []);
  const problems = auditPolicy({ gitignore: "node_modules\n", docs: "boş" });
  assert.ok(problems.some((problem) => problem.includes('"logs/"')));
  assert.ok(problems.some((problem) => problem.includes('"512 KiB"')));
});

test("birleşik rapor temiz depoda ok döner", () => {
  const report = auditRepo({
    files: { "src-tauri/src/lib.rs": 'diagnostics::record(root, "info", "app", "açıldı");' },
    logger: LOGGER,
    gitignore: "logs/\n",
    docs: DOCS,
  });
  assert.equal(report.ok, true);
  assert.equal(report.records, 1);
  assert.deepEqual(report.scopes, ["app"]);
  assert.equal(report.files, 1);
});

test("toplayıcı yalnız kaynak uzantılarını ve var olan klasörleri gezer", () => {
  const files = collectSources(process.cwd(), ["tools", "olmayan-klasor"]);
  assert.ok(files["tools/check-diagnostics.mjs"]);
  assert.ok(files["tools/check-diagnostics.test.mjs"]);
  assert.ok(Object.keys(files).every((file) => /\.(ts|tsx|mts|rs|mjs|js)$/.test(file)));
});

test("komut satırı aracı gerçek depoda 0 ile, --json ile rapor üretir", async () => {
  const { execFileSync } = await import("node:child_process");
  const plain = execFileSync(process.execPath, ["tools/check-diagnostics.mjs"], { encoding: "utf8" });
  assert.match(plain, /Tanılama: \d+ dosya · \d+ kayıt/);
  const report = JSON.parse(
    execFileSync(process.execPath, ["tools/check-diagnostics.mjs", "--json"], { encoding: "utf8" }),
  );
  assert.equal(report.ok, true);
  assert.deepEqual(report.problems, []);
  assert.ok(report.scopes.includes("app"));
});

test("collectCallText çağrıyı birden çok satıra yayılmış hâlde toplar", () => {
  const lines = [
    "fn a() {",
    "    diagnostics::record(",
    "        root,",
    '        "warn",',
    '        "project",',
    '        &format!("olmadı ({id})"),',
    "    );",
    "}",
  ];
  const text = collectCallText(lines, 1, 4);
  assert.ok(text.startsWith("diagnostics::record("));
  // Çağrı, kendi kapanış parantezinde biter (satırdaki `;` alınmaz).
  assert.ok(text.endsWith(")"));
  assert.ok(!text.includes(";"));
  assert.deepEqual(
    [...text.matchAll(/"([^"\\]*)"/g)].map((match) => match[1]),
    ["warn", "project", "olmadı ({id})"],
  );
});

test("collectCallText metin içindeki parantezi dengeye saymaz", () => {
  const lines = ['diagnostics::record(root, "info", "app", "(başladı)");'];
  const text = collectCallText(lines, 0, 0);
  assert.equal(text, 'diagnostics::record(root, "info", "app", "(başladı)")');
});

test("collectCallText kaçışlı tırnağı metin sonu sanmaz", () => {
  const lines = ['diagnostics::record(root, "info", "app", "tırnak \\" (x)");'];
  const text = collectCallText(lines, 0, 0);
  assert.deepEqual(
    [...text.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => match[1]),
    ["info", "app", 'tırnak \\" (x)'],
  );
});

test("collectCallText kapanmayan çağrıda metnin sonuna kadar okur", () => {
  const lines = ["diagnostics::record(", '    "warn",'];
  const text = collectCallText(lines, 0, 0);
  assert.equal(text, 'diagnostics::record(\n    "warn",');
});

test("çok satırlı gerçek çağrı biçimi bulgu üretmez", () => {
  const source = [
    "fn a() {",
    "    diagnostics::record(",
    "        root,",
    '        "warn",',
    '        "project",',
    "        &format!(\"x {id}\"),",
    "    );",
    "}",
  ].join("\n");
  const { calls, problems } = parseRecordCalls({ "src-tauri/src/lib.rs": source });
  assert.deepEqual(problems, []);
  assert.equal(calls.length, 1);
  assert.deepEqual({ level: calls[0].level, scope: calls[0].scope, line: calls[0].line }, {
    level: "warn",
    scope: "project",
    line: 2,
  });
});
