// Replies 40 to 50 of design 4.5: the chat's answers (P1 item 11). Kept apart from reply.ts so the two merge
// easily. Hindi is in Devanagari (Appendix A); tests compare the English line. Numbers come only from the count.
// No template says that something "is not" so (design 6.7): data that is missing is unavailable, absent or
// insufficient.
import type { Line } from "@kaamkosh/shared/strings";
import type { Measure, Period } from "@kaamkosh/shared/types";

/** ₹ amounts with Indian grouping: 16900 is "16,900", 1234567 is "12,34,567". */
export function rupees(n: number): string {
  const s = String(Math.abs(Math.round(n)));
  const head = s.slice(0, -3);
  const grouped = head ? `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${s.slice(-3)}` : s;
  return `${n < 0 ? "-" : ""}₹${grouped}`;
}
const jobsEn = (n: number) => `${n} job${n === 1 ? "" : "s"}`;
/** A value of a measure: money, or a count of jobs. */
const valueHi = (m: Measure, v: number) => (m === "jobs" ? `${v} job` : rupees(v));
const valueEn = (m: Measure, v: number) => (m === "jobs" ? jobsEn(v) : rupees(v));

/** 40: earned, with the spending line when parts were bought. */
export function r40(p: Period, earned: number, n: number, spent: number | null): Line {
  const kept = spent === null ? null : earned - spent;
  return {
    hi:
      `${p.label_hi} में ${rupees(earned)} की कमाई, ${n} job।` +
      (spent === null ? "" : ` सामान पर ${rupees(spent)} खर्च, ${rupees(kept ?? 0)} बचे।`),
    en:
      `${p.label_en}: earned ${rupees(earned)} from ${jobsEn(n)}.` +
      (spent === null ? "" : ` Spent ${rupees(spent)} on parts, kept ${rupees(kept ?? 0)}.`),
  };
}
export const r41 = (p: Period, spent: number, n: number): Line => ({
  hi: `${p.label_hi} में सामान पर ${rupees(spent)} खर्च, ${n} job में।`,
  en: `${p.label_en}: spent ${rupees(spent)} on parts, across ${jobsEn(n)}.`,
});
export const r42 = (pending: number, n: number): Line => ({
  hi: `${rupees(pending)} बाकी है, ${n} job का।`,
  en: `${rupees(pending)} pending, on ${jobsEn(n)}.`,
});
export const r43 = (p: Period, top: Line, value: number, n: number): Line => ({
  hi: `${p.label_hi} में ${top.hi} से सबसे ज़्यादा: ${rupees(value)}, ${n} job।`,
  en: `${p.label_en}: most from ${top.en}, ${rupees(value)} from ${jobsEn(n)}.`,
});
export const r44 = (k: number, unit: "month" | "week"): Line => ({
  hi: `पिछले ${k} ${unit === "month" ? "महीने" : "हफ़्ते"} का हिसाब।`,
  en: `The last ${k} ${unit}${k === 1 ? "" : "s"}.`,
});
export function r45(
  m: Measure,
  now: Period,
  nowValue: number,
  before: Period,
  beforeValue: number,
): Line {
  const diff = Math.abs(nowValue - beforeValue);
  const more = nowValue >= beforeValue;
  return {
    hi: `${now.label_hi} में ${valueHi(m, nowValue)}, ${before.label_hi} में ${valueHi(m, beforeValue)}। ${valueHi(m, diff)} ${more ? "ज़्यादा" : "कम"}।`,
    en: `${now.label_en}: ${valueEn(m, nowValue)}. ${before.label_en}: ${valueEn(m, beforeValue)}. ${valueEn(m, diff)} ${more ? "more" : "less"}.`,
  };
}
export const r46jobs = (p: Period, n: number): Line => ({
  hi: `${p.label_hi} में ${n} job।`,
  en: `${p.label_en}: ${jobsEn(n)}.`,
});
export const r46average = (p: Period, avg: number): Line => ({
  hi: `${p.label_hi} में एक job का औसत ${rupees(avg)}।`,
  en: `${p.label_en}: ${rupees(avg)} a job on average.`,
});
export const r47 = (): Line => ({
  hi: "यह जानकारी अभी अनुपलब्ध है। ऐसे पूछिए: पिछले महीने कितना कमाया?",
  en: "That information is unavailable here. Try: how much did I earn last month?",
});
export const r48 = (): Line => ({
  hi: "यहाँ हिसाब पूछिए। काम लिखने के लिए Jobs पर बोलिए।",
  en: "Ask about your accounts here. To log work, speak on Jobs.",
});
export const r49 = (p: Period): Line => ({
  hi: `${p.label_hi} में रिकॉर्ड खाली है।`,
  en: `No records for ${p.label_en}.`,
});
export const r50 = (p: Period, what: "compare" | "average"): Line => ({
  hi: `${p.label_hi} में ${what === "compare" ? "तुलना" : "औसत"} के लिए रिकॉर्ड कम हैं।`,
  en: `${p.label_en}: too few records for ${what === "compare" ? "a comparison" : "an average"}.`,
});
/** On the Jobs mic, a Hisaab question opens the chat (card open_chat); the chat then speaks the answer. */
export const openChatLine = (): Line => ({
  hi: "हिसाब चैट में देखिए।",
  en: "Answering in the chat.",
});
