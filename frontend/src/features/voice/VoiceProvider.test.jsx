import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({ say: vi.fn(), undo: vi.fn() }));
const setMode = vi.hoisted(() => vi.fn());
vi.mock("@/api", () => ({ api: apiMock }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ me: { mode: { speech: "none" } }, setMode }),
}));

import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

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

function setup(permission = "granted") {
  const engine = fakeEngine();
  const speech = {
    speak: vi.fn(),
    stopSpeaking: vi.fn(),
    isSpeaking: () => false,
    onSpeakingChange: () => () => {},
  };
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const caps = { pickEngine: () => "recognition", micPermission: async () => permission };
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
  return { hook, engine, speech, invalidate };
}

describe("VoiceProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("speaks a sentence end to end", async () => {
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
    expect(invalidate).toHaveBeenCalledTimes(4);
    expect(speech.speak).toHaveBeenCalledWith("Saved", "en");
    act(() => hook.result.current.dismiss());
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
});
