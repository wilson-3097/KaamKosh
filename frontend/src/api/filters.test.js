import { describe, expect, it } from "vitest";
import { cleanFilters, filterKey, filterQuery } from "./filters.js";

describe("cleanFilters", () => {
  it("drops what the API would refuse and what means nothing", () => {
    expect(
      cleanFilters({
        tab: "all",
        q: "  ",
        status: ["new", "bogus"],
        payment: "owes",
        customer_id: "x",
        period: "decade",
        min_amount: "-5",
        sort: "newest",
      }),
    ).toEqual({ status: ["new"] });
  });

  it("keeps a good set, and reads the strings of a URL", () => {
    expect(
      cleanFilters({
        tab: "pending",
        q: " sharma ",
        status: "in_progress,new",
        payment: "due",
        assignee: "me",
        customer_id: "8",
        min_amount: "500",
        max_amount: 5000,
        repeat: "1",
        confirmed: "0",
        sort: "due_high",
      }),
    ).toEqual({
      tab: "pending",
      q: "sharma",
      status: ["new", "in_progress"],
      payment: "due",
      assignee: "me",
      customer_id: 8,
      min_amount: 500,
      max_amount: 5000,
      repeat: true,
      confirmed: false,
      sort: "due_high",
    });
  });

  it("a date range needs both ends and is put in order; a period wins over it", () => {
    expect(cleanFilters({ from: "2026-11-05" })).toEqual({});
    expect(cleanFilters({ from: "2026-11-05", to: "2026-11-01" })).toEqual({
      from: "2026-11-01",
      to: "2026-11-05",
    });
    expect(cleanFilters({ period: "week", from: "2026-11-01", to: "2026-11-05" })).toEqual({
      period: "week",
    });
  });
});

describe("bill filter", () => {
  it("keeps bill=none and drops any other value", () => {
    expect(cleanFilters({ bill: "none" })).toEqual({ bill: "none" });
    expect(cleanFilters({ bill: "x" })).toEqual({});
    expect(filterQuery({ bill: "none", status: ["completed"] })).toBe("status=completed&bill=none");
  });
});

describe("filterQuery", () => {
  it("is empty for none, and the same whatever the order", () => {
    expect(filterQuery({})).toBe("");
    expect(filterKey({ payment: "due", sort: "oldest" })).toBe(
      filterKey({ sort: "oldest", payment: "due" }),
    );
  });

  it("writes the API's names, a comma list for status and 1 or 0 for the flags", () => {
    expect(filterQuery({ status: ["new", "completed"], repeat: false, confirmed: true })).toBe(
      "status=new,completed&repeat=0&confirmed=1",
    );
  });
});
