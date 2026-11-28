// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { normalizeTimelineItem } from "@/api/live/normalize.js";
import { CANVAS_NOW, freshWorld, loginAs } from "@/api/mock/testkit.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import JobPage from "./JobPage.jsx";

const session = vi.hoisted(() => ({ me: null }));
const voice = vi.hoisted(() => ({ highlightJobId: null, present: null }));

vi.mock("@/layouts/useIsWide.js", () => ({ useIsWide: () => false }));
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

const ESTIMATE_HI = "शर्मा जी की स्विफ्ट, आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।";
const DONE_HI = "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।";
const sayOn141 = (text) => api.say({ screen: "job", source: "typed", job_id: 141, text });

let client;

/** Sign in as `who`, let `before` change the world, then open the job page. */
async function open(who, id, { lang = "hi", before } = {}) {
  session.me = await loginAs(who);
  if (before) await before();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[`/jobs/${id}`]}>
          <Routes>
            <Route path="/jobs" element={<div>the list</div>} />
            <Route path="/jobs/:id" element={<JobPage />} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: CANVAS_NOW });
  setMockDelay(0);
  freshWorld();
  // The real present() shows the reply and reads the data again.
  voice.present = vi.fn(() => client.invalidateQueries());
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("JobPage, shop", () => {
  it("shows a job as seeded (C7) in Hindi", async () => {
    await open("raju", 141);
    expect(await screen.findByText("जॉब 141")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "शर्मा जी" })).toBeTruthy();
    expect(screen.getByText("स्विफ्ट · 1234")).toBeTruthy();
    expect(screen.getByText("नया")).toBeTruthy();
    expect(screen.getByText("राजू · कल")).toBeTruthy();
    expect(screen.getByText("ब्रेक से आवाज़ आ रही है")).toBeTruthy();
    expect(screen.getByRole("link", { name: "वापस" }).getAttribute("href")).toBe("/jobs");
    const dock = screen.getByTestId("dock");
    expect(dock.dataset.screen).toBe("job");
    expect(dock.dataset.job).toBe("141");
    expect(document.querySelector("[data-update]")).toBeNull();
  });

  it("shows it in English", async () => {
    await open("raju", 141, { lang: "en" });
    expect(await screen.findByText("Job 141")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sharma ji" })).toBeTruthy();
    expect(screen.getByText("Swift · 1234")).toBeTruthy();
    expect(screen.getByText("New")).toBeTruthy();
    expect(screen.getByText("Raju · Tomorrow")).toBeTruthy();
    expect(screen.getByText("Noise from the brakes")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back" })).toBeTruthy();
  });

  it("keeps a removed update, struck through (C3)", async () => {
    await open("raju", 141, {
      before: async () => {
        await sayOn141(ESTIMATE_HI);
        await sayOn141(DONE_HI);
        await api.undo();
      },
    });
    expect(await screen.findByText("हटाया")).toBeTruthy();
    expect(screen.getByText(DONE_HI).tagName).toBe("S");
    expect(screen.getByText(ESTIMATE_HI).tagName).toBe("DIV");
    expect(screen.getByText("₹1,500")).toBeTruthy();
    expect(screen.getByText("खर्चा")).toBeTruthy();
    expect(screen.getByText("काम चालू")).toBeTruthy();
    expect(screen.getAllByText("राजू · 4:00").length).toBe(2);
  });

  it("keeps the old amount, struck through, after a correction (G6)", async () => {
    const before = async () => {
      await sayOn141(ESTIMATE_HI);
      await sayOn141(DONE_HI);
      await api.editJob(141, { field: "amount", value: "1200" });
    };
    await open("raju", 141, { before });
    expect(await screen.findByText("₹1,200")).toBeTruthy();
    expect(screen.getByText("राजू ने बदला")).toBeTruthy();
    const struck = screen.getAllByText("₹1,500").filter((node) => node.tagName === "S");
    expect(struck.length).toBe(1);
    expect(screen.getByText("पूरा")).toBeTruthy();
    cleanup();
    await open("raju", 141, { lang: "en" });
    expect(await screen.findByText("Changed by Raju")).toBeTruthy();
    expect(screen.getByText("Done")).toBeTruthy();
    expect(screen.getByText("Estimate")).toBeTruthy();
  });

  it("shows who confirmed a job and when (H3)", async () => {
    await open("meena", 133, { before: () => api.confirmJob(133) });
    expect(await screen.findByText("जॉब 133")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "दुबे जी" })).toBeTruthy();
    expect(screen.getByText("पक्का")).toBeTruthy();
    expect(screen.getByText("मीना · 4:00")).toBeTruthy();
    expect(screen.getByText("₹2,200")).toBeTruthy();
    cleanup();
    await open("meena", 133, { lang: "en" });
    expect(await screen.findByText("Confirmed")).toBeTruthy();
    expect(screen.getByText("Meena · 4:00")).toBeTruthy();
  });
});

