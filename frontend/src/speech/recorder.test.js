import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { quietLevel, speechLevel, start } from "./recorder.js";

// The page's shared context: none by default (each test makes its own), one in the test that reuses it.
let shared = null;
vi.mock("@/speech/earcon.ts", () => ({ sharedAudioContext: () => shared }));

// What the fake room sounds like now, on the meter's scale (level = rms x 4).
let room = 0;
let made;
let contexts;
let tracks;
let hangStop;
let edge;

class FakeRecorder {
  constructor(stream, options) {
    this.stream = stream;
    this.options = options;
    this.state = "inactive";
    this.mimeType = "audio/webm";
    made.push(this);
  }
  start(timeslice) {
    this.timeslice = timeslice;
    this.state = "recording";
  }
  stop() {
    if (this.state === "inactive") throw new Error("inactive");
    this.state = "inactive";
    if (hangStop) return;
    this.ondataavailable?.({ data: new Blob(["abc"]) });
    this.onstop?.();
  }
}

class FakeContext {
  static state = "running";
  constructor() {
    this.state = FakeContext.state;
    this.closed = false;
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
    return { connect() {} };
  }
  createAnalyser() {
    return {
      fftSize: 0,
      getByteTimeDomainData(array) {
        const amp = Math.min(0.5, room / 4);
        for (let i = 0; i < array.length; i += 1) {
          array[i] = Math.round(128 + (i % 2 ? amp : -amp) * 128);
        }
        if (edge) array[0] = 255;
      },
    };
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  room = 0.01;
  made = [];
  contexts = [];
  hangStop = false;
  edge = false;
  shared = null;
  FakeContext.state = "running";
  tracks = [{ stop: vi.fn() }];
  window.MediaRecorder = FakeRecorder;
  window.MediaRecorder.isTypeSupported = () => true;
  window.AudioContext = FakeContext;
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn(async () => ({ getTracks: () => tracks })) },
  });
});

afterEach(() => {
  vi.useRealTimers();
  delete window.MediaRecorder;
  delete window.AudioContext;
});

const run = (ms) => vi.advanceTimersByTimeAsync(ms);

describe("recorder: when a turn ends", () => {
  it("stops 2 s after speech and says it was heard", async () => {
    const listening = start();
    await run(500); // the room is measured
    room = 0.4;
    await run(600);
    room = 0.01;
    await run(1800);
    expect(made[0].state).toBe("recording");
    await run(400);
    const clip = await listening.result;
    expect(clip.heard).toBe(true);
    expect(clip.clipped).toBe(false);
    expect(clip.filename).toBe("speech.webm");
    expect(clip.durationMs).toBeGreaterThan(2500);
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(contexts[0].closed).toBe(true);
  });

  it("measures on the page's shared (tap-unlocked) context and leaves it open", async () => {
    shared = new FakeContext();
    const listening = start();
    await run(500);
    room = 0.4;
    await run(600);
    room = 0.01;
    await run(2500);
    await listening.result;
    expect(contexts).toEqual([shared]);
    expect(shared.closed).toBe(false);
  });

  it("counts a quiet voice that is above the floor", async () => {
    room = 0.02;
    const listening = start();
    await run(500);
    expect(0.09).toBeGreaterThan(speechLevel(0.02));
    room = 0.09;
    await run(500);
    room = 0.02;
    await run(2300);
    expect((await listening.result).heard).toBe(true);
  });

  it("still ends in a steady noisy room", async () => {
    room = 0.15;
    const listening = start();
    await run(500);
    room = 0.6;
    await run(500);
    room = 0.15;
    expect(0.15).toBeLessThan(quietLevel(0.15));
    await run(2300);
    expect((await listening.result).heard).toBe(true);
  });

  it("a gated tick from a noise suppressor does not collapse the floor", async () => {
    room = 0.15;
    const listening = start();
    await run(500);
    for (const gap of [500, 500]) {
      await run(gap);
      room = 0;
      await run(40);
      room = 0.15;
    }
    await run(7000);
    await expect(listening.result).rejects.toMatchObject({ code: "not_heard" });
  });

  it("a steady room with gated ticks still ends after speech", async () => {
    room = 0.15;
    const listening = start();
    await run(500);
    room = 0;
    await run(40);
    room = 0.15;
    await run(500);
    room = 0.7;
    await run(500);
    room = 0.15;
    await run(2300);
    expect((await listening.result).heard).toBe(true);
  });

  it("a context that stays suspended says nothing: the clip counts as heard, and 7 s is not 'not heard'", async () => {
    FakeContext.state = "suspended";
    const listening = start();
    await run(7500);
    expect(made[0].state).toBe("recording");
    const pending = listening.stop();
    await run(10);
    made[0].ondataavailable({ data: new Blob(["a"]) });
    expect((await pending).heard).toBe(true);
  });

  it("asks the recorder for chunks every second, so the watchdog has data", async () => {
    start();
    await run(100);
    expect(made[0].timeslice).toBe(1000);
  });

  it("a steady noisy room alone is not speech", async () => {
    room = 0.15;
    const listening = start();
    await run(7300);
    await expect(listening.result).rejects.toMatchObject({ code: "not_heard" });
  });

  it("ends as not heard at 7 s when nobody spoke, and lets go of the microphone", async () => {
    const listening = start();
    await run(6500);
    expect(made[0].state).toBe("recording");
    await run(800);
    await expect(listening.result).rejects.toMatchObject({ code: "not_heard" });
    expect(tracks[0].stop).toHaveBeenCalled();
  });

  it("does not end an autoStop:false recording", async () => {
    const listening = start({ autoStop: false });
    await run(20000);
    expect(made[0].state).toBe("recording");
    const clip = await listening.stop();
    expect(clip.blob.size).toBeGreaterThan(0);
  });

  it("flags a clipped clip", async () => {
    edge = true;
    const listening = start();
    await run(500);
    const clip = await listening.stop();
    expect(clip.clipped).toBe(true);
  });
});

