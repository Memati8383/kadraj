import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * B/07: Tek cümlelik değer önerisi uygulamada ve sitede birebir aynı olmalı.
 * Kaynak: docs/konumlandirma.md
 */
const SENTENCE =
  "Metni yaz, gerisini Kadraj yerel olarak üretsin — dosyaların bilgisayarından";

test("değer önerisi uygulama ana ekranında var", () => {
  const source = readFileSync("studio/src/screens/Home.tsx", "utf8").replace(/\s+/g, " ");
  assert.ok(source.includes(SENTENCE), "Home.tsx değer cümlesini içermiyor");
});

test("değer önerisi tanıtım sitesinde var", () => {
  const source = readFileSync("site/index.html", "utf8").replace(/\s+/g, " ");
  assert.ok(source.includes(SENTENCE), "site/index.html değer cümlesini içermiyor");
});

test("konumlandırma dokümanı aynı cümleyi taşır", () => {
  const source = readFileSync("docs/konumlandirma.md", "utf8").replace(/\s+/g, " ");
  assert.ok(source.includes(SENTENCE), "konumlandirma.md değer cümlesini içermiyor");
});
