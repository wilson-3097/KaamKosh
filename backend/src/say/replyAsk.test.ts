import assert from "node:assert/strict";
import { test } from "node:test";
import type { Line } from "@kaamkosh/shared/strings";
import type { Period } from "@kaamkosh/shared/types";
import * as r from "./replyAsk.ts";

const oct: Period = {
  from: "2026-10-01",
  to: "2026-10-31",
  label_hi: "अक्टूबर",
  label_en: "October",
};
const nov: Period = {
  from: "2026-11-01",
  to: "2026-11-30",
  label_hi: "नवंबर",
  label_en: "November",
};
const top: Line = { hi: "वायरिंग", en: "wiring" };

test("every Hindi line of the chat is Devanagari only: no Latin letter but digits (v2 rule 2)", () => {
  const lines: [string, Line][] = [
    ["r40", r.r40(oct, 5250, 7, 960)],
    ["r40 no parts", r.r40(oct, 5250, 7, null)],
    ["r41", r.r41(oct, 960, 7)],
    ["r42", r.r42(3800, 2)],
    ["r43", r.r43(oct, top, 2400, 1)],
    ["r44 months", r.r44(6, "month")],
    ["r44 weeks", r.r44(4, "week")],
    ["r45 money", r.r45("earned", nov, 6700, oct, 5250)],
    ["r45 jobs", r.r45("jobs", nov, 7, oct, 9)],
    ["r46 jobs", r.r46jobs(oct, 7)],
    ["r46 average", r.r46average(oct, 957)],
    ["r47", r.r47()],
    ["r48", r.r48()],
    ["r49", r.r49(oct)],
    ["r50 compare", r.r50(oct, "compare")],
    ["r50 average", r.r50(oct, "average")],
    ["open chat", r.openChatLine()],
  ];
  for (const [name, line] of lines) {
    assert.match(line.hi, /[\u0900-\u097F]/, name);
    assert.doesNotMatch(line.hi, /[A-Za-z]/, `${name}: ${line.hi}`);
    assert.ok(line.en.length > 0, name);
  }
});
