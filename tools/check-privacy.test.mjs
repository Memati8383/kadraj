import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  ALLOWED_HOSTS,
  auditConfig,
  auditNetwork,
  auditPackages,
  auditPolicy,
  auditRepo,
  extractHosts,
} from "./check-privacy.mjs";

const DOCS = [
  "Kadraj yerel-first; telemetri yok.",
  "çökme raporu yalnız yerel kalır.",
  "Model Hugging Face üzerinden indirilir; SHA-256 doğrulanır.",
  "Verini sil: logs/ klasörünü kaldır.",
  "saklama süresi: günlük 512 KiB ile döner.",
].join("\n");

test("bilinen telemetri paketleri reddedilir", () => {
  const problems = auditPackages({
    dependencies: { react: "19.0.0", "@sentry/browser": "8.0.0" },
    devDependencies: { posthog: "1.0.0", "eslint-plugin-ok": "2.0.0" },
  });
  assert.equal(problems.length, 2);
  assert.ok(problems.some((problem) => problem.includes("@sentry/browser")));
  assert.ok(problems.some((problem) => problem.includes("posthog")));
});

test("prefix eşleşmesi yanlış pozitif üretmez", () => {
  assert.deepEqual(auditPackages({ dependencies: { "analytics-helper": "1.0.0" } }), []);
  assert.equal(auditPackages({ optionalDependencies: { "firebase-admin": "1.0.0" } }).length, 1);
});

test("adresler konaklarına indirgenir", () => {
  assert.deepEqual(extractHosts("bak https://ornek.com/a ve http://127.0.0.1:1420/x"), [
    "ornek.com",
    "127.0.0.1",
  ]);
  assert.deepEqual(extractHosts("adres yok"), []);
});

test("izinli konaklar geçer, bilinmeyen konak bulgu olur", () => {
  const allowed = ALLOWED_HOSTS.map((entry) => `https://${entry.host}/x`).join("\n");
  assert.deepEqual(auditNetwork({ "src/a.ts": allowed }).problems, []);
  const { problems, hosts } = auditNetwork({
    "studio/src/a.tsx": 'fetch("https://cdn.example.com/a.js");',
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /cdn\.example\.com/);
  assert.deepEqual(hosts, ["cdn.example.com"]);
});

test("alt alan adı izinli köke bağlanır, benzeri konak bağlanmaz", () => {
  assert.deepEqual(auditNetwork({ "src/a.ts": "https://api.huggingface.co/x" }).problems, []);
  assert.deepEqual(auditNetwork({ "src/a.ts": "https://raw.github.com/x" }).problems, []);
  assert.equal(auditNetwork({ "src/a.ts": "https://nodejs.org.tr/x" }).problems.length, 1);
  assert.equal(auditNetwork({ "src/a.ts": "https://evilnodejs.org/x" }).problems.length, 1);
});

test("test dosyalarındaki sahte adresler taranmaz", () => {
  const problems = auditNetwork({ "studio/src/lib/brand.test.mts": "https://ornek.com/logo.png" });
  assert.deepEqual(problems.problems, []);
});

test("güncelleme eklentisi ve geniş IPC yüzeyi reddedilir", () => {
  assert.deepEqual(auditConfig({ app: { security: { csp: "connect-src 'self' ipc:" } } }), []);
  const problems = auditConfig({
    plugins: { updater: { endpoints: [] } },
    app: { security: { withGlobalTauri: true, csp: "connect-src 'self' https://api.example.com" } },
  });
  assert.equal(problems.length, 3);
});

test("yerel IPC kaynakları CSP'de uzak sayılmaz", () => {
  const problems = auditConfig({
    app: {
      security: {
        csp: "connect-src 'self' ipc: http://ipc.localhost asset: http://asset.localhost",
      },
    },
  });
  assert.deepEqual(problems, []);
});

test("politika belgesinin zorunlu ifadeleri denetlenir", () => {
  assert.deepEqual(auditPolicy(DOCS), []);
  const problems = auditPolicy("boş belge");
  assert.ok(problems.some((problem) => problem.includes('"telemetri"')));
  assert.ok(problems.some((problem) => problem.includes('"Hugging Face"')));
});

test("birleşik rapor temiz yapılandırmada ok döner", () => {
  const report = auditRepo({
    pkg: { dependencies: { react: "19.0.0" } },
    files: { "src/a.ts": "https://nodejs.org/" },
    config: { app: { security: { csp: "connect-src 'self'" } } },
    docs: DOCS,
  });
  assert.equal(report.ok, true);
  assert.equal(report.packages, 1);
  assert.deepEqual(report.hosts, ["nodejs.org"]);
});

test("gerçek depo ve CLI çıktısı tutarlı", async () => {
  const { execFileSync } = await import("node:child_process");
  const plain = execFileSync(process.execPath, ["tools/check-privacy.mjs"], { encoding: "utf8" });
  assert.match(plain, /Gizlilik: \d+ bağımlılık · \d+ izinli konak · 0 bulgu/);
  const report = JSON.parse(
    execFileSync(process.execPath, ["tools/check-privacy.mjs", "--json"], { encoding: "utf8" }),
  );
  assert.equal(report.ok, true);
  assert.deepEqual(report.problems, []);
  const pkg = JSON.parse(readFileSync(path.join("package.json"), "utf8"));
  assert.equal(report.packages, Object.keys(pkg.dependencies).length);
});
