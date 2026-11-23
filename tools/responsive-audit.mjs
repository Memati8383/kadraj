#!/usr/bin/env node
/**
 * B/04 — Duyarlı (responsive) uyum denetimi.
 *
 * Gerçek Chrome'u CDP üzerinden başsız çalıştırır; sekiz görünüm genişliğinde
 * yatay taşma, taşan öğe ve dokunma hedefi ölçer, ekran görüntüsü kaydeder.
 * Hiçbir npm bağımlılığı gerekmez (Node 24'ün yerleşik WebSocket'i).
 *
 * Kullanım:
 *   node tools/responsive-audit.mjs --url http://127.0.0.1:4173/ --name site
 *   node tools/responsive-audit.mjs --url http://127.0.0.1:1420/ --name studio
 *   node tools/responsive-audit.mjs --all        # iki hedefi sırayla
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const WIDTHS = [320, 360, 390, 414, 768, 1024, 1280, 1440];
const HEIGHT = 900;
const OUT = path.join(process.cwd(), "docs", "kanit", "B04");
const CHROME_CANDIDATES = [
  process.env.KADRAJ_CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);

const findChrome = () => CHROME_CANDIDATES.find((candidate) => existsSync(candidate));

/** Node'un yerleşik WebSocket'i üzerinden sıralı CDP istemcisi. */
class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
        return;
      }
      const handlers = this.listeners.get(message.method) ?? [];
      for (const handler of handlers) handler(message.params);
    });
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  once(method) {
    return new Promise((resolve) => {
      const handler = (params) => {
        const list = this.listeners.get(method) ?? [];
        this.listeners.set(method, list.filter((item) => item !== handler));
        resolve(params);
      };
      this.listeners.set(method, [...(this.listeners.get(method) ?? []), handler]);
    });
  }

  close() {
    try {
      this.socket.close();
    } catch {
      // soket zaten kapanmış olabilir
    }
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const connect = async (port) => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === "page");
      if (page?.webSocketDebuggerUrl) return page;
    } catch {
      // Chrome henüz açılmadı
    }
    await wait(250);
  }
  throw new Error("Chrome hata ayıklama bağlantısı kurulamadı.");
};

/** Taşan öğeyi kırpan bir ata varsa taşma sayılmaz. */
const AUDIT_EXPRESSION = `(() => {
  const vw = window.innerWidth;
  const clipped = (el) => {
    for (let node = el.parentElement; node; node = node.parentElement) {
      const cs = getComputedStyle(node);
      if (/(hidden|clip|auto|scroll)/.test(cs.overflowX) && node.clientWidth > 0) return true;
    }
    return false;
  };
  const overflowing = [];
  for (const el of document.querySelectorAll("body *")) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    if (rect.right > vw + 1 || rect.left < -1) {
      if (clipped(el)) continue;
      overflowing.push({
        tag: el.tagName.toLowerCase(),
        cls: String(el.className || "").slice(0, 70),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
      });
    }
  }
  const smallTargets = [];
  // Dokunmatik dar görünümde 44 px, fare kullanılan geniş görünümde WCAG
  // 2.5.8 asgari hedefi 24 px uygulanır.
  const minTarget = window.innerWidth < 768 ? 44 : 24;
  const controls = document.querySelectorAll(
    "button, [role=button], select, textarea, summary, nav a, .btn",
  );
  for (const el of controls) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden") continue;
    if (rect.height < minTarget - 0.5 || rect.width < 24) {
      smallTargets.push({
        tag: el.tagName.toLowerCase(),
        text: (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 30),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    }
  }
  // Onay kutuları etiketin içinde: dokunma hedefi etiketin tamamıdır.
  for (const input of document.querySelectorAll("input[type=checkbox], input[type=radio]")) {
    const label = input.closest("label");
    const rect = (label ?? input).getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    if (rect.height < minTarget - 0.5 || rect.width < 24) {
      smallTargets.push({
        tag: label ? "label+input" : input.tagName.toLowerCase(),
        text: (label ?? input).textContent.trim().replace(/\\s+/g, " ").slice(0, 30),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    }
  }
  return {
    viewport: vw,
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    horizontalScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    overflowing: overflowing.slice(0, 20),
    smallTargets: smallTargets.slice(0, 20),
  };
})()`;

