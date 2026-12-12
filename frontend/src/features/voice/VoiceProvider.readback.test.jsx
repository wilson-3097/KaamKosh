import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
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

import ReadbackStatus from "@/features/voice/ReadbackStatus.jsx";
import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

afterEach(cleanup);

const ANSWER = {
  mode: { speech: "stt" },
  intent: "ask_count",
  reply: { en: "2 jobs are late." },
  card: { kind: "answer", about: null, list: [] },
  receipt: { status: "answered", saved: false },
};
const SAVED = {
  mode: { speech: "stt" },
  intent: "update_job",
  reply: { en: "Saved." },
  card: { kind: "saved", job: { id: 7 }, can_undo: true },
  receipt: { status: "saved", saved: true },
  held: null,
};
const held = (extra = {}) => ({
  mode: { speech: "stt" },
  intent: "update_job",
  reply: { en: "Sharma ji, ₹1,500." },
  card: { kind: "saved", job: { id: 7 }, can_undo: false },
  receipt: { status: "held", saved: false },
  heard: { text: "sharma ji pandrah sau", spans: [] },
  held: { id: "h1", line: { en: "Sharma ji, ₹1,500." }, commit_after_ms: 4000, ...extra },
});

const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ahead = (ms) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });
const coded = (code) => Object.assign(new Error(`speech: ${code}`), { code });

/** One speak() handle whose end the test decides. */
function lineHandle() {
  let resolve;
  let reject;
  const done = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  done.catch(() => {});
  return { done, stop: vi.fn(), resolve, reject };
}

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
  const handles = [];
  const audio = { tell: () => {} };
  const speech = {
    speak: vi.fn(() => {
      const handle = lineHandle();
      handles.push(handle);
      return handle;
    }),
    stopSpeaking: vi.fn(),
    unlockAudio: vi.fn(() => Promise.resolve(true)),
    primeSpeech: vi.fn(),
    isSpeaking: () => false,
    onSpeakingChange: () => () => {},
    isAudible: () => false,
    onAudibleChange: (fn) => {
      audio.tell = fn;
      return () => {};
    },
    cue: vi.fn(),
  };
  const caps = {
    pickEngine: () => "recognition",
    micPermission: async () => "granted",
    requestMicPermission: async () => "granted",
    hasRecognition: () => true,
  };
  const wrapper = ({ children }) => (
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial="en">
        <VoiceProvider engines={{ recognition: engine }} capabilities={caps} speech={speech}>
          {children}
        </VoiceProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useVoice(), { wrapper });
  return { hook, sessions, speech, handles, audio, wrapper };
}

/** A spoken sentence, answered with `response`. */
async function turn(hook, sessions, response) {
  apiMock.say.mockResolvedValueOnce(response);
  await act(async () => {
    await hook.result.current.startListening();
  });
  act(() => sessions[sessions.length - 1].opts.onStart());
  act(() => hook.result.current.stopListening());
  await act(async () => {
    sessions[sessions.length - 1].resolve({ text: "sharma ji pandrah sau" });
    await Promise.resolve();
  });
  await act(async () => {});
}

