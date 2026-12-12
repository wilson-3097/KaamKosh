import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../index.js";
import { failure, freshWorld, loginAs } from "./testkit.js";

beforeEach(() => freshWorld());

describe("addCost", () => {
  it("adds a cost line: cost_items and profit follow, a second adds, undo takes it back", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const job = jobs.find((j) => j.total > 500 && !j.cost);
    const r = await api.addCost(job.id, {
      description: " Capacitor ",
      amount: 150,
    });
    expect(r.card.kind).toBe("saved");
    let detail = await api.job(job.id);
    expect(detail.cost_items.map((c) => [c.description, c.amount])).toEqual([["Capacitor", 150]]);
    expect(detail.job.cost).toBe(150);
    expect(detail.job.total).toBe(job.total);
    expect(detail.job.paid).toBe(job.paid);
    await api.addCost(job.id, { description: "Fuse", amount: 50 });
    detail = await api.job(job.id);
    expect(detail.job.cost).toBe(200);
    await api.undo();
    expect((await api.job(job.id)).job.cost).toBe(150);
  });

  it("refuses a bad body and a technician", async () => {
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const id = jobs[0].id;
    for (const bad of [
      { description: "", amount: 10 },
      { description: "x", amount: 0 },
      { description: "x", amount: 1.5 },
      { description: "x".repeat(81), amount: 10 },
    ]) {
      expect((await failure(api.addCost(id, bad))).code).toBe("bad_request");
    }
    await loginAs("raju");
    const mine = (await api.jobs()).jobs[0];
    expect((await failure(api.addCost(mine.id, { description: "Fuse", amount: 5 }))).code).toBe(
      "not_allowed",
    );
  });
});
