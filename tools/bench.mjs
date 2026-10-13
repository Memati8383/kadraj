#!/usr/bin/env node
/**
 * A/04 — Performans bütçesi ölçümü.
 *
 * Ölçülebilen kalemleri bu makinede gerçek verilerle kaydeder; donanım/VM
 * gerektiren kalemleri "ölçülmedi" olarak işaretler. Çıktı JSON'u
 * `.cache/bench/bench-<zaman>.json` altına yazılır.
 *
 * Kullanım: node tools/bench.mjs [--json]
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { findFfmpeg, findFfprobe, verifyRenderOutput } from "./loudness.mjs";
import { PERFORMANCE_BUDGET } from "./perf-budget.mjs";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, ".cache", "bench");
const RUN_ID = new Date().toISOString().replace(/[:.]/g, "-");

const time = async (fn) => {
  const started = process.hrtime.bigint();
  const value = await fn();
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  return { ms: Math.round(ms * 10) / 10, value };
};

/** Proje dosyalarını okuyup ayrıştırma süresi (proje açma çekirdeği). */
const measureProjectLoad = async () => {
  const dir = path.join(ROOT, "studio-projects");
  if (!existsSync(dir)) return { ms: 0, projects: 0, bytes: 0 };
  const files = readdirSync(dir).filter((name) => name.endsWith(".json"));
  const started = process.hrtime.bigint();
  let bytes = 0;
  for (const file of files) {
    const text = await readFile(path.join(dir, file), "utf8");
    bytes += text.length;
    JSON.parse(text);
  }
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  return { ms: Math.round(ms * 10) / 10, projects: files.length, bytes };
};

/** En son matris koşusundan medyan render süresi. */
const latestMatrix = () => {
  const dir = path.join(ROOT, ".cache", "render-matrix");
  if (!existsSync(dir)) return null;
  const runs = readdirSync(dir).sort();
  for (let index = runs.length - 1; index >= 0; index -= 1) {
    const file = path.join(dir, runs[index], "results.json");
    if (existsSync(file)) {
      return { file, data: JSON.parse(readFileSync(file, "utf8")) };
    }
  }
  return null;
};

/** Doğrulama adımının render başına ek yükü. */
const measureVerifyOverhead = async (matrix) => {
  const probe = findFfprobe(findFfmpeg());
  if (!matrix || !probe) return { ms: null, ratio: null, samples: 0 };
  const longRows = matrix.data.renders.filter((row) => row.pass && (row.frames ?? 0) >= 450);
  const rows = (longRows.length > 0 ? longRows : matrix.data.renders.filter((row) => row.pass)).slice(0, 5);
  if (rows.length === 0) return { ms: null, ratio: null, samples: 0 };
  const durations = [];
  for (const row of rows) {
    const file = path.isAbsolute(row.outPath ?? "")
      ? row.outPath
      : path.join(ROOT, row.outPath ?? "");
    if (!existsSync(file)) continue;
    const run = await time(() =>
      verifyRenderOutput(file, { expectAudio: row.audio !== "silent", probeBin: probe, ffmpegBin: findFfmpeg() }),
    );
    durations.push({ verifyMs: run.ms, renderSeconds: row.seconds });
  }
  if (durations.length === 0) return { ms: null, ratio: null, samples: 0 };
  const avgVerify = durations.reduce((sum, item) => sum + item.verifyMs, 0) / durations.length;
  const avgRenderMs =
    (durations.reduce((sum, item) => sum + item.renderSeconds, 0) / durations.length) * 1000;
  return {
    ms: Math.round(avgVerify * 10) / 10,
    ratio: Math.round((avgVerify / avgRenderMs) * 10000) / 100,
    samples: durations.length,
    renderSeconds: Math.round((avgRenderMs / 1000) * 10) / 10,
  };
};

/** Arayüz üretim derlemesi varsa JS/CSS boyutu. */
const measureUiBundle = () => {
  const dist = path.join(ROOT, "studio", "dist", "assets");
  if (!existsSync(dist)) return { jsBytes: null, cssBytes: null };
  let jsBytes = 0;
  let cssBytes = 0;
  for (const name of readdirSync(dist)) {
    const size = statSync(path.join(dist, name)).size;
    if (name.endsWith(".js")) jsBytes += size;
    if (name.endsWith(".css")) cssBytes += size;
  }
  return { jsBytes, cssBytes };
};

/** Soğuk açılış için paket boyutu ve üretim derlemesi süresi. */
const measureBuild = () => {
  const started = Date.now();
  const result = spawnSync("npm", ["run", "app:web:build"], {
    cwd: ROOT,
    shell: true,
    encoding: "utf8",
    windowsHide: true,
  });
  return {
    ok: result.status === 0,
    seconds: Math.round((Date.now() - started) / 100) / 10,
    tail: (result.stdout ?? "").trim().split("\n").slice(-2).join(" | "),
  };
};

const main = async () => {
  await mkdir(OUT_DIR, { recursive: true });
  const load = await measureProjectLoad();
  const matrix = latestMatrix();
  const verify = await measureVerifyOverhead(matrix);
  const bundle = measureUiBundle();
  const build = process.argv.includes("--with-build") ? measureBuild() : null;

  const results = {
    measuredAt: new Date().toISOString(),
    machine: {
      platform: process.platform,
      node: process.version,
      cpus: (await import("node:os")).cpus().length,
      memoryGb: Math.round((await import("node:os")).totalmem() / 1e9),
    },
    budget: PERFORMANCE_BUDGET,
    measurements: {
      projectLoad: load,
      verifyOverhead: verify,
      uiBundle: bundle,
      productionBuild: build,
      matrix: matrix
        ? {
            file: path.relative(ROOT, matrix.file),
            renders: matrix.data.renders.length,
            medianSeconds: (() => {
              const list = matrix.data.renders.map((row) => row.seconds).sort((a, b) => a - b);
              return list.length ? list[Math.floor(list.length / 2)] : null;
            })(),
          }
        : null,
    },
    notMeasured: [
      "soğuk açılış (Tauri kabuğu; VM gerekir)",
      "boşta bellek (uygulama açıkken ölçülür)",
      "ilk kare süresi (gerçek GPU/VM gerekir)",
      "GPU/CPU kodlayıcı karşılaştırması (matris full modunda ölçülür)",
    ],
  };

  const file = path.join(OUT_DIR, `bench-${RUN_ID}.json`);
  await writeFile(file, JSON.stringify(results, null, 2));

  console.log(`Performans ölçümü: ${path.relative(ROOT, file)}`);
  console.log(`- proje açma: ${load.ms} ms (${load.projects} proje)`);
  console.log(
    verify.ms === null
      ? "- doğrulama ek yükü: ölçülmedi (matris çıktısı yok)"
      : `- doğrulama ek yükü: ${verify.ms} ms · render'ın %${verify.ratio}'i`,
  );
  console.log(
    bundle.jsBytes === null
      ? "- arayüz paketi: derleme yok"
      : `- arayüz paketi: ${Math.round(bundle.jsBytes / 1024)} KB JS · ${Math.round(bundle.cssBytes / 1024)} KB CSS`,
  );
  if (build) console.log(`- üretim derlemesi: ${build.ok ? "başarılı" : "HATA"} · ${build.seconds}s`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
