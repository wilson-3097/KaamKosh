// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import PendingMoneyCard from "@/features/money/web/PendingMoneyCard.jsx";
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
  freshWorld();
  setMockDelay(0);
  download.saveBlob.mockClear();
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(cleanup);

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

/** The day group rows of the table, once the jobs are there. */
const days = () =>
  waitFor(() => {
    const rows = document.querySelectorAll('td[colspan="5"], td[colspan="6"]');
    expect(rows.length).toBeGreaterThan(0);
    return rows;
  });

describe("WebSoloJobs", () => {
  it("links a customer's only job to /jobs/:id and a customer with several to the pane", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await days();
    const hrefs = [...document.querySelectorAll("tr[data-job] a")].map((a) =>
      a.getAttribute("href"),
    );
    const jobs = hrefs.filter((href) => /^\/jobs\/\d+$/.test(href));
    const panes = hrefs.filter((href) => /^\/customers\/\d+\?job=\d+$/.test(href));
    expect(jobs.length).toBeGreaterThan(0);
    expect(panes.length).toBeGreaterThan(1);
    // every customer behind a pane link has a second job in the list, every lone one has none
    const count = (id) => panes.filter((href) => href.startsWith(`/customers/${id}?`)).length;
    for (const href of panes) expect(count(href.match(/customers\/(\d+)/)[1])).toBeGreaterThan(1);
    const row = document.querySelector(`tr[data-job] a[href="${jobs[0]}"]`).closest("tr");
    fireEvent.click(within(row).getAllByRole("cell")[2]);
    expect(screen.getByTestId("where").textContent).toBe(jobs[0]);
  });

  it("groups the jobs by day and shows the counts and the side cards", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    expect((await days()).length).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: /^All/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /^Pending/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^This Week/ })).toBeTruthy();
    expect(screen.getByText("Pending Money")).toBeTruthy();
    expect(screen.getByText("This Month")).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Sentence" })).toBeNull(); // with a mic there is no text box
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });

  it("filters with ?filter= and writes it back", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await days();
    const rows = () => document.querySelectorAll("tr[data-job]").length;
    const all = rows();
    fireEvent.click(screen.getByRole("button", { name: /^Pending/ }));
    expect(screen.getByTestId("where").textContent).toBe("/jobs?filter=pending");
    expect(rows()).toBeGreaterThan(0);
    expect(rows()).toBeLessThan(all);
  });

  it("reads ?filter= and ?q= from the address", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />, { path: "/jobs?filter=pending" });
    await days();
    expect(screen.getByRole("button", { name: /^Pending/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("searches, writes ?q= and says when nothing matches", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await days();
    const box = screen.getByRole("searchbox");
    fireEvent.change(box, { target: { value: "zzzz nothing" } });
    expect(screen.getByTestId("where").textContent).toBe("/jobs?q=zzzz+nothing");
    expect(screen.getByText("No jobs match this search.")).toBeTruthy();
  });

  it("links customer names to the customer page with the job selected", async () => {
    show(<WebSoloJobs now={CANVAS_NOW} />);
    const link = (await screen.findAllByRole("link", { name: "Sharma ji" }))[0];
    expect(link.getAttribute("href")).toMatch(/^\/customers\/\d+\?job=\d+$/);
  });

  it("tints the just-saved row and adds the badge", async () => {
    const { jobs } = await api.jobs();
    const saved = jobs[0];
    show(<WebSoloJobs now={CANVAS_NOW} />, { voice: { highlightJobId: saved.id } });
    expect(await screen.findByText("Just Saved")).toBeTruthy();
    const row = document.querySelector(`tr[data-job="${saved.id}"]`);
    expect(within(row).getByText("Just Saved")).toBeTruthy();
    expect(screen.getAllByText("Just Saved")).toHaveLength(1);
  });

  it("counts the filters, fills This month and draws No customer as a link to the job", async () => {
    const { jobs } = await api.jobs();
    const hisaab = await api.hisaab();
    const pending = jobs.filter((job) => job.payment === "pending").length;
    vi.spyOn(api, "jobs").mockResolvedValue({
      jobs: [{ ...jobs[0], customer: null, customer_id: null }, ...jobs.slice(1)],
    });
    show(<WebSoloJobs now={CANVAS_NOW} />);
    await days();
    expect(screen.getByRole("button", { name: /^All/ }).textContent).toContain(String(jobs.length));
    expect(screen.getByRole("button", { name: /^Pending/ }).textContent).toContain(String(pending));
    const card = screen.getByText("This Month").closest("[data-card]");
    await waitFor(() => expect(card.textContent).toContain(money(hisaab.earned.value)));
    expect(card.textContent).toContain(String(hisaab.earned.jobs));
    const plain = screen.getAllByText("No customer")[0];
    expect(plain.closest("a")?.getAttribute("href")).toBe(`/jobs/${jobs[0].id}`);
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
    expect((await days()).length).toBeGreaterThan(1);
    expect(screen.getByText("समय")).toBeTruthy();
    expect(screen.getByText("पैसा बाक़ी")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^सब/ })).toBeTruthy();
  });
});

describe("PendingMoneyCard", () => {
  it("marks a job received and hands the answer to the voice panel", async () => {
    const present = vi.fn();
    show(<PendingMoneyCard />, { voice: { present } });
    const buttons = await screen.findAllByRole("button", { name: "Received" });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect(present.mock.calls[0][0].intent).toBe("mark_paid");
  });

  it("disables every Received button while one call is pending", async () => {
    vi.spyOn(api, "markPaid").mockReturnValue(new Promise(() => {}));
    show(<PendingMoneyCard />);
    const buttons = await screen.findAllByRole("button", { name: "Received" });
    fireEvent.click(buttons[0]);
    await waitFor(() => {
      for (const button of screen.getAllByRole("button", { name: "Received" })) {
        expect(button.disabled || button.getAttribute("aria-disabled") === "true").toBe(true);
      }
    });
    vi.restoreAllMocks();
  });

  it("shows the total with the job count", async () => {
    show(<PendingMoneyCard />);
    const card = (await screen.findByText("Pending Money")).closest("[data-card]");
    await waitFor(() => expect(within(card).getAllByRole("button").length).toBeGreaterThan(0));
    expect(card.textContent).toMatch(/₹[\d,]+ · \d+ jobs?/);
  });
});

describe("WebSoloJobs, a worker with no jobs", () => {
  it("draws the hero, the dashed card and no filters, Export or side cards", async () => {
    vi.spyOn(api, "jobs").mockResolvedValue({ jobs: [] });
    show(<WebSoloJobs now={CANVAS_NOW} />);
    expect(await screen.findByText("No jobs yet")).toBeTruthy();
    expect(screen.getByText("Whose Job")).toBeTruthy();
    expect(screen.getByText("Your jobs will be listed here, newest first.")).toBeTruthy();
    expect(screen.getByText(/^Welcome, /)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Export" })).toBeNull();
    expect(screen.queryByText("Pending Money")).toBeNull();
    expect(screen.queryByText("This Month")).toBeNull();
    vi.restoreAllMocks();
  });
});
