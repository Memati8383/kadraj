#!/usr/bin/env node
/**
 * Güvenlik kapısı (C/04).
 *
 * Tauri uygulamasında saldırı yüzeyi beş yerden gelir; kapı her birini
 * dosyadan okuyup denetler:
 *
 * 1. **CSP** (`tauri.conf.json` → `app.security.csp`): üretimde `unsafe-eval`
 *    ve `script-src 'unsafe-inline'` olamaz; `object-src`, `base-uri`,
 *    `frame-ancestors` kapalı olmalı; kaynak listesinde joker (`*`) olamaz.
 *    `devCsp` yalnız geliştirme içindir, `unsafe-eval` taşıyabilir.
 * 2. **Varlık protokolü**: `assetProtocol.scope` boş olmalı; dizin izni
 *    çalışma anında `allow_directory` ile verilir (statik joker yok).
 * 3. **Yetkiler** (`capabilities/*.json`): izin listesi açık allowlist ile
 *    sınırlı; `shell:`, `fs:`, `http:`, `process:` gibi geniş izinler
 *    gerekçesiz eklenemez.
 * 4. **Sır sızıntısı**: özel anahtar, bulut erişim anahtarı ve token
 *    kalıpları kaynakta aranır.
 * 5. **Kilit ve yok sayma**: `package-lock.json` + `Cargo.lock` depoda;
 *    `.gitignore` anahtar ve ortam dosyalarını kapsar.
 *
 * Ağa çıkan `npm audit`/`cargo audit` bu kapının parçası değildir; ayrı
 * komut olarak çalıştırılır ve sonucu `docs/kanit/C04/` altına yazılır.
 *
 * Kullanım: node tools/check-security.mjs [--json]
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();

/** Yetki allowlist'i; yeni izin buraya gerekçesiyle yazılmadan eklenemez. */
export const ALLOWED_PERMISSIONS = {
  "core:default": "Tauri çekirdek varsayılanları (pencere, olay, yol)",
  "dialog:default": "Dosya/klasör seçimi",
};

