#!/usr/bin/env node
/**
 * Kadraj - yayimlanmis paketle SmartScreen gozlemi.
 *
 * Host tarafi: misafir betigi paylasilan klasore kopyalar, Windows Sandbox'i
 * baslatir ve misafirin indirdigi pakette SmartScreen uyarisinin gorulup
 * gorulmedigini kanit olarak toplar. Indirme misafirde gercek HTTPS ile
 * yapilir; boylece dosyada indirme isareti (Mark of the Web) olusur.
 *
 * Kullanim:
 *   node tools/sandbox/run-smartscreen.mjs
 *   node tools/sandbox/run-smartscreen.mjs --tag v1.0.0
 *   node tools/sandbox/run-smartscreen.mjs --url https://.../Kadraj_1.0.0_x64-setup.exe --keep-files
 */

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const SANDBOX_EXE = "C:\\Windows\\System32\\WindowsSandbox.exe";
const GUEST_SHARE = "C:\\Users\\WDAGUtilityAccount\\Desktop\\share";
const RUN_ROOT = path.join(ROOT, "out", "sandbox");
const EVIDENCE_DIR = path.join(ROOT, "docs", "kanit", "B05");
const EVIDENCE_SHOTS = path.join(EVIDENCE_DIR, "smartscreen");
const REPO = "Memati8383/kadraj";

const { values: args } = parseArgs({
  options: {
    tag: { type: "string", default: "v1.0.0" },
    url: { type: "string" },
    installer: { type: "string" },
    timeout: { type: "string", default: "20" },
    "force-clean": { type: "boolean", default: false },
    "keep-files": { type: "boolean", default: false },
    "no-evidence": { type: "boolean", default: false },
  },
  allowPositionals: false,
});

const timeoutMinutes = Number(args.timeout);
if (!Number.isFinite(timeoutMinutes) || timeoutMinutes < 2) {
  fail("--timeout en az 2 dakika olmali.");
}

main().catch((error) => fail(error.stack || String(error)));

async function main() {
  if (process.platform !== "win32") fail("Windows Sandbox yalnizca Windows'ta calisir.");
  if (!fs.existsSync(SANDBOX_EXE)) {
    fail(
      "Windows Sandbox bulunamadi. 'Windows ozelliklerini ac veya kapat' altinda " +
        "Windows Sandbox ve Sanal Makine Platformu etkin olmali.",
    );
  }
  await ensureNoStaleSandbox();

  const conf = JSON.parse(await fsp.readFile(path.join(ROOT, "src-tauri", "tauri.conf.json"), "utf8"));
  const release = resolveRelease();
  const installerName = path.basename(new URL(release.url).pathname);

  console.log("Kadraj SmartScreen gozlemi");
  console.log(`  etiket    : ${release.tag}`);
  console.log(`  paket     : ${installerName}`);
  console.log(`  kaynak    : ${release.url}`);
  console.log(`  surum     : config ${conf.version}`);
  console.log("");

  const runDir = await prepareRunDir({ release, installerName, version: conf.version });
  const resultPath = path.join(runDir, "smartscreen-result.json");
  const before = listSandboxPids();
  const startedAt = Date.now();
  const child = spawn(SANDBOX_EXE, [path.join(runDir, "KadrajSmartScreen.wsb")], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();

  const deadline = startedAt + timeoutMinutes * 60 * 1000;
  let payload = null;
  while (Date.now() < deadline) {
    await sleep(2000);
    if (!fs.existsSync(resultPath)) continue;
    try {
      const text = await fsp.readFile(resultPath, "utf8");
      payload = JSON.parse(text.replace(/^\uFEFF/, ""));
      break;
    } catch {
      // Misafir dosyayi hala yaziyor olabilir; bekle.
    }
  }
  const durationMs = payload?.durationMs || Date.now() - startedAt;
  await killNewSandboxes(before);

  if (!payload) {
    fail(`Misafir ${timeoutMinutes} dakika icinde sonuc yazmadi. Klasor: ${runDir}`);
  }

  printResult(payload, durationMs);
  if (!args["no-evidence"]) {
    await writeEvidence({ payload, release, installerName, durationMs, runDir, version: conf.version });
  }
  if (!args["keep-files"]) await pruneRuns(5);

  const failed = (payload.steps || []).filter((step) => !step.ok);
  console.log("");
  if (payload.warning?.found) {
    console.log(`SONUC: SmartScreen uyarisi goruldu (${payload.steps.filter((s) => s.ok).length}/${payload.steps.length} adim)`);
  } else {
    console.log(`SONUC: SmartScreen uyarisi gorulmedi (${failed.length} adim eksik)`);
  }
  process.exit(payload.ok && payload.warning?.found ? 0 : 1);
}

function resolveRelease() {
  const tag = args.tag.startsWith("v") ? args.tag : `v${args.tag}`;
  if (args.url) {
    return {
      tag,
      url: args.url,
      checksumsUrl: args.url.replace(/[^/]+$/, "checksums.txt"),
    };
  }
  const base = `https://github.com/${REPO}/releases/download/${tag}`;
  const installer = args.installer || `Kadraj_${tag.replace(/^v/, "")}_x64-setup.exe`;
  return {
    tag,
    url: `${base}/${installer}`,
    checksumsUrl: `${base}/checksums.txt`,
  };
}

async function prepareRunDir({ release, installerName, version }) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const runDir = path.join(RUN_ROOT, `smartscreen-${stamp}`);
  await fsp.mkdir(runDir, { recursive: true });
  await fsp.copyFile(path.join(ROOT, "tools", "sandbox", "guest-smartscreen.ps1"), path.join(runDir, "guest-smartscreen.ps1"));
  await fsp.writeFile(
    path.join(runDir, "smartscreen-config.json"),
    JSON.stringify({ url: release.url, checksumsUrl: release.checksumsUrl, installerName, version }, null, 2),
    "utf8",
  );
  await fsp.writeFile(path.join(runDir, "KadrajSmartScreen.wsb"), buildWsb(runDir), "utf8");
  return runDir;
}

