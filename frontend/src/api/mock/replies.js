// The lines the app says, in Hindi (Devanagari only) and English.
// Wording: docs/kaamkosh_design_system.md "Lines the app says", then the backend's reply templates
// after the Devanagari pass of docs/screens-vs-api-gap.md.

import { money } from "@/lib/format.js";

const L = (hi, en) => ({ hi, en });

export const TITLE = {
  saved: L("सेव हो गया", "Saved"),
  newJob: L("नया जॉब बन गया", "New job created"),
};

export const STATUS_WORD = {
  hi: {
    new: "नया",
    in_progress: "काम चालू",
    waiting_parts: "पार्ट्स का इंतज़ार",
    completed: "पूरा",
  },
  en: {
    new: "new",
    in_progress: "in progress",
    waiting_parts: "waiting for parts",
    completed: "completed",
  },
};

const whoHi = (job) => [job.customer_hi, job.vehicle_hi].filter(Boolean).join(", ");
const whoEn = (job) => [job.customer, job.vehicle].filter(Boolean).join(", ");

function moneyHi(amount, kind, payment) {
  const paid = payment === "received" ? " मिले" : payment === "pending" ? " बाकी" : "";
  if (amount === null || amount === undefined) return paid ? `पैसे${paid}` : "";
  if (kind === "estimate") return `खर्चा ${amount} रुपये${paid}`;
  if (kind === "total") return `कुल ${amount} रुपये${paid}`;
  return `${amount} रुपये${paid}`;
}

function moneyEn(amount, kind, payment) {
  if (amount === null || amount === undefined) return payment ? `payment ${payment}` : "";
  // A payment note is money received against the job, not a new charge.
  if (kind === "payment") return `₹${amount}${payment ? ` ${payment}` : ""}`;
  const word = kind === "estimate" ? "estimate" : kind === "total" ? "total" : "charged";
  return `₹${amount} ${word}${payment ? `, ${payment}` : ""}`;
}

/**
 * A save was made (replies 1 and 2).
 * @param {{ team: boolean, job: object, what: {hi:string,en:string}|null, fields: string[],
 *   amount: number|null, kind: string|null, payment: string|null, status: string|null }} s
 */
export function saved({ team, job, what, fields, amount, kind, payment, status }) {
  const hiParts = [
    what?.hi,
    moneyHi(amount, kind, payment),
    team && status ? STATUS_WORD.hi[status] : "",
  ]
    .filter(Boolean)
    .join(", ");
  const enParts = [
    fields.join(", "),
    moneyEn(amount, kind, payment),
    team && status ? STATUS_WORD.en[status] : "",
  ]
    .filter(Boolean)
    .join(", ");
  if (team) {
    const head = whoHi(job) || `जॉब ${job.number}`;
    const names = whoEn(job);
    return L(
      `${head}: ${hiParts ? `${hiParts}। ` : ""}सेव हो गया।`,
      `Saved on job ${job.number}${names ? ` (${names})` : ""}${enParts ? `: ${enParts}` : ""}.`,
    );
  }
  return L(
    `${job.customer_hi ?? "काम"}: ${hiParts ? `${hiParts}। ` : ""}सेव हो गया।`,
    `Saved${job.customer ? ` for ${job.customer}` : ""}${enParts ? `: ${enParts}` : ""}.`,
  );
}

export const amountUnclear = () =>
  L("रकम समझ नहीं आई, दोबारा बोलिए।", "Amount not understood. Say it again.");
export const twoAmounts = (first) =>
  L(`दो रकम सुनीं, ${first} रखी।`, `Two amounts heard. Kept ${money(first)}.`);

/** Join a reply and a note into one spoken line. */
export const withNote = (reply, note) =>
  note ? L(`${reply.hi} ${note.hi}`, `${reply.en} ${note.en}`) : reply;

const UNDO_WORD = { update: "अपडेट", new_job: "नया जॉब", change: "बदलाव" };

export function undoDone(job, what = "update") {
  const word = UNDO_WORD[what] ?? UNDO_WORD.update;
  return L(
    `${job?.customer_hi ? `${job.customer_hi}: ` : ""}${word} हटा दिया।`,
    `Removed the last change${job?.customer ? ` on ${job.customer}` : ""}.`,
  );
}
export const nothingToUndo = () => L("हटाने को कुछ नहीं है।", "Nothing to remove.");
export const changedSince = (job) =>
  L(
    `${job?.customer_hi ?? "इस"} के जॉब में बाद में बदलाव हुआ है, नया अपडेट बोलिए।`,
    "That job changed since. Say a new update.",
  );
