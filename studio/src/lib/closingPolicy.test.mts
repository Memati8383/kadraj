import assert from "node:assert/strict";
import test from "node:test";
import { evaluateCloseRequest } from "./closingPolicy.ts";

test("onBeforeClose yoksa kapanışa izin verir", async () => {
  assert.equal(await evaluateCloseRequest(), true);
});

test("onBeforeClose false dönerse kapanmaz", async () => {
  let closing = false;
  const allowed = await evaluateCloseRequest(() => {
    closing = false;
    return false;
  });
  assert.equal(allowed, false);
  assert.equal(closing, false);
});

test("onBeforeClose true dönerse kapanır", async () => {
  let closing = false;
  const allowed = await evaluateCloseRequest(() => {
    closing = true;
    return true;
  });
  assert.equal(allowed, true);
  assert.equal(closing, true);
});

test("onBeforeClose hata fırlatırsa panel açık kalır", async () => {
  const allowed = await evaluateCloseRequest(() => {
    throw new Error("iptal başarısız");
  });
  assert.equal(allowed, false);
});

test("onBeforeClose asenkron true yanıtı kapanışa izin verir", async () => {
  assert.equal(await evaluateCloseRequest(async () => true), true);
});

test("yalnızca açık true değeri kapanışa izin verir", async () => {
  const truthy = (() => 1) as unknown as () => boolean;
  assert.equal(await evaluateCloseRequest(truthy), false);
});
