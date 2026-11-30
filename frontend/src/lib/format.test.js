import { describe, expect, it } from "vitest";
import {
  ago,
  chartMonth,
  clock24,
  countdown,
  dateLabel,
  dateTime,
  dayHeader,
  dayLabel,
  dueInline,
  dueLabel,
  dueText,
  groupMobile,
  initial,
  istDay,
  jobsCount,
  money,
  moneyJobs,
  monthDay,
  monthYear,
  monthYearLocal,
  monthYearLong,
  phoneLabel,
  plateLabel,
  rangeLabel,
  timeLabel,
  visitOrdinal,
  weekdayDate,
  weekdayDateShort,
  whenShort,
} from "./format.js";

describe("format", () => {
  it("writes rupees with a thousands comma", () => {
    expect(money(1500)).toBe("₹1,500");
    expect(money(450)).toBe("₹450");
    expect(money(0)).toBe("₹0");
    expect(money(125000)).toBe("₹1,25,000");
    expect(money(161300)).toBe("₹1,61,300");
    expect(money(100000)).toBe("₹1,00,000");
    expect(money(14250)).toBe("₹14,250");
  });

  it("reads the day in India time", () => {
    // 20:00 UTC on the 27th is 01:30 on the 28th in India.
    expect(istDay("2026-11-27T20:00:00.000Z")).toBe("2026-11-28");
    expect(istDay("2026-11-27T10:00:00.000Z")).toBe("2026-11-27");
  });

  it("labels days in both languages", () => {
    const now = new Date("2026-11-28T06:00:00.000Z");
    expect(dayLabel("hi", "2026-11-28T03:00:00.000Z", now)).toBe("आज");
    expect(dayLabel("en", "2026-11-27T03:00:00.000Z", now)).toBe("Yesterday");
    expect(dayLabel("hi", "2026-11-24T03:00:00.000Z", now)).toBe("मंगल, 24 नवंबर");
    expect(dateLabel("en", "2026-11-24")).toBe("Tue, 24 Nov");
    expect(dueLabel("en", "2026-11-29", now)).toBe("Tomorrow");
    expect(dueLabel("hi", "2026-11-29", now)).toBe("कल");
  });

  it("writes the clock without a suffix", () => {
    expect(timeLabel("2026-11-28T06:10:00.000Z")).toBe("11:40");
    expect(timeLabel("2026-11-28T10:40:00.000Z")).toBe("4:10");
  });

  it("counts down", () => {
    expect(countdown(18)).toBe("0:18");
    expect(countdown(25)).toBe("0:25");
  });

  it("picks the avatar letter", () => {
    expect(initial("राजू")).toBe("रा");
    expect(initial("मीना")).toBe("मी");
    expect(initial("इमरान")).toBe("इ");
    expect(initial("Raju")).toBe("R");
  });
});

