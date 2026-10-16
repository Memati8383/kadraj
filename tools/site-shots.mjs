/**
 * Stüdyo arayüzünün gerçek ekran görüntülerini alır (site için).
 * Kullanım: node tools/site-shots.mjs [taban] [çıktı dizini]
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const BASE = process.argv[2] ?? "http://127.0.0.1:1420";
const OUT = path.resolve(process.argv[3] ?? "site/shots");
const CHROME = [
  process.env.KADRAJ_CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean).find((candidate) => existsSync(candidate));
const PORT = 9350;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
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
}

const connect = async () => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/list`);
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

const evaluate = async (cdp, expression) => {
  const result = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
};

const shoot = async (cdp, file) => {
  // Site görselleri JPEG: aynı arayüz 333 KB PNG yerine ~90 KB iniyor.
  const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 80 });
  writeFileSync(file, Buffer.from(shot.data, "base64"));
  console.log(`yazıldı ${path.relative(process.cwd(), file)}`);
};

const run = async () => {
  mkdirSync(OUT, { recursive: true });
  const child = spawn(CHROME, [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--no-first-run",
    "--user-data-dir=" + path.join(process.env.TEMP, "site-shots-profile"),
    "about:blank",
  ], { stdio: "ignore" });

  const page = await connect();
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve) => (socket.onopen = resolve));
  const cdp = new Cdp(socket);
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
  });

  // Ana ekran: karşılama şeridini kapat ve örnek projeye geç.
  await cdp.send("Page.navigate", { url: `${BASE}/?preview=1` });
  await wait(3500);
  await evaluate(cdp, `(() => {
    const skip = [...document.querySelectorAll("button, a")].find((el) => /^Atla$/i.test(el.textContent.trim()));
    skip?.click();
  })()`);
  await wait(1200);

  // Editör (sahne paneli + önizleme + denetçi) — sitede kullanılan kare.
  await evaluate(cdp, `(() => {
    const start = [...document.querySelectorAll("button")].find((el) => /Örnek projeyle başla/i.test(el.textContent));
    start?.click();
  })()`);
  await wait(5000);
  await shoot(cdp, path.join(OUT, "studio-editor.jpg"));

  socket.close();
  child.kill();
};

await run();
