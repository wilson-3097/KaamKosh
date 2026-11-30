// @vitest-environment jsdom
// The solo worker's phone pages on the mock world: Jobs, the job page, Pending Money.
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
function openRows() {
  for (const button of document.querySelectorAll(
    '[data-part="job-rows"] button[aria-expanded="false"]',
  ))
    fireEvent.click(button);
}

function adapt(over) {
  setAdapter((name, request) => over[name]?.(request) ?? mockAdapter(name, request));
}

const rowOf = (id) => document.querySelector(`a[data-job="${id}"]`);

describe("Jobs", () => {
  it("groups jobs by day, newest day first, with Yesterday and a date header", async () => {
    const { container } = show();
    const yesterday = await screen.findByText("Yesterday · Wed, Nov 25");
    const before = screen.getByText("Tue, Nov 24");
    expect(
      yesterday.compareDocumentPosition(before) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(container.textContent).not.toContain("Today ·");
  });

  it("says Today for a job made today", async () => {
    await api.say({
      screen: "jobs",
      source: "typed",
      text: "Sharma ji ke yahan switch badla 300 liye",
    });
    show();
    expect(await screen.findByText(/^Today · /)).toBeTruthy();
  });

  it("opens the job from every row", async () => {
    show();
    await screen.findByText("Yesterday · Wed, Nov 25");
    const rows = document.querySelectorAll("a[data-job]");
    expect(rows).toHaveLength(9);
    for (const row of rows) expect(row.getAttribute("href")).toBe(`/jobs/${row.dataset.job}`);
  });

  it("draws a Paid or Pending icon beside the amount of each row, named for screen readers", async () => {
    show();
    await screen.findByText("Yesterday · Wed, Nov 25");
    expect(within(rowOf(9)).getByRole("img", { name: "Paid" })).toBeTruthy();
    expect(within(rowOf(9)).getByText("₹650")).toBeTruthy();
    const pending = within(rowOf(8)).getByRole("img", { name: "Pending" });
    expect(pending.getAttribute("title")).toBeNull();
    expect(within(rowOf(8)).queryByText("Pending")).toBeNull();
    expect(within(rowOf(8)).getByText("Mehta ji")).toBeTruthy();
    expect(within(rowOf(8)).getByText("Fitted a socket in the kitchen")).toBeTruthy();
  });

  it("draws the Pending icon for a bill that is owed with nothing said about payment", async () => {
    const real = await api.jobs();
    adapt({
      jobs: () =>
        Promise.resolve({
          ...real,
          jobs: real.jobs.map((job) =>
            job.id === 9 ? { ...job, payment: null, owed: true } : job,
          ),
        }),
    });
    show();
    await screen.findByText("Yesterday · Wed, Nov 25");
    expect(within(rowOf(9)).getByRole("img", { name: "Pending" })).toBeTruthy();
    expect(within(rowOf(9)).queryByRole("img", { name: "Paid" })).toBeNull();
  });

  it("draws Part paid for a partial payment", () => {
    render(
      <LanguageProvider initial="en">
        <PayIcon payment="partial" />
      </LanguageProvider>,
    );
    expect(screen.getByRole("img", { name: "Part Paid" })).toBeTruthy();
  });

  it.each([
    ["received", "Paid", "Paid in full."],
    ["partial", "Part Paid", "Part paid. The rest is still due."],
    ["pending", "Pending", "Not paid yet."],
  ])("explains the %s icon in a bubble on a tap, with no native title", (payment, name, tip) => {
    render(
      <LanguageProvider initial="en">
        <PayIcon payment={payment} />
      </LanguageProvider>,
    );
    const icon = screen.getByRole("img", { name });
    expect(icon.getAttribute("title")).toBeNull();
    fireEvent.click(icon);
    expect(screen.getByRole("tooltip").textContent).toBe(tip);
  });

  it("shows the pending banner with the total and the count, linking to Pending", async () => {
    show();
    const banner = await screen.findByRole("link", { name: /Pending Money/ });
    expect(banner.textContent).toContain("₹650 · 2 jobs");
    expect(banner.getAttribute("href")).toBe("/pending");
  });

  it("leaves the banner out when nothing is pending", async () => {
    await api.markPaid(6);
    await api.markPaid(8);
    show();
    await screen.findByText("Yesterday · Wed, Nov 25");
    expect(screen.queryByRole("link", { name: /Pending Money/ })).toBeNull();
  });

  it("tints the row of the job just saved while its reply is open", async () => {
    show({ voice: { highlightJobId: 9 } });
    await screen.findByText("Yesterday · Wed, Nov 25");
    expect(rowOf(9).dataset.saved).toBe("true");
    expect(rowOf(8).dataset.saved).toBeUndefined();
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
    expect(await screen.findByText("No jobs yet")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Pending Money/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });

  it("draws still blocks while loading", () => {
    adapt({ jobs: () => new Promise(() => {}) });
    show();
    expect(screen.getByRole("status").getAttribute("aria-busy")).toBe("true");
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
    expect(await screen.findByText("No network")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Yesterday · Wed, Nov 25")).toBeTruthy();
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
    await screen.findByText("Yesterday · Wed, Nov 25");
    await client.refetchQueries({ queryKey: ["jobs"] });
    expect(calls).toBe(2);
    expect(screen.getByText("Yesterday · Wed, Nov 25")).toBeTruthy();
    expect(screen.queryByText("Could not load this.")).toBeNull();
  });

  it("reads the list again every 5 seconds (the refresh feature)", async () => {
    const { client } = show();
    await screen.findByText("Yesterday · Wed, Nov 25");
    const [observer] = client.getQueryCache().find({ queryKey: ["jobs"] }).observers;
    expect(observer.options.refetchInterval).toBe(5000);
  });

  it("words everything in Hindi", async () => {
    show({ lang: "hi" });
    expect(await screen.findByText("कल · बुध, 25 नवंबर")).toBeTruthy();
    expect(screen.getByText("₹650 · 2 job")).toBeTruthy();
    expect(within(rowOf(8)).getByRole("img", { name: "बाक़ी" })).toBeTruthy();
    expect(within(rowOf(9)).getByRole("img", { name: "मिले" })).toBeTruthy();
  });
});

describe("Job", () => {
  it("draws the title, badges, the sentence as said and the four fields", async () => {
    show({ path: "/jobs/9" });
    expect(await screen.findByRole("heading", { name: "Gupta ji · Shop" })).toBeTruthy();
    openRows();
    expect(screen.getByText("Completed")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Paid" })).toBeTruthy();
    expect(screen.getByText("As Said")).toBeTruthy();
    expect(
      screen.getByText("“Replaced the geyser thermostat at Gupta ji’s shop. Took 650 rupees.”"),
    ).toBeTruthy();
    for (const label of ["Finding", "Work", "Amount", "Payment", "Parts Cost"])
      expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getAllByText("₹650", { selector: "span" }).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Received").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /^Change / })).toHaveLength(5);
    expect(screen.getByText("Say more for Gupta ji, no name needed")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Jobs" }).getAttribute("href")).toBe("/jobs");
  });

  it("opens a row in place and closes it again, keeping what was typed", async () => {
    show({ path: "/jobs/9" });
    const finding = await screen.findByRole("button", { name: /^Finding/ });
    expect(finding.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: "Change Finding" })).toBeNull();
    fireEvent.click(finding);
    expect(finding.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: "Change Finding" })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(finding);
    expect(screen.queryByRole("button", { name: "Change Finding" })).toBeNull();

    const bill = screen.getByRole("button", { name: /^Bill/ });
    expect(bill.textContent).toContain("₹650");
    fireEvent.click(bill);
    fireEvent.click(screen.getByRole("button", { name: "Change Amount" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Amount" }), { target: { value: "720" } });
    fireEvent.click(bill);
    expect(screen.queryByRole("textbox", { name: "Amount" })).toBeNull();
    fireEvent.click(bill);
    expect(screen.getByRole("textbox", { name: "Amount" }).value).toBe("720");
  });

  it("lists earlier jobs under Earlier here", async () => {
    adapt({
      job: async (request) => {
        const detail = await mockAdapter("job", request);
        return {
          ...detail,
          earlier: [
            {
              id: 1,
              number: 1,
              at: "2026-10-14T05:30:00.000Z",
              work: "pankhe ka regulator badla",
              amount: 250,
            },
            {
              id: 2,
              number: 2,
              at: "2026-08-22T05:30:00.000Z",
              work: "switchboard theek kiya",
              amount: 350,
            },
          ],
        };
      },
    });
    show({ path: "/jobs/9" });
    expect(await screen.findByText("Earlier Here · 2")).toBeTruthy();
    openRows();
    expect(screen.getByText("Oct 14")).toBeTruthy();
    expect(screen.getByText("switchboard theek kiya")).toBeTruthy();
    expect(screen.getByText("₹350")).toBeTruthy();
  });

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
      await screen.findByText(
        "“Replaced the geyser thermostat at Gupta ji’s shop. Took 650 rupees.”",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("“Parts cost 120 rupees”")).toBeNull();
  });

  it("leaves Earlier here out with no earlier jobs", async () => {
    show({ path: "/jobs/9" });
    await screen.findByText("As Said");
    openRows();
    expect(screen.queryByText(/Earlier Here/)).toBeNull();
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

  it("edits the amount in place: the pencil opens an input, Cancel and an unchanged value leave it", async () => {
    show({ path: "/jobs/9" });
    await screen.findByText("As Said");
    openRows();
    fireEvent.click(screen.getByRole("button", { name: "Change Amount" }));
    const box = await screen.findByRole("textbox", { name: "Amount" });
    expect(box.value).toBe("650");
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("textbox", { name: "Amount" })).toBeNull();
    expect((await api.job(9)).job.total).toBe(650);
  });

  it("refuses an empty or zero amount in the field, without asking the server", async () => {
    const edit = vi.spyOn(api, "editJob");
    show({ path: "/jobs/9" });
    await screen.findByText("As Said");
    openRows();
    fireEvent.click(screen.getByRole("button", { name: "Change Amount" }));
    const box = await screen.findByRole("textbox", { name: "Amount" });
    fireEvent.change(box, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Type a whole number of rupees.")).toBeTruthy();
    fireEvent.change(box, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("The amount must be above 0.")).toBeTruthy();
    expect(edit).not.toHaveBeenCalled();
  });

  it("saves a new amount and shows the reply with Undo", async () => {
    const present = vi.fn();
    show({ path: "/jobs/9", voice: { present } });
    await screen.findByText("As Said");
    openRows();
    fireEvent.click(screen.getByRole("button", { name: "Change Amount" }));
    const box = await screen.findByRole("textbox", { name: "Amount" });
    fireEvent.change(box, { target: { value: "700" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    const response = present.mock.calls[0][0];
    expect(response.card.kind).toBe("saved");
    expect(response.card.can_undo).toBe(true);
    expect((await api.job(9)).job.total).toBe(700);
    expect(screen.queryByRole("textbox", { name: "Amount" })).toBeNull();
  });

  it("sends each field to editJob under its own name, never through the voice", async () => {
    const edit = vi.spyOn(api, "editJob").mockResolvedValue({ card: { kind: "saved" } });
    const openTyping = vi.fn();
    show({ path: "/jobs/9", voice: { openTyping } });
    await screen.findByText("As Said");
    openRows();
    const type = (name, label, value) => {
      fireEvent.click(screen.getByRole("button", { name }));
      fireEvent.change(screen.getByRole("textbox", { name: label }), { target: { value } });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    };
    type("Change Finding", "Finding", "capacitor kharab");
    await waitFor(() => expect(edit).toHaveBeenCalledTimes(1));
    type("Change Work", "Work", "capacitor badla");
    await waitFor(() => expect(edit).toHaveBeenCalledTimes(2));
    type("Change Parts Cost", "Parts Cost", "300");
    await waitFor(() => expect(edit).toHaveBeenCalledTimes(3));
    expect(edit.mock.calls.map(([, body]) => body)).toEqual([
      { field: "finding", value: "capacitor kharab" },
      { field: "work_done", value: "capacitor badla" },
      { field: "parts_cost", value: 300 },
    ]);
    expect(openTyping).not.toHaveBeenCalled();
  });

  it("the payment pencil is a select: paid in full, or part paid with what came now", async () => {
    const edit = vi.spyOn(api, "editJob").mockResolvedValue({ card: { kind: "saved" } });
    show({ path: "/jobs/9" });
    await screen.findByText("As Said");
    openRows();
    fireEvent.click(screen.getByRole("button", { name: "Change Payment" }));
    const select = screen.getByRole("combobox", { name: "Payment" });
    expect([...select.options].map((o) => o.textContent)).toEqual(["Paid in Full", "Part Paid"]);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(edit).toHaveBeenLastCalledWith(9, { field: "payment", value: "paid" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Change Payment" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Payment" }), {
      target: { value: "partial" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Received Now (₹)" }), {
      target: { value: "200" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(edit).toHaveBeenLastCalledWith(9, { field: "payment", value: 200 }));
  });

  it("shows the server's refusal under the field and keeps it open", async () => {
    vi.spyOn(api, "editJob").mockResolvedValue({
      refused: { code: "not_allowed", text: { en: "Only the manager can do that.", hi: "x" } },
      card: { kind: "refused" },
    });
    show({ path: "/jobs/9" });
    await screen.findByText("As Said");
    openRows();
    fireEvent.click(screen.getByRole("button", { name: "Change Parts Cost" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Parts Cost" }), {
      target: { value: "5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Only the manager can do that.")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Parts Cost" })).toBeTruthy();
  });

  it("edits the customer by tapping the title", async () => {
    const present = vi.fn();
    show({ path: "/jobs/9", voice: { present } });
    fireEvent.click(await screen.findByRole("button", { name: "Gupta ji · Shop" }));
    const box = await screen.findByRole("textbox", { name: "Customer" });
    expect(box.value).toBe("Gupta ji");
    fireEvent.change(box, { target: { value: "Gupta sahab" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(present).toHaveBeenCalledTimes(1));
    expect((await api.job(9)).job.customer).toBe("Gupta sahab");
  });

  it("words the page in Hindi", async () => {
    show({ lang: "hi", path: "/jobs/9" });
    expect(await screen.findByText("जैसा बोला")).toBeTruthy();
    openRows();
    expect(screen.getByText("क्या मिला")).toBeTruthy();
    expect(screen.getByText("पेमेंट")).toBeTruthy();
    for (const name of ["क्या मिला बदलें", "सामान का खर्च बदलें"])
      expect(screen.getByRole("button", { name })).toBeTruthy();
    expect(screen.getByText("Gupta ji के लिए बोलिए, नाम ज़रूरी नहीं")).toBeTruthy();
  });
});

describe("Pending Money", () => {
  it("draws the total, one card per pending job and the dock example", async () => {
    show({ path: "/pending" });
    expect(await screen.findByText("₹650")).toBeTruthy();
    expect(screen.getByText("from 2 jobs")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Mark Received" })).toHaveLength(2);
    // Newest first: Mehta ji (yesterday) before Rao ji.
    const names = [...document.querySelectorAll("[data-card][data-job]")].map(
      (card) => card.dataset.job,
    );
    expect(names).toEqual(["8", "6"]);
    // The example is built from the first pending job (Mehta ji), not a fixed sentence.
    expect(screen.getByText(/^Or say: “Mehta ji ne \d+ de diye”$/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Jobs" }).getAttribute("href")).toBe("/jobs");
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
    expect(screen.getAllByRole("button", { name: "Mark Received" })).toHaveLength(1);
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
    const buttons = await screen.findAllByRole("button", { name: "Mark Received" });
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
    const buttons = await screen.findAllByRole("button", { name: "Mark Received" });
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
