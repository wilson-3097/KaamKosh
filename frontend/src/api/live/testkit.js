// Shared by the live adapter's tests: a fetch that answers from a list, and real-shaped samples
// (taken from docs/architecture/api_completion.md).

import { vi } from "vitest";

/** A fetch Response-like answer. `body`: an object (sent as JSON), a string (sent as is) or null. */
export function answer(status, body = null, headers = {}) {
  const text = body === null ? "" : typeof body === "string" ? body : JSON.stringify(body);
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (name) => lower[name.toLowerCase()] ?? null },
    text: async () => text,
    blob: async () => new Blob([text], { type: "application/pdf" }),
    json: async () => JSON.parse(text),
  };
}

/**
 * Replace globalThis.fetch. Each call takes the next answer of `answers` (the last one repeats);
 * an answer that is an Error is thrown, as fetch does when there is no network.
 * Returns the mock: `stub.mock.calls[i]` is `[path, init]`.
 */
export function stubFetch(...answers) {
  let index = 0;
  const stub = vi.fn(async () => {
    const next = answers[Math.min(index, answers.length - 1)];
    index += 1;
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal("fetch", stub);
  return stub;
}

/** The fields of a FormData body as a plain object. */
export const fieldsOf = (form) => Object.fromEntries(form.entries());

export const MODE = { speech: "none", nlu: "rules", limited: false };
export const FEATURES = [
  "new_job",
  "correct",
  "manager",
  "refresh",
  "money",
  "cost_request",
  "hands_free",
  "my_work",
  "signup",
  "hisaab",
  "chat",
];

export const JOB = {
  id: 37,
  number: 141,
  customer: "Sharma ji",
  customer_hi: "शर्मा जी",
  vehicle: "Swift",
  vehicle_hi: "स्विफ्ट",
  plate_last4: "1234",
  place: null,
  place_hi: null,
  status: "new",
  total: 0,
  payment: null,
  due: "2026-11-29",
  is_repeat: true,
  assignee: "Raju",
  assignee_hi: "राजू",
  overdue: false,
  confirmed: false,
  confirmed_by: null,
  confirmed_by_hi: null,
  confirmed_at: null,
  completed_at: null,
  at: "2026-11-27T17:03:29.813Z",
  work: { hi: "ब्रेक से आवाज़ आ रही है", en: "Noise from the brakes" },
};

export const LOGIN_RAJU = {
  user: {
    id: 3,
    name: "Raju",
    name_hi: "राजू",
    role: "technician",
    shop_name: "Meena Service Centre",
  },
  shop: { id: 2, name: "Meena Service Centre", kind: "team", team_code: null },
  mode: MODE,
  features: FEATURES,
  token: "9qIWMLRfNEEHi6T5_A_rZ-wqyJ-LbUmFJVWa06TSGQk",
};

export const LOGIN_SONU = {
  user: { id: 26, name: "Sonu", name_hi: "Sonu", role: "solo", shop_name: "Sonu" },
  shop: { id: 11, name: "Sonu", kind: "solo", team_code: null },
  mode: MODE,
  features: FEATURES,
  token: "ElBRYk0O",
};

export const TIMELINE_ITEM = {
  id: 183,
  author: "Raju",
  author_hi: "राजू",
  at: "2026-11-27T18:16:50.371Z",
  transcript: "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
  transcript_t: {
    hi: "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।",
    en: "Sharma ji's Swift: fitted new brake pads, 1,500 rupees, car handed over.",
  },
  diagnosis: null,
  work_done: "naye brake pad laga diye",
  work_done_t: { hi: "नए ब्रेक पैड लगाए", en: "Fitted new brake pads" },
  diagnosis_t: null,
  needs: null,
  needs_t: null,
  amount: 1200,
  amount_kind: "charged",
  payment: null,
  status: "completed",
  deleted_by: null,
  deleted_by_hi: null,
  deleted_at: null,
  decision: null,
  reason: null,
  decided_by: null,
  decided_by_hi: null,
  decided_at: null,
  kind: "update",
  text: {
    hi: "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।",
    en: "Sharma ji's Swift: fitted new brake pads, 1,500 rupees, car handed over.",
  },
  work: { hi: "नए ब्रेक पैड लगाए", en: "Fitted new brake pads" },
  old_amount: 1500,
  changed_by: "Raju",
  changed_by_hi: "राजू",
};

export const SAVED = {
  mode: MODE,
  transcript: "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
  intent: "update_job",
  reply: {
    hi: "शर्मा जी, स्विफ्ट: नए ब्रेक पैड लगाए, 1500 रुपये, पूरा। सेव हो गया।",
    en: "Saved on job 141 (Sharma ji, Swift): work done, ₹1500 charged, completed.",
  },
  card: {
    kind: "saved",
    is_new: false,
    job: { ...JOB, status: "completed", total: 1500 },
    changes: [
      { field: "work_done", value: "naye brake pad laga diye" },
      { field: "amount", value: 1500 },
      { field: "amount_kind", value: "charged" },
      { field: "status", value: "completed" },
    ],
    line: { hi: "नए ब्रेक पैड लगाए", en: "Fitted new brake pads" },
    note: null,
    old_amount: null,
    can_undo: true,
  },
  ms: { stt: 0, nlu: 0, total: 18 },
};

export const OPEN_CHAT = {
  mode: MODE,
  transcript: "Is mahine kitna kamaya?",
  intent: "ask_hisaab",
  reply: { hi: "जवाब चैट में दे रहे हैं।", en: "Answering in the chat." },
  card: { kind: "open_chat", text: "Is mahine kitna kamaya?" },
  ms: { stt: 0, nlu: 0, total: 6 },
};

export const ASK = {
  transcript: "Is mahine kitna kamaya?",
  reply: {
    hi: "नवंबर में ₹6,700 की कमाई, 7 जॉब।",
    en: "November: earned ₹6,700 from 7 jobs.",
  },
  result: null,
  mode: { speech: "none", nlu: "model", limited: false },
  ms: { stt: 0, nlu: 0, total: 9 },
};
