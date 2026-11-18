import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  ALLOWED_PERMISSIONS,
  auditCapabilities,
  auditCsp,
  auditRepo,
  auditRepoFiles,
  auditTauriConfig,
  collectSources,
  isRemoteSource,
  parseCsp,
  scanSecrets,
} from "./check-security.mjs";

const SAFE_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' asset: http://asset.localhost blob: data:",
  "connect-src 'self' ipc: http://ipc.localhost",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

const capability = (permissions, extra = {}) => ({
  identifier: "default",
  windows: ["main"],
  permissions,
  ...extra,
});

test("CSP yönergelere ayrılır", () => {
  const directives = parseCsp("default-src 'self'; script-src 'self' blob:;");
  assert.deepEqual(directives["default-src"], ["'self'"]);
  assert.deepEqual(directives["script-src"], ["'self'", "blob:"]);
  assert.deepEqual(parseCsp(""), {});
  assert.deepEqual(parseCsp(null), {});
});

test("yerel Tauri kökenleri uzak sayılmaz", () => {
  assert.equal(isRemoteSource("http://asset.localhost"), false);
  assert.equal(isRemoteSource("http://localhost:1420"), false);
  assert.equal(isRemoteSource("http://127.0.0.1:1420"), false);
  assert.equal(isRemoteSource("https://cdn.example.com"), true);
  assert.equal(isRemoteSource("'self'"), false);
});

test("temiz CSP bulgu üretmez", () => {
  assert.deepEqual(auditCsp(SAFE_CSP), []);
});

test("CSP yoksa kapı kırılır", () => {
  assert.match(auditCsp(undefined)[0], /csp tanımlı değil/);
});

test("üretimde unsafe-eval ve script-src unsafe-inline reddedilir", () => {
  const problems = auditCsp(
    `${SAFE_CSP}; script-src 'self' 'unsafe-inline' 'unsafe-eval'`.replace(
      "script-src 'self'; ",
      "",
    ),
  );
  assert.ok(problems.some((problem) => problem.includes("'unsafe-eval'")));
  assert.ok(problems.some((problem) => problem.includes("script-src 'unsafe-inline'")));
});

test("eksik object-src, base-uri ve frame-ancestors bulgu üretir", () => {
  const problems = auditCsp("default-src 'self'; script-src 'self'; style-src 'self'");
  assert.ok(problems.some((problem) => problem.includes("object-src 'none'")));
  assert.ok(problems.some((problem) => problem.includes("base-uri")));
  assert.ok(problems.some((problem) => problem.includes("frame-ancestors")));
});

test("joker ve uzak kaynak reddedilir", () => {
  const problems = auditCsp(`${SAFE_CSP}; img-src * https://cdn.example.com`);
  assert.ok(problems.some((problem) => problem.includes("joker")));
  assert.ok(problems.some((problem) => problem.includes("uzak kaynak")));
});

test("statik varlık izni ve tehlikeli bayraklar reddedilir", () => {
  const config = {
    app: {
      security: {
        csp: SAFE_CSP,
        assetProtocol: { enable: true, scope: ["$HOME/**"] },
        dangerousRemoteDomainIpcAccess: [{ domain: "x" }],
      },
    },
  };
  const problems = auditTauriConfig(config);
  assert.ok(problems.some((problem) => problem.includes("assetProtocol.scope")));
  assert.ok(problems.some((problem) => problem.includes("dangerousRemoteDomainIpcAccess")));
});

