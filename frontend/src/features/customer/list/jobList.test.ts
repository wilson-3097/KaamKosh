import { describe, expect, it } from "vitest";
import { canSelect, monthGroups, receivedOn, rowChip, toggled } from "./jobList.ts";

const job = (id: number, at: string, over = {}) => ({
  id,
  number: id,
  at,
  work: null,
  status: "completed",
  ...over,
});

describe("monthGroups", () => {
  it("groups by India month, keeps the given order, and reads the month at IST", () => {
    const list = [
      job(5, "2026-12-08T10:00:00+05:30"),
      job(4, "2026-12-01T00:30:00+05:30"),
      // 20:00 UTC on 30 Nov is 01:30 IST on 1 Dec: December
      job(3, "2026-11-30T20:00:00Z"),
      job(2, "2026-11-14T10:00:00+05:30"),
      job(1, "2026-10-02T10:00:00+05:30"),
    ];
    const groups = monthGroups(list, "en");
    expect(groups.map((g) => [g.key, g.label, g.jobs.map((j) => j.id)])).toEqual([
      ["2026-12", "Dec 2026", [5, 4, 3]],
      ["2026-11", "Nov 2026", [2]],
      ["2026-10", "Oct 2026", [1]],
    ]);
  });
  it("is empty for no jobs", () => {
    expect(monthGroups([], "en")).toEqual([]);
  });
});

describe("rowChip", () => {
  it("is the status word while open, Late when overdue, the pay word once completed", () => {
    expect(rowChip(job(1, "2026-12-01", { status: "in_progress" }), true).key).toBe(
      "status.in_progress",
    );
    expect(rowChip(job(1, "2026-12-01", { status: "new", overdue: true }), true).key).toBe(
      "status.late",
    );
    expect(
      rowChip(job(1, "2026-12-01", { total: 100, paid: 100, payment: "received" }), true).key,
    ).toBe("pay.received");
    expect(
      rowChip(
        job(1, "2026-12-01", { total: 100, paid: 40, due_amount: 60, payment: "partial" }),
        true,
      ).key,
    ).toBe("pay.partial");
    expect(rowChip(job(1, "2026-12-01", { total: 100, paid: 40, due_amount: 60 }), false).key).toBe(
      "status.completed",
    );
  });
});

describe("selection helpers", () => {
  it("a confirmed job cannot be ticked", () => {
    expect(canSelect(job(1, "2026-12-01", { confirmed: true }))).toBe(false);
    expect(canSelect(job(1, "2026-12-01"))).toBe(true);
  });
  it("receivedOn counts the jobs with money in and their sum", () => {
    const r = receivedOn([
      job(1, "x", { paid: 5000 }),
      job(2, "x", { paid: 3500 }),
      job(3, "x", { paid: 0 }),
    ]);
    expect(r).toEqual({ count: 2, amount: 8500 });
  });
  it("toggled returns a new set", () => {
    const a = new Set([1]);
    const b = toggled(a, 2);
    expect([...a]).toEqual([1]);
    expect([...b]).toEqual([1, 2]);
    expect([...toggled(b, 1)]).toEqual([2]);
  });
});
