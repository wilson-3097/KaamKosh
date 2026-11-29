// @vitest-environment jsdom
// The breakdown of a job's tasks: Task | Charged | Cost and a Total row, on the web bill, the web customer card and the
// mobile bill. A technician's page carries no rows, so nothing is drawn for them.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import SelectedJobCard from "@/features/customer/web/SelectedJobCard.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { breakdownModel } from "@/lib/breakdown.js";
import { BillCard as MobileBill } from "./mobile/JobFormParts.jsx";
import WebBill from "./web/BillCard.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("meena");
  world.me = me;
});
afterEach(cleanup);

function show(ui, lang = "en") {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <LanguageProvider initial={lang}>
        <MemoryRouter>
          <StaticVoice name="idle">{ui}</StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

/** Three tasks with only their costs said, 2000 charged: 1600 cost, 400 profit. */
const COSTS = {
  job: {
    id: 7,
    number: 7,
    status: "completed",
    at: "2026-10-01T11:00:00+05:30",
    total: 2000,
    paid: 0,
    advance: 0,
    due_amount: 2000,
    payment: "pending",
    payment_state: "unpaid",
    cost: 1600,
    profit: 400,
  },
  items: [],
  items_total: 0,
  cost_items: [
    { id: 1, description: "fan", amount: 500 },
    { id: 2, description: "TV", amount: 1000 },
    { id: 3, description: "mixer", amount: 100 },
  ],
  breakdown: [
    { task: "fan", charged: null, cost: 500 },
    { task: "TV", charged: null, cost: 1000 },
    { task: "mixer", charged: null, cost: 100 },
  ],
  timeline: [],
  log: [],
  changes: [],
};

/** Two tasks each with a price and a cost. */
const BOTH = {
  ...COSTS,
  job: { ...COSTS.job, total: 2000, cost: 700, profit: 1300 },
  items: [
    { id: 4, description: "fan", amount: 800, minutes: null },
    { id: 5, description: "TV", amount: 1200, minutes: null },
  ],
  items_total: 2000,
  cost_items: [
    { id: 1, description: "fan", amount: 300 },
    { id: 2, description: "TV", amount: 400 },
  ],
  breakdown: [
    { task: "fan", charged: 800, cost: 300 },
    { task: "TV", charged: 1200, cost: 400 },
  ],
};

const cells = (row) => [...row.querySelectorAll("td")].map((c) => c.textContent);

describe("breakdownModel", () => {
  it("shows when a cost is said by task, and draws the Charged column only when a task has a price", () => {
    expect(breakdownModel(COSTS)).toMatchObject({
      show: true,
      hasCharged: false,
      charged: null,
      cost: 1600,
    });
    expect(breakdownModel(BOTH)).toMatchObject({
      show: true,
      hasCharged: true,
      charged: 2000,
      cost: 700,
    });
  });

  it("is empty for a technician, for a lone cost, and when the API sent nothing", () => {
    expect(breakdownModel({ breakdown: [] }).show).toBe(false);
    expect(breakdownModel({}).show).toBe(false);
    expect(breakdownModel({ breakdown: [{ task: "fan", charged: 800, cost: null }] }).show).toBe(
      false,
    );
  });
});

describe("web bill", () => {
  it("draws Task | Cost, each task, a Total row, and the cost and profit lines", () => {
    const { container } = show(<WebBill detail={COSTS} />);
    const table = container.querySelector('[data-part="breakdown"]');
    expect([...table.querySelectorAll("th")].map((h) => h.textContent)).toEqual(["Task", "Cost"]);
    const rows = [...table.querySelectorAll("tbody tr")].map(cells);
    expect(rows).toEqual([
      ["fan", "₹500"],
      ["TV", "₹1,000"],
      ["mixer", "₹100"],
      ["Total", "₹1,600"],
    ]);
    expect(screen.getByText("Total cost")).toBeTruthy();
    expect(screen.getByText("Profit")).toBeTruthy();
    expect(screen.getByText("₹400")).toBeTruthy();
  });

  it("draws Task | Charged | Cost when the tasks have prices, with the bill in the Total row", () => {
    const { container } = show(<WebBill detail={BOTH} />);
    const table = container.querySelector('[data-part="breakdown"]');
    expect([...table.querySelectorAll("th")].map((h) => h.textContent)).toEqual([
      "Task",
      "Charged",
      "Cost",
    ]);
    expect([...table.querySelectorAll("tbody tr")].map(cells)).toEqual([
      ["fan", "₹800", "₹300"],
      ["TV", "₹1,200", "₹400"],
      ["Total", "₹2,000", "₹700"],
    ]);
  });

  it("says Loss, not Profit, when the charge is below the cost", () => {
    show(<WebBill detail={{ ...COSTS, job: { ...COSTS.job, total: 1500, profit: -100 } }} />);
    expect(screen.getByText("Loss")).toBeTruthy();
  });

  it("draws the old cost table when no breakdown came, and nothing of it for a technician", () => {
    const old = { ...COSTS, breakdown: [] };
    const first = show(<WebBill detail={old} />);
    expect(first.container.querySelector('[data-part="breakdown"]')).toBeNull();
    expect(within(first.container).getByText("fan")).toBeTruthy();
    first.unmount();
    const tech = {
      ...COSTS,
      job: { ...COSTS.job, total: 0, cost: 0, profit: null },
      cost_items: [],
      breakdown: [],
    };
    const second = show(<WebBill detail={tech} />);
    expect(second.container.textContent).not.toMatch(/₹500|₹1,000|Profit|Task/);
  });
});

describe("web customer card", () => {
  it("replaces the Parts field with the breakdown, labelled Cost", () => {
    const { container } = show(<SelectedJobCard detail={COSTS} />);
    expect(screen.queryByRole("button", { name: "Edit Parts cost" })).toBeNull();
    const table = container.querySelector('[data-part="breakdown"]');
    expect([...table.querySelectorAll("tbody tr")].map(cells).at(-1)).toEqual(["Total", "₹1,600"]);
  });

  it("keeps the lone Parts cost field when there is no breakdown", () => {
    show(<SelectedJobCard detail={{ ...COSTS, breakdown: [], cost_items: [] }} />);
    expect(screen.getByRole("button", { name: "Edit Parts cost" })).toBeTruthy();
  });

  it("draws nothing of the breakdown for a technician", () => {
    const { container } = show(
      <SelectedJobCard
        detail={{ ...COSTS, job: { ...COSTS.job, total: 0, cost: 0 }, breakdown: [] }}
      />,
    );
    expect(container.querySelector('[data-part="breakdown"]')).toBeNull();
  });
});

describe("mobile bill", () => {
  const rows = (container) =>
    [...container.querySelectorAll('[data-row^="bd-"]')].map((r) => [
      r.getAttribute("data-row"),
      r.textContent,
    ]);

  it("draws Task | Cost, the tasks and a Total row, then the profit", () => {
    const { container } = show(<MobileBill detail={COSTS} />);
    expect(rows(container)).toEqual([
      ["bd-head", "TaskCost"],
      ["bd-task", "fan₹500"],
      ["bd-task", "TV₹1,000"],
      ["bd-task", "mixer₹100"],
      ["bd-total", "Total₹1,600"],
    ]);
    expect(container.querySelector('[data-row="profit"]').textContent).toContain("₹400");
    expect(container.querySelectorAll('[data-row="cost-item"]')).toHaveLength(0);
  });

  it("adds the Charged column when the tasks have prices", () => {
    const { container } = show(<MobileBill detail={BOTH} />);
    expect(rows(container)).toEqual([
      ["bd-head", "TaskChargedCost"],
      ["bd-task", "fan₹800₹300"],
      ["bd-task", "TV₹1,200₹400"],
      ["bd-total", "Total₹2,000₹700"],
    ]);
    expect(container.querySelectorAll('[data-row="item"]')).toHaveLength(0);
  });

  it("keeps the old cost rows with no breakdown, and none for a technician", () => {
    const old = show(<MobileBill detail={{ ...COSTS, breakdown: [] }} />);
    expect(old.container.querySelectorAll('[data-row="cost-item"]')).toHaveLength(3);
    old.unmount();
    const tech = show(
      <MobileBill
        detail={{
          ...COSTS,
          job: { ...COSTS.job, total: 0, cost: 0, profit: null },
          cost_items: [],
          breakdown: [],
        }}
      />,
    );
    expect(tech.container.querySelector('[data-part="bill"]')).toBeNull();
  });
});

describe("in Hindi", () => {
  it("names the columns in Hindi", () => {
    const { container } = show(<WebBill detail={BOTH} />, "hi");
    expect(
      [...container.querySelectorAll('[data-part="breakdown"] th')].map((h) => h.textContent),
    ).toEqual(["काम", "बिल", "लागत"]);
  });
});
