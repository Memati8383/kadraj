import assert from "node:assert/strict";
import test from "node:test";
import { auditSource } from "./error-copy-audit.mjs";

const rules = (code) => auditSource("ornek.tsx", code).map((item) => item.rule);

test("ham .message gösterimi yakalanır", () => {
  assert.deepEqual(rules(`setError(error.message);`), ["raw-error-message"]);
});

test("kopyalanmış hata metni yardımcısı yakalanır", () => {
  const code = `const errorText = (error: unknown) =>\n  error instanceof Error ? error.message : String(error);\n`;
  assert.deepEqual(rules(code), ["error-message-duplicate", "raw-error-message"]);
});

test("toMessage kullanımı temiz geçer", () => {
  const code = `try {\n  await api.save();\n} catch (error) {\n  setError(toMessage(error));\n}\n`;
  assert.deepEqual(rules(code), []);
});

test("gerekçesiz sessiz catch bulgu verir", () => {
  const code = `try {\n  await api.save();\n} catch {\n  return false;\n}\n`;
  assert.deepEqual(rules(code), ["silent-catch"]);
});

test("yorumlu sessiz catch kabul edilir", () => {
  const code = `try {\n  return localStorage.getItem("x");\n// Depolama kapalıysa varsayılan kullanılır.\n} catch {\n  return null;\n}\n`;
  assert.deepEqual(rules(code), []);
});

test("kullanıcıya bildirim bırakan catch kabul edilir", () => {
  const code = `try {\n  await api.save();\n} catch {\n  dispatch({ type: "note", message: "Kaydedilemedi." });\n}\n`;
  assert.deepEqual(rules(code), []);
});

test("nedensiz genel hata metni yakalanır", () => {
  assert.deepEqual(rules(`setError("Bir hata oluştu.");`), ["generic-error-text"]);
});

test("yanlış pozitif: yorum satırındaki .message bulgu değil", () => {
  const code = `/** errors.ts error.message kullanır. */\nsetError(toMessage(error));\n`;
  assert.deepEqual(rules(code), []);
});
