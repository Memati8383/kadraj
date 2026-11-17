/**
 * B/02 hata metni kapısı.
 *
 * Kurallar:
 * 1. Hata metni tek yerden gelir: `studio/src/lib/errors.ts`. Ekran kodunda
 *    `error.message` veya `instanceof Error ? … .message` tekrarı olamaz.
 * 2. Sessiz `catch {` bloğu ancak gerekçesi yazılıysa ya da kullanıcıya bir
 *    bildirim bırakıyorsa kabul edilir.
 * 3. "Okunamadı" gibi nedensiz genel metin doğrudan hata olarak gösterilemez.
 *
 * Kullanım: `node tools/error-copy-audit.mjs [--json <yol>]`
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = join(ROOT, "studio", "src");
/** Hata metnini üreten tek modül ve testleri muafiyetlidir. */
const EXEMPT = ["lib/errors.ts"];

const walk = (dir) => {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|mts)$/.test(entry)) out.push(full);
  }
  return out;
};

const lineOf = (code, index) => code.slice(0, index).split("\n").length;

/** Yorumları boşlukla maskeler; satır numaraları korunur, yorum içindeki kod sayılmaz. */
export const maskComments = (code) =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (line) => " ".repeat(line.length));

const GENERIC = [
  "Altyazı dosyası okunamadı.",
  "Bilinmeyen hata.",
  "Bir hata oluştu.",
  "Hata oluştu.",
  "İşlem başarısız.",
];

/** Tek bir dosyanın içeriğini denetler; bulgu listesi döndürür. */
export const auditSource = (file, code) => {
  const findings = [];
  const add = (rule, line, message) => findings.push({ file, line, rule, message });
  const masked = maskComments(code);

  const duplicated = /(\w+) instanceof Error \? \1\.message : String\(\1\)/g;
  for (const match of masked.matchAll(duplicated)) {
    add(
      "error-message-duplicate",
      lineOf(code, match.index),
      "Hata metni toMessage() ile üretilmeli; ham .message gösterilmez.",
    );
  }

  for (const match of masked.matchAll(/\b(?:error|reason)\.message\b/g)) {
    add(
      "raw-error-message",
      lineOf(code, match.index),
      "Ham hata metni ekrana basılmaz; toMessage()/describeError() kullan.",
    );
  }

  // Sessiz catch: gerekçe yorumu veya kullanıcıya bildirim yoksa bulgu.
  const catchIndex = code.indexOf("} catch {");
  for (let index = catchIndex; index !== -1; index = code.indexOf("} catch {", index + 1)) {
    const before = code.slice(0, index).split("\n");
    const previous = before[before.length - 2] ?? "";
    const body = code.slice(index, index + 400);
    const bodyLines = body.split("\n").slice(0, 4);
    const commented =
      /^\s*(\/\/|\/\*)/.test(previous) ||
      bodyLines.some((line) => /^\s*(\/\/|\/\*)/.test(line)) ||
      /\/\*[^*]+\*\//.test(bodyLines[0] ?? "");
    const surfaced = /set[A-Z]\w*\(|dispatch\(|throw |showPathError\(/.test(body);
    if (!commented && !surfaced) {
      add(
        "silent-catch",
        lineOf(code, index),
        "Sessiz catch gerekçesiz: ya kullanıcıya bildir ya da nedenini yorumla.",
      );
    }
  }

  const setter = /set\w*Error\(\s*["'`]([^"'`]+)["'`]\s*\)/g;
  for (const match of masked.matchAll(setter)) {
    if (GENERIC.includes(match[1])) {
      add(
        "generic-error-text",
        lineOf(code, match.index),
        `Nedensiz genel hata metni: "${match[1]}"`,
      );
    }
  }
  return findings;
};

/** Tüm arayüz kaynaklarını tarar. */
export const auditTree = (root = SRC) =>
  walk(root)
    .filter((file) => {
      const rel = relative(root, file).split(sep).join("/");
      if (rel.endsWith(".test.mts") || rel.endsWith(".test.ts")) return false;
      return !EXEMPT.some((skip) => rel.endsWith(skip));
    })
    .flatMap((file) => auditSource(relative(root, file).split(sep).join("/"), readFileSync(file, "utf8")));

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop());

if (isMain) {
  const findings = auditTree();
  const jsonAt = process.argv.includes("--json")
    ? process.argv[process.argv.indexOf("--json") + 1]
    : null;
  if (jsonAt) {
    writeFileSync(
      jsonAt,
      `${JSON.stringify({ checked: new Date().toISOString(), findings }, null, 2)}\n`,
      "utf8",
    );
  }
  if (findings.length === 0) {
    console.log("Hata metni kapısı temiz: 0 bulgu.");
  } else {
    for (const item of findings) {
      console.log(`${item.file}:${item.line}  [${item.rule}]  ${item.message}`);
    }
    console.log(`${findings.length} bulgu.`);
    process.exitCode = 1;
  }
}
