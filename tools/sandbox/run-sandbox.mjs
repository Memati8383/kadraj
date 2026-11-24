#!/usr/bin/env node
/**
 * Kadraj - Windows Sandbox'ta otomatik kurulum/kaldirma testi.
 *
 * Host tarafi: paketi bulur, gecici bir calisma klasoru hazirlar, Windows
 * Sandbox'i bir .wsb dosyasiyla baslatir, misafir betigin sonucunu bekler,
 * sonucu markdown/JSON kanit olarak yazar ve sandbox'i kapatir.
 *
 * Kullanim:
 *   node tools/sandbox/run-sandbox.mjs
 *   node tools/sandbox/run-sandbox.mjs --repeat 3 --timeout 25
 *   node tools/sandbox/run-sandbox.mjs --installer path\to\setup.exe
 *   node tools/sandbox/run-sandbox.mjs --offline --keep-files
 */

import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const SANDBOX_EXE = "C:\\Windows\\System32\\WindowsSandbox.exe";
const GUEST_SHARE = "C:\\Users\\WDAGUtilityAccount\\Desktop\\share";
const GUEST_INPUT = "C:\\Users\\WDAGUtilityAccount\\Desktop\\in";
const RUN_ROOT = path.join(ROOT, "out", "sandbox");
const EVIDENCE_DIR = path.join(ROOT, "docs", "kanit", "B05");
const EVIDENCE_SHOTS = path.join(EVIDENCE_DIR, "sandbox");

const STEP_LABELS = {
  "installer-hash": "Paketin SHA-256 ozeti beklenen degerle ayni",
  signature: "Authenticode durumu (beklenen: imzasiz)",
  "install-1": "Sessiz kurulum",
  "files-1": "Kurulan dosyalar ve surum bilgisi",
  "launch-1": "Ilk acilis pencere aciyor",
  "stability-1": "Uygulama 10 saniye ayakta kaliyor",
  "crash-events-1": "Olay gunlugunde kadraj kaynakli cokme yok",
  "uninstall-1": "Sessiz kaldirma uygulamayi siliyor",
  "install-2": "Temiz durumda yeniden kurulum",
  "launch-2": "Ikinci acilis pencere aciyor",
  "uninstall-2": "Ikinci kaldirma exe birakmiyor",
  fatal: "Beklenmeyen hata",
};

const { values: args } = parseArgs({
  options: {
    installer: { type: "string" },
    timeout: { type: "string", default: "20" },
    repeat: { type: "string", default: "1" },
    offline: { type: "boolean", default: false },
    "force-clean": { type: "boolean", default: false },
    "keep-files": { type: "boolean", default: false },
    "no-evidence": { type: "boolean", default: false },
  },
  allowPositionals: false,
});

const timeoutMinutes = Number(args.timeout);
const repeat = Math.max(1, Number(args.repeat) || 1);
if (!Number.isFinite(timeoutMinutes) || timeoutMinutes < 2) {
  fail("--timeout en az 2 dakika olmali.");
}

main().catch((error) => fail(error.stack || String(error)));

async function main() {
  if (process.platform !== "win32") {
    fail("Windows Sandbox yalnizca Windows'ta calisir.");
  }
  if (!fs.existsSync(SANDBOX_EXE)) {
    fail(
      "Windows Sandbox bulunamadi. 'Windows ozelliklerini ac veya kapat' altinda " +
        "Windows Sandbox ve Sanal Makine Platformu etkin olmali.",
    );
  }
  await ensureNoStaleSandbox();

  const conf = JSON.parse(await fsp.readFile(path.join(ROOT, "src-tauri", "tauri.conf.json"), "utf8"));
  const installer = args.installer ? path.resolve(args.installer) : await findInstaller();
  if (!fs.existsSync(installer)) fail(`Paket bulunamadi: ${installer}`);

  const installerFile = path.basename(installer);
  const installerVersion = (installerFile.match(/Kadraj_([\d.]+)_/) || [])[1] || null;
  // Kurulu surumu paket adiyla karsilastir; ayri bir uyari config ile farki gosterir.
  const expectedVersion = installerVersion || conf.version;
  const sha256 = await sha256File(installer);
  const installerBytes = fs.statSync(installer).size;
  const sizeMB = (installerBytes / 1024 / 1024).toFixed(1);

  console.log("Kadraj Sandbox testi");
  console.log(`  paket     : ${installerFile} (${sizeMB} MB)`);
  console.log(`  sha256    : ${sha256.slice(0, 16)}...`);
  console.log(`  surum     : paket ${installerVersion || "?"} / config ${conf.version}`);
  console.log(`  sandbox   : ${args.offline ? "ag kapali" : "ag acik"}`);
  if (installerVersion && installerVersion !== conf.version) {
    console.log(`  UYARI     : paket surumu ${installerVersion}, config ${conf.version}. 'npm run app:build' ile tazele.`);
  }
  console.log("");

  const runs = [];
  for (let i = 1; i <= repeat; i += 1) {
    if (repeat > 1) console.log(`--- Kosu ${i}/${repeat} ---`);
    const run = await runOnce({ installer, installerFile, sha256, expectedVersion });
    runs.push(run);
    printRun(run);
    if (!run.ok) break;
  }

  const worst = runs[runs.length - 1];
  const allOk = runs.length === repeat && runs.every((r) => r.ok);
  if (!args["no-evidence"]) {
    await writeEvidence({ runs, installerFile, installerVersion, expectedVersion, sha256, installerBytes, allOk });
  }
  if (!args["keep-files"]) {
    await pruneRuns(5);
  }

  console.log("");
  if (allOk) {
    console.log(`SONUC: basarili (${runs.length} kosu, ${worst.passed}/${worst.total} adim)`);
    process.exit(0);
  }
  console.log(`SONUC: basarisiz (${worst.passed}/${worst.total} adim, ${worst.failed.length} hata)`);
  process.exit(1);
}

