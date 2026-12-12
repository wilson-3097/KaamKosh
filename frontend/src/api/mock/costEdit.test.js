import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../index.js";
import { failure, freshWorld, loginAs } from "./testkit.js";

beforeEach(() => freshWorld());

async function jobWithPart() {
  await loginAs("meena");
  const { jobs } = await api.jobs();
  const job = jobs.find((j) => j.total > 500 && !j.cost);
  await api.addCost(job.id, { description: "Capacitor", amount: 150 });
  const line = (await api.job(job.id)).cost_items[0];
  return { job, line };
}

describe("editCost and removeCost", () => {
  it("changes a part (the line gets a new id), and undo brings the old one back", async () => {
    const { job, line } = await jobWithPart();
    await api.editCost(job.id, line.id, { description: "Fuse", amount: 90 });
    const after = (await api.job(job.id)).cost_items;
    expect(after.map((c) => [c.description, c.amount])).toEqual([["Fuse", 90]]);
    expect(after[0].id).not.toBe(line.id);
    await api.undo();
    expect((await api.job(job.id)).cost_items.map((c) => c.amount)).toEqual([150]);
  });

  it("removes a part and the cost follows", async () => {
    const { job, line } = await jobWithPart();
    await api.removeCost(job.id, line.id);
    const detail = await api.job(job.id);
    expect(detail.cost_items).toEqual([]);
    expect(detail.job.cost).toBe(0);
  });

  it("refuses a bad change, an unknown line and a technician", async () => {
    const { job, line } = await jobWithPart();
    expect((await failure(api.editCost(job.id, line.id, { amount: 0 }))).code).toBe("bad_request");
    expect((await failure(api.editCost(job.id, 999999, { amount: 5 }))).code).toBe("not_found");
    await loginAs("raju");
    const mine = (await api.jobs()).jobs[0];
    expect((await failure(api.removeCost(mine.id, 1))).code).toBe("not_allowed");
  });
});

describe("setReceived", () => {
  it("moves a job between Pending, Part paid and Paid, and undo goes back", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const job = jobs.find((j) => j.total > 1000);
    await api.setReceived(job.id, 400);
    let now = (await api.job(job.id)).job;
    expect([now.payment, now.paid, now.due_amount]).toEqual(["partial", 400, job.total - 400]);
    await api.setReceived(job.id, job.total);
    now = (await api.job(job.id)).job;
    expect([now.payment, now.due_amount]).toEqual(["received", 0]);
    await api.setReceived(job.id, 0);
    expect((await api.job(job.id)).job.payment).toBe("pending");
    await api.undo();
    expect((await api.job(job.id)).job.payment).toBe("received");
  });

  it("refuses more than the bill", async () => {
    await loginAs("meena");
    const job = (await api.jobs()).jobs.find((j) => j.total > 0);
    expect((await failure(api.setReceived(job.id, job.total + 1))).code).toBe("bad_request");
  });
});
