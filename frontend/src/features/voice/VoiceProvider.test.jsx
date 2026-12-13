import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({ say: vi.fn(), undo: vi.fn() }));
const setMode = vi.hoisted(() => vi.fn());
const logout = vi.hoisted(() => vi.fn());
vi.mock("@/api", () => ({ api: apiMock }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { mode: { speech: "none" } }, setMode, logout }),
}));

import {
  isFinalFailure,
  slowDownWords,
  useVoice,
  VoiceContext,
  VoiceProvider,
} from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

afterEach(cleanup);

function fakeEngine() {
  const calls = [];
  return {
    calls,
    start(opts) {
      let resolve, reject;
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
const saved = {
  mode: { speech: "none" },
  intent: "add_update",
  reply: { hi: "हो गया", en: "Saved" },
  card: { kind: "saved", job: { id: 7 } },
};

const answer = { ...saved, intent: "ask", card: { kind: "answer" } };

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(permission = "granted", { kind = "recognition", lang = "en" } = {}) {
  const engine = fakeEngine();
  const speech = {
    speak: vi.fn(),
    stopSpeaking: vi.fn(),
    isSpeaking: () => false,
    onSpeakingChange: () => () => {},
  };
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const caps = {
    pickEngine: () => kind,
    micPermission: async () => (typeof permission === "function" ? permission() : permission),
  };
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <VoiceProvider engines={{ [kind]: engine }} capabilities={caps} speech={speech}>
          {children}
        </VoiceProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useVoice(), { wrapper });
  return { hook, engine, speech, invalidate };
}

describe("VoiceProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it.each(["kn", "bn", "ta"])(
    "listens in the screen's own language on a %s screen",
    async (lang) => {
      const { hook, engine } = setup("granted", { lang });
      await act(async () => {
        await hook.result.current.startListening();
      });
      expect(engine.calls[0].opts.lang).toBe(`${lang}-IN`);
    },
  );

  it.each([
    ["a reply with no Kannada line is read in English", answer, "Saved", "en"],
    [
      "a reply with a Kannada line is read in Kannada",
      { ...answer, reply: { ...answer.reply, kn: "ಆಯಿತು" } },
      "ಆಯಿತು",
      "kn",
    ],
  ])("on a Kannada screen, %s", async (_name, response, text, spokenIn) => {
    const { hook, engine, speech } = setup("granted", { lang: "kn" });
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => engine.calls[0].opts.onStart());
    apiMock.say.mockResolvedValue(response);
    act(() => hook.result.current.stopListening());
    await act(async () => {
      engine.calls[0].resolve({ text: "sharma ji" });
      await Promise.resolve();
    });
    await act(async () => {});
    expect(speech.speak).toHaveBeenCalledWith(text, spokenIn);
  });

  it("a typed sentence is answered in the screen's language, with the language they used as the fallback", async () => {
    const { hook, speech } = setup("granted", { lang: "en" });
    apiMock.say.mockResolvedValue({ ...answer, reply_lang: "hi" });
    await act(async () => {
      hook.result.current.submitText("kitna baaki hai");
    });
    await act(async () => {});
    expect(speech.speak).toHaveBeenCalledWith("Saved", "en", {
      alt: { text: "हो गया", lang: "hi" },
    });
  });

  it("a spoken sentence is answered in the language it was spoken in (reply_lang)", async () => {
    const { hook, engine, speech } = setup("granted", { lang: "en" });
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => engine.calls[0].opts.onStart());
    apiMock.say.mockResolvedValue({ ...answer, reply_lang: "hi" });
    act(() => hook.result.current.stopListening());
    await act(async () => {
      engine.calls[0].resolve({ text: "kitna baaki hai" });
      await Promise.resolve();
    });
    await act(async () => {});
    expect(speech.speak).toHaveBeenCalledWith("हो गया", "hi", {
      alt: { text: "Saved", lang: "en" },
    });
  });

  it("an undo reads the job pages again", async () => {
    const { hook, invalidate } = setup();
    apiMock.undo.mockResolvedValue({ ...answer, intent: "undo" });
    await act(async () => {
      hook.result.current.undo();
    });
    await act(async () => {});
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["job"] });
  });

  it("takes a sentence end to end", async () => {
    const { hook, engine, speech, invalidate } = setup();
    act(() => hook.result.current.setContext({ screen: "job", jobId: 3 }));
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(engine.calls).toHaveLength(1);
    expect(engine.calls[0].opts.lang).toBe("en-IN");
    act(() => engine.calls[0].opts.onStart());
    expect(hook.result.current.phase).toBe("listening");
    apiMock.say.mockResolvedValue(saved);
    act(() => hook.result.current.stopListening());
    expect(hook.result.current.phase).toBe("thinking");
    await act(async () => {
      engine.calls[0].resolve({ text: " sharma ji " });
      await Promise.resolve();
    });
    await act(async () => {});
    expect(apiMock.say).toHaveBeenCalledWith(
      expect.objectContaining({
        screen: "job",
        job_id: 3,
        source: "device_speech",
        text: "sharma ji",
      }),
    );
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.highlightJobId).toBe(7);
    expect(setMode).toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledTimes(10);
    // a save was read back before it was saved: its facts are not said again
    expect(speech.speak).not.toHaveBeenCalled();
    act(() => hook.result.current.dismiss());
    expect(hook.result.current.phase).toBe("idle");
  });

  it("explainMic returns Allow to the caller and opens no voice session", async () => {
    const { hook, engine } = setup("prompt");
    const onAllow = vi.fn();
    const onType = vi.fn();
    act(() => hook.result.current.explainMic({ onAllow, onType }));
    expect(hook.result.current.phase).toBe("permission");
    act(() => hook.result.current.allowMic());
    expect(onAllow).toHaveBeenCalledTimes(1);
    expect(engine.calls).toHaveLength(0);
    expect(hook.result.current.phase).toBe("idle");
    // Asked once: the next call goes straight to the caller.
    act(() => hook.result.current.explainMic({ onAllow }));
    expect(onAllow).toHaveBeenCalledTimes(2);
    expect(hook.result.current.phase).toBe("idle");
  });

  it("explainMic then Type instead returns to the caller's onType", () => {
    const { hook } = setup("prompt");
    const onType = vi.fn();
    act(() => hook.result.current.explainMic({ onAllow: vi.fn(), onType }));
    act(() => hook.result.current.typeInstead());
    expect(onType).toHaveBeenCalledTimes(1);
    expect(hook.result.current.phase).toBe("idle");
  });

  it("explains the mic first, then blocks on denial", async () => {
    const { hook, engine } = setup("prompt");
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(hook.result.current.phase).toBe("permission");
    expect(engine.calls).toHaveLength(0);
    act(() => hook.result.current.allowMic());
    expect(engine.calls).toHaveLength(1);
    await act(async () => {
      engine.calls[0].reject({ code: "denied" });
      await Promise.resolve();
    });
    expect(hook.result.current.phase).toBe("idle");
    expect(hook.result.current.micBlocked).toBe(true);
    expect(hook.result.current.inputMode).toBe("text");
    expect(hook.result.current.localError).toBe("mic_blocked");
  });

  it("retries the same payload after a network failure; empty speech is not sent", async () => {
    const { hook, engine } = setup();
    apiMock.say.mockRejectedValueOnce({ code: "network" });
    await act(async () => {
      hook.result.current.submitText("  hello ");
    });
    await act(async () => {});
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.localError).toBe("network");
    apiMock.say.mockResolvedValueOnce(saved);
    await act(async () => {
      hook.result.current.retry();
    });
    await act(async () => {});
    expect(apiMock.say.mock.calls[1][0]).toBe(apiMock.say.mock.calls[0][0]);
    expect(hook.result.current.response).toBe(saved);
    act(() => hook.result.current.dismiss());
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => engine.calls[0].opts.onStart());
    await act(async () => {
      engine.calls[0].reject({ code: "not_heard" });
      await Promise.resolve();
    });
    expect(hook.result.current.localError).toBe("not_heard");
    expect(apiMock.say).toHaveBeenCalledTimes(2);
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => engine.calls[1].opts.onStart());
    act(() => hook.result.current.cancel());
    expect(engine.calls[1].cancel).toHaveBeenCalled();
    expect(hook.result.current.phase).toBe("idle");
  });

  it("keeps the action when the server asks for it again (retry: true) and resends it", async () => {
    const { hook, engine } = setup();
    const again = { reply: { hi: "फिर", en: "Again" }, card: { kind: "error", retry: true } };
    apiMock.say.mockResolvedValueOnce(again).mockResolvedValueOnce(saved);
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(hook.result.current.response).toBe(again);
    await act(async () => {
      hook.result.current.retry();
    });
    await act(async () => {});
    expect(engine.calls).toHaveLength(0);
    expect(apiMock.say).toHaveBeenCalledTimes(2);
    expect(apiMock.say.mock.calls[1][0]).toBe(apiMock.say.mock.calls[0][0]);
    expect(hook.result.current.response).toBe(saved);
  });

  it("ends the loop when the last dock leaves the screen, not on a dock-to-dock swap", async () => {
    const { hook, engine } = setup();
    let detach;
    act(() => {
      detach = hook.result.current.attachDock();
    });
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => engine.calls[0].opts.onStart());
    // /jobs -> /jobs/:id: one dock leaves and another arrives in the same commit.
    await act(async () => {
      detach();
      detach = hook.result.current.attachDock();
      await tick();
    });
    expect(hook.result.current.phase).toBe("listening");
    expect(engine.calls[0].cancel).not.toHaveBeenCalled();
    // A page without a dock.
    await act(async () => {
      detach();
      await tick();
    });
    expect(engine.calls[0].cancel).toHaveBeenCalledTimes(1);
    expect(hook.result.current.phase).toBe("idle");
    expect(apiMock.say).not.toHaveBeenCalled();
  });

  it("does not show a reply that lands after the last dock left, but still refreshes", async () => {
    const { hook, invalidate } = setup();
    let detach;
    act(() => {
      detach = hook.result.current.attachDock();
    });
    let answer;
    apiMock.say.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {
      detach();
      await tick();
    });
    expect(hook.result.current.phase).toBe("idle");
    await act(async () => {
      answer(saved);
      await tick();
    });
    expect(hook.result.current.phase).toBe("idle");
    expect(invalidate).toHaveBeenCalledTimes(10);
  });

  it("present() closes an open mic so a new sentence can start after it", async () => {
    const { hook, engine } = setup();
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => engine.calls[0].opts.onStart());
    act(() => hook.result.current.present(saved));
    expect(engine.calls[0].cancel).toHaveBeenCalledTimes(1);
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.response).toBe(saved);
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(engine.calls).toHaveLength(2);
  });

  it("present(response, { show: false }) refreshes the lists and opens nothing", () => {
    const { hook, invalidate, speech } = setup();
    act(() => hook.result.current.present(saved, { show: false }));
    expect(hook.result.current.phase).toBe("idle");
    expect(invalidate).toHaveBeenCalledTimes(10);
    expect(speech.speak).not.toHaveBeenCalled();
  });

  it("signs out when say or undo finds the session gone, instead of 'no network'", async () => {
    const { hook } = setup();
    apiMock.say.mockRejectedValueOnce({ code: "no_session", status: 401 });
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(logout).toHaveBeenCalledTimes(1);
    expect(hook.result.current.localError).toBeNull();
    apiMock.undo.mockRejectedValueOnce({ code: "no_session", status: 401 });
    await act(async () => {
      hook.result.current.undo();
    });
    await act(async () => {});
    expect(logout).toHaveBeenCalledTimes(2);
    expect(hook.result.current.localError).toBeNull();
  });

  it("says the API's own refusals instead of 'no network'", async () => {
    const { hook } = setup();
    apiMock.say.mockRejectedValueOnce({ code: "slow_down", status: 429 });
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(hook.result.current.localError).toBe("slow_down");
    // Wait and send the same thing again.
    apiMock.say.mockRejectedValueOnce({ code: "too_large", status: 413 });
    await act(async () => {
      hook.result.current.retry();
    });
    await act(async () => {});
    expect(apiMock.say.mock.calls[1][0]).toBe(apiMock.say.mock.calls[0][0]);
    expect(hook.result.current.localError).toBe("too_large");
    // Too long is not sent again.
    await act(async () => {
      hook.result.current.retry();
    });
    await act(async () => {});
    expect(apiMock.say).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["bad_request", 400],
    ["not_allowed", 403],
    ["not_found", 404],
  ])("a %s is final: not saved, nothing kept for Retry", async (code, status) => {
    const { hook, speech, invalidate } = setup();
    apiMock.say.mockRejectedValueOnce({ code, status });
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(hook.result.current.phase).toBe("reply");
    expect(hook.result.current.localError).toBe("not_saved");
    expect(speech.speak).toHaveBeenCalledWith("This was not saved.", "en");
    // Only a job that is gone makes the lists stale: the list and every open job page.
    const keys = invalidate.mock.calls.map(([filter]) => filter.queryKey);
    expect(keys).toEqual(code === "not_found" ? [["jobs"], ["job"]] : []);
    // Nothing was kept: the same sentence is never sent again.
    await act(async () => {
      hook.result.current.retry();
    });
    await act(async () => {});
    expect(apiMock.say).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["network", 0],
    ["server_error", 500],
    ["server_error", 502],
  ])("a %s (%i) keeps the action: Retry sends the same thing", async (code, status) => {
    const { hook } = setup();
    apiMock.say.mockRejectedValueOnce({ code, status }).mockResolvedValueOnce(saved);
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(hook.result.current.localError).toBe("network");
    await act(async () => {
      hook.result.current.retry();
    });
    await act(async () => {});
    expect(apiMock.say).toHaveBeenCalledTimes(2);
    expect(apiMock.say.mock.calls[1][0]).toBe(apiMock.say.mock.calls[0][0]);
    expect(hook.result.current.response).toBe(saved);
  });

  it("knows which failures are final", () => {
    for (const code of ["bad_request", "not_found", "not_allowed"]) {
      expect(isFinalFailure({ code })).toBe(true);
    }
    expect(isFinalFailure({ code: "in_progress", status: 409 })).toBe(false);
    expect(isFinalFailure({ code: "slow_down", status: 429 })).toBe(false);
    expect(isFinalFailure({ code: "network", status: 0 })).toBe(false);
    expect(isFinalFailure({ code: "server_error", status: 500 })).toBe(false);
    expect(isFinalFailure(undefined)).toBe(false);
  });

  it("says how many minutes to wait when the server says more than one", async () => {
    expect(slowDownWords(null)).toEqual({ key: "voice.slowDown" });
    expect(slowDownWords(60)).toEqual({ key: "gap.slowDownSeconds", vars: { n: 60 }, seconds: 60 });
    expect(slowDownWords(61)).toEqual({ key: "voice.slowDownMinutes", vars: { n: 2 } });
    expect(slowDownWords(3600)).toEqual({ key: "voice.slowDownMinutes", vars: { n: 60 } });

    const { hook, speech } = setup();
    apiMock.say.mockRejectedValueOnce({ code: "slow_down", status: 429, retryAfter: 600 });
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(hook.result.current.localError).toBe("slow_down");
    expect(hook.result.current.waitMinutes).toBe(10);
    expect(speech.speak).toHaveBeenCalledWith("Wait 10 minutes and try again.", "en");
    // Up to a minute, the seconds are said; Retry still sends the same thing.
    apiMock.say.mockRejectedValueOnce({ code: "slow_down", status: 429, retryAfter: 30 });
    await act(async () => {
      hook.result.current.retry();
    });
    await act(async () => {});
    expect(hook.result.current.waitMinutes).toBeNull();
    expect(hook.result.current.waitSeconds).toBe(30);
    expect(speech.speak).toHaveBeenLastCalledWith("Too fast, try again in 30 s.", "en");
    expect(apiMock.say.mock.calls[1][0]).toBe(apiMock.say.mock.calls[0][0]);
  });

  it("a failure before the mic opens is not a refusal: Speak stays", async () => {
    const { hook, engine } = setup();
    await act(async () => {
      await hook.result.current.startListening();
    });
    await act(async () => {
      engine.calls[0].reject({ code: "failed" });
      await Promise.resolve();
    });
    expect(hook.result.current.micBlocked).toBe(false);
    expect(hook.result.current.localError).toBe("not_heard");
    expect(hook.result.current.inputMode).toBe("voice");
  });

  it("a blocked mic comes back when the browser allows it again", async () => {
    let permission = "denied";
    const { hook } = setup(() => permission);
    await act(async () => {
      await hook.result.current.startListening();
    });
    expect(hook.result.current.micBlocked).toBe(true);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await tick();
    });
    expect(hook.result.current.micBlocked).toBe(true);
    permission = "prompt";
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await tick();
    });
    expect(hook.result.current.micBlocked).toBe(false);
    expect(hook.result.current.localError).toBeNull();
    expect(hook.result.current.inputMode).toBe("voice");
  });

  it("a reply that comes after the 30 s wait still refreshes the lists", async () => {
    vi.useFakeTimers();
    try {
      const { hook, invalidate } = setup();
      let answer;
      apiMock.say.mockReturnValueOnce(
        new Promise((resolve) => {
          answer = resolve;
        }),
      );
      await act(async () => {
        hook.result.current.submitText("hello");
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30000);
      });
      expect(hook.result.current.localError).toBe("network");
      act(() => hook.result.current.dismiss());
      await act(async () => {
        answer(saved);
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(hook.result.current.phase).toBe("idle");
      expect(invalidate).toHaveBeenCalledTimes(10);
    } finally {
      vi.useRealTimers();
    }
  });

  it("speaks on a desktop-class pointer too: reading aloud is always on", async () => {
    window.matchMedia = (query) => ({
      matches: query === "(hover: hover) and (pointer: fine)",
      addEventListener() {},
      removeEventListener() {},
    });
    try {
      const { hook, speech } = setup();
      apiMock.say.mockResolvedValue(answer);
      await act(async () => {
        hook.result.current.submitText("hello");
      });
      await act(async () => {});
      expect(speech.speak).toHaveBeenCalledTimes(1);
    } finally {
      delete window.matchMedia;
    }
  });

  it("a tap with the recorder on a desktop still shows the words, from the browser's recognition", async () => {
    window.matchMedia = (query) => ({
      matches: query === "(hover: hover) and (pointer: fine)",
      addEventListener() {},
      removeEventListener() {},
    });
    try {
      const recorder = fakeEngine();
      const recognition = fakeEngine();
      const speech = {
        speak: vi.fn(),
        stopSpeaking: vi.fn(),
        isSpeaking: () => false,
        onSpeakingChange: () => () => {},
      };
      const caps = {
        pickEngine: () => "recorder",
        micPermission: async () => "granted",
        hasRecognition: () => true,
      };
      const wrapper = ({ children }) => (
        <QueryClientProvider client={new QueryClient()}>
          <LanguageProvider initial="en">
            <VoiceProvider engines={{ recorder, recognition }} capabilities={caps} speech={speech}>
              {children}
            </VoiceProvider>
          </LanguageProvider>
        </QueryClientProvider>
      );
      const hook = renderHook(() => useVoice(), { wrapper });
      await act(async () => {
        await hook.result.current.startListening();
      });
      act(() => recorder.calls[0].opts.onStart());
      expect(recognition.calls).toHaveLength(1);
      act(() => recognition.calls[0].opts.onPartial("sharma ji ka fan"));
      expect(hook.result.current.partial).toBe("sharma ji ka fan");
      expect(hook.result.current.handsTurn).toBe(true);
      act(() => hook.result.current.cancel());
      expect(recognition.calls[0].cancel).toHaveBeenCalled();
    } finally {
      delete window.matchMedia;
    }
  });

  it("refreshes hisaab and the customer page after a save", async () => {
    const { hook, invalidate } = setup();
    apiMock.say.mockResolvedValue(saved);
    await act(async () => {
      hook.result.current.submitText("hello");
    });
    await act(async () => {});
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["hisaab"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["customer"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["jobs"] });
  });

  it("says when a recording is kept for Retry", async () => {
    const { hook, engine } = setup("granted", { kind: "recorder" });
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => engine.calls[0].opts.onStart());
    apiMock.say.mockRejectedValue({ code: "network", status: 0 });
    act(() => hook.result.current.stopListening());
    await act(async () => {
      engine.calls[0].resolve({
        blob: new Blob(["x"], { type: "audio/webm" }),
        filename: "speech.webm",
        type: "audio/webm",
      });
      await Promise.resolve();
    });
    await act(async () => {});
    expect(hook.result.current.localError).toBe("network");
    expect(hook.result.current.keptRecording).toBe(true);
    act(() => hook.result.current.dismiss());
    expect(hook.result.current.keptRecording).toBe(false);
    await act(async () => {
      hook.result.current.submitText("typed sentence");
    });
    await act(async () => {});
    expect(hook.result.current.localError).toBe("network");
    expect(hook.result.current.keptRecording).toBe(false);
  });

  it("sends a recorded clip with no language: the server hears whichever was spoken", async () => {
    const { hook, engine } = setup("granted", { kind: "recorder", lang: "kn" });
    apiMock.say.mockResolvedValue(saved);
    await act(async () => {
      await hook.result.current.startListening();
    });
    act(() => engine.calls[0].opts.onStart());
    act(() => hook.result.current.stopListening());
    await act(async () => {
      engine.calls[0].resolve({
        blob: new Blob(["x"], { type: "audio/webm" }),
        filename: "speech.webm",
        type: "audio/webm",
      });
      await Promise.resolve();
    });
    await act(async () => {});
    expect(apiMock.say.mock.calls[0][0]).toMatchObject({ source: "voice", hold: true });
    expect(apiMock.say.mock.calls[0][0]).not.toHaveProperty("lang");
  });

  it("hands its context to whoever supplies a value", () => {
    const wrapper = ({ children }) => (
      <VoiceContext.Provider value={{ phase: "reply" }}>{children}</VoiceContext.Provider>
    );
    const { result } = renderHook(() => useVoice(), { wrapper });
    expect(result.current.phase).toBe("reply");
  });
});
