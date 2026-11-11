import { readFileSync, writeFileSync } from "node:fs";
import { groupCaptionTokens } from "../studio/src/lib/whisper.ts";
import { parseSubtitles, toSrt, toVtt } from "../studio/src/lib/subtitles.ts";

const tokens = JSON.parse(
  readFileSync("docs/kanit/B09/model-tiny-transcript.json", "utf8"),
).captions;
const lines = groupCaptionTokens(tokens);
const srt = toSrt(lines);
const vtt = toVtt(lines);
const srtBack = parseSubtitles(srt, "srt");
const vttBack = parseSubtitles(vtt, "vtt");
const same = (a, b) =>
  a.length === b.length &&
  a.every((item, index) => item.text === b[index].text &&
    item.startMs === b[index].startMs && item.endMs === b[index].endMs);

const report = {
  source: "docs/kanit/B09/model-tiny-transcript.json",
  tokens: tokens.length,
  lines: lines.map(({ text, startMs, endMs, confidence }) => ({
    text, startMs, endMs, confidence,
  })),
  roundTrip: {
    srtCues: srtBack.length,
    vttCues: vttBack.length,
    srtIdentical: same(lines, srtBack),
    vttIdentical: same(lines, vttBack),
  },
  srt,
  vtt,
};
writeFileSync("docs/kanit/B09/subtitle-roundtrip.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ tokens: tokens.length, lines: lines.length, roundTrip: report.roundTrip }, null, 2));
