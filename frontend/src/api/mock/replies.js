// The lines the app says, in Hindi (Devanagari only) and English.
// Wording: docs/design/kaamkosh_design_system.md "Lines the app says", then the backend's reply templates
// after the Devanagari pass of docs/architecture/screens-vs-api-gap.md.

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
  parts_cost: L("सामान का खर्च", "parts cost"),
  diagnosis: L("खराबी", "finding"),
  work_done: L("काम", "work done"),
  status: L("स्थिति", "status"),
  customer: L("नाम", "customer"),
  vehicle: L("गाड़ी", "vehicle"),
  complaint: L("शिकायत", "complaint"),
  payment: L("पैसे", "payment"),
  phone: L("फ़ोन नंबर", "phone number"),
  place: L("जगह", "place"),
};
const PAYMENT_WORD = {
  hi: { received: "मिले", pending: "बाकी" },
  en: { received: "received", pending: "pending" },
};

function valueWords(field, value) {
  if (value === null || value === undefined || value === "") return L("-", "-");
  if (field === "amount" || field === "parts_cost") return L(String(value), `₹${value}`);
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
const whoOf = (job) => [job?.customer, job?.vehicle].filter(Boolean).join(", ");
const whoHiOf = (job) => [job?.customer_hi, job?.vehicle_hi].filter(Boolean).join(", ");
/** A job removed (soft): the Undo button or "undo" brings it back. */
export const removed = (job) =>
  L(
    `जॉब ${job.number}${whoHiOf(job) ? ` (${whoHiOf(job)})` : ""} हटा दिया। वापस लाने के लिए undo बोलिए।`,
    `Job ${job.number}${whoOf(job) ? ` (${whoOf(job)})` : ""} removed. Say undo to bring it back.`,
  );
export const removedMany = (n) =>
  L(
    `${n} जॉब हटा दिए। वापस लाने के लिए undo बोलिए।`,
    `${n} jobs removed. Say undo to bring them back.`,
  );
export const jobBack = () => L("जॉब वापस आ गया।", "The job is back.");
/** A job given to a technician, or (no name) taken back. */
export const assigned = (job, name) =>
  name
    ? L(
        `${whoHiOf(job) ? `${whoHiOf(job)}: ` : ""}${job.assignee_hi ?? name} को दिया।`,
        `Job ${job.number}${whoOf(job) ? ` (${whoOf(job)})` : ""}: given to ${name}.`,
      )
    : L(`जॉब ${job.number}: अब किसी को नहीं दिया है।`, `Job ${job.number}: nobody is assigned now.`);
export const assignClosed = () =>
  L(
    "यह जॉब पूरा हो चुका है, किसी को नहीं दे सकते।",
    "This job is done, so it cannot be given to anyone.",
  );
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

// ---- The receipt -------------------------------------------------------------------------------
// What a reply did, as the real API words it (say/receipt.ts), cut down to what a screen draws:
// the status, whether it worked, why not, the warnings and the next actions.

const FIELD_LABEL = {
  diagnosis: L("समस्या", "Finding"),
  work_done: L("काम", "Work done"),
  needs: L("ज़रूरत", "Needs"),
  amount: L("रकम", "Amount"),
  amount_kind: L("रकम का प्रकार", "Amount type"),
  payment: L("पेमेंट", "Payment"),
  status: L("स्थिति", "Status"),
  assignee: L("किसके पास", "With"),
  due: L("कब तक", "Due"),
  customer: L("ग्राहक", "Customer"),
  vehicle: L("गाड़ी", "Vehicle"),
  complaint: L("शिकायत", "Complaint"),
  phone: L("फ़ोन नंबर", "Phone number"),
  place: L("जगह", "Place"),
};

/** The reason codes, matched on the English reply as the API does; the first pattern that fits. */
const REASONS = [
  ["no_open_job", /^No open job/i],
  ["job_unclear", /^Which job/i],
  ["name_missing", /^Say the customer|^Whose\?/i],
  ["not_understood", /^Not understood/i],
  ["no_audio", /^Nothing heard/i],
  ["no_network", /^No network/i],
  ["no_mic", /^No microphone/i],
  ["not_allowed", /^Only the manager/i],
  ["job_locked", /^This job is closed/i],
  ["undo_refused", /changed since/i],
  ["nothing_to_undo", /^Nothing to remove/i],
  ["nothing_to_change", /^Nothing to change/i],
  ["not_available", /^No answer for that yet|^Not available/i],
  ["nothing_to_decide", /^Nothing is waiting/i],
];

export function reasonCode(reply) {
  const english = String(reply?.en ?? "");
  return REASONS.find(([, pattern]) => pattern.test(english))?.[0] ?? "failed";
}

const NEXT = {
  undo: { action: "undo", label: L("यह हटाइए", "Undo this") },
  say: {
    action: "say",
    label: L("दोबारा बोलिए", "Say it again"),
    hint: L(
      "शर्मा जी की स्विफ्ट, ब्रेक पैड लगाए, 1500 लिए",
      "Sharma ji ki Swift, brake pad lagaye, 1500 liye",
    ),
  },
  more: {
    action: "say",
    label: L("इसी जॉब के बारे में और बोलिए, नाम नहीं चाहिए", "Say more for this job, no name needed"),
    hint: L("", ""),
  },
  type: { action: "type", label: L("लिखकर बताइए", "Type it instead") },
  retry: { action: "retry", label: L("फिर कोशिश कीजिए", "Try again") },
  askManager: { action: "ask_manager", label: L("मैनेजर से कहिए", "Ask the manager") },
};

const NEXT_FOR_REASON = {
  no_network: ["retry", "type"],
  no_mic: ["type"],
  not_allowed: ["askManager"],
  job_locked: ["askManager"],
};

/**
 * The receipt of a reply that carries a card (a reply with no card has none).
 * @param {{ reply: {hi:string,en:string}|null, card: object|null }} response
 */
export function receiptOf({ reply, card }, froms = {}) {
  if (!card) return undefined;
  const what = reply ?? L("", "");
  const base = {
    what,
    changes: [],
    created: [],
    updated: [],
    removed: [],
    reason: null,
    warnings: [],
    next: [],
    job: null,
    items: [],
    money: null,
  };
  if (card.kind === "saved") {
    const label = (job) =>
      L(
        [`जॉब ${job.number}`, job.customer_hi, job.vehicle_hi].filter(Boolean).join(" · "),
        [`Job ${job.number}`, job.customer, job.vehicle].filter(Boolean).join(" · "),
      );
    const job = card.job ?? null;
    const note = card.note;
    const warnings = [];
    if (note && /^Amount not understood/.test(note.en)) {
      warnings.push({ code: "amount_unclear", text: note });
    } else if (note) {
      warnings.push({ code: "two_amounts", text: note });
    }
    const next = [];
    if (card.can_undo) next.push(NEXT.undo);
    next.push(NEXT.more);
    return {
      ...base,
      status: "saved",
      ok: true,
      saved: true,
      changes: (card.changes ?? []).map((change) => ({
        field: change.field,
        label: FIELD_LABEL[change.field] ?? L(change.field, change.field),
        from: change.field === "amount" ? (card.old_amount ?? null) : (froms[change.field] ?? null),
        to: change.value,
      })),
      created: card.is_new && job ? [{ type: "job", id: job.id, label: label(job) }] : [],
      updated: !card.is_new && job ? [{ type: "job", id: job.id, label: label(job) }] : [],
      warnings,
      next,
      job,
      money: job
        ? {
            total: job.total,
            paid: job.paid ?? 0,
            advance: job.advance ?? 0,
            due_amount: job.due_amount ?? 0,
            payment: job.payment,
          }
        : null,
    };
  }
  if (card.kind === "answer") {
    return {
      ...base,
      status: "answered",
      ok: true,
      saved: false,
      next: (card.list ?? [])
        .filter((row) => row.job_id !== null && row.job_id !== undefined)
        .slice(0, 5)
        .map((row) => ({
          action: "open_job",
          label: L(row.title, row.title),
          job_id: row.job_id,
        })),
    };
  }
  if (card.kind === "question") {
    return {
      ...base,
      status: "needs_input",
      ok: null,
      saved: false,
      next: (card.choices ?? []).map((choice) => ({
        action: "choose",
        label: choice.title_t ?? L(choice.title, choice.title),
        text: choice.text,
        ...(choice.job_id !== undefined ? { job_id: choice.job_id } : {}),
        ...(choice.create ? { create: true } : {}),
      })),
    };
  }
  if (card.kind === "done") {
    return {
      ...base,
      status: "done",
      ok: true,
      saved: false,
      next: card.can_undo ? [NEXT.undo] : [],
    };
  }
  const code = reasonCode(what);
  const next = (NEXT_FOR_REASON[code] ?? ["say"]).map((name) => NEXT[name]);
  if (card.retry && !next.includes(NEXT.retry)) next.unshift(NEXT.retry);
  return {
    ...base,
    status: "failed",
    ok: false,
    saved: false,
    reason: { code, text: what },
    next,
  };
}

/** A phone that is not ten digits, or a place left empty, when it is edited from the job page. */
export const badContact = () => L("नंबर दस अंकों का होना चाहिए।", "A phone number has ten digits.");

/** A held sentence whose job changed before it was saved (the commit-time refusal). */
export const jobChangedMeanwhile = () =>
  L(
    "इस बीच जॉब बदल गया, इसलिए कुछ सेव नहीं किया। फिर से बोलिए।",
    "The job changed meanwhile, so nothing was saved. Please say it again.",
  );

/** A payment said twice a moment apart: nothing is added unless the speaker says "phir se". */
export const paymentAgain = (amount) =>
  L(
    `${money(amount)} अभी सेव हुए हैं। फिर से जोड़ने के लिए "फिर से" बोलिए।`,
    `${money(amount)} was just saved. To add it again, say "phir se".`,
  );
