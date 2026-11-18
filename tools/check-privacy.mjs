/**
 * Gizlilik kapısı (D/02).
 *
 * Ürün politikası: Kadraj yerel-first'tir. Bu kapı politikayı **koddan**
 * doğrular; belgeye “telemetri yok” yazıp kodda analitik çağırmak kapıyı
 * kırar.
 *
 * 1. **Telemetri bağımlılığı yok.** Bilinen analitik/çökme SDK'ları
 *    `package.json`'da bulunamaz.
 * 2. **Ağ uçları allowlist'te.** Ürün kodunda görülen `http(s)://` adresleri
 *    ya yerel (localhost/127.0.0.1/data:) ya da izinli listededir:
 *    `nodejs.org` (tarayıcıda açılır), `huggingface.co` (isteğe bağlı model),
 *    `github.com` (yayın varlıkları).
 * 3. **Veri toplama yüzeyi yok.** `tauri.conf.json`'da `updater` eklentisi ve
 *    `withGlobalTauri` gibi geniş yüzey yoktur; CSP `connect-src` yalnız
 *    `'self'`/IPC'dir.
 * 4. **Politika belgesi.** `docs/gizlilik.md` veri konumlarını, saklama
 *    süresini, silme yolunu ve model indirme onayını yazar.
 *
 * `tools/` betikleri kullanıcı adına indirme yapar; onlar bu kapının
 * kapsamı dışındadır (ayrı dosyalar, ayrı onay).
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Bilinen telemetri/analitik/çökme SDK'ları. */
export const BANNED_PACKAGES = [
  "sentry",
  "posthog",
  "amplitude",
  "segment",
  "mixpanel",
  "bugsnag",
  "datadog",
  "newrelic",
  "firebase",
  "google-analytics",
  "react-ga",
  "matomo",
];

/** Ürün kodunda görülmesine izin verilen uzak konaklar (gerekçeli). */
export const ALLOWED_HOSTS = [
  { host: "nodejs.org", reason: "Node.js indirme bağlantısı tarayıcıda açılır" },
  { host: "huggingface.co", reason: "isteğe bağlı Whisper modeli (SHA-256 doğrulamalı)" },
  { host: "github.com", reason: "yayın varlıkları (isteğe bağlı indirme)" },
  { host: "www.w3.org", reason: "SVG xmlns ad alanı, ağ isteği değil" },
  { host: "asset.localhost", reason: "Tauri varlık protokolü, yerel" },
  { host: "ipc.localhost", reason: "Tauri IPC, yerel" },
  { host: "localhost", reason: "geliştirme sunucusu / yerel" },
  { host: "127.0.0.1", reason: "geliştirme sunucusu / yerel" },
];

const PRODUCT_DIRECTORIES = ["studio/src", "src", "src-tauri/src"];
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".rs", ".mjs", ".js"]);

/** `package.json` bağımlılıklarında yasaklı SDK arar. */
export function auditPackages(pkg) {
  const names = Object.keys({
    ...(pkg.dependencies ?? {}),
    ...(pkg.devDependencies ?? {}),
    ...(pkg.optionalDependencies ?? {}),
  });
  return names
    .filter((name) => {
      const [scope, base] = name.startsWith("@") ? name.slice(1).split("/") : ["", name];
      return BANNED_PACKAGES.some(
        (banned) => base === banned || base.startsWith(`${banned}-`) || scope === banned,
      );
    })
    .map((name) => `"${name}" telemetri/analitik bağımlılığı; yerel-first politikasıyla çelişir`);
}

/** Metindeki http(s) adreslerini konaklarına indirger. */
export function extractHosts(source) {
  return [...source.matchAll(/https?:\/\/([a-zA-Z0-9.-]+)(?::\d+)?/g)].map((match) =>
    match[1].toLowerCase(),
  );
}

