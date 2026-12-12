import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../index.js";
import { setMockNow } from "./index.js";
import { failure, freshWorld, loginAs } from "./testkit.js";

beforeEach(() => freshWorld());
afterEach(() => {
  vi.restoreAllMocks();
  setMockNow(null);
});

/** A new job with a bill of 1000 still to be paid, made by the manager. */
async function billedJob() {
  await loginAs("meena");
  const made = await api.say({
    screen: "jobs",
    source: "typed",
    text: "naya job Gupta ji ki scooter, chain loose",
  });
  const id = made.card.job.id;
  const said = await api.say({
    screen: "job",
    source: "typed",
    job_id: id,
    text: "chain badli, 1000 baaki",
  });
  expect(said.card.job.total, JSON.stringify(said.reply)).toBe(1000);
  return said.card.job;
}

describe("editJob: cost, text and payment", () => {
  it("parts_cost sets my cost, profit follows, a second one replaces it, 0 clears, undo restores", async () => {
    const job = await billedJob();
    const r = await api.editJob(job.id, { field: "parts_cost", value: 300 });
    expect(r.card).toMatchObject({ kind: "saved", can_undo: true });
    let d = (await api.job(job.id)).job;
    expect([d.cost, d.profit]).toEqual([300, job.total - 300]);
    await api.editJob(job.id, { field: "parts_cost", value: "450" });
    d = (await api.job(job.id)).job;
    expect([d.cost, d.profit]).toEqual([450, job.total - 450]);
    await api.undo();
    expect((await api.job(job.id)).job.cost).toBe(300);
    await api.editJob(job.id, { field: "parts_cost", value: 0 });
    d = (await api.job(job.id)).job;
    expect([d.cost, d.profit]).toEqual([0, null]);
    await api.undo();
    expect((await api.job(job.id)).job.cost).toBe(300);
    const same = await api.editJob(job.id, { field: "parts_cost", value: 300 });
    expect(same.reply.en).toBe("Nothing to change.");
  });

  it("parts_cost: bad numbers are a 400, a technician is refused", async () => {
    const job = await billedJob();
    for (const value of [-1, "3.5", "abc", ""])
      expect((await failure(api.editJob(job.id, { field: "parts_cost", value }))).code).toBe(
        "bad_request",
      );
    await loginAs("raju");
    const refused = await api.editJob(job.id, { field: "parts_cost", value: 100 });
    expect(refused.card.kind).toBe("error");
    expect(refused.reply.en).toBe("Only the manager can do this.");
  });

  it("finding and work_done: changed where there is one, added where there is none, undone", async () => {
    const job = await billedJob();
    const first = await api.editJob(job.id, { field: "finding", value: "capacitor kharab" });
    expect(first.card.kind).toBe("saved");
    const found = (await api.job(job.id)).timeline.filter((u) => u.diagnosis && !u.deleted_at);
    expect(found[0].diagnosis).toBe("capacitor kharab");
    const again = await api.editJob(job.id, { field: "finding", value: "bearing kharab" });
    expect(again.reply.en).toMatch(/finding changed from capacitor kharab to bearing kharab/);
    await api.editJob(job.id, { field: "work_done", value: "bearing badla" });
    expect((await api.job(job.id)).job.work).toBeTruthy();
    await api.undo();
    const same = await api.editJob(job.id, { field: "finding", value: "bearing kharab" });
    expect(same.reply.en).toBe("Nothing to change.");
  });

  it("payment: paid settles a pending job, anything else is refused or nothing to change", async () => {
    const owed = await billedJob();
    const part = await api.editJob(owed.id, { field: "payment", value: 1 });
    expect(part.card.kind).toBe("error");
    const paid = await api.editJob(owed.id, { field: "payment", value: "paid" });
    expect(paid.card.kind).toBe("saved");
    expect((await api.job(owed.id)).job.due_amount).toBe(0);
    expect((await api.editJob(owed.id, { field: "payment", value: "paid" })).card.kind).toBe(
      "error",
    );
    expect((await failure(api.editJob(owed.id, { field: "payment", value: "maybe" }))).code).toBe(
      "bad_request",
    );
    await loginAs("raju");
    expect((await api.editJob(owed.id, { field: "payment", value: "paid" })).card.kind).toBe(
      "error",
    );
  });
});

