import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SHORTCUT_GROUPS, isSpaceActivationTarget, shouldHandleShortcut } from "./shortcuts.ts";

const base = {
  tag: "CANVAS",
  role: null,
  modalOpen: false,
  defaultPrevented: false,
};

test("modal açıkken editör kısayolu çalışmaz", () => {
  assert.equal(shouldHandleShortcut({ ...base, modalOpen: true }), false);
});

test("olay tüketilmişse kısayol çalışmaz", () => {
  assert.equal(shouldHandleShortcut({ ...base, defaultPrevented: true }), false);
});

test("metin alanlarında kısayol çalışmaz", () => {
  for (const tag of ["INPUT", "TEXTAREA", "SELECT"]) {
    assert.equal(shouldHandleShortcut({ ...base, tag }), false);
  }
});

test("contentEditable alanda kısayol çalışmaz", () => {
  assert.equal(shouldHandleShortcut({ ...base, contentEditable: true }), false);
});

test("boş alanda kısayol çalışır", () => {
  assert.equal(shouldHandleShortcut(base), true);
});

test("Space düğme ve sekmelerde etkinleştirme sayılır", () => {
  assert.equal(isSpaceActivationTarget({ tag: "BUTTON", role: null }), true);
  assert.equal(isSpaceActivationTarget({ tag: "A", role: null }), true);
  assert.equal(isSpaceActivationTarget({ tag: "DIV", role: "tab" }), true);
  assert.equal(isSpaceActivationTarget({ tag: "DIV", role: "button" }), true);
  assert.equal(isSpaceActivationTarget({ tag: "SUMMARY", role: null }), true);
});

test("Space tuvalde etkinleştirme sayılmaz", () => {
  assert.equal(isSpaceActivationTarget({ tag: "CANVAS", role: null }), false);
  assert.equal(isSpaceActivationTarget({ tag: "DIV", role: null }), false);
  assert.equal(isSpaceActivationTarget({ tag: "DIV", role: "presentation" }), false);
});

/**
 * Yardım tablosu ile gerçek tuş işleyicisi ayrışmasın: her satırın `hint`
 * metni işleyici kaynağında birebir bulunmak zorunda.
 */
const handlers = () =>
  [
    new URL("../screens/Editor.tsx", import.meta.url),
    new URL("../components/ui.tsx", import.meta.url),
  ]
    .map((url) => readFileSync(url, "utf8"))
    .join("\n");

test("yardım tablosundaki her kısayol kodda karşılık bulur", () => {
  const code = handlers();
  for (const group of SHORTCUT_GROUPS) {
    for (const entry of group.entries) {
      assert.ok(
        code.includes(entry.hint),
        `${group.id}: "${entry.description}" için işleyici yok (${entry.hint})`,
      );
    }
  }
});

test("yardım tablosu Türkçe ve eksiksiz", () => {
  assert.ok(SHORTCUT_GROUPS.length >= 3);
  const seen = new Set();
  for (const group of SHORTCUT_GROUPS) {
    assert.ok(group.id && group.title, "grup kimliği ve başlığı zorunlu");
    assert.ok(group.entries.length > 0, `${group.id} boş olamaz`);
    for (const entry of group.entries) {
      assert.ok(entry.keys.length > 0, "en az bir tuş gerekli");
      assert.ok(entry.description.length > 3);
      assert.ok(!entry.description.endsWith("."), "kısa açıklama noktasız olmalı");
      assert.ok(!seen.has(entry.description), `yinelenen açıklama: ${entry.description}`);
      seen.add(entry.description);
    }
  }
});

test("yardımı açan tuş tabloda listelenir", () => {
  const help = SHORTCUT_GROUPS.find((group) => group.id === "yardim");
  assert.ok(help);
  assert.ok(help.entries.some((entry) => entry.keys.includes("?")));
});
