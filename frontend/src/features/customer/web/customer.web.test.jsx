// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import WebSoloJob from "@/features/job/web/WebSoloJob.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebCustomer from "./WebCustomer.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

function show(path, { lang = "en", voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/customers/:id" element={<WebCustomer />} />
              <Route path="/jobs/:id" element={<WebSoloJob />} />
              <Route path="/jobs" element={<p>the jobs list</p>} />
            </Routes>
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

/** A customer of the solo shop with exactly one job. */
async function soloCustomer() {
  const { jobs } = await api.jobs();
  for (const id of new Set(jobs.map((job) => job.customer_id).filter(Boolean))) {
    const page = await api.customer(id);
    if (page.jobs.length === 1) return page;
  }
  throw new Error("the mock world has no customer with one job");
}

const pane = () => document.querySelector(".cj-left");
const rows = () => [...pane().querySelectorAll("[data-job]")];
const gridEl = () => document.querySelector(".cj-grid");

describe("WebCustomer left pane", () => {
  it("lists every job by month with title, Job N, status chip; no money, Edit or Call; selected one highlighted", async () => {
    const page = await api.customer(1);
    show("/customers/1");
    await screen.findByRole("complementary", { name: /^Jobs of / });
    expect(rows()).toHaveLength(page.jobs.length);
    expect(pane().querySelectorAll(".cj-mh").length).toBeGreaterThan(0);
    expect(pane().textContent).toMatch(new RegExp(`${page.jobs.length} jobs`));
    expect(pane().textContent).toMatch(/Job \d+ · /);
    expect(pane().textContent).not.toMatch(/₹/);
    expect(within(pane()).queryByRole("button", { name: /edit|call|merge|rename/i })).toBeNull();
    expect(rows().filter((r) => r.getAttribute("aria-current") === "true")).toHaveLength(1);
  });

  it("has no hero or month chart band: the owed header is in the left pane, the grid starts at the top", async () => {
    show("/customers/1");
    await screen.findByRole("complementary", { name: /^Jobs of / });
    expect(screen.queryByText("Billed by month")).toBeNull();
    expect(screen.queryByRole("img", { name: /collected/ })).toBeNull();
    expect(within(pane()).getByRole("button", { name: "Read out" })).toBeTruthy();
    await waitFor(() => expect(document.querySelector(".wa-main")).toBeTruthy());
  });

  it("a technician's left pane has no owed amount, Remind or read-out", async () => {
    world.me = { ...world.me, user: { ...world.me.user, role: "technician" } };
    show("/customers/1");
    await screen.findByRole("complementary", { name: /^Jobs of / });
    expect(within(pane()).queryByRole("button", { name: /Remind|Read out/ })).toBeNull();
  });

  it("a row loads that job in the middle with ?job= and no navigation away", async () => {
    const page = await api.customer(1);
    show("/customers/1");
    await screen.findByRole("complementary", { name: /^Jobs of / });
    const other = page.jobs[1];
    fireEvent.click(rows().find((r) => r.dataset.job === String(other.id)));
    expect(screen.getByTestId("where").textContent).toBe(`/customers/1?job=${other.id}`);
    await waitFor(() =>
      expect(
        rows()
          .find((r) => r.dataset.job === String(other.id))
          .getAttribute("aria-current"),
      ).toBe("true"),
    );
    await waitFor(() => expect(document.querySelector(".wa-main")).toBeTruthy());
  });

  it("the voice panel speaks to the selected job", async () => {
    const page = await api.customer(1);
    const calls = [];
    const real = api.say;
    vi.spyOn(api, "say").mockImplementation((payload) => {
      calls.push(payload);
      return real(payload);
    });
    show(`/customers/1?job=${page.jobs[1].id}`);
    await screen.findByRole("complementary", { name: /^Jobs of / });
    // the rail's panel is given screen=job and the selected job's id: its context line names that job
    const context = await screen.findAllByText(new RegExp(`Job ${page.jobs[1].number}`));
    expect(context.length).toBeGreaterThan(0);
  });
});

describe("WebCustomer collapse", () => {
  it("collapses to nothing, shows a pill with the count, remembers, and the pill brings it back", async () => {
    const page = await api.customer(1);
    const first = show("/customers/1");
    await screen.findByRole("complementary", { name: /^Jobs of / });
    expect(gridEl().classList.contains("lc")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Hide job list" }));
    expect(gridEl().classList.contains("lc")).toBe(true);
    expect(window.localStorage.getItem("kk-customer-list")).toBe("1");
    const pill = await screen.findByRole("button", {
      name: `Show job list, ${page.jobs.length} jobs`,
    });
    expect(pill.textContent).toBe(String(page.jobs.length));
    first.unmount();
    // a fresh visit starts collapsed
    show("/customers/1");
    const again = await screen.findByRole("button", { name: /^Show job list/ });
    expect(gridEl().classList.contains("lc")).toBe(true);
    fireEvent.click(again);
    expect(gridEl().classList.contains("lc")).toBe(false);
    expect(window.localStorage.getItem("kk-customer-list")).toBe("0");
    expect(screen.queryByRole("button", { name: /^Show job list/ })).toBeNull();
  });

  it("works with storage blocked", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    show("/customers/1");
    await screen.findByRole("complementary", { name: /^Jobs of / });
    fireEvent.click(screen.getByRole("button", { name: "Hide job list" }));
    expect(gridEl().classList.contains("lc")).toBe(true);
  });
});

async function startSelect() {
  show("/customers/1");
  await screen.findByRole("complementary", { name: /^Jobs of / });
  fireEvent.click(screen.getByRole("button", { name: "Select" }));
}

describe("WebCustomer bulk delete", () => {
  it("ticks rows, shows the bar, confirms naming the job, deletes, and Undo brings it back", async () => {
    const page = await api.customer(1);
    await startSelect();
    expect(rows()[0].getAttribute("role")).toBe("checkbox");
    const bar = screen.getByRole("region", { name: "Selection actions" });
    expect(bar.textContent).toContain("0 selected");
    expect(within(bar).getByRole("button", { name: "Delete" }).disabled).toBe(true);
    const gone = rows()[0];
    fireEvent.click(gone);
    expect(bar.textContent).toContain("1 selected");
    expect(gone.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(bar).getByRole("button", { name: "Select all" }));
    expect(bar.textContent).toContain(`${page.jobs.length} selected`);
    fireEvent.click(within(bar).getByRole("button", { name: "Clear" }));
    expect(bar.textContent).toContain("0 selected");
    fireEvent.click(gone);
    fireEvent.click(within(bar).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getAllByText(`Delete this job for ${page.customer.name}?`).length,
    ).toBeGreaterThan(0);
    await waitFor(() =>
      expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Cancel" })),
    );
    expect(dialog.querySelectorAll(".cj-cfl li")).toHaveLength(1);
    // Esc cancels, nothing is deleted
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(rows()).toHaveLength(page.jobs.length);
    fireEvent.click(within(bar).getByRole("button", { name: "Delete" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete job" }));
    const toast = await screen.findByText("Deleted 1 job", {}, { timeout: 2000 });
    // one job is left: the page becomes that job, with no list
    await waitFor(() => expect(pane()).toBeNull());
    expect(screen.queryByRole("region", { name: "Selection actions" })).toBeNull();
    fireEvent.click(within(toast.closest("[role=status]")).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(rows()).toHaveLength(page.jobs.length));
    expect(screen.queryByText("Deleted 1 job")).toBeNull();
  });

  it("warns in amber when money was received on the jobs", async () => {
    const real = await api.customer(1);
    const jobs = real.jobs.map((job, i) => ({ ...job, paid: i < 2 ? (i ? 3500 : 5000) : 0 }));
    vi.spyOn(api, "customer").mockResolvedValue({ ...real, jobs });
    await startSelect();
    fireEvent.click(rows()[0]);
    fireEvent.click(rows()[1]);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("2 jobs have ₹8,500 received")).toBeTruthy();
  });

  it("deleting every job says so, with Back to jobs", async () => {
    await startSelect();
    fireEvent.click(screen.getByRole("button", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const all = (await screen.findByRole("dialog")).querySelectorAll(".cj-cfl li").length;
    fireEvent.click(await screen.findByRole("button", { name: `Delete ${all} jobs` }));
    expect(
      await screen.findByText("No jobs left for Sharma ji", {}, { timeout: 2000 }),
    ).toBeTruthy();
    expect(screen.getByText(`Deleted ${all} jobs`)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to jobs" }));
    expect(await screen.findByText("the jobs list")).toBeTruthy();
  });

  it("shows the error and keeps the jobs when the delete fails", async () => {
    vi.spyOn(api, "removeJobs").mockRejectedValue({ code: "network" });
    await startSelect();
    fireEvent.click(rows()[0]);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete job" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/network|connection/i);
    expect(rows().length).toBeGreaterThan(1);
  });

  it("a technician never sees Select", async () => {
    world.me = { ...world.me, user: { ...world.me.user, role: "technician" } };
    show("/customers/1");
    await screen.findByRole("complementary", { name: /^Jobs of / });
    expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
  });
});

describe("WebCustomer with one job", () => {
  it("has no list and no Select: the page is the job under a small customer header, delete asks in the same dialog", async () => {
    const loner = await soloCustomer();
    show(`/customers/${loner.customer.id}`);
    await waitFor(() => expect(document.querySelector(".wa-main")).toBeTruthy());
    expect(screen.queryByRole("complementary", { name: /^Jobs of / })).toBeNull();
    expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
    expect(screen.getByText(/· 1 job$/)).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "More actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete job" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getAllByText(/^Delete this job for /).length).toBeGreaterThan(0);
    expect(dialog.querySelectorAll(".cj-cfl li")).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete job" }));
    expect(await screen.findByText(/^No jobs left for /)).toBeTruthy();
  });
});

describe("WebCustomer errors", () => {
  it("draws a failed line with Retry when the selected job cannot be read", async () => {
    const page = await api.customer(1);
    vi.spyOn(api, "job").mockRejectedValue({ code: "network" });
    show(`/customers/1?job=${page.jobs[1].id}`);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Can't reach the server. Check your connection.");
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("sends an unknown customer to /jobs", async () => {
    show("/customers/9999");
    expect(await screen.findByText("the jobs list")).toBeTruthy();
  });

  it("draws the words in Hindi", async () => {
    show("/customers/1", { lang: "hi" });
    expect(await screen.findByRole("button", { name: "चुनें" })).toBeTruthy();
  });
});

describe("WebSoloJob", () => {
  it("sends a job of a customer with several jobs to the customer page with that job selected", async () => {
    const { jobs } = await api.customer(1);
    show(`/jobs/${jobs[1].id}`);
    await waitFor(() =>
      expect(screen.getByTestId("where").textContent).toBe(`/customers/1?job=${jobs[1].id}`),
    );
  });

  it("keeps a customer's only job on its own page, with the bill breakdown", async () => {
    const loner = await soloCustomer();
    show(`/jobs/${loner.jobs[0].id}`);
    expect(await screen.findByText("Work and parts")).toBeTruthy();
    expect(screen.getByTestId("where").textContent).toBe(`/jobs/${loner.jobs[0].id}`);
    // the redesign's cards and the kept editable Details, no old rail
    expect(screen.getByRole("region", { name: "Money" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
    expect(document.querySelector(".jd-rail")).toBeNull();
    expect(document.querySelector(".wa-side [data-part=changes]")).toBeTruthy();
  });
});
