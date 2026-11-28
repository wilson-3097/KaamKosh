import { describe, expect, it } from "vitest";
import {
  countdown,
  dateLabel,
  dayLabel,
  dueLabel,
  initial,
  istDay,
  money,
  timeLabel,
} from "./format.js";

describe("format", () => {
  it("writes rupees with a thousands comma", () => {
    expect(money(1500)).toBe("₹1,500");
    expect(money(450)).toBe("₹450");
    expect(money(0)).toBe("₹0");
    expect(money(125000)).toBe("₹125,000");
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
