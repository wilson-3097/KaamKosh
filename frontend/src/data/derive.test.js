import { beforeEach, describe, expect, it } from "vitest";
import { api, setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import {
  barHeight,
  barPct,
  boardColumns,
  costRequestsOf,
  filterShop,
  filterSolo,
  groupByCustomer,
  moneyRows,
  passportFacts,
  pendingOf,
  shopTabs,
  soloDays,
  soloFilters,
  timelineOf,
  withYou,
} from "./derive.js";
import { KEYS } from "./keys.js";

const NOW = CANVAS_NOW; // Thu 26 Nov 2026, 4 pm in India
const numbers = (jobs) => jobs.map((j) => j.number);

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
});

describe("keys", () => {
  it("are the ones the data hooks and the voice provider agree on", () => {
    expect(KEYS.jobs).toEqual(["jobs"]);
    expect(KEYS.job(7)).toEqual(["job", 7]);
    expect(KEYS.summary).toEqual(["summary"]);
    expect(KEYS.mywork).toEqual(["mywork"]);
    expect(KEYS.passport("t")).toEqual(["passport", "t"]);
    expect(KEYS.hisaab("2026-10")).toEqual(["hisaab", "2026-10"]);
    expect(KEYS.hisaab()).toEqual(["hisaab", "now"]);
    expect(KEYS.chat).toEqual(["chat"]);
    expect(KEYS.customer(3)).toEqual(["customer", 3]);
    expect(KEYS.health).toEqual(["health"]);
    expect(KEYS.trade).toEqual(["trade"]);
  });
});

describe("a solo worker's jobs (Imran)", () => {
  let jobs;
  beforeEach(async () => {
    await loginAs("imran");
    jobs = (await api.jobs()).jobs;
  });

  it("pendingOf reads payment: two jobs, newest first, 650 in all", () => {
    const pending = pendingOf(jobs);
    expect(pending.count).toBe(2);
    expect(numbers(pending.jobs)).toEqual([8, 6]);
    expect(pending.total).toBe(650);
  });

  it("pendingOf counts a part-paid job by its balance", () => {
    const part = {
      ...jobs[0],
      id: 999,
      number: 999,
      payment: "partial",
      total: 1500,
      due_amount: 700,
    };
    const out = pendingOf([...jobs, part]);
    expect(out.count).toBe(3);
    expect(out.total).toBe(650 + 700);
  });

  it("pendingOf follows the server's owed flag when it is sent", () => {
    const flagged = jobs.map((j) => ({ ...j, owed: j.number === 8 }));
    expect(numbers(pendingOf(flagged).jobs)).toEqual([8]);
  });

  it("pendingOf lists by payment, not by due_amount: a pending job with a zero due is still listed", () => {
    const stale = jobs.map((j) => ({ ...j, due_amount: j.payment === "received" ? j.total : 0 }));
    expect(numbers(pendingOf(stale).jobs)).toEqual([8, 6]);
    expect(pendingOf([]).total).toBe(0);
    expect(pendingOf(undefined).count).toBe(0);
  });

  it("soloDays cuts into India days, newest day first, newest job first", () => {
    const days = soloDays(jobs);
    expect(days.map((d) => d.day)).toEqual([
      "2026-11-25",
      "2026-11-24",
      "2026-11-22",
      "2026-11-12",
      "2026-11-08",
      "2026-11-06",
      "2026-10-14",
    ]);
    expect(numbers(days[0].jobs)).toEqual([9, 8]);
    expect(days.reduce((n, d) => n + d.jobs.length, 0)).toBe(jobs.length);
  });

  it("soloDays does not depend on the order of the list, and does not change it", () => {
    const shuffled = [...jobs].reverse();
    const before = numbers(shuffled);
    expect(soloDays(shuffled)).toEqual(soloDays(jobs));
    expect(numbers(shuffled)).toEqual(before);
  });

  it("soloFilters counts All, Pending and This week (Monday to today)", () => {
    // Monday is 23 Nov: jobs of the 24th and the 25th.
    expect(soloFilters(jobs, NOW)).toEqual({ all: 9, pending: 2, week: 3 });
    // Sunday 29 Nov is the same week; Monday 30 Nov starts a new one.
    expect(soloFilters(jobs, new Date("2026-11-29T10:00:00Z")).week).toBe(3);
    expect(soloFilters(jobs, new Date("2026-11-30T10:00:00Z")).week).toBe(0);
  });

  it("filterSolo: all, pending, week, and a search on customer, work and number", () => {
    expect(filterSolo(jobs, "all", "", NOW)).toHaveLength(9);
    expect(numbers(filterSolo(jobs, "pending", "", NOW))).toEqual([8, 6]);
    expect(numbers(filterSolo(jobs, "week", "", NOW))).toEqual([9, 8, 7]);
    expect(numbers(filterSolo(jobs, "all", "sharma", NOW))).toEqual([4, 1]);
    expect(numbers(filterSolo(jobs, "all", "शर्मा", NOW))).toEqual([4, 1]);
    expect(numbers(filterSolo(jobs, "all", "geyser", NOW))).toEqual([9]);
    expect(numbers(filterSolo(jobs, "all", "7", NOW))).toEqual([7]);
    expect(numbers(filterSolo(jobs, "pending", "nair", NOW))).toEqual([]);
    expect(filterSolo(jobs, "all", "  ", NOW)).toHaveLength(9);
  });
});

