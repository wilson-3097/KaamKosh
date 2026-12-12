import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";

const apiMock = vi.hoisted(() => ({
  say: vi.fn(),
  undo: vi.fn(),
  commitHeld: vi.fn(),
  cancelHeld: vi.fn(),
}));
vi.mock("@/api", () => ({ api: apiMock }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { mode: { speech: "sarvam" } }, setMode: vi.fn(), logout: vi.fn() }),
}));

import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";

afterEach(cleanup);

const HELD = {
  mode: { speech: "sarvam" },
  intent: "update_job",
  reply: { en: "Mehta ji, motor, 200." },
  card: { kind: "saved", job: { id: 7 }, can_undo: false },
  receipt: { status: "held", saved: false },
  heard: { text: "mehta ji motor 200", spans: [] },
  held: { id: "h1", line: { en: "Mehta ji, motor, 200." }, commit_after_ms: 5000 },
};
const REVIEW = { ...HELD, held: { ...HELD.held, review: { required: true, reasons: ["amount"] } } };
const QUESTION = {
  mode: { speech: "sarvam" },
  intent: "update_job",
  reply: { en: "Which job?" },
  card: { kind: "question", form: "choice", choices: [{ text: "first" }] },
  receipt: { status: "asked", saved: false },
};
const MISS = {
  mode: { speech: "sarvam" },
  intent: "unknown",
  reply: { en: "I did not catch that." },
  card: { kind: "error", retry: false },
  refused: { code: "not_understood" },
  receipt: { status: "failed", saved: false, reason: { code: "not_understood" } },
};
const SAVED = {
  mode: { speech: "sarvam" },
  intent: "update_job",
  reply: { en: "Saved." },
  card: { kind: "saved", job: { id: 7 }, can_undo: true },
  receipt: { status: "saved", saved: true },
};

const ahead = (ms) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });

function setup({ permission = "granted" } = {}) {
  const recs = [];
  const recorder = {
    start(opts) {
      let resolve;
      const result = new Promise((a) => {
        resolve = a;
      });
      const clip = {
        blob: new Blob(["x"]),
        filename: "a.webm",
        type: "audio/webm",
        durationMs: 2000,
        heard: true,
      };
      const handle = {
        opts,
        result,
        say: () => resolve(clip),
        silence: () => resolve({ ...clip, heard: false }),
        stop: vi.fn(() => result),
        cancel: vi.fn(),
      };
      recs.push(handle);
      return handle;
    },
  };
  let tell = () => {};
  let sound = false;
  const speech = {
    speak: vi.fn(),
    stopSpeaking: vi.fn(),
    isSpeaking: () => sound,
    isAudible: () => sound,
    onSpeakingChange: (fn) => {
      tell = fn;
      return () => {};
    },
  };
  const caps = { pickEngine: () => "recorder", micPermission: async () => permission };
  const wrapper = ({ children }) => (
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial="en">
        <VoiceProvider engines={{ recorder }} capabilities={caps} speech={speech}>
          {children}
        </VoiceProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useVoice(), { wrapper });
  return {
    hook,
    recs,
    speech,
    audible: (on) => {
      sound = on;
      act(() => tell(on));
    },
  };
}

/** A tap, a spoken sentence, and the server's answer: the app is now showing `answer`. */
async function turn(hook, recs, answer) {
  apiMock.say.mockResolvedValueOnce(answer);
  const at = recs.length;
  await act(async () => {
    await hook.result.current.startListening();
  });
  act(() => recs[at].opts.onStart());
  await act(async () => {
    recs[at].say();
    await Promise.resolve();
  });
  await act(async () => {});
}
/** The follow-up listen opens by itself and the mic really starts. */
const followOpens = async (recs, n) => {
  await ahead(450);
  await act(async () => {});
  expect(recs).toHaveLength(n);
  act(() => recs[n - 1].opts.onStart());
};

