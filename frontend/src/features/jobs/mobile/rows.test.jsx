// @vitest-environment jsdom
// A job row keeps the job's own date (created_at) after later updates, and shows profit or loss when money is visible.
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { rowsFor } from "@/features/jobs/customerRows.tsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import GroupedList from "./GroupedList.tsx";

afterEach(cleanup);

const JOB = {
  id: 1,
  number: 42,
  customer_id: 7,
  customer: "Sharma ji",
  status: "new",
  total: 1000,
  paid: 0,
  cost: 1200,
  profit: -200,
  work: null,
  created_at: "2026-11-20T06:00:00Z",
  at: "2026-12-02T06:00:00Z", // the newest update
};
const show = (money) =>
  render(
    <LanguageProvider initial="en">
      <MemoryRouter>
        <GroupedList rows={rowsFor([JOB], [JOB])} money={money} />
      </MemoryRouter>
    </LanguageProvider>,
  ).container.textContent;

describe("job rows on the phone", () => {
  it("keep the job's own date, not the last update's", () => {
    const text = show(true);
    expect(text).toContain("Nov 20");
    expect(text).not.toContain("Dec 2");
  });

  it("show a loss line when money is visible, and none for a technician", () => {
    expect(show(true)).toContain("Loss ₹200");
    expect(show(false)).not.toMatch(/Loss|Profit/);
  });
});