describe("the read-back state", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("says preparing, then complete, when the line ends well", async () => {
    const { hook, sessions, handles } = setup();
    await turn(hook, sessions, ANSWER);
    expect(hook.result.current.readback).toMatchObject({
      state: "preparing",
      line: "2 jobs are late.",
    });
    await act(async () => handles[0].resolve({ status: "complete", voice: "server" }));
    expect(hook.result.current.readback.state).toBe("complete");
  });

  it("is playing while sound comes out", async () => {
    const { hook, sessions, audio } = setup();
    await turn(hook, sessions, ANSWER);
    act(() => audio.tell(true));
    expect(hook.result.current.readback.state).toBe("playing");
    expect(hook.result.current.audible).toBe(true);
  });

  it("a stopped line goes back to idle", async () => {
    const { hook, sessions, handles } = setup();
    await turn(hook, sessions, ANSWER);
    await act(async () => handles[0].resolve({ status: "stopped" }));
    expect(hook.result.current.readback.state).toBe("idle");
  });

  it.each([
    ["not-allowed", "blocked"],
    ["timeout", "timed_out"],
    ["error", "failed"],
    ["no-voice", "failed"],
    ["no-start", "failed"],
  ])("a %s rejection is state %s", async (code, state) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { hook, sessions, handles } = setup();
    await turn(hook, sessions, ANSWER);
    await act(async () => handles[0].reject(coded(code)));
    expect(hook.result.current.readback).toMatchObject({ state, reason: code });
    warn.mockRestore();
  });

  it("auth is a failure with the sign-in words and no retry button", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { hook, sessions, handles, wrapper } = setup();
    await turn(hook, sessions, ANSWER);
    await act(async () => handles[0].reject(coded("auth")));
    expect(hook.result.current.readback).toMatchObject({ state: "failed", reason: "auth" });
    const view = render(<ReadbackStatus readback={hook.result.current.readback} />, { wrapper });
    expect(screen.getByRole("status").textContent).toBe("Sign in again to hear replies");
    expect(view.container.querySelector("[data-readback-retry]")).toBeNull();
    warn.mockRestore();
  });

  it("Tap to hear: the button unlocks inside the click and says the same line again", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { hook, sessions, handles, speech, wrapper } = setup();
    await turn(hook, sessions, ANSWER);
    await act(async () => handles[0].reject(coded("not-allowed")));
    expect(speech.speak).toHaveBeenCalledTimes(1);
    const view = render(<ReadbackStatus readback={hook.result.current.readback} />, { wrapper });
    expect(
      view.container.querySelector("[data-readback-state]")?.getAttribute("data-readback-state"),
    ).toBe("blocked");
    expect(screen.getByRole("status").textContent).toContain("Tap to hear");
    const unlocks = speech.unlockAudio.mock.calls.length;
    await act(async () => {
      fireEvent.click(view.container.querySelector("[data-readback-retry]"));
    });
    expect(speech.unlockAudio.mock.calls.length).toBe(unlocks + 1);
    // the very same line, though `spoken` had it already
    expect(speech.speak).toHaveBeenCalledTimes(2);
    expect(speech.speak.mock.calls[1]).toEqual(speech.speak.mock.calls[0]);
    await act(async () => handles[1].resolve({ status: "complete", voice: "server" }));
    expect(hook.result.current.readback.state).toBe("complete");
    warn.mockRestore();
  });

  it("a failed line shows its words and a Try again button", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { hook, sessions, handles, speech, wrapper } = setup();
    await turn(hook, sessions, ANSWER);
    await act(async () => handles[0].reject(coded("timeout")));
    const view = render(<ReadbackStatus readback={hook.result.current.readback} />, { wrapper });
    expect(screen.getByRole("status").textContent).toContain("The voice stopped. Try again");
    await act(async () => {
      fireEvent.click(view.container.querySelector("[data-readback-retry]"));
    });
    expect(speech.speak).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe("a refused line that is dropped", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("the module replaying a refused line at a later tap is followed: same args, playing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { hook, sessions, handles, speech, audio } = setup();
    await turn(hook, sessions, ANSWER);
    await act(async () => handles[0].reject(coded("not-allowed")));
    expect(hook.result.current.readback.state).toBe("blocked");
    act(() => audio.tell(true));
    expect(speech.speak).toHaveBeenCalledTimes(2);
    expect(speech.speak.mock.calls[1]).toEqual(speech.speak.mock.calls[0]);
    expect(hook.result.current.readback.state).toBe("playing");
    warn.mockRestore();
  });

  it("after dismiss() the state is idle and sound does not bring the old line back", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { hook, sessions, handles, speech, audio } = setup();
    await turn(hook, sessions, ANSWER);
    await act(async () => handles[0].reject(coded("not-allowed")));
    act(() => hook.result.current.dismiss());
    expect(hook.result.current.readback.state).toBe("idle");
    act(() => audio.tell(true));
    expect(speech.speak).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("a reply that says nothing does not inherit the old refusal", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { hook, sessions, handles, speech, audio } = setup();
    await turn(hook, sessions, ANSWER);
    await act(async () => handles[0].reject(coded("not-allowed")));
    act(() => hook.result.current.dismiss());
    await turn(hook, sessions, SAVED);
    expect(hook.result.current.readback.state).toBe("idle");
    act(() => audio.tell(true));
    expect(speech.speak).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe("unlocking the sound in each gesture", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("startListening and the hands-free switch prime the voice", async () => {
    const { hook, speech } = setup();
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(speech.primeSpeech).toHaveBeenCalledTimes(1);
    act(() => hook.result.current.handsFree.set(true));
    expect(speech.primeSpeech).toHaveBeenCalledTimes(2);
    act(() => hook.result.current.handsFree.set(false));
    expect(speech.primeSpeech).toHaveBeenCalledTimes(2);
  });

  it("submitText, choose, allowMic, retry and the read-back button call unlockAudio", async () => {
    const { hook, speech } = setup();
    apiMock.say.mockResolvedValue(ANSWER);
    await act(async () => {
      hook.result.current.submitText("kal tak do");
    });
    await act(async () => {});
    expect(speech.unlockAudio).toHaveBeenCalledTimes(1);
    await act(async () => {
      hook.result.current.choose({ text: "Sharma", job_id: 3 });
    });
    await act(async () => {});
    expect(speech.unlockAudio).toHaveBeenCalledTimes(2);
    act(() => hook.result.current.retry());
    await act(async () => {});
    expect(speech.unlockAudio).toHaveBeenCalledTimes(3);
    act(() => hook.result.current.allowMic());
    expect(speech.unlockAudio).toHaveBeenCalledTimes(4);
    act(() => hook.result.current.readback.retry());
    expect(speech.unlockAudio).toHaveBeenCalledTimes(5);
  });

  it("a tap or key on the 'tap once' notice unlocks too", async () => {
    Object.defineProperty(navigator, "userActivation", {
      value: { hasBeenActive: false },
      configurable: true,
    });
    try {
      localStorage.setItem("kk.handsFree", "true");
      const { hook, speech } = setup();
      act(() => hook.result.current.attachDock());
      await act(async () => {
        await later(10);
      });
      act(() => {
        document.dispatchEvent(new Event("pointerup"));
      });
      expect(speech.unlockAudio).toHaveBeenCalled();
    } finally {
      Object.defineProperty(navigator, "userActivation", { value: undefined, configurable: true });
    }
  });
});

describe("the tap that stops the voice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("stops only while sound is coming out, and never for a speech control", async () => {
    const { hook, speech, audio } = setup();
    const button = document.createElement("button");
    button.setAttribute("data-speech-control", "");
    const plain = document.createElement("button");
    document.body.append(button, plain);
    // Loading, not audible yet: a tap leaves the line alone.
    fireEvent.pointerDown(plain);
    expect(speech.stopSpeaking).not.toHaveBeenCalled();
    act(() => audio.tell(true));
    fireEvent.pointerDown(button);
    expect(speech.stopSpeaking).not.toHaveBeenCalled();
    fireEvent.pointerDown(plain);
    expect(speech.stopSpeaking).toHaveBeenCalledTimes(1);
    button.remove();
    plain.remove();
    expect(hook.result.current.audible).toBe(true);
  });
});

