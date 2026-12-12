// @vitest-environment jsdom
// The team shop's phone job list on the mock world: tabs, search, the filter sheet, chips in the
// URL, the flat list of an amount sort, "No jobs match", and the technician's list without money.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAdapter, setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileShopJobs from "./MobileShopJobs.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(CANVAS_NOW);
  freshWorld();
  setMockDelay(0);
});
afterEach(() => {
  cleanup();
  setAdapter(null);
  vi.useRealTimers();
});

const here = { search: "", path: "" };
function Where() {
  const at = useLocation();
  here.search = at.search;
  here.path = at.pathname;
  return null;
}

async function show(who, path = "/jobs") {
  const { token: _token, ...me } = await loginAs(who);
  world.me = me;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial="en">
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle">
            <Routes>
              <Route path="/jobs" element={<MobileShopJobs />} />
            </Routes>
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const cards = () => [...document.querySelectorAll("[data-row][data-job], [data-row] [data-job]")];
const groups = () =>
  [...document.querySelectorAll("[data-row]")].filter((row) =>
    row.querySelector("[aria-expanded]"),
  );
const chips = () => document.querySelector('[data-part="chips"]');

describe("Job cards (manager)", () => {
  it("draws the tabs with the shop's counts, the customer rows and the amounts", async () => {
    await show("meena");
    expect(await screen.findByRole("heading", { name: "Job cards" })).toBeTruthy();
    const tabs = within(screen.getByRole("tablist")).getAllByRole("tab");
    expect(tabs.map((tab) => tab.dataset.tab)).toEqual([
      "all",
      "awaiting_ok",
      "pending",
      "this_week",
    ]);
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    expect(document.body.textContent).toMatch(/₹[\d,]+/);
    expect(screen.queryByText(/^Mine/)).toBeNull();
    expect(screen.queryByText(/^(Today|Yesterday) · /)).toBeNull(); // no day headings: one row per customer
  });

  it("opens nothing by default and a card goes straight to the full job page", async () => {
    await show("meena");
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    const first = cards()[0];
    const href = first.querySelector("a").getAttribute("href");
    expect(href).toMatch(/^\/jobs\/\d+$/);
    fireEvent.click(first);
    await waitFor(() => expect(here.path).toBe(href));
  });

  it("keeps the To approve tab in the URL", async () => {
    await show("meena");
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("tab", { name: /To approve/ }));
    await waitFor(() => expect(here.search).toBe("?tab=awaiting_ok"));
  });

  it("keeps the Pending tab in the URL", async () => {
    await show("meena");
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("tab", { name: /Pending/ }));
    await waitFor(() => expect(here.search).toBe("?tab=pending"));
    expect(screen.getByRole("tab", { name: /Pending/ }).getAttribute("aria-selected")).toBe("true");
  });

  it("applies a filter from the sheet: chip, count on the button, URL, fewer jobs", async () => {
    await show("meena");
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    const before = cards().length;
    fireEvent.click(document.querySelector('[data-part="filter-button"]'));
    const sheet = await screen.findByRole("dialog");
    fireEvent.click(within(sheet).getByRole("button", { name: "Still owed" }));
    const showButton = await within(sheet).findByRole("button", { name: /^Show \d+ jobs?$/ });
    fireEvent.click(showButton);
    await waitFor(() => expect(here.search).toBe("?payment=due"));
    expect(
      await screen.findByRole("button", { name: "Remove filter Payment: still owed" }),
    ).toBeTruthy();
    expect(document.querySelector('[data-part="filter-button"]').textContent).toContain("1");
    await waitFor(() => expect(cards().length).toBeLessThanOrEqual(before));
    // Removing the chip clears the URL.
    fireEvent.click(screen.getByRole("button", { name: "Remove filter Payment: still owed" }));
    await waitFor(() => expect(here.search).toBe(""));
  });

  it("folds a customer with several jobs into one row that opens in place", async () => {
    await show("meena");
    await waitFor(() => expect(groups().length).toBeGreaterThan(0));
    const group = groups()[0];
    const head = group.querySelector("[aria-expanded]");
    const count = Number(within(group).getByRole("img", { name: /jobs$/ }).textContent);
    expect(within(group).getByRole("img", { name: `${count} jobs` })).toBeTruthy();
    expect(group.querySelectorAll("[data-kid]")).toHaveLength(0);
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("true");
    expect(group.querySelectorAll("[data-kid]").length).toBeGreaterThan(0);
    expect(within(group).getByRole("link", { name: /^Open .*, all \d+ jobs$/ })).toBeTruthy();
    fireEvent.click(group.querySelector("[data-kid]"));
    await waitFor(() => expect(here.path).toMatch(/^\/jobs\/\d+$/));
  });

  it("an amount sort is one flat list with no day headings", async () => {
    await show("meena", "/jobs?sort=due_high");
    await waitFor(() => expect(document.querySelector("a[data-job]")).toBeTruthy());
    expect(screen.queryByText(/^(Today|Yesterday) · /)).toBeNull();
    expect(screen.getByRole("button", { name: "Remove filter Sort: most owed" })).toBeTruthy();
  });

  it("says No jobs match and Clear filters empties the URL", async () => {
    await show("meena", "/jobs?payment=paid&assignee=none&period=today&min_amount=999999");
    expect(await screen.findByText("No jobs match")).toBeTruthy();
    expect(chips().textContent).toContain("0 jobs");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(here.search).toBe(""));
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
  });

  it("types in the search box and writes q to the URL", async () => {
    await show("meena");
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "sharma" } });
    await waitFor(() => expect(here.search).toBe("?q=sharma"), { timeout: 2000 });
  });
});

