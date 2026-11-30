// kn, bn, ta, mr, te: draft, needs native review.
// Everything the screens show is made here, never in the frontend: money with Indian grouping, dates and times in
// both scripts, and the labels of a status, a payment and a stamp. The frontend only displays these.
import type { Line } from "@kaamkosh/shared/strings";
import type { JobStatus } from "@kaamkosh/shared/types";
import { MONTH_FULL_3, MONTH_SHORT_3, STATUS_3, type Tri, tri, WEEKDAY_3 } from "./say/lang3.ts";
import { addDays } from "./time.ts";

const w3 = (kn: string, bn: string, ta: string, mr: string, te: string): Tri => ({
  kn,
  bn,
  ta,
  mr,
  te,
});
const TODAY_3 = w3("ಇಂದು", "আজ", "இன்று", "आज", "ఈరోజు");
const TOMORROW_3 = w3("ನಾಳೆ", "কাল", "நாளை", "उद्या", "రేపు");
const YESTERDAY_3 = w3("ನಿನ್ನೆ", "গতকাল", "நேற்று", "काल", "నిన్న");

/** 16900 is "16,900", 1234567 is "12,34,567" (lakh grouping, as the designs draw it). */
export function grouped(n: number): string {
  const s = String(Math.abs(Math.round(n)));
  const head = s.slice(0, -3);
  const out = head ? `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${s.slice(-3)}` : s;
  return n < 0 ? `-${out}` : out;
}
/** "₹14,250". */
export const inr = (n: number): string => `${n < 0 ? "-" : ""}₹${grouped(Math.abs(n))}`;

const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD_HI = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MON_HI = ["जन", "फ़र", "मार्च", "अप्रै", "मई", "जून", "जुला", "अग", "सित", "अक्टू", "नवं", "दिस"];

const dayOf = (iso: string) => {
  const t = new Date(new Date(iso).getTime() + 330 * 60_000); // India time, no daylight saving
  return {
    ymd: t.toISOString().slice(0, 10),
    wd: t.getUTCDay(),
    m: t.getUTCMonth(),
    d: t.getUTCDate(),
    hm: t.toISOString().slice(11, 16),
  };
};
const dayParts = (ymd: string) => {
  const t = new Date(`${ymd}T00:00:00Z`);
  return { wd: t.getUTCDay(), m: t.getUTCMonth(), d: t.getUTCDate() };
};

/** "Sat, Nov 28" / "शनि, 28 नवं". */
export const dateLine = (ymd: string): Line => {
  const p = dayParts(ymd);
  return {
    en: `${WD_EN[p.wd]}, ${MON_EN[p.m]} ${p.d}`,
    hi: `${WD_HI[p.wd]}, ${p.d} ${MON_HI[p.m]}`,
    ...tri((l) => `${WEEKDAY_3[p.wd]?.[l]}, ${p.d} ${MONTH_SHORT_3[p.m]?.[l]}`),
  };
};
/** "Nov 28" / "28 नवं". */
export const shortDate = (ymd: string): Line => {
  const p = dayParts(ymd);
  return {
    en: `${MON_EN[p.m]} ${p.d}`,
    hi: `${p.d} ${MON_HI[p.m]}`,
    ...tri((l) => `${p.d} ${MONTH_SHORT_3[p.m]?.[l]}`),
  };
};
/** A day header: "Today · Sat, Nov 28", "Yesterday · Fri, Nov 27", else "Wed, Nov 25". */
export function dayHeader(ymd: string, today: string): Line {
  const d = dateLine(ymd);
  if (ymd === today)
    return { en: `Today · ${d.en}`, hi: `आज · ${d.hi}`, ...tri((l) => `${TODAY_3[l]} · ${d[l]}`) };
  if (ymd === addDays(today, -1))
    return {
      en: `Yesterday · ${d.en}`,
      hi: `कल · ${d.hi}`,
      ...tri((l) => `${YESTERDAY_3[l]} · ${d[l]}`),
    };
  return d;
}
/** The India day of a timestamp, "YYYY-MM-DD". */
export const dayKey = (iso: string): string => dayOf(iso).ymd;
/** The clock time of a timestamp on a 24 hour clock, India time: "09:15". */
export const clock = (iso: string): string => dayOf(iso).hm;

