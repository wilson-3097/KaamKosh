// Checks by code (design 4.3): the rows that apply on both paths. The three rows about the
// model's output are at the end of this file (checkModelOutput, used by the model adapter). "Only a manager confirms" (reply 33) arrives
// with P1 item 3 (plan decision 13), so it is never returned here.

import { sameLoose, sameStrict } from "./names.ts";
import { tokenize } from "./numbers.ts";
import { findAmounts, parse } from "./parser.ts";
import type { Note, ParseCtx, Understood } from "./types.ts";

const TEXT_FIELDS = ["complaint", "diagnosis", "work_done", "needs"] as const;

export function check(
  u: Understood,
  text: string,
  ctx: ParseCtx,
): { u: Understood; notes: Note[] } | { reject: 19 | 33 } {
  const out = structuredClone(u);
  const notes: Note[] = [];
  const f = out.fields;
  const said = new Set(tokenize(text).tokens.map((t) => t.norm));
  const fromTranscript = (value: string) => tokenize(value).tokens.every((t) => said.has(t.norm));
  // A new job saves only its complaint as text; due and assignee are checked where they are applied.
  if (out.intent === "new_job") {
    if (f.complaint !== null && !fromTranscript(f.complaint)) f.complaint = null;
    return { u: out, notes };
  }
  // A correction's value must be said: an amount the rules find, or text made of the transcript's words.
  if (out.intent === "correct" && out.correct) {
    const v = out.correct.value;
    const ok =
      out.correct.field === "amount"
        ? findAmounts(text, ctx).includes(Number(v))
        : out.correct.field === "status" || fromTranscript(String(v));
    if (!ok) out.correct = null;
    return { u: out, notes };
  }
  // Other intents are the pipeline's business; only a record to save is checked here.
  if (out.intent !== "update_job") return { u: out, notes };

  if (f.amount !== null) {
    const found = findAmounts(text, ctx);
    if (!found.includes(f.amount)) {
      // the amount is not a number the rules find in the transcript
      f.amount = null;
      f.amount_kind = null;
      notes.push("amount_dropped");
    } else if (new Set(found).size > 1) {
      // two different amounts: keep the first, with the payment of its clause
      f.amount = found[0] ?? f.amount;
      f.payment = parse(text, ctx).fields.payment;
      notes.push("two_amounts");
    }
  }

  // Each text field is made of words from the transcript. One that is not is dropped, and the
  // transcript is stored as the work done (the words are never lost, nothing is invented).
  let invented = false;
  for (const key of TEXT_FIELDS) {
    const value = f[key];
    if (value !== null && !fromTranscript(value)) {
      f[key] = null;
      invented = true;
    }
  }
  if (invented && f.work_done === null) f.work_done = text.trim();

  // something to save: a finding, work, a need, an amount, a payment or a status
  const something = [f.diagnosis, f.work_done, f.needs, f.amount, f.payment, f.status].some(
    (v) => v !== null,
  );
  return something ? { u: out, notes } : { reject: 19 };
}

// ---------------------------------------------------------------- the model's output (design 4.3, first three rows)

const INTENTS = [
  "update_job",
  "ask_history",
  "undo",
  "unknown",
  "new_job",
  "correct",
  "ask_count",
  "ask_today",
  "confirm_jobs",
];
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const sameKeys = (o: Record<string, unknown>, keys: string[]) =>
  Object.keys(o).length === keys.length && keys.every((k) => k in o);
const strOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";
const oneOf = (v: unknown, allowed: (string | null)[]) => allowed.includes(v as string | null);
const strArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

