// One template function per reply number of design 4.5. The model never words a reply.
// Hindi is in Devanagari only, loan words included (जॉब, अपडेट, सेव), as the v2 screens are: no Latin letter
// but the digits and a name that has no Devanagari form. Free text ({what}, {work}, {text}) comes in as its
// Hindi side. Tests compare the English line. Parts that were not said are left out, with their commas.
import { type Line, REASONS, REPLY_22, REPLY_23 } from "@kaamkosh/shared/strings";
import type { JobStatus } from "@kaamkosh/shared/types";
import { grouped } from "../display.ts";

export { REPLY_22, REPLY_23 };

const STATUS_HI: Record<JobStatus, string> = {
  new: "नया",
  in_progress: "काम चालू",
  waiting_parts: "पार्ट्स का इंतज़ार",
  completed: "पूरा",
};
const STATUS_EN: Record<JobStatus, string> = {
  new: "new",
  in_progress: "in progress",
  waiting_parts: "waiting for parts",
  completed: "completed",
};

export type SaveFacts = {
  customer: string | null;
  customerSpoken?: string | null;
  vehicle?: string | null;
  vehicleSpoken?: string | null;
  jobNumber?: number | null;
  /** A job made from this update: reply 1 starts with "New job n." (P1) */
  newJob?: boolean;
  diagnosis: string | null;
  work: string | null;
  needs: string | null;
  amount: number | null;
  kind: "charged" | "estimate" | "total" | "payment" | null;
  payment: "received" | "pending" | null;
  status: JobStatus | null;
  /** P1 item 10: a parts cost, read after the money: "सामान 250 रुपये". */
  cost?: number | null;
};

const join = (parts: (string | null | false | undefined)[], sep = ", "): string =>
  parts.filter((p): p is string => typeof p === "string" && p !== "").join(sep);

/** "1 job", "2 jobs": an English count line. */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const spokenOr = (name: string | null | undefined, spoken: string | null | undefined) =>
  spoken ?? name ?? null;

function moneyHi(f: SaveFacts): string | null {
  const cost = f.cost != null ? `सामान ${grouped(f.cost)} रुपये` : null;
  return join([priceHi(f), cost]) || null;
}

function priceHi(f: SaveFacts): string | null {
  const pay = f.payment === "received" ? "मिले" : f.payment === "pending" ? "बाकी" : null;
  if (f.amount === null) return pay ? `पैसे ${pay}` : null;
  const base =
    f.kind === "estimate"
      ? `खर्चा ${grouped(f.amount)} रुपये`
      : f.kind === "total"
        ? `कुल ${grouped(f.amount)} रुपये`
        : `${grouped(f.amount)} रुपये`;
  return join([base, pay], " ");
}

function moneyEn(f: SaveFacts): string[] {
  return [...priceEn(f), ...(f.cost != null ? [`₹${grouped(f.cost)} parts cost`] : [])];
}

function priceEn(f: SaveFacts): string[] {
  if (f.amount === null) return f.payment ? [`payment ${f.payment}`] : [];
  if (f.kind === "payment")
    return ["payment note", join([`₹${grouped(f.amount)}`, f.payment], " ")];
  return [join([`₹${grouped(f.amount)}`, f.kind], " "), ...(f.payment ? [f.payment] : [])];
}

function fieldsEn(f: SaveFacts): string[] {
  return [f.diagnosis && "finding", f.work && "work done", f.needs && "need"].filter(
    (x): x is string => typeof x === "string",
  );
}

/** {what}: the work done, else the finding. A need, if one was said, follows it. */
const whatHi = (f: SaveFacts): string | null => join([f.work ?? f.diagnosis, f.needs]) || null;