describe("format: the redesign's formats", () => {
  const now = new Date("2026-11-28T06:30:00.000Z"); // Sat 28 Nov 2026, 12:00 in India
  const at = "2026-11-28T06:10:00.000Z"; // 11:40 in India

  it("writes the clock in 24 hours", () => {
    expect(clock24(at)).toBe("11:40");
    expect(clock24("2026-11-28T10:35:00.000Z")).toBe("16:05");
  });

  it("writes weekday dates in both languages", () => {
    expect(weekdayDate("en", at)).toBe("Sat, Nov 28");
    expect(weekdayDate("hi", at)).toBe("शनि, 28 नवंबर");
    expect(dateTime("en", at)).toBe("Sat, Nov 28 · 11:40");
    expect(dateTime("hi", at)).toBe("शनि, 28 नवंबर · 11:40");
    expect(dateTime("en", at, { joiner: ", " })).toBe("Sat, Nov 28, 11:40");
    expect(dateTime("hi", at, { joiner: ", " })).toBe("शनि, 28 नवंबर, 11:40");
  });

  it("heads a day", () => {
    expect(dayHeader("en", at, now)).toBe("Today · Sat, Nov 28");
    expect(dayHeader("hi", at, now)).toBe("आज · शनि, 28 नवंबर");
    expect(dayHeader("en", "2026-11-27T06:00:00.000Z", now)).toBe("Yesterday · Fri, Nov 27");
    expect(dayHeader("hi", "2026-11-27T06:00:00.000Z", now)).toBe("कल · शुक्र, 27 नवंबर");
    expect(dayHeader("en", "2026-11-25T06:00:00.000Z", now)).toBe("Wed, Nov 25");
  });

  it("writes month and day, long and short", () => {
    expect(monthDay("en", "2026-11-27")).toBe("Nov 27");
    expect(monthDay("hi", "2026-11-27")).toBe("27 नवंबर");
    expect(monthDay("hi", "2026-11-27", { short: true })).toBe("27 नवं");
  });

  it("writes a short time: the clock today, the weekday and clock before", () => {
    expect(whenShort("en", at, now)).toBe("11:40");
    expect(whenShort("en", "2026-11-27T10:35:00.000Z", now)).toBe("Fri 16:05");
    expect(whenShort("hi", "2026-11-27T10:35:00.000Z", now)).toBe("शुक्र 16:05");
  });

  it("writes month and year in Latin letters in both languages", () => {
    expect(monthYear("en", "2026-08-14")).toBe("Aug 2026");
    expect(monthYear("hi", "2026-08-14")).toBe("Aug 2026");
    expect(monthYearLocal("hi", "2026-11-14")).toBe("नवंबर 2026");
    expect(monthYearLocal("hi", "2026-11-14", { short: true })).toBe("नवं 2026");
    expect(monthYearLocal("en", "2026-06-01")).toBe("Jun 2026");
  });

  it("writes a range of days", () => {
    expect(rangeLabel("en", "2026-11-01", "2026-11-28")).toBe("Nov 1 – 28, 2026");
    expect(rangeLabel("hi", "2026-11-01", "2026-11-28")).toBe("1 – 28 नवंबर 2026");
    expect(rangeLabel("en", "2026-10-28", "2026-11-27")).toBe("Oct 28 – Nov 27, 2026");
    expect(rangeLabel("hi", "2026-10-28", "2026-11-27")).toBe("28 अक्टूबर – 27 नवंबर 2026");
    const bare = { year: false };
    expect(rangeLabel("en", "2026-10-01", "2026-10-31", bare)).toBe("Oct 1 – 31");
    expect(rangeLabel("en", "2026-06-01", "2026-11-28", bare)).toBe("Jun 1 – Nov 28");
    expect(rangeLabel("hi", "2026-10-01", "2026-10-31", bare)).toBe("1 – 31 अक्टूबर");
    expect(rangeLabel("hi", "2026-06-01", "2026-11-28", bare)).toBe("1 जून – 28 नवंबर");
    expect(rangeLabel("en", "2025-10-28", "2026-01-03", bare)).toBe("Oct 28, 2025 – Jan 3, 2026");
  });

  it("names a month for a chart", () => {
    expect(chartMonth("en", "2026-06", "long")).toBe("Jun");
    expect(chartMonth("hi", "2026-06", "long")).toBe("जून");
    expect(chartMonth("hi", "2026-09", "short")).toBe("सितं");
    expect(chartMonth("hi", "2026-11", "short")).toBe("नवं");
    expect(chartMonth("hi", "2026-11", "long")).toBe("नवंबर");
  });

  it("says when a job is due", () => {
    expect(dueText("en", "2026-11-28", now)).toBe("Today");
    expect(dueText("en", "2026-11-29", now)).toBe("Tomorrow");
    expect(dueText("en", "2026-11-30", now)).toBe("Mon");
    expect(dueText("en", "2026-11-26", now)).toBe("Nov 26");
    expect(dueText("en", "2026-11-28", now, { phrase: true })).toBe("Due today");
    expect(dueText("en", "2026-11-29", now, { phrase: true })).toBe("Due tomorrow");
    expect(dueText("en", "2026-11-30", now, { phrase: true })).toBe("Due Mon");
    expect(dueText("en", "2026-11-26", now, { phrase: true })).toBe("Due Nov 26");
    expect(dueText("hi", "2026-11-28", now)).toBe("आज");
    expect(dueText("hi", "2026-11-29", now)).toBe("कल");
    expect(dueText("hi", "2026-11-28", now, { phrase: true })).toBe("आज तक");
    expect(dueText("hi", "2026-11-29", now, { phrase: true })).toBe("कल तक");
    expect(dueText("hi", "2026-11-30", now, { phrase: true })).toBe("सोम तक");
    expect(dueText("hi", "2026-11-26", now, { phrase: true })).toBe("26 नवंबर तक");
  });

  it("says how long ago", () => {
    expect(ago("en", "2026-11-28T06:28:00.000Z", now)).toBe("2 min ago");
    expect(ago("en", "2026-11-28T05:20:00.000Z", now)).toBe("1 hr ago");
    expect(ago("hi", "2026-11-28T06:28:00.000Z", now)).toBe("2 मिनट पहले");
    expect(ago("hi", "2026-11-28T05:20:00.000Z", now)).toBe("1 घंटा पहले");
  });

  it("counts jobs and money", () => {
    expect(jobsCount("en", 1)).toBe("1 job");
    expect(jobsCount("en", 2)).toBe("2 jobs");
    expect(jobsCount("hi", 2)).toBe("2 job");
    expect(moneyJobs("en", 1450, 2)).toBe("₹1,450 · 2 jobs");
    expect(moneyJobs("hi", 1450, 2)).toBe("₹1,450 · 2 job");
  });

  it("counts visits", () => {
    expect(visitOrdinal("en", 1)).toBe("1st visit");
    expect(visitOrdinal("en", 3)).toBe("3rd visit");
    expect(visitOrdinal("en", 11)).toBe("11th visit");
    expect(visitOrdinal("hi", 3)).toBe("तीसरी visit");
  });

  it("writes a phone number and a plate", () => {
    expect(phoneLabel("9000000001")).toBe("+91 90000 00001");
    expect(phoneLabel("+91 90000 00001")).toBe("+91 90000 00001");
    expect(phoneLabel("")).toBe("");
    expect(groupMobile("9000000001")).toBe("90000 00001");
    expect(plateLabel("1234")).toBe("···· 1234");
    expect(plateLabel(null)).toBe("");
  });

  it("writes the web artboards' short-month formats", () => {
    expect(weekdayDateShort("en", "2026-11-29")).toBe("Sun, Nov 29");
    expect(weekdayDateShort("hi", "2026-11-29")).toBe("रवि, 29 नवं");
    const now = "2026-11-28T10:00:00+05:30";
    expect(dueInline("en", "2026-11-26", now)).toBe("due Nov 26");
    expect(dueInline("hi", "2026-11-27", now)).toBe("27 नवं तक");
    expect(monthYearLong("en", "2026-11-28")).toBe("November 2026");
    expect(monthYearLong("hi", "2026-10-05")).toBe("अक्टूबर 2026");
  });
});

