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
  useSession: () => ({
    me: { mode: { speech: "stt" } },
    setMode: vi.fn(),
    logout: vi.fn(),
  }),
}));

import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

afterEach(cleanup);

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

const ANSWER = {
  mode: { speech: "stt" },
  intent: "ask_count",
  reply: { en: "2 jobs are late." },
  card: { kind: "answer", about: null, list: [] },
  receipt: { status: "answered", saved: false },
};

const ahead = (ms) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });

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

  // The phone's read-back blocks nothing, so the mic can be tapped while it counts down.
  it("Speak while it waits: the waiting sentence is left to the server, the next one refreshes the lists", async () => {
    const { hook, sessions, invalidate } = setup();
    await speakHeld(hook, sessions);
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => sessions[1].opts.onStart());
    expect(hook.result.current.phase).toBe("listening");
    expect(hook.result.current.held).toBeNull();
    apiMock.say.mockResolvedValueOnce(SAVED);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      sessions[1].resolve({ text: "gupta ji teen sau" });
      await Promise.resolve();
    });
    await act(async () => {});
    expect(apiMock.say).toHaveBeenCalledTimes(2);
    expect(hook.result.current.response).toBe(SAVED);
    expect(invalidate).toHaveBeenCalled();
    // The first one's countdown ended with it: this client commits nothing later.
    await ahead(15000);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });
});

describe("a finished reply clears itself", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it("a save, the phone's small note, goes after 6 s", async () => {
    const { hook } = setup();
    act(() => hook.result.current.present(SAVED));
    await ahead(5800);
    expect(hook.result.current.phase).toBe("reply");
    await ahead(400);
    expect(hook.result.current.phase).toBe("idle");
  });

  it("an answer stays 10 s", async () => {
    const { hook } = setup();
    act(() => hook.result.current.present(ANSWER));
    await ahead(9800);
    expect(hook.result.current.phase).toBe("reply");
    await ahead(400);
    expect(hook.result.current.phase).toBe("idle");
  });

  it("Details opens the full sheet and stops the clock, until the sheet is closed", async () => {
    const { hook } = setup();
    act(() => hook.result.current.present(SAVED));
    expect(hook.result.current.detailOpen).toBe(false);
    act(() => hook.result.current.openDetail());
    expect(hook.result.current.detailOpen).toBe(true);
    await ahead(30000);
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.response).toBe(SAVED);
    act(() => hook.result.current.dismiss());
    expect(hook.result.current.phase).toBe("idle");
    expect(hook.result.current.detailOpen).toBe(false);
  });

  it("the next reply and the next read-back start with the full sheet closed", async () => {
    const { hook } = setup();
    act(() => hook.result.current.present(SAVED));
    act(() => hook.result.current.openDetail());
    act(() => hook.result.current.present({ ...SAVED }));
    expect(hook.result.current.detailOpen).toBe(false);
    act(() => hook.result.current.openDetail());
    apiMock.say.mockResolvedValueOnce(HELD);
    await act(async () => {
      hook.result.current.submitText("sharma ji pandrah sau");
    });
    await act(async () => {});
    expect(hook.result.current.phase).toBe("held");
    expect(hook.result.current.detailOpen).toBe(false);
  });

  it("a reply that takes another's place gets its own 6 s", async () => {
    const { hook } = setup();
    act(() => hook.result.current.present(SAVED));
    await ahead(4000);
    const second = { ...SAVED };
    act(() => hook.result.current.present(second));
    await ahead(4000);
    expect(hook.result.current.response).toBe(second);
    await ahead(2400);
    expect(hook.result.current.phase).toBe("idle");
  });

  it("an error the app worded itself stays: closing it would drop what Retry sends", async () => {
    const { hook } = setup();
    apiMock.say.mockRejectedValueOnce({ code: "network", status: 0 });
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(hook.result.current.localError).toBe("network");
    await ahead(30000);
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.localError).toBe("network");
  });

  it("on the web the card of a save keeps its 10 s", async () => {
    window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
    try {
      const { hook } = setup();
      act(() => hook.result.current.present(SAVED));
      await ahead(6400);
      expect(hook.result.current.phase).toBe("reply");
      await ahead(4000);
      expect(hook.result.current.phase).toBe("idle");
    } finally {
      delete window.matchMedia;
    }
  });
});