/** Reply 1: an update saved on a job in a shop. */
export function r1(f: SaveFacts): Line {
  const who =
    join([spokenOr(f.customer, f.customerSpoken), spokenOr(f.vehicle, f.vehicleSpoken)]) ||
    (f.jobNumber ? `जॉब ${f.jobNumber}` : "");
  const body = join([whatHi(f), moneyHi(f), f.status && STATUS_HI[f.status]]);
  const hi = join(
    [
      f.newJob && f.jobNumber ? `नया जॉब ${f.jobNumber}।` : null,
      `${who ? `${who}: ` : ""}${body}। सेव हो गया।`,
    ],
    " ",
  );

  const enWho = join([f.customer, f.vehicle]);
  const enBody = join([...fieldsEn(f), ...moneyEn(f), f.status && STATUS_EN[f.status]]);
  const enHead = `Saved on job${f.jobNumber ? ` ${f.jobNumber}` : ""}${enWho ? ` (${enWho})` : ""}`;
  const en = join(
    [
      f.newJob && f.jobNumber ? `New job ${f.jobNumber}.` : null,
      `${enHead}${enBody ? `: ${enBody}` : ""}.`,
    ],
    " ",
  );
  return { hi, en };
}

/** Reply 2: a job saved for a solo worker. */
export function r2(f: SaveFacts): Line {
  const who = spokenOr(f.customer, f.customerSpoken) ?? "काम";
  const hi = `${who}: ${join([whatHi(f), moneyHi(f)])}। सेव हो गया।`;
  const enBody = join([...fieldsEn(f), ...moneyEn(f)]);
  const en = `Saved${f.customer ? ` for ${f.customer}` : ""}${enBody ? `: ${enBody}` : ""}.`;
  return { hi, en };
}

export const r3 = (total: number): Line => ({
  hi: `कुल ${grouped(total)} रुपये।`,
  en: `Job total ₹${grouped(total)}.`,
});
export const r4 = (): Line => ({
  hi: "रकम समझ नहीं आई, दोबारा बोलिए।",
  en: "Amount not understood. Say it again.",
});
export const r5 = (first: number): Line => ({
  hi: `दो रकम सुनीं, ${first} रखी।`,
  en: `Two amounts heard. Kept ₹${grouped(first)}.`,
});

/** Reply 6: history of the active job. `status` may also be "new". `earlier` counts earlier visits. */
export function r6(
  author: string,
  text: string,
  status: JobStatus,
  earlier: number,
  authorHi: string = author,
): Line {
  return {
    hi: join(
      [
        `${authorHi} ने बताया: ${text}। अभी: ${STATUS_HI[status]}।`,
        earlier > 0 ? `पहले ${earlier} बार आई थी।` : null,
      ],
      " ",
    ),
    en: join(
      [
        `${author} reported this. Status: ${STATUS_EN[status]}.`,
        earlier > 0 ? `${count(earlier, "earlier visit")}.` : null,
      ],
      " ",
    ),
  };
}

export const r7 = (k: number, work: string | null): Line => ({
  hi: work ? `${k} बार आई थी, पिछली बार ${work}।` : `${k} बार आई थी।`,
  en: `${count(k, "earlier visit")}. The last one is read out.`,
});
export const r8 = (k: number, work: string | null): Line => ({
  hi: work ? `${k} बार गए थे, पिछली बार ${work}।` : `${k} बार गए थे।`,
  en: `${count(k, "earlier job")}. The last one is read out.`,
});
export const r9 = (): Line => ({
  hi: "पहली बार है, कोई पुराना काम नहीं मिला।",
  en: "First visit. No earlier work found.",
});
export const r10 = (): Line => ({
  hi: "इस नाम का कोई काम नहीं मिला।",
  en: "No work found under that name.",
});
export const r11 = (): Line => ({ hi: "किसका? नाम बोलिए।", en: "Whose? Say the name." });
/** Reply 12 in its two parts, drawn apart on D1: the title, then the line. */
export const r12Parts = (n: number): { title: Line; line: Line } => ({
  title: {
    hi: `${n} जॉब मिले`,
    en: `${count(n, "job")} ${n === 1 ? "matches" : "match"}`,
  },
  line: { hi: "जॉब खोलकर बोलिए।", en: "Open one and say it again." },
});
export const r12 = (n: number): Line => {
  const { title, line } = r12Parts(n);
  return { hi: `${title.hi}। ${line.hi}`, en: `${title.en}. ${line.en}` };
};
export const r13 = (): Line => ({
  hi: "इस नाम का खुला जॉब नहीं मिला।",
  en: "No open job by that name.",
});
export const r14 = (): Line => ({
  hi: "कौन सा जॉब? जॉब खोलकर बोलिए, या नाम बोलिए।",
  en: "Which job? Open one, or say the customer's name.",
});