async function runOnce({ installer, installerFile, sha256, expectedVersion }) {
  const stamp = stampFor(new Date()) + (repeat > 1 ? `-${Math.random().toString(36).slice(2, 6)}` : "");
  const runDir = path.join(RUN_ROOT, stamp);
  await fsp.mkdir(runDir, { recursive: true });
  await fsp.copyFile(path.join(ROOT, "tools", "sandbox", "guest.ps1"), path.join(runDir, "guest.ps1"));
  await fsp.writeFile(
    path.join(runDir, "config.json"),
    JSON.stringify(
      {
        installerPath: path.join(GUEST_INPUT, installerFile),
        expectedSha256: sha256,
        expectedVersion,
        offline: args.offline,
      },
      null,
      2,
    ),
    "utf8",
  );

  const wsbPath = path.join(runDir, "KadrajSandbox.wsb");
  await fsp.writeFile(
    wsbPath,
    buildWsb({
      shareFolder: runDir,
      installerFolder: path.dirname(installer),
      offline: args.offline,
    }),
    "utf8",
  );

  const resultPath = path.join(runDir, "result.json");
  const before = listSandboxPids();
  const startedAt = Date.now();
  const child = spawn(SANDBOX_EXE, [wsbPath], { detached: true, stdio: "ignore" });
  child.unref();

  const deadline = startedAt + timeoutMinutes * 60 * 1000;
  let payload = null;
  while (Date.now() < deadline) {
    await sleep(2000);
    if (fs.existsSync(resultPath)) {
      try {
        // PowerShell 5.1 UTF8 yazarken BOM ekler; JSON.parse BOM'u kabul etmez.
        const text = await fsp.readFile(resultPath, "utf8");
        payload = JSON.parse(text.replace(/^\uFEFF/, ""));
        break;
      } catch {
        // Misafir dosyayi hala yaziyor olabilir; bekle.
      }
    }
  }

  const durationMs = Date.now() - startedAt;
  if (!payload) {
    await killNewSandboxes(before);
    const result = {
      ok: false,
      runDir,
      durationMs,
      passed: 0,
      total: 0,
      steps: [],
      error: `Misafir ${timeoutMinutes} dakika icinde sonuc yazmadi.`,
      env: null,
      screenshots: [],
    };
    await fsp.writeFile(
      path.join(runDir, "result.json"),
      JSON.stringify({ ok: false, error: result.error, steps: [] }, null, 2),
      "utf8",
    );
    return result;
  }

  await killNewSandboxes(before);

  const steps = Array.isArray(payload.steps) ? payload.steps : [];
  const failed = steps.filter((s) => !s.ok);
  return {
    ok: payload.ok === true && failed.length === 0,
    runDir,
    durationMs: payload.durationMs || durationMs,
    passed: steps.filter((s) => s.ok).length,
    total: steps.length,
    failed,
    steps,
    env: payload.env || null,
    screenshots: payload.screenshots || [],
    startedAt: payload.startedAt,
    finishedAt: payload.finishedAt,
    error: null,
  };
}

