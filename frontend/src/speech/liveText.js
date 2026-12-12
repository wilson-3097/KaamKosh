// Live words while the person speaks: the microphone's own stream, as 16 kHz PCM, goes to the server over a
// WebSocket and the server sends the words so far back. Any failure only means "no live words this turn".
// The recorder owns the stream: nothing here stops its tracks or opens a second microphone.

const TARGET_RATE = 16000;
export const FRAME_SAMPLES = 1600; // 100 ms
const KEEP_FRAMES = 30; // 3 s kept while the socket is still opening
const STOP_WAIT_MS = 1500;
const WORKLET_NAME = "kk-pcm-tap";

let source = null; // { url, getToken }

/**
 * Turn the feature on (or off with null). The live API sets it once at start.
 * @param {{ url: string, getToken: () => (string | null | Promise<string | null>) } | null} next
 */
export function setLiveTextSource(next) {
  source = next?.url ? { url: next.url, getToken: next.getToken ?? (() => null) } : null;
}

/** Whether the feature is on and this browser can do it. */
export function liveTextAvailable() {
  return Boolean(source && typeof WebSocket === "function" && audioContextClass());
}

function audioContextClass() {
  if (typeof window === "undefined") return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

/** One 16-bit little-endian PCM frame from floats in -1..1. */
export function toPcm16(samples) {
  const bytes = new ArrayBuffer(samples.length * 2);
  const view = new DataView(bytes);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, Math.round(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff), true);
  }
  return bytes;
}

/**
 * Cuts a stream of float samples at `rate` into 100 ms frames at 16 kHz (averaging when it must come down).
 * @param {number} rate the sample rate of what is pushed
 * @param {(frame: ArrayBuffer) => void} onFrame
 * @returns {{ push: (samples: Float32Array) => void, flush: () => void }}
 */
export function createFramer(rate, onFrame) {
  const step = rate / TARGET_RATE;
  let out = new Float32Array(FRAME_SAMPLES);
  let filled = 0;
  let sum = 0;
  let count = 0;
  let position = 0;
  const emit = (value) => {
    out[filled] = value;
    filled += 1;
    if (filled === FRAME_SAMPLES) {
      onFrame(toPcm16(out));
      out = new Float32Array(FRAME_SAMPLES);
      filled = 0;
    }
  };
  return {
    push(samples) {
      for (let i = 0; i < samples.length; i += 1) {
        if (step <= 1) {
          // a slower source: repeat samples up to 16 kHz
          position += 1 / step;
          while (position >= 1) {
            emit(samples[i]);
            position -= 1;
          }
          continue;
        }
        sum += samples[i];
        count += 1;
        position += 1;
        if (position >= step) {
          emit(sum / count);
          sum = 0;
          count = 0;
          position -= step;
        }
      }
    },
    // What is left (under 100 ms) goes out as a short frame.
    flush() {
      if (filled > 0) onFrame(toPcm16(out.subarray(0, filled)));
      filled = 0;
    },
  };
}

function openContext(rate = TARGET_RATE) {
  const Context = audioContextClass();
  try {
    return rate ? new Context({ sampleRate: rate }) : new Context();
  } catch {
    return new Context();
  }
}

/**
 * Listen to the microphone stream and report the words as the server hears them.
 * @param {object} options
 * @param {MediaStream} options.stream the SAME stream the recorder got from getUserMedia
 * @param {string | null} [options.lang] "hi", "en", "kn", "bn", "ta" or null (the server decides)
 * @param {(text: string, info: { final: boolean }) => void} [options.onText] the whole turn so far, on every partial, final and done
 * @param {(state: "connecting" | "live" | "off") => void} [options.onState]
 * @returns {{ stop: () => Promise<string | null>, cancel: () => void } | null} null when the feature is off or unsupported
 */
