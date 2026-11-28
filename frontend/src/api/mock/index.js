// The mock adapter: the seam calls this where it will later call the real API over HTTP.

import { apiError } from "../errors.js";
import { handle } from "./handlers.js";
import { resetMock } from "./store.js";

export { resetMock, setMockNow } from "./store.js";

const isTest = import.meta.env?.MODE === "test";
let delayRange = isTest ? [0, 0] : [350, 800];

/** How long the mock waits before it answers: a number of ms, a `[min, max]` pair, or 0 for none. */
export function setMockDelay(value) {
  const [min, max] = Array.isArray(value) ? value : [value, value];
  delayRange = [Math.max(0, Number(min) || 0), Math.max(0, Number(max) || 0)];
}

function wait() {
  const [min, max] = delayRange;
  const ms = min + Math.random() * Math.max(0, max - min);
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;

/**
 * @param {string} name the call (`api.<name>`)
 * @param {{ token: string|null, args: unknown[], clientId?: string }} request
 */
export async function mockAdapter(name, request) {
  if (offline()) throw apiError("network");
  await wait();
  if (offline()) throw apiError("network");
  const result = handle(name, request);
  // A copy, as if it had crossed the wire: callers can never reach into the stored world.
  return result === null || result === undefined ? null : JSON.parse(JSON.stringify(result));
}

if (typeof window !== "undefined") {
  // No reset button on any screen (rule 6): from the console, then reload the page.
  window.kkMockReset = () => {
    resetMock({ keepSessions: true });
    return "KaamKosh mock data was seeded again. Reload the page.";
  };
}
