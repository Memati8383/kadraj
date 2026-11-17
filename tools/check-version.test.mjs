import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  SOURCES,
  auditVersions,
  cargoLockVersion,
  cargoTomlVersion,
  extractVersion,
  siteVersion,
} from "./check-version.mjs";

test("Cargo.toml sürümü yalnız [package] bloğundan okunur", () => {
  const source = [
    "[package]",
    'name = "kadraj"',
    'version = "1.0.0"',
    "",
    "[dependencies]",
    'tauri = { version = "2", features = [] }',
    "",
    "[dependencies.serde]",
    'version = "1"',
  ].join("\n");
  assert.equal(cargoTomlVersion(source), "1.0.0");
  assert.equal(cargoTomlVersion('[dependencies]\nversion = "9.9.9"\n'), null);
});

test("Cargo.lock sürümü doğru paketten okunur", () => {
  const source = [
    "[[package]]",
    'name = "kadraj"',
    'version = "1.0.0"',
    'dependencies = ["serde"]',
    "",
    "[[package]]",
    'name = "kadraj_lib"',
    'version = "0.9.0"',
  ].join("\n");
  assert.equal(cargoLockVersion(source), "1.0.0");
  assert.equal(cargoLockVersion(source, "kadraj_lib"), "0.9.0");
  assert.equal(cargoLockVersion(source, "yok"), null);
});

test("site sürümü JSON-LD softwareVersion alanından okunur", () => {
  assert.equal(siteVersion('<script>"softwareVersion": "1.0.0"</script>'), "1.0.0");
  assert.equal(siteVersion("<html></html>"), null);
});

test("extractVersion bilinen her kaynağı okur, bozuk JSON'da null döner", () => {
  assert.equal(extractVersion("package.json", '{"version":"2.0.0"}'), "2.0.0");
  assert.equal(extractVersion("tauri.conf.json", '{"version":"2.0.0"}'), "2.0.0");
  assert.equal(extractVersion("package.json", "{bozuk"), null);
  assert.equal(extractVersion("bilinmeyen", "1.0.0"), null);
});

test("tüm kaynaklar aynı semver ise temiz", () => {
  const report = auditVersions([
    { id: "package.json", version: "1.0.0" },
    { id: "Cargo.toml", version: "1.0.0" },
    { id: "site", version: "1.0.0" },
  ]);
  assert.equal(report.ok, true);
  assert.equal(report.version, "1.0.0");
  assert.deepEqual(report.problems, []);
});

test("tek kaynak farklı sürüm söylerse kapı kırılır ve fark listelenir", () => {
  const report = auditVersions([
    { id: "package.json", version: "1.1.0" },
    { id: "Cargo.toml", version: "1.0.0" },
    { id: "tauri.conf.json", version: "1.0.0" },
  ]);
  assert.equal(report.ok, false);
  assert.equal(report.version, null);
  assert.equal(report.problems.length, 1);
  assert.match(report.problems[0], /package\.json=1\.1\.0/);
  assert.match(report.problems[0], /Cargo\.toml=1\.0\.0/);
});

test("semver olmayan ve okunamayan sürüm ayrı bulgudur", () => {
  const report = auditVersions([
    { id: "package.json", version: "v1.2" },
    { id: "Cargo.toml", version: null },
    { id: "site", version: "1.0.0" },
  ]);
  assert.equal(report.ok, false);
  assert.equal(report.problems.length, 2);
  assert.match(report.problems[0], /"v1\.2" semver değil/);
  assert.match(report.problems[1], /Cargo\.toml: sürüm alanı okunamadı/);
});

test("ön sürüm etiketli semver kabul edilir", () => {
  const report = auditVersions([{ id: "package.json", version: "1.1.0-rc.1" }]);
  assert.equal(report.ok, true);
});

test("depodaki beş kaynak şu an aynı sürümü söyler", () => {
  const entries = SOURCES.map(({ id, file }) => ({
    id,
    version: extractVersion(id, readFileSync(file, "utf8")),
  }));
  const report = auditVersions(entries);
  assert.deepEqual(report.problems, []);
  assert.match(report.version ?? "", /^\d+\.\d+\.\d+/);
});