describe("JobPage, a cost request", () => {
  it("shows the technician the request and no buttons (I1)", async () => {
    await open("raju", 139);
    expect(await screen.findByText("चेन सेट चाहिए")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "खान साहब" })).toBeTruthy();
    expect(screen.getByText("स्प्लेंडर · 2468")).toBeTruthy();
    expect(screen.getByText("₹1,800")).toBeTruthy();
    expect(screen.getByText("खर्चा")).toBeTruthy();
    expect(screen.getByText("लेट")).toBeTruthy();
    expect(screen.getByText("पार्ट्स का इंतज़ार")).toBeTruthy();
    expect(screen.getByText("दीपक")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "नहीं" })).toBeNull();
    expect(screen.queryByRole("button", { name: "ठीक है" })).toBeNull();
  });

  it("lets the manager say OK (I2)", async () => {
    await open("meena", 139, { lang: "en" });
    expect(await screen.findByText("Needs a chain set")).toBeTruthy();
    expect(screen.getByRole("button", { name: "No" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(voice.present).toHaveBeenCalledTimes(1));
    expect(voice.present.mock.calls[0][0].intent).toBe("decide");
    expect(await screen.findByText("Approved")).toBeTruthy();
    expect(screen.getByText("Meena · 4:00")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "OK" })).toBeNull();
  });

  it("asks the manager for one of three reasons on No (I3)", async () => {
    await open("meena", 139);
    fireEvent.click(await screen.findByRole("button", { name: "नहीं" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "क्यों नहीं?" })).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "ग्राहक ने मना किया" })).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "ज़रूरत नहीं" })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "रकम गलत है" }));
    await waitFor(() => expect(voice.present).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("रकम गलत है")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "नहीं" })).toBeNull();
    const detail = await api.job(139);
    expect(detail.timeline[0].reason).toBe("wrong_amount");
  });

  it("names the three reasons in English", async () => {
    await open("meena", 139, { lang: "en" });
    fireEvent.click(await screen.findByRole("button", { name: "No" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("heading", { name: "Why not?" })).toBeTruthy();
    for (const reason of ["Customer refused", "Wrong amount", "Not needed"]) {
      expect(within(sheet).getByRole("button", { name: reason })).toBeTruthy();
    }
  });
});

describe("JobPage, tap a name to type it (G7)", () => {
  it("saves the typed name and hands the answer to the reply surface", async () => {
    await open("raju", 141);
    fireEvent.click(await screen.findByRole("button", { name: "शर्मा जी" }));
    const field = await screen.findByRole("textbox", { name: "ग्राहक" });
    expect(field.value).toBe("शर्मा जी");
    fireEvent.change(field, { target: { value: "वर्मा जी" } });
    fireEvent.click(screen.getByRole("button", { name: "ठीक है" }));
    await waitFor(() => expect(voice.present).toHaveBeenCalledTimes(1));
    expect(voice.present.mock.calls[0][0].card.kind).toBe("saved");
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "ग्राहक" })).toBeNull());
    expect(await screen.findByRole("heading", { name: "वर्मा जी" })).toBeTruthy();
  });

  it("closes without saving when the name is unchanged", async () => {
    const edit = vi.spyOn(api, "editJob");
    await open("raju", 141, { lang: "en" });
    fireEvent.click(await screen.findByRole("button", { name: "Sharma ji" }));
    expect((await screen.findByRole("textbox", { name: "Customer" })).value).toBe("Sharma ji");
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Customer" })).toBeNull());
    expect(edit).not.toHaveBeenCalled();
  });
});