export const closed = () => L("यह जॉब बंद है, मैनेजर से कहिए।", "This job is closed. Ask the manager.");
export const notUnderstood = () =>
  L("समझ नहीं आया, दोबारा बोलिए।", "Not understood. Nothing was saved.");
export const notHeard = () =>
  L("आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए।", "Nothing heard. Hold the phone closer.");
export const network = () => L("नेटवर्क नहीं है।", "No network.");
export const noMic = () => L("माइक यहाँ नहीं चलेगा, लिखिए।", "No microphone here. Type instead.");
export const noAnswer = () => L("इसका जवाब अभी नहीं है।", "No answer for that yet.");

export const newJob = (job) =>
  L(
    job.customer_hi
      ? `${job.customer_hi} का नया जॉब बन गया, नंबर ${job.number}।`
      : `नया जॉब बन गया, नंबर ${job.number}।`,
    `New job ${job.number}${job.customer ? ` for ${job.customer}` : ""}.`,
  );

/** "वर्मा जी की एक्टिवा" / "Verma ji’s Activa". */
function subject({ customer, customer_hi, vehicle, vehicle_hi }) {
  const hi =
    customer_hi && vehicle_hi ? `${customer_hi} की ${vehicle_hi}` : (vehicle_hi ?? customer_hi);
  const en =
    customer && vehicle ? `${customer}’s ${vehicle}` : vehicle ? `the ${vehicle}` : customer;
  return { hi, en };
}

export function noOpenFor(names) {
  const s = subject(names);
  return L(`${s.hi} का खुला जॉब नहीं है। नया जॉब बनाऊँ?`, `No open job for ${s.en}. Start a new one?`);
}
export function alreadyOpen(names) {
  const s = subject(names);
  return L(
    `${s.hi} का जॉब पहले से खुला है। उसी में जोड़ूँ?`,
    `A job is already open for ${s.en}. Add to it?`,
  );
}
export const whichJob = () => L("कौन सा जॉब?", "Which job?");
export const whichJobDoubt = () =>
  L(
    "कौन सा जॉब? जॉब खोलकर बोलिए, या नाम बोलिए।",
    "Which job? Open one, or say the customer’s name.",
  );
export const noOpenByName = () => L("इस नाम का खुला जॉब नहीं मिला।", "No open job by that name.");
export const sayCustomerOrVehicle = () =>
  L("ग्राहक या गाड़ी का नाम बोलिए।", "Say the customer or the vehicle.");

/** Several jobs fit a question: the title and the line are drawn apart. */
export function matches(n) {
  const title = L(`${n} जॉब मिले`, `${n} jobs match`);
  const line = L("जॉब खोलकर बोलिए।", "Open one and say it again.");
  return { title, line, reply: L(`${title.hi}। ${line.hi}`, `${title.en}. ${line.en}`) };
}

const FIELD = {
  amount: L("रकम", "amount"),
  status: L("स्थिति", "status"),
  customer: L("नाम", "customer"),
  vehicle: L("गाड़ी", "vehicle"),
  complaint: L("शिकायत", "complaint"),
  payment: L("पैसे", "payment"),
};
const PAYMENT_WORD = {
  hi: { received: "मिले", pending: "बाकी" },
  en: { received: "received", pending: "pending" },
};

function valueWords(field, value) {
  if (value === null || value === undefined || value === "") return L("-", "-");
  if (field === "amount") return L(String(value), `₹${value}`);
  if (field === "status") return L(STATUS_WORD.hi[value] ?? value, STATUS_WORD.en[value] ?? value);
  if (field === "payment")
    return L(PAYMENT_WORD.hi[value] ?? value, PAYMENT_WORD.en[value] ?? value);
  if (typeof value === "object") return L(value.hi, value.en);
  return L(String(value), String(value));
}

