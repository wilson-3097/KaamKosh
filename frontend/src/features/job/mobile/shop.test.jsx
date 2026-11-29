// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import MobileShopJobs from "@/features/jobs/mobile/MobileShopJobs.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileShopJob from "./MobileShopJob.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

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

function show(path, { lang = "en", state, voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[{ pathname: path, state }]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/jobs" element={<MobileShopJobs />} />
              <Route path="/jobs/:id" element={<MobileShopJob />} />
              <Route path="/home" element={<p>HOME PAGE</p>} />
            </Routes>
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("MobileShopJobs", () => {
  it("lists the open jobs with their count, status then Late", async () => {
    await as("raju");
    const { container } = show("/jobs");
    await waitFor(() => {
      const found = container.querySelectorAll("a[data-job]");
      expect(found.length).toBeGreaterThan(0);
      return found;
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        `Open jobs · ${container.querySelectorAll("a[data-job]").length}`,
      ),
    );
    const all = container.querySelectorAll("a[data-job]");
    expect(all.length).toBeGreaterThan(1);
    for (const card of all) expect(card.getAttribute("data-status")).not.toBe("completed");
    const late = container.querySelector('[data-late="true"]');
    expect(late).toBeTruthy();
    const badges = [...late.querySelectorAll("[data-tone]")].map((b) => b.textContent);
    expect(badges.at(-1)).toBe("Late");
    expect(badges.length).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });

  it("speaks Hindi", async () => {
    await as("raju");
    show("/jobs", { lang: "hi" });
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^खुले job · \d+$/),
    );
  });
});

describe("MobileShopJob", () => {
  it("draws a completed, confirmed job: header, badges, fields and every timeline state", async () => {
    await as("raju");
    const { container } = show("/jobs/126");
    expect(await screen.findByText("Job 126")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Jobs" })).toBeTruthy();
    expect(screen.getAllByText("Completed").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Confirmed").length).toBeGreaterThan(0);
    expect(screen.getByText("Repeat")).toBeTruthy();
    expect(screen.getByText("Assigned")).toBeTruthy();
    expect(screen.getAllByText("Paid").length).toBeGreaterThan(0);
    expect(screen.getByText("Updates")).toBeTruthy();
    expect(screen.getByText("Opened the job card")).toBeTruthy();
    expect(screen.getByText("Employer attested")).toBeTruthy();
    expect(screen.getByText(/Only Meena can change this job now/)).toBeTruthy();
    expect(container.querySelector('[data-update="confirmed"]')).toBeTruthy();
    // technician: nothing to press on a request
    expect(screen.queryByRole("button", { name: "No" })).toBeNull();
  });

  it("shows a pending cost request with No and OK only to the manager", async () => {
    await as("raju");
    const first = show("/jobs/139");
    await screen.findByText("Cost request");
    expect(screen.queryByRole("button", { name: "No" })).toBeNull();
    expect(screen.queryByRole("button", { name: "OK" })).toBeNull();
    first.unmount();
    cleanup();
    await as("meena");
    show("/jobs/139");
    expect(await screen.findByRole("button", { name: "No" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "OK" })).toBeTruthy();
  });

  it("OK approves the request and presents the answer", async () => {
    await as("meena");
    const present = vi.fn();
    const spy = vi.spyOn(api, "decide");
    show("/jobs/139", { voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "OK" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(expect.any(Number), { decision: "yes" });
  });

  it("opens the reasons sheet from router state; a reason sends no with that reason and goes Home", async () => {
    await as("meena");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
    const present = vi.fn();
    const spy = vi.spyOn(api, "decide");
    show("/jobs/139", { state: { decide: request.id, from: "home" }, voice: { present } });
    expect(await screen.findByText("Why not?")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Home", hidden: true })).toBeTruthy();
    for (const word of ["Customer said no", "Amount is wrong", "Not needed", "Cancel"]) {
      expect(screen.getByRole("button", { name: word })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Amount is wrong" }));
    await waitFor(() => expect(screen.getByText("HOME PAGE")).toBeTruthy());
    expect(spy).toHaveBeenCalledWith(request.id, { decision: "no", reason: "wrong_amount" });
    expect(present).toHaveBeenCalled();
  });

  it("Cancel closes the sheet without deciding", async () => {
    await as("meena");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
    const spy = vi.spyOn(api, "decide");
    show("/jobs/139", { state: { decide: request.id, from: "home" } });
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.getByText("HOME PAGE")).toBeTruthy());
    expect(spy).not.toHaveBeenCalled();
  });

  it("never opens the sheet for a technician", async () => {
    await as("raju");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request");
    show("/jobs/139", { state: { decide: request.id, from: "home" } });
    await screen.findByText("Cost request");
    expect(screen.queryByText("Why not?")).toBeNull();
  });

  it("shows a sent-back request with its reason", async () => {
    await as("meena");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request");
    await api.decide(request.id, { decision: "no", reason: "not_needed" });
    show("/jobs/139");
    expect(await screen.findByText(/sent back by Meena/)).toBeTruthy();
    expect(screen.getByText(/Not needed/)).toBeTruthy();
  });

  it("a job that is not there goes back to the list", async () => {
    await as("raju");
    show("/jobs/99999");
    expect(await screen.findByText(/Open jobs/)).toBeTruthy();
  });
});