/** Sır kalıpları; dar tutuldu ki belge örnekleri yanlış pozitif üretmesin. */
export const SECRET_PATTERNS = [
  { id: "private-key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/ },
  { id: "aws-access-key", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: "github-token", pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { id: "openai-key", pattern: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { id: "slack-token", pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
];

/** Taranan dosya uzantıları. */
export const SCAN_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".mjs",
  ".mts",
  ".rs",
  ".json",
  ".toml",
  ".yml",
  ".yaml",
  ".md",
  ".html",
  ".css",
  ".ps1",
  ".sh",
  ".py",
];

/** Atlanan dizinler (bağımlılık, üretim çıktısı, önbellek). */
export const SKIP_DIRS = ["node_modules", ".git", ".cache", "dist", "target", ".agents", "_archive"];

/** `.gitignore` içinde bulunması gereken kalıplar. */
export const REQUIRED_IGNORES = [".env", "*.pem", "*.pfx", "*.key"];

const LOCAL_HOSTS = ["asset.localhost", "ipc.localhost", "localhost", "127.0.0.1"];

/** Yerel Tauri/asset kökenleri dışındaki uzak kaynak. */
export const isRemoteSource = (value) => {
  const match = /^https?:\/\/([^/]+)/.exec(value);
  if (!match) return false;
  return !LOCAL_HOSTS.includes(match[1].replace(/:\d+$/, ""));
};

/** CSP'yi tek tek yönergeye ayırır: `{ "default-src": ["'self'"], ... }`. */
export const parseCsp = (csp) =>
  Object.fromEntries(
    (csp ?? "")
      .split(";")
      .map((directive) => directive.trim())
      .filter(Boolean)
      .map((directive) => {
        const [name, ...values] = directive.split(/\s+/);
        return [name, values];
      }),
  );

/** Üretim CSP'sini denetler. */
export const auditCsp = (csp) => {
  const problems = [];
  if (!csp || typeof csp !== "string") {
    problems.push("tauri.conf.json: app.security.csp tanımlı değil");
    return problems;
  }
  const directives = parseCsp(csp);
  if (!directives["default-src"]?.includes("'self'")) {
    problems.push("CSP: default-src 'self' yok");
  }
  if (csp.includes("'unsafe-eval'")) {
    problems.push("CSP: üretimde 'unsafe-eval' kullanılamaz");
  }
  if (!directives["script-src"]) {
    problems.push("CSP: script-src tanımlı değil");
  } else if (directives["script-src"].includes("'unsafe-inline'")) {
    problems.push("CSP: script-src 'unsafe-inline' içeriyor");
  }
  if (!directives["object-src"]?.includes("'none'")) {
    problems.push("CSP: object-src 'none' yok");
  }
  if (!directives["base-uri"]) {
    problems.push("CSP: base-uri tanımlı değil");
  }
  if (!directives["frame-ancestors"]?.includes("'none'")) {
    problems.push("CSP: frame-ancestors 'none' yok");
  }
  for (const [name, values] of Object.entries(directives)) {
    if (values.includes("*")) problems.push(`CSP: ${name} joker (*) içeriyor`);
    for (const value of values) {
      if (isRemoteSource(value)) {
        problems.push(`CSP: ${name} uzak kaynak içeriyor (${value})`);
      }
    }
  }
  return problems;
};

/** `tauri.conf.json` güvenlik bölümünü denetler. */
export const auditTauriConfig = (config) => {
  const problems = [];
  const security = config?.app?.security ?? {};
  problems.push(...auditCsp(security.csp));

  if (security.dangerousDisableAssetCspModification) {
    problems.push("tauri.conf.json: dangerousDisableAssetCspModification açık");
  }
  if (security.dangerousRemoteDomainIpcAccess) {
    problems.push("tauri.conf.json: dangerousRemoteDomainIpcAccess tanımlı");
  }
  const scope = security.assetProtocol?.scope;
  if (!Array.isArray(scope)) {
    problems.push("tauri.conf.json: assetProtocol.scope dizi değil");
  } else if (scope.length > 0) {
    problems.push(
      `tauri.conf.json: assetProtocol.scope statik izin taşıyor (${scope.length}); izin çalışma anında verilmeli`,
    );
  }
  const dev = security.devCsp;
  if (typeof dev === "string" && dev.includes("unsafe-eval")) {
    // Geliştirme CSP'sinde kabul edilir; üretimde bulunmaması yukarıda denetlenir.
  }
  return problems;
};

/** Yetki dosyalarını denetler. */
export const auditCapabilities = (capabilities) => {
  const problems = [];
  if (Object.keys(capabilities).length === 0) {
    problems.push("capabilities: yetki dosyası yok");
  }
  for (const [id, capability] of Object.entries(capabilities)) {
    const permissions = capability.permissions ?? [];
    if (!Array.isArray(permissions) || permissions.length === 0) {
      problems.push(`${id}: permissions boş`);
      continue;
    }
    for (const permission of permissions) {
      if (permission === "*" || permission.endsWith(":*")) {
        problems.push(`${id}: joker izin (${permission})`);
        continue;
      }
      if (!(permission in ALLOWED_PERMISSIONS)) {
        problems.push(
          `${id}: izin allowlist'te değil (${permission}) — gerekçesiyle ALLOWED_PERMISSIONS'a eklenmeli`,
        );
      }
    }
    const windows = capability.windows ?? [];
    if (!Array.isArray(windows) || windows.length === 0) {
      problems.push(`${id}: windows alanı boş (tüm pencerelere açılır)`);
    }
    if (capability.webviews && capability.windows) {
      problems.push(`${id}: hem windows hem webviews hedefleniyor`);
    }
  }
  return problems;
};

/** Metinlerde sır kalıbı arar. */
export const scanSecrets = (files) => {
  const problems = [];
  for (const [id, source] of Object.entries(files)) {
    for (const rule of SECRET_PATTERNS) {
      if (rule.pattern.test(source)) problems.push(`${id}: olası sır (${rule.id})`);
    }
  }
  return problems;
};

/** `.gitignore` ve kilit dosyalarını denetler. */
export const auditRepoFiles = ({ gitignore, lockfiles }) => {
  const problems = [];
  const lines = (gitignore ?? "").split(/\r?\n/).map((line) => line.trim());
  for (const required of REQUIRED_IGNORES) {
    if (!lines.includes(required)) problems.push(`.gitignore: "${required}" yok`);
  }
  for (const lockfile of ["package-lock.json", path.join("src-tauri", "Cargo.lock")]) {
    if (!lockfiles.includes(lockfile.split(path.sep).join("/"))) {
      problems.push(`${lockfile}: kilit dosyası depoda değil`);
    }
  }
  return problems;
};

/** Tüm denetimleri birleştirir. */
export const auditRepo = ({ config, capabilities, sources, gitignore, lockfiles }) => {
  const problems = [
    ...auditTauriConfig(config),
    ...auditCapabilities(capabilities),
    ...scanSecrets(sources),
    ...auditRepoFiles({ gitignore, lockfiles }),
  ];
  return {
    ok: problems.length === 0,
    csp: Boolean(config?.app?.security?.csp),
    permissions: Object.values(capabilities).flatMap((capability) => capability.permissions ?? [])
      .length,
    scanned: Object.keys(sources).length,
    problems,
  };
};

/** Depodaki taranacak metin dosyalarını toplar. */
export const collectSources = (root = ROOT) => {
  const files = [];
  const walk = (dir) => {
    let entries = [];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (SKIP_DIRS.includes(entry)) continue;
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (SCAN_EXTENSIONS.includes(path.extname(full))) files.push(full);
    }
  };
  walk(root);
  return files.sort();
};

const main = () => {
  const config = JSON.parse(readFileSync(path.join(ROOT, "src-tauri", "tauri.conf.json"), "utf8"));
  const capabilityDir = path.join(ROOT, "src-tauri", "capabilities");
  const capabilities = Object.fromEntries(
    readdirSync(capabilityDir)
      .filter((name) => name.endsWith(".json"))
      .map((name) => [name, JSON.parse(readFileSync(path.join(capabilityDir, name), "utf8"))]),
  );
  const sources = Object.fromEntries(
    collectSources(ROOT).map((file) => [
      path.relative(ROOT, file).split(path.sep).join("/"),
      readFileSync(file, "utf8"),
    ]),
  );
  const lockfiles = ["package-lock.json", "src-tauri/Cargo.lock"].filter((file) => {
    try {
      return statSync(path.join(ROOT, file)).isFile();
    } catch {
      return false;
    }
  });
  const report = auditRepo({
    config,
    capabilities,
    sources,
    gitignore: readFileSync(path.join(ROOT, ".gitignore"), "utf8"),
    lockfiles,
  });
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else if (report.ok) {
    console.log(
      `Güvenlik: CSP var · ${report.permissions} izin allowlist'te · ${report.scanned} dosya tarandı · 0 bulgu`,
    );
  } else {
    console.log(`Güvenlik kapısı kırıldı (${report.problems.length} bulgu):`);
    for (const problem of report.problems) console.log(`- ${problem}`);
  }
  process.exit(report.ok ? 0 : 1);
};

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) main();
