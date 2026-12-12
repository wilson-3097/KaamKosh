import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({
  say: vi.fn(),
  undo: vi.fn(),
  commitHeld: vi.fn(),
  cancelHeld: vi.fn(),
}));
const live = vi.hoisted(() => ({ available: false, start: vi.fn(), handle: null }));
const logout = vi.hoisted(() => vi.fn());
vi.mock("@/api", () => ({ api: apiMock }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { mode: { speech: "stt" } }, setMode: vi.fn(), logout }),
}));
vi.mock("@/speech/liveText.js", () => ({
  liveTextAvailable: () => live.available,
  startLiveText: (opts) => live.start(opts),
}));

import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete window.matchMedia;
});

const SAVED = {
  mode: { speech: "stt" },
  intent: "update_job",
  reply: { en: "Saved." },
  card: { kind: "saved", job: { id: 7 }, can_undo: true },
  receipt: { status: "saved", saved: true },
};
const HELD = {
  mode: { speech: "stt" },
  intent: "update_job",
  reply: { en: "Sharma ji, 1500." },
  card: { kind: "saved", job: { id: 7 } },
  receipt: { status: "held", saved: false },
  heard: { text: "Sharma ji ka pankha badla" },
  held: { id: "h1", line: { en: "Sharma ji, 1500." }, commit_after_ms: 5000 },
};
const clip = {
  blob: new Blob(["x"], { type: "audio/webm" }),
  filename: "speech.webm",
  type: "audio/webm",
  heard: true,
  durationMs: 2000,
};

function fakeEngine() {
  const calls = [];
  return {
    calls,
    start(opts) {
      let resolve;
      let reject;
      const result = new Promise((a, b) => {
        resolve = a;
        reject = b;
      });
      result.catch(() => {});
      const h = {
        opts,
        resolve,
        reject,
        result,
        stop: vi.fn(() => result),
        cancel: vi.fn(() => reject({ code: "cancelled" })),
      };
      calls.push(h);
      return h;
    },
  };
}

/** One live-words handle the test drives. */
function liveHandle() {
  const h = { stop: vi.fn(() => Promise.resolve("")), cancel: vi.fn(), opts: null };
  live.start.mockImplementationOnce((opts) => {
    h.opts = opts;
    opts.onState("connecting");
    return h;
  });
  return h;
}

function setup({ kind = "recorder", desk = false, hasRecognition = true } = {}) {
  if (desk) {
    window.matchMedia = (query) => ({
      matches: query === "(hover: hover) and (pointer: fine)",
      addEventListener() {},
      removeEventListener() {},
    });
  }
  const recorder = fakeEngine();
  const recognition = fakeEngine();
  const engines = { recorder, recognition };
  const speech = {
    speak: vi.fn(),
    stopSpeaking: vi.fn(),
    isSpeaking: () => false,
    onSpeakingChange: () => () => {},
  };
  const caps = {
    pickEngine: () => kind,
    micPermission: async () => "granted",
    hasRecognition: () => hasRecognition,
  };
  const wrapper = ({ children }) => (
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial="en">
        <VoiceProvider engines={engines} capabilities={caps} speech={speech}>
          {children}
        </VoiceProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useVoice(), { wrapper });
  return { hook, recorder, recognition, speech };
}

const flush = () => act(async () => {});
async function begin(hook, engine, index = 0) {
  await act(async () => {
    await hook.result.current.startListening();
  });
  act(() => engine.calls[index].opts.onStart());
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  live.available = false;
  apiMock.say.mockReset();
  apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
  apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
});