describe("format in Kannada, Bengali and Tamil", () => {
  const now = "2026-11-28T10:00:00+05:30";
  const LANGS = ["hi", "en", "kn", "bn", "ta", "mr", "te"];
  const calls = (lang) => [
    dateLabel(lang, "2026-11-24"),
    dayLabel(lang, "2026-11-24T03:00:00.000Z", new Date(now)),
    dayLabel(lang, "2026-11-28T03:00:00.000Z", new Date(now)),
    dueLabel(lang, "2026-11-29", new Date(now)),
    dueLabel(lang, "2026-11-20", new Date(now)),
    weekdayDate(lang, "2026-11-29"),
    weekdayDateShort(lang, "2026-11-29"),
    dayHeader(lang, "2026-11-24", now),
    monthDay(lang, "2026-11-24"),
    monthDay(lang, "2026-11-24", { short: true }),
    dateTime(lang, "2026-11-24T04:30:00.000Z"),
    whenShort(lang, "2026-11-24T04:30:00.000Z", now),
    monthYear(lang, "2026-11-28"),
    monthYearLong(lang, "2026-11-28"),
    rangeLabel(lang, "2026-11-01", "2026-11-28"),
    rangeLabel(lang, "2026-10-20", "2026-11-28"),
    chartMonth(lang, "2026-11", "long"),
    chartMonth(lang, "2026-11", "short"),
    dueText(lang, "2026-11-26", now),
    dueText(lang, "2026-11-26", now, { phrase: true }),
    dueInline(lang, "2026-11-26", now),
    ago(lang, "2026-11-28T09:59:00+05:30", now),
    ago(lang, "2026-11-28T09:00:00+05:30", now),
    ago(lang, "2026-11-25T09:00:00+05:30", now),
    jobsCount(lang, 1),
    jobsCount(lang, 3),
    moneyJobs(lang, 1450, 2),
    visitOrdinal(lang, 3),
  ];

  it("answers every date and phrase in every language, with Latin digits and no hole", () => {
    for (const lang of LANGS) {
      for (const text of calls(lang)) {
        expect(typeof text, lang).toBe("string");
        expect(text.length, lang).toBeGreaterThan(0);
        expect(text, lang).not.toMatch(/undefined|NaN|null|Invalid/);
        expect(text, lang).not.toMatch(/(?![0-9])\p{Nd}/u);
      }
    }
  });

  it("writes Kannada, Bengali and Tamil dates day first, in their own letters", () => {
    expect(weekdayDate("kn", "2026-11-29")).toMatch(/^\S+, 29 \p{Script=Kannada}+/u);
    expect(weekdayDate("bn", "2026-11-29")).toMatch(/^\S+, 29 \p{Script=Bengali}+/u);
    expect(weekdayDate("ta", "2026-11-29")).toMatch(/^\S+, 29 \p{Script=Tamil}+/u);
    expect(weekdayDate("te", "2026-11-29")).toMatch(/^\S+, 29 \p{Script=Telugu}+/u);
    expect(weekdayDate("mr", "2026-11-29")).toMatch(/^\S+, 29 \p{Script=Devanagari}+/u);
    expect(dueInline("ta", "2026-11-27", now)).toMatch(/\p{Script=Tamil}/u);
    expect(chartMonth("kn", "2026-11", "long")).toMatch(/^\p{Script=Kannada}+$/u);
    expect(chartMonth("bn", "2026-11", "short")).toMatch(/^\p{Script=Bengali}+$/u);
    // 29 Nov 2026 is a Sunday: the names are read in UTC, so the device's time zone cannot shift them.
    expect(weekdayDate("ta", "2026-11-29")).toMatch(/^ஞாயி/u);
    expect(weekdayDate("bn", "2026-11-29")).toMatch(/^রবি/u);
    expect(weekdayDate("kn", "2026-11-29")).toMatch(/^ಭಾನು/u);
    expect(ago("kn", "2026-11-28T09:00:00+05:30", now)).toMatch(/^1 \p{Script=Kannada}+/u);
  });
});