/** A strict parse of the fixed shape of design 4.2: known intent, known enums, no extra or missing field. */
function parseShape(raw: unknown): Understood | null {
  if (!isObj(raw) || !sameKeys(raw, ["intent", "target", "fields", "correct", "count_type"]))
    return null;
  const { intent, target: t, fields: f, correct, count_type } = raw;
  if (typeof intent !== "string" || !INTENTS.includes(intent)) return null;
  if (
    !isObj(t) ||
    !sameKeys(t, [
      "named",
      "job_number",
      "ref",
      "alternatives",
      "customer_said",
      "place_said",
      "vehicle_said",
      "plate_last4",
    ])
  )
    return null;
  if (typeof t.named !== "boolean" || !(t.job_number === null || Number.isInteger(t.job_number)))
    return null;
  if (
    !strOrNull(t.ref) ||
    !strArray(t.alternatives) ||
    !strOrNull(t.customer_said) ||
    !strOrNull(t.place_said) ||
    !strOrNull(t.vehicle_said) ||
    !strOrNull(t.plate_last4)
  )
    return null;
  if (
    !isObj(f) ||
    !sameKeys(f, [
      "complaint",
      "diagnosis",
      "work_done",
      "parts",
      "needs",
      "amount",
      "amount_kind",
      "payment",
      "status",
      "due",
      "assignee_said",
    ])
  )
    return null;
  if (
    !strOrNull(f.complaint) ||
    !strOrNull(f.diagnosis) ||
    !strOrNull(f.work_done) ||
    !strOrNull(f.needs) ||
    !strOrNull(f.due) ||
    !strOrNull(f.assignee_said) ||
    !strArray(f.parts)
  )
    return null;
  if (!(f.amount === null || (Number.isInteger(f.amount) && (f.amount as number) > 0))) return null;
  if (
    !oneOf(f.amount_kind, ["charged", "estimate", "total", null]) ||
    !oneOf(f.payment, ["received", "pending", null]) ||
    !oneOf(f.status, ["in_progress", "waiting_parts", "completed", null])
  )
    return null;
  if (correct !== null) {
    if (!isObj(correct) || !sameKeys(correct, ["field", "value"])) return null;
    if (
      !oneOf(correct.field, ["amount", "status", "work_done", "diagnosis"]) ||
      !(typeof correct.value === "string" || typeof correct.value === "number")
    )
      return null;
  }
  if (
    !oneOf(count_type, ["open", "overdue", "waiting_parts", "awaiting_ok", "payment_pending", null])
  )
    return null;
  return structuredClone(raw) as Understood;
}

/** Was something of this entry (its customer, its vehicle or its plate) said? A loose compare over one or two words. */
function entryMentioned(e: ParseCtx["entries"][number], text: string): boolean {
  const toks = tokenize(text).tokens;
  if (e.plate_last4 && toks.some((t) => t.norm === e.plate_last4)) return true;
  for (let i = 0; i < toks.length; i++) {
    for (const n of [1, 2]) {
      const said = toks
        .slice(i, i + n)
        .map((t) => t.text)
        .join(" ");
      if (said === "" || toks.length < i + n) continue;
      if (
        e.customer &&
        (sameStrict(said, { name: e.customer, spoken: e.customer_spoken }) ||
          sameLoose(said, e.customer))
      )
        return true;
      if (
        e.vehicle &&
        (sameStrict(said, { name: e.vehicle, spoken: e.vehicle_spoken }) ||
          sameLoose(said, e.vehicle))
      )
        return true;
    }
  }
  return false;
}

/**
 * The model's raw output, checked. null means "use the rules parser". A ref that was not in the list sent is
 * treated as not found; a ref whose customer, vehicle and plate are all absent from the transcript becomes an
 * alternative (so the speaker is asked, never guessed for).
 */
export function checkModelOutput(raw: unknown, text: string, ctx: ParseCtx): Understood | null {
  const u = parseShape(raw);
  if (!u) return null;
  const listed = new Set(ctx.entries.map((e) => e.ref));
  const t = u.target;
  t.alternatives = [...new Set(t.alternatives.filter((r) => listed.has(r)))].slice(0, 3);
  if (t.ref !== null) {
    const entry = ctx.entries.find((e) => e.ref === t.ref);
    if (!entry) {
      t.ref = null;
    } else if (!entryMentioned(entry, text)) {
      t.alternatives = [...new Set([entry.ref, ...t.alternatives])].slice(0, 3);
      t.ref = null;
    }
  }
  return u;
}