describe("removeJob", () => {
  it("removes for the manager, undo brings it back, a technician cannot, a missing job is 404", async () => {
    await loginAs("raju");
    const { jobs: seen } = await api.jobs();
    const refused = await api.removeJob(seen[0].id);
    expect(refused.card.kind).toBe("error");
    expect((await api.job(seen[0].id)).job.id).toBe(seen[0].id);

    await loginAs("meena");
    const before = (await api.jobs()).jobs.length;
    const out = await api.removeJob(seen[0].id);
    expect(out.card).toEqual({ kind: "done", can_undo: true });
    expect(out.reply.en).toMatch(/removed\. Say undo/);
    expect((await api.jobs()).jobs.length).toBe(before - 1);
    expect((await failure(api.job(seen[0].id))).code).toBe("not_found");
    expect((await failure(api.removeJob(seen[0].id))).code).toBe("not_found");
    await api.undo();
    expect((await api.jobs()).jobs.length).toBe(before);
  });
});

describe("removeJobs", () => {
  it("removes several at once for the manager, one undo brings them all back, a technician cannot", async () => {
    await loginAs("raju");
    const { jobs: seen } = await api.jobs();
    expect((await failure(api.removeJobs([seen[0].id]))).code).toBe("not_allowed");
    await loginAs("meena");
    const before = (await api.jobs()).jobs.length;
    const ids = seen.slice(0, 2).map((j) => j.id);
    const out = await api.removeJobs(ids);
    expect(out.card).toEqual({ kind: "done", can_undo: true });
    expect((await api.jobs()).jobs.length).toBe(before - 2);
    expect((await failure(api.removeJobs([ids[0], 999999]))).code).toBe("not_found");
    await api.undo();
    expect((await api.jobs()).jobs.length).toBe(before);
  });
});

describe("assignJob and teamTechnicians", () => {
  it("lists the technicians for the manager only", async () => {
    await loginAs("meena");
    const list = await api.teamTechnicians();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toEqual({
      id: expect.any(Number),
      name: expect.any(String),
      name_hi: expect.any(String),
      open: expect.any(Number),
    });
    await loginAs("raju");
    expect((await failure(api.teamTechnicians())).code).toBe("not_allowed");
  });

  it("gives, re-gives, takes back and undoes; a completed job and a non-technician are refused", async () => {
    await loginAs("meena");
    const [first, second] = await api.teamTechnicians();
    const { jobs } = await api.jobs();
    const open = jobs.find((j) => j.status !== "completed" && j.assignee !== first.name);
    const out = await api.assignJob(open.id, first.id);
    expect(out.card).toMatchObject({ kind: "saved", can_undo: true });
    expect(out.card.job.assignee).toBe(first.name);
    expect((await api.assignJob(open.id, first.id)).reply.en).toBe("Nothing to change.");
    if (second)
      expect((await api.assignJob(open.id, second.id)).card.job.assignee).toBe(second.name);
    await api.undo();
    expect((await api.job(open.id)).job.assignee).toBe(first.name);
    const off = await api.assignJob(open.id, null);
    expect(off.card.job.assignee).toBeNull();
    await api.undo();
    expect((await api.job(open.id)).job.assignee).toBe(first.name);

    const done = jobs.find((j) => j.status === "completed");
    const closed = await api.assignJob(done.id, first.id);
    expect(closed.card.kind).toBe("error");
    expect(closed.reply.en).toMatch(/is done/);
    expect((await failure(api.assignJob(open.id, 1))).code).toBe("bad_request"); // 1 is the solo owner's world, not a technician
    expect((await failure(api.assignJob(open.id, "x"))).code).toBe("bad_request");

    await loginAs("raju");
    expect((await failure(api.assignJob(open.id, first.id))).code).toBe("not_allowed");
  });
});
