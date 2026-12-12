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
  it("speaks Hindi", async () => {
    await as("raju");
    show("/jobs", { lang: "hi" });
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Job card"),
    );
  });
});

describe("MobileShopJob", () => {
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
    // the page's back link and the tab bar both say Home: the back link comes first
    expect(
      screen.getAllByRole("link", { name: "Home", hidden: true })[0].getAttribute("href"),
    ).toBe("/home");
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

  it("each of the three reasons sends no with that reason", async () => {
    for (const [label, reason] of [
      ["Customer said no", "customer_refused"],
      ["Amount is wrong", "wrong_amount"],
      ["Not needed", "not_needed"],
    ]) {
      freshWorld();
      await as("meena");
      const detail = await api.job(139);
      const request = detail.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
      const spy = vi.spyOn(api, "decide");
      const view = show("/jobs/139", { state: { decide: request.id, from: "home" } });
      fireEvent.click(await screen.findByRole("button", { name: label }));
      await waitFor(() => expect(screen.getByText("HOME PAGE")).toBeTruthy());
      expect(spy).toHaveBeenCalledWith(request.id, { decision: "no", reason });
      spy.mockRestore();
      view.unmount();
      cleanup();
    }
  });

  it("the scrim closes the sheet and goes Home without deciding", async () => {
    await as("meena");
    const detail = await api.job(139);
    const request = detail.timeline.find((i) => i.kind === "cost_request" && i.decision === null);
    const spy = vi.spyOn(api, "decide");
    show("/jobs/139", { state: { decide: request.id, from: "home" } });
    await screen.findByText("Why not?");
    const scrim = document.querySelector('[data-part="scrim"]');
    expect(scrim).toBeTruthy();
    fireEvent.pointerDown(scrim);
    fireEvent.click(scrim);
    await waitFor(() => expect(screen.getByText("HOME PAGE")).toBeTruthy());
    expect(spy).not.toHaveBeenCalled();
  });

  it("a job that is not there goes back to the list", async () => {
    await as("raju");
    show("/jobs/99999");
    expect(await screen.findByRole("heading", { name: "Job cards" })).toBeTruthy();
  });
});
