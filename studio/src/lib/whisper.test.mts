import assert from "node:assert/strict";
import test from "node:test";
import type { StudioCaption, StudioClip } from "../../../src/videos/studio/types.ts";
import {
  captionsFromTranscripts,
  groupCaptionTokens,
  sortCaptions,
} from "./whisper.ts";

const clip = (partial: Partial<StudioClip>): StudioClip => ({
  id: "vo-1",
  src: "studio/demo/audio/vo.wav",
  startFrame: 0,
  volume: 1,
  ...partial,
});

const caption = (
  text: string,
  startMs: number,
  endMs: number,
  extra: Partial<StudioCaption> = {},
): StudioCaption => ({
  text,
  startMs,
  endMs,
  timestampMs: startMs,
  confidence: 0.9,
  ...extra,
});

test("transkript kare hızına göre zaman çizelgesine kaydırılır", () => {
  const result = captionsFromTranscripts(
    [[caption("Merhaba", 0, 1000)]],
    [clip({ startFrame: 60 })],
    30,
  );
  assert.equal(result.length, 1);
  assert.equal(result[0]?.startMs, 2000);
  assert.equal(result[0]?.endMs, 3000);
});

test("trimStart kaynak zamanından düşülür", () => {
  const result = captionsFromTranscripts(
    [[caption("Kırpılmış", 1000, 2000)]],
    [clip({ startFrame: 60, trimStart: 30 })],
    30,
  );
  assert.equal(result[0]?.startMs, 2000);
  assert.equal(result[0]?.endMs, 3000);
});

test("trimStart öncesi satırlar atılır", () => {
  const result = captionsFromTranscripts(
    [[caption("Önce", 0, 500)]],
    [clip({ trimStart: 30 })],
    30,
  );
  assert.deepEqual(result, []);
});

test("playFrames dışına taşan satır kırpılır", () => {
  const result = captionsFromTranscripts(
    [[caption("Uzun", 500, 1500)]],
    [clip({ playFrames: 30 })],
    30,
  );
  assert.equal(result[0]?.startMs, 500);
  assert.equal(result[0]?.endMs, 1000);
});

test("birden çok klip sıralanır ve kimlik alanları korunur", () => {
  const result = captionsFromTranscripts(
    [
      [caption("İkinci", 0, 1000, { confidence: 0.4, timestampMs: 0 })],
      [caption("Birinci", 1000, 2000, { confidence: null, timestampMs: null })],
    ],
    [clip({ id: "vo-1", startFrame: 60 }), clip({ id: "vo-2", startFrame: 0 })],
    30,
  );
  assert.deepEqual(
    result.map((entry) => entry.text),
    ["Birinci", "İkinci"],
  );
  assert.equal(result[0]?.confidence, null);
  assert.equal(result[1]?.confidence, 0.4);
  assert.equal(result[1]?.timestampMs, 2000);
});

test("kelime token'ları noktalama ile okunabilir satıra birleşir", () => {
  const grouped = groupCaptionTokens([
    caption(" Er", 0, 140, { confidence: 0.2 }),
    caption("lik", 140, 300, { confidence: 0.6 }),
    caption(",", 300, 340, { confidence: 0.4 }),
    caption(" Android", 340, 900, { confidence: 1 }),
  ]);
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0]?.text, "Erlik, Android");
  assert.equal(grouped[0]?.startMs, 0);
  assert.equal(grouped[0]?.endMs, 900);
  assert.ok((grouped[0]?.confidence ?? 0) > 0);
});

test("cümle sonunda ve uzun boşlukta yeni satır açılır", () => {
  const grouped = groupCaptionTokens([
    caption("Merhaba", 0, 400),
    caption(" dünya", 400, 800),
    caption(".", 800, 900),
    caption(" Yeni", 2500, 2900),
  ]);
  assert.deepEqual(
    grouped.map((entry) => entry.text),
    ["Merhaba dünya.", "Yeni"],
  );
});

test("uzun satır karakter sınırında bölünür", () => {
  const grouped = groupCaptionTokens(
    Array.from({ length: 8 }, (_, index) =>
      caption(` kelime${index}`, index * 200, index * 200 + 180),
    ),
  );
  assert.ok(grouped.length > 1);
  grouped.forEach((entry) => {
    assert.ok(entry.text.length <= 50);
  });
});

test("sortCaptions boş listeyi ve eşit başlangıçları güvenle sıralar", () => {
  const sorted = sortCaptions([
    caption("b", 100, 400),
    caption("a", 100, 200),
  ]);
  assert.deepEqual(
    sorted.map((entry) => entry.text),
    ["a", "b"],
  );
});
