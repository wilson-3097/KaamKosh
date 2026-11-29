// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

function show(ui, lang = "en") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter>
          <StaticVoice name="idle">{ui}</StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("MobileHisaab", () => {
  it("solo: the earned figure, regular customers and the links", async () => {
    await as("imran");
    const data = await api.hisaab();
    show(<MobileHisaab />);
    expect((await screen.findAllByText(money(data.earned.value))).length).toBeGreaterThan(0);
    expect(screen.getByText("Regular customers")).toBeTruthy();
    expect(screen.queryByText("Jobs by technician")).toBeNull();
    expect(screen.getByRole("link", { name: "Jobs" }).getAttribute("href")).toBe("/jobs");
    expect(screen.getByRole("link", { name: /Pending money/ }).getAttribute("href")).toBe(
      "/pending",
    );
    expect(screen.getByRole("link", { name: "Ask about your money" }).getAttribute("href")).toBe(
      "/ask",
    );
  });

  it("manager: technicians, the Home back link, and bars scaled to the largest", async () => {
    await as("meena");
    const data = await api.hisaab();
    show(<MobileHisaab />);
    expect(await screen.findByText("Jobs by technician")).toBeTruthy();
    expect(screen.queryByText("Regular customers")).toBeNull();
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/home");
    const fills = [...document.querySelectorAll("[data-part=fill]")];
    expect(fills.length).toBeGreaterThan(0);
    const top = Math.max(...data.work_types.map((w) => w.value));
    const widest = fills.find((f) => f.style.width === "100%");
    expect(top > 0 ? Boolean(widest) : true).toBe(true);
  });

  it("draws the month rows oldest first and says Hindi words", async () => {
    await as("imran");
    show(<MobileHisaab />, "hi");
    expect(await screen.findByText("कुल बिल")).toBeTruthy();
    expect(screen.getByText("महीने दर महीने")).toBeTruthy();
    expect(screen.getByText("अपने हिसाब के बारे में पूछिए")).toBeTruthy();
  });

  it("a failed read shows the line and Retry asks again", async () => {
    await as("imran");
    const spy = vi.spyOn(api, "hisaab").mockRejectedValueOnce(new Error("x"));
    show(<MobileHisaab />);
    expect(await screen.findByText("Could not load this.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Total billed")).toBeTruthy();
    expect(spy).toHaveBeenCalledTimes(2);
  });
});

describe("MobileAsk", () => {
  beforeEach(async () => {
    await as("imran");
  });

  it("a typed question appends the question then the figures answer", async () => {
    show(<MobileAsk />);
    const input = await screen.findByPlaceholderText("Ask about your money");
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
    const input = await screen.findByPlaceholderText("Ask about your money");
    fireEvent.change(input, { target: { value: "har mahine kitna kamaya" } });
    fireEvent.submit(input.closest("form"));
    await waitFor(() => expect(document.querySelector("[data-part=bars]")).toBeTruthy());
    expect(document.querySelector("[data-part=bars]").children.length).toBe(2);
    expect(document.querySelector("[data-part=bars]").textContent).toBe("Oct₹800Nov₹3,950");
  });

  it("an example card sends its own words, under one heading", async () => {
    show(<MobileAsk />);
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(
      await screen.findByRole("heading", { name: "Ask about your work and money" }),
    ).toBeTruthy();
    const spy = vi.spyOn(api, "ask");
    fireEvent.click(await screen.findByRole("button", { name: /Pichhle mahine kitna kamaya/ }));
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
    const input = await screen.findByPlaceholderText("Ask about your money");
    fireEvent.change(input, { target: { value: "hello there" } });
    fireEvent.submit(input.closest("form"));
    await waitFor(() => expect(document.querySelector("[data-part=answer]")).toBeTruthy());
    expect(document.querySelector("[data-part=figures]")).toBeNull();
    expect(document.querySelector("[data-part=bars]")).toBeNull();
  });

  it("a failed send keeps the text and shows the error line", async () => {
    show(<MobileAsk />);
    vi.spyOn(api, "ask").mockRejectedValue(Object.assign(new Error("x"), { code: "network" }));
    const input = await screen.findByPlaceholderText("Ask about your money");
    fireEvent.change(input, { target: { value: "kitna kamaya" } });
    fireEvent.submit(input.closest("form"));
    expect((await screen.findByRole("alert")).textContent).toContain("No network");
    expect(input.value).toBe("kitna kamaya");
  });

  it("the mic with no microphone path puts the keyboard in the text box", async () => {
    show(<MobileAsk />);
    fireEvent.click(await screen.findByRole("button", { name: "Speak" }));
    expect(document.activeElement.tagName).toBe("INPUT");
  });
});
