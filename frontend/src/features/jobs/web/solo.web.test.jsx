// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import WebSoloJobs from "./WebSoloJobs.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));
const download = vi.hoisted(() => ({ saveBlob: vi.fn() }));
vi.mock("@/lib/download.js", () => download);

beforeEach(async () => {
  // Reduced motion: the pending figure shows its number at once instead of counting up.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  freshWorld();
  setMockDelay(0);
  download.saveBlob.mockClear();
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

function show(ui, { lang = "en", path = "/jobs", voice } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle" value={voice}>
            {ui}
            <Where />
          </StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

/** The customer rows of the table, once the jobs are there. */
const ready = () => screen.findByText("Gupta ji");
const rows = () => [...document.querySelectorAll("tr[data-row]")];
const names = () => rows().map((row) => row.querySelector("a").textContent);
const rowOf = (name) => rows().find((row) => row.querySelector("a")?.textContent === name);
const jobRow = (id) => document.querySelector(`tr[data-job="${id}"]`);

describe("WebSoloJobs", () => {
  it("draws one row per customer, newest first, with the count chip, Bill and Left to pay", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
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
    for (const head of ["Customer and work", "Status", "Date", "Bill", "Left to pay", "Profit"])
      expect(screen.getByRole("columnheader", { name: head })).toBeTruthy();
    expect(within(rowOf("Nair ji")).getByText("₹850")).toBeTruthy();
    expect(within(rowOf("Rao ji")).getAllByText("₹250")).toHaveLength(2);
    expect(within(rowOf("Mehta ji")).getAllByText("₹400")).toHaveLength(2); // Bill and Left to pay
    expect(within(rowOf("Bose ji")).getByText("Paid")).toBeTruthy();
  });

  it("folds a customer with several jobs into one row with a number-only chip", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    const chips = screen.getAllByRole("img", { name: "2 jobs" });
    expect(chips).toHaveLength(2);
    for (const chip of chips) {
      expect(chip.textContent).toBe("2"); // the number only, no word
      expect(chip.getAttribute("title")).toBe("2 jobs");
      expect(chip.closest("tr").dataset.row).toMatch(/^customer-/);
    }
    expect(within(rowOf("Mehta ji")).queryByRole("img", { name: /jobs/ })).toBeNull();
  });

  it("opens a group in place on a click, lists its jobs, and a job row opens the job", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    const group = rowOf("Nair ji");
    expect(group.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelectorAll("tr[data-kid]")).toHaveLength(0);
    fireEvent.click(within(group).getAllByRole("cell")[2]);
    expect(group.getAttribute("aria-expanded")).toBe("true");
    const kids = [...document.querySelectorAll("tr[data-kid]")];
    expect(kids).toHaveLength(2);
    expect(screen.getByTestId("where").textContent).toBe("/jobs");
    fireEvent.click(within(kids[0]).getAllByRole("cell")[3]);
    expect(screen.getByTestId("where").textContent).toBe(`/jobs/${kids[0].dataset.job}`);
  });

  it("opens a group with Enter and closes it with a second click", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    const group = rowOf("Nair ji");
    fireEvent.keyDown(group, { key: "Enter" });
    expect(group.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(group);
    expect(group.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelectorAll("tr[data-kid]")).toHaveLength(0);
  });

  it("links the name of a group to the customer page, with an Open all link when it is open", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    const group = rowOf("Nair ji");
    expect(group.querySelector("a").getAttribute("href")).toMatch(/^\/customers\/\d+$/);
    fireEvent.click(group);
    expect(
      screen.getByRole("link", { name: "Open Nair ji, all 2 jobs" }).getAttribute("href"),
    ).toMatch(/^\/customers\/\d+$/);
    fireEvent.click(group.querySelector("a"));
    expect(screen.getByTestId("where").textContent).toMatch(/^\/customers\/\d+$/);
  });

  it("opens a customer's only job straight from its row", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    expect(rowOf("Mehta ji").querySelector("a").getAttribute("href")).toBe("/jobs/8");
    expect(rowOf("Mehta ji").getAttribute("aria-expanded")).toBeNull();
    fireEvent.click(within(rowOf("Mehta ji")).getAllByRole("cell")[2]);
    expect(screen.getByTestId("where").textContent).toBe("/jobs/8");
  });

  it("draws status as a plain chip, no help bulb", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    expect(within(rowOf("Mehta ji")).getByText("Pending").closest("button")).toBeNull();
    expect(
      within(rowOf("Mehta ji"))
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Delete job: Mehta ji"]);
  });

  it("has no Mine tab or filter", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    expect(screen.queryByText(/^Mine/)).toBeNull();
  });

  it("shows the owed line in the head with the filters, search and the This month card", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    expect(screen.getByRole("button", { name: /^All/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /^Pending \d/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^This week/ })).toBeTruthy();
    expect(screen.getByText(/₹650 pending/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pending money|Show pending/ })).toBeNull();
    expect(screen.getByText("This month")).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Sentence" })).toBeNull(); // with a mic there is no text box
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });

  it("filters with the Pending pill and writes it back", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    fireEvent.click(screen.getByRole("button", { name: /^Pending \d/ }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs?filter=pending");
    expect(names()).toEqual(["Mehta ji", "Rao ji"]);
    // a row keeps its whole story when a filter hides other jobs
    fireEvent.click(screen.getByRole("button", { name: /^All/ }));
    fireEvent.click(screen.getByRole("button", { name: /^This week/ }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs?filter=week");
  });

  it("keeps a row's job count and Bill when a filter hides some of its jobs, and lists only the matches", async () => {
    // "doorbell" matches one of Nair ji's two jobs; the row still tells the whole story.
    show(<WebSoloJobs now={CANVAS_NOW} />, { path: "/jobs?q=doorbell" });
    await waitFor(() => expect(names()).toEqual(["Nair ji"]));
    expect(within(rows()[0]).getByRole("img", { name: "2 jobs" })).toBeTruthy();
    expect(within(rows()[0]).getByText("₹850")).toBeTruthy();
    fireEvent.click(rows()[0]);
    expect(document.querySelectorAll("tr[data-kid]")).toHaveLength(1);
  });

  it("reads ?filter= from the address", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />, { path: "/jobs?filter=pending" });
    await ready().catch(() => null);
    await waitFor(() => expect(names()).toEqual(["Mehta ji", "Rao ji"]));
    expect(screen.getByRole("button", { name: /^Pending \d/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("searches, writes ?q= and says when nothing matches, with Clear search", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzz nothing" } });
    expect(screen.getByTestId("where").textContent).toBe("/jobs?q=zzzz+nothing");
    expect(screen.getByText("No customers here")).toBeTruthy();
    expect(screen.getByText("Nothing matches “zzzz nothing”.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs");
  });

  it("tints the just-saved row and adds the badge", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />, { voice: { highlightJobId: 9 } });
    expect(await screen.findByText("Just saved")).toBeTruthy();
    expect(within(jobRow(9)).getByText("Just saved")).toBeTruthy();
    expect(jobRow(9).hasAttribute("data-highlight")).toBe(true);
    expect(screen.getAllByText("Just saved")).toHaveLength(1);
  });

  it("counts the filters, fills This month and draws No customer as a link to the job", async () => {
    const { jobs } = await api.jobs();
    const hisaab = await api.hisaab();
    vi.spyOn(api, "jobs").mockResolvedValue({
      jobs: [{ ...jobs[0], customer: null, customer_id: null }, ...jobs.slice(1)],
    });
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await screen.findByText("No customer");
    expect(screen.getByRole("button", { name: /^All/ }).textContent).toContain(String(jobs.length));
    // Pending counts the jobs that owe money (part paid too), as the figure does
    expect(screen.getByRole("button", { name: /^Pending \d/ }).textContent).toContain("2");
    const card = screen.getByText("This month").closest("[data-card]");
    await waitFor(() => expect(card.textContent).toContain(money(hisaab.earned.value)));
    expect(card.textContent).toContain(String(hisaab.earned.jobs));
    expect(screen.getByText("No customer").closest("a")?.getAttribute("href")).toBe(
      `/jobs/${jobs[0].id}`,
    );
    vi.restoreAllMocks();
  });

  it("says Late when a job is overdue and Part paid when part came", async () => {
    const real = await api.jobs();
    vi.spyOn(api, "jobs").mockResolvedValue({
      ...real,
      jobs: real.jobs.map((job) => {
        if (job.id === 8) return { ...job, payment: "partial", due_amount: 150, owed: true };
        if (job.id === 6) return { ...job, overdue: true };
        return job;
      }),
    });
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    expect(within(rowOf("Mehta ji")).getByText(/Part paid/)).toBeTruthy();
    expect(within(rowOf("Mehta ji")).getByText("₹150")).toBeTruthy();
    expect(within(jobRow(6)).getByText(/Late/)).toBeTruthy();
    vi.restoreAllMocks();
  });

  it("shows profit and loss in their colours under the bill", async () => {
    const real = await api.jobs();
    vi.spyOn(api, "jobs").mockResolvedValue({
      ...real,
      jobs: real.jobs.map((job) => {
        if (job.id === 9) return { ...job, cost: 200, profit: 450 };
        if (job.id === 7) return { ...job, cost: 900, profit: -100 };
        return job;
      }),
    });
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    expect(within(jobRow(9)).getByText("+₹450").style.color).toBe("var(--success-text)");
    expect(within(jobRow(7)).getByText("−₹100").style.color).toBe("var(--danger-text)");
    vi.restoreAllMocks();
  });

  it("says it is offline and shows saved jobs, with no claim about syncing", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await ready();
    const offline = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    fireEvent(window, new Event("offline"));
    const strip = screen.getByText("You are offline. Showing saved jobs.");
    expect(strip.textContent).not.toMatch(/sync/i);
    offline.mockRestore();
    fireEvent(window, new Event("online"));
  });

  it("draws still rows while loading", () => {
    vi.spyOn(api, "jobs").mockReturnValue(new Promise(() => {}));
    show(<WebSoloJobs now={CANVAS_NOW} />);
    expect(screen.getByRole("status", { name: "Loading" }).getAttribute("aria-busy")).toBe("true");
    vi.restoreAllMocks();
  });

  it("downloads the export", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    fireEvent.click(await screen.findByRole("button", { name: "Export" }));
    await waitFor(() => expect(download.saveBlob).toHaveBeenCalledTimes(1));
    expect(download.saveBlob.mock.calls[0][0]).toMatch(/\.pdf$/);
  });

  it("draws the Hindi words", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />, { lang: "hi" });
    await ready();
    expect(screen.getByText("ग्राहक और काम")).toBeTruthy();
    expect(screen.getByText("देना बाकी")).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "2 jobs" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /^सब/ })).toBeTruthy();
  });
});

describe("WebSoloJobs, a worker with no jobs", () => {
  it("draws Say your first job with the voice bar and no filters, Export or side cards", async () => {
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: [] });
    show(<WebSoloJobs now={CANVAS_NOW} />);
    expect(await screen.findByText("Say your first job")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hold and say" })).toBeTruthy();
    expect(screen.getByText(/^Welcome, /)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Export" })).toBeNull();
    expect(screen.queryByText(/₹\d+ pending/)).toBeNull();
    expect(screen.queryByText("This month")).toBeNull();
    vi.restoreAllMocks();
  });
});
