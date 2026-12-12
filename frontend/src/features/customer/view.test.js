import { describe, expect, it } from "vitest";
import {
  bestWorst,
  changedNote,
  comingUp,
  comingUpDay,
  lastContactChange,
  owedOf,
  payState,
  remindJob,
} from "./view.js";

const NOW = new Date("2026-11-28T06:00:00.000Z");

describe("comingUp", () => {
  it("keeps open jobs due today or later, soonest first, and drops finished or past ones", () => {
    const jobs = [
      { id: 1, status: "new", due: "2026-12-01", visit_time: null },
      { id: 2, status: "new", due: "2026-11-29", visit_time: "10:00" },
      { id: 3, status: "completed", due: "2026-11-29" },
      { id: 4, status: "new", due: "2026-11-20" },
      { id: 5, status: "in_progress", due: null },
      { id: 6, status: "new", due: "2026-11-29", visit_time: "09:00" },
    ];
    expect(comingUp(jobs, NOW).map((job) => job.id)).toEqual([6, 2, 1]);
  });
});

describe("comingUpDay", () => {
  it("leads with the server's word for today and tomorrow, else the date alone", () => {
    const tomorrow = { due: "2026-11-29", labels: { due: { en: "Tomorrow", hi: "कल" } } };
    const later = { due: "2026-12-03", labels: { due: { en: "Thu" } } };
    expect(comingUpDay("en", tomorrow, NOW)).toBe("Tomorrow, Sun, Nov 29");
    expect(comingUpDay("hi", tomorrow, NOW)).toMatch(/^कल, /);
    expect(comingUpDay("en", later, NOW)).toBe("Thu, Dec 3");
  });
});

describe("lastContactChange", () => {
  const customer = { place: "Sector 14", phone: "9876543210" };
  it("reads the place or the phone from the newest matching log row", () => {
    const log = [
      {
        field: "customer",
        before: "Sector 12",
        after: "Sector 14",
        at: "2026-11-29T03:40:00.000Z",
      },
      { field: "customer", before: null, after: "9876543210", at: "2026-11-20T03:40:00.000Z" },
    ];
    expect(lastContactChange(customer, log)).toMatchObject({ kind: "place", from: "Sector 12" });
    expect(lastContactChange({ ...customer, place: null }, log)).toMatchObject({ kind: "phone" });
  });
  it("ignores an undone edit, a rename and an empty log", () => {
    const log = [
      { field: "customer", before: "Sector 14", after: null, at: "2026-11-29T03:40:00.000Z" },
      { field: "customer", before: "Sharma", after: "Sharma ji", at: "2026-11-28T03:40:00.000Z" },
    ];
    expect(lastContactChange(customer, log)).toBeNull();
    expect(lastContactChange(customer, [])).toBeNull();
    expect(lastContactChange(null, log)).toBeNull();
  });
});

describe("changedNote", () => {
  it("names the old value when there was one", () => {
    const at = "2026-11-28T03:40:00.000Z";
    expect(changedNote("en", { kind: "place", from: "A", to: "B", at }).key).toBe(
      "gap.customer.changed.place",
    );
    const fresh = changedNote("en", { kind: "phone", from: null, to: "9876543210", at });
    expect(fresh.key).toBe("gap.customer.changed.phoneNew");
    expect(fresh.vars.when).toMatch(/ 09:10$/);
  });
});

describe("remindJob and owedOf", () => {
  const jobs = [
    { id: 3, payment: "received", due_amount: 0, total: 300 },
    { id: 2, payment: "pending", due_amount: 500, total: 500 },
    { id: 1, payment: "partial", due_amount: 100, total: 400 },
  ];
  it("reminds about the newest job that still owes money, else the newest", () => {
    expect(remindJob(jobs).id).toBe(2);
    expect(remindJob([jobs[0]]).id).toBe(3);
    expect(remindJob([])).toBeNull();
  });
  it("counts what is owed by payment", () => {
    expect(owedOf(jobs)).toBe(600);
  });
  it("a part-paid job owes its balance, not its bill", () => {
    expect(owedOf([{ id: 4, payment: "partial", total: 2000, due_amount: 1500 }])).toBe(1500);
  });
});

describe("bestWorst", () => {
  const job = (id, cost, profit) => ({ id, cost, profit });
  it("needs two costed jobs", () => {
    expect(bestWorst([job(1, 100, 50), job(2, 0, null)])).toEqual({ best: null, worst: null });
  });
  it("picks the best, and the worst only when it is a loss", () => {
    const a = job(1, 100, 400);
    const b = job(2, 100, 50);
    expect(bestWorst([a, b])).toEqual({ best: a, worst: null });
    const c = job(3, 900, -300);
    expect(bestWorst([a, b, c])).toEqual({ best: a, worst: c });
  });
});

describe("payState", () => {
  it("has no state without a bill, and reads paid, part paid, pending and late", () => {
    expect(payState({ total: 0 })).toBeNull();
    expect(payState({ total: 500, payment: "received", due_amount: 0 }).key).toBe("pay.received");
    expect(payState({ total: 500, payment: "partial", due_amount: 200 }).key).toBe("pay.partial");
    expect(payState({ total: 500, payment: "pending", due_amount: 500 }).key).toBe("pay.pending");
    expect(payState({ total: 500, payment: "pending", due_amount: 500, overdue: true }).key).toBe(
      "status.late",
    );
  });
});