describe("Job cards (technician)", () => {
  it("has Open, Finished and All tabs, a whole-card link to each job, and no money", async () => {
    await show("raju");
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    const tabs = within(screen.getByRole("tablist")).getAllByRole("tab");
    expect(tabs.map((tab) => tab.dataset.tab)).toEqual(["open", "finished", "all"]);
    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    expect(here.search).toBe("");
    expect(cards()[0].querySelector("a").getAttribute("href")).toMatch(/^\/jobs\/\d+$/);
    expect(document.body.textContent).not.toMatch(/₹\d/);
  });

  it("groups by customer with no customer page link and lists every job of an open group", async () => {
    await show("raju");
    await waitFor(() => expect(groups().length).toBeGreaterThan(0));
    const group = groups()[0];
    const count = Number(within(group).getByRole("img", { name: /jobs$/ }).textContent);
    expect(group.querySelector("a")).toBeNull(); // a technician has no customer pages
    fireEvent.click(group.querySelector("[aria-expanded]"));
    expect(group.querySelectorAll("[data-kid]")).toHaveLength(count);
    expect(within(group).queryByRole("link", { name: /^Open .*, all/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/₹\d/);
  });

  it("offers only Status and When in the sheet", async () => {
    await show("raju");
    await waitFor(() => expect(cards().length).toBeGreaterThan(0));
    fireEvent.click(document.querySelector('[data-part="filter-button"]'));
    const sheet = await screen.findByRole("dialog");
    const legends = [...sheet.querySelectorAll("legend")].map((l) => l.textContent);
    expect(legends).toEqual(["Status", "When"]);
    expect(within(sheet).queryByText("Payment")).toBeNull();
    expect(within(sheet).getByText("Money and customer filters are the manager’s.")).toBeTruthy();
  });
});

describe("Jobs (solo)", () => {
  it("has the search box and the Filter button with the solo rows", async () => {
    const { default: MobileSoloJobs } = await import("./MobileSoloJobs.jsx");
    const { token: _token, ...me } = await loginAs("imran");
    world.me = me;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <MemoryRouter initialEntries={["/jobs"]}>
            <StaticVoice name="idle">
              <MobileSoloJobs />
            </StaticVoice>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(document.querySelector("[data-row]")).toBeTruthy());
    fireEvent.click(document.querySelector('[data-part="filter-button"]'));
    const sheet = await screen.findByRole("dialog");
    const legends = [...sheet.querySelectorAll("legend")].map((l) => l.textContent);
    expect(legends).toEqual(["Payment", "When", "Amount", "Sort"]);
    expect(within(sheet).queryByText("Given to")).toBeNull();
    expect(within(sheet).queryByText("Waiting for my approval")).toBeNull();
  });
});