describe("the countdown and the read-back", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it("stands still in a tap turn while the line is prepared, then runs and saves", async () => {
    const { hook, sessions, handles } = setup();
    apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
    await turn(hook, sessions, held());
    expect(hook.result.current.phase).toBe("held");
    expect(hook.result.current.readback.state).toBe("preparing");
    const before = hook.result.current.held.msLeft;
    await ahead(3000);
    expect(hook.result.current.held.msLeft).toBe(before);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    await act(async () => handles[0].resolve({ status: "complete", voice: "server" }));
    await ahead(2000);
    expect(hook.result.current.held.msLeft).toBeLessThan(before);
    await ahead(3000);
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
  });

  it("a long read-back holds the clock up to 45 s and asks the server to keep the draft", async () => {
    const { hook, sessions } = setup();
    apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
    apiMock.pauseHeld = vi.fn().mockResolvedValue({ status: "paused" });
    await turn(hook, sessions, held());
    await ahead(40000);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    expect(apiMock.pauseHeld).toHaveBeenCalledWith("h1");
    await ahead(10000); // 45 s of pause, then the 4 s of the clock
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
  });

  describe("a line the browser refused (Tap to hear)", () => {
    let warn;
    beforeEach(() => {
      warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => warn.mockRestore());

    it("holds the clock, but only for 7 s of the 12", async () => {
      const { hook, sessions, handles } = setup();
      apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
      await turn(hook, sessions, held());
      await act(async () => handles[0].reject(coded("not-allowed")));
      expect(hook.result.current.readback.state).toBe("blocked");
      const before = hook.result.current.held.msLeft;
      await ahead(3000);
      expect(hook.result.current.held.msLeft).toBe(before);
      expect(apiMock.commitHeld).not.toHaveBeenCalled();
      await ahead(3000);
      expect(apiMock.commitHeld).not.toHaveBeenCalled();
      // 7 s of pause, then the 4 s of the clock
      await ahead(6000);
      expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
    });

    it("Play after a long wait gets its own time for the line", async () => {
      const { hook, sessions, handles } = setup();
      apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
      await turn(hook, sessions, held());
      await act(async () => handles[0].reject(coded("not-allowed")));
      await ahead(6500);
      await act(async () => {
        hook.result.current.readback.retry();
      });
      expect(hook.result.current.readback.state).toBe("preparing");
      await ahead(10000);
      expect(apiMock.commitHeld).not.toHaveBeenCalled();
    });

    it("repeated taps on Play never hold the clock past the server's sweep", async () => {
      const { hook, sessions, handles } = setup();
      apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
      await turn(hook, sessions, held());
      for (let tap = 0; tap < 3; tap += 1) {
        await act(async () => handles[handles.length - 1].reject(coded("not-allowed")));
        await ahead(6000);
        await act(async () => {
          hook.result.current.readback.retry();
        });
      }
      // 18 s in: the pauses are used up, the clock has run out and saved (the server sweeps at 20 s)
      await act(async () => handles[handles.length - 1].reject(coded("not-allowed")));
      await ahead(1000);
      expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
    });

    it("a save while blocked ends the read-back state", async () => {
      const { hook, sessions, handles } = setup();
      apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
      await turn(hook, sessions, held());
      await act(async () => handles[0].reject(coded("not-allowed")));
      expect(hook.result.current.readback.state).toBe("blocked");
      await act(async () => {
        hook.result.current.saveHeld();
      });
      await act(async () => {});
      expect(hook.result.current.response).toBe(SAVED);
      expect(hook.result.current.readback.state).toBe("idle");
    });
  });

  it("closing the card with Cancel stops the voice", async () => {
    const { hook, sessions, speech } = setup();
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    await turn(hook, sessions, held());
    speech.stopSpeaking.mockClear();
    await act(async () => {
      hook.result.current.cancelHeld();
    });
    expect(speech.stopSpeaking).toHaveBeenCalled();
  });

  it("cancel() (the X) stops the voice", async () => {
    const { hook, sessions, speech } = setup();
    await turn(hook, sessions, held());
    speech.stopSpeaking.mockClear();
    act(() => hook.result.current.cancel());
    expect(speech.stopSpeaking).toHaveBeenCalled();
  });

  it("a read-back that asks for a check is never saved by the clock or by closing", async () => {
    const { hook, sessions, handles } = setup();
    apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
    await turn(hook, sessions, held({ review: { required: true, reasons: ["amount"] } }));
    await act(async () => handles[0].resolve({ status: "complete", voice: "server" }));
    expect(hook.result.current.held.review).toEqual({ required: true, reasons: ["amount"] });
    await ahead(30000);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    expect(hook.result.current.held.status).toBe("waiting");
    expect(hook.result.current.phase).toBe("held");
    act(() => hook.result.current.dismiss());
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("Save still saves a read-back that asked for a check", async () => {
    const { hook, sessions } = setup();
    apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
    await turn(hook, sessions, held({ review: { required: true, reasons: [] } }));
    await act(async () => {
      hook.result.current.saveHeld();
    });
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
  });
});
