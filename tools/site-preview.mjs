#!/usr/bin/env node
/**
 * site/ için küçük statik önizleme sunucusu.
 * Kullanım: npm run site:preview [-- --port 4173]
 */
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync, realpathSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "site");
const portIndex = process.argv.indexOf("--port");
const port = Number(portIndex > -1 ? process.argv[portIndex + 1] : process.env.PORT || 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
};

const server = createServer((request, response) => {
  try {
  const url = new URL(request.url || "/", "http://localhost");
  const pathname = decodeURIComponent(url.pathname);
  if (pathname.includes("\u0000")) {
    response.writeHead(400).end("Bad request");
    return;
  }
  let filePath = path.resolve(root, `.${pathname}`);
  const inside = (base, file) => {
    const relative = path.relative(base, file);
    return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
  };

  if (!inside(root, filePath)) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }

  if (!existsSync(filePath)) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Bulunamadı");
    return;
  }
  if (!inside(realpathSync(root), realpathSync(filePath)) || !statSync(filePath).isFile()) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  response.writeHead(200, {
    "content-type": TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
    "cache-control": "no-cache",
    "x-content-type-options": "nosniff",
  });
  const stream = createReadStream(filePath);
  stream.on("error", () => { response.destroy(); });
  stream.pipe(response);
  } catch {
    if (!response.headersSent) response.writeHead(400).end("Bad request");
    else response.destroy();
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Kadraj site: http://localhost:${port}`);
});