describe("a tap's reply", () => {
  it("is shown but never read aloud (a button delete, confirm or edit)", async () => {
    const { hook, speech } = setup();
    const removed = {
      ...SAVED,
      intent: "remove_job",
      reply: { en: "Job 8 (Gupta ji) removed. Say undo to bring it back." },
      card: { kind: "done", can_undo: true },
    };
    act(() => hook.result.current.present(removed));
    await act(async () => {});
    expect(speech.speak).not.toHaveBeenCalled();
    expect(hook.result.current.response).toBe(removed);
  });
});

describe("fixing what was heard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it("resend on a held sentence cancels it once, then sends the new one once", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.cancelHeld.mockResolvedValueOnce({
      status: "cancelled",
      outcome: "cancelled",
      response: null,
    });
    apiMock.say.mockResolvedValueOnce(HELD);
    await act(async () => {
      await hook.result.current.resendHeard("sharma ji pandrah sau liye");
    });
    await act(async () => {});
    expect(apiMock.cancelHeld).toHaveBeenCalledTimes(1);
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.say).toHaveBeenCalledTimes(2);
    expect(apiMock.say.mock.calls[1][0]).toMatchObject({
      source: "typed",
      text: "sharma ji pandrah sau liye",
      hold: true,
    });
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("resend after the save sends once and cancels nothing", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "committed",
      outcome: "saved",
      response: SAVED,
    });
    await act(async () => {
      hook.result.current.saveHeld();
    });
    await act(async () => {});
    apiMock.say.mockResolvedValueOnce(HELD);
    await act(async () => {
      await hook.result.current.resendHeard("sharma ji pandrah sau liye");
    });
    expect(apiMock.cancelHeld).not.toHaveBeenCalled();
    expect(apiMock.say).toHaveBeenCalledTimes(2);
    expect(apiMock.say.mock.calls[1][0]).toMatchObject({ source: "typed" });
  });

  it("the countdown stands still while the editor is open and goes on when it closes", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    act(() => hook.result.current.setHeardEditing(true));
    await act(async () => {
      vi.advanceTimersByTime(10000);
    });
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    expect(hook.result.current.held.secondsLeft).toBeGreaterThanOrEqual(3);
    act(() => hook.result.current.setHeardEditing(false));
    apiMock.commitHeld.mockResolvedValueOnce({
      status: "committed",
      outcome: "saved",
      response: SAVED,
    });
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    await act(async () => {});
    expect(apiMock.commitHeld).toHaveBeenCalledTimes(1);
  });
});

