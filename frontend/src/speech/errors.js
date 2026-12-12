/**
 * An engine failure with a code the voice loop understands:
 * "denied" (the mic is blocked), "unsupported" (no speech service here), "not_heard" (nothing was said), "network", "failed", "cancelled".
 */
export class SpeechError extends Error {
  constructor(code) {
    super(code);
    this.name = "SpeechError";
    this.code = code;
  }
}

/**
 * A promise settled from outside, once. A rejection nobody listens to is not reported as unhandled.
 * @returns {{ promise: Promise<unknown>, resolve: (value: unknown) => void, reject: (error: unknown) => void, settled: () => boolean }}
 */
export function deferred() {
  let resolve;
  let reject;
  let done = false;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  promise.catch(() => {});
  return {
    promise,
    resolve(value) {
      done = true;
      resolve(value);
    },
    reject(error) {
      done = true;
      reject(error);
    },
    settled: () => done,
  };
}

/**
 * What "service-not-allowed" means: on iOS third-party browsers (and iOS WebKit) it is permanent, so "unsupported";
 * anywhere else (desktop Chrome, say) it is a refusal that a retry can fix, so "denied".
 * @returns {"unsupported" | "denied"}
 */
export function serviceNotAllowedCode() {
  const ua = typeof navigator === "undefined" ? "" : (navigator.userAgent ?? "");
  // iPadOS Safari reports a Mac user agent; only a touch screen tells it from a real Mac.
  const ipad = /Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
  return ipad || /CriOS|FxiOS|EdgiOS|iPhone|iPad|iPod/.test(ua) ? "unsupported" : "denied";
}