const CHANGE_HI = {
  update: "अपडेट",
  "naya job": "नया जॉब",
  badlav: "बदलाव",
  confirm: "पक्का",
} as const;
export type ChangeKind = keyof typeof CHANGE_HI;

/** Reply 15: undo done. */
export function r15(customer: string | null, spoken: string | null, change: ChangeKind): Line {
  const who = spokenOr(customer, spoken);
  return {
    hi: `${who ? `${who}: ` : ""}${CHANGE_HI[change]} हटा दिया।`,
    en: `Removed the last change${customer ? ` on ${customer}` : ""}.`,
  };
}
export const r16 = (): Line => ({ hi: "हटाने को कुछ नहीं है।", en: "Nothing to remove." });
export const r17 = (customer: string | null, spoken: string | null): Line => ({
  hi: `${spokenOr(customer, spoken) ?? "इस"} के जॉब में बाद में बदलाव हुआ है, नया अपडेट बोलिए।`,
  en: "That job changed since. Say a new update.",
});
export const r19 = (): Line => ({
  hi: "समझ नहीं आया, दोबारा बोलिए।",
  en: "Not understood. Nothing was saved.",
});
export const r20 = (): Line => ({
  hi: "आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए।",
  en: "Nothing heard. Hold the phone closer.",
});
export const r21 = (): Line => ({ hi: "यह अभी नहीं आता।", en: "Not available yet." });

// ---------------------------------------------------------------- P1 item 1: new job and the questions

export const r24 = (n: number, customer: string | null, spoken: string | null): Line => {
  const who = spokenOr(customer, spoken);
  return {
    hi: who ? `${who} का नया जॉब बन गया, नंबर ${n}।` : `नया जॉब बन गया, नंबर ${n}।`,
    en: `New job ${n}${customer ? ` for ${customer}` : ""}.`,
  };
};

type Named = {
  customer: string | null;
  customerSpoken?: string | null;
  vehicle: string | null;
  vehicleSpoken?: string | null;
};
/** "{customer} की {vehicle}", or the one that is known. */
const whoseHi = (f: Named) =>
  join([spokenOr(f.customer, f.customerSpoken), spokenOr(f.vehicle, f.vehicleSpoken)], " की ");
/** "Verma ji's Activa", or the one that is known. */
const whoseEn = (f: Named) =>
  f.customer && f.vehicle
    ? `${f.customer}'s ${f.vehicle}`
    : (f.customer ?? (f.vehicle ? `the ${f.vehicle}` : "this vehicle"));

export const r25 = (f: Named): Line => ({
  hi: `${whoseHi(f) || "इस"} का खुला जॉब नहीं है। नया जॉब बनाऊँ?`,
  en: `No open job for ${whoseEn(f)}. Start a new one?`,
});
export const r26 = (customerSaid: string, vehicleSaid: string | null): Line => ({
  hi: `${join([customerSaid, vehicleSaid], " की ")} नहीं मिली। नया जॉब बनाऊँ?`,
  en: `Not found. Start a new job for ${customerSaid}?`,
});
export const r27 = (f: Named): Line => ({
  hi: `${whoseHi(f) || "इस"} का जॉब पहले से खुला है। उसी में जोड़ूँ?`,
  en: `A job is already open for ${whoseEn(f)}. Add to it?`,
});
export const r28 = (): Line => ({ hi: "कौन सा जॉब?", en: "Which job?" });
/** Reply 30 (P1 item 7): a question timed out, or was answered no. `transcript` is its Hindi side. */
export const r30 = (transcript: string): Line => ({
  hi: `सेव नहीं हुआ: ${transcript}`,
  en: "Not saved.",
});
// ---------------------------------------------------------------- P1 item 2: correction

