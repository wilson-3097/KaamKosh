// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import { byDay } from "./JobList.jsx";
import JobsPage from "./JobsPage.jsx";

const layout = vi.hoisted(() => ({ wide: false }));
const session = vi.hoisted(() => ({ me: null }));
const voice = vi.hoisted(() => ({ highlightJobId: null, present: () => {} }));

vi.mock("@/layouts/useIsWide.js", () => ({ useIsWide: () => layout.wide }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: session.me, logout: async () => {} }),
}));
// The voice loop and its dock are another builder's: the dock is drawn as a named box.
vi.mock("@/features/voice/VoiceProvider.jsx", () => ({ useVoice: () => voice }));
vi.mock("@/features/voice/VoiceDock.jsx", async () => {
  const { createElement } = await import("react");
  return {
    default: ({ screen: name, jobId }) =>
      createElement("div", { "data-testid": "dock", "data-screen": name, "data-job": jobId ?? "" }),
  };
});

let client;

function tree(lang, path) {
  return (
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/jobs/:id?" element={<JobsPage />} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

async function open(who, { lang = "hi", path = "/jobs" } = {}) {
  session.me = await loginAs(who);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(tree(lang, path));
  return { ...view, redraw: () => view.rerender(tree(lang, path)) };
}

const rowOf = (text) => screen.getByText(text).closest("a");
// A shop has several jobs for the same customer and vehicle: those rows are found by job id.
const row = (id) => document.querySelector(`a[data-job="${id}"]`);

beforeEach(() => {
  // The day of the drawings, so "Today" and "Yesterday" do not move with the real calendar.
  vi.useFakeTimers({ shouldAdvanceTime: true, now: CANVAS_NOW });
  setMockDelay(0);
  freshWorld();
  layout.wide = false;
  voice.highlightJobId = null;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("JobsPage, solo (B1)", () => {
  it("groups the jobs by day in Hindi", async () => {
    await open("imran");
    expect(await screen.findByText("गुप्ता जी")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "कल" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "मंगल, 24 नवंबर" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "रवि, 22 नवंबर" })).toBeTruthy();
    expect(screen.getByText("गीज़र का थर्मोस्टैट बदला")).toBeTruthy();
    const gupta = rowOf("गुप्ता जी");
    expect(within(gupta).getByText("₹650")).toBeTruthy();
    expect(within(gupta).getByText("मिले")).toBeTruthy();
    expect(gupta.getAttribute("href")).toMatch(/^\/jobs\/\d+$/);
    expect(within(rowOf("मेहता जी")).getByText("बाकी")).toBeTruthy();
    expect(screen.getByTestId("dock").dataset.screen).toBe("jobs");
    // One script per screen: no Latin words on the Hindi list.
    expect(screen.queryByText(/Paid|Pending|Yesterday/)).toBeNull();
  });

  it("shows the same list in English", async () => {
    await open("imran", { lang: "en" });
    expect(await screen.findByText("Gupta ji")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Yesterday" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Tue, 24 Nov" })).toBeTruthy();
    expect(screen.getByText("Replaced the geyser thermostat")).toBeTruthy();
    expect(within(rowOf("Gupta ji")).getByText("Paid")).toBeTruthy();
    expect(within(rowOf("Mehta ji")).getByText("Pending")).toBeTruthy();
  });

  it("tints the row just saved (B4)", async () => {
    const { jobs } = await (async () => {
      await loginAs("imran");
      return api.jobs();
    })();
    voice.highlightJobId = jobs[0].id;
    await open("imran");
    const saved = await waitFor(() => rowOf("गुप्ता जी"));
    expect(saved.className).toContain("bg-ok-tint");
    expect(rowOf("मेहता जी").className).not.toContain("bg-ok-tint");
  });

  it("says so when nothing is saved yet (F3), in both languages", async () => {
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: [] });
    await open("imran");
    expect(await screen.findByText("अभी कोई काम दर्ज नहीं")).toBeTruthy();
    expect(screen.getByText("बोलिए: किसका काम, क्या किया, कितने पैसे")).toBeTruthy();
    cleanup();
    await open("imran", { lang: "en" });
    expect(await screen.findByText("No jobs yet")).toBeTruthy();
    expect(screen.getByText("Say who, what you did, and how much")).toBeTruthy();
  });
});

describe("a solo list that comes in the order the jobs were made", () => {
  // Job 1 is the oldest, but it was paid today: its `at` (latest activity) is the newest.
  const job = (id, at, customer) => ({
    id,
    number: id,
    at,
    customer,
    customer_hi: customer,
    work: null,
    total: 100,
    payment: "pending",
    status: "completed",
  });
  const made = [
    job(4, "2026-11-26T04:00:00.000Z", "Dee"),
    job(3, "2026-11-25T05:00:00.000Z", "Cee"),
    job(2, "2026-11-26T04:00:00.000Z", "Bee"),
    job(1, "2026-11-26T06:00:00.000Z", "Ay"),
  ];

  it("puts each day in one group, newest activity first, ties by the newer job", () => {
    const groups = byDay(made);
    expect(groups.map((group) => group.day)).toEqual(["2026-11-26", "2026-11-25"]);
    expect(groups.map((group) => group.jobs.map((item) => item.id))).toEqual([[1, 4, 2], [3]]);
    // The list that came in is not put in another order.
    expect(made.map((item) => item.id)).toEqual([4, 3, 2, 1]);
  });

  it("draws one heading a day and no two groups with one key", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: made });
    await open("imran", { lang: "en" });
    expect(await screen.findByText("Ay")).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Today" })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { name: "Yesterday" })).toHaveLength(1);
    const names = [...document.querySelectorAll("a[data-job]")].map((a) => a.dataset.job);
    expect(names).toEqual(["1", "4", "2", "3"]);
    expect(errors.mock.calls.flat().join(" ")).not.toMatch(/same key/);
  });
});

