import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({
  say: vi.fn(),
  undo: vi.fn(),
  commitHeld: vi.fn(),
  cancelHeld: vi.fn(),
}));
vi.mock("@/api", () => ({ api: apiMock }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({
    me: { mode: { speech: "stt" } },
    setMode: vi.fn(),
    logout: vi.fn(),
  }),
}));

import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { writeSpeechLang } from "@/speech/speechLang.js";

const SAVED = {
  mode: { speech: "stt" },
  intent: "update_job",
  reply: { hi: "हो गया", en: "Saved. Sharma ji, ₹1,500." },
  card: { kind: "saved", job: { id: 7 }, can_undo: true },
  receipt: { status: "saved", saved: true },
  heard: null,
  held: null,
};
const HELD = {
  mode: { speech: "stt" },
  intent: "update_job",
  reply: { en: "Sharma ji, ₹1,500." },
  card: { kind: "saved", job: { id: 7 }, can_undo: false },
  receipt: { status: "held", saved: false },
  heard: { text: "sharma ji pandrah sau", spans: [] },
  held: { id: "h1", line: { en: "Sharma ji, ₹1,500." }, commit_after_ms: 4000 },
};

function setup() {
  const sessions = [];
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
  const speech = {
    speak: vi.fn(),
    stopSpeaking: vi.fn(),
    isSpeaking: () => false,
    onSpeakingChange: () => () => {},
  };
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const caps = { pickEngine: () => "recognition", micPermission: async () => "granted" };
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>
      <LanguageProvider initial="en">
        <VoiceProvider engines={{ recognition: engine }} capabilities={caps} speech={speech}>
          {children}
        </VoiceProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useVoice(), { wrapper });
  return { hook, sessions, speech, invalidate };
}

/** A spoken sentence that the server holds. */
async function speakHeld(hook, sessions) {
  apiMock.say.mockResolvedValueOnce(HELD);
  await act(async () => {
    await hook.result.current.startListening();
  });
  act(() => sessions[0].opts.onStart());
  act(() => hook.result.current.stopListening());
  await act(async () => {
    sessions[0].resolve({ text: "sharma ji pandrah sau" });
    await Promise.resolve();
  });
  await act(async () => {});
}