const FIELD_HI: Record<string, string> = {
  amount: "रकम",
  status: "हालत",
  work_done: "काम",
  diagnosis: "खराबी",
  customer: "नाम",
  vehicle: "गाड़ी",
  complaint: "शिकायत",
  phone: "फ़ोन नंबर",
  place: "जगह",
  plate: "नंबर प्लेट",
};
const FIELD_EN: Record<string, string> = {
  work_done: "work done",
  diagnosis: "finding",
  plate: "number plate",
  phone: "phone number",
  place: "place",
};
const shown = (field: string, v: string | null, en: boolean): string => {
  if (v === null || v === "") return "-";
  if (field === "status" && v in STATUS_EN) return (en ? STATUS_EN : STATUS_HI)[v as JobStatus];
  return field === "amount" && en ? `₹${grouped(Number(v))}` : v;
};

/** Reply 31: a field changed, by voice or by typing. Reply 31's template is the amount's; other fields read alike. */
export function r31(
  f: Named & { jobNumber: number },
  field: string,
  old: string | null,
  now: string,
): Line {
  const whoHi = join([
    spokenOr(f.customer, f.customerSpoken),
    spokenOr(f.vehicle, f.vehicleSpoken),
  ]);
  const whoEn = join([f.customer, f.vehicle]);
  return {
    hi: `${whoHi ? `${whoHi}: ` : ""}${FIELD_HI[field] ?? field} ${shown(field, old, false)} से ${shown(field, now, false)} कर दिया।`,
    en: `Job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: ${FIELD_EN[field] ?? field} changed from ${shown(field, old, true)} to ${shown(field, now, true)}.`,
  };
}
export const r32 = (): Line => ({ hi: "बदलने को कुछ नहीं है।", en: "Nothing to change." });
export const r33 = (): Line => ({
  hi: "यह सिर्फ़ मैनेजर कर सकते हैं।",
  en: "Only the manager can do this.",
});
/** A technician's accounts question: the manager's, and what they can ask instead. */
export const hisaabNotYours = (): Line => ({
  hi: "हिसाब सिर्फ़ मैनेजर देख सकते हैं। अपना काम देखने के लिए बोलिए: मेरा आज का काम।",
  en: "Only the manager can see the accounts. To see your own work, say: mera aaj ka kaam.",
});

// ---------------------------------------------------------------- P1 item 3: manager

export const r18 = (): Line => ({
  hi: "यह जॉब बंद है, मैनेजर से कहिए।",
  en: "This job is closed. Ask the manager.",
});