describe("the follow-up listen", () => {
  beforeEach(() => {
    vi.resetAllMocks(); // also the queued answers of a test that did not use them
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it("(a) opens by itself 400 ms after a read-back, no hands-free, and sends the correction", async () => {
    const { hook, recs } = setup();
    await turn(hook, recs, HELD);
    expect(hook.result.current.phase).toBe("held");
    await ahead(300);
    expect(recs).toHaveLength(1);
    await followOpens(recs, 2);
    expect(hook.result.current.phase).toBe("listening");
    expect(hook.result.current.follow).toBe("correct");
    expect(recs[1].opts.notHeardMs).toBe(6000);
    apiMock.say.mockResolvedValueOnce(HELD);
    await act(async () => {
      recs[1].say();
      await Promise.resolve();
    });
    await act(async () => {});
    expect(apiMock.say).toHaveBeenCalledTimes(2);
    expect(apiMock.say.mock.calls[1][0]).toMatchObject({ source: "voice", hold: true });
  });

  it("opens again after 'amount not understood' (a save with no amount), the same way", async () => {
    const { hook, recs } = setup();
    const NO_AMOUNT = {
      ...SAVED,
      receipt: { status: "saved", saved: true, warnings: [{ code: "amount_unclear" }] },
    };
    await turn(hook, recs, NO_AMOUNT);
    await followOpens(recs, 2);
    expect(hook.result.current.follow).toBe("again");
  });

  it("a short tone first, then the mic: never the tone under an open mic", async () => {
    const { hook, recs, speech } = setup();
    speech.cue = vi.fn(() => true);
    await turn(hook, recs, MISS);
    await ahead(450);
    await act(async () => {});
    expect(speech.cue).toHaveBeenCalledWith("wake");
    expect(recs).toHaveLength(1);
    await ahead(300);
    await act(async () => {});
    expect(recs).toHaveLength(2);
  });

  it("the countdown stands still while the follow-up records and never saves behind the correction", async () => {
    const { hook, recs } = setup();
    await turn(hook, recs, HELD);
    await followOpens(recs, 2);
    await ahead(25000);
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    expect(hook.result.current.phase).toBe("listening");
  });

  it("silence keeps the draft: the same read-back comes back, held, not saved, with its time left", async () => {
    const { hook, recs, speech } = setup();
    await turn(hook, recs, HELD);
    await ahead(1000); // some of the countdown runs before the mic opens
    await followOpens(recs, 2);
    speech.speak.mockClear();
    await act(async () => {
      recs[1].silence();
      await Promise.resolve();
    });
    expect(hook.result.current.phase).toBe("held");
    expect(hook.result.current.held.id).toBe("h1");
    expect(hook.result.current.localError).toBeNull();
    expect(speech.speak).not.toHaveBeenCalled();
    expect(apiMock.cancelHeld).not.toHaveBeenCalled();
    await ahead(700);
    expect(recs).toHaveLength(2); // one silent follow-up only
    apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
    await ahead(6000); // the countdown resumes and saves as it always did
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
  });

  it("a draft that asks for a check is never saved by the clock, after silence either", async () => {
    const { hook, recs } = setup();
    await turn(hook, recs, REVIEW);
    expect(hook.result.current.follow).toBeNull();
    await followOpens(recs, 2);
    expect(hook.result.current.follow).toBe("answer");
    await act(async () => {
      recs[1].silence();
      await Promise.resolve();
    });
    await ahead(40000);
    expect(hook.result.current.phase).toBe("held");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("(b) opens after a question and sends the spoken answer", async () => {
    const { hook, recs } = setup();
    await turn(hook, recs, QUESTION);
    await followOpens(recs, 2);
    expect(hook.result.current.follow).toBe("answer");
    apiMock.say.mockResolvedValueOnce(SAVED);
    await act(async () => {
      recs[1].say();
      await Promise.resolve();
    });
    await act(async () => {});
    expect(apiMock.say.mock.calls[1][0]).toMatchObject({ source: "voice" });
    expect(hook.result.current.response.card.kind).toBe("saved");
  });

  it("silence on a question puts the question back, not an error", async () => {
    const { hook, recs } = setup();
    await turn(hook, recs, QUESTION);
    await followOpens(recs, 2);
    await act(async () => {
      recs[1].silence();
      await Promise.resolve();
    });
    expect(hook.result.current.response.card.kind).toBe("question");
    expect(hook.result.current.localError).toBeNull();
    await ahead(1000);
    expect(recs).toHaveLength(2);
  });

  it("(c) opens at once after a miss, and stops after two follow-ups so the buttons stay", async () => {
    const { hook, recs } = setup();
    await turn(hook, recs, MISS);
    await followOpens(recs, 2);
    expect(hook.result.current.follow).toBe("again");
    apiMock.say.mockResolvedValueOnce(MISS);
    await act(async () => {
      recs[1].say();
      await Promise.resolve();
    });
    await act(async () => {});
    await followOpens(recs, 3);
    apiMock.say.mockResolvedValueOnce(MISS);
    await act(async () => {
      recs[2].say();
      await Promise.resolve();
    });
    await act(async () => {});
    await ahead(3000);
    expect(recs).toHaveLength(3); // no third follow-up
    expect(hook.result.current.phase).toBe("reply");
  });

  it("(c) a clip with no speech reopens the mic", async () => {
    const { hook, recs } = setup();
    await turn(hook, recs, SAVED);
    expect(recs).toHaveLength(1);
    apiMock.say.mockResolvedValueOnce(SAVED);
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => recs[1].opts.onStart());
    await act(async () => {
      recs[1].silence();
      await Promise.resolve();
    });
    expect(hook.result.current.localError).toBe("not_heard");
    await followOpens(recs, 3);
    expect(hook.result.current.follow).toBe("again");
  });

  it("never opens under the app's own voice", async () => {
    const { hook, recs, audible } = setup();
    audible(true);
    await turn(hook, recs, HELD);
    await ahead(3000);
    expect(recs).toHaveLength(1);
    audible(false);
    await ahead(300);
    expect(recs).toHaveLength(1);
    await followOpens(recs, 2);
  });

  it("does not open when the microphone is not allowed yet", async () => {
    localStorage.setItem("kk.micAsked", "true");
    const { hook, recs } = setup({ permission: "prompt" });
    await turn(hook, recs, HELD);
    await ahead(2000);
    expect(recs).toHaveLength(1);
  });

  it("a tap resets the count: Speak again gets its own follow-ups", async () => {
    const { hook, recs } = setup();
    await turn(hook, recs, MISS);
    await followOpens(recs, 2);
    await act(async () => {
      recs[1].silence();
      await Promise.resolve();
    });
    await ahead(1000);
    expect(recs).toHaveLength(2);
    await turn(hook, recs, MISS);
    await followOpens(recs, 4);
  });
});
