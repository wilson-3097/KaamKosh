// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { moneyJobs } from "@/lib/format.js";
import MobileHome from "./MobileHome.jsx";
import MobileTileList from "./MobileTileList.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("meena");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Where() {
  const at = useLocation();
  return <output data-testid="where">{`${at.pathname}|${JSON.stringify(at.state)}`}</output>;
}

function show(path, { lang = "en", voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/home" element={<MobileHome />} />
              <Route path="/home/:tile" element={<MobileTileList />} />
              <Route path="*" element={<Where />} />
            </Routes>
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("MobileHome", () => {
  it("draws the today box, four tiles that open their lists, and the dock", async () => {
    show("/home");
    expect(await screen.findByText(/^Today · /)).toBeTruthy();
    const summary = await api.summary();
    for (const tile of ["open", "late", "parts", "awaiting"]) {
      expect(document.querySelector(`[data-tile="${tile}"]`).getAttribute("href")).toBe(
        `/home/${tile}`,
      );
    }
    expect(document.querySelector('[data-tile="open"]').textContent).toContain(
      String(summary.counts.open),
    );
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "All job cards" }).getAttribute("href")).toBe("/jobs");
  });

  it("OK on a row confirms that job and shows the answer", async () => {
    const present = vi.fn();
    show("/home", { voice: { present } });
    const card = await screen.findByText(/^Awaiting your OK/);
    const rows = card.closest("[data-part=awaiting]").querySelectorAll("[data-job]");
    const id = Number(rows[0].getAttribute("data-job"));
    const spy = vi.spyOn(api, "confirmJob");
    fireEvent.click(within(rows[0]).getByRole("button", { name: "OK" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(id);
  });

  it("OK all confirms everything", async () => {
    const present = vi.fn();
    show("/home", { voice: { present } });
    const spy = vi.spyOn(api, "confirmAll");
    fireEvent.click(await screen.findByRole("button", { name: "OK all" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("a failed OK keeps the row and says so", async () => {
    show("/home");
    vi.spyOn(api, "confirmAll").mockRejectedValue(
      Object.assign(new Error("x"), { code: "network" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "OK all" }));
    expect((await screen.findByRole("alert")).textContent).toContain("No network");
    expect(screen.getByRole("button", { name: "OK all" })).toBeTruthy();
  });

  it("OK on a cost request approves it", async () => {
    const present = vi.fn();
    show("/home", { voice: { present } });
    const card = await waitFor(() => {
      const found = document.querySelector("[data-part=cost-request]");
      expect(found).toBeTruthy();
      return found;
    });
    const spy = vi.spyOn(api, "decide");
    fireEvent.click(within(card).getByRole("button", { name: "OK" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith(Number(card.getAttribute("data-update")), {
      decision: "yes",
    });
  });

  it("No on a cost request opens the job with the decide state", async () => {
    show("/home");
    const card = await waitFor(() => {
      const found = document.querySelector("[data-part=cost-request]");
      expect(found).toBeTruthy();
      return found;
    });
    fireEvent.click(within(card).getByRole("link", { name: "No" }));
    const where = (await screen.findByTestId("where")).textContent;
    expect(where).toContain("/jobs/");
    expect(where).toContain(`"decide":${card.getAttribute("data-update")}`);
    expect(where).toContain('"from":"home"');
  });

  it("a cost request on a job waiting for parts does not say work is not waiting", async () => {
    show("/home");
    const card = await waitFor(() => {
      const found = document.querySelector("[data-part=cost-request]");
      expect(found).toBeTruthy();
      return found;
    });
    expect(card.textContent).not.toContain("work is not waiting");
  });

  it("a cost request on a job not waiting for parts says work is not waiting", async () => {
    const realJob = api.job.bind(api);
    vi.spyOn(api, "job").mockImplementation(async (id) => {
      const real = await realJob(id);
      return { ...real, job: { ...real.job, status: "in_progress" } };
    });
    show("/home");
    const card = await waitFor(() => {
      const found = document.querySelector("[data-part=cost-request]");
      expect(found).toBeTruthy();
      return found;
    });
    expect(card.textContent).toContain("work is not waiting");
  });

  it("the pending-money banner shows the total and count and links to Hisaab", async () => {
    const real = await api.jobs();
    const jobs = real.jobs.map((j, i) =>
      i < 2 ? { ...j, payment: "pending", total: 1000 } : { ...j, payment: "received" },
    );
    vi.spyOn(api, "jobs").mockResolvedValue({ ...real, jobs });
    show("/home");
    const link = await screen.findByRole("link", { name: /Pending money/ });
    expect(link.getAttribute("href")).toBe("/hisaab");
    expect(link.textContent).toContain(moneyJobs("en", 2000, 2));
  });

  it("speaks Hindi as the Hindi artboard words it", async () => {
    show("/home", { lang: "hi" });
    expect(await screen.findByRole("button", { name: "सब OK" })).toBeTruthy();
    expect(screen.getByText("सारे job card")).toBeTruthy();
  });
});

describe("MobileTileList", () => {
  it("the late list has its title with the count, its line and job cards", async () => {
    show("/home/late");
    const summary = await api.summary();
    const n = summary.tiles.overdue.length;
    expect(await screen.findByRole("heading", { name: `Late · ${n}` })).toBeTruthy();
    expect(screen.getByText("Due day has passed and the job is not completed.")).toBeTruthy();
    expect(document.querySelectorAll("[data-job][data-late=true]")).toHaveLength(n);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/home");
  });

  it("the parts list shows the jobs that wait for parts", async () => {
    show("/home/parts");
    const summary = await api.summary();
    expect(
      await screen.findByRole("heading", {
        name: `Parts wait · ${summary.tiles.waiting_parts.length}`,
      }),
    ).toBeTruthy();
    expect(document.querySelectorAll("a[data-job]")).toHaveLength(
      summary.tiles.waiting_parts.length,
    );
  });
});