describe("live words", () => {
  it("drive the partial, and no preview recogniser starts beside them", async () => {
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder, recognition } = setup({ desk: true });
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({ id: "stream" }));
    expect(live.start).toHaveBeenCalledTimes(1);
    expect(live.start.mock.calls[0][0]).toMatchObject({ stream: { id: "stream" }, lang: "hi" });
    expect(hook.result.current.liveWords).toBe("off");
    act(() => handle.opts.onState("live"));
    expect(hook.result.current.liveWords).toBe("live");
    act(() => handle.opts.onText("Sharma ji ka", { final: false }));
    expect(hook.result.current.partial).toBe("Sharma ji ka");
    act(() => handle.opts.onText("Sharma ji ka pankha", { final: false }));
    expect(hook.result.current.partial).toBe("Sharma ji ka pankha");
    expect(recognition.calls).toHaveLength(0);
  });

  it("when they are on, stopping the recording stops them in parallel with the upload", async () => {
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    apiMock.say.mockResolvedValue(HELD);
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onText("Sharma ji", { final: false }));
    act(() => hook.result.current.stopListening());
    expect(handle.stop).toHaveBeenCalledTimes(1);
    expect(recorder.calls[0].stop).toHaveBeenCalledTimes(1);
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(apiMock.say).toHaveBeenCalledTimes(1);
    expect(apiMock.say.mock.calls[0][0]).toMatchObject({ source: "voice" });
    expect(handle.cancel).not.toHaveBeenCalled();
  });

  it("a cancel cancels them", async () => {
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => hook.result.current.cancel());
    expect(handle.cancel).toHaveBeenCalledTimes(1);
    expect(handle.stop).not.toHaveBeenCalled();
    expect(hook.result.current.phase).toBe("idle");
  });

  it("with live words off, a desktop starts the preview from onStart, display only and in the spoken language", async () => {
    const { hook, recorder, recognition } = setup({ desk: true });
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(recognition.calls).toHaveLength(0);
    act(() => recorder.calls[0].opts.onStart());
    expect(recognition.calls).toHaveLength(1);
    expect(recognition.calls[0].opts).toMatchObject({
      lang: "hi-IN",
      display: true,
      continuous: true,
    });
    expect(hook.result.current.liveWords).toBe("preview");
    act(() => recognition.calls[0].opts.onPartial("sharma ji"));
    expect(hook.result.current.partial).toBe("sharma ji");
  });

  it("when the socket cannot start, a desktop falls back to the preview", async () => {
    live.available = true;
    live.start.mockReturnValueOnce(null);
    const { hook, recorder, recognition } = setup({ desk: true });
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    expect(recognition.calls).toHaveLength(1);
    expect(hook.result.current.liveWords).toBe("preview");
  });

  it("on a phone there is no second recogniser: liveWords is off and micEngine says recorder", async () => {
    const { hook, recorder, recognition } = setup({ desk: false });
    await begin(hook, recorder);
    expect(recognition.calls).toHaveLength(0);
    expect(hook.result.current.liveWords).toBe("off");
    expect(hook.result.current.micEngine).toBe("recorder");
  });

  it("a socket that fails mid-turn leaves the recording alone", async () => {
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onState("live"));
    act(() => handle.opts.onState("off"));
    expect(hook.result.current.liveWords).toBe("off");
    expect(hook.result.current.phase).toBe("listening");
    expect(recorder.calls[0].cancel).not.toHaveBeenCalled();
  });
});