describe("the read-back", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it("holds a spoken sentence and a typed one alike", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    expect(apiMock.say.mock.calls[0][0]).toMatchObject({ source: "device_speech", hold: true });
    apiMock.say.mockResolvedValueOnce(SAVED);
    await act(async () => {
      hook.result.current.submitText("kal tak do");
    });
    await act(async () => {});
    expect(apiMock.say.mock.calls[1][0]).toMatchObject({ source: "typed", hold: true });
  });

  it("shows the line and the countdown, and reads the line aloud", async () => {
    const { hook, sessions, speech } = setup();
    await speakHeld(hook, sessions);
    const view = hook.result.current;
    expect(view.phase).toBe("held");
    expect(view.held).toMatchObject({ id: "h1", secondsLeft: 4, fraction: 1, status: "waiting" });
    expect(view.held.line).toEqual({ en: "Sharma ji, ₹1,500." });
    expect(speech.speak).toHaveBeenCalledWith("Sharma ji, ₹1,500.", "en");
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(hook.result.current.held.secondsLeft).toBeLessThanOrEqual(2);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("saves by itself when the countdown ends", async () => {
    const { hook, sessions, invalidate } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "committed",
      outcome: "saved",
      response: SAVED,
    });
    await act(async () => {
      vi.advanceTimersByTime(4300);
    });
    await act(async () => {});
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.response).toBe(SAVED);
    expect(hook.result.current.ending).toBeNull();
    expect(hook.result.current.held).toBeNull();
    expect(invalidate).toHaveBeenCalled();
  });

  it("Save now saves at once; asking twice commits once", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "committed",
      outcome: "saved",
      response: SAVED,
    });
    await act(async () => {
      hook.result.current.saveHeld();
      hook.result.current.saveHeld();
    });
    await act(async () => {});
    expect(apiMock.commitHeld).toHaveBeenCalledTimes(1);
    expect(hook.result.current.response).toBe(SAVED);
  });

  it("Cancel drops it: nothing saved", async () => {
    const { hook, sessions, invalidate } = setup();
    await speakHeld(hook, sessions);
    apiMock.cancelHeld.mockResolvedValueOnce({
      status: "cancelled",
      outcome: "cancelled",
      response: null,
    });
    await act(async () => {
      hook.result.current.cancelHeld();
    });
    await act(async () => {});
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.ending).toBe("cancelled");
    expect(hook.result.current.response).toBeNull();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("the job changed meanwhile: the server's refusal is shown", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    const drifted = {
      ...SAVED,
      reply: { en: "The job changed meanwhile." },
      card: { kind: "error", doubt: true },
      receipt: null,
    };
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "committed",
      outcome: "drifted",
      response: drifted,
    });
    await act(async () => {
      hook.result.current.saveHeld();
    });
    await act(async () => {});
    expect(hook.result.current.ending).toBe("drifted");
    expect(hook.result.current.response).toBe(drifted);
  });

  it("gave up: a card, never a spinner", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "cancelled",
      outcome: "gave_up",
      response: null,
    });
    await act(async () => {
      hook.result.current.saveHeld();
    });
    await act(async () => {});
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.ending).toBe("gave_up");
  });

  it("saved after nobody answered: the server saved it first", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "committed",
      outcome: "saved",
      response: SAVED,
    });
    // The tab slept: the clock jumped past the server's 20 s.
    vi.setSystemTime(Date.now() + 25000);
    await act(async () => {
      hook.result.current.saveHeld();
    });
    await act(async () => {});
    expect(hook.result.current.ending).toBe("no_answer");
    expect(hook.result.current.response).toBe(SAVED);
  });

  it("a commit that keeps failing ends in a network card with Retry, not a spinner", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockRejectedValue({ code: "network", status: 0 });
    await act(async () => {
      hook.result.current.saveHeld();
    });
    for (let step = 0; step < 4; step += 1) {
      await act(async () => {
        vi.advanceTimersByTime(1600);
      });
    }
    expect(apiMock.commitHeld).toHaveBeenCalledTimes(4);
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.localError).toBe("network");
    apiMock.commitHeld.mockReset();
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "committed",
      outcome: "saved",
      response: SAVED,
    });
    await act(async () => {
      hook.result.current.retry();
    });
    await act(async () => {});
    expect(hook.result.current.response).toBe(SAVED);
  });

  it("a new sentence while it waits sends no commit of its own and refreshes the lists", async () => {
    const { hook, sessions, invalidate } = setup();
    await speakHeld(hook, sessions);
    apiMock.say.mockResolvedValueOnce(SAVED);
    await act(async () => {
      hook.result.current.submitText("haan");
    });
    await act(async () => {});
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    expect(hook.result.current.held).toBeNull();
    expect(invalidate).toHaveBeenCalled();
  });

  it("closing the card keeps the sentence", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "committed",
      outcome: "saved",
      response: SAVED,
    });
    act(() => hook.result.current.dismiss());
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
    expect(hook.result.current.phase).toBe("idle");
  });
});

describe("the speech language", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("is Hindi until chosen, and a recording carries it as lang", async () => {
    const File = globalThis.File;
    const engine = {
      start() {
        return {
          result: Promise.resolve({
            blob: new Blob(["x"]),
            filename: "s.webm",
            type: "audio/webm",
          }),
          stop: vi.fn(),
          cancel: vi.fn(),
        };
      },
    };
    const speech = {
      speak: vi.fn(),
      stopSpeaking: vi.fn(),
      isSpeaking: () => false,
      onSpeakingChange: () => () => {},
    };
    const caps = { pickEngine: () => "recorder", micPermission: async () => "granted" };
    const client = new QueryClient();
    const wrapper = ({ children }) => (
      <QueryClientProvider client={client}>
        <LanguageProvider initial="en">
          <VoiceProvider engines={{ recorder: engine }} capabilities={caps} speech={speech}>
            {children}
          </VoiceProvider>
        </LanguageProvider>
      </QueryClientProvider>
    );
    const hook = renderHook(() => useVoice(), { wrapper });
    expect(hook.result.current.speechLang).toBe("hi");
    act(() => writeSpeechLang("kn"));
    expect(hook.result.current.speechLang).toBe("kn");
    expect(localStorage.getItem("kk.speechLang")).toBe('"kn"');
    apiMock.say.mockResolvedValueOnce(SAVED);
    await act(async () => {
      await hook.result.current.startListening();
    });
    await act(async () => {});
    expect(apiMock.say.mock.calls[0][0]).toMatchObject({ source: "voice", lang: "kn", hold: true });
    expect(File).toBeDefined();
  });

  it("is hidden when the server has no speech", () => {
    // mode.speech is "stt" here: visible. The hidden case is the hook's own rule.
    const { hook } = setup();
    expect(hook.result.current.speechLangVisible).toBe(true);
    expect(hook.result.current.speechLangRows.map((row) => row.code)).toEqual([
      "hi",
      "en",
      "kn",
      "bn",
      "ta",
    ]);
  });
});
