// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import MobileAsk from "@/features/ask/mobile/MobileAsk.jsx";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import MobileHisaab from "./MobileHisaab.jsx";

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

function show(ui, lang = "en", path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle">{ui}</StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

// The mock's "today" is 26 Nov 2026: pin the clock to it (only Date, so queries still run).
describe("MobileHisaab", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-26T10:30:00+05:30") });
    sessionStorage.setItem("kk_cu:hisaab.hero", "1"); // no count-up: the figure is the value at once
  });
  afterEach(() => vi.useRealTimers());

  it("solo: the headline, the ledger, regular customers and the links", async () => {
    await as("imran");
    const data = await api.hisaab();
    show(<MobileHisaab />);
    const hero = await screen.findByRole("heading", { level: 1 });
    expect(hero.textContent).toBe(
      `You kept ${money(data.earned.value - data.spent.value)} this month`,
    );
    expect(screen.getAllByText(money(data.earned.value)).length).toBeGreaterThan(0);
    expect(screen.getByText("Regular customers")).toBeTruthy();
    expect(screen.queryByText("Jobs by technician")).toBeNull();
    expect(screen.getByRole("link", { name: "Jobs" }).getAttribute("href")).toBe("/jobs");
    expect(screen.getByText("Still to collect")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ask about your money" }).getAttribute("href")).toBe(
      "/ask",
    );
  });

  it("manager: technicians, and the tab bar links Home", async () => {
    await as("meena");
    show(<MobileHisaab />);
    expect(await screen.findByText("Jobs by technician")).toBeTruthy();
    expect(screen.queryByText("Regular customers")).toBeNull();
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/home");
    const fills = [...document.querySelectorAll("[data-part=fill]")];
    expect(fills.length).toBeGreaterThan(0);
  });

  it("a month pill picks the month: it is asked and the headline is that month's bar", async () => {
    await as("imran");
    const spy = vi.spyOn(api, "hisaab");
    show(<MobileHisaab />);
    await screen.findByRole("heading", { level: 1 });
    const oct = (await api.hisaab()).months.find((m) => m.month === "2026-10");
    const pills = within(screen.getByRole("toolbar", { name: "Month" }));
    expect(pills.getByRole("button", { name: "Nov" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(pills.getByRole("button", { name: "Oct" }));
    await waitFor(() =>
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ month: "2026-10" })),
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        `You kept ${money(oct.earned - oct.spent)} in October`,
      ),
    );
    expect(pills.getByRole("button", { name: "Oct" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("a month with nothing says so", async () => {
    await as("imran");
    show(<MobileHisaab />, "en", "/hisaab?month=2026-05");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(
      "Nothing recorded in May",
    );
    expect(screen.getByText("No jobs recorded. Hold and say one to start.")).toBeTruthy();
  });

  it("says Hindi words", async () => {
    await as("imran");
    show(<MobileHisaab />, "hi");
    expect(await screen.findByText("अभी वसूलना बाकी")).toBeTruthy();
    expect(screen.getByText("हर महीने")).toBeTruthy();
    expect(screen.getByText("अपने हिसाब के बारे में पूछिए")).toBeTruthy();
  });

  it("a failed read shows the line and Retry asks again", async () => {
    await as("imran");
    const spy = vi.spyOn(api, "hisaab").mockRejectedValueOnce(new Error("x"));
    show(<MobileHisaab />);
    expect(await screen.findByText("Could not load this.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});

describe("MobileAsk", () => {
  beforeEach(async () => {
    await as("imran");
  });

  // the voice bar is the way in; the keyboard button brings the text box
  const typeBox = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Type instead" }));
    return screen.findByPlaceholderText("Ask about your money");
  };

  it("a typed question appends the question then the figures answer", async () => {
    show(<MobileAsk />);
    const input = await typeBox();
    fireEvent.change(input, { target: { value: "pichhle mahine kitna kamaya" } });
    fireEvent.submit(input.closest("form"));
    expect(await screen.findByText("pichhle mahine kitna kamaya")).toBeTruthy();
    await waitFor(() => expect(document.querySelector("[data-part=figures]")).toBeTruthy());
    expect(input.value).toBe("");
    const order = [...document.querySelectorAll("[data-part=question],[data-part=answer]")];
    expect(order.map((n) => n.getAttribute("data-part"))).toEqual(["question", "answer"]);
  });

  it("a table answer draws bars with the work-type words", async () => {
    // The thread comes from the server: an answer whose rows carry work-type ids, as the live API sends.
    vi.spyOn(api, "chat").mockResolvedValue({
      messages: [
        {
          id: 1,
          role: "app",
          text: "By work.",
          reply: { en: "By work.", hi: "काम से।" },
          result: {
            kind: "table",
            period: { from: "2026-10-01", to: "2026-10-31" },
            measure: "earned",
            rows: [
              { label: "mcb_fuse", jobs: 2, value: 900 },
              { label: "fan", jobs: 1, value: 300 },
            ],
          },
          at: "2026-11-01T10:00:00.000Z",
        },
      ],
    });
    show(<MobileAsk />);
    fireEvent.click(await screen.findByRole("button", { name: /Earlier questions/ }));
    await waitFor(() => expect(document.querySelector("[data-part=bars]")).toBeTruthy());
    expect(screen.getByText("MCB and fuse")).toBeTruthy();
    expect(screen.queryByText("mcb_fuse")).toBeNull();
  });

  it("a series answer draws one bar per month", async () => {
    show(<MobileAsk />);
    const input = await typeBox();
    fireEvent.change(input, { target: { value: "har mahine kitna kamaya" } });
    fireEvent.submit(input.closest("form"));
    await waitFor(() => expect(document.querySelector("[data-result=series]")).toBeTruthy());
    const card = document.querySelector("[data-result=series]");
    expect(card.textContent).toContain("Oct");
    expect(card.textContent).toContain("Nov");
    expect(card.textContent).toContain("₹4,750"); // the months' total
  });

  it("a suggestion chip sends its own words, under one heading", async () => {
    show(<MobileAsk />);
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(
      await screen.findByRole("heading", { name: "Ask about your work and money" }),
    ).toBeTruthy();
    const spy = vi.spyOn(api, "ask");
    fireEvent.click(await screen.findByRole("button", { name: "Last month's billing" }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ text: "Pichhle mahine kitna kamaya?" }));
    await waitFor(() => expect(document.querySelector("[data-part=answer]")).toBeTruthy());
  });

  it("history comes back oldest first", async () => {
    await api.ask({ text: "pichhle mahine kitna kamaya" });
    show(<MobileAsk />);
    fireEvent.click(await screen.findByRole("button", { name: /Earlier questions/ }));
    await waitFor(() => expect(document.querySelector("[data-part=answer]")).toBeTruthy());
    const parts = [...document.querySelectorAll("[data-part=question],[data-part=answer]")];
    expect(parts[0].getAttribute("data-part")).toBe("question");
  });

  it("an answer with no result is the sentence alone", async () => {
    show(<MobileAsk />);
    const input = await typeBox();
    fireEvent.change(input, { target: { value: "hello there" } });
    fireEvent.submit(input.closest("form"));
    await waitFor(() => expect(document.querySelector("[data-part=answer]")).toBeTruthy());
    expect(document.querySelector("[data-part=figures]")).toBeNull();
    expect(document.querySelector("[data-part=bars]")).toBeNull();
  });

  it("a failed send keeps the text and shows the error line", async () => {
    show(<MobileAsk />);
    vi.spyOn(api, "ask").mockRejectedValue(Object.assign(new Error("x"), { code: "network" }));
    const input = await typeBox();
    fireEvent.change(input, { target: { value: "kitna kamaya" } });
    fireEvent.submit(input.closest("form"));
    expect((await screen.findByRole("alert")).textContent).toContain("No network");
    expect(input.value).toBe("kitna kamaya");
  });

  it("the mic with no microphone path puts the keyboard in the text box", async () => {
    show(<MobileAsk />);
    fireEvent.pointerDown(await screen.findByRole("button", { name: "Hold and say" }));
    await waitFor(() => expect(document.activeElement?.tagName).toBe("INPUT"));
    expect(document.activeElement.tagName).toBe("INPUT");
  });
});