describe("a stop command is never a job update", () => {
  it("heard in the live words (final): nothing is uploaded, the turn is closed and the next one starts clean", async () => {
    vi.useFakeTimers();
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onText("stop listening", { final: true }));
    act(() => vi.advanceTimersByTime(700));
    expect(hook.result.current.phase).toBe("idle");
    expect(hook.result.current.partial).toBe("");
    expect(hook.result.current.heard).toBeNull();
    expect(hook.result.current.handsTurn).toBe(false);
    expect(recorder.calls[0].cancel).toHaveBeenCalled();
    expect(handle.cancel).toHaveBeenCalled();
    await flush();
    expect(apiMock.say).not.toHaveBeenCalled();
    // the next turn opens cleanly
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(recorder.calls).toHaveLength(2);
    act(() => recorder.calls[1].opts.onStart());
    expect(hook.result.current.phase).toBe("listening");
    expect(hook.result.current.partial).toBe("");
    expect(apiMock.say).not.toHaveBeenCalled();
  });

  it("a partial that stays a stop phrase for 600 ms is a stop; one that moves on is not", async () => {
    vi.useFakeTimers();
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onText("stop listening", { final: false }));
    act(() => vi.advanceTimersByTime(300));
    expect(hook.result.current.phase).toBe("listening");
    act(() => handle.opts.onText("stop listening to Sharma ji", { final: false }));
    act(() => vi.advanceTimersByTime(900));
    expect(hook.result.current.phase).toBe("listening");
    act(() => handle.opts.onText("stop listening", { final: false }));
    act(() => vi.advanceTimersByTime(700));
    expect(hook.result.current.phase).toBe("idle");
    expect(apiMock.say).not.toHaveBeenCalled();
  });

  it("one word (bas, ruko, stop) is never thrown away from the live words, final or not", async () => {
    vi.useFakeTimers();
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onText("bas", { final: false }));
    act(() => vi.advanceTimersByTime(2000));
    expect(hook.result.current.phase).toBe("listening");
    act(() => handle.opts.onText("bas", { final: true }));
    act(() => vi.advanceTimersByTime(3000));
    expect(hook.result.current.phase).toBe("listening");
    expect(recorder.calls[0].cancel).not.toHaveBeenCalled();
  });

  it("a final bas, then 'bas 500 diye': the clip is uploaded", async () => {
    vi.useFakeTimers();
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onText("bas", { final: true }));
    act(() => vi.advanceTimersByTime(300));
    act(() => handle.opts.onText("bas 500 diye", { final: false }));
    act(() => vi.advanceTimersByTime(2000));
    expect(hook.result.current.phase).toBe("listening");
    apiMock.say.mockResolvedValueOnce(SAVED);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(apiMock.say).toHaveBeenCalledTimes(1);
  });

  it("a final 'stop listening' followed by more words within 600 ms is not discarded", async () => {
    vi.useFakeTimers();
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onText("stop listening", { final: true }));
    act(() => vi.advanceTimersByTime(300));
    expect(hook.result.current.phase).toBe("listening");
    act(() => handle.opts.onText("stop listening Raju ka 500", { final: false }));
    act(() => vi.advanceTimersByTime(2000));
    expect(hook.result.current.phase).toBe("listening");
    expect(recorder.calls[0].cancel).not.toHaveBeenCalled();
    apiMock.say.mockResolvedValueOnce(SAVED);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(apiMock.say).toHaveBeenCalledTimes(1);
  });

  it("the recording ends with only bas heard: it is uploaded once and the server's stop closes the turn, nothing saved", async () => {
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onText("bas", { final: true }));
    apiMock.say.mockResolvedValueOnce({ mode: { speech: "stt" }, control: "stop_listening" });
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(apiMock.say).toHaveBeenCalledTimes(1);
    expect(hook.result.current.phase).toBe("idle");
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("said into the live words and then Done: the clip is not uploaded", async () => {
    live.available = true;
    const handle = liveHandle();
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onStream({}));
    act(() => handle.opts.onText("stop listening", { final: false }));
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(apiMock.say).not.toHaveBeenCalled();
    expect(hook.result.current.phase).toBe("idle");
  });

  it.each([
    "stop",
    "Stop listening",
    "band karo",
    "bas",
    "ruko",
    "mic band",
    "बंद करो",
    "रुको",
    "okay stop please",
  ])("%s through the recognition engine: api.say is never called", async (phrase) => {
    const { hook, recognition } = setup({ kind: "recognition" });
    await begin(hook, recognition);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recognition.calls[0].resolve({ text: phrase });
    });
    await flush();
    expect(apiMock.say).not.toHaveBeenCalled();
    expect(hook.result.current.phase).toBe("idle");
  });

  it("a long sentence that starts with a stop phrase IS sent", async () => {
    const { hook, recognition } = setup({ kind: "recognition" });
    apiMock.say.mockResolvedValue(HELD);
    await begin(hook, recognition);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recognition.calls[0].resolve({ text: "stop listening, save 500 for Raju" });
    });
    await flush();
    expect(apiMock.say).toHaveBeenCalledTimes(1);
    expect(apiMock.say.mock.calls[0][0]).toMatchObject({
      source: "device_speech",
      text: "stop listening, save 500 for Raju",
    });
  });

  it("a control response after a cancel and a new turn leaves the new turn listening", async () => {
    const { hook, recorder } = setup();
    let answer;
    apiMock.say.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await begin(hook, recorder);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(hook.result.current.phase).toBe("thinking");
    act(() => hook.result.current.cancel());
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => recorder.calls[1].opts.onStart());
    expect(hook.result.current.phase).toBe("listening");
    await act(async () => {
      answer({ mode: { speech: "stt" }, control: "stop_listening" });
    });
    await flush();
    expect(hook.result.current.phase).toBe("listening");
    expect(recorder.calls[1].cancel).not.toHaveBeenCalled();
    // and the new turn still ends the normal way
    apiMock.say.mockResolvedValue(HELD);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[1].resolve(clip);
    });
    await flush();
    expect(hook.result.current.phase).toBe("held");
  });

  it("a control response that is still on show closes the turn; held_cancelled clears the read-back", async () => {
    const { hook, recorder } = setup();
    apiMock.say.mockResolvedValueOnce({
      mode: { speech: "stt" },
      control: "stop_listening",
      held_cancelled: true,
    });
    await begin(hook, recorder);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(hook.result.current.phase).toBe("idle");
    expect(hook.result.current.held).toBeNull();
    expect(hook.result.current.partial).toBe("");
    expect(hook.result.current.handsTurn).toBe(false);
  });

  it("a control answer after a real held clears it: the clock never commits", async () => {
    vi.useFakeTimers();
    const { hook } = setup({ kind: "recognition" });
    apiMock.say.mockResolvedValueOnce(HELD);
    await act(async () => {
      hook.result.current.submitText("sharma ji pankha");
    });
    await act(async () => {});
    expect(hook.result.current.phase).toBe("held");
    apiMock.say.mockResolvedValueOnce({
      mode: { speech: "stt" },
      control: "stop_listening",
      held_cancelled: true,
    });
    await act(async () => {
      hook.result.current.submitText("stop listening");
    });
    await act(async () => {});
    expect(hook.result.current.phase).toBe("idle");
    expect(hook.result.current.held).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(20000);
    });
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
    // nothing is left to save: the client forgot the read-back, so a later "still pending" for it brings nothing back
    apiMock.say.mockResolvedValueOnce({
      mode: { speech: "stt" },
      intent: "none",
      reply: { en: "I did not hear." },
      card: { kind: "error", retry: false },
      held_pending: { id: "h1", remaining_ms: 3000 },
    });
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(hook.result.current.held).toBeNull();
    expect(hook.result.current.phase).not.toBe("held");
    await act(async () => {
      hook.result.current.saveHeld();
    });
    expect(apiMock.commitHeld).not.toHaveBeenCalled();
  });

  it("a stop phrase heard on the device cancels a waiting read-back on the server", async () => {
    const { hook, recognition } = setup({ kind: "recognition" });
    apiMock.say.mockResolvedValueOnce(HELD);
    await act(async () => {
      hook.result.current.submitText("sharma ji pankha");
    });
    await flush();
    expect(hook.result.current.phase).toBe("held");
    await begin(hook, recognition);
    await act(async () => {
      recognition.calls[0].resolve({ text: "stop" });
    });
    await flush();
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.say).toHaveBeenCalledTimes(1);
    expect(hook.result.current.held).toBeNull();
    expect(document.querySelector("[data-voice-stopped]")).not.toBeNull();
  });

  it("a read-back that arrives for a turn the person discarded is cancelled", async () => {
    const { hook, recorder } = setup();
    let answer;
    apiMock.say.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await begin(hook, recorder);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(hook.result.current.phase).toBe("thinking");
    act(() => hook.result.current.cancel());
    await act(async () => {
      answer(HELD);
    });
    await flush();
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(hook.result.current.phase).toBe("idle");
  });

  it("a read-back for a turn that a new sentence replaced is left to the server", async () => {
    const { hook } = setup({ kind: "recognition" });
    let first;
    apiMock.say.mockReturnValueOnce(
      new Promise((resolve) => {
        first = resolve;
      }),
    );
    apiMock.say.mockResolvedValueOnce(SAVED);
    act(() => {
      hook.result.current.submitText("one");
    });
    await act(async () => {
      hook.result.current.submitText("two");
    });
    await act(async () => {
      first(HELD);
    });
    await flush();
    expect(apiMock.cancelHeld).not.toHaveBeenCalled();
  });

  it("a stop control that says a read-back is still pending keeps its countdown", async () => {
    const { hook, recognition } = setup({ kind: "recognition" });
    apiMock.say.mockResolvedValueOnce(HELD);
    await act(async () => {
      hook.result.current.submitText("sharma ji pankha");
    });
    await flush();
    expect(hook.result.current.phase).toBe("held");
    apiMock.say.mockResolvedValueOnce({
      mode: { speech: "stt" },
      control: "stop_listening",
      held_pending: { id: "h1", remaining_ms: 2500 },
    });
    await act(async () => {
      hook.result.current.submitText("stop listening");
    });
    await flush();
    expect(hook.result.current.phase).toBe("held");
    expect(hook.result.current.held.id).toBe("h1");
    expect(hook.result.current.held.commitAfterMs).toBe(2500);
    expect(recognition.calls).toHaveLength(0);
  });
});

