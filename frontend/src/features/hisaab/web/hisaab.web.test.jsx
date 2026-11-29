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

const select = () => screen.getByRole("combobox", { name: "Period" });

describe("WebHisaab", () => {
  it("solo: four figures from the answer, a subtitle with the range, regular customers", async () => {
    await as("imran");
    const data = await api.hisaab();
    show();
    expect(await screen.findByText("Total billed")).toBeTruthy();
    expect(screen.getAllByText(money(data.totals.billed)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(money(data.totals.profit)).length).toBeGreaterThan(0);
    expect(screen.getByText("Total cost")).toBeTruthy();
    expect(screen.getByText("Total profit")).toBeTruthy();
    expect(screen.getByText(/counted from saved jobs$/)).toBeTruthy();
    // The label of the tile and the legend of the chart.
    expect(screen.getAllByText("My cost").length).toBeGreaterThan(0);
    expect(screen.getByText("Regular customers")).toBeTruthy();
    expect(screen.queryByText("Jobs by technician")).toBeNull();
    // The side column: the Ask panel and the pending money card of a solo worker.
    expect(screen.getAllByText("Pending money").length).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: "Pichhle mahine kitna kamaya?" })).toBeTruthy();
  });

  it("manager: the shop in the subtitle, technicians, no pending money card", async () => {
    await as("meena");
    show();
    expect(await screen.findByText("Jobs by technician")).toBeTruthy();
    expect(screen.getByText(/^Meena Service Centre · /)).toBeTruthy();
    expect(screen.queryByText("Regular customers")).toBeNull();
    expect(screen.queryByText(/counted from saved jobs/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Received/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Is mahine kisne kitne job kiye?" })).toBeTruthy();
  });

  it("the pending tile links to Jobs filtered for a solo worker and to Home for a manager", async () => {
    await as("imran");
    const first = show();
    const link = await screen.findByRole("link", { name: /Pending money/ });
    expect(link.getAttribute("href")).toBe("/jobs?filter=pending");
    first.unmount();
    await as("meena");
    show();
    expect((await screen.findByRole("link", { name: /Pending money/ })).getAttribute("href")).toBe(
      "/home",
    );
  });

  it("the period select offers six months, the months of this year and last, and custom dates", async () => {
    await as("imran");
    const data = await api.hisaab();
    show();
    await screen.findByText("Total billed");
    const values = [...select().querySelectorAll("option")].map((o) => o.value);
    expect(values[0]).toBe("6m");
    expect(values[1]).toBe(data.month);
    expect(values[values.length - 1]).toBe("custom");
    expect(select().value).toBe("6m");
  });

  it("picking a month asks for that month's days; six months clears it", async () => {
    await as("imran");
    const data = await api.hisaab();
    const spy = vi.spyOn(api, "hisaab");
    show();
    await screen.findByText("Total billed");
    const earlier = data.totals.months[data.totals.months.length - 2].month;
    fireEvent.change(select(), { target: { value: earlier } });
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ from: `${earlier}-01` })),
    );
    await waitFor(() => expect(select().value).toBe(earlier));
    fireEvent.change(select(), { target: { value: "6m" } });
    await waitFor(() => expect(select().value).toBe("6m"));
  });

  it("custom dates: two date boxes, and the page asks for those days", async () => {
    await as("imran");
    const spy = vi.spyOn(api, "hisaab");
    show({ path: "/hisaab?from=2026-10-05&to=2026-11-10" });
    await screen.findByText("Total billed");
    expect(select().value).toBe("custom");
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ from: "2026-10-05", to: "2026-11-10" }),
      ),
    );
    expect(screen.getByLabelText("From").value).toBe("2026-10-05");
    expect(screen.getByLabelText("To").value).toBe("2026-11-10");
  });

  it("while another range loads, the old figures stay and the column is busy", async () => {
    await as("imran");
    const data = await api.hisaab();
    const earlier = data.totals.months[data.totals.months.length - 2].month;
    const real = api.hisaab.bind(api);
    vi.spyOn(api, "hisaab").mockImplementation((arg) =>
      arg?.from === `${earlier}-01` ? new Promise(() => {}) : real(arg),
    );
    show();
    await screen.findByText("Total billed");
    fireEvent.change(select(), { target: { value: earlier } });
    await waitFor(() => expect(document.querySelector("[aria-busy=true]")).toBeTruthy());
    expect(screen.getByText("Total billed")).toBeTruthy();
  });

  it("a ?month= in the address is honoured, a future or malformed one is ignored", async () => {
    await as("imran");
    const data = await api.hisaab();
    const earlier = data.totals.months[data.totals.months.length - 2].month;
    const first = show({ path: `/hisaab?month=${earlier}` });
    await waitFor(() => expect(select().value).toBe(earlier));
    first.unmount();
    for (const bad of ["2099-01", "abc", "2026-13", "2019-01"]) {
      const view = show({ path: `/hisaab?month=${bad}` });
      await screen.findByText("Total billed");
      expect(select().value).toBe("6m");
      view.unmount();
    }
  });

  it("twin bars: heights are round(value / biggest billed * 180) on one scale", async () => {
    await as("imran");
    const data = await api.hisaab();
    show();
    await screen.findByText("Total billed");
    const months = data.totals.months;
    const biggest = Math.max(...months.map((m) => m.billed));
    const bars = (kind) =>
      [...document.querySelectorAll(`[data-bar=${kind}]`)].map((b) => b.style.height);
    expect(bars("earned")).toEqual(
      months.map((m) => `${Math.round((m.billed / biggest) * 180)}px`),
    );
    expect(bars("spent")).toEqual(months.map((m) => `${Math.round((m.cost / biggest) * 180)}px`));
    expect(document.querySelectorAll("[data-bar=earned]")).toHaveLength(months.length);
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
    expect(screen.getByText("Nothing to show yet.")).toBeTruthy();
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
    expect(screen.getByRole("heading", { name: "Insights" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kiska paisa baaki hai?" })).toBeTruthy();
  });

  it("a failed read shows the line and Retry asks again", async () => {
    await as("imran");
    const spy = vi.spyOn(api, "hisaab").mockRejectedValueOnce(new Error("x"));
    show();
    expect(await screen.findByText("Could not load this.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Total billed")).toBeTruthy();
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("says the Hindi words, with Latin technician names", async () => {
    await as("meena");
    show({ lang: "hi" });
    expect(await screen.findByText("कुल बिल")).toBeTruthy();
    expect(screen.getByText("महीने दर महीने")).toBeTruthy();
    expect(screen.getByText("किसने कितने job किए")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "कौन-सी अवधि" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "इस महीने किसने कितने job किए?" })).toBeTruthy();
    expect(screen.getByText("Raju")).toBeTruthy();
  });
});
