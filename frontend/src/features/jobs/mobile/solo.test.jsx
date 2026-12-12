// @vitest-environment jsdom
// The solo worker's phone pages on the mock world: Jobs, the job page, Pending money.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setAdapter, setMockDelay } from "@/api";
import { apiError } from "@/api/errors.js";
import { mockAdapter } from "@/api/mock/index.js";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import MobileSoloJob from "@/features/job/mobile/MobileSoloJob.jsx";
import MobilePending from "@/features/pending/mobile/MobilePending.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileSoloJobs from "./MobileSoloJobs.jsx";
import { PayIcon } from "./soloParts.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));
const spoken = vi.hoisted(() => ({ toggle: vi.fn(), save: vi.fn(), export: vi.fn() }));
vi.mock("@/features/voice/useSpeak.ts", () => ({
  useSpeak: () => ({ speaking: false, toggle: spoken.toggle, stop: vi.fn() }),
}));
vi.mock("@/lib/download.js", () => ({ saveBlob: spoken.save }));

beforeEach(async () => {
  // Only the clock of the page is pinned: timers and promises stay real.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(CANVAS_NOW);
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setAdapter(null);
  vi.useRealTimers();
});

const here = { path: "" };
function Where() {
  here.path = useLocation().pathname;
  return null;
}