describe("what the recording was", () => {
  it("a clip with no speech in it is not uploaded", async () => {
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve({ ...clip, heard: false });
    });
    await flush();
    expect(apiMock.say).not.toHaveBeenCalled();
    expect(hook.result.current.localError).toBe("not_heard");
  });

  it("a clip shorter than 400 ms is not uploaded", async () => {
    const { hook, recorder } = setup();
    await begin(hook, recorder);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve({ ...clip, durationMs: 250 });
    });
    await flush();
    expect(apiMock.say).not.toHaveBeenCalled();
    expect(hook.result.current.localError).toBe("not_heard");
  });

  it("once the server answered, heard is its transcript, not the preview; the next turn starts empty", async () => {
    const { hook, recorder } = setup();
    apiMock.say.mockResolvedValueOnce(HELD);
    await begin(hook, recorder);
    act(() => recorder.calls[0].opts.onPartial("Sharma"));
    expect(hook.result.current.partial).toBe("Sharma");
    act(() => hook.result.current.stopListening());
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    expect(hook.result.current.heard).toBe("Sharma ji ka pankha badla");
    act(() => hook.result.current.dismiss());
    expect(hook.result.current.heard).toBeNull();
    expect(hook.result.current.partial).toBe("");
    await begin(hook, recorder, 1);
    expect(hook.result.current.partial).toBe("");
    expect(hook.result.current.heard).toBeNull();
  });

  it("an undo or a choice during an open mic closes that mic first", async () => {
    const { hook, recorder } = setup();
    apiMock.undo.mockResolvedValue({ ...SAVED, intent: "undo" });
    await begin(hook, recorder);
    await act(async () => {
      hook.result.current.undo();
    });
    await flush();
    expect(recorder.calls[0].cancel).toHaveBeenCalled();
    // the mic button works again
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(recorder.calls).toHaveLength(2);

    act(() => hook.result.current.cancel());
    apiMock.say.mockResolvedValue(SAVED);
    act(() => recorder.calls[1].opts.onStart());
    await act(async () => {
      hook.result.current.choose({ text: "yes", job_id: 3 });
    });
    await flush();
    expect(apiMock.say.mock.calls.at(-1)[0]).toMatchObject({ source: "choice" });
  });

  it("a result that finds itself replaced still frees its session", async () => {
    const { hook, recorder } = setup();
    apiMock.say.mockResolvedValue(SAVED);
    await begin(hook, recorder);
    // a typed sentence goes out while the recording is still open: the mic is let go of
    await act(async () => {
      hook.result.current.submitText("kuch likha");
    });
    await act(async () => {
      recorder.calls[0].resolve(clip);
    });
    await flush();
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(recorder.calls).toHaveLength(2);
  });
});