/** A field was changed, by voice or by typing (reply 31). `job` carries the names before the change. */
export function changed(job, field, oldValue, newValue) {
  const label = FIELD[field] ?? L(field, field);
  const from = valueWords(field, oldValue);
  const to = valueWords(field, newValue);
  const verb = field === "customer" || field === "payment" ? "कर दिया" : "कर दी";
  const hiHead = whoHi(job);
  const enHead = whoEn(job);
  return L(
    `${hiHead ? `${hiHead}: ` : ""}${label.hi} ${from.hi} से ${to.hi} ${verb}।`,
    `Job ${job.number}${enHead ? ` (${enHead})` : ""}: ${label.en} changed from ${from.en} to ${to.en}.`,
  );
}
export const nothingToChange = () => L("बदलने को कुछ नहीं है।", "Nothing to change.");
export const managerOnly = () => L("यह सिर्फ़ मैनेजर कर सकते हैं।", "Only the manager can do this.");

const COUNT_TAIL = {
  waiting_parts: {
    one: L("पार्ट्स के इंतज़ार में है", "are waiting for parts"),
    many: L("पार्ट्स के इंतज़ार में हैं", "are waiting for parts"),
  },
  open: { one: L("खुला है", "are open"), many: L("खुले हैं", "are open") },
  overdue: { one: L("लेट है", "are late"), many: L("लेट हैं", "are late") },
  to_confirm: {
    one: L("पक्का करना बाकी है", "await the OK"),
    many: L("पक्के करने बाकी हैं", "await the OK"),
  },
};

/** How many jobs are in a tile (reply 34). */
export function count(kind, n) {
  const tail = COUNT_TAIL[kind] ?? COUNT_TAIL.open;
  const words = n === 1 ? tail.one : tail.many;
  return L(n === 0 ? "कोई जॉब नहीं है।" : `${n} जॉब ${words.hi}।`, `${n} jobs ${words.en}.`);
}

export const today = (open, waiting, done) =>
  L(
    `${open} जॉब खुले, ${waiting} पार्ट्स के इंतज़ार में, ${done} आज पूरे।`,
    `${open} open, ${waiting} waiting for parts, ${done} completed today.`,
  );

/** The manager's OK (reply 37). */
export function confirmed(n) {
  if (n === 0) return L("कोई जॉब बाकी नहीं है।", "Nothing is waiting.");
  if (n === 1) return L("1 जॉब पक्का हो गया।", "1 job confirmed.");
  return L(`${n} जॉब पक्के हो गए।`, `${n} jobs confirmed.`);
}
export const okWithdrawn = (n) =>
  L(
    n === 1 ? "1 जॉब का पक्का हटा दिया।" : `${n} जॉब का पक्का हटा दिया।`,
    `Withdrew the OK on ${n} ${n === 1 ? "job" : "jobs"}.`,
  );

/** Past work (replies 7 and 8). */
export function history({ team, count: k, lastWork }) {
  const tail = lastWork?.hi ? `, पिछली बार ${lastWork.hi}।` : "।";
  return team
    ? L(`${k} बार आई थी${tail}`, `${k} earlier visits. The last one is read out.`)
    : L(`${k} बार गए थे${tail}`, `${k} earlier jobs. The last one is read out.`);
}
export const firstVisit = () =>
  L("पहली बार है, कोई पुराना काम नहीं मिला।", "First visit. No earlier work found.");
export const noWorkFound = () => L("इस नाम का कोई काम नहीं मिला।", "No work found under that name.");
export const whose = () => L("किसका? नाम बोलिए।", "Whose? Say the name.");

/** Whose money is pending. */
export const pending = (total, n) =>
  n === 0
    ? L("किसी का पैसा बाकी नहीं है।", "No money is pending.")
    : L(`पैसा बाकी: ${total} रुपये।`, `Money pending: ₹${total}.`);

/** One tap marked a job paid. */
export const paid = (job, amount) =>
  L(
    `${job.customer_hi ?? "काम"}: ${amount} रुपये मिले। सेव हो गया।`,
    `Saved${job.customer ? ` for ${job.customer}` : ""}: ₹${amount} received.`,
  );

/** The manager answered a cost request. */
export const decided = (decision, amount) =>
  decision === "yes"
    ? L(`खर्चा ठीक है: ${amount ?? 0} रुपये।`, `Cost approved: ${money(amount ?? 0)}.`)
    : L("खर्चा मना कर दिया।", "Cost refused.");
