// @vitest-environment jsdom
// The filters of the web job lists (en-gap-web-filter, en-gap-web-filter-empty, en-gap-web-tech).
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebShopJobs from "./WebShopJobs.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function loginAsPerson(name) {
  const { token: _token, ...me } = await loginAs(name);
  world.me = me;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

function show({ lang = "en", path = "/jobs?view=table" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle">
            <WebShopJobs />
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const where = () => screen.getByTestId("where").textContent;
const rows = () => [...document.querySelectorAll("tr[data-job]")].map((r) => r.dataset.job);
const loaded = () => waitFor(() => expect(rows().length).toBeGreaterThan(0));
const dialog = () => screen.getByRole("dialog", { name: "Filter" });
const open = () => fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
const tap = (name) => fireEvent.click(within(dialog()).getByRole("button", { name }));

describe("the manager's filters", () => {
  beforeEach(() => loginAsPerson("meena"));

  it("draws the tabs with the shop's counts and a Filter button with no count", async () => {
    show();
    await loaded();
    for (const name of ["Open", "Late", "Completed today", "Pending", "This week"]) {
      expect(screen.getByRole("button", { name: new RegExp(`^${name}`) })).toBeTruthy();
    }
    expect(screen.getByRole("button", { name: "Filter" })).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "Name, plate digits, job no." })).toBeTruthy();
  });

  it("opens the popover with the manager's rows and no Amount row", async () => {
    show();
    await loaded();
    open();
    for (const label of ["Status", "Payment", "Given to", "When", "More", "Sort"]) {
      expect(within(dialog()).getByText(label)).toBeTruthy();
    }
    expect(within(dialog()).getByRole("button", { name: "Repeat customers" })).toBeTruthy();
    expect(within(dialog()).getByRole("button", { name: "Waiting for my OK" })).toBeTruthy();
    expect(within(dialog()).getByRole("button", { name: "Raju" })).toBeTruthy();
    expect(within(dialog()).queryByRole("checkbox")).toBeNull();
  });

  it("writes each tap to the address and draws a chip, the count on the button and the jobs shown", async () => {
    show({ path: "/jobs?view=table&tab=pending" });
    await loaded();
    open();
    tap("Still owed");
    expect(where()).toContain("payment=due");
    tap("Completed");
    expect(where()).toContain("status=completed");
    expect(screen.getByRole("button", { name: /^Filter · 2/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Payment: still owed" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Status: completed" })).toBeTruthy();
    await waitFor(() =>
      expect(within(dialog()).getByRole("button", { name: /^Show \d+ jobs$/ })).toBeTruthy(),
    );
    expect(screen.getByText(`${rows().length} jobs`)).toBeTruthy();
  });

  it("removes a filter with the x of its chip and clears all with Clear", async () => {
    show({ path: "/jobs?view=table&tab=pending&payment=due&sort=due_high" });
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "Remove Sort: most owed" }));
    expect(where()).toBe("/jobs?view=table&tab=pending&payment=due");
    open();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Clear" }));
    expect(where()).toBe("/jobs?view=table&tab=pending");
    expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
  });

  it("draws one flat list with the money columns for an amount sort, and a Sort chip", async () => {
    show({ path: "/jobs?view=table&sort=due_high" });
    await waitFor(() =>
      expect(screen.getByRole("columnheader", { name: "Still due" })).toBeTruthy(),
    );
    await loaded();
    expect(screen.getByRole("columnheader", { name: "Done by" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Total" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Sort: most owed" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filter · 1" })).toBeTruthy();
  });

  it("says No jobs match with Clear filters, the tab counts staying the whole shop's", async () => {
    show({ path: "/jobs?view=table&payment=paid&assignee=Raju&period=today" });
    expect(await screen.findByText("No jobs match")).toBeTruthy();
    expect(screen.getByText("0 jobs")).toBeTruthy();
    expect(within(screen.getByRole("button", { name: /^Open/ })).getByText("7")).toBeTruthy();
    const exportButton = screen.getByRole("button", { name: "Export" });
    expect(exportButton.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(where()).toBe("/jobs?view=table");
    await loaded();
  });

  it("exports the jobs on screen: the same filters, the shown count in the label", async () => {
    const spy = vi
      .spyOn(api, "exportJobs")
      .mockResolvedValue({ filename: "jobs.csv", blob: new Blob(["x"]) });
    URL.createObjectURL = vi.fn(() => "blob:x");
    show({ path: "/jobs?view=table&tab=pending&payment=due&sort=due_high" });
    await loaded();
    const button = await screen.findByRole("button", { name: /^Export these \d+ jobs$/ });
    expect(button.textContent).toBe(`Export these ${rows().length} jobs`);
    fireEvent.click(button);
    await waitFor(() => expect(spy).toHaveBeenCalled());
    expect(spy.mock.calls[0][0]).toEqual({ tab: "pending", payment: "due", sort: "due_high" });
  });

  it("speaks Hindi: the Filter popover rows and a chip", async () => {
    show({ lang: "hi", path: "/jobs?view=table&tab=pending&payment=due" });
    await loaded();
    expect(screen.getByRole("button", { name: /^Filter · 1/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "पेमेंट: अभी बाक़ी हटाएँ" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    expect(within(screen.getByRole("dialog")).getByText("किसे दिया")).toBeTruthy();
  });
});

describe("the technician's filters", () => {
  beforeEach(() => loginAsPerson("raju"));

  it("has Status, When and Mine only, no money rows, no Export, no Amount column", async () => {
    show({ path: "/jobs" });
    await loaded();
    open();
    expect(within(dialog()).getByText("Status")).toBeTruthy();
    expect(within(dialog()).getByText("When")).toBeTruthy();
    expect(within(dialog()).getByRole("checkbox", { name: "Mine only" })).toBeTruthy();
    expect(
      within(dialog()).getByText("Money and customer filters are the manager’s."),
    ).toBeTruthy();
    for (const label of ["Payment", "Given to", "Sort", "More"]) {
      expect(within(dialog()).queryByText(label)).toBeNull();
    }
    expect(screen.queryByRole("button", { name: /Export/ })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: /Total|Still due/ })).toBeNull();
    expect(screen.getByRole("columnheader", { name: "Latest" })).toBeTruthy();
  });

  it("ticks Mine only into ?assignee=me and counts it on the button", async () => {
    show({ path: "/jobs?tab=all" });
    await loaded();
    open();
    fireEvent.click(within(dialog()).getByRole("checkbox", { name: "Mine only" }));
    expect(where()).toContain("assignee=me");
    expect(where()).toContain("tab=all");
    expect(screen.getByRole("button", { name: /^Filter · 1/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Mine only" })).toBeTruthy();
  });

  it("drops a money filter written into the address", async () => {
    show({ path: "/jobs?tab=all&payment=due&sort=due_high" });
    await loaded();
    expect(screen.getByRole("button", { name: "Filter" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
  });
});