function show({ lang = "en", path = "/jobs", voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle" value={voice}>
            <Routes>
              <Route path="/jobs" element={<MobileSoloJobs />} />
              <Route path="/jobs/:id" element={<MobileSoloJob />} />
              <Route path="/pending" element={<MobilePending />} />
            </Routes>
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

/** Answer like the mock, except for the calls in `over`. */
// The job page opens with its rows closed: open every one.
function _openRows() {
  for (const button of document.querySelectorAll(
    '[data-part="job-rows"] button[aria-expanded="false"]',
  ))
    fireEvent.click(button);
}

function adapt(over) {
  setAdapter((name, request) => over[name]?.(request) ?? mockAdapter(name, request));
}

describe("Jobs", () => {
  // Reduced motion: the pending figure shows its number at once instead of counting up.
  beforeEach(() => vi.stubGlobal("matchMedia", () => ({ matches: true })));
  const ready = () => screen.findByText("Gupta ji");
  const card = (id) => document.querySelector(`[data-job="${id}"]`).closest("[data-row]");
  const rows = () => [...document.querySelectorAll("[data-row]")];
  const names = () => rows().map((row) => row.querySelector("a").textContent);
  const group = (name) => rows().find((row) => row.querySelector("a").textContent === name);

  it("draws one row per customer, newest first", async () => {
    show();
    await ready();
    expect(names()).toEqual([
      "Gupta ji",
      "Mehta ji",
      "Yadav ji",
      "Rao ji",
      "Nair ji",
      "Sharma ji",
      "Bose ji",
    ]);
  });

  it("puts a number-only chip on a customer with several jobs and none on the rest", async () => {
    show();
    await ready();
    for (const name of ["Nair ji", "Sharma ji"]) {
      const chip = within(group(name)).getByRole("img", { name: "2 jobs" });
      expect(chip.textContent).toBe("2");
    }
    expect(screen.getAllByRole("img", { name: /jobs$/ })).toHaveLength(2);
  });

  it("opens a group in place, lists its jobs with a link to the customer, and a job opens the job", async () => {
    show();
    await ready();
    const nair = group("Nair ji");
    const head = nair.firstElementChild;
    expect(head.getAttribute("aria-expanded")).toBe("false");
    expect(nair.querySelectorAll("[data-kid]")).toHaveLength(0);
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("true");
    const kids = nair.querySelectorAll("[data-kid]");
    expect(kids).toHaveLength(2);
    expect(here.path).toBe("/jobs");
    expect(
      within(nair).getByRole("link", { name: "Open Nair ji, all 2 jobs" }).getAttribute("href"),
    ).toMatch(/^\/customers\/\d+$/);
    fireEvent.click(kids[0]);
    expect(here.path).toBe(`/jobs/${kids[0].dataset.job}`);
  });

  it("opens a lone job from its row, and the customer page from a group's name", async () => {
    show();
    await ready();
    expect(card(8).querySelector("a").getAttribute("href")).toBe("/jobs/8");
    expect(group("Sharma ji").querySelector("a").getAttribute("href")).toMatch(
      /^\/customers\/\d+$/,
    );
    fireEvent.click(within(card(9)).getByText(/Replaced the geyser thermostat/));
    expect(here.path).toBe("/jobs/9");
  });

  it("shows the bill with a colour word, and Paid when nothing is owed", async () => {
    show();
    await ready();
    expect(within(card(8)).getByText("₹400")).toBeTruthy();
    expect(within(card(8)).getByRole("img", { name: "Pending" })).toBeTruthy();
    expect(within(card(8)).getByText("₹400 due")).toBeTruthy();
    expect(within(card(9)).getByText("₹650")).toBeTruthy();
    expect(within(card(9)).getByText("Paid")).toBeTruthy();
    expect(within(card(9)).queryByRole("button")).toBeNull();
  });

  it("has no Mine tab or filter on the page", async () => {
    show();
    await ready();
    expect(screen.queryByText(/^Mine/)).toBeNull();
  });

  it("shows the state chip as plain text with no help bulb", async () => {
    show();
    await ready();
    expect(within(card(8)).getByRole("img", { name: "Pending" }).closest("button")).toBeNull();
    expect(within(card(8)).queryByText("Pending")).toBeNull();
  });

  it("calls a bill that is owed with nothing said about payment Pending", async () => {
    const real = await api.jobs();
    adapt({
      jobs: () =>
        Promise.resolve({
          ...real,
          jobs: real.jobs.map((job) =>
            job.id === 9 ? { ...job, payment: null, owed: true, paid: 0, due_amount: 650 } : job,
          ),
        }),
    });
    show();
    await ready();
    expect(within(card(9)).getByRole("img", { name: "Pending" })).toBeTruthy();
    expect(within(card(9)).getByText("₹650")).toBeTruthy();
  });

  it("says Part paid for a partial payment and Late for an overdue one", async () => {
    const real = await api.jobs();
    adapt({
      jobs: () =>
        Promise.resolve({
          ...real,
          jobs: real.jobs.map((job) => {
            if (job.id === 8) return { ...job, payment: "partial", due_amount: 150, owed: true };
            if (job.id === 6) return { ...job, overdue: true };
            return job;
          }),
        }),
    });
    show();
    await ready();
    const part = within(card(8));
    expect(part.getByRole("img", { name: "Part paid" })).toBeTruthy();
    expect(part.getByText("₹150 due")).toBeTruthy();
    expect(part.getByText("₹400")).toBeTruthy();
    expect(within(card(6)).getByRole("img", { name: "Late" })).toBeTruthy();
  });

  it("draws Part paid for a partial payment", () => {
    render(
      <LanguageProvider initial="en">
        <PayIcon payment="partial" />
      </LanguageProvider>,
    );
    expect(screen.getByRole("img", { name: "Part paid" })).toBeTruthy();
  });

  it("shows the amounts on the cards and no separate owed line", async () => {
    show();
    await ready();
    expect(document.querySelector('[data-part="owed"]')).toBeNull();
    expect(screen.queryByRole("button", { name: /Pending money|Show pending/ })).toBeNull();
    expect(within(card(8)).getByText("₹400")).toBeTruthy();
    expect(within(card(6)).getByText("₹250")).toBeTruthy();
  });

  it("top-right icons all respond: read-out, Cards / List (remembered), Export", async () => {
    localStorage.clear();
    adapt({
      exportJobs: async (...a) => {
        spoken.export(...a);
        return { filename: "jobs.pdf", blob: new Blob(["x"]) };
      },
    });
    show();
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Read out what is owed" }));
    expect(spoken.toggle).toHaveBeenCalledWith(expect.stringContaining("₹650"));
    expect(screen.getByRole("radio", { name: "Cards" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "List" }));
    expect(screen.getByRole("radio", { name: "List" }).getAttribute("aria-checked")).toBe("true");
    expect(localStorage.getItem("kk.jobsView")).toBe("list");
    expect(document.querySelector("[data-meter]")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Cards" }));
    expect(localStorage.getItem("kk.jobsView")).toBe("cards");
    fireEvent.click(screen.getByRole("button", { name: /Export/ }));
    await waitFor(() => expect(spoken.save).toHaveBeenCalled());
  });

  it("tints the row of the job just saved while its reply is open", async () => {
    show({ voice: { highlightJobId: 9 } });
    await ready();
    expect(card(9).hasAttribute("data-highlight")).toBe(true);
    expect(card(8).hasAttribute("data-highlight")).toBe(false);
  });

  it("names a job with no customer", async () => {
    adapt({
      jobs: async (request) => {
        const { jobs } = await mockAdapter("jobs", request);
        return { jobs: [{ ...jobs[0], customer: null, customer_hi: null }] };
      },
    });
    show({ lang: "hi" });
    expect(await screen.findByText("बिना ग्राहक")).toBeTruthy();
  });

  it("draws the empty state when nothing is saved", async () => {
    adapt({ jobs: async () => ({ jobs: [] }) });
    show();
    expect(await screen.findByText("No jobs saved yet")).toBeTruthy();
    expect(screen.getByText("Mehta ji, fan fitting 800")).toBeTruthy();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("button", { name: /Pending money/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });

  it("draws still rows while loading", () => {
    adapt({ jobs: () => new Promise(() => {}) });
    show();
    expect(screen.getByRole("status", { name: "Loading" }).getAttribute("aria-busy")).toBe("true");
  });

  it("says it is offline and shows saved jobs, with no claim about syncing", async () => {
    show();
    await ready();
    const offline = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    fireEvent(window, new Event("offline"));
    const strip = screen.getByText("You are offline. Showing saved jobs.");
    expect(strip.textContent).not.toMatch(/sync/i);
    offline.mockRestore();
    fireEvent(window, new Event("online"));
  });

  it("says it failed and Retry reads the list again", async () => {
    let calls = 0;
    adapt({
      jobs: (request) => {
        calls += 1;
        return calls === 1 ? Promise.reject(apiError("network")) : mockAdapter("jobs", request);
      },
    });
    show();
    expect(await screen.findByText("Can't reach the server. Check your connection.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await ready()).toBeTruthy();
  });

  it("keeps the old list when a refresh fails", async () => {
    let calls = 0;
    adapt({
      jobs: (request) => {
        calls += 1;
        return calls === 1 ? mockAdapter("jobs", request) : Promise.reject(apiError("network"));
      },
    });
    const { client } = show();
    await ready();
    await client.refetchQueries({ queryKey: ["jobs"] });
    expect(calls).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Gupta ji")).toBeTruthy();
    expect(screen.queryByText("Could not load this.")).toBeNull();
  });

  it("reads the list again every 5 seconds (the refresh feature)", async () => {
    const { client } = show();
    await ready();
    const [observer] = client.getQueryCache().find({ queryKey: ["jobs"] }).observers;
    expect(observer.options.refetchInterval).toBe(5000);
  });

  it("words everything in Hindi", async () => {
    show({ lang: "hi" });
    await waitFor(() => expect(within(card(8)).getByText(/बाक़ी/)).toBeTruthy());
    expect(screen.getAllByRole("img", { name: "2 jobs" })).toHaveLength(2);
    expect(within(card(9)).getByText("मिले")).toBeTruthy();
  });
});

describe("Job", () => {
  it("shows the spoken sentence as said, never the cost row the app wrote beside it", async () => {
    const real = await api.job(9);
    const [said] = real.timeline;
    // the cost row is saved just before the update, so it is the oldest row of the job
    const costRow = {
      ...said,
      id: said.id - 1,
      transcript: "",
      text: { en: "Parts cost 120 rupees", hi: "सामान 120 का आया" },
      amount: 120,
      amount_kind: "cost",
    };
    adapt({ job: () => Promise.resolve({ ...real, timeline: [said, costRow] }) });
    show({ path: "/jobs/9" });
    expect(
      await screen.findByText("“गुप्ता जी की दुकान पर गीज़र का थर्मोस्टैट बदला, साढ़े छह सौ रुपये लिए।”"),
    ).toBeTruthy();
    expect(screen.queryByText("“Parts cost 120 rupees”")).toBeNull();
  });

  it("goes back to Jobs when the job is gone (404 and 403)", async () => {
    show({ path: "/jobs/999" });
    await waitFor(() => expect(here.path).toBe("/jobs"));
    cleanup();
    here.path = "";
    adapt({ job: () => Promise.reject(apiError("not_allowed")) });
    show({ path: "/jobs/9" });
    await waitFor(() => expect(here.path).toBe("/jobs"));
  });

  it("redirects a bad id to Jobs", async () => {
    show({ path: "/jobs/abc" });
    await waitFor(() => expect(here.path).toBe("/jobs"));
  });
});

describe("Pending money", () => {
  it("draws the total, one card per pending job and the dock example", async () => {
    show({ path: "/pending" });
    expect(await screen.findByText("₹650")).toBeTruthy();
    expect(screen.getByText("from 2 jobs")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Mark received" })).toHaveLength(2);
    // Newest first: Mehta ji (yesterday) before Rao ji.
    const names = [...document.querySelectorAll("[data-card][data-job]")].map(
      (card) => card.dataset.job,
    );
    expect(names).toEqual(["8", "6"]);
    // The example is built from the first pending job (Mehta ji), not a fixed sentence.
    expect(screen.getByText(/^Or say: “Mehta ji ne \d+ de diye”$/)).toBeTruthy();
    expect(
      within(screen.getByRole("main")).getByRole("link", { name: "Jobs" }).getAttribute("href"),
    ).toBe("/jobs");
  });

  it("titles a manager's pending cards with customer and vehicle", async () => {
    const { token: _token, ...me } = await loginAs("meena");
    world.me = me;
    adapt({
      jobs: async (request) => {
        const { jobs } = await mockAdapter("jobs", request);
        return {
          jobs: [
            { ...jobs[0], payment: "pending", total: 500, customer: "Sharma ji", vehicle: "Swift" },
          ],
        };
      },
    });
    show({ path: "/pending" });
    expect(await screen.findByText("Sharma ji · Swift")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Mark received" })).toHaveLength(1);
  });

  it("says when nothing is pending", async () => {
    await api.markPaid(6);
    await api.markPaid(8);
    show({ path: "/pending" });
    expect(await screen.findByText("No money is pending.")).toBeTruthy();
  });

  it("Mark received disables every button while one is on its way, then shows the reply", async () => {
    const present = vi.fn();
    let release;
    adapt({
      markPaid: (request) =>
        new Promise((resolve) => {
          release = () => resolve(mockAdapter("markPaid", request));
        }),
    });
    show({ path: "/pending", voice: { present } });
    const buttons = await screen.findAllByRole("button", { name: "Mark received" });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(buttons[0].getAttribute("aria-busy")).toBe("true"));
    expect(buttons[0].hasAttribute("disabled")).toBe(true);
    expect(buttons[1].hasAttribute("disabled")).toBe(true);
    expect(buttons[1].getAttribute("aria-busy")).toBeNull();
    release();
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(present.mock.calls[0][0].card.can_undo).toBe(true);
    await waitFor(() => expect(buttons[1].hasAttribute("disabled")).toBe(false));
  });

  it("shows a line when Mark received fails", async () => {
    adapt({ markPaid: () => Promise.reject(apiError("network")) });
    show({ path: "/pending" });
    const buttons = await screen.findAllByRole("button", { name: "Mark received" });
    fireEvent.click(buttons[0]);
    expect(await screen.findByText("No network.")).toBeTruthy();
    expect(buttons[0].hasAttribute("disabled")).toBe(false);
  });

  it("words the page in Hindi", async () => {
    show({ lang: "hi", path: "/pending" });
    expect(await screen.findByText("2 job से")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "पैसे मिल गए" })).toHaveLength(2);
    expect(screen.getByText(/^या बोलिए: “Mehta ji ने \d+ दे दिए”$/)).toBeTruthy();
  });
});