describe("a typed sentence is kept until the request is accepted", () => {
  it("resolves ok and has no draft when it is taken", async () => {
    const { hook } = setup({ kind: "recognition" });
    apiMock.say.mockResolvedValue(SAVED);
    let outcome;
    await act(async () => {
      outcome = await hook.result.current.submitText("sharma ji 300");
    });
    expect(outcome).toEqual({ ok: true });
    expect(hook.result.current.draft).toBeNull();
  });

  it.each([
    ["network", { code: "network", status: 0 }],
    ["slow_down", { code: "slow_down", status: 429 }],
    ["too_large", { code: "too_large", status: 413 }],
    ["not_saved", { code: "bad_request", status: 400 }],
  ])("on %s the text comes back as a draft", async (_name, error) => {
    const { hook } = setup({ kind: "recognition" });
    apiMock.say.mockRejectedValue(error);
    let outcome;
    await act(async () => {
      outcome = await hook.result.current.submitText("sharma ji 300");
    });
    expect(outcome.ok).toBe(false);
    expect(hook.result.current.draft).toMatchObject({ text: "sharma ji 300" });
  });

  it("a lost session gives the text back and signs out", async () => {
    const { hook } = setup({ kind: "recognition" });
    apiMock.say.mockRejectedValue({ code: "no_session", status: 401 });
    await act(async () => {
      await hook.result.current.submitText("sharma ji 300");
    });
    expect(hook.result.current.draft).toMatchObject({ text: "sharma ji 300" });
    expect(logout).toHaveBeenCalled();
  });

  it("Retry sends it once and clears the draft; it is not sent twice", async () => {
    const { hook } = setup({ kind: "recognition" });
    apiMock.say.mockRejectedValueOnce({ code: "network", status: 0 });
    await act(async () => {
      await hook.result.current.submitText("sharma ji 300");
    });
    expect(hook.result.current.draft).not.toBeNull();
    apiMock.say.mockResolvedValue(SAVED);
    await act(async () => {
      hook.result.current.retry();
    });
    await flush();
    expect(apiMock.say).toHaveBeenCalledTimes(2);
    expect(hook.result.current.draft).toBeNull();
  });
});