describe("groupByCustomer", () => {
  const job = (id, customer_id, total, payment, at, due_amount = 0) => ({
    id,
    number: id,
    customer_id,
    total,
    payment,
    due_amount,
    at,
  });

  it("one row per customer: count, bill, left, oldest owed day, newest row first", () => {
    const rows = groupByCustomer([
      job(1, 7, 3000, "pending", "2026-11-01T06:00:00Z", 3000),
      job(2, 7, 2000, "received", "2026-11-20T06:00:00Z"),
      job(3, 7, 1800, "partial", "2026-11-10T06:00:00Z", 800),
      job(4, 8, 5000, "pending", "2026-11-25T06:00:00Z", 5000),
    ]);
    expect(rows.map((r) => r.customer_id)).toEqual([8, 7]);
    const rane = rows[1];
    expect([rane.count, rane.bill, rane.left, rane.oldestOwedDay]).toEqual([
      3,
      6800,
      3800,
      "2026-11-01",
    ]);
    expect(rane.latest.id).toBe(2);
    expect(rane.jobs.map((j) => j.id)).toEqual([2, 3, 1]);
    expect(rows.reduce((n, r) => n + r.left, 0)).toBe(8800);
  });

  it("a job with no customer stays a row of its own; nothing owed gives no day", () => {
    const rows = groupByCustomer([
      job(1, null, 100, "received", "2026-11-01T06:00:00Z"),
      job(2, null, 200, "received", "2026-11-02T06:00:00Z"),
    ]);
    expect(rows.map((r) => r.count)).toEqual([1, 1]);
    expect(rows[0].oldestOwedDay).toBeNull();
    expect(groupByCustomer(undefined)).toEqual([]);
  });

  it("Imran's mock jobs: the pending money of the rows equals pendingOf", async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    const rows = groupByCustomer(jobs);
    expect(rows.reduce((n, r) => n + r.left, 0)).toBe(pendingOf(jobs).total);
    expect(rows.reduce((n, r) => n + r.count, 0)).toBe(jobs.length);
  });
});

