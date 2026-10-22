import assert from "node:assert/strict";
import test from "node:test";
import type { StudioCaption } from "../../../src/videos/studio/types";
import {
  MAX_SUBTITLE_CUES,
  SubtitleError,
  detectFormat,
  parseSubtitles,
  toSrt,
  toVtt,
} from "./subtitles.ts";

const caption = (text: string, startMs: number, endMs: number): StudioCaption => ({
  text,
  startMs,
  endMs,
  timestampMs: null,
  confidence: null,
});

const SAMPLE = [
  caption("Merhaba, bugün Kadraj'ı açıyoruz.", 1000, 3500),
  caption("Önce seslendirmeyi ekle.", 4000, 6200),
  caption("Sonra altyazıyı düzenle.\nİki satır olabilir.", 7000, 9500),
];

test("SRT okuma: BOM, CRLF ve sıra numarası", () => {
  const input =
    "\uFEFF1\r\n00:00:01,000 --> 00:00:03,500\r\nMerhaba\r\n\r\n" +
    "2\r\n00:00:04,000 --> 00:00:06,200\r\nDünya\r\n";
  const captions = parseSubtitles(input, "srt");
  assert.deepEqual(
    captions.map((entry) => [entry.text, entry.startMs, entry.endMs]),
    [
      ["Merhaba", 1000, 3500],
      ["Dünya", 4000, 6200],
    ],
  );
});

test("VTT okuma: başlık, NOTE ve STYLE atlanır", () => {
  const input = [
    "WEBVTT",
    "",
    "NOTE bu bir yorum",
    "ikinci satır",
    "",
    "STYLE",
    "::cue { color: lime }",
    "",
    "00:01.000 --> 00:02.000",
    "kısa biçim",
  ].join("\n");
  const captions = parseSubtitles(input, "vtt");
  assert.equal(captions.length, 1);
  assert.equal(captions[0].text, "kısa biçim");
  assert.equal(captions[0].startMs, 1000);
});

test("SRT gidiş-dönüş: metin ve milisaniye kayıpsız", () => {
  const parsed = parseSubtitles(toSrt(SAMPLE), "srt");
  assert.deepEqual(
    parsed.map(({ text, startMs, endMs }) => ({ text, startMs, endMs })),
    SAMPLE.map(({ text, startMs, endMs }) => ({ text, startMs, endMs })),
  );
});

test("VTT gidiş-dönüş: kaçışlanan karakterler korunur", () => {
  const tricky = [caption("a < b & c > d", 0, 900)];
  const parsed = parseSubtitles(toVtt(tricky), "vtt");
  assert.equal(parsed[0].text, "a < b & c > d");
});

test("bitiş başlangıçtan önceyse satır numarasıyla hata verir", () => {
  const input = "1\n00:00:05,000 --> 00:00:03,000\nTers\n";
  assert.throws(
    () => parseSubtitles(input, "srt"),
    (error) => {
      assert.ok(error instanceof SubtitleError);
      assert.match(error.message, /Bitiş zamanı/);
      assert.equal(error.line, 2);
      return true;
    },
  );
});

test("zaman kodu olmayan metin sessizce atlanmaz", () => {
  assert.throws(
    () => parseSubtitles("1\nMerhaba\n", "srt"),
    /Zaman kodu olmayan metin/,
  );
});

test("VTT başlığı yoksa açık hata verir", () => {
  assert.throws(
    () => parseSubtitles("00:00:01.000 --> 00:00:02.000\nMetin\n", "vtt"),
    /WEBVTT başlığıyla başlamıyor/,
  );
});

test("boş dosya ve yalnızca boş cue'lar hata verir", () => {
  assert.throws(() => parseSubtitles("   \n", "srt"), /Dosya boş/);
  assert.throws(
    () => parseSubtitles("1\n00:00:01,000 --> 00:00:02,000\n\n", "srt"),
    /metin içeren zaman kodlu altyazı bulunamadı/,
  );
});

test("cue sınırı aşılırsa durur", () => {
  const cues = Array.from({ length: MAX_SUBTITLE_CUES + 1 }, (_, index) => {
    const start = index * 10;
    const stamp = (value: number) =>
      `00:00:${String(Math.floor(value / 1000) % 60).padStart(2, "0")},${String(value % 1000).padStart(3, "0")}`;
    return `${index + 1}\n${stamp(start)} --> ${stamp(start + 5)}\nsatır ${index}`;
  }).join("\n\n");
  assert.throws(() => parseSubtitles(cues, "srt"), /sınırını aşıyor/);
});

test("biçim dosya adından veya başlıktan seçilir", () => {
  assert.equal(detectFormat("altyazı.VTT", ""), "vtt");
  assert.equal(detectFormat("altyazı.srt", "WEBVTT\n\n"), "vtt");
  assert.equal(detectFormat("altyazı.txt", "1\n"), "srt");
});