export function startLiveText({ stream, lang = null, onText, onState } = {}) {
  if (!source || !stream || !liveTextAvailable()) return null;
  const { url, getToken } = source;

  let socket = null;
  let context = null;
  const nodes = [];
  let framer = null;
  let dead = false; // cancelled, failed or closed: nothing more is sent
  let started = false; // the start message went out
  let stopping = false;
  let state = null;
  let latest = null;
  let finishStop = null;
  let stopPromise = null;
  let stopTimer = null;
  const pending = [];

  const setState = (next) => {
    if (state === next) return;
    state = next;
    try {
      onState?.(next);
    } catch {
      // the caller's problem
    }
  };

  function releaseAudio() {
    for (const node of nodes.splice(0)) {
      try {
        if (node.port) node.port.onmessage = null;
        if ("onaudioprocess" in node) node.onaudioprocess = null;
        node.disconnect?.();
      } catch {
        // already gone
      }
    }
    framer = null;
    const closing = context;
    context = null;
    try {
      closing?.close?.()?.catch?.(() => {});
    } catch {
      // already closed
    }
  }

  function closeSocket() {
    const closing = socket;
    socket = null;
    if (!closing) return;
    closing.onopen = null;
    closing.onmessage = null;
    closing.onerror = null;
    closing.onclose = null;
    try {
      closing.close();
    } catch {
      // already closed
    }
  }

  // Everything ends here: audio released, socket closed, state off, a waiting stop() answered.
  function shutdown() {
    dead = true;
    if (stopTimer !== null) clearTimeout(stopTimer);
    stopTimer = null;
    releaseAudio();
    closeSocket();
    pending.length = 0;
    setState("off");
    finishStop?.();
  }

  function sendFrame(frame) {
    if (dead || stopping) return;
    if (!started || socket?.readyState !== 1) {
      pending.push(frame);
      if (pending.length > KEEP_FRAMES) pending.shift();
      return;
    }
    try {
      socket.send(frame);
    } catch {
      shutdown();
    }
  }

  function flushPending() {
    while (pending.length && !dead && socket?.readyState === 1) {
      try {
        socket.send(pending.shift());
      } catch {
        shutdown();
        return;
      }
    }
  }

  function show(text, final) {
    if (typeof text !== "string") return;
    latest = text;
    try {
      onText?.(text, { final });
    } catch {
      // the caller's problem
    }
  }

  function onMessage(event) {
    if (dead || typeof event.data !== "string") return;
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    if (message?.type === "ready") setState("live");
    else if (message?.type === "partial") show(message.text, false);
    else if (message?.type === "final") show(message.text, true);
    else if (message?.type === "done") {
      show(message.text, true);
      shutdown();
    } else if (message?.type === "error") shutdown();
  }

  async function onOpen() {
    if (dead) return;
    try {
      const token = await getToken();
      if (dead || !socket) return;
      socket.send(JSON.stringify({ type: "start", token, lang: lang ?? null }));
      started = true;
      flushPending();
    } catch {
      shutdown();
    }
  }

  function tap() {
    context = openContext();
    let input;
    try {
      input = context.createMediaStreamSource(stream);
    } catch {
      // Firefox: the stream's rate must match a fixed-rate context. Use the default rate and resample.
      try {
        context.close?.()?.catch?.(() => {});
      } catch {
        // already closed
      }
      context = openContext(0);
      input = context.createMediaStreamSource(stream);
    }
    context.resume?.()?.catch?.(() => {});
    framer = createFramer(context.sampleRate || TARGET_RATE, sendFrame);
    const silence = context.createGain();
    silence.gain.value = 0;
    silence.connect(context.destination);
    nodes.push(input, silence);
    const feed = (samples) => {
      if (!dead && !stopping) framer?.push(samples);
    };
    const tapWithScriptProcessor = () => {
      const processor = context.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (event) =>
        feed(new Float32Array(event.inputBuffer.getChannelData(0)));
      nodes.push(processor);
      input.connect(processor);
      processor.connect(silence);
    };
    if (context.audioWorklet && typeof AudioWorkletNode === "function") {
      const mine = context;
      mine.audioWorklet
        .addModule(new URL("./pcmWorklet.js?no-inline", import.meta.url).href)
        .then(() => {
          if (dead || context !== mine) return;
          const node = new AudioWorkletNode(mine, WORKLET_NAME, {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [1],
          });
          node.port.onmessage = (event) => feed(event.data);
          nodes.push(node);
          input.connect(node);
          node.connect(silence);
        })
        .catch(() => {
          if (dead || context !== mine) return;
          try {
            tapWithScriptProcessor();
          } catch {
            shutdown();
          }
        });
    } else {
      tapWithScriptProcessor();
    }
  }

  try {
    setState("connecting");
    socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    socket.onopen = onOpen;
    socket.onmessage = onMessage;
    socket.onerror = () => shutdown();
    socket.onclose = () => shutdown();
    tap();
  } catch {
    shutdown();
    return null;
  }

  return {
    /** Ends the turn: the whole text from the server, or the latest text after 1.5 s. Never rejects. */
    stop() {
      if (dead) return Promise.resolve(latest);
      if (stopPromise) return stopPromise;
      stopPromise = new Promise((resolve) => {
        finishStop = () => resolve(latest);
        try {
          framer?.flush();
          stopping = true;
          if (started && socket?.readyState === 1) {
            socket.send(JSON.stringify({ type: "stop" }));
            stopTimer = setTimeout(shutdown, STOP_WAIT_MS);
          } else {
            shutdown();
          }
          // The audio stops now: the turn is over.
          releaseAudio();
        } catch {
          shutdown();
        }
      });
      return stopPromise;
    },
    /** Closes at once. */
    cancel() {
      shutdown();
    },
  };
}
