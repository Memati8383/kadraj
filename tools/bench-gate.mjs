#!/usr/bin/env node
/**
 * A/04 — Bütçe kapısı. En son `tools/bench.mjs` çıktısını bütçeyle karşılaştırır.
 * %10 aşım build'i kırar. Ölçülmemiş kalemler hata değil, uyarı üretir.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { PERFORMANCE_BUDGET } from "./perf-budget.mjs";

const ROOT = process.cwd();
const DIR = path.join(ROOT, ".cache", "bench");

const latest = () => {
  if (!existsSync(DIR)) return null;
  const files = readdirSync(DIR).filter((name) => name.endsWith(".json")).sort();
  if (files.length === 0) return null;
  return path.join(DIR, files[files.length - 1]);
};

const file = latest();
if (!file) {
  console.error("Bench çıktısı yok. Önce `npm run bench` çalıştır.");
  process.exit(1);
}

const data = JSON.parse(readFileSync(file, "utf8"));
const budget = PERFORMANCE_BUDGET;
const checks = [];

const check = (label, measured, limit) => {
  if (measured === null || measured === undefined) {
    checks.push({ label, status: "unmeasured", measured, limit });
    return;
  }
  const status = measured > limit * 1.1 ? "fail" : "pass";
  checks.push({ label, status, measured, limit });
};

check("proje açma (ms)", data.measurements.projectLoad?.ms, budget.projectOpenMs);
check(
  "doğrulama ek yükü (%)",
  data.measurements.verifyOverhead?.ratio,
  budget.verifyOverheadPercent,
);
check(
  "arayüz JS paketi (KB)",
  data.measurements.uiBundle?.jsBytes === null
    ? null
    : data.measurements.uiBundle?.jsBytes / 1024,
  budget.uiJsKb,
);

console.log(`Bütçe kapısı: ${path.relative(ROOT, file)}`);
for (const item of checks) {
  const shown = item.measured === null ? "ölçülmedi" : `${Math.round(item.measured)} / ${item.limit}`;
  console.log(`- ${item.label}: ${shown} → ${item.status}`);
}

process.exit(checks.some((item) => item.status === "fail") ? 1 : 0);