/** A due day for a row: "Today", "Tomorrow", a weekday within the week, else "Nov 26". Null with no due day. */
export function dueLine(due: string | null, today: string): Line | null {
  if (due === null) return null;
  if (due === today) return { en: "Today", hi: "आज", ...TODAY_3 };
  if (due === addDays(today, 1)) return { en: "Tomorrow", hi: "कल", ...TOMORROW_3 };
  if (due > today && due <= addDays(today, 6)) {
    const p = dayParts(due);
    return {
      en: WD_EN[p.wd] as string,
      hi: WD_HI[p.wd] as string,
      ...tri((l) => WEEKDAY_3[p.wd]?.[l] as string),
    };
  }
  return shortDate(due);
}

export const STATUS_LINE: Record<JobStatus, Line> = {
  new: { en: "New", hi: "नया", ...STATUS_3.new },
  in_progress: { en: "In progress", hi: "काम चालू", ...STATUS_3.in_progress },
  waiting_parts: { en: "Waiting for parts", hi: "parts का wait", ...STATUS_3.waiting_parts },
  completed: { en: "Completed", hi: "Complete", ...STATUS_3.completed },
};
export const PAYMENT_LINE = {
  received: { en: "Paid", hi: "मिले", ...w3("ಬಂದಿದೆ", "পাওয়া গেছে", "வந்தது", "मिळाले", "వచ్చింది") },
  pending: { en: "Pending", hi: "बाकी", ...w3("ಬಾಕಿ", "বাকি", "பாக்கி", "बाकी", "బాకీ") },
  partial: {
    en: "Part paid",
    hi: "कुछ मिले",
    ...w3("ಸ್ವಲ್ಪ ಬಂದಿದೆ", "কিছু পাওয়া গেছে", "கொஞ்சம் வந்தது", "थोडे मिळाले", "కొంత వచ్చింది"),
  },
} as const satisfies Record<string, Line>;

const MONTH_FULL_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTH_FULL_HI = [
  "जनवरी",
  "फ़रवरी",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितंबर",
  "अक्टूबर",
  "नवंबर",
  "दिसंबर",
];
const monthIndex = (ym: string) => Number(ym.slice(5, 7)) - 1;
/** "2026-10" as "October 2026" / "अक्टूबर 2026". */
export const monthLabel = (ym: string): Line => ({
  en: `${MONTH_FULL_EN[monthIndex(ym)]} ${ym.slice(0, 4)}`,
  hi: `${MONTH_FULL_HI[monthIndex(ym)]} ${ym.slice(0, 4)}`,
  ...tri((l) => `${MONTH_FULL_3[monthIndex(ym)]?.[l]} ${ym.slice(0, 4)}`),
});
/** "2026-10" as "Oct" / "अक्टू" for a chart's axis. */
export const monthShort = (ym: string): Line => ({
  en: MON_EN[monthIndex(ym)] as string,
  hi: MON_HI[monthIndex(ym)] as string,
  ...tri((l) => MONTH_SHORT_3[monthIndex(ym)]?.[l] as string),
});
/** "Nov 1 – 28, 2026" for the days of a month so far (from and to are "YYYY-MM-DD"). */
export function rangeLine(from: string, to: string): Line {
  const a = dayParts(from);
  const b = dayParts(to);
  const y = to.slice(0, 4);
  return {
    en: `${MON_EN[a.m]} ${a.d} – ${a.m === b.m ? "" : `${MON_EN[b.m]} `}${b.d}, ${y}`,
    hi: `${a.d} ${MON_HI[a.m]} – ${b.d} ${MON_HI[b.m]} ${y}`,
    ...tri((l) => `${a.d} ${MONTH_SHORT_3[a.m]?.[l]} – ${b.d} ${MONTH_SHORT_3[b.m]?.[l]} ${y}`),
  };
}
/** "21 jobs" / "1 job" and its Hindi. */
export const jobsLine = (n: number): Line => ({
  en: `${n} ${n === 1 ? "job" : "jobs"}`,
  hi: `${n} जॉब`,
  kn: `${n} job`,
  bn: `${n}টা job`,
  ta: `${n} job`,
  mr: `${n} जॉब`,
  te: `${n} జాబ్స్`,
});
