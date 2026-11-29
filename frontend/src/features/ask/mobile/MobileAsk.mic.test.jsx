// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  it("records a question when a microphone exists", async () => {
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
    fireEvent.click(await screen.findByRole("button", { name: "Speak" }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ text: "kitna kamaya" }));
    expect(await screen.findByText("kitna kamaya")).toBeTruthy();
  });

  it("opens the voice loop's explainer before the first recording", async () => {
    writeStored("kk.micAsked", null);
    const startListening = vi.fn();
    const spy = vi.spyOn(api, "ask");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <MemoryRouter>
            <StaticVoice name="idle" value={{ startListening }}>
              <MobileAsk />
            </StaticVoice>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Speak" }));
    await waitFor(() => expect(startListening).toHaveBeenCalledTimes(1));
    expect(spy).not.toHaveBeenCalled();
  });
});