describe("a sentence is never saved without the person's yes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    apiMock.say.mockReset();
    apiMock.commitHeld.mockReset();
    apiMock.cancelHeld.mockReset();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  /** A cancel that fails on the network every time it is tried. */
  async function failedCancel(hook) {
    apiMock.cancelHeld.mockRejectedValue({ code: "network", status: 0 });
    await act(async () => {
      hook.result.current.cancelHeld();
    });
    for (let step = 0; step < 4; step += 1) await ahead(1600);
    expect(apiMock.cancelHeld).toHaveBeenCalledTimes(4);
    expect(hook.result.current.localError).toBe("network");
    apiMock.cancelHeld.mockReset();
  }

  it("a cancel that failed on the network is still a cancel when the card is closed", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    await failedCancel(hook);
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    act(() => hook.result.current.dismiss());
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("a cancel that failed on the network is finished before the next sentence is sent", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    await failedCancel(hook);
    const order = [];
    apiMock.cancelHeld.mockImplementation(async () => {
      order.push("cancel");
      return { outcome: "cancelled", response: null };
    });
    apiMock.say.mockImplementation(async () => {
      order.push("say");
      return SAVED;
    });
    await act(async () => {
      hook.result.current.submitText("gupta ji teen sau");
    });
    await act(async () => {});
    expect(order).toEqual(["cancel", "say"]);
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("the corrected sentence is not sent when the cancel answers that the old one was saved", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.cancelHeld.mockResolvedValueOnce({ outcome: "saved", response: SAVED });
    await act(async () => {
      await hook.result.current.resendHeard("sharma ji pandrah sau liye");
    });
    await act(async () => {});
    expect(apiMock.cancelHeld).toHaveBeenCalledTimes(1);
    expect(apiMock.say).toHaveBeenCalledTimes(1);
    expect(hook.result.current.response).toBe(SAVED);
  });

  it("a failed cancel, then cancel() on the error card, cancels the row and never saves it", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    await failedCancel(hook);
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    act(() => hook.result.current.cancel());
    await ahead(8000);
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("a failed cancel, then a mic turn that is thrown away, still cancels the row", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    await failedCancel(hook);
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => sessions[1].opts.onStart());
    act(() => hook.result.current.cancel());
    await ahead(8000);
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("a failed cancel that fails again before the next sentence: nothing is sent, the draft stays", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    await failedCancel(hook);
    apiMock.cancelHeld.mockRejectedValue({ code: "network", status: 0 });
    let outcome;
    await act(async () => {
      outcome = await hook.result.current.submitText("gupta ji teen sau");
    });
    expect(outcome).toMatchObject({ ok: false });
    expect(apiMock.say).toHaveBeenCalledTimes(1);
    expect(hook.result.current.draft).toMatchObject({ text: "gupta ji teen sau" });
    expect(hook.result.current.localError).toBe("network");
    // the row is still one to cancel, never one to save
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    act(() => hook.result.current.dismiss());
    expect(apiMock.cancelHeld).toHaveBeenLastCalledWith("h1");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("a cancel still being retried when the card is closed goes on trying", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.cancelHeld.mockRejectedValue({ code: "network", status: 0 });
    await act(async () => {
      hook.result.current.cancelHeld();
    });
    expect(apiMock.cancelHeld).toHaveBeenCalledTimes(1);
    act(() => hook.result.current.dismiss());
    for (let step = 0; step < 4; step += 1) await ahead(1600);
    expect(apiMock.cancelHeld).toHaveBeenCalledTimes(4);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("Esc over a mic turn opened on a waiting read-back brings the read-back back, not a save", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => sessions[1].opts.onStart());
    expect(hook.result.current.phase).toBe("listening");
    act(() => hook.result.current.cancel());
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    expect(hook.result.current.phase).toBe("held");
    expect(hook.result.current.held).toMatchObject({ id: "h1", status: "waiting", secondsLeft: 4 });
    // the countdown runs again, and the person's silence then saves it as usual
    apiMock.commitHeld.mockResolvedValueOnce({ outcome: "saved", response: SAVED });
    await ahead(4500);
    await act(async () => {});
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
  });

  it("closing a read-back that is itself on show keeps today's behaviour: the sentence is kept", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockResolvedValueOnce({ outcome: "saved", response: SAVED });
    act(() => hook.result.current.cancel());
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
    expect(hook.result.current.phase).toBe("idle");
  });

  it("closing a read-back that asks for a review cancels it on the server, never commits", async () => {
    const { hook, sessions } = setup();
    apiMock.say.mockResolvedValueOnce({
      ...HELD,
      held: { ...HELD.held, review: { required: true, reasons: ["amount"] } },
    });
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
    expect(hook.result.current.held?.review?.required).toBe(true);
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    act(() => hook.result.current.dismiss());
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("a reply shown by present() drops a waiting read-back as dismiss does", async () => {
    const { hook, sessions } = setup();
    await speakHeld(hook, sessions);
    apiMock.commitHeld.mockResolvedValueOnce({ outcome: "saved", response: SAVED });
    act(() => hook.result.current.present(ANSWER));
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
    await ahead(8000);
    // the countdown is gone: nothing is committed a second time
    expect(apiMock.commitHeld).toHaveBeenCalledTimes(1);
    expect(hook.result.current.response).toBe(ANSWER);
  });

  it("a held answer still on its way when present() shows a reply is cancelled", async () => {
    const { hook } = setup();
    let answer;
    apiMock.say.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    await act(async () => {
      hook.result.current.submitText("sharma ji pandrah sau");
    });
    act(() => hook.result.current.present(ANSWER));
    await act(async () => {
      answer(HELD);
    });
    await act(async () => {});
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    expect(hook.result.current.response).toBe(ANSWER);
  });

  it("a held answer that comes after the wait was given up is cancelled", async () => {
    const { hook } = setup();
    let answer;
    apiMock.say.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    await act(async () => {
      hook.result.current.submitText("sharma ji pandrah sau");
    });
    await ahead(31000);
    expect(hook.result.current.localError).toBe("network");
    await act(async () => {
      answer(HELD);
    });
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
  });
});
