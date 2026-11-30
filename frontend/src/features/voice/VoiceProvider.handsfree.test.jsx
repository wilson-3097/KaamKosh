import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

const HELD = {
  mode: { speech: "none" },
  intent: "update_job",
  reply: { en: "Sharma ji, ₹500." },
  card: { kind: "saved", job: { id: 7 } },
  receipt: { status: "held", saved: false },
  held: { id: "h1", line: { en: "Sharma ji, ₹500." }, commit_after_ms: 10000 },
};

const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function setup({ hasRecognition = true, permission = "granted" } = {}) {
  const wakes = [];
  const wake = {
    listen(opts) {
      const handle = { opts, stop: vi.fn() };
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
  const speech = {
    speak: vi.fn(),
    stopSpeaking: vi.fn(),
    isSpeaking: () => false,
    onSpeakingChange: () => () => {},
  };
  const caps = {
    pickEngine: () => "recognition",
    micPermission: async () => permission,
    hasRecognition: () => hasRecognition,
  };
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
  return { hook, wakes, starts, speech };
}

/** A dock on screen (a signed-in page with a mic), and let the listener open: hands-free is on by itself. */
async function turnOn(hook) {
  act(() => {
    hook.result.current.attachDock();
  });
  await act(async () => {
    await later(450);
  });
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

  it("opens no microphone on a screen with no dock (login, sign-up)", async () => {
    const { hook, wakes } = setup();
    await act(async () => {
      await later(450);
    });
    expect(hook.result.current.handsFree.on).toBe(true);
    expect(wakes).toHaveLength(0);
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
    const { hook, wakes } = setup({ permission: "prompt" });
    await turnOn(hook);
    await act(async () => {
      wakes[0].opts.onError("denied");
      await later(0);
    });
    expect(hook.result.current.handsFree).toMatchObject({ on: true, error: "denied" });
    expect(wakes).toHaveLength(1);
    act(() => {
      document.dispatchEvent(new Event("pointerdown"));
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
});
