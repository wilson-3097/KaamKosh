// The conversation's subject: the customer and job this session last saved on, corrected, asked about or had open on
// screen (the session's `focus`, kept FOCUS_MS). A sentence that names nobody but points back at them ("unke yahan
// light lagayi 200 liye", "uska bill 800 kar do", "their light", "ek aur kaam") is read as if their name had been said,
// so the rules and the model take the same path as for the name. A bare figure or a date after it ("300 aur",
// "kal aaunga") is that job's. Kept per session (one user on one device) and read through the shop's own queries, so
// it never reaches another user's or another shop's job. carry.ts keeps the unsaved sentences; this keeps who.
import type { Db } from "../db.ts";
import type { ShopDb } from "../shopdb.ts";
import type { ParseCtx, Understood } from "./types.ts";

export const FOCUS_MS = 10 * 60_000;

export type Focus = {
  job_id: number;
  at: string;
  customer_id: number | null;
  machine_id: number | null;
  /** The customer's name, else the vehicle's: what a pronoun stands for. */
  name: string;
  customer: string | null;
  vehicle: string | null;
};

/** The session's focus, or null once older than FOCUS_MS or when its job is gone from this shop. */
export async function readFocus(
  db: Db,
  shop: ShopDb,
  sessionId: string,
  now: Date,
): Promise<Focus | null> {
  const rows = await db.query<{ f: { job_id: number; at: string } | null }>(
    "SELECT context -> 'focus' AS f FROM session WHERE id = $1",
    [sessionId],
  );
  const f = rows[0]?.f;
  if (!f || now.getTime() - new Date(f.at).getTime() >= FOCUS_MS) return null;
  const job = await shop.jobFacts(f.job_id);
  const name = job?.customer ?? job?.vehicle;
  if (!job || !name) return null;
  return {
    job_id: job.id,
    at: f.at,
    customer_id: job.customer_id,
    machine_id: job.machine_id,
    name,
    customer: job.customer,
    vehicle: job.vehicle,
  };
}

/** What the model is told about the focus: who, and the job in a line. */
export async function focusBrief(shop: ShopDb, f: Focus) {
  const [job, s] = await Promise.all([shop.jobFacts(f.job_id), shop.summary(f.job_id)]);
  return {
    customer: f.customer,
    vehicle: f.vehicle,
    job_number: job?.number ?? null,
    work: job?.complaint ?? null,
    bill: s.total,
    received: s.paid,
  };
}

