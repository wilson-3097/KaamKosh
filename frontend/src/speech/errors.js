/**
 * An engine failure with a code the voice loop understands:
 * "denied" (the mic is blocked), "not_heard" (nothing was said), "network", "failed", "cancelled".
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
