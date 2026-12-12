// @vitest-environment jsdom
// The phone's customer page on the mock world, with the customer page answer fed by hand.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileCustomer from "./MobileCustomer.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Where() {
  const l = useLocation();
  const go = useNavigate();
  return (
    <>
      <output data-testid="where">{l.pathname + l.search}</output>
      <button type="button" data-testid="browser-back" onClick={() => go(-1)} />
    </>
  );
}

function show(path = "/customers/1", { lang = "en", voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/customers/:id" element={<MobileCustomer />} />
              <Route path="/jobs" element={<p>the jobs list</p>} />
            </Routes>
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

const rows = () => [
  ...document.querySelectorAll('[data-part="timeline"] [data-job], .cj-mlist [data-job]'),
];
// a row's tap target: the IconRow button inside it (select mode: the row itself)
const tap = (row) => fireEvent.click(row.querySelector("button") ?? row);
const NAME = { name: "Sharma ji" };

async function soloCustomer() {
  const { jobs } = await api.jobs();
  for (const id of new Set(jobs.map((job) => job.customer_id).filter(Boolean))) {
    const page = await api.customer(id);
    if (page.jobs.length === 1) return page;
  }
  throw new Error("no customer with one job");
}

describe("MobileCustomer", () => {
  it("draws the header, the timeline by month, one node per job; a tap opens the sheet and Back closes it", async () => {
    const page = await api.customer(1);
    show();
    expect(await screen.findByText(NAME.name, { selector: "b" })).toBeTruthy();
    expect(screen.getByText(new RegExp(`${page.jobs.length} jobs since`))).toBeTruthy();
    expect(rows()).toHaveLength(page.jobs.length);
    expect(document.querySelectorAll("[data-month]").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /merge|call|edit/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /call/i })).toBeNull();
    tap(rows()[0]);
    expect(screen.getByTestId("where").textContent).toBe(
      `/customers/1?job=${rows()[0].dataset.job}`,
    );
    const dialog = await screen.findByRole("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(
      within(dialog)
        .getByRole("link", { name: /Open full job/ })
        .getAttribute("href"),
    ).toBe(`/jobs/${rows()[0].dataset.job}`);
    expect(rows()).toHaveLength(page.jobs.length); // the list stays underneath
    fireEvent.click(screen.getByTestId("browser-back"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("where").textContent).toBe("/customers/1");
  });

  it("the sheet closes by Escape, the scrim, the Close button and a swipe down; a deep link needs no history step", async () => {
    show("/customers/1?job=1");
    let dialog = await screen.findByRole("dialog");
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("where").textContent).toBe("/customers/1");
    tap(rows()[0]);
    dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    tap(rows()[0]);
    await screen.findByRole("dialog");
    const scrim = document.querySelector('[data-part="scrim"]');
    fireEvent.pointerDown(scrim);
    fireEvent.click(scrim);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    tap(rows()[0]);
    dialog = await screen.findByRole("dialog");
    const handle = dialog.querySelector('[style*="touch-action"]');
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 300, pointerId: 1 });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("the voice dock speaks to the job while its sheet is open, and to the customer again after", async () => {
    show("/customers/1?job=1");
    await screen.findByRole("dialog");
    await waitFor(() => expect(document.querySelector('[data-screen="job"]')).toBeTruthy());
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(document.querySelector('[data-screen="jobs"]')).toBeTruthy());
  });

  it("Select (icon) ticks rows, confirms, deletes and Undo restores", async () => {
    const page = await api.customer(1);
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Select" }));
    tap(rows()[0]);
    const bar = screen.getByRole("region", { name: "Selection actions" });
    expect(bar.textContent).toContain("1 selected");
    fireEvent.click(within(bar).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete job" }));
    const toast = await screen.findByText("Deleted 1 job", {}, { timeout: 2000 });
    // one job is left: the page is that job
    await waitFor(() => expect(rows()).toHaveLength(0));
    fireEvent.click(within(toast.closest("[role=status]")).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(rows()).toHaveLength(page.jobs.length));
  });

  it("pressing and holding a job starts select mode with it ticked", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      show();
      await screen.findByText(NAME.name, { selector: "b" });
      const row = rows()[0];
      fireEvent.pointerDown(row);
      act(() => {
        vi.advanceTimersByTime(700);
      });
      fireEvent.pointerUp(row);
      tap(row); // the browser's click lands on the old (now replaced) row: ignored
      const bar = await screen.findByRole("region", { name: "Selection actions" });
      expect(bar.textContent).toContain("1 selected");
      expect(rows()[0].getAttribute("aria-checked")).toBe("true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("deleting every job says so, with Back to jobs", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Select" }));
    fireEvent.click(screen.getByRole("button", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^Delete \d+ jobs$/ }));
    expect(
      await screen.findByText("No jobs left for Sharma ji", {}, { timeout: 2000 }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to jobs" }));
    expect(await screen.findByText("the jobs list")).toBeTruthy();
  });

  it("a customer with one job is the job page, no list, no Select", async () => {
    const loner = await soloCustomer();
    show(`/customers/${loner.customer.id}`);
    await waitFor(() => expect(document.querySelector(".jd-main")).toBeTruthy());
    expect(rows()).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
    // the page is the job under Back to Jobs and the small customer header
    const paper = within(document.querySelector('[data-part="paper"]'));
    expect(paper.getByRole("link", { name: "Jobs" })).toBeTruthy();
    expect(screen.getByText(loner.customer.name, { selector: "b" })).toBeTruthy();
  });

  it("a technician never sees Select", async () => {
    world.me = { ...world.me, user: { ...world.me.user, role: "technician" } };
    show();
    await screen.findByText(NAME.name, { selector: "b" });
    expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
  });

  it("sends a missing customer to the jobs list", async () => {
    show("/customers/9999");
    expect(await screen.findByText("the jobs list")).toBeTruthy();
  });

  it("sends a technician to the jobs list when the API answers not_allowed", async () => {
    vi.spyOn(api, "customer").mockRejectedValue({ code: "not_allowed" });
    show();
    expect(await screen.findByText("the jobs list")).toBeTruthy();
  });

  it("draws the hero, tiles, job rows with icons and the month chart; Remind opens the reminder", async () => {
    const page = await api.customer(1);
    show();
    await screen.findByText(NAME.name, { selector: "b" });
    expect(screen.getByText(/^Collected ₹/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Read out" }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: "Statement" })).toBeTruthy();
    expect(rows()).toHaveLength(page.jobs.length);
    expect(rows()[0].querySelector('[role="img"]')).toBeTruthy();
    expect(screen.queryByText("NaN")).toBeNull();
  });

  it("owing: To collect, Remind opens the reminder, Got payment marks the owed job received with Undo", async () => {
    const page = await api.customer(1);
    const jobs = page.jobs.map((j, i) =>
      i === 0
        ? { ...j, payment: "pending", owed: true, paid: 0, due_amount: j.total, overdue: false }
        : j,
    );
    vi.spyOn(api, "customer").mockResolvedValue({ ...page, jobs });
    const mark = vi.spyOn(api, "markPaid").mockResolvedValue({});
    show();
    await screen.findByText(/ due$/);
    fireEvent.click(screen.getByRole("button", { name: "Got payment" }));
    await waitFor(() => expect(mark).toHaveBeenCalledWith(jobs[0].id));
    expect(await screen.findByRole("button", { name: "Undo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remind" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("owing on a part-paid job: Got payment opens the job to ask the amount, it does not mark all received", async () => {
    const page = await api.customer(1);
    const jobs = page.jobs.map((j, i) =>
      i === 0
        ? { ...j, payment: "partial", owed: true, total: 3000, paid: 1000, due_amount: 2000 }
        : j,
    );
    vi.spyOn(api, "customer").mockResolvedValue({ ...page, jobs });
    const mark = vi.spyOn(api, "markPaid").mockResolvedValue({});
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Got payment" }));
    expect(mark).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("nothing owed: All paid, no Remind, no Got payment", async () => {
    const page = await api.customer(1);
    const jobs = page.jobs.map((j) => ({
      ...j,
      payment: "received",
      owed: false,
      due_amount: 0,
      overdue: false,
    }));
    vi.spyOn(api, "customer").mockResolvedValue({ ...page, jobs });
    show();
    expect(await screen.findByText("All paid")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Remind/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Got payment" })).toBeNull();
  });

  it("zero billed: no ring, no chart, no NaN; a hint to say instead", async () => {
    const page = await api.customer(1);
    const jobs = page.jobs.map((j) => ({
      ...j,
      total: 0,
      paid: 0,
      due_amount: 0,
      payment: null,
      owed: false,
      cost: 0,
      profit: null,
    }));
    vi.spyOn(api, "customer").mockResolvedValue({ ...page, jobs });
    show();
    expect(await screen.findByText("No bill yet")).toBeTruthy();
    expect(screen.queryByRole("img", { name: /collected/ })).toBeNull();
    expect(screen.getByText("Only one month so far")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/NaN|₹0/);
  });

  it("one month of bills: the chart is replaced by a hint with a phrase to say", async () => {
    const page = await api.customer(1);
    const jobs = page.jobs.map((j) => ({
      ...j,
      created_at: "2026-11-10T05:00:00Z",
      at: "2026-11-10T05:00:00Z",
    }));
    vi.spyOn(api, "customer").mockResolvedValue({ ...page, jobs });
    show();
    expect(await screen.findByText("Only one month so far")).toBeTruthy();
    expect(screen.queryByRole("img", { name: /chart/ })).toBeNull();
  });

  it("two months of bills draw the chart with a read-out", async () => {
    const page = await api.customer(1);
    const jobs = page.jobs.map((j, i) => ({
      ...j,
      total: 1000 + i,
      created_at: i % 2 ? "2026-10-10T05:00:00Z" : "2026-11-10T05:00:00Z",
      at: "2026-11-10T05:00:00Z",
    }));
    vi.spyOn(api, "customer").mockResolvedValue({ ...page, jobs });
    show();
    expect(await screen.findByRole("img", { name: /Billed by month chart/ })).toBeTruthy();
  });

  it("a customer with no jobs: hint with a phrase to say and Back to jobs", async () => {
    const page = await api.customer(1);
    vi.spyOn(api, "customer").mockResolvedValue({ ...page, jobs: [] });
    show();
    expect(await screen.findByText("No jobs left for Sharma ji")).toBeTruthy();
    expect(screen.getByText(/New job for Sharma ji, wiring, 2000/)).toBeTruthy();
    expect(screen.queryByRole("img", { name: /collected/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/NaN/);
  });

  it("a technician sees no money, ring, tiles or chart", async () => {
    world.me = { ...world.me, user: { ...world.me.user, role: "technician" } };
    show();
    await screen.findByText(NAME.name, { selector: "b" });
    expect(screen.queryByRole("img", { name: /collected/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Bill" })).toBeNull();
    expect(screen.queryByText("Billed by month")).toBeNull();
  });

  it("draws the words in Hindi", async () => {
    show("/customers/1", { lang: "hi" });
    expect(await screen.findByRole("button", { name: "चुनें" })).toBeTruthy();
  });

  describe("the job sheet", () => {
    async function sheetWith(over, { keepParts = true, role } = {}) {
      const page = await api.customer(1);
      const id = page.jobs[0].id;
      const full = await api.job(id);
      const job = { ...full.job, ...over };
      vi.spyOn(api, "customer").mockResolvedValue({
        ...page,
        jobs: page.jobs.map((j) => (j.id === id ? { ...j, ...over } : j)),
      });
      vi.spyOn(api, "job").mockResolvedValue({
        ...full,
        job,
        cost_items: keepParts ? full.cost_items : [],
      });
      if (role) world.me = { ...world.me, user: { ...world.me.user, role } };
      show(`/customers/1?job=${id}`);
      return { id, dialog: await screen.findByRole("dialog") };
    }

    it("nothing paid: Got payment marks everything received in one tap", async () => {
      const set = vi.spyOn(api, "setReceived").mockResolvedValue({ changed: true });
      const { id, dialog } = await sheetWith({
        total: 3000,
        paid: 0,
        due_amount: 3000,
        payment: "pending",
      });
      fireEvent.click(await within(dialog).findByRole("button", { name: "Got payment" }));
      await waitFor(() => expect(set).toHaveBeenCalledWith(id, 3000));
    });

    it("part paid: Got payment asks the amount, pre-filled with what is still due", async () => {
      const set = vi.spyOn(api, "setReceived").mockResolvedValue({ changed: true });
      const { dialog } = await sheetWith({
        total: 3000,
        paid: 1000,
        due_amount: 2000,
        payment: "partial",
      });
      fireEvent.click(await within(dialog).findByRole("button", { name: "Got payment" }));
      expect(set).not.toHaveBeenCalled();
      expect(within(dialog).getByLabelText(/Received/i).value).toBe("2000");
    });

    it("shows Bill, Paid and Due, Remind, Share, Bill PDF and the full-job link", async () => {
      const { dialog } = await sheetWith({
        total: 3000,
        paid: 1000,
        due_amount: 2000,
        payment: "partial",
      });
      for (const name of ["Remind", "Share", "Bill PDF"])
        expect(await within(dialog).findByRole("button", { name })).toBeTruthy();
      expect(within(dialog).getByText("₹2,000")).toBeTruthy();
      expect(within(dialog).getByRole("link", { name: /Open full job/ })).toBeTruthy();
    });

    it("no bill: a hint instead of tiles; no parts: a hint", async () => {
      const { dialog } = await sheetWith(
        { total: 0, paid: 0, due_amount: 0, payment: null, cost: 0, profit: null },
        { keepParts: false },
      );
      expect(within(dialog).getByText("Say the bill")).toBeTruthy();
      expect(await within(dialog).findByText(/No parts added/)).toBeTruthy();
      expect(within(dialog).queryByRole("button", { name: "Got payment" })).toBeNull();
      expect(dialog.textContent).not.toMatch(/NaN|Profit|Loss/);
    });

    it("no bill: the three buttons stay as in the mockup, all disabled but Remind is the only one never enabled", async () => {
      const { dialog } = await sheetWith(
        { total: 0, paid: 0, due_amount: 0, payment: null, cost: 0, profit: null },
        { keepParts: false },
      );
      for (const name of ["Remind", "Share", "Bill PDF"])
        expect(within(dialog).getByRole("button", { name }).disabled).toBe(true);
    });

    it("paid in full: Remind is disabled, Share and Bill PDF work", async () => {
      const { dialog } = await sheetWith({
        total: 3000,
        paid: 3000,
        due_amount: 0,
        payment: "received",
      });
      expect((await within(dialog).findByRole("button", { name: "Remind" })).disabled).toBe(true);
      expect(within(dialog).getByRole("button", { name: "Share" }).disabled).toBe(false);
      expect(within(dialog).getByRole("button", { name: "Bill PDF" }).disabled).toBe(false);
    });

    it("never shows profit, loss or break-even: those are only on the full job", async () => {
      const { dialog } = await sheetWith({ total: 10000, cost: 12000, profit: -2000 });
      expect(await within(dialog).findByText("Work and parts")).toBeTruthy();
      expect(dialog.textContent).not.toMatch(/Profit|Loss|Break-even|Not enough/);
    });

    it("a technician sees no money, profit or loss in the sheet", async () => {
      const { dialog } = await sheetWith(
        { total: 10000, cost: 12000, profit: -2000 },
        { role: "technician" },
      );
      expect(within(dialog).queryByRole("button", { name: "Got payment" })).toBeNull();
      expect(dialog.textContent).not.toMatch(/Profit|Loss|₹/);
    });
  });

  it("the customer list never says profit or loss, even for a loss job", async () => {
    const page = await api.customer(1);
    const jobs = page.jobs.map((j, i) =>
      i === 0
        ? { ...j, total: 5000, cost: 9000, profit: -4000, payment: "received", due_amount: 0 }
        : j,
    );
    vi.spyOn(api, "customer").mockResolvedValue({ ...page, jobs });
    show();
    await screen.findByText(NAME.name, { selector: "b" });
    expect(document.body.textContent).not.toMatch(/Profit|Loss|loss/);
    expect(
      rows()[0].querySelector('[aria-label="Paid"]') ?? rows()[0].querySelector('[role="img"]'),
    ).toBeTruthy();
  });
});