describe("the wake listener's stop", () => {
  it("is not a sentence: nothing is sent and the read-back is cancelled", async () => {
    const wakeCalls = [];
    const wake = {
      listen: (opts) => {
        wakeCalls.push(opts);
        return { stop: vi.fn(), stopped: Promise.resolve() };
      },
    };
    const recognition = fakeEngine();
    const speech = {
      speak: vi.fn(),
      stopSpeaking: vi.fn(),
      isSpeaking: () => false,
      onSpeakingChange: () => () => {},
    };
    const caps = {
      pickEngine: () => "recognition",
      micPermission: async () => "granted",
      requestMicPermission: async () => "granted",
      hasRecognition: () => true,
    };
    localStorage.setItem("kk.handsFree", "true");
    const wrapper = ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>
        <LanguageProvider initial="en">
          <VoiceProvider engines={{ recognition, wake }} capabilities={caps} speech={speech}>
            {children}
          </VoiceProvider>
        </LanguageProvider>
      </QueryClientProvider>
    );
    const hook = renderHook(() => useVoice(), { wrapper });
    act(() => {
      hook.result.current.attachDock();
    });
    vi.useFakeTimers();
    apiMock.say.mockResolvedValueOnce(HELD);
    await act(async () => {
      hook.result.current.submitText("sharma ji pankha");
    });
    await act(async () => {});
    expect(hook.result.current.phase).toBe("held");
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    const cancelMode = wakeCalls.at(-1);
    expect(cancelMode.mode).toBe("cancel");
    expect(typeof cancelMode.onStop).toBe("function");
    await act(async () => {
      cancelMode.onStop();
    });
    await act(async () => {});
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.say).toHaveBeenCalledTimes(1);
    // the same note as any stop, and the loop is idle
    expect(document.querySelector("[data-voice-stopped]")).not.toBeNull();
    expect(hook.result.current.phase).toBe("idle");
  });
});
