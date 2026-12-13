import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({
  say: vi.fn(),
  undo: vi.fn(),
  commitHeld: vi.fn(),
  cancelHeld: vi.fn(),
}));
vi.mock("@/api", () => ({ api: apiMock }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { mode: { speech: "none" } }, setMode: vi.fn(), logout: vi.fn() }),
}));

import { holdMic } from "@/features/voice/micHold.js";
import VoiceNote from "@/features/voice/mobile/VoiceNote.jsx";
import { useShellAttach } from "@/features/voice/ShellVoice.jsx";
import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

const HELD = {
  mode: { speech: "none" },
  intent: "update_job",
  reply: { en: "Sharma ji, ₹500." },
  card: { kind: "saved", job: { id: 7 } },
  receipt: { status: "held", saved: false },
  held: { id: "h1", line: { en: "Sharma ji, ₹500." }, commit_after_ms: 5000 },
};

const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function setup({
  hasRecognition = true,
  permission = "granted",
  lang = "en",
  kind = "recognition", // the engine pickEngine answers: "recognition" | "recorder"
  probe = null, // a requestMicPermission fake: given, the capabilities have one (a spy)
  watch = false, // the capabilities have a watchMicPermission fake
} = {}) {
  const gate = { wait: null }; // a promise the permission query waits for, once a test sets it
  const wakes = [];
  const wake = {
    listen(opts) {
      const handle = { opts, stop: vi.fn(), stopped: Promise.resolve() };
      wakes.push(handle);
      return handle;
    },
  };
  const starts = [];
  const recognition = {
    start(opts) {
      const handle = { opts, result: new Promise(() => {}), stop: vi.fn(), cancel: vi.fn() };
      starts.push(handle);
      return handle;
    },
  };
  // The recorder: a clip resolves when the test says so (or when stop() is called).
  const recs = [];
  const recorder = {
    start(opts) {
      let resolve;
      const result = new Promise((r) => {
        resolve = r;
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
        finish: () => resolve(clip),
        stop: vi.fn(() => resolve(clip)),
        cancel: vi.fn(),
      };
      recs.push(handle);
      return handle;
    },
  };
  let tell = () => {};
  const speech = {
    speak: vi.fn(),
    cue: vi.fn(),
    prefetch: vi.fn(),
    stopSpeaking: vi.fn(),
    unlockAudio: vi.fn(),
    primeSpeech: vi.fn(),
    isSpeaking: () => false,
    onSpeakingChange: (fn) => {
      tell = fn;
      return () => {};
    },
  };
  const watchers = [];
  const caps = {
    pickEngine: () => kind,
    micPermission: async () => {
      if (gate.wait) await gate.wait;
      return permission;
    },
    hasRecognition: () => hasRecognition,
    ...(probe ? { requestMicPermission: probe } : {}),
    ...(watch
      ? {
          watchMicPermission: (cb) => {
            watchers.push(cb);
            return () => watchers.splice(watchers.indexOf(cb), 1);
          },
        }
      : {}),
  };
  const wrapper = ({ children }) => (
    <QueryClientProvider client={new QueryClient()}>
      <LanguageProvider initial={lang}>
        <VoiceProvider
          engines={{ recognition, recorder, wake }}
          capabilities={caps}
          speech={speech}
        >
          {children}
        </VoiceProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useVoice(), { wrapper });
  return {
    hook,
    wrapper,
    wakes,
    starts,
    recs,
    watchers,
    speech,
    gate,
    setSpeaking: (v) => tell(v),
    setPermission: (p) => {
      permission = p;
    },
  };
}

/** A dock on screen (a signed-in page with a mic), and let the listener open: hands-free is on by itself. */
async function turnOn(hook) {
  await act(async () => {}); // the permission check of a page load with hands-free on settles
  act(() => {
    hook.result.current.attachDock();
  });
  await act(async () => {
    await later(450);
  });
}

/** Hands the provider's value to a test, from inside the provider. */
function VoiceTap({ onVoice }) {
  onVoice(useVoice());
  return null;
}

/** A signed-in shell: it keeps hands-free listening while it is on screen. */
function Shell({ page }) {
  useShellAttach();
  return <div data-page={page} />;
}

describe("hands-free", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("kk.handsFree", "true"); // the person switched it on; the default is off
  });

  it("is off by default and starts nothing until the person switches it on", async () => {
    localStorage.clear();
    const { hook, wakes } = setup();
    await act(async () => {
      await later(450);
    });
    expect(hook.result.current.handsFree.on).toBe(false);
    expect(wakes).toHaveLength(0);
  });

  it("when on, with a dock on screen it listens for the wake phrase by itself", async () => {
    const { hook, wakes } = setup();
    await turnOn(hook);
    expect(hook.result.current.handsFree).toMatchObject({
      available: true,
      on: true,
      mode: "wake",
    });
    expect(wakes).toHaveLength(1);
    expect(wakes[0].opts.mode).toBe("wake");
    act(() => wakes[0].opts.onStart());
    expect(hook.result.current.handsFree.listening).toBe(true);
  });

  it.each([
    ["en", "en-IN"],
    ["hi", "hi-IN"],
    ["kn", "kn-IN"],
    ["bn", "bn-IN"],
    ["ta", "ta-IN"],
  ])("listens in the screen's language: %s", async (lang, tag) => {
    const { hook, wakes, starts } = setup({ lang });
    await turnOn(hook);
    expect(wakes[0].opts.lang).toBe(tag);
    await act(async () => {
      wakes[0].opts.onWake("");
      await later(450);
    });
    expect(starts[0].opts.lang).toBe(tag);
    hook.unmount();
  });

  it("opens no microphone on a screen with no dock (login, sign-up)", async () => {
    const { hook, wakes } = setup();
    await act(async () => {
      await later(450);
    });
    expect(hook.result.current.handsFree.on).toBe(true);
    expect(wakes).toHaveLength(0);
  });

  it("Esc while it is still starting cancels the start and switches it off", async () => {
    const { hook, wakes } = setup();
    await turnOn(hook);
    expect(wakes).toHaveLength(1); // opened but not yet listening: "Starting..."
    expect(hook.result.current.handsFree).toMatchObject({
      on: true,
      mode: "wake",
      listening: false,
    });
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(hook.result.current.handsFree.on).toBe(false);
    expect(wakes[0].stop).toHaveBeenCalled();
    expect(localStorage.getItem("kk.handsFree")).toBeNull();
  });

  it("Esc while it is listening does not switch it off", async () => {
    const { hook, wakes } = setup();
    await turnOn(hook);
    act(() => wakes[0].opts.onStart());
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(hook.result.current.handsFree.on).toBe(true);
  });

  it("switching on is remembered", async () => {
    localStorage.clear();
    const { hook, wakes } = setup();
    await turnOn(hook);
    expect(hook.result.current.handsFree.on).toBe(false);
    expect(wakes).toHaveLength(0);
    act(() => hook.result.current.handsFree.set(true));
    await act(async () => {
      await later(450);
    });
    expect(wakes).toHaveLength(1);
    expect(localStorage.getItem("kk.handsFree")).toBe("true");
  });

  it("switching off stops the listener and forgets the choice", async () => {
    const { hook, wakes } = setup();
    await turnOn(hook);
    act(() => hook.result.current.handsFree.set(false));
    expect(wakes[0].stop).toHaveBeenCalled();
    expect(localStorage.getItem("kk.handsFree")).toBeNull();
  });

  it("the wake phrase with a sentence after it is sent as a read-back, with no tap", async () => {
    const { hook, wakes } = setup();
    apiMock.say.mockResolvedValue(HELD);
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
      await later(0);
    });
    expect(apiMock.say).toHaveBeenCalledTimes(1);
    expect(apiMock.say.mock.calls[0][0]).toMatchObject({
      source: "device_speech",
      text: "Sharma ji ka fan badla 500 liye",
      hold: true,
    });
    expect(hook.result.current.phase).toBe("held");
  });

  it("words heard while listening do not tear the listener down (they would be lost in the restart)", async () => {
    const { hook, wakes } = setup();
    await turnOn(hook);
    const before = wakes.length;
    await act(async () => {
      wakes[0].opts.onHeard("Hey");
      await later(600);
    });
    expect(wakes).toHaveLength(before);
  });

  it("the wake phrase alone opens the next sentence with the browser's recognition", async () => {
    const { hook, wakes, starts } = setup();
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onWake("");
      await later(450);
    });
    expect(starts).toHaveLength(1);
  });

  describe("the spoken prompt after a wake alone", () => {
    /** A speak() whose line ends when the test says so. */
    function held(speech) {
      let end = () => {};
      speech.speak.mockImplementation(() => ({
        done: new Promise((resolve) => {
          end = resolve;
        }),
        stop() {},
      }));
      return () => end();
    }

    it("is fetched in the screen's language as soon as hands-free is on", async () => {
      const { hook, speech } = setup({ lang: "hi" });
      expect(speech.prefetch).not.toHaveBeenCalled();
      await turnOn(hook);
      expect(speech.prefetch).toHaveBeenCalledWith("हाँ, बोलिए", "hi");
    });

    it("is said in the screen's language, with English for a device with no voice for it", async () => {
      const { hook, wakes, speech } = setup({ lang: "hi" });
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(0);
      });
      expect(speech.speak).toHaveBeenCalledWith("हाँ, बोलिए", "hi", {
        alt: { text: "Yes, go ahead", lang: "en" },
        serverWaitMs: 3000,
      });
    });

    it("opens the mic only after the prompt ended, and no wake listener meanwhile", async () => {
      const { hook, wakes, starts, speech, setSpeaking } = setup();
      const end = held(speech);
      await turnOn(hook);
      const before = wakes.length;
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(0);
      });
      act(() => setSpeaking(true));
      await act(async () => {
        await later(1200);
      });
      expect(starts).toHaveLength(0); // still speaking: the mic would hear the prompt
      act(() => setSpeaking(false));
      await act(async () => {
        end();
      });
      await waitFor(() => expect(starts).toHaveLength(1), { timeout: 3000 });
      await act(async () => {
        await later(900); // the wake effect re-arms after the voice stopped: it must find the session, not open a second mic
      });
      expect(wakes).toHaveLength(before);
    });

    it("opens the mic anyway when the prompt never ends", async () => {
      const { hook, wakes, starts, speech } = setup();
      held(speech);
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(4400);
      });
      expect(starts).toHaveLength(0);
      const stops = speech.stopSpeaking.mock.calls.length;
      await waitFor(() => expect(starts).toHaveLength(1), { timeout: 3000 });
      // the cut prompt is stopped, so late audio never plays into the open mic
      expect(speech.stopSpeaking.mock.calls.length).toBeGreaterThan(stops);
    }, 10000); // real timers: the prompt's 4.5 s cap

    it("opens no mic when the turn was cancelled during the prompt", async () => {
      const { hook, wakes, starts, speech } = setup();
      const end = held(speech);
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(0);
      });
      act(() => hook.result.current.cancel());
      await act(async () => {
        end();
        await later(400);
      });
      expect(starts).toHaveLength(0);
    });

    describe("before the page had a tap (Chrome plays no sound then)", () => {
      let activation;
      beforeEach(() => {
        activation = Object.getOwnPropertyDescriptor(navigator, "userActivation");
        Object.defineProperty(navigator, "userActivation", {
          configurable: true,
          value: { hasBeenActive: false },
        });
      });

      afterEach(() => {
        if (activation) Object.defineProperty(navigator, "userActivation", activation);
        else delete navigator.userActivation;
      });

      it("asks for one tap, says nothing, and opens the mic after a short pause", async () => {
        const { hook, wakes, starts, speech } = setup();
        await turnOn(hook);
        expect(screen.getByRole("button", { name: "Tap once to turn on sound" })).toBeTruthy();
        await act(async () => {
          wakes[0].opts.onWake("");
          await later(100);
        });
        expect(speech.speak).not.toHaveBeenCalled();
        expect(starts).toHaveLength(0);
        await waitFor(() => expect(starts).toHaveLength(1), { timeout: 3000 });
        hook.unmount();
      });

      it("the first tap takes the notice away", async () => {
        const { hook } = setup();
        await turnOn(hook);
        act(() => {
          fireEvent.pointerUp(screen.getByRole("button", { name: "Tap once to turn on sound" }));
        });
        expect(screen.queryByRole("button", { name: "Tap once to turn on sound" })).toBeNull();
        hook.unmount();
      });
    });
  });

  it("a wake listener skipped while the command session is still opening starts again once it is gone", async () => {
    const { hook, wakes, starts, setSpeaking } = setup();
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onWake("");
      await later(50);
    });
    act(() => setSpeaking(true)); // "Yes, go ahead"
    act(() => setSpeaking(false));
    await act(async () => {
      await later(700); // the session opens; the wake timer fires meanwhile and finds it open
    });
    expect(starts).toHaveLength(1); // its start event never comes
    const before = wakes.length;
    act(() => hook.result.current.dismiss());
    await act(async () => {
      await later(1000);
    });
    expect(wakes.length).toBeGreaterThan(before);
  });

  it("after an answered sentence (reply phase) the wake listener opens again, and not while it is being sent", async () => {
    const { hook, wakes } = setup();
    let answer;
    apiMock.say.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onWake("Sharma ji ka hisaab");
      await later(450);
    });
    expect(hook.result.current.phase).toBe("thinking");
    expect(wakes).toHaveLength(1);
    await act(async () => {
      answer({ mode: { speech: "none" }, intent: "ask", reply: { en: "Done." }, card: null });
      await later(800);
    });
    expect(hook.result.current.phase).toBe("reply");
    await act(async () => {
      await later(1500);
    });
    expect(wakes.length).toBeGreaterThan(1);
  });

  it("over its own read-back voice it takes a clear yes or no, never its own words", async () => {
    const { hook, wakes, speech } = setup();
    apiMock.say.mockResolvedValue(HELD);
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
      await later(0);
    });
    await act(async () => {
      await later(450);
    });
    const { guard } = wakes.at(-1).opts;
    speech.isAudible = () => true;
    speech.stopSpeaking.mockClear();
    expect(guard("sharma ji 500")).toBe(false); // its own voice coming back
    expect(guard("pankha 300")).toBe(false); // a change with no "nahi" waits for the voice to end
    expect(speech.stopSpeaking).not.toHaveBeenCalled();
    expect(guard("nahi 1200")).toBe(true);
    expect(guard("haan save kar do")).toBe(true);
    expect(speech.stopSpeaking).toHaveBeenCalledTimes(2); // the voice gives way at once
    speech.isAudible = () => false;
    expect(guard("pankha 300")).toBe(true); // silence: everything is heard as before
  });

  it("while a read-back waits it listens for a spoken hata do, and that cancels it", async () => {
    const { hook, wakes } = setup();
    apiMock.say.mockResolvedValue(HELD);
    apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
      await later(0);
    });
    await act(async () => {
      await later(450);
    });
    const cancel = wakes.at(-1);
    expect(cancel.opts.mode).toBe("cancel");
    await act(async () => {
      cancel.opts.onCancel();
      await later(0);
    });
    expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
  });

  it("while a read-back waits a spoken haan saves it at once", async () => {
    const { hook, wakes } = setup();
    const saved = {
      mode: { speech: "none" },
      intent: "update_job",
      reply: { en: "Saved. Sharma ji, ₹500." },
      card: { kind: "saved", job: { id: 7 } },
      receipt: { status: "saved", saved: true },
    };
    apiMock.say.mockResolvedValue(HELD);
    apiMock.commitHeld.mockResolvedValue({
      status: "committed",
      outcome: "saved",
      response: saved,
    });
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
      await later(0);
    });
    await act(async () => {
      await later(450);
    });
    const waiting = wakes.at(-1);
    expect(waiting.opts.mode).toBe("cancel");
    await act(async () => {
      waiting.opts.onConfirm();
      await later(0);
    });
    expect(apiMock.commitHeld).toHaveBeenCalledWith("h1");
    expect(apiMock.cancelHeld).not.toHaveBeenCalled();
    expect(hook.result.current.response).toBe(saved);
  });

  it("a mic that needs a tap says so; the next tap anywhere tries again", async () => {
    const { hook, wakes, setPermission } = setup();
    await turnOn(hook);
    setPermission("prompt"); // the browser would still ask
    await act(async () => {
      wakes[0].opts.onError("denied");
      await later(0);
    });
    expect(hook.result.current.handsFree).toMatchObject({ on: true, error: "denied" });
    expect(wakes).toHaveLength(1);
    act(() => {
      document.dispatchEvent(new Event("pointerup"));
    });
    await act(async () => {
      await later(450);
    });
    expect(hook.result.current.handsFree.error).toBeNull();
    expect(wakes).toHaveLength(2);
  });

  it("a mic blocked in the browser's settings turns hands-free unavailable", async () => {
    const { hook, wakes } = setup({ permission: "denied" });
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onError("denied");
      await later(0);
    });
    expect(hook.result.current.handsFree).toMatchObject({ available: false, reason: "blocked" });
    expect(wakes).toHaveLength(1);
  });

  it("a blocked mic stays unavailable after switching off, until the browser allows it again", async () => {
    const { hook, wakes, setPermission } = setup({ permission: "denied" });
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onError("denied");
      await later(0);
    });
    act(() => hook.result.current.handsFree.set(false));
    const focus = async () => {
      await act(async () => {
        window.dispatchEvent(new Event("focus"));
        await later(0);
      });
    };
    await focus();
    expect(hook.result.current.handsFree).toMatchObject({ available: false, reason: "blocked" });
    setPermission("granted");
    await focus();
    expect(hook.result.current.handsFree.available).toBe(true);
  });

  it("a browser without recognition cannot turn it on", async () => {
    const { hook, wakes } = setup({ hasRecognition: false });
    await turnOn(hook);
    expect(hook.result.current.handsFree).toMatchObject({
      available: false,
      reason: "unsupported",
    });
    expect(wakes).toHaveLength(0);
  });

  it("closing the last dock stops the listener", async () => {
    const { hook, wakes } = setup();
    let detach;
    await act(async () => {}); // the permission check of a page load with hands-free on settles
    act(() => {
      detach = hook.result.current.attachDock();
    });
    await act(async () => {
      await later(450);
    });
    expect(wakes).toHaveLength(1);
    act(() => detach());
    expect(wakes[0].stop).toHaveBeenCalled();
  });

  describe("handsTurn", () => {
    it("is false at rest, true for a tap-started turn, and false again once it is cancelled", async () => {
      const { hook, starts } = setup();
      await turnOn(hook);
      expect(hook.result.current.handsTurn).toBe(false);
      await act(async () => {
        await hook.result.current.startListening();
      });
      // not before the mic is really open (a refused or still-prompting mic draws no card)
      expect(hook.result.current.handsTurn).toBe(false);
      act(() => starts[0].opts.onStart());
      expect(hook.result.current.handsTurn).toBe(true);
      act(() => hook.result.current.cancel());
      expect(hook.result.current.handsTurn).toBe(false);
    });

    it("a wake alone plays the wake tone, says the prompt, opens the mic, and is a wake turn; a tap is a tap turn", async () => {
      const { hook, wakes, starts, speech } = setup();
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(450);
      });
      expect(speech.cue).toHaveBeenCalledWith("wake");
      expect(speech.speak).toHaveBeenCalledWith("Yes, go ahead", "en", {
        alt: { text: "Yes, go ahead", lang: "en" },
        serverWaitMs: 3000,
      });
      expect(starts).toHaveLength(1);
      expect(hook.result.current.handsVia).toBe("wake");
      act(() => starts[0].opts.onPartial("Sharma ji"));
      expect(hook.result.current.partial).toBe("Sharma ji");
      act(() => hook.result.current.cancel());
      await act(async () => {
        await hook.result.current.startListening();
      });
      act(() => starts[1].opts.onStart());
      expect(hook.result.current.handsVia).toBe("tap");
      expect(hook.result.current.partial).toBe("");
    });

    it("is true from the wake word, in the same breath as the sentence, and its text carries lang", async () => {
      apiMock.say.mockResolvedValue(HELD);
      const { hook, wakes } = setup();
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
        await later(0);
      });
      expect(hook.result.current.handsTurn).toBe(true);
      expect(hook.result.current.phase).toBe("held");
      expect(apiMock.say.mock.calls[0][0]).toMatchObject({ source: "device_speech", lang: "en" });
    });

    it("stays true while a wake alone waits for the sentence, and cancel ends it", async () => {
      const { hook, wakes } = setup();
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(50);
      });
      expect(hook.result.current.phase).toBe("idle");
      expect(hook.result.current.handsTurn).toBe(true);
      act(() => hook.result.current.cancel());
      expect(hook.result.current.handsTurn).toBe(false);
    });

    it("a tap turn after a wake turn is drawn by the modal too", async () => {
      apiMock.say.mockResolvedValue(HELD);
      const { hook, wakes, starts } = setup();
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
        await later(0);
      });
      expect(hook.result.current.handsTurn).toBe(true);
      await act(async () => {
        await hook.result.current.startListening();
      });
      act(() => starts[0].opts.onStart());
      expect(hook.result.current.handsTurn).toBe(true);
    });

    it("a question hands the turn back to the usual surface", async () => {
      apiMock.say.mockResolvedValue({
        mode: { speech: "none" },
        intent: "update_job",
        reply: { en: "How much?" },
        card: { kind: "question" },
        held: null,
      });
      const { hook, wakes } = setup();
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("Sharma ji ka kaam");
        await later(0);
      });
      expect(hook.result.current.handsTurn).toBe(false);
    });

    it("an answer or message hands the turn back to the usual surface", async () => {
      apiMock.say.mockResolvedValue({
        mode: { speech: "none" },
        intent: "ask_hisaab",
        reply: { en: "Today: 3 jobs." },
        card: { kind: "answer", list: [] },
        held: null,
      });
      const { hook, wakes } = setup();
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("aaj ka hisaab");
        await later(0);
      });
      expect(hook.result.current.phase).toBe("reply");
      expect(hook.result.current.handsTurn).toBe(false);
    });
  });

  describe("the switch tells the truth and recovers by itself", () => {
    const SAVED = {
      mode: { speech: "none" },
      intent: "update_job",
      reply: { en: "Saved. Sharma ji, ₹500." },
      card: { kind: "saved", job: { id: 7 } },
      receipt: { status: "saved", saved: true },
    };
    const said = (speech) =>
      speech.speak.mockImplementation(() => ({
        done: Promise.resolve({ status: "complete" }),
        stop() {},
      }));
    const flush = () => act(async () => {});
    const esc = () =>
      act(() => {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });

    afterEach(() => {
      cleanup(); // a provider left mounted would answer this test's Esc and read its live region
      vi.useRealTimers();
    });

    it("a full turn: switch on, probe, wake start, wake, prompt, recorder, /api/say with audio, read-back, yes, saved, a NEW wake listener", async () => {
      localStorage.clear();
      const probe = vi.fn(async () => "granted");
      const { hook, wakes, recs, speech } = setup({ kind: "recorder", probe });
      said(speech);
      apiMock.say.mockResolvedValue(HELD);
      apiMock.commitHeld.mockResolvedValue({ outcome: "saved", response: SAVED });
      act(() => hook.result.current.attachDock());
      act(() => hook.result.current.handsFree.set(true));
      // inside the tap: the permission is asked and the voice is unlocked
      expect(probe).toHaveBeenCalledTimes(1);
      expect(speech.primeSpeech).toHaveBeenCalledTimes(1);
      await flush(); // the probe answers
      await act(async () => {
        await later(450);
      });
      expect(wakes).toHaveLength(1);
      // armed but not yet started: not "listening"
      expect(hook.result.current.handsFree.state).toBe("starting");
      expect(hook.result.current.handsFree.listening).toBe(false);
      act(() => wakes[0].opts.onStart());
      expect(hook.result.current.handsFree.state).toBe("listening");
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(450);
      });
      expect(speech.speak).toHaveBeenCalledWith("Yes, go ahead", "en", expect.anything());
      expect(recs).toHaveLength(1);
      act(() => recs[0].opts.onStart());
      expect(hook.result.current.handsVia).toBe("wake"); // still a wake turn once the mic is open
      expect(hook.result.current.handsFree.state).toBe("busy");
      await act(async () => {
        recs[0].finish();
        await later(0);
      });
      await flush();
      expect(apiMock.say).toHaveBeenCalledTimes(1);
      expect(apiMock.say.mock.calls[0][0]).toMatchObject({ source: "voice", hold: true });
      expect(apiMock.say.mock.calls[0][0].audio).toBeInstanceOf(Blob);
      expect(hook.result.current.phase).toBe("held");
      await act(async () => {
        await later(450);
      });
      // An understood read-back does not reopen the mic: the countdown saves it.
      await act(async () => {
        await later(900);
      });
      expect(recs).toHaveLength(1);
      expect(hook.result.current.follow).toBeNull();
    });

    it("the wake listener waits for the permission probe, and a dismissed prompt is a retryable error with the switch still enabled", async () => {
      localStorage.clear();
      let answer = () => {};
      const probe = vi.fn(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      );
      const { hook, wakes } = setup({ probe });
      act(() => hook.result.current.attachDock());
      act(() => hook.result.current.handsFree.set(true));
      await act(async () => {
        await later(600);
      });
      expect(wakes).toHaveLength(0); // the probe has not answered
      act(() => answer("dismissed"));
      await flush();
      expect(hook.result.current.handsFree).toMatchObject({
        on: true,
        available: true,
        error: "denied",
        state: "needs_permission",
      });
      await act(async () => {
        await later(600);
      });
      expect(wakes).toHaveLength(0);
      // Retry, inside a tap: asks again, and a granted answer lets the listener open
      probe.mockResolvedValue("granted");
      act(() => hook.result.current.handsFree.retry());
      expect(probe).toHaveBeenCalledTimes(2);
      await flush();
      await act(async () => {
        await later(600);
      });
      expect(hook.result.current.handsFree.error).toBeNull();
      expect(wakes).toHaveLength(1);
    });

    it("a refused probe is a blocked mic", async () => {
      localStorage.clear();
      const { hook, wakes } = setup({ probe: async () => "denied" });
      act(() => hook.result.current.attachDock());
      act(() => hook.result.current.handsFree.set(true));
      await flush();
      expect(hook.result.current.handsFree).toMatchObject({
        available: false,
        reason: "blocked",
        state: "error",
        error: "blocked",
      });
      expect(wakes).toHaveLength(0);
    });

    it("a page load with hands-free on and a permission the browser would still ask for waits for a tap", async () => {
      const probe = vi.fn(async () => "granted");
      const { hook, wakes } = setup({ permission: "prompt", probe });
      await flush();
      act(() => hook.result.current.attachDock());
      await act(async () => {
        await later(600);
      });
      expect(wakes).toHaveLength(0);
      expect(hook.result.current.handsFree.state).toBe("needs_permission");
      act(() => hook.result.current.handsFree.retry());
      await flush();
      await act(async () => {
        await later(600);
      });
      expect(probe).toHaveBeenCalledTimes(1);
      expect(wakes).toHaveLength(1);
    });

    it("a permission change clears a latched error and the listener opens again, with no reload", async () => {
      const { hook, wakes, setPermission, watchers } = setup({ permission: "denied", watch: true });
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onError("denied");
        await later(0);
      });
      expect(hook.result.current.handsFree).toMatchObject({ available: false, reason: "blocked" });
      expect(watchers).toHaveLength(1);
      setPermission("granted");
      act(() => watchers[0]("granted"));
      await act(async () => {
        await later(450);
      });
      expect(hook.result.current.handsFree).toMatchObject({ available: true, error: null });
      expect(wakes).toHaveLength(2);
      // and the other way: a block that arrives while it listens
      act(() => watchers[0]("denied"));
      expect(hook.result.current.handsFree).toMatchObject({ reason: "blocked", state: "error" });
    });

    it("three silent retries after a failure, then a persistent error with Retry (it does not clear by itself)", async () => {
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
      });
      const { hook, wakes } = setup();
      const advance = (ms) =>
        act(async () => {
          await vi.advanceTimersByTimeAsync(ms);
        });
      await flush();
      act(() => hook.result.current.attachDock());
      await advance(450);
      expect(wakes).toHaveLength(1);
      for (let n = 1; n <= 3; n += 1) {
        act(() => {
          wakes.at(-1).opts.onError("failed", "network");
        });
        await advance(1000); // the retry is asked for ...
        await advance(450); // ... and the listener opens
        expect(wakes).toHaveLength(n + 1); // a silent retry
        expect(hook.result.current.handsFree.error).toBeNull();
      }
      act(() => {
        wakes.at(-1).opts.onError("failed", "network");
      });
      expect(hook.result.current.handsFree).toMatchObject({
        state: "error",
        error: "failed",
        errorDetail: "network",
      });
      await advance(10000); // nothing clears it by itself, and no listener starts
      expect(hook.result.current.handsFree.error).toBe("failed");
      expect(wakes).toHaveLength(4);
      act(() => hook.result.current.handsFree.retry());
      await advance(600);
      expect(hook.result.current.handsFree.error).toBeNull();
      expect(wakes).toHaveLength(5);
    });

    it("no start event 6 s after the listener was asked for: the prompt is waiting for the person, else it failed", async () => {
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
      });
      const { hook, wakes, setPermission } = setup();
      await flush();
      act(() => hook.result.current.attachDock());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(450);
      });
      setPermission("prompt");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6100);
      });
      expect(wakes[0].stop).toHaveBeenCalled();
      expect(hook.result.current.handsFree.state).toBe("needs_permission");
    });

    it("Esc cancels only the very first start: never while a reply is spoken, nor during the wake prompt", async () => {
      const { hook, wakes, setSpeaking, speech } = setup();
      said(speech);
      await turnOn(hook);
      act(() => wakes[0].opts.onStart()); // the first start is over
      act(() => setSpeaking(true)); // a reply is being spoken
      esc();
      expect(hook.result.current.handsFree.on).toBe(true);
      act(() => setSpeaking(false));
      await act(async () => {
        await later(450);
      });
      await act(async () => {
        wakes.at(-1).opts.onWake("");
        await later(50);
      });
      expect(hook.result.current.handsTurn).toBe(true); // the wake card, before the mic opens
      esc();
      expect(hook.result.current.handsFree.on).toBe(true);
      expect(localStorage.getItem("kk.handsFree")).toBe("true");
    });

    it("Esc while a reply is spoken before the very first start event keeps it on", async () => {
      const { hook, setSpeaking } = setup();
      await turnOn(hook); // asked for, but no start event yet
      act(() => setSpeaking(true));
      esc();
      expect(hook.result.current.handsFree.on).toBe(true);
      expect(localStorage.getItem("kk.handsFree")).toBe("true");
    });

    it("a listener that restarts inside by itself still counts as healthy: far apart failures never latch an error", async () => {
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
      });
      const { hook, wakes } = setup();
      const advance = (ms) =>
        act(async () => {
          await vi.advanceTimersByTimeAsync(ms);
        });
      await flush();
      act(() => hook.result.current.attachDock());
      await advance(450);
      for (let n = 0; n < 5; n += 1) {
        const current = wakes.at(-1);
        act(() => current.opts.onStart());
        // the browser restarts it every few seconds: onStart again each time
        for (let k = 0; k < 8; k += 1) {
          await advance(5000);
          act(() => current.opts.onStart());
        }
        await act(async () => {
          await current.opts.onError("failed", "network");
        });
        await advance(1000);
        await advance(450);
        expect(hook.result.current.handsFree.error).toBeNull();
      }
      expect(wakes).toHaveLength(6);
    });

    it("a start event that comes while the permission query is pending is not killed by the 6 s watchdog", async () => {
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
      });
      const { hook, wakes, gate } = setup();
      await flush();
      act(() => hook.result.current.attachDock());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(450);
      });
      let open;
      gate.wait = new Promise((resolve) => {
        open = resolve;
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6100); // the watchdog asks, and waits for the answer
      });
      act(() => wakes[0].opts.onStart()); // the listener starts meanwhile
      await act(async () => {
        open();
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(wakes[0].stop).not.toHaveBeenCalled();
      expect(hook.result.current.handsFree.state).toBe("listening");
    });

    it("the wake listener is stopped in the same tick the Ask box takes the mic", async () => {
      const { hook, wakes } = setup();
      await turnOn(hook);
      let stopped = false;
      act(() => {
        const release = holdMic();
        stopped = wakes[0].stop.mock.calls.length > 0; // before any render
        release();
      });
      expect(stopped).toBe(true);
    });

    it("with the recorder, words said in the same breath are not sent: the prompt asks again and the recorder opens after it", async () => {
      const { hook, wakes, recs, speech } = setup({ kind: "recorder" });
      said(speech);
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
        await later(0);
      });
      expect(apiMock.say).not.toHaveBeenCalled();
      expect(speech.speak).toHaveBeenCalledWith("Yes, say it now", "en", expect.anything());
      await act(async () => {
        await later(450);
      });
      expect(recs).toHaveLength(1);
      act(() => recs[0].opts.onStart());
      expect(hook.result.current.handsVia).toBe("wake");
      expect(apiMock.say).not.toHaveBeenCalled();
    });

    describe("on a phone (coarse pointer)", () => {
      const real = globalThis.matchMedia;
      beforeEach(() => {
        globalThis.matchMedia = (q) => ({
          matches: q.includes("coarse"),
          addEventListener() {},
          removeEventListener() {},
        });
      });
      afterEach(() => {
        globalThis.matchMedia = real;
      });

      it("a whole sentence said with the wake phrase is sent at once, with no prompt", async () => {
        const { hook, wakes, recs, speech } = setup({ kind: "recorder" });
        said(speech);
        await turnOn(hook);
        await act(async () => {
          wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
          await later(0);
        });
        expect(apiMock.say).toHaveBeenCalledTimes(1);
        expect(recs).toHaveLength(0);
      });

      it("silence after the wake phrase alone falls back to the spoken prompt and the recorder", async () => {
        const { hook, wakes, recs, speech } = setup({ kind: "recorder" });
        said(speech);
        await turnOn(hook);
        speech.speak.mockClear();
        await act(async () => {
          wakes[0].opts.onWake("");
          await later(450);
        });
        expect(speech.speak).toHaveBeenCalled();
        expect(recs).toHaveLength(1);
        expect(apiMock.say).not.toHaveBeenCalled();
      });
    });

    it("the wake recogniser is let go of before the recorder opens", async () => {
      const { hook, wakes, recs, speech } = setup({ kind: "recorder" });
      said(speech);
      await turnOn(hook);
      let ended = () => {};
      wakes[0].stopped = new Promise((resolve) => {
        ended = resolve;
      });
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(400);
      });
      expect(recs).toHaveLength(0); // the recogniser still holds the microphone
      await act(async () => {
        ended();
        await later(0);
      });
      expect(recs).toHaveLength(1);
    });

    it("a read-back that was understood does not open the recorder: the draft stays held, nothing is cancelled or sent", async () => {
      const { hook, wakes, recs, speech } = setup({ kind: "recorder" });
      said(speech);
      apiMock.say.mockResolvedValue(HELD);
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("");
        await later(450);
      });
      act(() => recs[0].opts.onStart());
      await act(async () => {
        recs[0].finish();
        await later(0);
      });
      await flush();
      expect(hook.result.current.phase).toBe("held");
      await act(async () => {
        await later(450);
      });
      apiMock.say.mockClear();
      await act(async () => {
        await later(900);
      });
      expect(apiMock.cancelHeld).not.toHaveBeenCalled();
      expect(apiMock.commitHeld).not.toHaveBeenCalled();
      expect(apiMock.say).not.toHaveBeenCalled();
      expect(speech.speak).not.toHaveBeenCalledWith("Okay, say it again", "en", expect.anything());
      expect(recs).toHaveLength(1);
      expect(hook.result.current.phase).toBe("held");
      expect(hook.result.current.follow).toBeNull();
    });

    it("a stop phrase heard by the wake listener cancels a held save and sends nothing", async () => {
      const { hook, wakes } = setup();
      apiMock.say.mockResolvedValue(HELD);
      apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
        await later(450);
      });
      apiMock.say.mockClear();
      await act(async () => {
        wakes.at(-1).opts.onStop();
        await later(0);
      });
      expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
      expect(apiMock.say).not.toHaveBeenCalled();
      // the same note as any stop, and the loop is idle
      expect(document.querySelector("[data-voice-stopped]")).not.toBeNull();
      expect(hook.result.current.phase).toBe("idle");
    });

    it("a stop phrase while the cancel answers 'saved' shows no 'Nothing saved' note", async () => {
      const { hook, wakes } = setup();
      apiMock.say.mockResolvedValue(HELD);
      apiMock.cancelHeld.mockResolvedValue({
        outcome: "saved",
        response: { ...HELD, held: null, receipt: { status: "saved", saved: true } },
      });
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
        await later(450);
      });
      await act(async () => {
        wakes.at(-1).opts.onStop();
        await later(0);
      });
      expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
      expect(document.querySelector("[data-voice-stopped]")).toBeNull();
    });

    it("a spoken change on a read-back that asked for a check is not saved first, even with recognition only", async () => {
      const { hook, wakes } = setup();
      apiMock.say.mockResolvedValue({
        ...HELD,
        held: { ...HELD.held, review: { required: true, reasons: ["amount"] } },
      });
      apiMock.cancelHeld.mockResolvedValue({ outcome: "cancelled", response: null });
      await turnOn(hook);
      await act(async () => {
        wakes[0].opts.onWake("Sharma ji ka fan badla 500 liye");
        await later(450);
      });
      expect(hook.result.current.phase).toBe("held");
      apiMock.say.mockClear();
      await act(async () => {
        await wakes.at(-1).opts.onEdit("parts 300");
        await later(0);
      });
      expect(apiMock.commitHeld).not.toHaveBeenCalled();
      expect(apiMock.cancelHeld).toHaveBeenCalledWith("h1");
      expect(apiMock.say).toHaveBeenCalledWith(
        expect.objectContaining({ source: "device_speech", text: "parts 300" }),
      );
    });

    it("the listener that ended by itself is replaced once a session that blocked it closes", async () => {
      const { hook, wakes, recs } = setup({ kind: "recorder" });
      await turnOn(hook);
      await act(async () => {
        hook.result.current.startListening();
        await later(0);
      });
      expect(recs).toHaveLength(1);
      const before = wakes.length;
      await act(async () => {
        wakes[0].opts.onWake(""); // the session is open: the wake goes nowhere
        await later(0);
      });
      act(() => hook.result.current.cancel());
      await act(async () => {
        await later(900);
      });
      expect(wakes.length).toBeGreaterThan(before);
    });

    it("the Ask box holds the microphone: the wake listener stands aside and comes back", async () => {
      const { hook, wakes } = setup();
      await turnOn(hook);
      expect(wakes).toHaveLength(1);
      let release;
      act(() => {
        release = holdMic();
      });
      expect(wakes[0].stop).toHaveBeenCalled();
      expect(hook.result.current.handsFree.state).toBe("busy");
      act(() => release());
      await act(async () => {
        await later(450);
      });
      expect(wakes).toHaveLength(2);
    });

    it("the first time it is switched on, one line says the browser's speech service listens; never again", async () => {
      localStorage.clear();
      const { hook } = setup();
      act(() => hook.result.current.handsFree.set(true));
      expect(hook.result.current.handsFree.disclosure).toBe(true);
      expect(localStorage.getItem("kk.hfDisclosed")).toBe("true");
      act(() => hook.result.current.handsFree.set(false));
      expect(hook.result.current.handsFree.disclosure).toBe(false);
      act(() => hook.result.current.handsFree.set(true));
      expect(hook.result.current.handsFree.disclosure).toBe(false);
    });

    it("one live region says each change of state, and the dev object has the state", async () => {
      const { hook, wakes } = setup();
      await turnOn(hook);
      act(() => wakes[0].opts.onStart());
      expect(document.querySelector("[data-hands-announce]")?.textContent).toBe(
        "Listening for “Hey KaamKosh”",
      );
      expect(window.__kkHands).toMatchObject({
        state: "listening",
        handsMode: "wake",
        dockCount: 1,
      });
      expect(typeof window.__kkHands.wakeStats).toBe("function");
    });

    it("an old speech object (no audible signal, no unlock) still works", async () => {
      const { hook, wakes } = setup();
      await turnOn(hook);
      expect(wakes).toHaveLength(1);
    });

    describe("on every screen, with or without a dock", () => {
      it("the shell keeps the listener alive across Home, Insights and Ask", async () => {
        const { wrapper, hook, wakes } = setup();
        hook.unmount();
        const view = render(<Shell key="home" page="home" />, { wrapper });
        await flush();
        await act(async () => {
          await later(450);
        });
        expect(wakes).toHaveLength(1);
        for (const page of ["insights", "ask", "my-work"]) {
          view.rerender(<Shell key={page} page={page} />);
          await act(async () => {
            await later(500);
          });
        }
        expect(wakes).toHaveLength(1); // never torn down, never re-created
        expect(wakes[0].stop).not.toHaveBeenCalled();
        view.unmount();
      });

      it("the shell leaving ends the listener", async () => {
        const { wrapper, hook, wakes } = setup();
        hook.unmount();
        const view = render(<Shell page="home" />, { wrapper });
        await flush();
        await act(async () => {
          await later(450);
        });
        view.unmount();
        expect(wakes[0].stop).toHaveBeenCalled();
      });
    });
  });

  describe("a tap turn, end to end", () => {
    afterEach(() => {
      cleanup();
      vi.useRealTimers();
    });

    it("reads back in the Hands-free card, saves on Save now, closes at 2.4 s, and Undo calls the api", async () => {
      cleanup(); // the hook tests above leave their providers mounted
      localStorage.clear(); // hands-free off: a tap turn has no hint chip
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
      });
      const starts = [];
      const recognition = {
        start(opts) {
          let resolve;
          const result = new Promise((r) => {
            resolve = r;
          });
          const handle = {
            opts,
            resolve,
            result,
            stop: vi.fn(() => resolve({ text: "x" })),
            cancel: vi.fn(),
          };
          starts.push(handle);
          return handle;
        },
      };
      const speech = {
        speak: vi.fn(),
        stopSpeaking: vi.fn(),
        isSpeaking: () => false,
        onSpeakingChange: () => () => {},
      };
      const caps = {
        pickEngine: () => "recognition",
        micPermission: async () => "granted",
        hasRecognition: () => false,
      };
      apiMock.say.mockResolvedValue(HELD);
      apiMock.commitHeld.mockResolvedValue({
        outcome: "saved",
        response: {
          ...HELD,
          card: { kind: "saved", job: { id: 7, customer: "Sharma ji" }, can_undo: true },
          receipt: { status: "saved", saved: true },
          held: null,
        },
      });
      apiMock.undo.mockResolvedValue({
        mode: { speech: "none" },
        intent: "undo",
        reply: { en: "Removed." },
        card: { kind: "done", can_undo: false },
      });
      let voice;
      render(
        <QueryClientProvider client={new QueryClient()}>
          <LanguageProvider initial="en">
            <MemoryRouter>
              <VoiceProvider engines={{ recognition }} capabilities={caps} speech={speech}>
                <VoiceTap
                  onVoice={(value) => {
                    voice = value;
                  }}
                />
                <VoiceNote />
              </VoiceProvider>
            </MemoryRouter>
          </LanguageProvider>
        </QueryClientProvider>,
      );
      await act(async () => {
        await voice.startListening();
      });
      expect(screen.queryByRole("dialog")).toBeNull(); // no card before the mic is open
      act(() => starts[0].opts.onStart());
      expect(screen.getByRole("dialog", { name: "Listening" })).toBeTruthy();
      // a tap turn shows its words as they come, and no hands-free hint
      act(() => starts[0].opts.onPartial("sharma ji ka fan"));
      expect(screen.getByText("fan", { selector: ".hfm-w" })).toBeTruthy();
      expect(screen.queryByText(/Stop listening/)).toBeNull();
      await act(async () => {
        starts[0].resolve({ text: "sharma ji ka fan badla 500 liye" });
        await vi.advanceTimersByTimeAsync(0);
      });
      const card = screen.getByRole("dialog", { name: "Listening" });
      expect(within(card).getByText(/Sharma ji, ₹500\./)).toBeTruthy();
      expect(document.querySelector("[data-voice-note]")).toBeNull();
      await act(async () => {
        fireEvent.click(within(card).getByRole("button", { name: "Save now" }));
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(apiMock.commitHeld).toHaveBeenCalled();
      // the read-back was said once; the save only plays its tone
      expect(speech.speak).toHaveBeenCalledTimes(1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2400);
      });
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      expect(apiMock.undo).toHaveBeenCalledTimes(1);
    });
  });
});