test("allowlist dışı izin ve joker izin reddedilir", () => {
  assert.deepEqual(auditCapabilities({ "default.json": capability(["core:default"]) }), []);
  const problems = auditCapabilities({
    "default.json": capability(["core:default", "shell:allow-execute"]),
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /allowlist'te değil \(shell:allow-execute\)/);

  const wildcard = auditCapabilities({ "default.json": capability(["fs:*"]) });
  assert.ok(wildcard.some((problem) => problem.includes("joker izin")));
});

test("boş yetki ve penceresiz yetki bulgu üretir", () => {
  const problems = auditCapabilities({
    "a.json": { identifier: "a", windows: [], permissions: [] },
    "b.json": { identifier: "b", permissions: ["core:default"] },
  });
  assert.ok(problems.some((problem) => problem.includes("permissions boş")));
  assert.ok(problems.some((problem) => problem.includes("windows alanı boş")));
});

test("sır kalıpları yakalanır, temiz kaynak geçer", () => {
  const problems = scanSecrets({
    "a.ts": `const key = "${"AKIA" + "1234567890ABCDEF"}";`,
    "b.ts": `const pem = "${"-----BEGIN " + "RSA PRIVATE KEY-----"}";`,
    "c.ts": `const token = "${"sk-" + "abcdefghijklmnopqrstuvwx"}";`,
    "d.ts": "const name = 'kadraj';",
  });
  assert.equal(problems.length, 3);
  assert.ok(problems.some((problem) => problem.includes("aws-access-key")));
  assert.ok(problems.some((problem) => problem.includes("private-key")));
  assert.ok(problems.some((problem) => problem.includes("openai-key")));
});

test("gitignore ve kilit dosyası eksikse bulgu üretir", () => {
  const problems = auditRepoFiles({ gitignore: "node_modules\n.env\n", lockfiles: [] });
  assert.ok(problems.some((problem) => problem.includes('"*.pem" yok')));
  assert.ok(problems.some((problem) => problem.includes("package-lock.json")));
  assert.ok(problems.some((problem) => problem.includes("Cargo.lock")));
});

test("script-src tanımsız CSP reddedilir", () => {
  const problems = auditCsp(
    "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0], /script-src tanımlı değil/);
});

test("asset CSP değişikliğini kapatan bayrak reddedilir", () => {
  const problems = auditTauriConfig({
    app: {
      security: {
        csp: SAFE_CSP,
        assetProtocol: { enable: true, scope: "yollar" },
        dangerousDisableAssetCspModification: true,
      },
    },
  });
  assert.ok(problems.some((problem) => problem.includes("dangerousDisableAssetCspModification")));
  assert.ok(problems.some((problem) => problem.includes("scope dizi değil")));
});

test("hem windows hem webviews hedefleyen yetki reddedilir", () => {
  const problems = auditCapabilities({
    "a.json": {
      identifier: "a",
      windows: ["main"],
      webviews: ["main"],
      permissions: ["core:default"],
    },
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /hem windows hem webviews/);
});

test("birleşik rapor temiz yapılandırmada ok döner", () => {
  const report = auditRepo({
    config: { app: { security: { csp: SAFE_CSP, assetProtocol: { scope: [] } } } },
    capabilities: { "default.json": capability(["core:default"]) },
    sources: { "a.ts": "const x = 1;" },
    gitignore: ".env\n*.pem\n*.pfx\n*.key\n",
    lockfiles: ["package-lock.json", "src-tauri/Cargo.lock"],
  });
  assert.equal(report.ok, true);
  assert.equal(report.csp, true);
  assert.equal(report.permissions, 1);
  assert.equal(report.scanned, 1);
  assert.deepEqual(report.problems, []);
});

test("komut satırı aracı gerçek depoda 0 ile, --json ile rapor üretir", async () => {
  const { execFileSync } = await import("node:child_process");
  const plain = execFileSync(process.execPath, ["tools/check-security.mjs"], { encoding: "utf8" });
  assert.match(plain, /Güvenlik: CSP var/);
  const report = JSON.parse(
    execFileSync(process.execPath, ["tools/check-security.mjs", "--json"], { encoding: "utf8" }),
  );
  assert.equal(report.ok, true);
  assert.deepEqual(report.problems, []);
});

test("depodaki gerçek yapılandırma kapıdan geçer", () => {
  const root = process.cwd();
  const config = JSON.parse(readFileSync(path.join(root, "src-tauri", "tauri.conf.json"), "utf8"));
  const capabilityDir = path.join(root, "src-tauri", "capabilities");
  const capabilities = Object.fromEntries(
    readdirSync(capabilityDir)
      .filter((name) => name.endsWith(".json"))
      .map((name) => [name, JSON.parse(readFileSync(path.join(capabilityDir, name), "utf8"))]),
  );
  const sources = Object.fromEntries(
    collectSources(root).map((file) => [
      path.relative(root, file).split(path.sep).join("/"),
      readFileSync(file, "utf8"),
    ]),
  );
  const report = auditRepo({
    config,
    capabilities,
    sources,
    gitignore: readFileSync(path.join(root, ".gitignore"), "utf8"),
    lockfiles: ["package-lock.json", "src-tauri/Cargo.lock"],
  });
  assert.deepEqual(report.problems, []);
  // Eşik ortama değil, toplanan kaynak sayısına bağlı: CI'da .taste-skill gibi
  // üretim artefaktları yoktur, sabit sayı yanlış kırılır.
  assert.equal(report.scanned, Object.keys(sources).length);
  assert.ok(report.scanned > 100, `taranan dosya az: ${report.scanned}`);
  assert.equal(report.permissions, 2);
  for (const permission of Object.keys(ALLOWED_PERMISSIONS)) {
    assert.match(permission, /^[a-z]+:[a-z-]+$/);
  }
});