const auditPage = async (cdp, url, width, screenshotFile) => {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: width < 768,
  });
  const loaded = cdp.once("Page.loadEventFired");
  await cdp.send("Page.navigate", { url });
  await Promise.race([loaded, wait(8000)]);
  await wait(350);
  const result = await cdp.send("Runtime.evaluate", {
    expression: AUDIT_EXPRESSION,
    returnByValue: true,
  });
  const screenshot = await cdp.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false,
  });
  writeFileSync(screenshotFile, Buffer.from(screenshot.data, "base64"));
  return result.result.value;
};

const runTarget = async (name, url, chrome, port) => {
  const profile = path.join(process.env.TEMP || ".", `kadraj-cdp-${name}-${Date.now()}`);
  mkdirSync(profile, { recursive: true });
  const child = spawn(
    chrome,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--hide-scrollbars",
      "about:blank",
    ],
    { stdio: "ignore", windowsHide: true },
  );

  try {
    const page = await connect(port);
    const cdp = new Cdp(new WebSocket(page.webSocketDebuggerUrl));
    await new Promise((resolve, reject) => {
      const socket = cdp.socket;
      if (socket.readyState === 1) resolve();
      else {
        socket.addEventListener("open", resolve, { once: true });
        socket.addEventListener("error", reject, { once: true });
      }
    });
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    mkdirSync(OUT, { recursive: true });
    const rows = [];
    for (const width of WIDTHS) {
      const shot = path.join(OUT, `${name}-${width}.png`);
      const measured = await auditPage(cdp, url, width, shot);
      rows.push({
        width,
        ...measured,
        screenshot: path.relative(process.cwd(), shot).replace(/\\/g, "/"),
      });
      const status = measured.horizontalScroll || measured.overflowing.length ? "FAIL" : "PASS";
      console.log(
        `${status} ${name} ${width}px · taşan ${measured.overflowing.length} · küçük hedef ${measured.smallTargets.length}`,
      );
    }
    cdp.close();
    return rows;
  } finally {
    child.kill();
  }
};

const main = async () => {
  const chrome = findChrome();
  if (!chrome) {
    console.error("Chrome/Edge bulunamadı. KADRAJ_CHROME ile yol ver.");
    process.exit(1);
  }

  const targets = [];
  const args = process.argv.slice(2);
  if (args.includes("--all")) {
    targets.push({ name: "site", url: process.env.KADRAJ_SITE_URL || "http://127.0.0.1:4173/" });
    targets.push({ name: "studio", url: process.env.KADRAJ_STUDIO_URL || "http://127.0.0.1:1420/?preview=1" });
  } else {
    const urlIndex = args.indexOf("--url");
    const nameIndex = args.indexOf("--name");
    targets.push({
      name: nameIndex > -1 ? args[nameIndex + 1] : "site",
      url: urlIndex > -1 ? args[urlIndex + 1] : "http://127.0.0.1:4173/",
    });
  }

  const report = { auditedAt: new Date().toISOString(), browser: chrome, widths: WIDTHS, targets: {} };
  let port = 9333;
  for (const target of targets) {
    console.log(`\n== ${target.name} · ${target.url}`);
    report.targets[target.name] = await runTarget(target.name, target.url, chrome, port);
    port += 1;
  }

  const file = path.join(OUT, "responsive.json");
  writeFileSync(file, JSON.stringify(report, null, 2));
  const failures = Object.values(report.targets)
    .flat()
    .filter((row) => row.horizontalScroll || row.overflowing.length > 0);
  console.log(`\nRapor: ${path.relative(process.cwd(), file)} · ${failures.length} taşma bulgusu`);
  process.exit(failures.length > 0 ? 1 : 0);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
