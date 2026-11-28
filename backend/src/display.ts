// Everything the screens show is made here, never in the frontend: money with Indian grouping, dates and times in
// both scripts, and the labels of a status, a payment and a stamp. The frontend only displays these.
import type { Line } from "@kaamkosh/shared/strings";
import type { JobStatus } from "@kaamkosh/shared/types";
import { addDays } from "./time.ts";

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
  };
};
/** "Nov 28" / "28 नवं". */
export const shortDate = (ymd: string): Line => {
  const p = dayParts(ymd);
  return { en: `${MON_EN[p.m]} ${p.d}`, hi: `${p.d} ${MON_HI[p.m]}` };
};
/** A day header: "Today · Sat, Nov 28", "Yesterday · Fri, Nov 27", else "Wed, Nov 25". */
export function dayHeader(ymd: string, today: string): Line {
  const d = dateLine(ymd);
  if (ymd === today) return { en: `Today · ${d.en}`, hi: `आज · ${d.hi}` };
  if (ymd === addDays(today, -1)) return { en: `Yesterday · ${d.en}`, hi: `कल · ${d.hi}` };
  return d;
}
/** The India day of a timestamp, "YYYY-MM-DD". */
export const dayKey = (iso: string): string => dayOf(iso).ymd;
/** The clock time of a timestamp on a 24 hour clock, India time: "09:15". */
export const clock = (iso: string): string => dayOf(iso).hm;

/** A due day for a row: "Today", "Tomorrow", a weekday within the week, else "Nov 26". Null with no due day. */
export function dueLine(due: string | null, today: string): Line | null {
  if (due === null) return null;
  if (due === today) return { en: "Today", hi: "आज" };
  if (due === addDays(today, 1)) return { en: "Tomorrow", hi: "कल" };
  if (due > today && due <= addDays(today, 6)) {
    const p = dayParts(due);
    return { en: WD_EN[p.wd] as string, hi: WD_HI[p.wd] as string };
  }
  return shortDate(due);
}

export const STATUS_LINE: Record<JobStatus, Line> = {
  new: { en: "New", hi: "नया" },
  in_progress: { en: "In progress", hi: "काम चालू" },
  waiting_parts: { en: "Waiting for parts", hi: "parts का wait" },
  completed: { en: "Completed", hi: "Complete" },
};
export const PAYMENT_LINE = {
  received: { en: "Paid", hi: "मिले" },
  pending: { en: "Pending", hi: "बाकी" },
  partial: { en: "Part paid", hi: "कुछ मिले" },
} as const satisfies Record<string, Line>;
