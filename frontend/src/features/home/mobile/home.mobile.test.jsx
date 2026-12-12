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
import MobileHome from "./MobileHome.jsx";
import MobileTileList from "./MobileTileList.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));
const bill = vi.hoisted(() => ({ calls: [] }));
vi.mock("@/features/bill/mobile/BillSheet.jsx", () => ({
  default: (props) => {
    bill.calls.push(props);
    return null;
  },
}));

beforeEach(async () => {
  // Reduced motion: the count-ups show their final figure at once.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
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
  it("draws the greeting, the server's brief, the day strip, and the dock", async () => {
    show("/home");
    const brief = await api.brief();
    expect(
      await screen.findByRole("heading", { name: /^Good (morning|afternoon|evening), Meena$/ }),
    ).toBeTruthy();
    expect(await screen.findByText(brief.line.en)).toBeTruthy();
    const strip = document.querySelector("[data-part=today]");
    expect(
      [...strip.querySelectorAll("[data-cell]")].map((c) => c.getAttribute("data-cell")),
    ).toEqual(["done", "earned", "pending", "approve"]);
    expect(strip.textContent).toContain(money(brief.pending_total));
    expect(document.querySelector("[data-tile]")).toBeNull();
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "All job cards" }).getAttribute("href")).toBe("/jobs");
  });

  it("the waiting card counts the jobs, shows each one's payment, and a check on each row", async () => {
    show("/home");
    const summary = await api.summary();
    const n = summary.to_confirm.length;
    const card = (await screen.findByText(`Finished jobs to approve · ${n}`)).closest(
      "[data-part=awaiting]",
    );
    expect(card.querySelectorAll("[data-job]")).toHaveLength(n);
    expect(within(card).getAllByRole("button", { name: "Confirm" })).toHaveLength(n);
    expect(within(card).getByRole("button", { name: `Confirm all ${n}` })).toBeTruthy();
  });

  it("the check on a row confirms that job only", async () => {
    const present = vi.fn();
    show("/home", { voice: { present } });
    const one = vi.spyOn(api, "confirmJob");
    const all = vi.spyOn(api, "confirmAll");
    const row = (await screen.findAllByRole("button", { name: "Confirm" }))[0].closest(
      "[data-job]",
    );
    fireEvent.click(within(row).getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(one).toHaveBeenCalledWith(Number(row.getAttribute("data-job")));
    expect(all).not.toHaveBeenCalled();
  });

  it("Confirm all confirms everything and shows the answer", async () => {
    const present = vi.fn();
    show("/home", { voice: { present } });
    const spy = vi.spyOn(api, "confirmAll");
    fireEvent.click(await screen.findByRole("button", { name: /^Confirm all \d+$/ }));
    await waitFor(() => expect(present).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("a failed Confirm all keeps the card and says so", async () => {
    show("/home");
    vi.spyOn(api, "confirmAll").mockRejectedValue(
      Object.assign(new Error("x"), { code: "network" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: /^Confirm all \d+$/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("No network");
    expect(screen.getByRole("button", { name: /^Confirm all \d+$/ })).toBeTruthy();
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
    fireEvent.click(within(card).getByRole("button", { name: "Approve" }));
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
    fireEvent.click(within(card).getByRole("button", { name: "Send back" }));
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

  it("pending money: the server's total and count, most owed first, a Remind per row", async () => {
    show("/home");
    const brief = await api.brief();
    const list = await api.jobs({ payment: "due", sort: "due_high" });
    const card = (await screen.findByText("Pending money")).closest("[data-part=owed]");
    expect(card.textContent).toContain(money(brief.pending_total));
    expect(card.textContent).toContain(`${list.shown} job`);
    const rows = [...card.querySelectorAll("[data-owed]")];
    expect(rows.map((row) => Number(row.getAttribute("data-owed")))).toEqual(
      list.groups.flatMap((group) => group.ids),
    );
    for (const row of rows)
      expect(within(row).getByRole("button", { name: "Remind" })).toBeTruthy();
  });

  it("Remind opens the bill sheet for that job in remind mode", async () => {
    show("/home");
    const card = (await screen.findByText("Pending money")).closest("[data-part=owed]");
    const row = card.querySelector("[data-owed]");
    fireEvent.click(within(row).getByRole("button", { name: "Remind" }));
    expect(bill.calls.at(-1)).toMatchObject({
      open: true,
      jobId: Number(row.getAttribute("data-owed")),
      kind: "remind",
    });
  });

  it("says what the card is for: finished jobs the manager approves, never Awaiting OK", async () => {
    show("/home");
    const n = (await api.summary()).to_confirm.length;
    expect(await screen.findByText(`Finished jobs to approve · ${n}`)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Awaiting|Waiting for (your )?OK/);
  });

  it("says it in Hindi as the work that is finished and needs the manager's approval", async () => {
    show("/home", { lang: "hi" });
    const n = (await api.summary()).to_confirm.length;
    expect(await screen.findByText(`मंज़ूरी के लिए पूरे हुए काम · ${n}`)).toBeTruthy();
  });

  it("speaks Hindi as the Hindi artboard words it", async () => {
    show("/home", { lang: "hi" });
    expect(await screen.findByRole("button", { name: /^सभी \d+ confirm करें$/ })).toBeTruthy();
    expect(screen.getByText("सारे job card")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "याद दिलाएँ" }).length).toBeGreaterThan(0);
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
    expect(
      within(document.querySelector("main"))
        .getByRole("link", { name: "Home" })
        .getAttribute("href"),
    ).toBe("/home");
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
