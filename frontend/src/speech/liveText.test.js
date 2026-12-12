import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFramer,
  FRAME_SAMPLES,
  liveTextAvailable,
  setLiveTextSource,
  startLiveText,
  toPcm16,
} from "./liveText.js";

let sockets;
let contexts;

class FakeSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.closed = false;
    sockets.push(this);
  }
  send(data) {
    this.sent.push(data);
  }
  close() {
    this.closed = true;
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  say(message) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

// No audioWorklet: the ScriptProcessor path.
class FakeContext {
  constructor(options) {
    this.requested = options?.sampleRate;
    this.sampleRate = FakeContext.rate ?? options?.sampleRate ?? 48000;
    this.closed = false;
    this.destination = {};
    this.processor = null;
    contexts.push(this);
  }
  resume() {
    return Promise.resolve();
  }
  close() {
    this.closed = true;
    return Promise.resolve();
  }
  createMediaStreamSource() {
    if (FakeContext.strict && this.requested) throw new Error("sample rate mismatch");
    return { connect() {}, disconnect() {} };
  }
  createGain() {
    return { gain: { value: 1 }, connect() {}, disconnect() {} };
  }
  createScriptProcessor() {
    this.processor = { connect() {}, disconnect() {}, onaudioprocess: null };
    return this.processor;
  }
  hear(samples) {
    this.processor.onaudioprocess({ inputBuffer: { getChannelData: () => samples } });
  }
}

const stream = { getTracks: () => [{ stop: vi.fn() }] };
const tick = () => vi.advanceTimersByTimeAsync(0);
const start = (extra = {}) =>
  startLiveText({ stream, lang: "hi", onText: vi.fn(), onState: vi.fn(), ...extra });
// 100 ms of sound at the context's rate
const hundredMs = (context, level = 0.5) => new Float32Array(context.sampleRate / 10).fill(level);

beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  contexts = [];
  FakeContext.rate = undefined;
  FakeContext.strict = false;
  vi.stubGlobal("WebSocket", FakeSocket);
  window.AudioContext = FakeContext;
  setLiveTextSource({ url: "wss://x.test/api/stt/stream", getToken: () => "tok-9" });
});

