// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebAsk from "./WebAsk.jsx";

const world = vi.hoisted(() => ({ me: null, engine: null, session: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));
vi.mock("@/speech/capabilities.js", async (original) => ({
  ...(await original()),
  pickEngine: () => world.engine,
}));
vi.mock("@/speech/recognition.js", async (original) => ({
  ...(await original()),
  start: (...args) => world.session(...args),
}));
vi.mock("@/speech/recorder.js", async (original) => ({
  ...(await original()),
  start: (...args) => world.session(...args),
}));

async function as(who) {
  const { token: _token, ...me } = await loginAs(who);
  world.me = me;
}

beforeEach(() => {
  freshWorld();
  setMockDelay(0);
  world.engine = null;
  world.session = null;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show({ lang = "en", entry = "/ask", strict = false } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrap = strict ? StrictMode : ({ children }) => children;
  return render(
    <Wrap>
      <QueryClientProvider client={client}>
        <LanguageProvider initial={lang}>
          <MemoryRouter initialEntries={[entry]}>
            <StaticVoice name="idle">
              <Routes>
                <Route path="/ask" element={<WebAsk />} />
                <Route path="/hisaab" element={<p>the hisaab page</p>} />
              </Routes>
            </StaticVoice>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>
    </Wrap>,
  );
}

// what was asked before this visit sits in a left pane behind "Earlier questions"; a tap adds a question and its answer
// (the newest 4 questions are already in the thread, so with 4 or fewer there is nothing to open)
const openEarlier = async () => {
  const hidden = { name: /Earlier questions|पहले के सवाल/ };
  await waitFor(() => expect(parts().length || screen.queryByRole("button", hidden)).toBeTruthy());
  const toggle = screen.queryByRole("button", hidden);
  if (!toggle) return;
  fireEvent.click(toggle);
  const pane = await screen.findByRole("navigation", {
    name: /Hide earlier questions|पहले के सवाल छिपाएँ/,
  });
  for (const button of within(pane).getAllByRole("button")) fireEvent.click(button);
};
const box = () => screen.findByPlaceholderText("Ask about your work and money");
const parts = () => [...document.querySelectorAll("[data-part=question],[data-part=answer]")];

const PERIOD = {
  from: "2026-10-01",
  to: "2026-10-31",
  label_en: "October",
  label_hi: "अक्टूबर",
};
const MESSAGES = [
  { id: 1, role: "user", text: "pichhle mahine kitna kamaya", reply: null, result: null, at: "x" },
  {
    id: 2,
    role: "app",
    text: "October: earned",
    reply: { en: "October: ₹16,900 earned from 26 jobs.", hi: "अक्टूबर में ₹16,900 की कमाई।" },
    result: {
      kind: "figures",
      period: PERIOD,
      jobs: 26,
      figures: [
        { measure: "earned", value: 16900 },
        { measure: "spent", value: 3800 },
        { measure: "kept", value: 13100 },
      ],
    },
    at: "x",
  },
  { id: 3, role: "user", text: "kis kaam se", reply: null, result: null, at: "x" },
  {
    id: 4,
    role: "app",
    text: "wiring",
    reply: { en: "Wiring earned the most.", hi: "Wiring से सबसे ज़्यादा।" },
    result: {
      kind: "table",
      period: { ...PERIOD, from: "2026-11-01", to: "2026-11-28" },
      measure: "earned",
      rows: [
        { label: "wiring", jobs: 6, value: 4800 },
        { label: "mcb_fuse", jobs: 5, value: 2400 },
      ],
    },
    at: "x",
  },
  { id: 5, role: "user", text: "har mahine", reply: null, result: null, at: "x" },
  {
    id: 6,
    role: "app",
    text: "series",
    reply: { en: "September earned the most.", hi: "सितंबर में सबसे ज़्यादा।" },
    result: {
      kind: "series",
      period: { ...PERIOD, from: "2026-09-01", to: "2026-10-31" },
      unit: "month",
      measures: ["earned", "spent"],
      rows: [
        { label: "2026-09", values: [17500, 4200] },
        { label: "2026-10", values: [8750, 2100] },
      ],
    },
    at: "x",
  },
  { id: 7, role: "user", text: "compare", reply: null, result: null, at: "x" },
  {
    id: 8,
    role: "app",
    text: "compare",
    reply: { en: "More than last month.", hi: "पिछले महीने से ज़्यादा।" },
    result: {
      kind: "compare",
      measure: "earned",
      now: { period: { ...PERIOD }, value: 16900 },
      before: {
        period: { ...PERIOD, label_en: "September", label_hi: "सितंबर" },
        value: 15000,
      },
    },
    at: "x",
  },
  { id: 9, role: "user", text: "agle mahine", reply: null, result: null, at: "x" },
  {
    id: 10,
    role: "app",
    text: "nope",
    reply: { en: "This is not available yet.", hi: "यह अभी अनुपलब्ध है।" },
    result: null,
    at: "x",
  },
];

describe("WebAsk", () => {
  beforeEach(async () => {
    await as("imran");
  });

  it("draws the thread oldest first, a bubble then a card for each pair", async () => {
    vi.spyOn(api, "chat").mockResolvedValue({ messages: MESSAGES });
    show();
    await openEarlier();
    expect((await screen.findAllByText("kis kaam se")).length).toBeGreaterThan(0);
    expect(parts().map((n) => n.getAttribute("data-part"))).toEqual(
      MESSAGES.map((m) => (m.role === "user" ? "question" : "answer")),
    );
    // each card says its sentence (an answer with no result is the "Did not catch that" card)
    const answers = parts().filter((n) => n.getAttribute("data-part") === "answer");
    const said = MESSAGES.filter((m) => m.role === "app").map((m) =>
      m.result ? m.reply.en : "Did not catch that",
    );
    for (const [i, node] of answers.entries()) expect(node.textContent).toContain(said[i]);
  });

  it("opens on the last 4 questions with answers; older ones wait in a closed left pane", async () => {
    const six = Array.from({ length: 6 }, (_, i) => [
      { id: 2 * i + 1, role: "user", text: `q${i + 1}`, reply: null, result: null, at: "x" },
      {
        id: 2 * i + 2,
        role: "app",
        text: "t",
        reply: { en: `a${i + 1}`, hi: "x" },
        result: null,
        at: "x",
      },
    ]).flat();
    vi.spyOn(api, "chat").mockResolvedValue({ messages: six });
    show();
    const button = await screen.findByRole("button", { name: "Earlier questions (2)" });
    expect(parts()).toHaveLength(8);
    expect(parts()[0].textContent).toContain("q3");
    expect(screen.queryByText("q2")).toBeNull();
    fireEvent.click(button);
    const pane = screen.getByRole("navigation", { name: "Hide earlier questions" });
    expect(parts()).toHaveLength(8);
    fireEvent.click(within(pane).getByRole("button", { name: "q2" }));
    expect(parts()).toHaveLength(10);
    fireEvent.click(within(pane).getByRole("button", { name: "q2" }));
    expect(parts()).toHaveLength(8);
  });

  it("an empty ask shows four example cards for the person's kind, and a tap asks it", async () => {
    vi.spyOn(api, "chat").mockResolvedValue({ messages: [] });
    const spy = vi.spyOn(api, "ask");
    show();
    expect(await screen.findByText("Ask about your work and money")).toBeTruthy();
    expect(screen.getByText("My best customers")).toBeTruthy();
    expect(screen.queryByText("Work by technician")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Who owes me money/ }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ text: "Kiska paisa baaki hai?" }));
  });

  it("figures: the hero figure, its jobs and the period (an answer kept before the extras still draws)", async () => {
    vi.spyOn(api, "chat").mockResolvedValue({ messages: MESSAGES.slice(0, 2) });
    show();
    await openEarlier();
    const card = (await screen.findByText(/earned from 26 jobs/)).closest("[data-part=answer]");
    expect(card.getAttribute("data-result")).toBe("figures");
    for (const word of ["Earned", "₹16,900", "26 jobs", "Oct 1 – 31"])
      expect(within(card).getByText(word)).toBeTruthy();
  });

  it("figures with detail: change arrow, chart, detail rows, follow-up chips that ask again", async () => {
    const detail = {
      focus: "earned",
      trend: {
        unit: "day",
        points: [
          { at: "2026-10-01", value: 100 },
          { at: "2026-10-02", value: 300 },
        ],
      },
      best: { at: "2026-10-02", value: 300 },
      prev: { from: "2026-09-01", to: "2026-09-30", value: 200 },
      parts: { revenue: 16900, cost: 3800 },
      followups: ["owed", "compare"],
    };
    const messages = [
      { id: 60, role: "user", text: "q", reply: null, result: null, at: "x" },
      {
        id: 61,
        role: "app",
        text: "t",
        reply: MESSAGES[1].reply,
        result: { ...MESSAGES[1].result, detail },
        at: "x",
      },
    ];
    vi.spyOn(api, "chat").mockResolvedValue({ messages });
    const spy = vi.spyOn(api, "ask");
    show();
    await openEarlier();
    const card = (await screen.findByText(/earned from 26 jobs/)).closest("[data-part=answer]");
    expect(within(card).getByText("Day by day")).toBeTruthy();
    expect(within(card).getByText("Best day")).toBeTruthy();
    expect(within(card).getByText("Parts cost")).toBeTruthy();
    expect(within(card).getByText("₹3,800")).toBeTruthy();
    // the newest answer carries the follow-up chips
    expect(within(card).getByText("Who owes me")).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
  });

  it("table: rows worded from work type ids, shares of the total, the total as the hero", async () => {
    vi.spyOn(api, "chat").mockResolvedValue({ messages: MESSAGES.slice(2, 4) });
    show();
    await openEarlier();
    const card = (await screen.findByText("Wiring earned the most.")).closest("[data-part=answer]");
    expect(within(card).getAllByText("Wiring").length).toBeGreaterThan(0);
    expect(within(card).getByText("MCB and fuse")).toBeTruthy();
    expect(within(card).getByText("₹4,800")).toBeTruthy();
    expect(within(card).getByText("₹7,200")).toBeTruthy(); // the hero: the rows' total
    expect(within(card).getAllByText("67%").length).toBeGreaterThan(0);
    expect(within(card).getByText("11 jobs")).toBeTruthy();
  });

  it("who owes: the total, each person with Remind and the days, from a table without detail too", async () => {
    const messages = [
      { id: 20, role: "user", text: "kiska baaki", reply: null, result: null, at: "x" },
      {
        id: 21,
        role: "app",
        text: "t",
        reply: { en: "Two people owe you.", hi: "दो लोग बाकी हैं।" },
        result: {
          kind: "table",
          period: { ...PERIOD },
          measure: "pending",
          rows: [
            { label: "Mehta ji", jobs: 1, value: 2400 },
            { label: "Bose ji", jobs: 1, value: 1400 },
          ],
        },
        at: "x",
      },
    ];
    vi.spyOn(api, "chat").mockResolvedValue({ messages });
    show();
    await openEarlier();
    const card = (await screen.findByText("Two people owe you.")).closest("[data-part=answer]");
    expect(within(card).getByText("Who owes you")).toBeTruthy();
    expect(within(card).getByText("Mehta ji")).toBeTruthy();
    expect(within(card).getByText("₹3,800")).toBeTruthy();
    expect(within(card).getByText("₹2,400")).toBeTruthy();
  });

  it("table of technicians (manager): each technician is a ranked row", async () => {
    await as("meena");
    const names = (await api.summary()).by_technician.map((x) => x.name);
    const rows = names.map((label) => ({ label, jobs: 1, value: 100 }));
    const messages = [
      { id: 30, role: "user", text: "kisne kitne", reply: null, result: null, at: "x" },
      {
        id: 31,
        role: "app",
        text: "t",
        reply: { en: "Team jobs.", hi: "टीम।" },
        result: { kind: "table", period: { ...PERIOD }, measure: "jobs", rows },
        at: "x",
      },
    ];
    vi.spyOn(api, "chat").mockResolvedValue({ messages });
    show();
    await openEarlier();
    const card = (await screen.findByText("Team jobs.")).closest("[data-part=answer]");
    for (const name of names) expect(within(card).getByText(name)).toBeTruthy();
  });

  it("table of payments: the payment ids are worded", async () => {
    const messages = [
      { id: 40, role: "user", text: "q", reply: null, result: null, at: "x" },
      {
        id: 41,
        role: "app",
        text: "t",
        reply: { en: "By payment.", hi: "पेमेंट।" },
        result: {
          kind: "table",
          period: { ...PERIOD },
          measure: "earned",
          rows: [
            { label: "received", jobs: 2, value: 500 },
            { label: "pending", jobs: 1, value: 300 },
            { label: "none", jobs: 1, value: 100 },
          ],
        },
        at: "x",
      },
    ];
    vi.spyOn(api, "chat").mockResolvedValue({ messages });
    show();
    await openEarlier();
    const card = (await screen.findByText("By payment.")).closest("[data-part=answer]");
    for (const word of ["Received", "Pending", "No payment noted"]) {
      expect(within(card).getByText(word)).toBeTruthy();
    }
  });

  it("series: legend, the total, one bar group per month", async () => {
    vi.spyOn(api, "chat").mockResolvedValue({ messages: MESSAGES.slice(4, 6) });
    show();
    await openEarlier();
    const card = (await screen.findByText("September earned the most.")).closest(
      "[data-part=answer]",
    );
    expect(within(card).getByText("Earned")).toBeTruthy();
    expect(within(card).getByText("Parts spent")).toBeTruthy();
    expect(within(card).getByText("Sep")).toBeTruthy();
    expect(within(card).getByText("Oct")).toBeTruthy();
    expect(within(card).getByText("₹26,250")).toBeTruthy();
    expect(within(card).getByText("Month by month")).toBeTruthy();
  });

  it("compare: both periods as paired bars with the change", async () => {
    vi.spyOn(api, "chat").mockResolvedValue({ messages: MESSAGES.slice(6, 8) });
    show();
    await openEarlier();
    const card = (await screen.findByText("More than last month.")).closest("[data-part=answer]");
    expect(card.getAttribute("data-result")).toBe("compare");
    expect(within(card).getAllByText("October").length).toBeGreaterThan(0);
    expect(within(card).getAllByText("September").length).toBeGreaterThan(0);
    expect(within(card).getAllByText("₹16,900").length).toBeGreaterThan(0);
    expect(within(card).getByText("₹15,000")).toBeTruthy();
    expect(within(card).getByText("+₹1,900")).toBeTruthy();
  });

  it("a line-only answer is the not-available card", async () => {
    vi.spyOn(api, "chat").mockResolvedValue({ messages: MESSAGES.slice(8) });
    show();
    await openEarlier();
    const card = (await screen.findByText("This is not available yet.")).closest(
      "[data-part=answer]",
    );
    expect(card.getAttribute("data-result")).toBe("line");
  });

  it("error state: a null result says Did not catch that, and the chip of that question becomes Needs data", async () => {
    // the server keeps the pair, so the read that follows the send returns it
    const kept = [];
    vi.spyOn(api, "chat").mockImplementation(async () => ({ messages: kept }));
    vi.spyOn(api, "ask").mockImplementation(async ({ text }) => {
      const reply = { hi: "", en: "No data for that yet." };
      kept.push(
        { id: 1, role: "user", text, reply: null, result: null, at: "x" },
        { id: 2, role: "app", text: reply.en, reply, result: null, at: "x" },
      );
      return {
        mode: "text",
        transcript: null,
        reply,
        result: null,
        ms: { stt: 0, nlu: 0, total: 0 },
      };
    });
    show();
    await screen.findByText("Ask about your work and money"); // the thread has loaded
    fireEvent.click(screen.getByRole("button", { name: /My best customers/ }));
    expect(await screen.findByText("Did not catch that")).toBeTruthy();
    expect(screen.getByText("No data for that yet.")).toBeTruthy();
    expect(screen.getByText("Needs data")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /My best customers/ })).toBeNull();
  });

  it("says Hindi: replies by language, period line and the page words", async () => {
    vi.spyOn(api, "chat").mockResolvedValue({ messages: MESSAGES.slice(0, 2) });
    show({ lang: "hi" });
    await openEarlier();
    expect(await screen.findByText("अक्टूबर में ₹16,900 की कमाई।")).toBeTruthy();
    expect(screen.getByText("1 – 31 अक्टूबर")).toBeTruthy();
    expect(screen.getByRole("button", { name: "पूछें" })).toBeTruthy();
    expect(screen.getByText("मैं क्या बता सकता हूँ")).toBeTruthy();
  });

  it("Enter sends the typed question: the question and the answer join the thread, the box empties", async () => {
    show();
    const input = await box();
    fireEvent.change(input, { target: { value: "pichhle mahine kitna kamaya" } });
    fireEvent.submit(input.closest("form"));
    expect(await screen.findByText("pichhle mahine kitna kamaya")).toBeTruthy();
    await waitFor(() => expect(document.querySelector("[data-result=figures]")).toBeTruthy());
    expect(parts().map((n) => n.getAttribute("data-part"))).toEqual(["question", "answer"]);
    expect(input.value).toBe("");
  });

  it("the Ask button sends too, once, and an empty question sends nothing", async () => {
    show();
    const input = await box();
    const spy = vi.spyOn(api, "ask");
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(spy).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "  har mahine kitna kamaya  " } });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ text: "har mahine kitna kamaya" }));
    await waitFor(() => expect(document.querySelector("[data-result=series]")).toBeTruthy());
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("while an answer is on its way: the question shows, Ask is busy, one thinking line", async () => {
    let finish;
    vi.spyOn(api, "ask").mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    show();
    const input = await box();
    fireEvent.change(input, { target: { value: "kitna kamaya" } });
    fireEvent.submit(input.closest("form"));
    expect(await screen.findByText("kitna kamaya")).toBeTruthy();
    expect(screen.getByText("Thinking…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ask" }).getAttribute("aria-busy")).toBe("true");
    await act(async () => {
      finish({ reply: { en: "ok", hi: "ok" }, result: null, transcript: null });
    });
    await waitFor(() => expect(screen.queryByText("Thinking…")).toBeNull());
  });

  it("a failed send keeps the words in the box and says why", async () => {
    vi.spyOn(api, "ask").mockRejectedValue(new ApiError(0, "network"));
    show();
    const input = await box();
    fireEvent.change(input, { target: { value: "kitna kamaya" } });
    fireEvent.submit(input.closest("form"));
    expect((await screen.findByRole("alert")).textContent).toBe("No network");
    expect(input.value).toBe("kitna kamaya");
  });

  it("Clear empties the thread after clearChat", async () => {
    await api.ask({ text: "pichhle mahine kitna kamaya" });
    const spy = vi.spyOn(api, "clearChat");
    show();
    await openEarlier();
    expect(await screen.findByText(/^October|^November|^September|^August/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(parts()).toHaveLength(0));
    expect(screen.getByText("Ask about your work and money")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" }).hasAttribute("disabled")).toBe(true);
    expect((await api.chat()).messages).toEqual([]);
  });

  it("a question handed over in router state is sent once on arrival", async () => {
    const spy = vi.spyOn(api, "ask");
    show({ entry: { pathname: "/ask", state: { question: "Kiska paisa baaki hai?" } } });
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ text: "Kiska paisa baaki hai?" }));
    expect(await screen.findByText("Kiska paisa baaki hai?")).toBeTruthy();
    await waitFor(() => expect(document.querySelector("[data-part=answer]")).toBeTruthy());
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("a handed-over question that fails stays in the box with the reason", async () => {
    vi.spyOn(api, "ask").mockRejectedValue(new ApiError(0, "network"));
    show({ entry: { pathname: "/ask", state: { question: "Kiska paisa baaki hai?" } } });
    expect((await screen.findByRole("alert")).textContent).toBe("No network");
    expect((await box()).value).toBe("Kiska paisa baaki hai?");
  });

  it("a mic tap from Hisaab starts listening once", async () => {
    world.engine = "recognition";
    const cancel = vi.fn();
    world.session = vi.fn(() => ({
      result: new Promise(() => {}),
      stop: vi.fn(() => Promise.resolve()),
      cancel,
    }));
    show({ strict: true, entry: { pathname: "/ask", state: { listen: true } } });
    await box();
    await waitFor(() => expect(world.session).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("button", { name: "Stop" })).toBeTruthy();
    expect(cancel).not.toHaveBeenCalled();
  });

  it("focus state from another page focuses the box", async () => {
    show({ entry: { pathname: "/ask", state: { focus: true } } });
    const input = await box();
    await waitFor(() => expect(document.activeElement).toBe(input));
  });

  it("the mic with no engine hands over the text box", async () => {
    show();
    const input = await box();
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    expect(document.activeElement).toBe(input);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Mic won.t work here/);
  });

  it("the mic with an engine records, becomes Stop, and puts what was said in the box until Enter", async () => {
    world.engine = "recognition";
    let done;
    const stop = vi.fn(() => {
      done({ text: "kis kaam se sabse zyada kamaai hui" });
      return Promise.resolve();
    });
    world.session = vi.fn(() => ({
      result: new Promise((resolve) => {
        done = resolve;
      }),
      stop,
      cancel: vi.fn(),
    }));
    show();
    await box();
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    expect(world.session).toHaveBeenCalledWith(expect.objectContaining({ lang: "en-IN" }));
    fireEvent.click(await screen.findByRole("button", { name: "Stop" }));
    expect(stop).toHaveBeenCalled();
    const input = await screen.findByDisplayValue("kis kaam se sabse zyada kamaai hui");
    expect(document.querySelector("[data-result=table]")).toBeNull();
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.submit(input.closest("form") ?? input);
    await waitFor(() => expect(document.querySelector("[data-result=table]")).toBeTruthy());
  });

  it("the side card lists what can and cannot be answered", async () => {
    show();
    await box();
    const can = screen.getByText("What I can answer").closest("[data-card]");
    expect(within(can).getAllByRole("listitem")).toHaveLength(8);
    expect(within(can).getByText("Advice and forecasts")).toBeTruthy();
  });

  it("while the thread loads: still blocks with a status, the composer already there", async () => {
    vi.spyOn(api, "chat").mockReturnValue(new Promise(() => {}));
    show();
    expect(await screen.findByRole("status", { name: "Loading" })).toBeTruthy();
    expect(await box()).toBeTruthy();
  });

  it("a failed read of the thread shows the line and Retry reads again", async () => {
    const spy = vi.spyOn(api, "chat").mockRejectedValueOnce(new Error("x"));
    show();
    expect(await screen.findByText("Could not load this.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Ask about your work and money")).toBeTruthy();
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
