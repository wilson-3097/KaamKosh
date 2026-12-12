// The mock adapter: answers the seam's calls in the browser, for tests and for a dev server
// started with VITE_API=mock (a build also needs VITE_ALLOW_MOCK_BUILD=true: see ../index.js).
// The real API is behind ../live/index.js.

import { apiError } from "../errors.js";
import {
  finishSay,
  normalizeBill,
  normalizeBrief,
  normalizeHeld,
  normalizeHints,
  normalizeJobDetail,
  normalizeJobs,
  normalizeToday,
  normalizeWords,
} from "../live/normalize.js";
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

// The mock answers in the shape the live adapter hands the screens: the same normalisers run
// over its answers, so the two cannot drift apart.
const SAYING = new Set([
  "say",
  "undo",
  "editJob",
  "addCost",
  "editCost",
  "removeCost",
  "editContact",
  "removeJob",
  "removeJobs",
  "assignJob",
  "confirmAll",
  "confirmJob",
  "markPaid",
  "decide",
]);
const SHAPED = {
  jobs: normalizeJobs,
  job: normalizeJobDetail,
  hints: normalizeHints,
  brief: normalizeBrief,
  today: normalizeToday,
  words: normalizeWords,
  bill: normalizeBill,
  commitHeld: (answer) => normalizeHeld(answer, { call: "commit" }),
  cancelHeld: (answer) => normalizeHeld(answer, { call: "cancel" }),
};

function shaped(name, result) {
  if (result === null || result === undefined) return result;
  if (SAYING.has(name)) return finishSay(result);
  return SHAPED[name] ? SHAPED[name](result) : result;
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
  const result = shaped(name, handle(name, request));
  // A copy, as if it had crossed the wire: callers can never reach into the stored world.
  return result === null || result === undefined ? null : JSON.parse(JSON.stringify(result));
}

/**
 * `window.kkMockReset()`: no reset button on any screen (rule 6), so from the console, then
 * reload the page. The seam calls this only when the mock is what answers: on the live API
 * there is no mock data to seed.
 */
export function installMockReset() {
  if (typeof window === "undefined") return;
  window.kkMockReset = () => {
    resetMock({ keepSessions: true });
    return "KaamKosh mock data was seeded again. Reload the page.";
  };
}