describe("a shop's jobs (Meena's shop)", () => {
  let jobs;
  beforeEach(async () => {
    await loginAs("meena");
    jobs = (await api.jobs()).jobs;
  });

  it("shopTabs counts the seven tabs", () => {
    expect(shopTabs(jobs, NOW)).toEqual({
      open: 7,
      new: 1,
      in_progress: 3,
      waiting_parts: 3,
      late: 2,
      awaiting_ok: 2,
      completed_today: 2,
    });
  });

  it("filterShop: each tab in the API's order, and a search on customer, plate, vehicle, number", () => {
    expect(numbers(filterShop(jobs, "open", "", NOW))).toEqual([141, 140, 139, 138, 137, 136, 135]);
    expect(numbers(filterShop(jobs, "late", "", NOW))).toEqual([139, 136]);
    expect(numbers(filterShop(jobs, "new", "", NOW))).toEqual([141]);
    expect(numbers(filterShop(jobs, "completed_today", "", NOW)).sort()).toEqual([133, 134]);
    expect(numbers(filterShop(jobs, "open", "1234", NOW))).toEqual([141]);
    expect(numbers(filterShop(jobs, "open", "sharma swift", NOW))).toEqual([141]);
    expect(numbers(filterShop(jobs, "open", "137", NOW))).toEqual([137]);
    expect(numbers(filterShop(jobs, "open", "nobody", NOW))).toEqual([]);
    expect(numbers(filterShop(jobs, "unknown", "", NOW))).toHaveLength(7);
  });

  it("boardColumns: New, In progress, Waiting for parts, Completed today, in the API's order", () => {
    const columns = boardColumns(jobs, NOW);
    expect(columns.map((c) => c.id)).toEqual([
      "new",
      "in_progress",
      "waiting_parts",
      "completed_today",
    ]);
    expect(columns.map((c) => c.jobs.length)).toEqual([1, 3, 3, 2]);
    expect(numbers(columns[2].jobs)).toEqual([139, 138, 137]);
  });

  it("withYou: the open jobs of the list, which is already the person's own", () => {
    expect(withYou(jobs).every((job) => job.status !== "completed")).toBe(true);
    expect(numbers(withYou(jobs))).toEqual(expect.arrayContaining([141, 138, 135]));
    expect(withYou(null)).toEqual([]);
  });
});

