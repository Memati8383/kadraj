import assert from "node:assert/strict";
import { test } from "node:test";

import { editDistance, normalizeWords, numberToWords, wordErrorRate } from "./wer.mjs";

test("normalizeWords noktalama ve büyük harfi atar", () => {
  assert.deepEqual(normalizeWords("Kadraj, turns a FOLDER!", "en"), [
    "kadraj",
    "turns",
    "a",
    "folder",
  ]);
});

test("normalizeWords Türkçe küçük harfe çevirir", () => {
  assert.deepEqual(normalizeWords("İKİ IŞIK", "tr"), ["iki", "ışık"]);
});

test("numberToWords 0-99 aralığını kelimeye çevirir", () => {
  assert.equal(numberToWords(0), "zero");
  assert.equal(numberToWords(7), "seven");
  assert.equal(numberToWords(16), "sixteen");
  assert.equal(numberToWords(20), "twenty");
  assert.equal(numberToWords(42), "forty two");
  assert.equal(numberToWords(100), null);
  assert.equal(numberToWords("x"), null);
});

test("normalizeWords sayıyı kelimeye açar", () => {
  assert.deepEqual(normalizeWords("3 clips, 16 LUFS", "en"), [
    "three",
    "clips",
    "sixteen",
    "lufs",
  ]);
});

test("normalizeWords eksi işaretini 'minus' sayar", () => {
  assert.deepEqual(normalizeWords("-16 dB", "en"), ["minus", "sixteen", "db"]);
});

test("sayı ve kelime yazımı aynı kabul edilir", () => {
  const score = wordErrorRate("minus sixteen loudness units", "-16 loudness units", "en");
  assert.equal(score.wer, 0);
});

test("editDistance özdeş dizilerde sıfırdır", () => {
  assert.equal(editDistance(["a", "b"], ["a", "b"]), 0);
});

test("editDistance yerine koyma, silme ve eklemeyi sayar", () => {
  assert.equal(editDistance(["a", "b", "c"], ["a", "x", "c"]), 1);
  assert.equal(editDistance(["a", "b", "c"], ["a", "c"]), 1);
  assert.equal(editDistance(["a", "c"], ["a", "b", "c"]), 1);
  assert.equal(editDistance([], ["a", "b"]), 2);
});

test("wordErrorRate birebir metinde sıfır verir", () => {
  assert.deepEqual(wordErrorRate("Merhaba dünya", "merhaba DÜNYA."), {
    wer: 0,
    referenceWords: 2,
    actualWords: 2,
  });
});

test("wordErrorRate bir hatalı kelimeyi 1/N olarak raporlar", () => {
  const score = wordErrorRate("one two three four", "one two three for", "en");
  assert.equal(score.wer, 0.25);
  assert.equal(score.referenceWords, 4);
});

test("wordErrorRate ekleme ve silmeyi de hataya sayar", () => {
  assert.equal(wordErrorRate("a b", "a b c", "en").wer, 0.5);
  assert.equal(wordErrorRate("a b c", "a b", "en").wer, 1 / 3);
});

test("wordErrorRate boş referansta null döner", () => {
  assert.equal(wordErrorRate("", "bir şey"), null);
  assert.equal(wordErrorRate("...", "bir şey"), null);
});