describe("JobPage, solo (B7)", () => {
  const guptaId = async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    return jobs.find((job) => job.customer === "Gupta ji").id;
  };

  it("shows the sentence and the money in Hindi", async () => {
    await open("imran", await guptaId());
    expect(await screen.findByRole("heading", { name: "गुप्ता जी" })).toBeTruthy();
    expect(screen.getByText("दुकान · कल")).toBeTruthy();
    expect(
      screen.getByText("गुप्ता जी की दुकान पर गीज़र का थर्मोस्टैट बदला, साढ़े छह सौ रुपये लिए।"),
    ).toBeTruthy();
    expect(screen.getByText("₹650")).toBeTruthy();
    expect(screen.getByText("मिले")).toBeTruthy();
  });

  it("shows it in English", async () => {
    await open("imran", await guptaId(), { lang: "en" });
    expect(await screen.findByRole("heading", { name: "Gupta ji" })).toBeTruthy();
    expect(screen.getByText("Shop · Yesterday")).toBeTruthy();
    expect(screen.getByText("₹650")).toBeTruthy();
    expect(screen.getByText("Paid")).toBeTruthy();
  });

  it("goes back to the list when the job does not exist", async () => {
    await open("imran", 99999);
    expect(await screen.findByText("the list")).toBeTruthy();
  });
});

