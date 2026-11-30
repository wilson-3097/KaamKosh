// Reads a generated sentence the way the app reads a typed one with no model (decide(): the normalisers, the rules,
// the checks) and compares each field with the truth. A field is "ok", "missed" (nothing read, so the app asks) or
// "wrong" (a different value: a wrong save).
import { check } from "../../src/say/checks.ts";
import { devaEnglish } from "../../src/say/devaEnglish.ts";
import { SOLO_CTX } from "../../src/say/fixtures.ts";
import { moneyWords } from "../../src/say/moneyWords.ts";
import { sameLoose } from "../../src/say/names.ts";
import { parse } from "../../src/say/parser.ts";
import type { Understood } from "../../src/say/types.ts";
import type { PayState, Row } from "./generate.ts";

export const FIELDS = [
  "intent",
  "customer",
  "amount",
  "pay",
  "paid",
  "parts_cost",
  "cost_items",
  "items",
  "profit",
  "status",
  "work",
] as const;
export type Field = (typeof FIELDS)[number];
export type Mark = "ok" | "missed" | "wrong";
export type Scored = { marks: Partial<Record<Field, Mark>>; got: Record<string, unknown> };

export function read(text: string): Understood | null {
  const t = moneyWords(devaEnglish(text));
  const c = check(parse(t, SOLO_CTX), t, SOLO_CTX);
  return "u" in c ? c.u : null;
}

/** A name as a careful listener would write it: the honorific and the spelling of a transliteration do not matter. */
const sameName = (got: string, want: string[]) =>
  want.some((w) =>
    sameLoose(got.replace(/(ji|sahab|bhai)$/i, ""), w.replace(/(ji|sahab|bhai|जी|साहब|भाई)$/, "")),
  );
const MONEY_IN_WORK =
  /\d|\b(charged?|took|paid|costed?|liye|mile|rupees?|rupaye|bill|advance|baaki|kharcha|lage|laga)\b|लिए|मिले|बाकी|खर्चा|लगे|लगा/i;

export function score(row: Row): Scored {
  const t = row.truth;
  const u = read(row.text);
  const marks: Scored["marks"] = {};
  if (u?.intent !== "update_job") {
    marks.intent = u ? "wrong" : "missed";
    return { marks, got: { intent: u?.intent ?? "rejected" } };
  }
  marks.intent = "ok";
  const f = u.fields;
  const pay: PayState =
    u.paid_now !== undefined && u.paid_now !== f.amount
      ? "part"
      : f.payment === "received"
        ? "full"
        : f.payment === "pending"
          ? "pending"
          : "none";
  const paid =
    pay === "part"
      ? (u.paid_now ?? null)
      : pay === "full"
        ? (u.paid_now ?? f.amount)
        : pay === "pending"
          ? 0
          : null;
  const cost =
    f.parts_cost ?? (u.loss !== undefined && f.amount !== null ? f.amount + u.loss : null);
  const got = {
    customer: u.target.customer_said,
    amount: f.amount,
    pay,
    paid,
    parts_cost: cost,
    cost_items: u.cost_items && u.cost_items.length > 1 ? u.cost_items.map((c) => c.amount) : null,
    items: u.items && u.items.length > 1 ? u.items.map((c) => c.amount) : null,
    profit: f.amount !== null && cost !== null ? f.amount - cost : null,
    status: f.status,
    work: f.work_done,
    unclear: u.amount_unclear ?? false,
  };
  // null wanted and something read: wrong; something wanted and null read: missed
  const cmp = (want: unknown, have: unknown, none: unknown = null): Mark =>
    JSON.stringify(want) === JSON.stringify(have) ? "ok" : have === none ? "missed" : "wrong";
  marks.customer =
    t.customer === null
      ? got.customer === null
        ? "ok"
        : "wrong"
      : got.customer === null
        ? "missed"
        : sameName(got.customer, t.customer)
          ? "ok"
          : "wrong";
  marks.amount = cmp(t.amount, got.amount);
  marks.pay = cmp(t.pay, got.pay, "none");
  marks.paid = cmp(t.paid, got.paid);
  marks.parts_cost = cmp(t.parts_cost, got.parts_cost);
  if (t.cost_items) marks.cost_items = cmp(t.cost_items, got.cost_items);
  if (t.items) marks.items = cmp(t.items, got.items);
  if (t.profit !== null) marks.profit = cmp(t.profit, got.profit);
  // work said done with no status word: "completed" is what a listener hears too
  marks.status =
    t.status === null && t.nouns.length > 0 && got.status === "completed"
      ? "ok"
      : cmp(t.status, got.status);
  if (t.nouns.length) {
    const w = (got.work ?? "").toLowerCase();
    marks.work =
      w === ""
        ? "missed"
        : t.nouns.every((forms) =>
              forms.some((x) => w.replace(/\s+/g, "").includes(x.replace(/\s+/g, ""))),
            ) && !MONEY_IN_WORK.test(w)
          ? "ok"
          : "wrong";
  }
  return { marks, got };
}

/** The fields that make the saved money and the job right: every one but the work text. */
export const STRICT: Field[] = FIELDS.filter((f) => f !== "work");
export const passes = (s: Scored, fields: readonly Field[] = STRICT) =>
  fields.every((f) => s.marks[f] === undefined || s.marks[f] === "ok");
