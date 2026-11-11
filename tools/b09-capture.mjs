/**
 * B/09 kanıt üretimi: model doğrulama, duman testi ve hata taksonomisi.
 * Çıktılar UTF-8'dir; PowerShell yönlendirmesi UTF-16 yazdığı için betik
 * doğrudan Node ile yazar.
 *
 * Kullanım: node tools/b09-capture.mjs <ses-dosyası>
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const input = process.argv[2];
if (!input) {
  console.error("Kullanım: node tools/b09-capture.mjs <ses-dosyası>");
  process.exit(2);
}
const dir = "docs/kanit/B09";
mkdirSync(dir, { recursive: true });

const run = (args) => {
  const result = spawnSync(process.execPath, ["tools/whisper.mjs", ...args], {
    encoding: "utf8",
  });
  return { code: result.status, stdout: (result.stdout ?? "").trim() };
};

const write = (name, value) =>
  writeFileSync(`${dir}/${name}`, `${JSON.stringify(value, null, 2)}\n`, "utf8");

const verify = run(["verify", "--model", "tiny"]);
write("model-tiny-verify.json", JSON.parse(verify.stdout));

const transcribe = run([
  "transcribe",
  "--input",
  input,
  "--model",
  "tiny",
  "--language",
  "en",
]);
write("model-tiny-transcript.json", JSON.parse(transcribe.stdout));

const missing = run([
  "transcribe",
  "--input",
  input,
  "--model",
  "small",
  "--language",
  "en",
]);
write("error-model-missing.json", { ...JSON.parse(missing.stdout), exitCode: missing.code });

const badLanguage = run([
  "transcribe",
  "--input",
  input,
  "--model",
  "tiny",
  "--language",
  "t1",
]);
write("error-language.json", {
  ...JSON.parse(badLanguage.stdout),
  exitCode: badLanguage.code,
});

console.log(
  JSON.stringify(
    {
      verify: JSON.parse(verify.stdout).ok,
      tokens: JSON.parse(transcribe.stdout).captions?.length ?? 0,
      missingExit: missing.code,
      languageExit: badLanguage.code,
    },
    null,
    2,
  ),
);