describe("JobPage with the real API's rows", () => {
  /** The seeded job with these rows as its timeline, as the server would send them. */
  async function withRows(who, id, rows, patch = {}) {
    await loginAs(who);
    const detail = await api.job(id);
    const base = {
      kind: "update",
      author: "Raju",
      author_hi: "राजू",
      at: detail.job.at,
      transcript: "",
      text: null,
      work: null,
      diagnosis: null,
      work_done: null,
      needs: null,
      amount: null,
      amount_kind: null,
      payment: null,
      status: null,
      old_amount: null,
      changed_by: null,
      changed_by_hi: null,
      decision: null,
      reason: null,
      decided_by: null,
      decided_by_hi: null,
      decided_at: null,
      deleted_by: null,
      deleted_by_hi: null,
      deleted_at: null,
    };
    vi.spyOn(api, "job").mockResolvedValue({
      ...detail,
      job: { ...detail.job, ...patch },
      timeline: rows.map((row, index) => ({ ...base, id: 900 + index, ...row })),
    });
  }

  const ROWS = [
    // A Paid tap: an amount and a mark, no sentence.
    { amount: 350, amount_kind: "payment", payment: "received" },
    // The parts cost said in the sentence below, saved beside it.
    {
      amount: 180,
      amount_kind: "cost",
      text: { hi: "सामान 180 का आया", en: "Parts cost 180 rupees" },
    },
    {
      amount: 350,
      amount_kind: "charged",
      text: { hi: "एमसीबी बदली, 350 रुपये", en: "Replaced the MCB, 350 rupees" },
    },
    // Nothing to show at all.
    {},
    // A sentence that was only a parts cost: the adapter marks its words as said.
    {
      amount: 90,
      amount_kind: "cost",
      text: { hi: "तार 90 का लाया", en: "Bought wire for 90" },
      said: { hi: "तार 90 का लाया", en: "Bought wire for 90" },
    },
  ];

  it("draws a parts cost as a quiet line, and a Paid tap as its amount and mark", async () => {
    await withRows("raju", 141, ROWS);
    await open("raju", 141, { lang: "en" });
    const cost = await screen.findByText("Parts cost ₹180");
    const line = cost.closest("[data-update]");
    expect(line.hasAttribute("data-parts-cost")).toBe(true);
    expect(cost.className).toContain("text-small");
    expect(cost.className).toContain("text-ink-2");
    // No charge-sized amount and no mark on the cost line.
    expect(within(line).queryByText("₹180")).toBeNull();
    expect(line.querySelector("[data-kind]")).toBeNull();
    expect(screen.queryByText("Parts cost 180 rupees")).toBeNull();
    const saidLine = screen.getByText("Parts cost ₹90").closest("[data-update]");
    expect(within(saidLine).getByText("Bought wire for 90")).toBeTruthy();

    const tap = document.querySelector('[data-update="900"]');
    expect(within(tap).getByText("₹350")).toBeTruthy();
    expect(within(tap).getByText("Paid")).toBeTruthy();
    expect(screen.getByText("Replaced the MCB, 350 rupees")).toBeTruthy();
    expect(document.body.textContent).not.toContain("null");
    expect(document.querySelector('[data-update="903"]')).toBeTruthy();
  });

  it("words the parts cost in Hindi", async () => {
    await withRows("raju", 141, ROWS);
    await open("raju", 141);
    expect(await screen.findByText("सामान का खर्च ₹180")).toBeTruthy();
    expect(screen.getByText("मिले")).toBeTruthy();
  });

  it("keeps the parts cost out of a solo job's money and skips rows with no sentence", async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    const id = jobs.find((job) => job.customer === "Gupta ji").id;
    await withRows("imran", id, ROWS);
    await open("imran", id, { lang: "en" });
    const cost = await screen.findByText("Parts cost ₹180");
    expect(cost.className).toContain("text-ink-2");
    expect(screen.getByText("Replaced the MCB, 350 rupees")).toBeTruthy();
    // The figure is the job's own total, as sent.
    expect(screen.getByText("₹650")).toBeTruthy();
    expect(document.body.textContent).not.toContain("null");
  });

  // A Paid tap exactly as the server sends it (applyPayment), read through the live adapter.
  const paidTap = (total) => {
    const line =
      total > 0
        ? { hi: `${total} रुपये मिले`, en: `₹${total} received` }
        : { hi: "पैसे मिले", en: "Payment received" };
    return normalizeTimelineItem({
      transcript: "",
      transcript_t: line,
      text: line,
      amount: total > 0 ? total : null,
      amount_kind: total > 0 ? "payment" : null,
      payment: "received",
    });
  };

  it("draws the server's Paid tap as its amount and mark, never as a sentence", async () => {
    await withRows("raju", 141, [paidTap(1400), paidTap(0)]);
    await open("raju", 141, { lang: "en" });
    const tap = await waitFor(() => {
      const row = document.querySelector('[data-update="900"]');
      expect(row).toBeTruthy();
      return row;
    });
    expect(within(tap).getByText("₹1,400")).toBeTruthy();
    expect(within(tap).getByText("Paid")).toBeTruthy();
    expect(screen.queryByText("₹1400 received")).toBeNull();
    // No total, so no amount: the Paid mark alone.
    const bare = document.querySelector('[data-update="901"]');
    expect(within(bare).getByText("Paid")).toBeTruthy();
    expect(screen.queryByText("Payment received")).toBeNull();
    cleanup();
    await open("raju", 141);
    await waitFor(() => expect(document.querySelector('[data-update="900"]')).toBeTruthy());
    expect(screen.queryByText("1400 रुपये मिले")).toBeNull();
    expect(screen.queryByText("पैसे मिले")).toBeNull();
    expect(screen.getAllByText("मिले")).toHaveLength(2);
  });

  it("does not draw the server's Paid tap as a sentence on a solo job either", async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    const id = jobs.find((job) => job.customer === "Gupta ji").id;
    await withRows("imran", id, [
      paidTap(650),
      { amount: 650, amount_kind: "charged", text: { hi: "पंखा लगाया", en: "Fitted the fan" } },
    ]);
    await open("imran", id, { lang: "en" });
    expect(await screen.findByText("Fitted the fan")).toBeTruthy();
    expect(screen.queryByText("₹650 received")).toBeNull();
    // The money row says it: the amount once, and Paid.
    expect(screen.getAllByText("₹650")).toHaveLength(1);
    expect(screen.getByText("Paid")).toBeTruthy();
  });

  it("shows the status a cost-only sentence set, on its quiet line", async () => {
    const said = { hi: "तार 90 का लाया, काम पूरा", en: "Bought wire for 90, work done" };
    await withRows("raju", 141, [
      { amount: 90, amount_kind: "cost", status: "completed", text: said, said },
      { amount: 180, amount_kind: "cost", text: { hi: "x", en: "Parts cost 180 rupees" } },
      { amount: 70, amount_kind: "cost", status: "completed", deleted_at: "2026-11-26T09:00:00Z" },
    ]);
    await open("raju", 141, { lang: "en" });
    const line = (await screen.findByText("Parts cost ₹90")).closest("[data-update]");
    expect(line.hasAttribute("data-parts-cost")).toBe(true);
    expect(within(line).getByText("Done")).toBeTruthy();
    expect(line.querySelector('[data-kind="completed"]')).not.toBeNull();
    // A cost row that set nothing has no mark; a removed one shows only that it was removed.
    const plain = screen.getByText("Parts cost ₹180").closest("[data-update]");
    expect(plain.querySelector("[data-kind]")).toBeNull();
    const removed = screen.getByText("Parts cost ₹70").closest("[data-update]");
    expect(removed.querySelector("[data-kind]")).toBeNull();
    expect(within(removed).getByText("Removed")).toBeTruthy();
  });

  it("shows what was said under a solo job's parts cost, as the shop's timeline does", async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    const id = jobs.find((job) => job.customer === "Gupta ji").id;
    await withRows("imran", id, ROWS);
    await open("imran", id, { lang: "en" });
    const cost = (await screen.findByText("Parts cost ₹90")).parentElement;
    const said = within(cost).getByText("Bought wire for 90");
    expect(said.hasAttribute("data-said")).toBe(true);
    expect(cost.className).toContain("text-ink-2");
    // The cost saved beside an update has no sentence of its own.
    expect(screen.getByText("Parts cost ₹180")).toBeTruthy();
    expect(document.querySelectorAll("[data-said]")).toHaveLength(1);
    cleanup();
    await open("imran", id);
    expect(await screen.findByText("तार 90 का लाया")).toBeTruthy();
    expect(screen.getByText("सामान का खर्च ₹90")).toBeTruthy();
  });

  it("still names a solo job that has no customer and no work", async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    const job = jobs[0];
    await withRows("imran", job.id, [], { customer: null, customer_hi: null, work: null });
    await open("imran", job.id, { lang: "en" });
    expect(await screen.findByRole("heading", { name: `Job ${job.number}` })).toBeTruthy();
  });

  it("draws a shop job with no customer, vehicle, assignee or due day", async () => {
    await withRows("raju", 141, [], {
      customer: null,
      customer_hi: null,
      vehicle: null,
      vehicle_hi: null,
      plate_last4: null,
      assignee: null,
      assignee_hi: null,
      due: null,
      work: null,
    });
    await open("raju", 141, { lang: "en" });
    expect(await screen.findByText("Job 141")).toBeTruthy();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(document.body.textContent).not.toContain("null");
  });

  it("goes back to the list when the job is another shop's (403)", async () => {
    session.me = await loginAs("raju");
    vi.spyOn(api, "job").mockRejectedValue(
      Object.assign(new Error("not_allowed"), { code: "not_allowed", status: 403 }),
    );
    await open("raju", 141);
    expect(await screen.findByText("the list")).toBeTruthy();
  });
});
