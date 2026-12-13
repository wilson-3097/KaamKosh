// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import WebHisaab from "./WebHisaab.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

async function as(who) {
  const { token: _token, ...me } = await loginAs(who);
  world.me = me;
}

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Shows where the router is, so a test can read the address and the state a click handed over.
function Probe() {
  const location = useLocation();
  return (
    <p data-testid="where">
      {location.pathname}
      {location.search}|{JSON.stringify(location.state)}
    </p>
  );
}

function show({ lang = "en", path = "/hisaab" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle">
            <Routes>
              <Route path="/hisaab" element={<WebHisaab />} />
              <Route path="*" element={<Probe />} />
            </Routes>
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

// The mock's "today" is 26 Nov 2026: pin the clock to it (only Date, so queries still run).
const NOW = "2026-11-26T10:30:00+05:30";
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(NOW) });
  sessionStorage.setItem("kk_cu:hisaab.hero", "1"); // no count-up: the figure is the value at once
});
afterEach(() => vi.useRealTimers());

const bar = (name) => screen.getByRole("button", { name: new RegExp(`^${name}:`) });

describe("WebHisaab", () => {
  it("default: the headline is this month's and its bar is the picked one", async () => {
    await as("imran");
    const data = await api.hisaab();
    show();
    const hero = await screen.findByRole("heading", { level: 1 });
    expect(hero.textContent).toBe(
      `You kept ${money(data.earned.value - data.spent.value)} this month`,
    );
    expect(screen.getByText("Insights for November 2026")).toBeTruthy();
    expect(bar("November").getAttribute("aria-pressed")).toBe("true");
    expect(bar("October").getAttribute("aria-pressed")).toBe("false");
  });

  it("tapping a bar picks the month: ?month= is asked, the headline is that bar and the bars stay", async () => {
    await as("imran");
    const spy = vi.spyOn(api, "hisaab");
    show();
    await screen.findByRole("heading", { level: 1 });
    const oct = (await api.hisaab()).months.find((m) => m.month === "2026-10");
    fireEvent.click(bar("October"));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ month: "2026-10" })),
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        `You kept ${money(oct.earned - oct.spent)} in October`,
      ),
    );
    expect(bar("October").getAttribute("aria-pressed")).toBe("true");
    expect(bar("November")).toBeTruthy();
    expect(screen.getByText("Insights for October 2026")).toBeTruthy();
  });

  it("the headline equals the picked bar for every month", async () => {
    await as("imran");
    const months = (await api.hisaab()).months;
    for (const m of months) {
      const view = show({ path: `/hisaab?month=${m.month}` });
      const name = new Date(`${m.month}-01T00:00:00Z`).toLocaleString("en-IN", {
        month: "long",
        timeZone: "UTC",
      });
      const when = m.month === "2026-11" ? "this month" : `in ${name}`;
      const sum = money(Math.abs(m.earned - m.spent));
      await waitFor(() =>
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
          m.earned === 0 && m.spent === 0
            ? `Nothing recorded ${when}`
            : m.earned < m.spent
              ? `Short by ${sum} ${when}`
              : `You kept ${sum} ${when}`,
        ),
      );
      view.unmount();
    }
  });

  it("a month with nothing says so and offers the hint", async () => {
    await as("imran");
    show({ path: "/hisaab?month=2026-05" });
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(
      "Nothing recorded in May",
    );
    expect(screen.getByText("No jobs recorded. Say one to start.")).toBeTruthy();
  });

  it("a ?month= that is malformed or in the future falls back to the default", async () => {
    await as("imran");
    for (const bad of ["abc", "2099-01", "2026-13"]) {
      const view = show({ path: `/hisaab?month=${bad}` });
      expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/this month$/);
      view.unmount();
    }
  });

  it("days 1 to 7: no month picked names the real last 30 days and presses no bar", async () => {
    vi.setSystemTime(new Date("2026-11-05T10:30:00+05:30"));
    await as("imran");
    const data = await api.hisaab();
    const sum = money(Math.abs(data.earned.value - data.spent.value));
    show();
    expect(await screen.findByText("Last 30 days, 7 Oct to 5 Nov")).toBeTruthy();
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(
      data.earned.value < data.spent.value
        ? `Short by ${sum} in the last 30 days`
        : `You kept ${sum} in the last 30 days`,
    );
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("still to collect: one slip per pending job with a plain chip, and the bell opens the reminder", async () => {
    await as("imran");
    show();
    const section = (await screen.findByText("Still to collect")).closest("section");
    await waitFor(() => expect(section.querySelectorAll("[data-slip]").length).toBeGreaterThan(0));
    const slips = [...section.querySelectorAll("[data-slip]")];
    for (const slip of slips) {
      // only the bell is a button: the chip is plain text
      expect(within(slip).getAllByRole("button")).toHaveLength(1);
      expect(within(slip).getByText(/^(Part paid|Not paid)$/)).toBeTruthy();
    }
    fireEvent.click(within(slips[0]).getByRole("button", { name: "Send reminder" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("a manager sees no solo-only card and gets technicians", async () => {
    await as("meena");
    show();
    expect(await screen.findByText("Jobs by technician")).toBeTruthy();
    expect(screen.getByText(/^Insights for /)).toBeTruthy();
    expect(screen.queryByText("Regular customers")).toBeNull();
    expect(screen.getByRole("button", { name: "Is mahine kisne kitne job kiye?" })).toBeTruthy();
  });

  it("work by type: labels from worktype.*, jobs and money, the largest bar full", async () => {
    await as("meena");
    const data = await api.hisaab();
    show();
    const table = (await screen.findByText("Work by type")).closest("[data-card]");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(data.work_types.length);
    const labels = {
      engine_oil: "Service",
      clutch_gears: "Clutch",
      brakes: "Brakes",
      battery_electrical: "Battery",
      other: "Other work",
    };
    data.work_types.forEach((w, i) => {
      expect(within(rows[i]).getByText(labels[w.type] ?? "Other work")).toBeTruthy();
      expect(within(rows[i]).getByText(money(w.value))).toBeTruthy();
    });
    expect(within(table).getAllByText("Other work").length).toBeLessThanOrEqual(1);
    const top = Math.max(...data.work_types.map((w) => w.value));
    const widest = [...table.querySelectorAll("td div div div")].filter(
      (d) => d.style.width === "100%",
    );
    expect(top > 0 ? widest.length : 1).toBeGreaterThan(0);
  });

  it("the people table follows people.kind: customers for a solo worker, technicians for a manager", async () => {
    await as("imran");
    const first = show();
    const card = (await screen.findByText("Regular customers")).closest("[data-card]");
    expect(within(card).getByRole("columnheader", { name: "Customer" })).toBeTruthy();
    first.unmount();
    await as("meena");
    show();
    const tech = (await screen.findByText("Jobs by technician")).closest("[data-card]");
    expect(within(tech).getByRole("columnheader", { name: "Technician" })).toBeTruthy();
    expect(within(tech).getByText("Raju")).toBeTruthy();
  });

  it("the people table shows billed, my cost and profit, and a dash where no cost was said", async () => {
    await as("imran");
    const data = await api.hisaab();
    vi.spyOn(api, "hisaab").mockResolvedValue({
      ...data,
      people: {
        kind: "customers",
        rows: [
          { id: 1, name: "Sharma ji", jobs: 2, value: 3000, cost: 2000, profit: 1000 },
          { id: 2, name: "Gupta ji", jobs: 1, value: 500, cost: 0, profit: 500 },
        ],
      },
    });
    show();
    const card = (await screen.findByText("Regular customers")).closest("[data-card]");
    const rows = within(card).getAllByRole("row");
    expect(within(rows[0]).getByRole("columnheader", { name: "Profit" })).toBeTruthy();
    expect(within(rows[1]).getByText("₹2,000")).toBeTruthy();
    expect(within(rows[1]).getByText("₹1,000")).toBeTruthy();
    expect(within(rows[2]).getAllByText("–")).toHaveLength(2);
  });

  it("a long people list shows the first rows and Show all reveals the rest", async () => {
    await as("imran");
    const data = await api.hisaab();
    const rows = Array.from({ length: 9 }, (_, i) => ({
      id: i + 1,
      name: `Customer ${i + 1}`,
      jobs: 2,
      value: 1000,
      cost: 0,
      profit: 1000,
    }));
    vi.spyOn(api, "hisaab").mockResolvedValue({ ...data, people: { kind: "customers", rows } });
    show();
    const card = (await screen.findByText("Regular customers")).closest("[data-card]");
    expect(within(card).getAllByRole("row")).toHaveLength(
      Math.min(6, Math.max(3, data.work_types.length)) + 1,
    );
    fireEvent.click(within(card).getByRole("button", { name: "Show all" }));
    expect(within(card).getAllByRole("row")).toHaveLength(rows.length + 1);
    expect(within(card).queryByRole("button", { name: "Show all" })).toBeNull();
  });

  it("an empty work list says so in one line", async () => {
    await as("imran");
    const data = await api.hisaab();
    vi.spyOn(api, "hisaab").mockResolvedValue({
      ...data,
      work_types: [],
      totals: { ...data.totals, months: [] },
    });
    show();
    expect(await screen.findByText("No finished jobs this month.")).toBeTruthy();
  });

  it("the Ask panel: a chip opens /ask with its question in router state", async () => {
    await as("imran");
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Kiska paisa baaki hai?" }));
    expect((await screen.findByTestId("where")).textContent).toBe(
      '/ask|{"question":"Kiska paisa baaki hai?"}',
    );
  });

  it("the Ask panel: the composer sends a typed question the same way, Enter included", async () => {
    await as("meena");
    show();
    const box = await screen.findByPlaceholderText("Ask about your money");
    fireEvent.change(box, { target: { value: "  kitna kamaya  " } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect((await screen.findByTestId("where")).textContent).toBe(
      '/ask|{"question":"kitna kamaya"}',
    );
  });

  it("the Ask panel: an empty box sends nothing; the mic opens Ask with the box focused", async () => {
    await as("imran");
    show();
    const box = await screen.findByPlaceholderText("Ask about your money");
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.queryByTestId("where")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    expect((await screen.findByTestId("where")).textContent).toBe('/ask|{"listen":true}');
  });

  it("while the page loads: still blocks with a status, the head and the Ask panel already there", async () => {
    await as("imran");
    vi.spyOn(api, "hisaab").mockReturnValue(new Promise(() => {}));
    show();
    expect(await screen.findByRole("status", { name: "Loading" })).toBeTruthy();
    expect(screen.getByText("Still to collect")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kiska paisa baaki hai?" })).toBeTruthy();
  });

  it("a failed read shows the line and Retry asks again", async () => {
    await as("imran");
    const spy = vi.spyOn(api, "hisaab").mockRejectedValueOnce(new Error("x"));
    show();
    expect(await screen.findByText("Could not load this.")).toBeTruthy();
    expect(screen.getByText("Still to collect")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kiska paisa baaki hai?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("offline, the load-failure message shows once", async () => {
    await as("imran");
    vi.spyOn(api, "hisaab").mockRejectedValue(new Error("x"));
    vi.spyOn(api, "summary").mockRejectedValue(new Error("x"));
    show();
    expect(await screen.findByText("Could not load this.")).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText(/Could not load this/)).toHaveLength(1));
  });

  it("a failed summary does not say everything is paid: the error and Retry show", async () => {
    await as("imran");
    vi.spyOn(api, "summary").mockRejectedValue(new Error("x"));
    show();
    const section = (await screen.findByText("Still to collect")).closest("section");
    await waitFor(() => expect(within(section).getByText(/Could not load this/)).toBeTruthy());
    expect(within(section).getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByText(/Everything is paid/)).toBeNull();
  });

  it("says the Hindi words, with Latin technician names", async () => {
    await as("meena");
    show({ lang: "hi" });
    expect(await screen.findByText("हर महीने कमाया और खर्च")).toBeTruthy();
    expect(screen.getByText("अभी वसूलना बाकी")).toBeTruthy();
    expect(screen.getByText("किसने कितने job किए")).toBeTruthy();
    expect(screen.getByRole("button", { name: "इस महीने किसने कितने job किए?" })).toBeTruthy();
    expect(screen.getByText("Raju")).toBeTruthy();
  });
});