afterEach(() => {
  setLiveTextSource(null);
  delete window.AudioContext;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("liveText: off and on", () => {
  it("is off until a source is set, and gives null", () => {
    setLiveTextSource(null);
    expect(liveTextAvailable()).toBe(false);
    expect(start()).toBeNull();
    expect(sockets).toHaveLength(0);
  });

  it("is null without a WebSocket or an AudioContext", () => {
    vi.stubGlobal("WebSocket", undefined);
    expect(start()).toBeNull();
    vi.stubGlobal("WebSocket", FakeSocket);
    delete window.AudioContext;
    expect(start()).toBeNull();
  });
});

describe("liveText: the socket", () => {
  it("sends the start message with token and lang; the URL has no token", async () => {
    const onState = vi.fn();
    start({ onState });
    expect(sockets[0].url).toBe("wss://x.test/api/stt/stream");
    expect(sockets[0].url).not.toContain("tok-9");
    expect(onState).toHaveBeenLastCalledWith("connecting");
    sockets[0].open();
    await tick();
    expect(JSON.parse(sockets[0].sent[0])).toEqual({ type: "start", token: "tok-9", lang: "hi" });
    sockets[0].say({ type: "ready" });
    expect(onState).toHaveBeenLastCalledWith("live");
  });

  it("sends lang null when none is given, and waits for an async token", async () => {
    setLiveTextSource({ url: "ws://x/api/stt/stream", getToken: async () => "t2" });
    start({ lang: undefined });
    sockets[0].open();
    await tick();
    expect(JSON.parse(sockets[0].sent[0])).toEqual({ type: "start", token: "t2", lang: null });
  });

  it("keeps frames from before the socket opened and sends them in order, after start", async () => {
    start();
    const context = contexts[0];
    context.hear(hundredMs(context, 0.1));
    context.hear(hundredMs(context, 0.2));
    expect(sockets[0].sent).toHaveLength(0);
    sockets[0].open();
    await tick();
    context.hear(hundredMs(context, 0.3));
    const [startMessage, a, b, c] = sockets[0].sent;
    expect(JSON.parse(startMessage).type).toBe("start");
    const first = (frame) => new DataView(frame).getInt16(0, true);
    expect(a.byteLength).toBe(3200);
    expect(first(a)).toBeLessThan(first(b));
    expect(first(b)).toBeLessThan(first(c));
  });

  it("keeps at most 3 s before the socket opens", async () => {
    start();
    const context = contexts[0];
    for (let i = 0; i < 40; i += 1) context.hear(hundredMs(context, i / 100));
    sockets[0].open();
    await tick();
    expect(sockets[0].sent).toHaveLength(1 + 30);
  });

  it("asks for a 16 kHz context and resamples when the browser gives another rate", () => {
    FakeContext.rate = 48000;
    start();
    const context = contexts[0];
    expect(context.requested).toBe(16000);
    context.hear(hundredMs(context)); // 4800 samples at 48 kHz
    sockets[0].open();
    return tick().then(() => {
      // 4800 samples at 48 kHz are exactly 1600 at 16 kHz: one frame of 3200 bytes
      expect(sockets[0].sent[1].byteLength).toBe(3200);
    });
  });

  it("falls back to a default-rate context and resamples when the stream's rate is refused (Firefox)", () => {
    FakeContext.strict = true;
    FakeContext.rate = 48000;
    const handle = start();
    expect(handle).not.toBeNull();
    expect(contexts).toHaveLength(2);
    expect(contexts[0].closed).toBe(true);
    expect(contexts[1].requested).toBeUndefined();
    contexts[1].hear(hundredMs(contexts[1]));
    sockets[0].open();
    return tick().then(() => expect(sockets[0].sent[1].byteLength).toBe(3200));
  });

  it("passes partial, final and done texts to onText", async () => {
    const onText = vi.fn();
    start({ onText });
    sockets[0].open();
    await tick();
    sockets[0].say({ type: "ready" });
    sockets[0].say({ type: "partial", text: "Sharma ji" });
    sockets[0].say({ type: "final", text: "Sharma ji ka fan" });
    expect(onText.mock.calls).toEqual([
      ["Sharma ji", { final: false }],
      ["Sharma ji ka fan", { final: true }],
    ]);
  });
});

describe("liveText: stop, errors, cancel", () => {
  it("stop sends {type:stop} and resolves with the done text, then closes everything", async () => {
    const onState = vi.fn();
    const onText = vi.fn();
    const live = start({ onState, onText });
    sockets[0].open();
    await tick();
    sockets[0].say({ type: "ready" });
    sockets[0].say({ type: "partial", text: "fan" });
    const done = live.stop();
    expect(JSON.parse(sockets[0].sent.at(-1))).toEqual({ type: "stop" });
    sockets[0].say({ type: "done", text: "fan badla" });
    expect(await done).toBe("fan badla");
    expect(onText).toHaveBeenLastCalledWith("fan badla", { final: true });
    expect(sockets[0].closed).toBe(true);
    expect(contexts[0].closed).toBe(true);
    expect(onState).toHaveBeenLastCalledWith("off");
  });

  it("stop gives the latest text after 1.5 s when done never comes", async () => {
    const live = start();
    sockets[0].open();
    await tick();
    sockets[0].say({ type: "partial", text: "fan badla" });
    const done = live.stop();
    await vi.advanceTimersByTimeAsync(1400);
    let result = "pending";
    done.then((text) => {
      result = text;
    });
    await tick();
    expect(result).toBe("pending");
    await vi.advanceTimersByTimeAsync(200);
    expect(await done).toBe("fan badla");
    expect(sockets[0].closed).toBe(true);
  });

  it("stop sends no audio after it, and gives the done text even when empty", async () => {
    const live = start();
    sockets[0].open();
    await tick();
    const done = live.stop();
    const sentBefore = sockets[0].sent.length;
    contexts[0].processor?.onaudioprocess?.({
      inputBuffer: { getChannelData: () => hundredMs(contexts[0]) },
    });
    expect(sockets[0].sent).toHaveLength(sentBefore);
    sockets[0].say({ type: "done", text: "" });
    expect(await done).toBe("");
  });

  it("a server error turns it off without throwing, and releases the audio", async () => {
    const onState = vi.fn();
    start({ onState });
    sockets[0].open();
    await tick();
    expect(() => sockets[0].say({ type: "error", code: "slow_down" })).not.toThrow();
    expect(onState).toHaveBeenLastCalledWith("off");
    expect(contexts[0].closed).toBe(true);
    expect(sockets[0].closed).toBe(true);
  });

  it("a socket error or an unexpected close turns it off; the stream's tracks are never stopped", async () => {
    const track = { stop: vi.fn() };
    const onState = vi.fn();
    start({ stream: { getTracks: () => [track] }, onState });
    sockets[0].open();
    await tick();
    sockets[0].onerror?.();
    expect(onState).toHaveBeenLastCalledWith("off");
    expect(track.stop).not.toHaveBeenCalled();
  });

  it("a getToken that throws turns it off", async () => {
    setLiveTextSource({
      url: "ws://x",
      getToken: () => {
        throw new Error("no token");
      },
    });
    const onState = vi.fn();
    start({ onState });
    sockets[0].open();
    await tick();
    expect(onState).toHaveBeenLastCalledWith("off");
    expect(sockets[0].sent).toHaveLength(0);
  });

  it("cancel closes at once and nothing is sent after it", async () => {
    const onText = vi.fn();
    const live = start({ onText });
    sockets[0].open();
    await tick();
    const context = contexts[0];
    const sentBefore = sockets[0].sent.length;
    live.cancel();
    expect(sockets[0].closed).toBe(true);
    expect(context.closed).toBe(true);
    context.processor.onaudioprocess?.({
      inputBuffer: { getChannelData: () => hundredMs(context) },
    });
    sockets[0].say({ type: "partial", text: "late" });
    expect(sockets[0].sent).toHaveLength(sentBefore);
    expect(onText).not.toHaveBeenCalled();
  });

  it("a WebSocket that throws on construction gives null", () => {
    vi.stubGlobal(
      "WebSocket",
      class {
        constructor() {
          throw new Error("blocked");
        }
      },
    );
    expect(start()).toBeNull();
  });
});

describe("liveText: audio helpers", () => {
  it("converts floats to little-endian 16-bit", () => {
    const view = new DataView(toPcm16(new Float32Array([0, 1, -1, 2])));
    expect([0, 2, 4, 6].map((at) => view.getInt16(at, true))).toEqual([0, 32767, -32768, 32767]);
    expect(new Uint8Array(toPcm16(new Float32Array([1])))).toEqual(new Uint8Array([0xff, 0x7f]));
  });

  it("cuts 100 ms frames at 16 kHz, from 16 kHz, 44.1 kHz and 48 kHz", () => {
    for (const rate of [16000, 44100, 48000]) {
      const frames = [];
      const framer = createFramer(rate, (frame) => frames.push(frame));
      framer.push(new Float32Array(rate).fill(0.25)); // one second
      expect(frames.length).toBeGreaterThanOrEqual(9);
      expect(frames.length).toBeLessThanOrEqual(10);
      for (const frame of frames) expect(frame.byteLength).toBe(FRAME_SAMPLES * 2);
    }
  });

  it("flush sends the short tail", () => {
    const frames = [];
    const framer = createFramer(16000, (frame) => frames.push(frame));
    framer.push(new Float32Array(500));
    framer.flush();
    expect(frames.map((frame) => frame.byteLength)).toEqual([1000]);
  });
});

describe("liveText: the AudioWorklet path", () => {
  it("loads the real worklet file and feeds its blocks to the socket; falls back when it cannot load", async () => {
    const nodes = [];
    class FakeNode {
      constructor() {
        this.port = {};
        nodes.push(this);
      }
      connect() {}
      disconnect() {}
    }
    vi.stubGlobal("AudioWorkletNode", FakeNode);
    const urls = [];
    const workletContext = class extends FakeContext {
      constructor(o) {
        super(o);
        this.audioWorklet = {
          addModule: (url) => {
            urls.push(url);
            return Promise.resolve();
          },
        };
      }
    };
    window.AudioContext = workletContext;
    start();
    await tick();
    expect(urls[0]).toMatch(/pcmWorklet\.js/);
    nodes[0].port.onmessage({ data: new Float32Array(16000 / 10).fill(0.5) });
    sockets[0].open();
    await tick();
    expect(sockets[0].sent[1].byteLength).toBe(3200);

    // addModule fails: the ScriptProcessor takes over
    window.AudioContext = class extends workletContext {
      constructor(o) {
        super(o);
        this.audioWorklet = { addModule: () => Promise.reject(new Error("blocked")) };
      }
    };
    start();
    await tick();
    expect(contexts.at(-1).processor).not.toBeNull();
  });
});
