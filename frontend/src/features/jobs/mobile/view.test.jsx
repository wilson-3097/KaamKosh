// @vitest-environment jsdom
// Cards / List: the remembered switch, the icon-led rows in both layouts, no bill yet, technician without money.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { rowsFor } from "@/features/jobs/customerRows.tsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import GroupedList from "./GroupedList.tsx";
import { JobsViewSwitch, OwedLine, useJobsView } from "./jobsView.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const base = {
  customer_id: null,
  status: "new",
  total: 0,
  cost: 0,
  work: null,
  at: "2026-12-02T06:00:00Z",
};
const JOBS = [
  {
    ...base,
    id: 1,
    number: 1,
    customer: "Owed Ji",
    total: 1500,
    payment: "pending",
    owed: true,
    due_amount: 1500,
  },
  { ...base, id: 2, number: 2, customer: "Paid Ji", total: 800, payment: "received" },
  { ...base, id: 3, number: 3, customer: "Empty Ji" },
  {
    ...base,
    id: 4,
    number: 4,
    customer: "Deficit Ji",
    total: 1000,
    cost: 1500,
    profit: -500,
    payment: "received",
  },
];

function Page({ money = true }) {
  const [view, setView] = useJobsView();
  return (
    <>
      <JobsViewSwitch view={view} onChange={setView} />
      <GroupedList rows={rowsFor(JOBS, JOBS)} money={money} view={view} />
    </>
  );
}
const show = (props) =>
  render(
    <LanguageProvider initial="en">
      <MemoryRouter>
        <Page {...props} />
      </MemoryRouter>
    </LanguageProvider>,
  );
const row = (id) => document.querySelector(`[data-job="${id}"]`);

describe("jobs Cards / List", () => {
  it("defaults to Cards: icon label, coloured line, meter", () => {
    show();
    expect(screen.getByRole("radio", { name: /Cards/ }).getAttribute("aria-checked")).toBe("true");
    expect(within(row(1)).getByRole("img", { name: "Pending" })).toBeTruthy();
    expect(within(row(1)).getByText("₹1,500 due")).toBeTruthy();
    expect(within(row(2)).getByRole("img", { name: "Paid" })).toBeTruthy();
    // a loss job looks like any paid job: no loss or profit text, the Paid icon
    expect(row(4).textContent).not.toMatch(/Loss|Profit/);
    expect(within(row(4)).getByRole("img", { name: "Paid" })).toBeTruthy();
    expect(row(2).querySelector("[data-meter]")).not.toBeNull();
    expect(row(1).textContent).not.toMatch(/\bPending\b/);
  });

  it("shows No bill yet, never ₹0, for a job with no bill", () => {
    show();
    expect(within(row(3)).getByText("No bill yet")).toBeTruthy();
    expect(within(row(3)).getByRole("img", { name: "No bill yet" })).toBeTruthy();
    expect(row(3).textContent).not.toContain("₹0");
  });

  it("List is compact: amount only, no line or meter; the choice is remembered", () => {
    const first = show();
    fireEvent.click(screen.getByRole("radio", { name: /List/ }));
    expect(localStorage.getItem("kk.jobsView")).toBe("list");
    expect(row(1).textContent).toContain("₹1,500");
    expect(row(1).textContent).not.toContain("due");
    expect(document.querySelector("[data-meter]")).toBeNull();
    first.unmount();
    show();
    expect(screen.getByRole("radio", { name: /List/ }).getAttribute("aria-checked")).toBe("true");
  });

  it("falls back to Cards when storage is blocked", () => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error("blocked");
    };
    try {
      show();
      expect(screen.getByRole("radio", { name: /Cards/ }).getAttribute("aria-checked")).toBe(
        "true",
      );
    } finally {
      Storage.prototype.getItem = get;
    }
  });

  it("draws no amounts or money lines for a technician", () => {
    show({ money: false });
    expect(document.body.textContent).not.toMatch(/₹|due|Loss/);
  });

  it("groups a customer with several jobs behind a count chip", () => {
    const many = [JOBS[0], { ...JOBS[0], id: 9, number: 9 }].map((j) => ({ ...j, customer_id: 5 }));
    render(
      <LanguageProvider initial="en">
        <MemoryRouter>
          <GroupedList rows={rowsFor(many, many)} money view="cards" />
        </MemoryRouter>
      </LanguageProvider>,
    );
    expect(screen.getByRole("img", { name: "2 jobs" })).toBeTruthy();
    expect(screen.getByText("₹3,000 due")).toBeTruthy();
  });
});

describe("owed line", () => {
  it("shows the figure and a read-out button", () => {
    render(
      <LanguageProvider initial="en">
        <OwedLine total={2300} count={2} />
      </LanguageProvider>,
    );
    expect(screen.getByText("₹2,300")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Read out what is owed" })).toBeTruthy();
  });
});
