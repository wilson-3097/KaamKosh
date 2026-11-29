import { describe, expect, it } from "vitest";
import { billModel } from "./billModel.js";

describe("billModel cost", () => {
  it("carries the cost, the profit and each thing's cost", () => {
    const m = billModel({
      job: { total: 3000, cost: 2000, profit: 1000 },
      cost_items: [
        { id: 1, description: "fan", amount: 500 },
        { id: 2, description: "light", amount: 300 },
      ],
    });
    expect([m.cost, m.profit, m.costItems.length]).toEqual([2000, 1000, 2]);
  });
  it("has no cost and no profit when none was said", () => {
    const m = billModel({ job: { total: 650 } });
    expect([m.cost, m.profit, m.costItems]).toEqual([0, null, []]);
  });
});