export type CountType = "open" | "overdue" | "waiting_parts" | "awaiting_ok";
const COUNT_HI: Record<CountType, [string, string]> = {
  waiting_parts: ["पार्ट्स के इंतज़ार में हैं", "पार्ट्स के इंतज़ार में है"],
  open: ["खुले हैं", "खुला है"],
  overdue: ["लेट हैं", "लेट है"],
  awaiting_ok: ["पक्के करने बाकी हैं", "पक्का करना बाकी है"],
};
const COUNT_EN: Record<CountType, [string, string]> = {
  waiting_parts: ["are waiting for parts", "is waiting for parts"],
  open: ["are open", "is open"],
  overdue: ["are overdue", "is overdue"],
  awaiting_ok: ["await the OK", "awaits the OK"],
};
/** Reply 34. One job is singular in both languages. */
export const r34 = (type: CountType, n: number): Line => ({
  hi: n === 0 ? "कोई जॉब नहीं है।" : `${n} जॉब ${COUNT_HI[type][n === 1 ? 1 : 0]}।`,
  en: `${count(n, "job")} ${COUNT_EN[type][n === 1 ? 1 : 0]}.`,
});
export const r36 = (open: number, waiting: number, done: number): Line => ({
  hi: `${open} जॉब खुले, ${waiting} पार्ट्स के इंतज़ार में, ${done} आज पूरे।`,
  en: `${open} open, ${waiting} waiting for parts, ${done} completed today.`,
});
/** The manager's day line: "2 jobs completed, 6 updates, 1 new job." */
export const dayLine = (done: number, updates: number, fresh: number): Line => ({
  hi: `${done} जॉब पूरे, ${updates} अपडेट, ${fresh} नया जॉब।`,
  en: `${count(done, "job")} completed, ${count(updates, "update")}, ${count(fresh, "new job")}.`,
});
export const r37 = (n: number): Line =>
  n === 0
    ? { hi: "कोई जॉब बाकी नहीं है।", en: "Nothing is waiting." }
    : {
        hi: n === 1 ? "1 जॉब पक्का हो गया।" : `${n} जॉब पक्के हो गए।`,
        en: `${count(n, "job")} confirmed.`,
      };
export const r38 = (n: number): Line => ({
  hi: n === 1 ? "1 जॉब का पक्का हटा दिया।" : `${n} जॉबों का पक्का हटा दिया।`,
  en: `Withdrew the OK on ${count(n, "job")}.`,
});

// ---------------------------------------------------------------- P1 item 5: money

/** Reply 35: money pending, with a line of its own for none. */
export const r35 = (n: number, sum: number): Line =>
  n === 0
    ? { hi: "कोई पैसा बाकी नहीं है।", en: "No money pending." }
    : {
        hi: `${n} जॉब का पैसा बाकी है, कुल ${grouped(sum)} रुपये।`,
        en: `${count(n, "job")} unpaid, ₹${grouped(sum)} in all.`,
      };
/** A lone "baaki 1200" for a customer who already owes: noted, nothing new saved. */
export const dueNoted = (who: string, whoHi: string | null, n: number, due: number): Line => ({
  // a Hindi line carries no Latin letters, so a name only typed in Latin is left out of it
  hi: `${whoHi && !/[A-Za-z]/.test(whoHi) ? `${whoHi}: ` : ""}जॉब ${n} पर ${grouped(due)} रुपये बाकी हैं। कुछ नया नहीं लिखा।`,
  en: `${who} still owes ₹${grouped(due)} on job ${n}. Nothing new was saved.`,
});
/** The मिले button on a job whose payment is not pending (no design number). */
export const nothingPending = (): Line => ({
  hi: "इस जॉब का कोई पैसा बाकी नहीं है।",
  en: "Nothing is pending on this job.",
});

// ---------------------------------------------------------------- P1 item 6: cost requests (no design number)