/** Ürün kodundaki uzak konakları allowlist'e karşı denetler. */
export function auditNetwork(files) {
  const problems = [];
  const seen = new Map();
  for (const [file, source] of Object.entries(files)) {
    // Test dosyaları sahte adresler taşır; ürün yüzeyi sayılmaz.
    if (/\.test\.(?:ts|tsx|mts|mjs)$/.test(file)) continue;
    source.split("\n").forEach((line, index) => {
      for (const host of extractHosts(line)) {
        seen.set(host, (seen.get(host) ?? 0) + 1);
        const allowed = ALLOWED_HOSTS.some(
          (entry) => host === entry.host || host.endsWith(`.${entry.host}`),
        );
        if (!allowed) {
          problems.push(`${file}:${index + 1} izin verilmeyen ağ konağı "${host}"`);
        }
      }
    });
  }
  return { problems, hosts: [...seen.keys()].sort() };
}

/** Tauri yapılandırmasında veri toplama yüzeyi arar. */
export function auditConfig(config) {
  const problems = [];
  const plugins = config.plugins ?? {};
  if ("updater" in plugins) {
    problems.push("updater eklentisi açık; güncelleme kullanıcı onaylı olmalı (B/05)");
  }
  const security = config.app?.security ?? {};
  if (security.withGlobalTauri === true) {
    problems.push("withGlobalTauri açık; IPC yüzeyi gereksiz genişler");
  }
  const csp = String(security.csp ?? "");
  if (/connect-src[^;]*(https?|\*)/.test(csp.replace(/http:\/\/(ipc|asset)\.localhost/g, ""))) {
    problems.push("CSP connect-src uzak kaynak içeriyor");
  }
  return problems;
}

/** Politika belgesinin zorunlu bölümlerini denetler. */
export function auditPolicy(docs) {
  const required = [
    ["telemetri", "telemetri yok ifadesi"],
    ["yerel", "yerel-first tanımı"],
    ["çökme", "çökme raporu politikası"],
    ["SHA-256", "model doğrulama"],
    ["sil", "veri silme yolu"],
    ["sakla", "saklama süresi"],
    ["Hugging Face", "model kaynağı"],
  ];
  return required
    .filter(([phrase]) => !docs.includes(phrase))
    .map(([phrase, label]) => `docs/gizlilik.md "${phrase}" ifadesini içermiyor (${label})`);
}

/** Birleşik rapor. */
export function auditRepo({ pkg, files, config, docs }) {
  const network = auditNetwork(files);
  const problems = [...auditPackages(pkg), ...network.problems, ...auditConfig(config), ...auditPolicy(docs)];
  return {
    ok: problems.length === 0,
    packages: Object.keys(pkg.dependencies ?? {}).length,
    hosts: network.hosts,
    problems,
  };
}

function collect(root, directories) {
  const files = {};
  const walk = (directory) => {
    for (const entry of readdirSync(path.join(root, directory), { withFileTypes: true })) {
      const relative = path.posix.join(directory, entry.name);
      if (entry.isDirectory()) walk(relative);
      else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
        files[relative] = readFileSync(path.join(root, relative), "utf8");
      }
    }
  };
  for (const directory of directories) {
    try {
      if (statSync(path.join(root, directory)).isDirectory()) walk(directory);
    } catch {
      // Eksik klasör bulgu değildir.
    }
  }
  return files;
}

function main() {
  const root = process.cwd();
  const report = auditRepo({
    pkg: JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")),
    files: collect(root, PRODUCT_DIRECTORIES),
    config: JSON.parse(readFileSync(path.join(root, "src-tauri", "tauri.conf.json"), "utf8")),
    docs: readFileSync(path.join(root, "docs", "gizlilik.md"), "utf8"),
  });
  if (process.argv.includes("--json")) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else if (report.ok) {
    process.stdout.write(
      `Gizlilik: ${report.packages} bağımlılık · ${report.hosts.length} izinli konak · 0 bulgu\n`,
    );
  } else {
    process.stdout.write(`Gizlilik kapısı kırıldı (${report.problems.length} bulgu):\n`);
    for (const problem of report.problems) process.stdout.write(`- ${problem}\n`);
  }
  process.exit(report.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