// vGPU kapali: bu makinede misafirin GPU-PV istegi ana makinede dxgkrnl
// 0x3B (0xC0000005) cokmesine yol acti; ayrinti docs/kanit/B05/sandbox-vgpu-cokmesi.md
function buildWsb({ shareFolder, installerFolder, offline }) {
  return `<?xml version="1.0" encoding="utf-8"?>
<Configuration>
  ${offline ? "<Networking>Disable</Networking>" : ""}
  <vGPU>Disable</vGPU>
  <MappedFolders>
    <MappedFolder>
      <HostFolder>${xmlEscape(shareFolder)}</HostFolder>
      <SandboxFolder>${GUEST_SHARE}</SandboxFolder>
      <ReadOnly>false</ReadOnly>
    </MappedFolder>
    <MappedFolder>
      <HostFolder>${xmlEscape(installerFolder)}</HostFolder>
      <SandboxFolder>${GUEST_INPUT}</SandboxFolder>
      <ReadOnly>true</ReadOnly>
    </MappedFolder>
  </MappedFolders>
  <LogonCommand>
    <Command>powershell.exe -NoProfile -ExecutionPolicy Bypass -File ${GUEST_SHARE}\\guest.ps1</Command>
  </LogonCommand>
</Configuration>
`;
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function findInstaller() {
  const bundle = path.join(ROOT, "src-tauri", "target", "release", "bundle");
  // NSIS birincil dagitim bicimidir; ayni surumde MSI de varsa once .exe secilir.
  for (const dir of ["nsis", "msi"]) {
    const full = path.join(bundle, dir);
    if (!fs.existsSync(full)) continue;
    const candidates = (await fsp.readdir(full))
      .filter((name) => /^Kadraj_.*\.(exe|msi)$/i.test(name))
      .map((name) => path.join(full, name))
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    if (candidates.length > 0) return candidates[0];
  }
  fail(
    "Kurulum paketi yok. Once 'npm run app:build' calistir; ya da --installer ile yol ver.",
  );
}

function listSandboxProcesses() {
  const out = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      'Get-Process WindowsSandboxRemoteSession,WindowsSandboxServer,WindowsSandboxClient,vmmemWindowsSandbox -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name)|$($_.Id)" }',
    ],
    { encoding: "utf8" },
  );
  return String(out.stdout || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.includes("|"))
    .map((line) => {
      const [name, pid] = line.split("|");
      return { name, pid: Number(pid) };
    });
}

async function ensureNoStaleSandbox() {
  let stale = listSandboxProcesses();
  if (stale.length === 0) return;
  console.log("  Bekleme  : onceki sandbox oturumu kapaniyor...");
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    await sleep(1000);
    stale = listSandboxProcesses();
    if (stale.length === 0) return;
  }
  if (args["force-clean"]) {
    console.log("  Temizlik : --force-clean ile sandbox surecleri kapatiliyor");
    for (const proc of stale) {
      if (/vmmem/i.test(proc.name)) continue;
      spawnSync("taskkill.exe", ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
    }
    await sleep(4000);
    stale = listSandboxProcesses();
    if (stale.length === 0) return;
  }
  const names = stale.map((proc) => `${proc.name} (${proc.pid})`).join(", ");
  fail(
    `Onceki Windows Sandbox oturumu kapanmadi: ${names}.\n` +
      "  Cozum: 'npm run sandbox:clean' (yonetici onayi ister) ya da bilgisayari yeniden baslat.",
  );
}

function listSandboxPids() {
  return new Set(listSandboxProcesses().map((proc) => String(proc.pid)));
}

async function killNewSandboxes(before) {
  const after = listSandboxPids();
  const fresh = [...after].filter((pid) => !before.has(pid));
  for (const pid of fresh) {
    spawnSync("taskkill.exe", ["/PID", pid, "/T", "/F"], { stdio: "ignore" });
  }
  if (fresh.length > 0) await sleep(1000);
}

function printRun(run) {
  const minutes = Math.floor(run.durationMs / 60000);
  const seconds = Math.round((run.durationMs % 60000) / 1000);
  console.log(`  sure: ${minutes} dk ${seconds} sn, ${run.passed}/${run.total} adim`);
  for (const step of run.steps) {
    const label = STEP_LABELS[step.id] || step.label || step.id;
    const mark = step.ok ? "[OK]  " : "[FAIL]";
    console.log(`  ${mark} ${label}: ${step.detail}`);
  }
  if (run.error) console.log(`  HATA: ${run.error}`);
  if (run.failed.length > 0) {
    console.log("  Basarisiz adimlar:");
    for (const step of run.failed) console.log(`    - ${STEP_LABELS[step.id] || step.id}: ${step.detail}`);
  }
}