/** The manager's answer to a cost request (I2, I3). */
export function costDecided(
  f: Named & { jobNumber: number },
  amount: number | null,
  reason: keyof typeof REASONS | null,
): Line {
  const whoHi = join([
    spokenOr(f.customer, f.customerSpoken),
    spokenOr(f.vehicle, f.vehicleSpoken),
  ]);
  const whoEn = join([f.customer, f.vehicle]);
  const head = `Job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: `;
  const money = amount === null ? "" : `${grouped(amount)} रुपये का `;
  return reason === null
    ? {
        hi: `${whoHi ? `${whoHi}: ` : ""}${money}खर्चा ठीक है।`,
        en: `${head}${amount === null ? "estimate" : `₹${grouped(amount)} estimate`} approved.`,
      }
    : {
        hi: `${whoHi ? `${whoHi}: ` : ""}खर्चा वापस भेजा, ${REASONS[reason].hi}।`,
        en: `${head}estimate sent back, ${REASONS[reason].en.toLowerCase()}.`,
      };
}
export const costNone = (): Line => ({
  hi: "इस पर फ़ैसला करने को कुछ नहीं है।",
  en: "Nothing to decide here.",
});
/** A spoken approval whose amount is not the one asked: nothing is approved. */
export const costOtherAmount = (amount: number): Line => ({
  hi: `माँग ${grouped(amount)} रुपये की है। कुछ मंज़ूर नहीं हुआ।`,
  en: `The request is for ₹${grouped(amount)}. Nothing approved.`,
});
/** "manzoor nahi" with no reason: a send-back needs one of the three reasons. */
export const costWhy = (): Line => ({
  hi: "वापस नहीं भेजा। वजह बोलिए: कस्टमर ने मना किया, अमाउंट गलत है, या ज़रूरत नहीं।",
  en: "Not sent back. Say why: the customer refused, the amount is wrong, or it is not needed.",
});

// ---------------------------------------------------------------- voice-first plan, Phase 1a

const DUE_HI: Record<string, string> = { today: "आज", tomorrow: "कल", day_after: "परसों" };
const DUE_EN: Record<string, string> = {
  today: "today",
  tomorrow: "tomorrow",
  day_after: "the day after tomorrow",
};
/** Who does the job and by when, said by voice. `due` is the day as said (today, tomorrow, day_after). */
export function scheduled(
  f: Named & { jobNumber: number },
  member: { name: string; spoken: string | null } | null,
  due: string | null,
): Line {
  const whoHi = join([
    spokenOr(f.customer, f.customerSpoken),
    spokenOr(f.vehicle, f.vehicleSpoken),
  ]);
  const whoEn = join([f.customer, f.vehicle]);
  const hi = join([
    member && `${member.spoken ?? member.name} को दिया`,
    due !== null && `${DUE_HI[due] ?? due} तक`,
  ]);
  const en = join([
    member && `given to ${member.name}`,
    due !== null && `due ${DUE_EN[due] ?? due}`,
  ]);
  return {
    hi: `${whoHi ? `${whoHi}: ` : ""}${hi}।`,
    en: `Job ${f.jobNumber}${whoEn ? ` (${whoEn})` : ""}: ${en}.`,
  };
}
/** Removing a job, or changing a place, phone or plate, said by voice: not done yet, and nothing is saved. */
export const notByVoice = (): Line => ({
  hi: "कुछ सेव नहीं हुआ। यह बदलाव अभी बोलकर नहीं होता।",
  en: "Nothing saved. This change can't be made by voice yet.",
});
export const costAnswered = (): Line => ({
  hi: "इस खर्चे का जवाब पहले ही दिया जा चुका है।",
  en: "This cost request is already answered.",
});

export const r29 = (): Line => ({
  hi: "ग्राहक या गाड़ी का नाम बोलिए।",
  en: "Say the customer or the vehicle.",
});
export const r39 = (): Line => ({ hi: "इसका जवाब अभी नहीं है।", en: "No answer for that yet." });

/** The same payment was saved a moment ago: nothing is added unless the speaker says "phir se". */
export const samePayment = (amount: number): Line => ({
  hi: `₹${grouped(amount)} अभी-अभी लिखा जा चुका है। दोबारा जोड़ना हो तो "फिर से" बोलिए।`,
  en: `₹${grouped(amount)} was just saved. To add it again, say "phir se".`,
});

/** A bill far above or below what the shop usually charges for that work: saved, and the speaker is told. */
export const amountUnusual = (total: number, usual: number): Line => ({
  hi: `₹${grouped(total)} इस तरह के काम के आम ₹${grouped(usual)} से बहुत अलग है। गलत हो तो "हटा दो" बोलिए।`,
  en: `₹${grouped(total)} is far from the usual ₹${grouped(usual)} for this kind of work. If it is wrong, say "hata do".`,
});
