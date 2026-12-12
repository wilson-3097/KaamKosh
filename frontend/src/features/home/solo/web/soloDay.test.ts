import { describe, expect, it } from "vitest";
import type { HomeDay } from "@/api/types.js";
import type { Job } from "../soloShared.tsx";
import { dailyEarned } from "./dailyEarned.ts";
import { soloDayPlan } from "./soloDay.tsx";

const day = (over: Partial<HomeDay>) =>
  ({
    day: "2026-12-12",
    totals: {},
    feed: [],
    owed: [],
    no_bill: [],
    upcoming: [],
    ...over,
  }) as HomeDay;

describe("soloDayPlan", () => {
  it("keeps the last feed rows, the oldest dues as now and the next as the one to chase", () => {
    const feed = [1, 2, 3, 4, 5].map((n) => ({ key: `u${n}` })) as HomeDay["feed"];
    const owed = [{ job_id: 1 }, { job_id: 2 }] as HomeDay["owed"];
    const plan = soloDayPlan(day({ feed, owed }));
    expect(plan.done.map((f) => f.key)).toEqual(["u2", "u3", "u4", "u5"]);
    expect([plan.now?.job_id, plan.chase?.job_id]).toEqual([1, 2]);
  });
  it("is empty for a new account", () => {
    const plan = soloDayPlan(day({}));
    expect([plan.done, plan.now, plan.bills, plan.visits, plan.chase]).toEqual([
      [],
      null,
      [],
      [],
      null,
    ]);
  });
});

describe("dailyEarned", () => {
  it("sums the totals of jobs finished each India day, oldest first", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    const jobs = [
      { completed_at: "2026-12-12T05:00:00Z", total: 100 },
      { completed_at: "2026-12-12T06:00:00Z", total: 50 },
      { completed_at: "2026-12-11T06:00:00Z", total: 7 },
      { completed_at: "2026-10-01T06:00:00Z", total: 999 },
    ] as Job[];
    const out = dailyEarned(jobs, now, 3);
    expect(out).toEqual([0, 7, 150]);
  });
});
