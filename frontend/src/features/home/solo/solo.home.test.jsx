// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import MobileSoloHome from "./MobileSoloHome.tsx";
import WebSoloHome from "./WebSoloHome.tsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true })); // reduced motion: the count-up shows its end value
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show(ui) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial="en">
        <MemoryRouter initialEntries={["/home"]}>
          <StaticVoice name="idle">{ui}</StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("solo Home", () => {
  it("phone: three stat tiles, Needs you with one action each, Today grid, the hold pill", async () => {
    show(<MobileSoloHome />);
    const brief = await api.brief();
    expect(
      await screen.findByRole("heading", { name: /^Good (morning|afternoon|evening), Imran$/ }),
    ).toBeTruthy();
    const stats = await waitFor(() => {
      const found = document.querySelector("[data-part=stats]");
      expect(found).toBeTruthy();
      return found;
    });
    expect(stats.textContent).toContain(money(brief.pending_total));
    for (const label of ["To collect", "Earned", "Open jobs"]) {
      expect(within(stats).getByText(label)).toBeTruthy();
    }
    expect(stats.textContent).not.toMatch(/Profit|Loss/);
    expect(stats.textContent).not.toContain("NaN");
    expect(stats.querySelector("a[href='/hisaab']")).toBeTruthy();
    expect(stats.querySelector("a[href^='/jobs?payment=due']")).toBeTruthy();
    const needs = document.querySelector("[data-part=needs]");
    expect(within(needs).getByRole("heading", { name: "Needs you" })).toBeTruthy();
    const cards = needs.querySelectorAll("[data-need]");
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      const kind = card.getAttribute("data-kind");
      const action = card.querySelector("button") ?? card.querySelectorAll("a")[1];
      expect(action.textContent).toBe({ owed: "Remind", nobill: "Add bill" }[kind]);
    }
    const slips = document.querySelectorAll("[data-part=today] a[data-job]");
    expect(slips.length).toBeGreaterThan(0);
    expect(slips[0].getAttribute("href")).toMatch(/^\/jobs\/\d+$/);
    expect(screen.getByRole("button", { name: "New job" })).toBeTruthy();
    expect(document.querySelector("[data-dock=voice]")).toBeTruthy();
  });

  it("phone: Remind opens the reminder sheet of that job", async () => {
    show(<MobileSoloHome />);
    const remind = await screen.findAllByRole("button", { name: "Remind" });
    fireEvent.click(remind[0]);
    expect(await screen.findByRole("button", { name: /Reminder/ })).toBeTruthy();
  });

  it("phone: nothing owed shows All paid up; no open jobs shows the Today hint", async () => {
    const { jobs } = await api.jobs({});
    const done = jobs.map((j) => ({
      ...j,
      status: "completed",
      owed: false,
      payment: "received",
      due_amount: 0,
      profit: 10,
    }));
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: done });
    show(<MobileSoloHome />);
    expect(await screen.findByText("All paid up")).toBeTruthy();
    expect(screen.getByText("No open jobs today")).toBeTruthy();
    expect(document.querySelector("[data-need]")).toBeNull();
  });

  it("phone: a job at a loss is no need and shows no loss or profit text", async () => {
    const { jobs } = await api.jobs({});
    const done = jobs.map((j, k) => ({
      ...j,
      status: "completed",
      owed: false,
      payment: "received",
      due_amount: 0,
      cost: k === 0 ? 900 : 0,
      profit: k === 0 ? -500 : 10,
    }));
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: done });
    show(<MobileSoloHome />);
    expect(await screen.findByText("All paid up")).toBeTruthy();
    expect(document.querySelector("[data-need]")).toBeNull();
    expect(document.body.textContent).not.toMatch(/\bLoss\b|\bProfit\b/);
  });

  it("phone: a brand-new account shows the first-run hint and no NaN", async () => {
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: [] });
    show(<MobileSoloHome />);
    expect(await screen.findByText("No jobs yet")).toBeTruthy();
    expect(document.body.textContent).not.toContain("NaN");
  });

  it("web: layout A, the command bar over the day, the money to collect and who needs you", async () => {
    show(<WebSoloHome />);
    const brief = await api.brief();
    const collect = await waitFor(() => {
      const found = document.querySelector("a.sh-collect");
      expect(found).toBeTruthy();
      return found;
    });
    expect(collect.textContent).toContain(money(brief.pending_total));
    expect(screen.getByText("Your day")).toBeTruthy();
    expect(screen.getByText("Needs you")).toBeTruthy();
    expect(document.querySelectorAll(".sh-row a[href^='/jobs/']").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });

  it("web: a brand-new account shows the first-run card, no NaN", async () => {
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: [], groups: [], counts: {}, shown: 0 });
    vi.spyOn(api, "homeDay").mockResolvedValue({
      day: "2026-12-12",
      totals: {},
      feed: [],
      owed: [],
      no_bill: [],
      upcoming: [],
    });
    show(<WebSoloHome />);
    expect(await screen.findByText("Your day starts with one sentence")).toBeTruthy();
    expect(document.body.textContent).not.toContain("NaN");
  });

  it("a failed brief shows the error and Retry, not a skeleton", async () => {
    vi.spyOn(api, "brief").mockRejectedValue(new Error("x"));
    show(<MobileSoloHome />);
    expect(await screen.findByText("Could not load this.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
  });
});