describe("recorder: stopping and cancelling", () => {
  it("builds the clip from the chunks if stop never delivers (2 s watchdog)", async () => {
    const listening = start();
    await run(100);
    made[0].ondataavailable({ data: new Blob(["xyz"]) });
    hangStop = true;
    const pending = listening.stop();
    await run(1900);
    expect(tracks[0].stop).not.toHaveBeenCalled();
    await run(200);
    const clip = await pending;
    expect(clip.blob.size).toBe(3);
    expect(tracks[0].stop).toHaveBeenCalled();
  });

  it("fails cleanly if stop never delivers and there is nothing recorded", async () => {
    const listening = start();
    await run(100);
    hangStop = true;
    const pending = listening.stop();
    await run(2100);
    await expect(pending).rejects.toMatchObject({ code: "failed" });
    expect(tracks[0].stop).toHaveBeenCalled();
  });

  it("cancel before the stream arrives rejects as cancelled and releases the stream", async () => {
    let give;
    navigator.mediaDevices.getUserMedia = vi.fn(
      () =>
        new Promise((resolve) => {
          give = () => resolve({ getTracks: () => tracks });
        }),
    );
    const onStream = vi.fn();
    const onStart = vi.fn();
    const listening = start({ onStream, onStart });
    listening.cancel();
    give();
    await expect(listening.result).rejects.toMatchObject({ code: "cancelled" });
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(onStream).not.toHaveBeenCalled();
    expect(onStart).not.toHaveBeenCalled();
    expect(made).toHaveLength(0);
  });

  it("cancel while recording rejects as cancelled", async () => {
    const listening = start();
    await run(100);
    listening.cancel();
    await expect(listening.result).rejects.toMatchObject({ code: "cancelled" });
    expect(tracks[0].stop).toHaveBeenCalled();
  });

  it("calls onStream once, with the same stream the recorder uses, after onStart", async () => {
    const order = [];
    const onStream = vi.fn(() => order.push("stream"));
    const listening = start({ onStart: () => order.push("start"), onStream });
    await run(100);
    expect(onStream).toHaveBeenCalledTimes(1);
    expect(onStream.mock.calls[0][0]).toBe(made[0].stream);
    expect(order).toEqual(["start", "stream"]);
    await run(3000);
    expect(onStream).toHaveBeenCalledTimes(1);
    listening.cancel();
    await listening.result.catch(() => {});
  });

  it("a throwing onStream does not stop the recording", async () => {
    const listening = start({
      onStream: () => {
        throw new Error("boom");
      },
    });
    await run(100);
    expect(made[0].state).toBe("recording");
    const clip = await listening.stop();
    expect(clip.blob.size).toBeGreaterThan(0);
  });

  it("keeps reporting the level for the meter on its 0..1 scale", async () => {
    const levels = [];
    const listening = start({ onLevel: (level) => levels.push(level) });
    await run(200);
    room = 5;
    await run(200);
    expect(Math.max(...levels)).toBeLessThanOrEqual(1);
    expect(Math.max(...levels)).toBeGreaterThan(0.4);
    listening.cancel();
    await listening.result.catch(() => {});
  });
});