async function writeEvidence({ runs, installerFile, installerVersion, expectedVersion, sha256, installerBytes, allOk }) {
  const last = runs[runs.length - 1];
  await fsp.mkdir(EVIDENCE_SHOTS, { recursive: true });

  const shots = [];
  for (const shot of last.screenshots || []) {
    const from = path.join(last.runDir, shot);
    if (!fs.existsSync(from)) continue;
    const to = path.join(EVIDENCE_SHOTS, `son-${path.basename(shot)}`);
    await fsp.copyFile(from, to);
    shots.push(path.relative(EVIDENCE_DIR, to).split(path.sep).join("/"));
  }
  const guestLog = path.join(last.runDir, "guest.log");
  if (fs.existsSync(guestLog)) {
    await fsp.copyFile(guestLog, path.join(EVIDENCE_DIR, "sandbox-son.log"));
  }

  const json = {
    generatedAt: new Date().toISOString(),
    command: "npm run sandbox:test",
    ok: allOk,
    runs: runs.length,
    installer: { file: installerFile, version: installerVersion, expectedVersion, sha256, bytes: installerBytes },
    durationMs: last.durationMs,
    env: last.env,
    steps: last.steps,
    screenshots: shots,
    runDir: path.relative(ROOT, last.runDir).split(path.sep).join("/"),
  };
  await fsp.writeFile(path.join(EVIDENCE_DIR, "sandbox-son.json"), JSON.stringify(json, null, 2) + "\n", "utf8");

  const date = new Date().toISOString().replace("T", " ").slice(0, 16);
  const duration = `${Math.floor(last.durationMs / 60000)} dk ${Math.round((last.durationMs % 60000) / 1000)} sn`;
  const lines = [
    "# B/05 — Windows Sandbox otomatik kurulum testi",
    "",
    `Tarih: ${date} UTC · Sonuç: **${allOk ? "başarılı" : "başarısız"}** · Süre: ${duration}`,
    "",
    "Komut: `npm run sandbox:test` — Windows Sandbox içinde sessiz kurulum, açılış,",
    "kaldırma ve yeniden kurulum otomatik koşar; sonuç bu dosyaya yazılır.",
    "",
    "| Bilgi | Değer |",
    "| --- | --- |",
    `| Paket | \`${installerFile}\` |`,
    `| Paket sürümü | ${installerVersion || "bilinmiyor"} |`,
    `| Beklenen sürüm | ${expectedVersion} |`,
    `| SHA-256 | \`${sha256}\` |`,
    `| Misafir işletim sistemi | ${last.env?.osCaption || "?"} · build ${last.env?.osBuild || "?"} |`,
    `| WebView2 | ${last.env?.webView2 || "bulunamadı"} |`,
    `| Node.js misafirde | ${last.env?.nodeFound ? "var" : "yok (beklenen)"} |`,
    `| Ağ | ${args.offline ? "kapalı" : "açık"} |`,
    "",
    "| # | Adım | Sonuç | Ayrıntı | Süre |",
    "| --- | --- | --- | --- | --- |",
    ...last.steps.map((step, index) => {
      const label = STEP_LABELS[step.id] || step.label || step.id;
      const mark = step.ok ? "✅" : "❌";
      return `| ${index + 1} | ${label} | ${mark} | ${escapeCell(step.detail)} | ${step.ms} ms |`;
    }),
    "",
  ];
  if (last.error) lines.push(`> Hata: ${last.error}`, "");
  if (shots.length > 0) {
    lines.push("## Ekran görüntüleri", "");
    for (const shot of shots) lines.push(`![${path.basename(shot)}](${shot})`, "");
  }
  if (!allOk && last.failed.length > 0) {
    lines.push("## Başarısız adımlar", "");
    for (const step of last.failed) {
      lines.push(`- **${STEP_LABELS[step.id] || step.id}:** ${step.detail}`);
    }
    lines.push("");
  }
  lines.push(
    "## Sınırlar",
    "",
    "- Misafirde Node.js yok; render hattı bu testin kapsamı dışında. Kurulum,",
    "  açılış, pencere, çökme olayları ve kaldırma sınanır.",
    "- Test paketi üretmez; `npm run app:build` çıktısını kullanır.",
    "- Windows Sandbox her koşuda temiz bir makine sağlar; kalıcı veri taşınmaz.",
    "",
  );
  await fsp.writeFile(path.join(EVIDENCE_DIR, "sandbox-son.md"), lines.join("\n"), "utf8");
}

function escapeCell(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

async function pruneRuns(keep) {
  if (!fs.existsSync(RUN_ROOT)) return;
  const entries = (await fsp.readdir(RUN_ROOT, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ name: entry.name, mtime: fs.statSync(path.join(RUN_ROOT, entry.name)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  for (const entry of entries.slice(keep)) {
    await fsp.rm(path.join(RUN_ROOT, entry.name), { recursive: true, force: true });
  }
}

async function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = fs.createReadStream(file);
    stream.on("error", reject);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

function stampFor(date) {
  return date.toISOString().replace(/[:.]/g, "-");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
