import { describe, expect, it } from "vitest";
import {
  activeChips,
  allowedFor,
  clearFilters,
  countActive,
  exportParams,
  filtersFromParams,
  isNarrowed,
  paramsFromFilters,
  rowsFor,
  withFilter,
} from "./jobFilters.js";

const MANAGER = { role: "manager" };
const TECH = { role: "technician" };

describe("the URL and the filter object", () => {
  it("reads the API's names, drops bad values and keeps tab and q", () => {
    expect(
      filtersFromParams(
        "tab=pending&q=sharma&status=new,in_progress&payment=bogus&sort=due_high&x=1",
      ),
    ).toEqual({ tab: "pending", q: "sharma", status: ["new", "in_progress"], sort: "due_high" });
  });

  it("writes the filters and leaves the page's other parameters alone", () => {
    const params = paramsFromFilters(
      { payment: "due", repeat: true },
      "modal=filter&payment=paid&sort=oldest",
    );
    expect(params.get("modal")).toBe("filter");
    expect(params.get("payment")).toBe("due");
    expect(params.get("repeat")).toBe("1");
    expect(params.has("sort")).toBe(false);
  });

  it("round-trips", () => {
    const filters = {
      status: ["new"],
      payment: "partial",
      assignee: "none",
      customer_id: 8,
      period: "week",
      min_amount: 500,
      confirmed: false,
      sort: "amount_low",
    };
    expect(filtersFromParams(paramsFromFilters(filters))).toEqual(filters);
  });
});

describe("changing a row", () => {
  it("a period clears a date range, a range clears the period, null clears a key", () => {
    expect(withFilter({ from: "2026-11-01", to: "2026-11-05" }, { period: "today" })).toEqual({
      period: "today",
    });
    expect(withFilter({ period: "today" }, { from: "2026-11-01", to: "2026-11-05" })).toEqual({
      from: "2026-11-01",
      to: "2026-11-05",
    });
    expect(withFilter({ payment: "due", sort: "oldest" }, { payment: null })).toEqual({
      sort: "oldest",
    });
  });

  it("Clear keeps the tab and the search words", () => {
    expect(clearFilters({ tab: "open", q: "raju", payment: "due", status: ["new"] })).toEqual({
      tab: "open",
      q: "raju",
    });
  });
});

describe("the chips and the count", () => {
  it("one chip per active row, in the sheet's order, each with its removal", () => {
    const filters = {
      status: ["new", "completed"],
      payment: "due",
      assignee: "Deepak",
      period: "week",
      min_amount: 1000,
      max_amount: 5000,
      sort: "due_high",
    };
    const chips = activeChips(filters, MANAGER);
    expect(chips.map((c) => c.id)).toEqual([
      "status",
      "payment",
      "assignee",
      "when",
      "amount",
      "sort",
    ]);
    expect(chips[0]).toMatchObject({
      labelKey: "filter.status",
      valueKeys: ["filter.status.new", "filter.status.completed"],
    });
    expect(chips[1]).toMatchObject({
      labelKey: "filter.payment",
      valueKeys: ["filter.payment.due"],
    });
    expect(chips[2]).toMatchObject({ text: "Deepak", valueKeys: [] });
    expect(chips[3].valueKeys).toEqual(["filter.period.week"]);
    expect(chips[4].text).toBe("₹1,000 – ₹5,000");
    expect(chips[5].valueKeys).toEqual(["filter.sort.due_high"]);
    expect(chips[1].remove).toEqual({
      ...filters,
      payment: undefined,
      status: ["new", "completed"],
    });
    expect(Object.keys(chips[1].remove)).not.toContain("payment");
    expect(Object.keys(chips[4].remove)).not.toContain("min_amount");
    expect(countActive(filters)).toBe(6);
  });

  it("the special values: me, none, a customer, a date range, repeat, confirmed", () => {
    const chips = activeChips(
      {
        assignee: "none",
        customer_id: 8,
        from: "2026-11-01",
        to: "2026-11-05",
        repeat: false,
        confirmed: true,
      },
      MANAGER,
    );
    expect(chips.map((c) => c.valueKeys[0] ?? null)).toEqual([
      "filter.assignee.none",
      null,
      null,
      "filter.repeat.no",
      "filter.confirmed.yes",
    ]);
    expect(chips[1].args).toEqual({ customer_id: 8 });
    expect(chips[2].args).toEqual({ from: "2026-11-01", to: "2026-11-05" });
    // the removal drops both ends of the range
    expect(chips[2].remove.from).toBeUndefined();
    expect(chips[2].remove.to).toBeUndefined();
  });

  it("a technician's assignee chip is 'mine'; amounts with one end", () => {
    expect(activeChips({ assignee: "me" }, TECH)[0]).toMatchObject({
      id: "mine",
      valueKeys: ["filter.assignee.me"],
    });
    expect(activeChips({ min_amount: 500 })[0].text).toBe("₹500+");
    expect(activeChips({ max_amount: 500 })[0].text).toBe("≤ ₹500");
  });

  it("the tab and the search words are not filters; nothing set is no chips", () => {
    expect(countActive({ tab: "pending", q: "x" })).toBe(0);
    expect(activeChips({})).toEqual([]);
    expect(isNarrowed({ q: "x" })).toBe(true);
    expect(isNarrowed({})).toBe(false);
  });
});

describe("what a role may use", () => {
  it("a technician: Status, When, Mine only", () => {
    expect(rowsFor(TECH)).toEqual(["status", "when", "mine"]);
  });

  it("a manager has every row but Mine; a solo worker has no Assigned to or Waiting for my OK", () => {
    expect(rowsFor(MANAGER)).toEqual([
      "status",
      "payment",
      "assignee",
      "customer",
      "when",
      "amount",
      "repeat",
      "confirmed",
      "sort",
    ]);
    expect(rowsFor({ role: "solo" })).not.toContain("assignee");
    expect(rowsFor({ role: "solo" })).not.toContain("confirmed");
  });

  it("allowedFor drops a technician's money, customer and others' assignee filters", () => {
    const filters = {
      q: "x",
      status: ["new"],
      payment: "due",
      min_amount: 5,
      customer_id: 3,
      assignee: "Deepak",
      period: "today",
      sort: "oldest",
    };
    expect(allowedFor(filters, TECH)).toEqual({ q: "x", status: ["new"], period: "today" });
    expect(allowedFor({ assignee: "me", payment: "due" }, TECH)).toEqual({ assignee: "me" });
    expect(allowedFor(filters, MANAGER)).toEqual(filters);
  });
});

describe("the export", () => {
  it("sends the filters on screen as the list's own query", () => {
    expect(exportParams({ payment: "due", sort: "due_high", tab: "all" })).toEqual({
      filters: { payment: "due", sort: "due_high" },
      query: "payment=due&sort=due_high",
    });
  });
});