// vGPU kapali: bu makinede misafirin GPU-PV istegi ana makinede dxgkrnl
// 0x3B (0xC0000005) cokmesine yol acti; ayrinti docs/kanit/B05/sandbox-vgpu-cokmesi.md
function buildWsb(shareFolder) {
  return `<?xml version="1.0" encoding="utf-8"?>
<Configuration>
  <vGPU>Disable</vGPU>
  <MappedFolders>
    <MappedFolder>
      <HostFolder>${xmlEscape(shareFolder)}</HostFolder>
      <SandboxFolder>${GUEST_SHARE}</SandboxFolder>
      <ReadOnly>false</ReadOnly>
    </MappedFolder>
  </MappedFolders>
  <LogonCommand>
    <Command>powershell.exe -NoProfile -ExecutionPolicy Bypass -File ${GUEST_SHARE}\\guest-smartscreen.ps1</Command>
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

function printResult(payload, durationMs) {
  const minutes = Math.floor(durationMs / 60000);
  const seconds = Math.round((durationMs % 60000) / 1000);
  const passed = (payload.steps || []).filter((step) => step.ok).length;
  console.log(`  sure: ${minutes} dk ${seconds} sn, ${passed}/${payload.steps.length} adim`);
  for (const step of payload.steps) {
    console.log(`  ${step.ok ? "[OK]  " : "[FAIL]"} ${step.label}: ${step.detail}`);
  }
  if (payload.motw) console.log(`  motw  : ${payload.motw.source}`);
  if (payload.warning?.found) {
    console.log(`  uyari : ${payload.warning.process} / ${payload.warning.title}`);
    for (const text of payload.warning.texts || []) console.log(`    "${text}"`);
  }
}

async function writeEvidence({ payload, release, installerName, durationMs, runDir, version }) {
  await fsp.mkdir(EVIDENCE_SHOTS, { recursive: true });
  const shots = [];
  for (const shot of payload.screenshots || []) {
    const from = path.join(runDir, shot);
    if (!fs.existsSync(from)) continue;
    const to = path.join(EVIDENCE_SHOTS, path.basename(shot));
    await fsp.copyFile(from, to);
    shots.push(path.relative(EVIDENCE_DIR, to).split(path.sep).join("/"));
  }
  const guestLog = path.join(runDir, "smartscreen.log");
  if (fs.existsSync(guestLog)) {
    await fsp.copyFile(guestLog, path.join(EVIDENCE_DIR, "smartscreen-son.log"));
  }

  const json = {
    generatedAt: new Date().toISOString(),
    command: "npm run sandbox:smartscreen",
    tag: release.tag,
    url: release.url,
    ok: payload.ok === true,
    warningFound: payload.warning?.found === true,
    durationMs,
    env: payload.env,
    installer: payload.installer,
    motw: payload.motw,
    settings: payload.settings,
    warning: payload.warning,
    detailsClick: payload.detailsClick,
    runClick: payload.runClick,
    steps: payload.steps,
    screenshots: shots,
    runDir: path.relative(ROOT, runDir).split(path.sep).join("/"),
    expectedVersion: version,
    installerName,
  };
  await fsp.writeFile(path.join(EVIDENCE_DIR, "smartscreen-son.json"), JSON.stringify(json, null, 2) + "\n", "utf8");

  const date = new Date().toISOString().replace("T", " ").slice(0, 16);
  const duration = `${Math.floor(durationMs / 60000)} dk ${Math.round((durationMs % 60000) / 1000)} sn`;
  const lines = [
    "# B/05 — indirme uyarısı (SmartScreen / MotW) otomatik gözlemi",
    "",
    `Tarih: ${date} UTC · Uyarı: **${json.warningFound ? "görüldü" : "görülmedi"}** · Süre: ${duration}`,
    "",
    "Komut: `npm run sandbox:smartscreen` — Windows Sandbox içinde sürüm URL'sinden",
    "gerçek HTTPS indirme yapar, SHA-256 özetini `checksums.txt` ile karşılaştırır,",
    "indirme işaretini (Mark of the Web) doğrular ve kurulumu etkileşimli başlatıp",
    "SmartScreen uyarısını arar. Sonuç bu dosyaya yazılır.",
    "",
    "| Bilgi | Değer |",
    "| --- | --- |",
    `| Sürüm etiketi | \`${release.tag}\` |`,
    `| İndirme adresi | ${release.url} |`,
    `| Paket | \`${installerName}\` |`,
    `| Boyut | ${json.installer?.bytes ? `${(json.installer.bytes / 1024 / 1024).toFixed(1)} MB` : "?"} |`,
    `| SHA-256 | \`${json.installer?.sha256 || "?"}\` |`,
    `| checksums.txt satırı | \`${json.installer?.checksumsLine || "?"}\` |`,
    `| İndirme işareti | ${json.motw?.source === "explicit" ? "açıkça yazıldı (ZoneId=3)" : "indirmeyle geldi"} |`,
    `| Explorer SmartScreenEnabled | ${json.settings?.explorer ?? "?"} |`,
    `| SmartScreen ilke (politika) | ${json.settings?.policy ?? "?"} |`,
    `| Misafir işletim sistemi | ${json.env?.osCaption || "?"} · build ${json.env?.osBuild || "?"} · ui ${json.env?.uiCulture || "?"} |`,
    `| Uyarı penceresi | ${json.warning?.found ? `${json.warning.process} · "${escapeCell(json.warning.title)}"` : "yok"} |`,
    `| "Ek bilgi" tıklaması | ${json.detailsClick || "atlandı"} |`,
    `| Uyarı sonrası "Çalıştır" tıklaması | ${json.runClick || "atlandı"} |`,
    `| Kurulum penceresi | ${json.setupTitle ? escapeCell(json.setupTitle) : "görülmedi"} |`,
    "",
    "| Adım | Sonuç | Ayrıntı | Süre |",
    "| --- | --- | --- | --- |",
    ...payload.steps.map((step) => `| ${escapeCell(step.label)} | ${step.ok ? "✅" : "❌"} | ${escapeCell(step.detail)} | ${step.ms} ms |`),
    "",
  ];
  if ((json.warning?.texts || []).length > 0) {
    lines.push("## Uyarı metinleri", "");
    for (const text of json.warning.texts) lines.push(`- ${text}`);
    lines.push("");
  }
  if (shots.length > 0) {
    lines.push("## Ekran görüntüleri", "");
    for (const shot of shots) lines.push(`![${path.basename(shot)}](${shot})`, "");
  }
  if (!json.warningFound) {
    lines.push(
      "## Uyarı görülmedi",
      "",
      "Bu koşuda SmartScreen penceresi yakalanmadı. Nedeni ortam olabilir (sandbox",
      "imajında değerlendirme kapalı) ya da dosya itibarı olabilir. Yukarıdaki",
      "`AppHost` ve `Explorer` değerleri ile pencere listesi bunu ayırt etmek için",
      "kaydedilir; `smartscreen-son.log` içindeki `pencere:` satırları gözlemlenen",
      "tüm üst düzey pencereleri listeler.",
      "",
    );
  }
  lines.push(
    "## Sınırlar",
    "",
    "- Gözlem Windows Sandbox misafirinde yapılır; kullanıcının kendi makinesindeki",
    "  itibar verisi ve kurumsal politikalar farklı sonuç verebilir.",
    "- Sandbox tek kullanımlıktır; kurulum tamamlanmaz, süreç kanıt alındıktan",
    "  sonra kapatılır. Kurulum/kaldırma kanıtı `npm run sandbox:test` testindedir.",
    "",
  );
  await fsp.writeFile(path.join(EVIDENCE_DIR, "smartscreen-son.md"), lines.join("\n") + "\n", "utf8");
}

function escapeCell(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
