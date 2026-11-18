import assert from "node:assert/strict";
import test from "node:test";
import { buildReport } from "./check-ipc.mjs";

const rust = `
fn list_projects() -> Result<Vec<Value>, String> { Ok(vec![]) }
fn save_project(spec: Value) -> Result<String, String> { Ok(String::new()) }
fn render_project(app: AppHandle, spec: Value, output_name: String) -> Result<(), String> { Ok(()) }
generate_handler![list_projects, save_project, render_project]
`;

test("IPC: kısa yazım ve camelCase eşleşir, enjekte app sayılmaz", () => {
  const ts = `
    invoke<ProjectSummary[]>("list_projects");
    invoke<string>("save_project", { spec });
    invoke("render_project", { spec: value, outputName: name });
  `;
  const report = buildReport(rust, ts);
  assert.deepEqual(report.problems, []);
  assert.equal(report.ok, true);
  assert.equal(report.registered, 3);
  assert.equal(report.invoked, 3);
});

test("IPC: tanımsız komut yakalanır", () => {
  const report = buildReport(rust, `invoke("yok_boyle_komut", {});`);
  assert.equal(report.ok, false);
  assert.ok(report.problems.some((line) => line.includes("tanımsız komut")));
});

test("IPC: eksik argüman yakalanır", () => {
  const report = buildReport(rust, `invoke("save_project", {});`);
  assert.equal(report.ok, false);
  assert.ok(report.problems.some((line) => line.includes("eksik argüman spec")));
});

test("IPC: Rust'ta olmayan argüman yakalanır", () => {
  const report = buildReport(rust, `invoke("save_project", { spec, extra });`);
  assert.equal(report.ok, false);
  assert.ok(report.problems.some((line) => line.includes("olmayan argüman extra")));
});

test("IPC: modül yolu ile kaydedilen komut kısa adıyla eşleşir", () => {
  const modular = `
fn export_diagnostics(app: AppHandle) -> Result<String, String> { Ok(String::new()) }
generate_handler![diagnostics::export_diagnostics]
`;
  const report = buildReport(modular, `invoke<string>("export_diagnostics");`);
  assert.deepEqual(report.problems, []);
  assert.equal(report.ok, true);
  assert.equal(report.registered, 1);
});
