import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({
  say: vi.fn(),
  undo: vi.fn(),
  commitHeld: vi.fn(),
  cancelHeld: vi.fn(),
}));
vi.mock("@/api", () => ({ api: apiMock }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { mode: { speech: "stt" } }, setMode: vi.fn(), logout: vi.fn() }),
}));

import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

afterEach(cleanup);

const HELD = {
  mode: { speech: "stt" },
  intent: "update_job",
  reply: { en: "Patil ji, fitted inverter." },
  card: { kind: "saved", job: { id: 42 }, can_undo: false },
  receipt: { status: "held", saved: false },
  heard: { text: "x", spans: [] },
  held: { id: "h1", line: { en: "Patil ji" }, commit_after_ms: 4000 },
};
const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function setup() {
  const sessions = [];
  const wakes = [];
  const engine = {
    start(opts) {
      let resolve;
      const result = new Promise((a) => {
        resolve = a;
      });
      const handle = { opts, resolve, result, stop: vi.fn(() => result), cancel: vi.fn() };
      sessions.push(handle);
      return handle;
    },
  };
  const wake = {
    listen(opts) {
      const handle = { opts, stop: vi.fn() };
      wakes.push(handle);
      return handle;
    },
  };
  const speech = {
    speak: vi.fn(),
    cue: vi.fn(),
    stopSpeaking: vi.fn(),
    isSpeaking: () => false,
    onSpeakingChange: () => () => {},
  };
  const caps = {
    pickEngine: () => "recognition",
    micPermission: async () => "granted",
    hasRecognition: () => true,
  };
  const wrapper = ({ children }) => (
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial="en">
        <VoiceProvider engines={{ recognition: engine, wake }} capabilities={caps} speech={speech}>
          {children}
        </VoiceProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useVoice(), { wrapper });
  const inJob = (jobId) => act(() => hook.result.current.setContext({ screen: "job", jobId }));
  return { hook, sessions, wakes, inJob };
}

const body = (n = 0) => apiMock.say.mock.calls[n][0];

describe("every turn carries the open job", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("kk.handsFree", "true");
    apiMock.say.mockResolvedValue(HELD);
  });

  it("a tap turn keeps the job it started in when the person moves to another job", async () => {
    const { hook, sessions, inJob } = setup();
    inJob(42);
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => sessions[0].opts.onStart());
    inJob(43); // selected another job while the turn runs
    act(() => hook.result.current.stopListening());
    await act(async () => {
      sessions[0].resolve({ text: "inverter laga" });
      await Promise.resolve();
    });
    expect(body()).toMatchObject({ screen: "job", job_id: 42, source: "device_speech" });
    // the next turn is the new job's
    await act(async () => {
      hook.result.current.submitText("kal tak do");
    });
    expect(body(1)).toMatchObject({ screen: "job", job_id: 43 });
  });

  it("a hands-free wake sentence carries the job", async () => {
    const { hook, wakes, inJob } = setup();
    inJob(42);
    await act(async () => {}); // the permission check of a page load with hands-free on settles
    act(() => hook.result.current.attachDock());
    await act(async () => {
      await later(450);
    });
    await act(async () => {
      wakes[0].opts.onWake("Patil ji ka inverter laga");
      await later(0);
    });
    expect(body()).toMatchObject({ screen: "job", job_id: 42, text: "Patil ji ka inverter laga" });
  });

  it("typed text and a tapped example send the job", async () => {
    const { hook, inJob } = setup();
    inJob(42);
    await act(async () => {
      hook.result.current.submitText("parts 300");
    });
    expect(body()).toMatchObject({ source: "typed", screen: "job", job_id: 42 });
  });

  it("a chosen suggestion still names the open job's screen", async () => {
    const { hook, inJob } = setup();
    inJob(42);
    await act(async () => {
      hook.result.current.choose({ text: "x", job_id: 42 });
    });
    expect(body()).toMatchObject({ source: "choice", screen: "job", job_id: 42 });
  });

  it("a held sentence is sent with the job, then committed by its id", async () => {
    const { hook, inJob } = setup();
    inJob(42);
    apiMock.commitHeld.mockResolvedValue({
      ...HELD,
      held: null,
      receipt: { status: "saved", saved: true },
    });
    await act(async () => {
      hook.result.current.submitText("parts 300");
    });
    expect(body()).toMatchObject({ hold: true, screen: "job", job_id: 42 });
    await act(async () => {
      await hook.result.current.saveHeld();
    });
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
  });

  it("leaving the job clears it for the next turn", async () => {
    const { hook, inJob } = setup();
    inJob(42);
    act(() => hook.result.current.setContext({ screen: "jobs", jobId: null }));
    await act(async () => {
      hook.result.current.submitText("naya kaam");
    });
    expect(body()).toMatchObject({ screen: "jobs", job_id: null });
  });
});
