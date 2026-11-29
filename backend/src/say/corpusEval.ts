// Reads a corpus row the way the save would (the rules, then the checks) and says how it went. A row's expectation is
// what the speaker means (see corpus/README.md). The classes keep a refusal apart from a wrong save: asking again is
// a cost, saving the wrong customer or the wrong amount is a bug.
import { check } from "./checks.ts";
import { SOLO_CTX, TEAM_CTX } from "./fixtures.ts";
import { parse } from "./parser.ts";
import type { ParseCtx, Understood } from "./types.ts";

export type CorpusExpect = {
  intent?: string;
  ref?: string | null;
  amount?: number | null;
  amount_kind?: "charged" | "estimate" | "total" | null;
  payment?: "received" | "pending" | null;
  status?: "in_progress" | "waiting_parts" | "completed" | null;
  due?: string | null;
  paid_now?: number | null;
  discount?: number | null;
  ambiguous?: boolean;
  unknown_customer?: boolean;
};
export type CorpusRow = {
  id: string;
  lang: string;
  style: string;
  ctx: "team" | "solo";
  text: string;
  expect: CorpusExpect;
  note?: string;
};

export const ctxOf = (row: CorpusRow): ParseCtx => (row.ctx === "team" ? TEAM_CTX : SOLO_CTX);

/** What the rules and checks read from the sentence. */
export function readRow(row: CorpusRow, u0?: Understood): Understood {
  const ctx = ctxOf(row);
  const u = u0 ?? parse(row.text, ctx);
  const c = check(u, row.text, ctx);
  return "u" in c ? c.u : u;
}

export type Verdict = {
  ok: boolean;
  /** a field with a value that differs from what was meant: a wrong save if the sentence is saved */
  wrong: string[];
  /** a field meant but not read: the speaker is asked again */
  missed: string[];
};

const FIELDS = [
  "intent",
  "ref",
  "amount",
  "amount_kind",
  "payment",
  "status",
  "due",
  "paid_now",
  "discount",
] as const;

/** Compare a reading with an expectation. A null where something was meant is a miss; a different value is wrong. */
export function judge(row: CorpusRow, u: Understood): Verdict {
  const e = row.expect;
  const got: Record<string, unknown> = {
    intent: u.intent,
    ref: u.target.ref,
    amount: u.fields.amount,
    amount_kind: u.fields.amount_kind,
    payment: u.fields.payment,
    status: u.fields.status,
    due: u.fields.due,
    paid_now: u.paid_now ?? null,
    discount: u.discount ?? null,
  };
  const wrong: string[] = [];
  const missed: string[] = [];
  for (const k of FIELDS) {
    if (!(k in e)) continue;
    const want = e[k] ?? null;
    const have = got[k] ?? null;
    if (want === have) continue;
    if (k === "intent") {
      // an unreadable sentence is a refusal; any other intent in its place is a wrong reading
      (have === "unknown" ? missed : wrong).push(`${k}: wanted ${want}, read ${have}`);
    } else if (have === null) missed.push(`${k}: wanted ${want}, read null`);
    else wrong.push(`${k}: wanted ${want}, read ${have}`);
  }
  // a customer who is not in the list, or is ambiguous, must never be given a ref
  if ((e.unknown_customer || e.ambiguous) && u.target.ref !== null)
    wrong.push(`ref: ${e.ambiguous ? "ambiguous" : "unknown customer"}, read ${u.target.ref}`);
  return { ok: wrong.length === 0 && missed.length === 0, wrong, missed };
}