describe("one job", () => {
  it("costRequestsOf finds the requests nobody answered, not removed ones or answered ones", async () => {
    await loginAs("meena");
    const details = await Promise.all([138, 139, 137].map((id) => api.job(id)));
    const requests = costRequestsOf(details);
    expect(requests.map((r) => [r.job.number, r.amount, r.author])).toEqual([
      [138, 4500, "Raju"],
      [139, 1800, "Deepak"],
    ]);
    expect(requests[0]).toEqual({
      updateId: expect.any(Number),
      job: details[0].job,
      author: "Raju",
      author_hi: "राजू",
      at: expect.any(String),
      text: expect.objectContaining({ en: expect.any(String) }),
      amount: 4500,
    });
    await api.decide(requests[0].updateId, { decision: "yes" });
    const after = costRequestsOf(await Promise.all([138, 139].map((id) => api.job(id))));
    expect(after.map((r) => r.job.number)).toEqual([139]);
    expect(costRequestsOf([null, undefined])).toEqual([]);
    expect(costRequestsOf(undefined)).toEqual([]);
  });

  it("timelineOf: a card with no live update was opened at the job's own time", () => {
    const job = { at: "2026-11-28T07:40:10.229Z" };
    const removed = { id: 1, kind: "update", at: "2026-11-28T09:40:10.000Z", deleted_at: "x" };
    expect(timelineOf({ job, timeline: [removed] })[0].at).toBe(job.at);
    expect(timelineOf({ job, timeline: [] })[0].at).toBe(job.at);
    const live = { ...removed, deleted_at: null };
    expect(timelineOf({ job, timeline: [live] })[0].at).toBe(live.at);
  });

  it("timelineOf: oldest first, 'opened' first, the manager's OK last", async () => {
    await loginAs("meena");
    const detail = await api.job(120);
    const timeline = timelineOf(detail);
    expect(timeline[0]).toEqual({ kind: "opened", id: "opened", at: detail.timeline[0].at });
    expect(timeline.at(-1)).toMatchObject({
      kind: "confirmed",
      by: "Meena",
      by_hi: "मीना",
      at: detail.job.confirmed_at,
    });
    const middle = timeline.slice(1, -1);
    expect(middle.map((item) => item.id)).toEqual(detail.timeline.map((item) => item.id).reverse());
    const times = middle.map((item) => Date.parse(item.at));
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it("timelineOf: no OK entry for an unconfirmed job; an empty job has only 'opened'", async () => {
    await loginAs("meena");
    const detail = await api.job(141);
    expect(timelineOf(detail).map((item) => item.kind)).toEqual(["opened"]);
    expect(timelineOf(detail)[0].at).toBe(detail.job.at);
  });

  it("timelineOf hides removed updates unless asked", async () => {
    await loginAs("meena");
    await api.say({
      screen: "job",
      job_id: 141,
      source: "typed",
      text: "brake pad lagaye 1500",
    });
    await api.undo();
    const detail = await api.job(141);
    expect(detail.timeline.some((item) => item.deleted_at)).toBe(true);
    expect(timelineOf(detail, { showRemoved: true }).some((i) => i.deleted_at)).toBe(true);
    expect(timelineOf(detail, { showRemoved: false }).some((i) => i.deleted_at)).toBe(false);
  });

  it("moneyRows: estimate not added, charged with the old amount, payment, total", () => {
    const at = (h) => `2026-11-26T0${h}:00:00.000Z`;
    const detail = {
      job: { total: 1200, payment: "received", status: "completed" },
      timeline: [
        {
          id: 4,
          kind: "update",
          at: at(4),
          amount: 1200,
          amount_kind: "payment",
          deleted_at: null,
        },
        {
          id: 3,
          kind: "update",
          at: at(3),
          amount: 1200,
          amount_kind: "charged",
          old_amount: 1500,
          deleted_at: null,
        },
        {
          id: 2,
          kind: "update",
          at: at(2),
          amount: 900,
          amount_kind: "charged",
          old_amount: null,
          deleted_at: at(2),
        },
        {
          id: 1,
          kind: "cost_request",
          at: at(1),
          amount: 1500,
          amount_kind: "estimate",
          deleted_at: null,
        },
      ],
    };
    expect(moneyRows(detail)).toEqual([
      { id: "estimate", amount: 1500, old: null, state: "not_added" },
      { id: "charged", amount: 1200, old: 1500, state: null },
      { id: "payment", amount: 1200, old: null, state: "received" },
      { id: "total", amount: 1200, old: null, state: null },
    ]);
    const withEstimate = {
      ...detail,
      timeline: [
        {
          id: 1,
          kind: "update",
          at: at(1),
          amount: 1500,
          amount_kind: "estimate",
          deleted_at: null,
        },
      ],
      job: { total: 0, payment: null },
    };
    expect(moneyRows(withEstimate)).toEqual([
      { id: "estimate", amount: 1500, old: null, state: "not_added" },
    ]);
    // A total of 0 with nothing charged is no amount yet: no Total row.
    expect(moneyRows({ job: { total: 0, payment: null }, timeline: [] })).toEqual([]);
    expect(moneyRows({ job: { total: 500, payment: "pending" }, timeline: [] })).toEqual([
      { id: "payment", amount: 500, old: null, state: "pending" },
      { id: "total", amount: 500, old: null, state: null },
    ]);
    expect(moneyRows(null)).toEqual([]);
  });
});

describe("the passport and the bars", () => {
  it("passportFacts: the employer-attested rows and the oldest row's time", async () => {
    await loginAs("raju");
    const { passport_token } = await api.myWork();
    const passport = await api.passport(passport_token);
    const facts = passportFacts(passport);
    expect(facts.employer.every((row) => row.stamp === "employer")).toBe(true);
    expect(facts.employer.length).toBe(passport.rows.filter((r) => r.stamp === "employer").length);
    expect(facts.since).toBe(passport.rows.at(-1).at);
    expect(passportFacts({ rows: [] })).toEqual({ employer: [], since: null });
    expect(passportFacts(undefined)).toEqual({ employer: [], since: null });
  });

  it("barPct is the share of the biggest value, between 0 and 100", () => {
    expect(barPct(50, 200)).toBe(25);
    expect(barPct(200, 200)).toBe(100);
    expect(barPct(300, 200)).toBe(100);
    expect(barPct(0, 200)).toBe(0);
    expect(barPct(10, 0)).toBe(0);
    expect(barPct(-5, 10)).toBe(0);
  });

  it("barHeight is whole pixels of 180 by default", () => {
    expect(barHeight(50, 200)).toBe(45);
    expect(barHeight(200, 200)).toBe(180);
    expect(barHeight(1, 3)).toBe(60);
    expect(barHeight(1, 3, 100)).toBe(33);
    expect(barHeight(5, 0)).toBe(0);
  });
});