// Latin and Devanagari words that point back at the person just spoken of. "Wahi", "same" and "isi" alone are not
// enough ("wahi problem"): only with a word for the customer or a case ending after them.
const L = "(?<![\\p{L}\\p{M}])";
const R = "(?![\\p{L}\\p{M}])";
const POINTERS: [RegExp, (name: string, end?: string) => string][] = [
  // "unke yahan", "uska bill", "inki", "unko", "unhi ke", "usi ka", "wahi ke yahan"
  [
    new RegExp(
      `${L}(?:(?:un|us|in|is)(ke|ka|ki|ko)|(?:unhi|usi|inhi|isi|wahi|wohi|vahi|vohi)\\s+(ke|ka|ki|ko))${R}`,
      "giu",
    ),
    (n, end) => `${n} ${end}`,
  ],
  [new RegExp(`${L}(?:unhone|unhon ne|usne|us ne|inhone|isne)${R}`, "giu"), (n) => `${n} ne`],
  [new RegExp(`${L}(?:unhe|unhen|unhein|inhe|inhen)${R}`, "giu"), (n) => `${n} ko`],
  [
    new RegExp(
      `${L}(?:wahi|wohi|vahi|vohi|same|usi|isi|unhi)\\s+(?:customer|grahak|party|wale|wala|wali|ji)${R}`,
      "giu",
    ),
    (n) => n,
  ],
  // "ek aur kaam kiya", "aur ek kaam": one more thing for them
  [new RegExp(`${L}(?:ek aur|aur ek) kaam(?: kiya| kara| bhi)?${R}`, "giu"), (n) => n],
  [new RegExp(`${L}(?:ek aur|aur ek)${R}`, "giu"), (n) => `${n} ek aur`],
  [
    new RegExp(
      `${L}(?:(?:उन|उस|इन|इस)(के|का|की|को)|(?:उन्हीं|उसी|इन्हीं|इसी|वही)\\s+(के|का|की|को))${R}`,
      "gu",
    ),
    (n, end) => `${n} ${end}`,
  ],
  [new RegExp(`${L}(?:उन्होंने|उसने|इन्होंने|इसने)${R}`, "gu"), (n) => `${n} ne`],
  [new RegExp(`${L}(?:उन्हें|इन्हें)${R}`, "gu"), (n) => `${n} ko`],
  [new RegExp(`${L}(?:वही|वोही|उसी|सेम)\\s+(?:कस्टमर|ग्राहक|वाले|वाला|जी)${R}`, "gu"), (n) => n],
  [new RegExp(`${L}(?:एक और|और एक) काम(?: किया)?${R}`, "gu"), (n) => n],
  // English: "their light", "charged them", "same customer", "fixed the fan there"
  [/\b(?:their|his|her)\b/giu, (n) => `${n}'s`],
  [/\bthem\b/giu, (n) => n],
  [/\b(?:the )?same (?:customer|guy|person|party)\b/giu, (n) => n],
  [/\bthere\b(?!\s+(?:is|was|are|were|will|has|have)\b)/giu, (n) => `at ${n}'s`],
];

/** Does the sentence point back at somebody without naming them? */
export const pointsBack = (text: string): boolean =>
  POINTERS.some(([re]) => {
    re.lastIndex = 0;
    return re.test(text);
  });

/** The sentence with each pointer replaced by the name it stands for ("unke yahan" is "Mehta ji ke yahan"). */
export function nameIn(text: string, name: string): string {
  let out = text;
  for (const [re, as] of POINTERS)
    out = out.replace(re, (...m) => {
      const groups = m.slice(1, -2).filter((g): g is string => typeof g === "string");
      return as(name, groups.at(-1));
    });
  return out.replace(/\s+/gu, " ").trim();
}

/** The focus as a named target: the job's vehicle in a shop of vehicles, else its customer. */
export function focusTarget(f: Focus, ctx: ParseCtx): Understood["target"] {
  const ref =
    f.machine_id !== null && ctx.shopKind === "team"
      ? `v${f.machine_id}`
      : f.customer_id !== null
        ? `c${f.customer_id}`
        : null;
  return {
    named: true,
    job_number: null,
    ref: ref !== null && ctx.entries.some((e) => e.ref === ref) ? ref : null,
    alternatives: [],
    customer_said: f.customer,
    place_said: null,
    vehicle_said: f.vehicle,
    plate_last4: null,
  };
}

// "unhi ke yahan", "इसी के यहाँ": the parser can take the pointer itself for a new customer's name
const POINTER_NAME =
  /^(?:unhi|usi|inhi|isi|wahi|wohi|vahi|vohi|unke|uske|inke|iske|unka|uska|unki|uski|उन्हीं|उसी|इन्हीं|इसी|वही|उनके|उसके|इनके|इसके)(?:\s+(?:ji|जी))?$/iu;

/** Nothing in the reading names a customer, a vehicle or a job (a pointer read as a name is nobody). */
export const namesNobody = (t: Understood["target"]): boolean =>
  t.ref === null &&
  t.job_number === null &&
  t.alternatives.length === 0 &&
  t.vehicle_said === null &&
  (t.customer_said === null ? !t.named : POINTER_NAME.test(t.customer_said.trim()));

/** The same target with nobody in it. */
export const nobody = (t: Understood["target"]): Understood["target"] => ({
  ...t,
  named: false,
  customer_said: null,
});