describe("JobsPage, shop (C1, H0)", () => {
  it("lists the open jobs for a technician in Hindi", async () => {
    await open("raju");
    expect(await screen.findByRole("heading", { name: "खुले जॉब · 7" })).toBeTruthy();
    const first = row(141);
    expect(first.textContent).toContain("141 शर्मा जी · स्विफ्ट");
    expect(within(first).getByText("राजू · कल")).toBeTruthy();
    expect(within(first).getByText("नया")).toBeTruthy();
    expect(first.getAttribute("href")).toBe("/jobs/141");
    // A late job: who only, the Late mark before the status mark.
    const late = row(139);
    expect(within(late).getByText("दीपक")).toBeTruthy();
    const marks = [...late.querySelectorAll("[data-kind]")].map((mark) => mark.dataset.kind);
    expect(marks).toEqual(["late", "waiting_parts"]);
    expect(within(late).getByText("लेट")).toBeTruthy();
    expect(within(late).getByText("पार्ट्स का इंतज़ार")).toBeTruthy();
    expect(within(row(137)).getByText("सलीम · 29 नवंबर")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "पूरे हुए" })).toBeTruthy();
  });

  it("lists them in English", async () => {
    await open("raju", { lang: "en" });
    expect(await screen.findByRole("heading", { name: "Open jobs · 7" })).toBeTruthy();
    const first = row(141);
    expect(first.textContent).toContain("141 Sharma ji · Swift");
    expect(within(first).getByText("Raju · Tomorrow")).toBeTruthy();
    expect(within(first).getByText("New")).toBeTruthy();
    const late = row(139);
    expect(within(late).getByText("Late")).toBeTruthy();
    expect(within(late).getByText("Waiting for parts")).toBeTruthy();
    expect(within(row(140)).getByText("In progress")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Finished" })).toBeTruthy();
  });

  it("shows the manager the same cards (H0)", async () => {
    await open("meena");
    expect(await screen.findByRole("heading", { name: "खुले जॉब · 7" })).toBeTruthy();
    expect(row(141).textContent).toContain("141 शर्मा जी · स्विफ्ट");
    expect(screen.getByRole("link", { name: "हिसाब" })).toBeTruthy();
  });
});

describe("JobsPage on the web (W4, W11)", () => {
  beforeEach(() => {
    layout.wide = true;
  });

  it("opens the first job beside the list and tints its row", async () => {
    await open("raju");
    expect(await screen.findByText("जॉब 141")).toBeTruthy();
    const open141 = row(141);
    expect(open141.getAttribute("aria-current")).toBe("true");
    expect(open141.className).toContain("bg-sunken");
    expect(await screen.findByText("ब्रेक से आवाज़ आ रही है")).toBeTruthy();
    expect(screen.getByText("स्विफ्ट · 1234")).toBeTruthy();
    expect(screen.getByTestId("dock").dataset.screen).toBe("jobs");
  });

  it("opens the job named in the address", async () => {
    await open("raju", { lang: "en", path: "/jobs/139" });
    expect(await screen.findByText("Job 139")).toBeTruthy();
    expect(row(139).getAttribute("aria-current")).toBe("true");
    expect(row(141).getAttribute("aria-current")).toBeNull();
    expect(await screen.findByText("Needs a chain set")).toBeTruthy();
    expect(screen.getByText("₹1,800")).toBeTruthy();
  });

  it("opens a solo job as one card (W4)", async () => {
    await open("imran", { lang: "en" });
    expect(await screen.findByRole("heading", { name: "Gupta ji" })).toBeTruthy();
    expect(screen.getByText("Shop · Yesterday")).toBeTruthy();
    expect(
      screen.getByText("Replaced the geyser thermostat at Gupta ji’s shop. Took 650 rupees."),
    ).toBeTruthy();
  });

  it("keeps the open job open when the refreshed list comes back in another order", async () => {
    await open("raju");
    expect(await screen.findByText("जॉब 141")).toBeTruthy();
    const { jobs } = await api.jobs();
    expect(jobs[0].id).toBe(141);
    const reordered = [...jobs].reverse();
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: reordered });
    await act(() => client.refetchQueries({ queryKey: ["jobs"] }));
    expect(row(141).getAttribute("aria-current")).toBe("true");
    expect(row(reordered[0].id).getAttribute("aria-current")).toBeNull();
    expect(screen.getByText("जॉब 141")).toBeTruthy();
  });

  it("stays on the job in the address when an older save is still marked", async () => {
    voice.highlightJobId = 141;
    const view = await open("raju", { lang: "en", path: "/jobs/139" });
    expect(await screen.findByText("Job 139")).toBeTruthy();
    expect(row(139).getAttribute("aria-current")).toBe("true");
    // A save made while the page is open does move the selection (W9).
    voice.highlightJobId = 140;
    view.redraw();
    expect(await screen.findByText("Job 140")).toBeTruthy();
    expect(row(140).getAttribute("aria-current")).toBe("true");
  });

  it("names the name editor's pop-up", async () => {
    await open("raju", { lang: "en", path: "/jobs/141" });
    fireEvent.click(await screen.findByRole("button", { name: "Sharma ji" }));
    expect(await screen.findByRole("dialog", { name: "Customer" })).toBeTruthy();
  });
});

describe("JobsPage while loading", () => {
  it("draws still skeleton rows", async () => {
    await open("raju");
    expect(screen.getByRole("status")).toBeTruthy();
    expect(document.querySelector(".animate-pulse")).toBeNull();
    expect(await screen.findByRole("heading", { name: "खुले जॉब · 7" })).toBeTruthy();
  });
});
