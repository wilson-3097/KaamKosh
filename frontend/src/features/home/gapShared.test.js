import { describe, expect, it } from "vitest";
import { greetKey, sinceText } from "./gapShared.js";

const t = (key) => ({ "gap.home.today": "today", "gap.home.partPaid": "part paid" })[key];

describe("greetKey", () => {
  it("cuts the day at noon and five", () => {
    expect(greetKey(6)).toBe("gap.home.greet.morning");
    expect(greetKey(12)).toBe("gap.home.greet.afternoon");
    expect(greetKey(17)).toBe("gap.home.greet.evening");
  });
});

describe("sinceText", () => {
  const now = new Date("2026-11-28T08:00:00Z");
  it("says today, with part paid when the job is part paid", () => {
    const job = { at: "2026-11-28T05:00:00Z", payment: "partial" };
    expect(sinceText(t, "en", job, now)).toBe("today · part paid");
  });
  it("gives the date of an earlier day", () => {
    const job = {
      at: "2026-11-25T05:00:00Z",
      completed_at: "2026-11-25T05:00:00Z",
      payment: "pending",
    };
    expect(sinceText(t, "en", job, now)).toBe("Nov 25");
  });
});
