import { describe, expect, it } from "vitest";
import { jobMoney, tilesOf } from "./jobMoney.ts";

const base = {
  total: 10000,
  paid: 0,
  due_amount: 10000,
  cost: 8000,
  profit: 2000,
  payment: "pending" as const,
};

describe("jobMoney: the stamp", () => {
  it("is Paid when nothing is left", () => {
    expect(jobMoney({ ...base, payment: "received", paid: 10000, due_amount: 0 }).stamp).toBe(
      "paid",
    );
  });
  it("is Part paid with the amount left", () => {
    const m = jobMoney({ ...base, payment: "partial", paid: 6000, due_amount: 4000 });
    expect(m.stamp).toBe("part");
    expect(m.left).toBe(4000);
  });
  it("is Pending when nothing came", () => {
    expect(jobMoney(base).stamp).toBe("pending");
  });
  it("is Loss only when paid in full and the cost is above the bill", () => {
    const paid = {
      ...base,
      payment: "received" as const,
      paid: 10000,
      due_amount: 0,
      cost: 12000,
      profit: -2000,
    };
    expect(jobMoney(paid).stamp).toBe("loss");
    expect(jobMoney({ ...paid, payment: "pending", paid: 0, due_amount: 10000 }).stamp).toBe(
      "pending",
    );
  });
  it("has no stamp before a bill", () => {
    expect(jobMoney({ ...base, total: 0, due_amount: 0 }).stamp).toBeNull();
  });
});

describe("tilesOf", () => {
  it("draws Billed, Left to pay, Parts cost and Profit with their bars", () => {
    const tiles = tilesOf(jobMoney({ ...base, payment: "partial", paid: 2500, due_amount: 7500 }));
    expect(tiles.map((t) => [t.key, t.value, Math.round(t.bar)])).toEqual([
      ["billed", 10000, 100],
      ["left", 7500, 25],
      ["parts", 8000, 80],
      ["profit", 2000, 20],
    ]);
  });
  it("shows Nil when nothing is left and Open without a profit", () => {
    const tiles = tilesOf(
      jobMoney({ ...base, payment: "received", paid: 10000, due_amount: 0, profit: null }),
    );
    expect(tiles[1]).toMatchObject({ value: null, tone: "oweOk" });
    expect(tiles[3]).toMatchObject({ value: null, tone: "open" });
  });
  it("turns the profit tile into a loss with the amount of the loss", () => {
    const tile = tilesOf(jobMoney({ ...base, cost: 12000, profit: -2000 }))[3];
    expect(tile).toMatchObject({ value: 2000, tone: "loss", negative: true });
  });
  it("does not divide by a bill of 0", () => {
    const tiles = tilesOf(jobMoney({ total: 0, paid: 0, due_amount: 0, cost: 500, profit: null }));
    expect(tiles.map((t) => t.bar)).toEqual([0, 0, 100, 0]);
  });
});
