import { describe, expect, it } from "vitest";
import { changeLabel, changeRows, changeValue } from "./changeLog.js";

const WORDS = {
  "reply.fact.finding": "Finding",
  "reply.fact.work": "Work",
  "reply.fact.need": "Need",
  "reply.fact.due": "Due",
  "reply.fact.with": "With",
  "w.job.partsCost": "Parts Cost",
  "reply.title.removed": "Removed",
  "reply.title.restored": "Restored",
  "status.completed": "Completed",
  "pay.received": "Paid",
};
const t = (key) => WORDS[key] ?? key;

describe("the job's change log as a person reads it", () => {
  it("names a column in the words the job page uses, never the column name", () => {
    const label = (field) => changeLabel(t, { field });
    expect(label("diagnosis")).toBe("Finding");
    expect(label("work_done")).toBe("Work");
    expect(label("needs")).toBe("Need");
    expect(label("due_date")).toBe("Due");
    expect(label("assigned_to")).toBe("With");
    expect(label("parts_cost")).toBe("Parts Cost");
  });

  it("leaves out a column that has no word of its own", () => {
    const log = [{ field: "amount" }, { field: "internal_flag" }, { field: "diagnosis" }];
    expect(changeRows(log).map((row) => row.field)).toEqual(["amount", "diagnosis"]);
    expect(changeRows(undefined)).toEqual([]);
  });

  it("shows money, a status word and a due date as they read, and no id", () => {
    expect(changeValue(t, "en", "amount", "1500")).toBe("₹1,500");
    expect(changeValue(t, "en", "parts_cost", 400)).toBe("₹400");
    expect(changeValue(t, "en", "status", "completed")).toBe("Completed");
    expect(changeValue(t, "en", "payment", "received")).toBe("Paid");
    expect(changeValue(t, "en", "due_date", "2026-12-01")).toBe("Dec 1");
    expect(changeValue(t, "en", "assigned_to", 4)).toBeNull();
    expect(changeValue(t, "en", "diagnosis", null)).toBeNull();
  });

  it("reads a removed update as Removed, and Restored when an undo brought it back", () => {
    expect(
      changeLabel(t, { field: "deleted_at", before: null, after: "2026-11-30T05:00:00Z" }),
    ).toBe("Removed");
    expect(
      changeLabel(t, { field: "deleted_at", before: "2026-11-30T05:00:00Z", after: null }),
    ).toBe("Restored");
    expect(changeValue(t, "en", "deleted_at", "2026-11-30T05:00:00Z")).toBeNull();
  });
});
