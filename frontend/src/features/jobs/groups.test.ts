import { describe, expect, it } from "vitest";
import type { Job } from "./customerRows.tsx";
import { statusOf } from "./groups.tsx";

const job = (o: object) => ({ id: 1, status: "in_progress", total: 1000, ...o }) as unknown as Job;

describe("statusOf: a loss is not a state", () => {
  it("a loss job has the same icon as the same job at a profit", () => {
    for (const o of [{}, { payment: "received" }, { status: "completed", payment: "received" }]) {
      const loss = statusOf([job({ ...o, cost: 1500, profit: -500 })], false, 1000);
      const gain = statusOf([job({ ...o, cost: 200, profit: 800 })], false, 1000);
      expect(loss).toEqual(gain);
      expect(loss.kind).not.toBe("loss");
      expect(loss.key).not.toBe("job.loss");
    }
  });
  it("unpaid loss job is owed, like any unpaid job", () => {
    const owed = job({
      payment: "pending",
      owed: true,
      due_amount: 1000,
      cost: 1500,
      profit: -500,
    });
    expect(statusOf([owed], false, 1000).kind).toBe("owed");
  });
});
