// @vitest-environment jsdom
// The breakdown of a job's tasks: Task | Charged | Cost and a Total row, on the web bill, the web customer card and the
// mobile bill. A technician's page carries no rows, so nothing is drawn for them.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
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

describe("web bill (the receipt)", () => {
  const lines = (container) =>
    [...container.querySelectorAll('[data-row="line"]')].map((r) => r.textContent);
  const spine = (container) => container.querySelector('[data-part="spine"]').style.background;

  it("draws one line per task with its charge, and never a cost", () => {
    const { container } = show(<WebBill detail={COSTS} />);
    expect(lines(container)).toEqual(["1fan–", "2TV–", "3mixer–"]);
    expect(container.textContent).not.toContain("Cost");
    expect(container.textContent).toContain("Total₹2,000");
    expect(container.textContent).toContain("Left to pay₹2,000");
  });

  it("draws the prices of each task and the money rows", () => {
    const { container } = show(<WebBill detail={BOTH} />);
    expect(lines(container)).toEqual(["1fan₹800", "2TV₹1,200"]);
    expect(container.textContent).toContain("Total₹2,000");
  });

  it("builds the rows from the items when no breakdown came", () => {
    const { container } = show(<WebBill detail={{ ...BOTH, breakdown: [] }} />);
    expect(lines(container)).toEqual(["1fan₹800", "2TV₹1,200"]);
  });

  it("makes one line of the work and the total for a job with one amount", () => {
    const one = {
      job: {
        id: 9,
        status: "completed",
        total: 700,
        paid: 0,
        due_amount: 700,
        payment: "pending",
        work: { en: "Fan repair", hi: "पंखा" },
      },
      items: [],
      breakdown: [],
      cost_items: [],
      timeline: [],
    };
    const { container } = show(<WebBill detail={one} />);
    expect(lines(container)).toEqual(["1Fan repair₹700"]);
  });

  it("colours the spine by the money state, never black", () => {
    const pending = show(<WebBill detail={COSTS} />);
    expect(spine(pending.container)).toBe("var(--warn)");
    pending.unmount();
    const paid = show(
      <WebBill detail={{ ...COSTS, job: { ...COSTS.job, paid: 2000, due_amount: 0 } }} />,
    );
    expect(spine(paid.container)).toBe("var(--ok)");
    expect(paid.container.textContent).toContain("Received in full");
    paid.unmount();
    const late = show(<WebBill detail={{ ...COSTS, job: { ...COSTS.job, overdue: true } }} />);
    expect(spine(late.container)).toBe("var(--verm)");
    late.unmount();
    const none = show(<WebBill detail={{ ...COSTS, job: { ...COSTS.job, total: 0 } }} />);
    expect(spine(none.container)).toBe("var(--paper-3)");
  });
});

describe("web customer card", () => {
  it("holds the five fields with pencils and no breakdown table of its own", () => {
    const { container } = show(<SelectedJobCard detail={COSTS} />);
    for (const name of ["Finding", "Work done", "Amount", "Payment", "Parts cost"])
      expect(screen.getByRole("button", { name: `Edit ${name}` })).toBeTruthy();
    expect(container.querySelector('[data-part="breakdown"]')).toBeNull();
  });
});

describe("mobile bill", () => {
  const rows = (container) =>
    [...container.querySelectorAll('[data-row^="bd-"]')].map((r) => [
      r.getAttribute("data-row"),
      r.textContent,
    ]);

  it("draws Task | Charged | Cost, the tasks and a Total row, then the profit", () => {
    const { container } = show(<MobileBill detail={COSTS} />);
    expect(rows(container)).toEqual([
      ["bd-head", "TaskChargedCost"],
      ["bd-task", "fan–₹500"],
      ["bd-task", "TV–₹1,000"],
      ["bd-task", "mixer–₹100"],
      ["bd-total", "Total₹2,000₹1,600"],
    ]);
    expect(container.querySelector('[data-row="profit"]').textContent).toBe("Profit₹400");
    expect(container.querySelectorAll('[data-row="cost-item"]')).toHaveLength(0);
  });

  it("fills the Charged column when the tasks have prices", () => {
    const { container } = show(<MobileBill detail={BOTH} />);
    expect(rows(container)).toEqual([
      ["bd-head", "TaskChargedCost"],
      ["bd-task", "fan₹800₹300"],
      ["bd-task", "TV₹1,200₹400"],
      ["bd-total", "Total₹2,000₹700"],
    ]);
    expect(container.querySelectorAll('[data-row="item"]')).toHaveLength(0);
  });

  it("draws the table even with no breakdown: from the items, else the work and the total", () => {
    const noRows = { ...COSTS, breakdown: [], cost_items: [] };
    const items = show(<MobileBill detail={{ ...BOTH, breakdown: [], cost_items: [] }} />);
    expect(rows(items.container).slice(1, 3)).toEqual([
      ["bd-task", "fan₹800–"],
      ["bd-task", "TV₹1,200–"],
    ]);
    items.unmount();
    const lone = show(
      <MobileBill
        detail={{ ...noRows, items: [], job: { ...COSTS.job, cost: 0, profit: null } }}
      />,
    );
    expect(rows(lone.container).at(-1)).toEqual(["bd-total", "Total₹2,000–"]);
    expect(lone.container.querySelector('[data-row="profit"]').textContent).toContain(
      "No cost said",
    );
  });
});

describe("in Hindi", () => {
  it("names the receipt columns and the bill-to line in Hindi", () => {
    const { container } = show(<WebBill detail={BOTH} />, "hi");
    expect(container.textContent).toContain("काम");
    expect(container.textContent).toContain("रकम");
    expect(container.textContent).toContain("Bill किसे");
  });
});
