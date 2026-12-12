// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { writeStored } from "@/lib/storage.js";
import MobileAsk from "./MobileAsk.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));
vi.mock("@/speech/capabilities.js", async (original) => ({
  ...(await original()),
  pickEngine: () => "recognition",
}));
vi.mock("@/speech/recognition.js", () => ({
  start: () => ({
    result: Promise.resolve({ text: "kitna kamaya" }),
    stop: () => Promise.resolve({ text: "kitna kamaya" }),
    cancel() {},
  }),
}));

beforeEach(async () => {
  freshWorld();
  writeStored("kk.micAsked", true);
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(() => {
  writeStored("kk.micAsked", null);
  cleanup();
  vi.restoreAllMocks();
});

describe("MobileAsk mic", () => {
  it("puts what was said in the box, and sends only on Send", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const spy = vi.spyOn(api, "ask");
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <MemoryRouter>
            <StaticVoice name="idle">
              <MobileAsk />
            </StaticVoice>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    fireEvent.pointerDown(await screen.findByRole("button", { name: "Hold and say" }));
    await waitFor(() => expect(screen.getByDisplayValue("kitna kamaya")).toBeTruthy());
    expect(spy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ text: "kitna kamaya" }));
  });

  it("asks the voice loop for its explainer, and Allow records with the Ask engine", async () => {
    writeStored("kk.micAsked", null);
    const explainMic = vi.fn();
    const submitText = vi.fn();
    const spy = vi.spyOn(api, "ask");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <MemoryRouter>
            <StaticVoice name="idle" value={{ explainMic, submitText }}>
              <MobileAsk />
            </StaticVoice>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    fireEvent.pointerDown(await screen.findByRole("button", { name: "Hold and say" }));
    await waitFor(() => expect(explainMic).toHaveBeenCalledTimes(1));
    expect(spy).not.toHaveBeenCalled();
    // Allow: the voice loop sets kk.micAsked and calls back.
    writeStored("kk.micAsked", true);
    await act(async () => explainMic.mock.calls[0][0].onAllow());
    await waitFor(() => expect(screen.getByDisplayValue("kitna kamaya")).toBeTruthy());
    expect(spy).not.toHaveBeenCalled();
    expect(submitText).not.toHaveBeenCalled();
  });

  it("Type instead focuses the Ask text box", async () => {
    writeStored("kk.micAsked", null);
    const explainMic = vi.fn();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <MemoryRouter>
            <StaticVoice name="idle" value={{ explainMic }}>
              <MobileAsk />
            </StaticVoice>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    fireEvent.pointerDown(await screen.findByRole("button", { name: "Hold and say" }));
    await waitFor(() => expect(explainMic).toHaveBeenCalledTimes(1));
    act(() => explainMic.mock.calls[0][0].onType());
    expect(document.activeElement?.tagName).toBe("INPUT");
  });

  it("words the by-payment rows: received, pending and none", async () => {
    const messages = [
      { id: 1, role: "user", text: "q", reply: null, result: null, at: "x" },
      {
        id: 2,
        role: "app",
        text: "t",
        reply: { en: "By payment.", hi: "पेमेंट।" },
        result: {
          kind: "table",
          period: { from: "2026-11-01", to: "2026-11-28" },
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
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <MemoryRouter>
            <StaticVoice name="idle">
              <MobileAsk />
            </StaticVoice>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Earlier questions/ }));
    for (const word of ["Received", "Pending", "No payment noted"]) {
      expect(await screen.findByText(word)).toBeTruthy();
    }
  });
});
