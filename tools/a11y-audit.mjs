#!/usr/bin/env node
/**
 * B/03 — Erişilebilirlik denetimi (axe-core, WCAG 2.2 AA + en iyi uygulamalar).
 *
 * Gerçek Chrome'u CDP ile başsız çalıştırır; siteyi, stüdyo ana ekranını ve
 * açılabilirse editörü 1280 px ve 390 px genişlikte tarar. Her hedef için axe
 * JSON raporu ve özet yazar.
 *
 * Kullanım: node tools/a11y-audit.mjs
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const OUT = path.join(process.cwd(), "docs", "kanit", "B03");
const AXE = readFileSync(path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js"), "utf8");
const CHROME_CANDIDATES = [
  process.env.KADRAJ_CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);
const findChrome = () => CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
      for (const handler of this.listeners.get(message.method) ?? []) handler(message.params);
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
      // zaten kapalı
    }
  }
}

const connect = async (port) => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === "page");
      if (page?.webSocketDebuggerUrl) return page;
    } catch {
      // Chrome açılmadı
    }
    await wait(250);
  }
  throw new Error("Chrome hata ayıklama bağlantısı kurulamadı.");
};

const evaluate = async (cdp, expression, awaitPromise = false) => {
  const result = await cdp.send("Runtime.evaluate", {
    expression,
    awaitPromise,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text ?? "Değerlendirme hatası");
  }
  return result.result.value;
};

const runAxe = async (cdp) => {
  await evaluate(cdp, AXE);
  return evaluate(
    cdp,
    `axe.run(document, {
      runOnly: { type: "tag", values: [
        "wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"
      ] },
      resultTypes: ["violations", "incomplete"]
    }).then((result) => ({
      violations: result.violations.map((item) => ({
        id: item.id, impact: item.impact, help: item.help, helpUrl: item.helpUrl,
        nodes: item.nodes.map((node) => ({ target: node.target, html: node.html, summary: node.failureSummary }))
      })),
      incomplete: result.incomplete.map((item) => ({ id: item.id, impact: item.impact, nodes: item.nodes.length, targets: item.nodes.slice(0, 12).map((node) => node.target) }))
    }))`,
    true,
  );
};

const runContrastProbe = async (cdp) =>
  evaluate(
    cdp,
    `(() => {
      const parse = (value) => {
        const match = value && value.match(/rgba?\\(([^)]+)\\)/);
        if (!match) return null;
        const parts = match[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);
        return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
      };
      const over = (top, bottom) => {
        const a = top.a + bottom.a * (1 - top.a);
        if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
        return {
          r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a,
          g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a,
          b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a,
          a,
        };
      };
      const channel = (value) => {
        const v = value / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      const luminance = (color) => 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
      const ratio = (a, b) => {
        const l1 = luminance(a);
        const l2 = luminance(b);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const stops = (image) => {
        if (!image || image === "none") return [];
        const found = [];
        const cleaned = image.replace(/url\\((?:"[^"]*"|'[^']*'|[^)]*)\\)/g, "");
        const re = /rgba?\\([^)]+\\)/g;
        let match;
        while ((match = re.exec(cleaned))) {
          const color = parse(match[0]);
          if (color) found.push(color);
        }
        return found;
      };
      const describe = (el) => {
        const classes = Array.from(el.classList).slice(0, 3).join(".");
        return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (classes ? "." + classes : "");
      };
      const visible = (el) => {
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") return false;
        const box = el.getBoundingClientRect();
        return box.width >= 2 && box.height >= 2;
      };
      const failures = [];
      let checked = 0;
      for (const el of document.querySelectorAll("body *")) {
        if (["SCRIPT", "STYLE", "SVG", "PATH", "IMG", "VIDEO", "CANVAS", "BR"].includes(el.tagName)) continue;
        if (el.closest("[aria-hidden='true']")) continue;
        if (el.closest("button:disabled, input:disabled, select:disabled, textarea:disabled, [aria-disabled='true']")) continue;
        const ownText = Array.from(el.childNodes)
          .filter((node) => node.nodeType === 3)
          .map((node) => node.textContent.trim())
          .join(" ")
          .trim();
        if (!ownText || !visible(el)) continue;
        const style = getComputedStyle(el);
        const fg = parse(style.color);
        if (!fg) continue;
        let opacity = 1;
        let node = el;
        const layers = [];
        let gradientStops = [];
        while (node && node !== document.documentElement) {
          const s = getComputedStyle(node);
          opacity *= Number(s.opacity);
          const nodeStops = stops(s.backgroundImage);
          const opaqueGradient = nodeStops.some((stop) => stop.a >= 0.99);
          if (opaqueGradient) {
            gradientStops = nodeStops.filter((stop) => stop.a >= 0.99);
            break;
          }
          gradientStops.push(...nodeStops);
          const color = parse(s.backgroundColor);
          if (color && color.a > 0) layers.push(color);
          if (layers.length && layers[layers.length - 1].a >= 0.999) break;
          node = node.parentElement;
        }
        if (opacity < 0.05) continue;
        let base = { r: 255, g: 255, b: 255, a: 1 };
        for (let i = layers.length - 1; i >= 0; i -= 1) base = over(layers[i], base);
        const candidates = gradientStops.length
          ? gradientStops.map((color) => over(color, base))
          : [base];
        const paint = { ...fg, a: fg.a * opacity };
        const text = over(paint, base);
        let worst = Infinity;
        let worstBg = base;
        for (const candidate of candidates) {
          const value = ratio(text, candidate);
          if (value < worst) {
            worst = value;
            worstBg = candidate;
          }
        }
        const size = parseFloat(style.fontSize);
        const weight = Number(style.fontWeight) || 400;
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        const threshold = large ? 3 : 4.5;
        checked += 1;
        if (worst + 0.01 < threshold) {
          failures.push({
            target: describe(el),
            text: ownText.slice(0, 60),
            color: style.color,
            background: "rgb(" + Math.round(worstBg.r) + ", " + Math.round(worstBg.g) + ", " + Math.round(worstBg.b) + ")",
            ratio: Math.round(worst * 100) / 100,
            threshold,
            fontSize: size,
            weight,
            opacity: Math.round(opacity * 100) / 100,
            gradients: gradientStops.map((color) => "rgba(" + Math.round(color.r) + "," + Math.round(color.g) + "," + Math.round(color.b) + "," + color.a + ")"),
          });
        }
      }
      return { checked, failures };
    })()`,
    false,
  );

const runKeyboardProbe = async (cdp) => {
  await evaluate(cdp, "document.activeElement instanceof HTMLElement && document.activeElement.blur()");
  const stops = [];
  for (let index = 0; index < 14; index += 1) {
    await cdp.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
      nativeVirtualKeyCode: 9,
    });
    await cdp.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
      nativeVirtualKeyCode: 9,
    });
    await wait(60);
    const stop = await evaluate(
      cdp,
      `(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const style = getComputedStyle(el);
        const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 1;
        const shadow = style.boxShadow !== "none";
        const label = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40);
        return {
          tag: el.tagName.toLowerCase(),
          label,
          outline,
          shadow,
          visible: el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0,
        };
      })()`,
    );
    if (!stop) break;
    stops.push(stop);
  }
  return { stops, missingRing: stops.filter((stop) => !stop.outline && !stop.shadow).length };
};

const runReducedMotionProbe = async (cdp) => {
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await wait(400);
  const result = await evaluate(
    cdp,
    `(() => {
      const offenders = [];
      for (const el of document.querySelectorAll("body *")) {
        const style = getComputedStyle(el);
        const animation = parseFloat(style.animationDuration);
        const transition = parseFloat(style.transitionDuration);
        if (animation > 0.001 || transition > 0.001) {
          const classes = Array.from(el.classList).slice(0, 2).join(".");
          offenders.push(el.tagName.toLowerCase() + (classes ? "." + classes : ""));
        }
      }
      return { offenders: offenders.slice(0, 10), count: offenders.length };
    })()`,
    false,
  );
  await cdp.send("Emulation.setEmulatedMedia", { features: [] });
  return result;
};

const auditTarget = async (cdp, name, url, width, before) => {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 900,
    deviceScaleFactor: 1,
    mobile: width < 768,
  });
  const loaded = cdp.once("Page.loadEventFired");
  await cdp.send("Page.navigate", { url });
  await Promise.race([loaded, wait(8000)]);
  await wait(900);
  if (before) {
    await evaluate(cdp, before);
    await wait(1800);
  }
  await evaluate(
    cdp,
    `(async () => {
      const step = Math.max(320, Math.floor(window.innerHeight * 0.7));
      const height = document.documentElement.scrollHeight;
      for (let y = 0; y < height; y += step) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      window.scrollTo(0, 0);
      await new Promise((resolve) => setTimeout(resolve, 400));
    })()`,
    true,
  );
  await wait(400);
  const result = await runAxe(cdp);
  const contrast = await runContrastProbe(cdp);
  const keyboard = await runKeyboardProbe(cdp);
  const reducedMotion = await runReducedMotionProbe(cdp);
  const report = {
    name,
    url,
    width,
    auditedAt: new Date().toISOString(),
    ...result,
    contrast,
    keyboard,
    reducedMotion,
  };
  const file = path.join(OUT, `${name}-${width}.json`);
  writeFileSync(file, JSON.stringify(report, null, 2));
  const failed =
    result.violations.length > 0 ||
    contrast.failures.length > 0 ||
    keyboard.missingRing > 0 ||
    reducedMotion.count > 0;
  console.log(
    `${failed ? "FAIL" : "PASS"} ${name} ${width}px · ` +
      `${result.violations.length} ihlal · ${result.incomplete.length} belirsiz · ` +
      `kontrast ${contrast.checked} öğe, ${contrast.failures.length} başarısız · ` +
      `klavye ${keyboard.stops.length} durak, ${keyboard.missingRing} odak halkasız · ` +
      `hareket ${reducedMotion.count} ihlal`,
  );
  for (const violation of result.violations) {
    console.log(`  - ${violation.id} (${violation.impact}) × ${violation.nodes.length}: ${violation.help}`);
  }
  for (const failure of contrast.failures.slice(0, 20)) {
    console.log(
      `  - kontrast ${failure.ratio} < ${failure.threshold}: ${failure.target} "${failure.text}" ` +
        `(${failure.color} / ${failure.background})`,
    );
  }
  if (keyboard.missingRing > 0) {
    console.log(`  - odak halkası olmayan ${keyboard.missingRing} durak`);
  }
  if (reducedMotion.count > 0) {
    console.log(`  - reduced-motion altında hareket: ${reducedMotion.offenders.join(", ")}`);
  }
  return report;
};

const main = async () => {
  const chrome = findChrome();
  if (!chrome) {
    console.error("Chrome/Edge bulunamadı. KADRAJ_CHROME ile yol ver.");
    process.exit(1);
  }
  mkdirSync(OUT, { recursive: true });
  const profile = path.join(process.env.TEMP || ".", `kadraj-axe-${Date.now()}`);
  mkdirSync(profile, { recursive: true });
  const port = 9444;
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

    const targets = [
      { name: "site", url: process.env.KADRAJ_SITE_URL || "http://127.0.0.1:4173/" },
      { name: "site-lisans", url: (process.env.KADRAJ_SITE_URL || "http://127.0.0.1:4173/").replace(/\/?$/, "/") + "lisans.html" },
      { name: "site-gizlilik", url: (process.env.KADRAJ_SITE_URL || "http://127.0.0.1:4173/").replace(/\/?$/, "/") + "gizlilik.html" },
      { name: "studio-home", url: process.env.KADRAJ_STUDIO_URL || "http://127.0.0.1:1420/?preview=1" },
      {
        name: "studio-editor",
        url: process.env.KADRAJ_STUDIO_URL || "http://127.0.0.1:1420/?preview=1",
        before: `(() => {
          const open = document.querySelector('.recent-main');
          if (open) open.click();
          return Boolean(open);
        })()`,
      },
    ];

    const reports = [];
    for (const target of targets) {
      for (const width of [1280, 390]) {
        reports.push(await auditTarget(cdp, target.name, target.url, width, target.before));
      }
    }
    cdp.close();

    const violations = reports.reduce((sum, report) => sum + report.violations.length, 0);
    const contrastFailures = reports.reduce((sum, report) => sum + report.contrast.failures.length, 0);
    const keyboardMisses = reports.reduce((sum, report) => sum + report.keyboard.missingRing, 0);
    const motionFailures = reports.reduce((sum, report) => sum + report.reducedMotion.count, 0);
    writeFileSync(
      path.join(OUT, "ozet.json"),
      JSON.stringify(
        reports.map((report) => ({
          name: report.name,
          width: report.width,
          violations: report.violations.map((item) => ({
            id: item.id,
            impact: item.impact,
            nodes: item.nodes.length,
          })),
          incomplete: report.incomplete,
          contrast: {
            checked: report.contrast.checked,
            failures: report.contrast.failures,
          },
          keyboard: report.keyboard,
          reducedMotion: report.reducedMotion,
        })),
        null,
        2,
      ),
    );
    console.log(
      `\nToplam ${violations} ihlal · ${contrastFailures} kontrast hatası · ` +
        `${keyboardMisses} odak halkası eksiği · ${motionFailures} hareket ihlali · ` +
        `rapor: docs/kanit/B03/`,
    );
    process.exit(
      violations > 0 || contrastFailures > 0 || keyboardMisses > 0 || motionFailures > 0 ? 1 : 0,
    );
  } finally {
    child.kill();
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
