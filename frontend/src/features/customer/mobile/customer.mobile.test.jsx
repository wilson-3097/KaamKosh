// @vitest-environment jsdom
// The phone's customer page on the mock world, with the customer page answer fed by hand.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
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
  return <output data-testid="where">{l.pathname + l.search}</output>;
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

const rows = () => [...document.querySelectorAll(".cj-mlist [data-job]")];

async function soloCustomer() {
  const { jobs } = await api.jobs();
  for (const id of new Set(jobs.map((job) => job.customer_id).filter(Boolean))) {
    const page = await api.customer(id);
    if (page.jobs.length === 1) return page;
  }
  throw new Error("no customer with one job");
}

describe("MobileCustomer", () => {
  it("draws the header, the totals and one row per job; a tap opens the job and Back returns", async () => {
    const page = await api.customer(1);
    show();
    expect(await screen.findByRole("heading", { name: "Sharma ji" })).toBeTruthy();
    expect(screen.getByText(new RegExp(`${page.jobs.length} jobs$`))).toBeTruthy();
    expect(rows()).toHaveLength(page.jobs.length);
    expect(screen.queryByRole("button", { name: /merge|remind|call|edit/i })).toBeNull();
    fireEvent.click(rows()[0]);
    expect(screen.getByTestId("where").textContent).toBe(
      `/customers/1?job=${rows()[0]?.dataset.job ?? page.jobs[0].id}`,
    );
    const back = await screen.findByRole("link", { name: "Back to Sharma ji" });
    await waitFor(() => expect(document.querySelector(".jd-main")).toBeTruthy());
    fireEvent.click(back);
    await waitFor(() => expect(rows()).toHaveLength(page.jobs.length));
  });

  it("Select (icon) ticks rows, confirms, deletes and Undo restores", async () => {
    const page = await api.customer(1);
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Select" }));
    fireEvent.click(rows()[0]);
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
      await screen.findByRole("heading", { name: "Sharma ji" });
      fireEvent.pointerDown(rows()[0]);
      act(() => {
        vi.advanceTimersByTime(700);
      });
      fireEvent.pointerUp(rows()[0]);
      fireEvent.click(rows()[0]);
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
    expect(screen.getByText(/· 1 job$/)).toBeTruthy();
  });

  it("a technician never sees Select", async () => {
    world.me = { ...world.me, user: { ...world.me.user, role: "technician" } };
    show();
    await screen.findByRole("heading", { name: "Sharma ji" });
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

  it("draws the words in Hindi", async () => {
    show("/customers/1", { lang: "hi" });
    expect(await screen.findByRole("button", { name: "चुनें" })).toBeTruthy();
  });
});
