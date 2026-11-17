import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  REQUIRED_CALLERS,
  REQUIRED_GATES,
  auditRepo,
  auditWorkflow,
  collectJobs,
  collectRunLines,
} from "./check-workflows.mjs";

const SHA = "fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09";

const workflow = (body) => [
  "name: Deneme",
  "on:",
  "  push:",
  "permissions:",
  "  contents: read",
  "jobs:",
  ...body,
].join("\n");

test("SHA'ya sabitlenmemiş action bulgu üretir", () => {
  const source = workflow([
    "  build:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 10",
    "    steps:",
    "      - uses: actions/checkout@v5",
  ]);
  const problems = auditWorkflow("a.yml", source);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /SHA'ya sabitlenmemiş/);
});

test("40 haneli SHA ve yerel action kabul edilir", () => {
  const source = workflow([
    "  build:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 10",
    "    steps:",
    `      - uses: actions/checkout@${SHA} # v5`,
    "      - uses: ./.github/actions/yerel",
  ]);
  assert.deepEqual(auditWorkflow("a.yml", source), []);
});

test("pull_request_target ve eksik permissions reddedilir", () => {
  const source = [
    "name: Deneme",
    "on:",
    "  pull_request_target:",
    "jobs:",
    "  build:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 10",
    "    steps:",
    "      - run: echo ok",
  ].join("\n");
  const problems = auditWorkflow("a.yml", source);
  assert.ok(problems.some((problem) => /pull_request_target/.test(problem)));
  assert.ok(problems.some((problem) => /permissions/.test(problem)));
});

test("timeout-minutes olmayan iş bulgu üretir, yeniden kullanılan çağrı muaf", () => {
  const source = workflow([
    "  build:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - run: echo ok",
    "  gate:",
    "    uses: ./.github/workflows/verify.yml",
  ]);
  const problems = auditWorkflow("a.yml", source);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /"build" işinde timeout-minutes yok/);
});

test("run içine gömülen github.event ve inputs ifadeleri yakalanır", () => {
  const source = workflow([
    "  build:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 10",
    "    steps:",
    "      - run: echo ${{ github.event.pull_request.title }}",
    "      - run: |",
    "          echo ${{ github.head_ref }}",
    "          echo ${{ inputs.ad }}",
  ]);
  const problems = auditWorkflow("a.yml", source).filter((problem) => /gömülmüş/.test(problem));
  assert.equal(problems.length, 3);
});

test("runner ve hashFiles gibi güvenli ifadeler serbesttir", () => {
  const source = workflow([
    "  build:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 10",
    "    steps:",
    "      - run: echo ${{ runner.os }}",
    "      - run: echo ${{ hashFiles('package-lock.json') }}",
  ]);
  assert.deepEqual(auditWorkflow("a.yml", source), []);
});

test("collectRunLines blok ve tek satır run değerlerini satır numarasıyla verir", () => {
  const source = workflow([
    "  build:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 10",
    "    steps:",
    "      - run: echo tek",
    "      - name: Blok",
    "        run: |",
    "          echo bir",
    "          echo iki",
    "      - run: echo son",
  ]);
  const runs = collectRunLines(source);
  assert.deepEqual(runs.map((run) => run.text.trim()), ["echo tek", "echo bir", "echo iki", "echo son"]);
  assert.ok(runs.every((run) => run.line > 0));
});

test("collectJobs işleri ve gövdelerini ayırır", () => {
  const source = workflow([
    "  web:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - run: echo web",
    "  rust:",
    "    runs-on: windows-latest",
    "    steps:",
    "      - run: echo rust",
  ]);
  const jobs = collectJobs(source);
  assert.deepEqual(jobs.map((job) => job.name), ["web", "rust"]);
  assert.match(jobs[0].body, /echo web/);
  assert.doesNotMatch(jobs[0].body, /echo rust/);
});

test("verify.yml'de eksik kapı ve çağırmayan yayın akışı bulgu üretir", () => {
  const report = auditRepo({
    "verify.yml": workflow([
      "  web:",
      "    runs-on: ubuntu-latest",
      "    timeout-minutes: 10",
      "    steps:",
      "      - run: npm run verify",
    ]),
    "release.yml": workflow(["  gate:", "    uses: ./.github/workflows/other.yml"]),
    "pages.yml": workflow(["  gate:", "    uses: ./.github/workflows/verify.yml"]),
  });
  assert.equal(report.ok, false);
  for (const gate of REQUIRED_GATES.filter((gate) => gate !== "npm run verify")) {
    assert.ok(report.problems.some((problem) => problem.includes(gate)), gate);
  }
  assert.ok(report.problems.some((problem) => /release\.yml: yayından önce verify\.yml çağrılmıyor/.test(problem)));
});

test("depodaki gerçek iş akışları kapıdan geçer", () => {
  const dir = path.join(process.cwd(), ".github", "workflows");
  const workflows = Object.fromEntries(
    readdirSync(dir)
      .filter((name) => name.endsWith(".yml"))
      .map((name) => [name, readFileSync(path.join(dir, name), "utf8")]),
  );
  const report = auditRepo(workflows);
  assert.deepEqual(report.problems, []);
  for (const caller of REQUIRED_CALLERS) assert.ok(report.files.includes(caller));
  assert.ok(report.pinned >= 10, `SHA sabitli action sayısı düşük: ${report.pinned}`);
});
