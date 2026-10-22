import { test } from "node:test";
import assert from "node:assert/strict";
import { createModalBackground } from "./modalBackground.ts";

const background = (initial: Record<string, string> = {}) => {
  const attributes = new Map(Object.entries(initial));
  return {
    hasAttribute: (name: string) => attributes.has(name),
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => { attributes.set(name, value); },
    removeAttribute: (name: string) => { attributes.delete(name); },
    toggleAttribute: (name: string, force: boolean) => {
      if (force) attributes.set(name, ""); else attributes.delete(name);
      return force;
    },
  };
};

for (const order of [[0, 1], [1, 0]]) {
  test(`iç içe modal kapanışı ${order.join("→")} inert bırakmaz`, () => {
    const root = background(); const acquire = createModalBackground();
    const releases = [acquire(root, true), acquire(root, true)];
    releases[order[0]](); assert.equal(root.hasAttribute("inert"), true);
    releases[order[1]](); assert.equal(root.hasAttribute("inert"), false);
    releases[0](); assert.equal(root.hasAttribute("inert"), false);
  });
}
test("önceden var olan inert ve aria-hidden değerleri korunur", () => {
  const root = background({ inert: "", "aria-hidden": "false" });
  createModalBackground()(root, true)();
  assert.equal(root.hasAttribute("inert"), true);
  assert.equal(root.getAttribute("aria-hidden"), "false");
});
test("inert desteği yoksa aria-hidden yalnızca son modalda kalkar", () => {
  const root = background(); const acquire = createModalBackground();
  const first = acquire(root, false), second = acquire(root, false);
  first(); assert.equal(root.getAttribute("aria-hidden"), "true");
  second(); assert.equal(root.getAttribute("aria-hidden"), null);
});
