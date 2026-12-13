// kn, bn, ta: draft, needs native review.
// The sentence loop (design section 3, steps 2 and 5 to 10). A sentence that is already text goes through fast
// rules, understanding, checks, finding the job, applying and the reply, inside ONE transaction that first takes
// the shop's advisory lock. Nothing in here awaits speech or the model: the route does that before and after.

import { randomUUID } from "node:crypto";
import type { Line } from "@kaamkosh/shared/strings";
import type {
  CostReason,
  Feature,
  HeldResult,
  Mode,
  SayResponse,
  SayScreen,
} from "@kaamkosh/shared/types";
import type { Deps } from "../app.ts";
import { communityAnswer, communityKind } from "../ask/community.ts";
import {
  FEATURES,
  NAHI_UNDO_MS,
  QUESTION_MS,
  RECENT_MS,
  type SpeechLang,
  STALE_CLAIM_MS,
} from "../config.ts";
import type { Db } from "../db.ts";
import { ApiException, badRequest, notFound } from "../errors.ts";
import { hasMeasure as hasMoneyMeasure } from "../insights/askRules.ts";
import { insightAnswer } from "../insights/sayAnswer.ts";
import { communityVoice } from "./communityVoice.ts";
import { notThis } from "./notThis.ts";

/** A question for Ask: about the books (a measure), or about the community (a rate, open jobs, who has a part). */
const hasMeasure = (text: string): boolean => hasMoneyMeasure(text) || communityKind(text) !== null;

import { modeFor } from "../mode.ts";
import type { Auth } from "../routes/auth.ts";
import { lineOf, type ShopDb, shopDb } from "../shopdb.ts";
import { istDay } from "../time.ts";
import { amountSense, type Sense, senseOutcome } from "./amountSense.ts";
import { type OpenQuestion, questionOf } from "./answer.ts";
import {
  applyAddCost,
  applyAssign,
  applyConfirm,
  applyCorrect,
  applyCount,
  applyDecision,
  applyEdit,
  applyEditCostLine,
  applyHistory,
  applyLastFix,
  applyMine,
  applyNewJob,
  applyOnlyPaid,
  applyPayment,
  applyRemove,
  applyRemoveUpdate,
  applySchedule,
  applySetBill,
  applySetCost,
  applySetReceived,
  applySetText,
  applyStatus,
  applyUndo,
  applyUpdate,
  applyVoiceDecision,
  correctToday,
  isLocked,
  jobOfFound,
  type LangReq,
  type LastChange,
  learnSpelling,
  makeNew,
  namedMoney,
  pickJob,
  type Spent,
} from "./apply.ts";
import { CARRY_TURNS, type Carry, continues, withCarry } from "./carry.ts";
import { check } from "./checks.ts";
import { devaEnglish } from "./devaEnglish.ts";
import { fastRule } from "./fastRules.ts";
import { type Focus, focusTarget, nameIn, namesNobody, nobody, pointsBack } from "./focus.ts";
import {
  applyJobSpeech,
  namesAnother,
  otherJobOutcome,
  senseOfJobSpeech,
} from "./jobVoiceApply.ts";
import { CORRECTION_START, findPhrase, matchAt, QUESTION_WORDS } from "./lexicon.ts";
import { readMoneyFix } from "./moneyFix.ts";
import { askOutcome, COST_CHECK_ASK, costCheck } from "./moneyGuard.ts";
import { moneyWords } from "./moneyWords.ts";
import { tokenize } from "./numbers.ts";
import { bindToOpenJob } from "./openJob.ts";
import { parse } from "./parser.ts";
import { heardOf, heldReceipt, reasonCode, receiptOf, replyLangOf } from "./receipt.ts";
import * as reply from "./reply.ts";
import { addedReadBack } from "./reply.ts";
import { openChatLine } from "./replyAsk.ts";
import { buildCtx, resolve } from "./resolve.ts";
import {
  emptyUnderstood,
  type Found,
  type Intent,
  type Note,
  type Outcome,
  type Req,
  type Understood,
} from "./types.ts";

export type SayInput = {
  text: string;
  screen: SayScreen;
  source: "typed" | "choice" | "voice" | "device_speech";
  jobId: number | null;
  create: boolean; // P1 item 1
  clientId: string;
  /** Phase 6: for a spoken sentence, the words exactly as heard (not cut) and the engine that heard them. */
  raw?: string;
  engine?: string;
  /** The language the speech engine heard, when it said (it decides the reply's language before the script does). */
  spokenLang?: SpeechLang;
  /** The language a typed or browser-heard sentence was said in, as the app says. Stored only: it does not change the reply's language. */
  lang?: SpeechLang;
  /** The claim's created_at, from `claim`: the token that lets this run store its response. */
  claimedAt: string;
  /** P1 item 7: heard in the 4 s after a reply. Only an undo or a correction counts; anything else is dropped. */
  inCancelWindow?: boolean;
  /** P1 item 7: the open question was answered "nahi". Reply 30, nothing saved. */
  declined?: Line;
  /** The route repaired a number in what was heard (a slipped digit): a held save of it needs a person's yes. */
  numbersRepaired?: boolean;
  /** The conversation before this sentence (carry.ts), read once by the route so a held save commits the same way. */
  carry?: Carry | null;
  /** The customer and job this session last touched (focus.ts), read once by the route like `carry`. */
  focus?: Focus | null;
};

// A P1 intent whose feature is not switched on in FEATURES gets reply 21 (design 4.1, plan decision 13).
const FEATURE_OF: Partial<Record<Intent, Feature>> = {
  new_job: "new_job",
  correct: "correct",
  ask_count: "manager",
  ask_today: "manager",
  confirm_jobs: "manager",
  decide: "cost_request",
};
export const on = (f: Feature) => FEATURES.includes(f);
const built = (u: Understood) => {
  const f = u.count_type === "payment_pending" ? "money" : FEATURE_OF[u.intent]; // "paisa baaki" is P1 item 5
  return f === undefined || on(f);
};

const errorOutcome = (line: Line): Outcome => ({
  card: { kind: "error", retry: false, doubt: false },
  reply: line,
});

// ---------------------------------------------------------------- once only (design 3, step 2)

/** `token` is the row's created_at: a run stores or releases only the row it claimed, never one taken over since. */
export type Claim =
  | { state: "run"; token: string }
  | { state: "done"; response: SayResponse }
  | { state: "busy" };

/**
 * Inserts the request_log row for (session, client id), or reports what is already there. `route` names the
 * route: an id already used on another route is a 400, never that route's replay (a row from before the column,
 * route null, counts as this route's).
 */
export async function claim(
  db: Db,
  sessionId: string,
  clientId: string,
  userId: number,
  now: Date,
  route = "say",
): Promise<Claim> {
  const stale = new Date(now.getTime() - STALE_CLAIM_MS).toISOString();
  const token = now.toISOString();
  // One statement: a new row, or the takeover of a row with no response that is old enough, is ours to run.
  const mine = await db.query(
    `INSERT INTO request_log (session_id, client_id, user_id, created_at, route) VALUES ($1, $2, $3, $4, $6)
     ON CONFLICT (session_id, client_id) DO UPDATE
       SET created_at = EXCLUDED.created_at, user_id = EXCLUDED.user_id, route = EXCLUDED.route
       WHERE request_log.response IS NULL AND request_log.created_at <= $5
         AND coalesce(request_log.route, EXCLUDED.route) = EXCLUDED.route
     RETURNING 1`,
    [sessionId, clientId, userId, token, stale, route],
  );
  if (mine.length > 0) return { state: "run", token };
  // The response is stored as text, not jsonb: jsonb reorders keys, and a replay must be byte for byte the same.
  const row = (
    await db.query<{ response: string | null; route: string | null }>(
      "SELECT response, route FROM request_log WHERE session_id = $1 AND client_id = $2",
      [sessionId, clientId],
    )
  )[0];
  if (row && row.route !== null && row.route !== route) throw badRequest();
  if (row?.response) return { state: "done", response: JSON.parse(row.response) as SayResponse };
  return { state: "busy" };
}

/** Deletes this run's row after a failure before saving, so Retry runs again. A row taken over since is left. */
export async function release(
  db: Db,
  sessionId: string,
  clientId: string,
  token: string,
): Promise<void> {
  await db.query(
    "DELETE FROM request_log WHERE session_id = $1 AND client_id = $2 AND created_at = $3 AND response IS NULL",
    [sessionId, clientId, token],
  );
}

/**
 * The once-only rule (design 3, step 2) around one run: a stored response is replayed, a run still going is 409,
 * and a run that fails before saving deletes its claim, so Retry runs again. `run` gets the claim's token.
 */
export async function once<T = SayResponse>(
  deps: Deps,
  auth: Auth,
  clientId: string,
  route: string,
  run: (token: string) => Promise<T>,
): Promise<T> {
  const c = await claim(deps.db, auth.sessionId, clientId, auth.userId, deps.now(), route);
  if (c.state === "done") return c.response as T;
  if (c.state === "busy") throw new ApiException(409, "in_progress");
  try {
    return await run(c.token);
  } catch (err) {
    await release(deps.db, auth.sessionId, clientId, c.token).catch(() => {});
    throw err;
  }
}

/**
 * Stores the response on this run's claimed row. Zero rows means the claim was taken over or already answered:
 * a 409, thrown inside the transaction so the work is rolled back and the phone asks again for the stored one.
 */
export async function storeOn(
  q: Db,
  claimed: { sessionId: string; clientId: string; token: string },
  res: { ms: { stt: number; nlu: number; total: number } },
  log: {
    mode: string;
    source: string;
    transcript: string | null;
    intent: string;
    outcome: string | null;
  },
): Promise<void> {
  const rows = await q.query(
    `UPDATE request_log SET response = $4, mode = $5, source = $6, transcript = $7, intent = $8, outcome = $9,
            ms_stt = $10, ms_nlu = $11, ms_total = $12
      WHERE session_id = $1 AND client_id = $2 AND created_at = $3 AND response IS NULL
      RETURNING 1`,
    [
      claimed.sessionId,
      claimed.clientId,
      claimed.token,
      JSON.stringify(res),
      log.mode,
      log.source,
      log.transcript,
      log.intent,
      log.outcome,
      res.ms.stt,
      res.ms.nlu,
      res.ms.total,
    ],
  );
  if (rows.length === 0) throw new ApiException(409, "in_progress");
}

/** Stores a response that came from no sentence (nothing heard), so a replay of the same id returns it. */
export function storeResponse(
  db: Db,
  claimed: { sessionId: string; clientId: string; token: string },
  res: SayResponse,
  source: string,
): Promise<void> {
  return storeOn(db, claimed, res, {
    mode: `${res.mode.speech}/${res.mode.nlu}`,
    source,
    transcript: res.transcript,
    intent: res.intent,
    outcome: res.card?.kind ?? null,
  });
}

// ---------------------------------------------------------------- the session's last change (design 6.3)

export async function readLastChange(db: Db, sessionId: string): Promise<LastChange | null> {
  const rows = await db.query<{ last: LastChange | null }>(
    "SELECT context -> 'last' AS last FROM session WHERE id = $1",
    [sessionId],
  );
  return rows[0]?.last ?? null;
}

/** How many saves one session can take back, newest first (design 6.3 kept one). */
export const UNDO_DEPTH = 5;

/** The session's undo stack, newest first. A session saved before the stack existed has only its `last`. */
export async function readUndoStack(db: Db, sessionId: string): Promise<LastChange[]> {
  const rows = await db.query<{ stack: LastChange[] | null; last: LastChange | null }>(
    "SELECT context -> 'undo_stack' AS stack, context -> 'last' AS last FROM session WHERE id = $1",
    [sessionId],
  );
  return rows[0]?.stack ?? (rows[0]?.last ? [rows[0].last] : []);
}

/** Writes keys of the session's context in one statement: a null value removes its key. */
async function setContext(
  db: Db,
  sessionId: string,
  values: Record<string, unknown>,
): Promise<void> {
  const keys = Object.keys(values);
  if (keys.length === 0) return;
  const drop = keys.filter((k) => values[k] === null);
  const put = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null));
  await db.query("UPDATE session SET context = (context - $2::text[]) || $3::jsonb WHERE id = $1", [
    sessionId,
    drop,
    JSON.stringify(put),
  ]);
}

/** The session's open question (design 6.4), or null once it is older than QUESTION_MS. */
export async function readQuestion(
  db: Db,
  sessionId: string,
  now: Date,
): Promise<OpenQuestion | null> {
  const rows = await db.query<{ q: OpenQuestion | null }>(
    "SELECT context -> 'question' AS q FROM session WHERE id = $1",
    [sessionId],
  );
  const q = rows[0]?.q;
  return q && now.getTime() - new Date(q.at).getTime() < QUESTION_MS ? q : null;
}

type Touched = { job_id: number; at: string };

/** The 2-minute rule: the job this session saved on or asked about, when that was under RECENT_MS ago and it still exists. */
async function recentJob(
  q: Db,
  shop: ShopDb,
  sessionId: string,
  now: Date,
): Promise<number | null> {
  const rows = await q.query<{ touched: Touched | null }>(
    "SELECT context -> 'touched' AS touched FROM session WHERE id = $1",
    [sessionId],
  );
  const t = rows[0]?.touched;
  if (!t || now.getTime() - new Date(t.at).getTime() >= RECENT_MS) return null;
  return (await shop.jobFacts(t.job_id)) ? t.job_id : null;
}

// ---------------------------------------------------------------- the loop

/** `touched`: the job this sentence saved on or answered about, for the 2-minute rule. `outcome` null: audio dropped
 * in the hands-free window (reply and card null). `question`: the session's open question to keep, or null to close. */
type Done = {
  intent: string;
  outcome: Outcome | null;
  last: LastChange | null | undefined;
  /** The undo stack index this answer took back (0 = newest): it leaves the stack, a new `last` is pushed after it. */
  undone?: number;
  /** What that undo touched: the older changes of the same job do not count it as "changed since". */
  spent?: Spent;
  touched?: number;
  question?: OpenQuestion | null;
  /** The conversation the next sentence is read with (carry.ts); null ends it. */
  carry?: Carry | null;
  /** The job the next sentence's pronouns point at (focus.ts): the one touched, else the one open on screen. */
  focus?: number;
  /** A payment on an older owed job leaves the 2-minute rule's job where it was. */
  keepTouched?: number;
  /** The next choices a quiet "nahi, doosra wala" takes from; kept in the session until the next save. */
  bank?: Bank | null;
  trace?: Trace;
};

/** Phase 4: the choices left after a save. `jobs` are the customer's other open jobs, in order. */
export type Bank = { u: Understood; notes: Note[]; jobs: number[]; at: string };
/** What one sentence leaves in say_trace: the model's raw reading, the rules' reading, what the checks made of it. */
export type Trace = {
  model?: Understood | null;
  read?: Understood;
  checked?: Understood;
  notes?: Note[];
  bank?: Bank | null;
  /** The sentence was read together with the earlier ones (carry.ts). */
  carried?: boolean;
};
const DROPPED: Done = { intent: "ignored", outcome: null, last: undefined };

type Work = (shop: ShopDb, q: Db, now: Date) => Promise<Done>;

/** The saved card of a commit is not the one read back: the bill, the money received or the kind of card differ. */
class Drift extends Error {
  constructor() {
    super("drift");
  }
}
function drifted(held: SayResponse["card"], now: SayResponse["card"]): boolean {
  if (held?.kind !== "saved") return false;
  if (now?.kind !== "saved") return true;
  const a = held.job;
  const b = now.job;
  return a.total !== b.total || a.paid !== b.paid || a.payment !== b.payment;
}

/** Thrown inside a transaction to roll it back while keeping the response it built (read back, then save). */
class Preview extends Error {
  res: SayResponse;
  constructor(res: SayResponse) {
    super("preview");
    this.res = res;
  }
}

/**
 * One transaction under the shop's lock: do the work, remember the session's last change, store the response
 * on the claimed request_log row. The mode is read first, because it may read the database and no query may
 * wait on the transaction that is open; a caller that already read it, and counted nothing since, passes it.
 */
async function execute(
  deps: Deps,
  auth: Auth,
  meta: {
    clientId: string;
    token: string;
    source: string;
    transcript: string | null;
    raw?: string;
    engine?: string;
    spokenLang?: SpeechLang;
  },
  timing: { stt: number; nlu: number },
  work: Work,
  known?: Mode,
  preview = false,
  expect?: SayResponse["card"],
): Promise<SayResponse> {
  const started = performance.now();
  const mode = known ?? (await modeFor(deps, { id: auth.userId }));
  return deps.db.tx(auth.shopId, async (q): Promise<SayResponse> => {
    const shop = shopDb(q, auth.shopId, deps.now);
    const done = await work(shop, q, deps.now());
    // What an undo checks later (design 6.3): was the job changed or confirmed by anyone since.
    if (done.last && done.last.kind !== "confirm")
      Object.assign(done.last, await shop.undoMark(done.last.job_ids[0] as number));
    const stacked = done.last !== undefined || done.undone !== undefined;
    let stack: LastChange[] = [];
    if (stacked) {
      stack = await readUndoStack(q, auth.sessionId);
      // null without an undo (a decision) is a clean break: nothing older may be reached through it
      if (done.undone !== undefined) {
        const gone = stack[done.undone];
        stack = stack.filter((_, i) => i !== done.undone);
        const spent = done.spent;
        if (gone && spent)
          stack = stack.map((c) =>
            c.job_ids[0] === gone.job_ids[0]
              ? {
                  ...c,
                  skip: {
                    updates: [...(c.skip?.updates ?? []), ...spent.updates],
                    logs: [...(c.skip?.logs ?? []), ...spent.logs],
                  },
                }
              : c,
          );
      } else if (done.last === null) stack = [];
      if (done.last) stack = [{ ...done.last, client_id: meta.clientId }, ...stack];
      stack = stack.slice(0, UNDO_DEPTH);
    }
    await setContext(q, auth.sessionId, {
      ...(stacked && { last: stack[0] ?? null, undo_stack: stack }),
      ...(done.touched !== undefined && {
        touched: { job_id: done.keepTouched ?? done.touched, at: deps.now().toISOString() },
      }),
      ...(done.question !== undefined && { question: done.question }),
      ...(done.carry !== undefined && { carry: done.carry }),
      ...(done.focus !== undefined && {
        focus: { job_id: done.focus, at: deps.now().toISOString() },
      }),
      // A save closes the old bank; the one it made, if any, replaces it.
      ...(stacked && { bank: done.bank ?? null }),
    });
    const spent = Math.max(0, Math.round(performance.now() - started));
    const res: SayResponse = {
      mode,
      transcript: meta.transcript,
      intent: done.intent,
      reply: done.outcome?.reply ?? null,
      ...(done.outcome?.parts && { reply_parts: done.outcome.parts }),
      ...(done.outcome?.insight && { insight: done.outcome.insight }),
      card: done.outcome?.card ?? null,
      ms: { stt: timing.stt, nlu: timing.nlu, total: spent + timing.stt + timing.nlu },
    };
    const jobId = res.card?.kind === "saved" ? res.card.job.id : null;
    const receipt = receiptOf(res, jobId === null ? [] : await shop.items(jobId));
    if (receipt) {
      res.receipt = receipt;
      // A bill far from the shop's usual for that kind of work (a slipped zero, a misheard number) is flagged, not blocked.
      const amountSaid = receipt.changes.some((c) => c.field === "amount");
      if (jobId !== null && amountSaid && receipt.saved) {
        const t = await shop.typicalTotal(jobId);
        if (t && (t.total > 5 * t.usual || t.total * 5 < t.usual))
          receipt.warnings.push({
            code: "amount_unusual",
            text: reply.amountUnusual(t.total, t.usual),
          });
      }
    }
    // A bill that looks implausible beside the parts cost (or a loss) is read back with a check line: flagged, never blocked.
    if (
      res.card?.kind === "saved" &&
      receipt?.saved &&
      // the Yes on the money question (a bill the speaker was just asked about) is not warned about again; another tap is
      !(
        meta.source === "choice" &&
        amountSense({ bill: res.card.job.total, cost: res.card.job.cost })?.severity === "ask"
      ) &&
      receipt.changes.some((c) => c.field === "amount" || c.field === "parts_cost")
    ) {
      const text = costCheck(res.card.job.total, res.card.job.cost);
      if (text) {
        receipt.warnings.push({ code: "money_check", text });
        // the read-back already says the bill and the cost once; only a short ask is added to it (the full text stays on screen)
        if (res.reply)
          res.reply = Object.fromEntries(
            Object.entries(res.reply).map(([k, v]) => [
              k,
              `${v} ${COST_CHECK_ASK[k as keyof Line] ?? ""}`.trim(),
            ]),
          ) as typeof res.reply;
      }
    }
    const heard = heardOf(meta.transcript, res.card);
    if (heard) res.heard = heard;
    const lang = replyLangOf(meta.transcript, meta.spokenLang);
    if (lang) res.reply_lang = lang;
    // A held sentence saved later must come to what was read back; if the books moved meanwhile (another phone added
    // to the job, a name now fits two customers), nothing is saved and the speaker says it again.
    if (expect !== undefined && drifted(expect, res.card)) throw new Drift();
    // A preview builds the reply and the card, then rolls everything back: nothing is kept.
    if (preview) throw new Preview(res);
    if (done.trace && done.outcome !== null) {
      const t = done.trace;
      await q.query(
        "INSERT INTO say_trace (shop_id, user_id, client_id, source, heard, intent, outcome, model, read, checked, notes, bank, heard_raw, engine) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
        [
          auth.shopId,
          auth.userId,
          meta.clientId,
          meta.source,
          meta.transcript,
          done.intent,
          done.outcome.card.kind,
          JSON.stringify(t.model ?? null),
          JSON.stringify(t.read ?? null),
          JSON.stringify(t.checked ?? null),
          JSON.stringify(t.notes ?? []),
          JSON.stringify(done.bank ?? t.bank ?? null),
          meta.raw ?? meta.transcript,
          meta.engine ?? null,
        ],
      );
    }
    await storeOn(
      q,
      { sessionId: auth.sessionId, clientId: meta.clientId, token: meta.token },
      res,
      {
        mode: `${mode.speech}/${mode.nlu}`,
        source: meta.source,
        transcript: meta.transcript,
        intent: done.intent,
        outcome: done.outcome?.card.kind ?? null,
      },
    );
    return res;
  });
}

/**
 * `understood` is the model's reading, when there was one (Task D3). `timing` carries the speech and model
 * milliseconds. The claim for (session, client id) must already be held: this stores the response on it.
 */
export async function runSentence(
  input: SayInput,
  auth: Auth,
  deps: Deps,
  understood?: Understood | null,
  timing: { stt: number; nlu: number } = { stt: 0, nlu: 0 },
  mode?: Mode,
  hold = false,
  expect?: SayResponse["card"],
): Promise<SayResponse> {
  const meta = {
    clientId: input.clientId,
    token: input.claimedAt,
    source: input.source,
    transcript: input.text,
    raw: input.raw,
    engine: input.engine,
    spokenLang: input.spokenLang,
  };
  const work: Work = async (shop, q, now) => {
    if (input.jobId !== null && (await shop.jobFacts(input.jobId)) === null) throw notFound();
    const req: LangReq = {
      sessionId: auth.sessionId,
      userId: auth.userId,
      clientId: input.clientId,
      transcript: input.text,
      source: input.source,
      role: auth.role,
      lang: input.spokenLang ?? input.lang,
    };
    const trace: Trace = { model: understood ?? null };
    const done = await decide(input, auth, req, shop, q, understood ?? null, now, trace);
    done.trace = trace;
    // Any sentence but one dropped closes the open question, unless it asked a new one (design 6.4).
    if (on("hands_free") && done.question === undefined && done.outcome !== null)
      done.question = null;
    if (done.outcome !== null && done.carry === undefined)
      done.carry = carryAfter(input, done, trace, now);
    // the job a "unke", "their" or a bare "300 aur" said next is about: the one touched, else the page's own
    if (done.outcome !== null) {
      const page = input.create ? undefined : (input.jobId ?? undefined);
      done.focus = done.touched ?? page;
      // a payment that lands on an older owed job ("unhone 300 diye") leaves the focus on the job being talked about
      const read = trace.read;
      if (
        input.focus &&
        done.touched !== undefined &&
        done.touched !== input.focus.job_id &&
        read?.intent === "update_job" &&
        !read.target.customer_said && // a sentence that named the customer moves the focus to them
        read.fields.payment === "received" &&
        done.outcome.card.kind === "saved" &&
        !done.outcome.card.is_new &&
        !read.fields.status &&
        read.fields.parts_cost === null
      )
        done.focus = done.keepTouched = input.focus.job_id;
    }
    return done;
  };
  if (hold) {
    try {
      await execute(deps, auth, meta, timing, work, mode, true);
    } catch (err) {
      if (!(err instanceof Preview)) throw err;
      // Only a sentence that would save something is held; a question, an answer or an error runs as usual.
      // A removal is held too: read back, then done when the countdown ends.
      if (
        err.res.card?.kind === "saved" ||
        (REMOVALS.includes(err.res.intent) && err.res.card?.kind === "done")
      )
        return hold_(deps, auth, input, understood ?? null, err.res);
    }
  }
  return execute(deps, auth, meta, timing, work, mode, false, expect);
}

const REFUSALS = new Set([
  "not_allowed",
  "job_locked",
  "undo_refused",
  "nothing_to_undo",
  "not_by_voice",
  "not_available",
  "already_answered",
  "reason_needed",
  "nothing_to_decide",
]);
const CARRIES = new Set(["unknown", "update_job", "new_job", "correct"]);
/**
 * What the next sentence is read with (carry.ts): a sentence that was not understood or was asked about, or a save
 * with its amount unclear, starts or goes on with the conversation; anything else ends it. A job page keeps its own
 * context (the page's job), so it neither reads nor leaves one.
 */
function carryAfter(input: SayInput, done: Done, trace: Trace, now: Date): Carry | null {
  const card = done.outcome?.card;
  if (!card || input.screen === "job" || !CARRIES.has(done.intent)) return null;
  const notes = trace.notes ?? [];
  const unclear =
    card.kind === "saved" && (notes.includes("amount_dropped") || notes.includes("two_amounts"));
  if (card.kind !== "error" && card.kind !== "question" && !unclear) return null;
  // a refusal ("This job is closed", "not allowed") is an answer, not a sentence missing a part: nothing to go on with
  if (card.kind === "error" && REFUSALS.has(reasonCode(done.outcome?.reply.en ?? "") ?? ""))
    return null;
  const before = trace.carried ? (input.carry?.texts ?? []) : [];
  return {
    at: now.toISOString(),
    client_id: input.clientId,
    texts: [...before.filter((t) => t !== input.text), input.text].slice(-CARRY_TURNS),
    asked: done.outcome?.reply.en ?? null,
    ...(unclear && card.kind === "saved" && { job_id: card.job.id }),
  };
}

/** A cancel or a stop ends the conversation too. */
const endCarry = (db: Db, sessionId: string) => setContext(db, sessionId, { carry: null });

// ---------------------------------------------------------------- read back, then save (voice-first plan, Phase 1b)

export const HELD_COMMIT_MS = 4_000;
/** The server saves a held sentence whose app never called back after this long. */
export const HELD_SWEEP_MS = 20_000;

/** The reply without its closing "Saved.": nothing is saved yet, so it only reads the facts back. */
function readBack(reply: SayResponse["reply"]): SayResponse["reply"] {
  if (!reply) return reply;
  // "Saved" may open the English line ("Saved on job 12", "Saved for Mehta ji") and a note may follow the Hindi one:
  // remove it wherever it is, so a read-back never claims a save that has not happened
  return addedReadBack({
    hi: reply.hi
      .replace(/\s*सेव हो गया[।.]?/gu, "")
      .replace(/\s+/gu, " ")
      .trim(),
    en: reply.en
      .replace(/\bSaved on job\b/u, "On job")
      .replace(/\bSaved for\b/u, "For")
      .replace(/\bSaved:\s*/u, "")
      .replace(/\s*\bSaved\.?/gu, "")
      .replace(/\s+/gu, " ")
      .trim(),
    // the closing "saved" of each script, so a read-back never claims a save that has not happened
    ...(reply.kn !== undefined && { kn: reply.kn.replace(/\s*ಸೇವ್ ಆಯಿತು[.]?/gu, "").trim() }),
    ...(reply.bn !== undefined && { bn: reply.bn.replace(/\s*সেভ হয়েছে[।.]?/gu, "").trim() }),
    ...(reply.ta !== undefined && { ta: reply.ta.replace(/\s*சேவ் ஆனது[.]?/gu, "").trim() }),
  });
}

const REMOVALS = ["remove_job", "remove_update"];
/** "Job 41 (Sharma ji) removed. Say undo..." read back before it is done: "will be removed". */
function removeReadBack(reply: SayResponse["reply"]): SayResponse["reply"] {
  if (!reply) return reply;
  const tail: [keyof typeof reply, RegExp, string][] = [
    ["en", /\s*removed\.\s*Say undo to bring it back\./u, " will be removed."],
    ["hi", /\s*हटा दिया।\s*वापस लाने के लिए undo बोलिए।/u, " हटाया जाएगा।"],
    ["kn", /\s*ತೆಗೆದಿದೆ\.\s*ಮರಳಿ ತರಲು undo ಎಂದು ಹೇಳಿ\./u, " ತೆಗೆಯಲಾಗುವುದು."],
    ["bn", /\s*সরানো হয়েছে।\s*ফিরিয়ে আনতে undo বলুন।/u, " সরানো হবে।"],
    ["ta", /\s*நீக்கப்பட்டது\.\s*மீண்டும் கொண்டுவர undo என்று சொல்லுங்கள்\./u, " நீக்கப்படும்."],
  ];
  const out = { ...reply };
  for (const [l, re, to] of tail) if (out[l] !== undefined) out[l] = out[l].replace(re, to);
  return out;
}

/**
 * Does a held sentence need a person's yes? Codes only, never user text. Undo is never held (it is not read back), so
 * "undo of saved money" is not a reason here.
 */
export function reviewOf(
  res: SayResponse,
  input: SayInput,
  priorPaid: number | null = null,
): { required: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (REMOVALS.includes(res.intent)) reasons.push("removal");
  for (const w of res.receipt?.warnings ?? [])
    if ((w.code === "amount_unusual" || w.code === "money_check") && !reasons.includes(w.code))
      reasons.push(w.code);
  if (res.card?.kind === "saved") {
    const ch = res.card.changes;
    const paying = ch.some((c) => c.field === "amount_kind" && c.value === "payment");
    const said = ch.find((c) => c.field === "amount");
    // what is paid never exceeds the total: a payment that pushes it past the total was cut back. The held work is
    // rolled back, so priorPaid is what was received before this save.
    if (paying && typeof said?.value === "number") {
      const over =
        priorPaid === null
          ? said.value > res.card.job.paid
          : priorPaid + said.value > res.card.job.total;
      if (over) reasons.push("received_over_bill");
    }
  }
  if (input.numbersRepaired) reasons.push("numbers_repaired");
  return { required: reasons.length > 0, reasons };
}

const oldJobReview = (r: { required: boolean; reasons: string[] }, oldJob: number | null) =>
  oldJob === null ? r : { required: true, reasons: [...r.reasons, "old_job"] };

/** "purane job 3 par": the read-back of a change to a finished job of another day names that job. */
function oldJobReadBack(r: SayResponse["reply"], n: number | null): SayResponse["reply"] {
  if (!r || n === null) return r;
  return {
    ...r,
    hi: `पुराने जॉब ${n} पर: ${r.hi}`,
    en: `On old job ${n}: ${r.en}`,
    ...(r.kn !== undefined && { kn: `old job ${n}: ${r.kn}` }),
    ...(r.bn !== undefined && { bn: `old job ${n}: ${r.bn}` }),
    ...(r.ta !== undefined && { ta: `old job ${n}: ${r.ta}` }),
  };
}

async function hold_(
  deps: Deps,
  auth: Auth,
  input: SayInput,
  understood: Understood | null,
  res: SayResponse,
): Promise<SayResponse> {
  const id = randomUUID();
  const jobId = res.card?.kind === "saved" ? res.card.job.id : null;
  const prior =
    jobId === null
      ? null
      : (
          await deps.db.query<{
            paid: number | string;
            status: string;
            completed_at: Date | string | null;
          }>(`SELECT paid, status, completed_at FROM job WHERE id = $1 AND shop_id = $2`, [
            jobId,
            auth.shopId,
          ])
        )[0];
  // A change to a completed job from another day is the person's to confirm, and the read-back names the job.
  const oldJob =
    res.card?.kind === "saved" &&
    !res.card.is_new &&
    prior?.status === "completed" &&
    prior.completed_at !== null &&
    istDay(new Date(prior.completed_at)) !== istDay(deps.now())
      ? res.card.job.number
      : null;
  const held: SayResponse = {
    ...res,
    reply: oldJobReadBack(
      REMOVALS.includes(res.intent) ? removeReadBack(res.reply) : readBack(res.reply),
      oldJob,
    ),
    card: res.card && "can_undo" in res.card ? { ...res.card, can_undo: false } : res.card,
    held: { id, commit_after_ms: HELD_COMMIT_MS },
    review: oldJobReview(reviewOf(res, input, prior ? Number(prior.paid) : null), oldJob),
    ...(res.receipt && { receipt: heldReceipt(res.receipt, id) }),
  };
  // The held row and the claim's response go in together, so a retry that takes the claim over never meets a
  // held row with no response, and one client id holds one sentence only.
  const stored = await deps.db.tx(null, async (q) => {
    const made = await q.query(
      `INSERT INTO held_save (id, session_id, user_id, shop_id, role, client_id, token, input, understood, response, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT (session_id, client_id) DO NOTHING RETURNING 1`,
      [
        id,
        auth.sessionId,
        auth.userId,
        auth.shopId,
        auth.role,
        input.clientId,
        input.claimedAt,
        JSON.stringify(input),
        understood === null ? null : JSON.stringify(understood),
        JSON.stringify(held),
        deps.now().toISOString(),
      ],
    );
    if (made.length === 0) return false;
    await storeResponse(
      q,
      { sessionId: auth.sessionId, clientId: input.clientId, token: input.claimedAt },
      held,
      input.source,
    );
    return true;
  });
  if (!stored) throw new ApiException(409, "in_progress");
  return held;
}

type HeldRow = {
  id: string;
  session_id: string;
  user_id: number;
  shop_id: number;
  role: Auth["role"];
  client_id: string;
  token: string;
  input: SayInput;
  understood: Understood | null;
  response: string;
  state: string;
  result: string | null;
  created_at: string | Date;
};

/** A held sentence whose save still fails this long after it was said is dropped, not retried. */
export const HELD_GIVE_UP_MS = 120_000;

const stateOf = async (db: Db, id: string, sessionId: string | null) =>
  (
    await db.query<HeldRow>(
      "SELECT * FROM held_save WHERE id = $1 AND ($2::text IS NULL OR session_id = $2)",
      [id, sessionId],
    )
  )[0];

/**
 * Saves a held sentence: the save of today, run for real under the shop lock. `sessionId` null is the server's own
 * sweep. Once only: the state moves held to committing in one statement, so two callers never save it twice.
 */
export async function commitHeld(
  deps: Deps,
  id: string,
  sessionId: string | null,
): Promise<HeldResult> {
  const won = await deps.db.query<HeldRow>(
    `UPDATE held_save SET state = 'committing' WHERE id = $1 AND state = 'held' AND ($2::text IS NULL OR session_id = $2)
     RETURNING *`,
    [id, sessionId],
  );
  const row = won[0];
  if (!row) {
    const seen = await stateOf(deps.db, id, sessionId);
    if (!seen) throw notFound();
    if (seen.state === "committing") throw new ApiException(409, "in_progress");
    if (seen.state === "cancelled") return { status: "cancelled", response: null };
    return {
      status: "committed",
      response: JSON.parse(seen.result ?? seen.response) as SayResponse,
    };
  }
  const auth: Auth = {
    sessionId: row.session_id,
    userId: row.user_id,
    shopId: row.shop_id,
    role: row.role,
  };
  const claimed = [row.session_id, row.client_id, row.token];
  let res: SayResponse;
  try {
    // The claim holds the held response; clear it so the real save can store its own on the same request.
    await deps.db.query(
      "UPDATE request_log SET response = NULL WHERE session_id = $1 AND client_id = $2 AND created_at = $3",
      claimed,
    );
    const held = JSON.parse(row.response) as SayResponse;
    res = await runSentence(
      row.input,
      auth,
      deps,
      row.understood,
      undefined,
      undefined,
      false,
      held.card,
    );
  } catch (err) {
    if (err instanceof Drift) return driftedAway(deps, row, claimed);
    // The save rolled back: the sentence waits again, unless it has waited too long (a save that keeps failing,
    // such as one whose job is gone, is dropped rather than retried every second for ever).
    await deps.db.query(
      "UPDATE request_log SET response = $4 WHERE session_id = $1 AND client_id = $2 AND created_at = $3 AND response IS NULL",
      [...claimed, row.response],
    );
    const stale = deps.now().getTime() - new Date(row.created_at).getTime() > HELD_GIVE_UP_MS;
    await deps.db.query("UPDATE held_save SET state = $2 WHERE id = $1 AND state = 'committing'", [
      id,
      stale ? "cancelled" : "held",
    ]);
    throw err;
  }
  // The save is done: from here the row is never put back to held, or the sweep would save it a second time.
  const done = () =>
    deps.db.query("UPDATE held_save SET state = 'committed', result = $2 WHERE id = $1", [
      id,
      JSON.stringify(res),
    ]);
  await done().catch(done);
  return { status: "committed", response: res };
}

/** The commit would have saved something other than what was read back: the sentence is dropped, the speaker asked. */
async function driftedAway(deps: Deps, row: HeldRow, claimed: string[]): Promise<HeldResult> {
  const held = JSON.parse(row.response) as SayResponse;
  const res: SayResponse = {
    ...held,
    intent: "answer",
    reply: {
      hi: "इस बीच जॉब बदल गया, इसलिए कुछ सेव नहीं किया। फिर से बोलिए।",
      en: "The job changed meanwhile, so nothing was saved. Please say it again.",
      kn: "ಈ ನಡುವೆ job ಬದಲಾಯಿತು, ಹಾಗಾಗಿ ಏನೂ ಸೇವ್ ಆಗಿಲ್ಲ. ಮತ್ತೆ ಹೇಳಿ.",
      bn: "এর মধ্যে job বদলে গেছে, তাই কিছু সেভ হয়নি। আবার বলুন।",
      ta: "இதற்கிடையில் job மாறிவிட்டது, அதனால் எதுவும் சேவ் ஆகவில்லை. மீண்டும் சொல்லுங்கள்.",
    },
    card: { kind: "error", retry: false, doubt: true },
    held: undefined,
  };
  delete res.held;
  delete res.receipt;
  delete res.review;
  await deps.db.query(
    "UPDATE request_log SET response = $4 WHERE session_id = $1 AND client_id = $2 AND created_at = $3",
    [...claimed, JSON.stringify(res)],
  );
  await deps.db.query("UPDATE held_save SET state = 'committed', result = $2 WHERE id = $1", [
    row.id,
    JSON.stringify(res),
  ]);
  return { status: "committed", response: res };
}

export async function cancelHeld(deps: Deps, id: string, sessionId: string): Promise<HeldResult> {
  const won = await deps.db.query(
    "UPDATE held_save SET state = 'cancelled' WHERE id = $1 AND state = 'held' AND session_id = $2 RETURNING 1",
    [id, sessionId],
  );
  if (won.length > 0) {
    await endCarry(deps.db, sessionId);
    return { status: "cancelled", response: null };
  }
  const seen = await stateOf(deps.db, id, sessionId);
  if (!seen) throw notFound();
  if (seen.state === "committing") throw new ApiException(409, "in_progress");
  if (seen.state === "cancelled") return { status: "cancelled", response: null };
  return { status: "committed", response: JSON.parse(seen.result ?? seen.response) as SayResponse };
}

/** Whether a held row's stored response says it needs a person's yes. */
function needsReview(response: string): boolean {
  try {
    return (JSON.parse(response) as SayResponse).review?.required === true;
  } catch {
    return false;
  }
}

/**
 * A session's held sentences, oldest first: committed before its next sentence, so the order is kept. One that needs
 * review (a removal, an unusual amount ...) is not saved by another sentence: it is cancelled, only a yes saves it.
 */
export async function commitPending(deps: Deps, sessionId: string): Promise<void> {
  const rows = await deps.db.query<{ id: string; response: string; input: SayInput }>(
    "SELECT id, response, input FROM held_save WHERE session_id = $1 AND state = 'held' ORDER BY created_at",
    [sessionId],
  );
  for (const r of rows) {
    if (needsReview(r.response)) {
      await cancelHeld(deps, r.id, sessionId).catch(() => {});
      // the sentence said over a read-back that waited for a yes ("nahi, 5000") is read with that read-back's words
      if (r.input.screen !== "job")
        await setContext(deps.db, sessionId, {
          carry: {
            at: deps.now().toISOString(),
            client_id: r.input.clientId,
            texts: [...(r.input.carry?.texts ?? []), r.input.text].slice(-CARRY_TURNS),
            asked: null,
          } satisfies Carry,
        });
      continue;
    }
    await commitHeld(deps, r.id, sessionId).catch(() => {});
  }
}

/** A held sentence of the session still waiting, with what is left of its commit_after_ms; null when none. */
export async function heldPending(
  deps: Deps,
  sessionId: string,
): Promise<{ id: string; remaining_ms: number } | null> {
  const rows = await deps.db.query<{ id: string; created_at: string | Date }>(
    "SELECT id, created_at FROM held_save WHERE session_id = $1 AND state = 'held' ORDER BY created_at DESC LIMIT 1",
    [sessionId],
  );
  const r = rows[0];
  if (!r) return null;
  const age = deps.now().getTime() - new Date(r.created_at).getTime();
  return { id: r.id, remaining_ms: Math.max(0, HELD_COMMIT_MS - age) };
}

/**
 * POST /api/held/:id/pause: the person pressed Edit on the read-back. The draft stays held and the server's sweep waits
 * HELD_SWEEP_MS again from now; the app calls it again (every 15 s or so) while the person is still editing, then
 * commits or cancels. A draft already saved or cancelled answers as it stands. Never saves anything.
 */
export async function pauseHeld(
  deps: Deps,
  id: string,
  sessionId: string,
): Promise<{ status: "paused"; sweep_after_ms: number } | HeldResult> {
  const won = await deps.db.query(
    "UPDATE held_save SET created_at = $3 WHERE id = $1 AND state = 'held' AND session_id = $2 RETURNING 1",
    [id, sessionId, deps.now().toISOString()],
  );
  if (won.length > 0) return { status: "paused", sweep_after_ms: HELD_SWEEP_MS };
  const seen = await stateOf(deps.db, id, sessionId);
  if (!seen) throw notFound();
  if (seen.state === "committing") throw new ApiException(409, "in_progress");
  if (seen.state === "cancelled") return { status: "cancelled", response: null };
  return { status: "committed", response: JSON.parse(seen.result ?? seen.response) as SayResponse };
}

/** Cancels every held sentence of the session (a stop must not save one). Returns how many it cancelled. */
export async function cancelAllHeld(deps: Deps, sessionId: string): Promise<number> {
  const rows = await deps.db.query(
    "UPDATE held_save SET state = 'cancelled' WHERE session_id = $1 AND state = 'held' RETURNING 1",
    [sessionId],
  );
  await endCarry(deps.db, sessionId);
  return rows.length;
}

export async function newestHeld(deps: Deps, sessionId: string): Promise<string | null> {
  const rows = await deps.db.query<{ id: string }>(
    "SELECT id FROM held_save WHERE session_id = $1 AND state = 'held' ORDER BY created_at DESC LIMIT 1",
    [sessionId],
  );
  return rows[0]?.id ?? null;
}

/**
 * A commit that died half way (the process stopped) leaves a row "committing". If the save went through, its response
 * is on the claim: the row is marked committed with it. If not, the row waits again to be saved (or dropped as stale).
 */
async function recoverStuck(deps: Deps): Promise<void> {
  const old = new Date(deps.now().getTime() - 60_000).toISOString();
  const rows = await deps.db.query<HeldRow & { saved: string | null }>(
    `SELECT h.*, r.response AS saved FROM held_save h
       LEFT JOIN request_log r ON r.session_id = h.session_id AND r.client_id = h.client_id
      WHERE h.state = 'committing' AND h.created_at <= $1 LIMIT 20`,
    [old],
  );
  for (const r of rows) {
    // the claim's response is cleared at the start of a commit; a non-empty one that is not the held reply is the save
    const done = r.saved !== null && r.saved !== r.response;
    await deps.db.query(
      "UPDATE held_save SET state = $2, result = $3 WHERE id = $1 AND state = 'committing'",
      [r.id, done ? "committed" : "held", done ? r.saved : null],
    );
  }
}

/**
 * The server's own sweep: saves every held sentence older than HELD_SWEEP_MS, except one that needs review (a removal,
 * an unusual amount ...): that one is cancelled, never saved without a yes. Returns how many it saved.
 */
export async function sweepHeld(deps: Deps): Promise<number> {
  await recoverStuck(deps);
  const old = new Date(deps.now().getTime() - HELD_SWEEP_MS).toISOString();
  const rows = await deps.db.query<{ id: string; response: string }>(
    "SELECT id, response FROM held_save WHERE state = 'held' AND created_at <= $1 ORDER BY created_at LIMIT 50",
    [old],
  );
  let n = 0;
  for (const r of rows) {
    if (needsReview(r.response)) {
      await deps.db.query(
        "UPDATE held_save SET state = 'cancelled' WHERE id = $1 AND state = 'held'",
        [r.id],
      );
      continue;
    }
    const out = await commitHeld(deps, r.id, null).catch(() => null);
    if (out?.status === "committed") n += 1;
  }
  return n;
}

/** POST /api/undo: the Undo button. The same once-only rule and transaction as a sentence. */
export function runUndo(
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
  target?: string,
): Promise<SayResponse> {
  return execute(
    deps,
    auth,
    { clientId, token, source: "tap", transcript: null },
    { stt: 0, nlu: 0 },
    async (shop, q, now) => {
      const req: Req = {
        sessionId: auth.sessionId,
        userId: auth.userId,
        clientId,
        transcript: "",
        source: "tap",
        role: auth.role,
      };
      const stack = await readUndoStack(q, auth.sessionId);
      const at = target === undefined ? 0 : stack.findIndex((c) => c.client_id === target);
      // A toast undoes its own save, but not under a newer change to the same job (reply 17).
      const blocked =
        at > 0 &&
        stack.slice(0, at).some((c) => c.job_ids.some((j) => stack[at]?.job_ids.includes(j)));
      const out = blocked
        ? { ...errorOutcome(reply.r17(null, null)), cleared: false }
        : await applyUndo(stack[at] ?? null, req, shop, now);
      return {
        intent: "undo",
        outcome: out,
        last: undefined,
        undone: out.cleared ? at : undefined,
        spent: out.spent,
      };
    },
  );
}

/** PATCH /api/jobs/:id: a field fixed by typing. The same once-only rule and transaction as a sentence. */
export function runEdit(
  jobId: number,
  edit: {
    field:
      | "customer"
      | "vehicle"
      | "complaint"
      | "amount"
      | "finding"
      | "work_done"
      | "parts_cost"
      | "payment"
      | "received";
    value: string;
  },
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
  lang?: SpeechLang,
): Promise<SayResponse> {
  return execute(
    deps,
    auth,
    { clientId, token, source: "typed", transcript: null },
    { stt: 0, nlu: 0 },
    async (shop, _q, now) => {
      if ((await shop.jobFacts(jobId)) === null) throw notFound();
      const req: LangReq = {
        sessionId: auth.sessionId,
        userId: auth.userId,
        clientId,
        transcript: "",
        source: "typed",
        role: auth.role,
        ...(lang && { lang }),
      };
      const { field, value } = edit;
      let out: Awaited<ReturnType<typeof applyEdit>>;
      // An amount typed is the job's bill, whatever else it holds (an estimate, a payment note).
      if (field === "amount" && req.role !== "technician")
        out = await applySetBill(jobId, Number(value), req, shop, now);
      else if (field === "amount") {
        // a technician corrects only their own amount note
        const u = emptyUnderstood("correct");
        u.correct = { field: "amount", value };
        out = await applyCorrect(
          u,
          { kind: "job", job_id: jobId, chosen_by: "page" },
          req,
          shop,
          now,
        );
      } else if (field === "finding" || field === "work_done")
        out = await applySetText(
          jobId,
          field === "finding" ? "diagnosis" : "work_done",
          value,
          req,
          shop,
          now,
        );
      else if (field === "parts_cost")
        out = await applySetCost(jobId, Number(value), req, shop, now);
      else if (field === "received")
        out = await applySetReceived(jobId, Number(value), req, shop, now);
      else if (field === "payment") {
        // the money is the manager's or the owner's, as the मिले button is
        if (req.role === "technician") out = { ...errorOutcome(reply.r33()), change: null };
        else
          out = await applyPayment(
            jobId,
            req,
            shop,
            now,
            value === "paid" ? undefined : Number(value),
          );
      } else out = await applyEdit(jobId, { field, value }, req, shop, now);
      return {
        intent: "correct",
        outcome: out,
        last: out.change ?? undefined,
        touched: out.change?.job_ids[0],
      };
    },
  );
}

/** DELETE /api/jobs/:id: a soft delete, taken back by Undo. */
export function runRemove(
  jobId: number,
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
): Promise<SayResponse> {
  const meta = { clientId, token, source: "tap", transcript: null };
  return execute(deps, auth, meta, { stt: 0, nlu: 0 }, async (shop, _q, now) => {
    if ((await shop.jobFacts(jobId)) === null) throw notFound();
    const out = await applyRemove(
      { kind: "job", job_id: jobId, chosen_by: "page" },
      tapReq(auth, clientId),
      shop,
      now,
    );
    return { intent: "remove_job", outcome: out, last: out.change ?? undefined };
  });
}

/** POST /api/jobs/:id/costs: one more part the work cost. Undone like any update. */
export function runAddCost(
  jobId: number,
  cost: { description: string; amount: number },
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
  lang?: SpeechLang,
): Promise<SayResponse> {
  const meta = { clientId, token, source: "typed", transcript: null };
  return execute(deps, auth, meta, { stt: 0, nlu: 0 }, async (shop, _q, now) => {
    if ((await shop.jobFacts(jobId)) === null) throw notFound();
    const out = await applyAddCost(
      jobId,
      cost.description,
      cost.amount,
      { ...tapReq(auth, clientId), source: "typed", ...(lang && { lang }) } as LangReq,
      shop,
      now,
    );
    return {
      intent: "update_job",
      outcome: out,
      last: out.change ?? undefined,
      touched: out.change?.job_ids[0],
    };
  });
}

/** PATCH / DELETE /api/jobs/:id/costs/:itemId: change or remove one part's cost line (`edit` null removes it). */
export function runCostLine(
  jobId: number,
  itemId: number,
  edit: { description?: string; amount?: number } | null,
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
  lang?: SpeechLang,
): Promise<SayResponse> {
  const meta = { clientId, token, source: "typed", transcript: null };
  return execute(deps, auth, meta, { stt: 0, nlu: 0 }, async (shop, _q, now) => {
    if ((await shop.jobFacts(jobId)) === null) throw notFound();
    if (!(await shop.costLines(jobId)).some((l) => l.id === itemId)) throw notFound();
    const out = await applyEditCostLine(
      jobId,
      itemId,
      edit,
      { ...tapReq(auth, clientId), source: "typed", ...(lang && { lang }) } as LangReq,
      shop,
      now,
    );
    return {
      intent: "update_job",
      outcome: out,
      last: out.change ?? undefined,
      touched: out.change?.job_ids[0],
    };
  });
}

/** POST /api/jobs/:id/assign: the manager gives the job to a technician, or takes it back (`userId` null). */
export function runAssign(
  jobId: number,
  userId: number | null,
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
): Promise<SayResponse> {
  const meta = { clientId, token, source: "tap", transcript: null };
  return execute(deps, auth, meta, { stt: 0, nlu: 0 }, async (shop, _q, now) => {
    if ((await shop.jobFacts(jobId)) === null) throw notFound();
    const out = await applyAssign(jobId, userId, tapReq(auth, clientId), shop, now);
    return { intent: "schedule", outcome: out, last: out.change ?? undefined, touched: jobId };
  });
}

/** POST /api/jobs/:id/confirm: the manager's OK by tap. `jobId` null: "All good", every job awaiting it. */
export function runConfirm(
  jobId: number | null,
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
): Promise<SayResponse> {
  const meta = { clientId, token, source: "tap", transcript: null };
  return execute(deps, auth, meta, { stt: 0, nlu: 0 }, async (shop, _q, now) => {
    if (jobId !== null && (await shop.jobFacts(jobId)) === null) throw notFound();
    const out = await applyConfirm(null, jobId, tapReq(auth, clientId), shop, now);
    return { intent: "confirm_jobs", outcome: out, last: out.change ?? undefined };
  });
}

const tapReq = (auth: Auth, clientId: string): Req => ({
  sessionId: auth.sessionId,
  userId: auth.userId,
  clientId,
  transcript: "",
  source: "tap",
  role: auth.role,
});

/** POST /api/updates/:id/decision: the manager's answer to a cost request (P1 item 6). Not undone, so it also
 * clears the session's last change: "hata do" right after it must not reach back to an older change. */
export function runDecision(
  updateId: number,
  decision: "approved" | "sent_back",
  reason: CostReason | null,
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
): Promise<SayResponse> {
  const meta = { clientId, token, source: "tap", transcript: null };
  return execute(deps, auth, meta, { stt: 0, nlu: 0 }, async (shop, _q, now) => {
    if ((await shop.costRequest(updateId)) === null) throw notFound();
    if (!on("cost_request"))
      return { intent: "cost_decision", outcome: errorOutcome(reply.r21()), last: undefined };
    const outcome = await applyDecision(
      updateId,
      decision,
      reason,
      tapReq(auth, clientId),
      shop,
      now,
    );
    return {
      intent: "cost_decision",
      outcome,
      last: outcome.card.kind === "saved" ? null : undefined,
    };
  });
}

/** POST /api/jobs/:id/payment: the मिले button (P1 item 5). Undone like any update. */
export function runPayment(
  jobId: number,
  clientId: string,
  token: string,
  auth: Auth,
  deps: Deps,
): Promise<SayResponse> {
  const meta = { clientId, token, source: "tap", transcript: null };
  return execute(deps, auth, meta, { stt: 0, nlu: 0 }, async (shop, _q, now) => {
    if ((await shop.jobFacts(jobId)) === null) throw notFound();
    if (!on("money"))
      return { intent: "update_job", outcome: errorOutcome(reply.r21()), last: undefined };
    // the money is the manager's or the owner's, as the typed payment edit is
    if (auth.role === "technician")
      return { intent: "update_job", outcome: errorOutcome(reply.r33()), last: undefined };
    const out = await applyPayment(jobId, tapReq(auth, clientId), shop, now);
    return {
      intent: "update_job",
      outcome: out,
      last: out.change ?? undefined,
      touched: out.change?.job_ids[0],
    };
  });
}

async function decide(
  input: SayInput,
  auth: Auth,
  req: Req,
  shop: ShopDb,
  q: Db,
  given: Understood | null,
  now: Date,
  trace: Trace = {},
): Promise<Done> {
  input = { ...input, text: notThis(moneyWords(devaEnglish(input.text))) };
  const pageJobId = input.jobId;
  const choice = input.source === "choice";
  if (input.declined)
    return { intent: "answer", outcome: errorOutcome(input.declined), last: undefined };
  const window = input.inCancelWindow === true;
  const last = await readLastChange(q, auth.sessionId);
  const undo = async (): Promise<Done> => {
    const out = await applyUndo(last, req, shop, now);
    return {
      intent: "undo",
      outcome: out,
      last: undefined,
      undone: out.cleared ? 0 : undefined,
      spent: out.spent,
    };
  };

  // Step 5: fast rules. Only a whole-sentence match.
  const fast = given === null ? fastRule(input.text) : null;
  if (fast?.kind === "undo") return undo();
  if (fast?.kind === "undo_if_recent") {
    const recent = last !== null && now.getTime() - new Date(last.at).getTime() < NAHI_UNDO_MS;
    return recent
      ? undo()
      : { intent: "unknown", outcome: errorOutcome(reply.r19()), last: undefined };
  }
  // "doosra wala" moves a save to another job: never from an open job's page
  if (fast?.kind === "other_one")
    return pageJobId !== null
      ? { intent: "unknown", outcome: await otherJobOutcome(pageJobId, shop), last: undefined }
      : otherOne(last, req, shop, q, auth.sessionId, now, trace);
  // The Community screen reads its own commands and questions first (communityVoice.ts); anything else is a job sentence.
  if (input.screen === "community" && !window && !choice) {
    const out = await communityVoice(
      q,
      { userId: auth.userId, shopId: auth.shopId, role: auth.role },
      input.text,
      istDay(now),
    );
    if (out) return { intent: "community", outcome: out, last: undefined };
  }
  // The money question is kept for a spoken yes/no like the other questions; a yes runs the sentence again as said.
  const askSense = (sense: Sense, intent: string, said?: Line | null): Done => {
    const out = senseOutcome(sense, input.text, pageJobId);
    const sentence = {
      text: input.text,
      text_hi: said?.hi ?? input.text,
      screen: input.screen,
      job_id: input.jobId,
    };
    if (!on("hands_free")) return { intent, outcome: out, last: undefined };
    return {
      intent,
      outcome: {
        ...out,
        card: {
          ...out.card,
          expires_at: new Date(now.getTime() + QUESTION_MS).toISOString(),
          timeout_reply: reply.r30(sentence.text_hi),
        },
      },
      last: undefined,
      question: { ...questionOf(out.card.choices, sentence, now), yes_no: true, confirm: true },
    };
  };
  const ctx = await buildCtx(shop, pageJobId !== null);
  const history = async (u: Understood): Promise<Done> => {
    let found = await resolve(u, ctx, pageJobId, shop, { choice });
    found = await technicianScope(found, auth, shop);
    return {
      intent: "ask_history",
      outcome: await applyHistory(u, found, shop),
      last: undefined,
      touched: found.kind === "job" ? found.job_id : undefined,
    };
  };
  if (fast?.kind === "history_unnamed")
    return window ? DROPPED : history(emptyUnderstood("ask_history"));
  // "aakhri wala hata do": an update is removed and nothing is saved, whatever else the sentence says. The job is
  // the page's, else the one the sentence names, else the one this session just touched; with none, nothing is done.
  if (fast?.kind === "remove_update") {
    if (window) return undo();
    let jobId = pageJobId;
    if (jobId === null) {
      const said = parse(input.text, ctx);
      const t = said.target;
      if (t.ref !== null || t.job_number !== null)
        jobId = await jobOfFound(await resolve(said, ctx, null, shop), shop);
      else if (!t.named) jobId = await recentJob(q, shop, auth.sessionId, now);
    }
    if (jobId === null)
      return { intent: "remove_update", outcome: errorOutcome(reply.r14()), last: undefined };
    const out = await applyRemoveUpdate(jobId, fast.words, req, shop, now);
    return { intent: "remove_update", outcome: out, last: out.change ?? undefined, touched: jobId };
  }

  // An open job: a corrected figure and one more part are read here and change that job only (jobVoice.ts).
  // Payment sentences with a remaining/bache marker belong to the normal money parser. Do not let the open-job
  // field-edit shortcut reject them before `paid_now` can be applied (for example: "Rathi ji ne bache 1500 bhi de diye").
  const isRemainingPayment =
    /(?:bache|bacha|baaki|baki|remaining|बचे|बचा|बाकी)/iu.test(input.text) &&
    /(?:de\s+diye|de\s+diya|diye|दिए|दिया|paid|received)/iu.test(input.text);
  if (pageJobId !== null && !input.create && !isRemainingPayment) {
    // an open-job figure that looks wrong is asked about first (a tapped choice is the yes)
    const sense =
      !choice && auth.role !== "technician" && on("money")
        ? await senseOfJobSpeech(input.text, pageJobId, shop)
        : null;
    if (sense?.severity === "ask") return askSense(sense, "correct");
    const said = await applyJobSpeech(input.text, pageJobId, req, shop, now, window, choice, last);
    if (said) return said;
  }
  // The conversation before this sentence (carry.ts): never on a job page, in the hands-free window or for a fresh
  // "New job". A tapped choice reads it too, so a tap runs the sentence it was asked about.
  const carry =
    input.carry &&
    !window &&
    input.screen !== "job" &&
    (pageJobId === null || choice) &&
    (choice || !input.create)
      ? input.carry
      : null;
  // A tap carries it only when it runs a sentence of the conversation again; a money reading's text is whole already
  const earlier =
    carry && (!choice || carry.texts.some((t) => moneyWords(devaEnglish(t)) === input.text))
      ? carry.texts.map((t) => moneyWords(devaEnglish(t)))
      : [];
  // "nahi, Verma ji" after a save: the same sentence, for that customer's job. Not from an open job's page, and not
  // while a sentence after that save is still being worked out.
  if (!window && pageJobId === null && (carry === null || carry.job_id !== undefined)) {
    const moved = await otherName(input.text, last, req, shop, q, ctx, auth.sessionId, now, trace);
    if (moved) return moved;
  }
  // Step 6: understand.
  // "no, 600" is said like "nahi 600": the correction of the save just made
  // "Gupta ji ke yahan, sorry, Mehta ji ke yahan fan lagaya 500": what follows the slip is the sentence
  let u =
    given ??
    parse(
      input.text
        .replace(/^\s*(?:no|actually)(?=[\s,.!]+\d)/i, "nahi") // "actually 750" is a correction, "actually Mehta ji" is not
        .replace(
          /^.*?(?<![\p{L}])(?:sorry|i mean|matlab)(?![\p{L}])[\s,.]*(?=\S{3})(?!(?:₹|rs\.?\s*)?\d)/iu,
          "",
        ), // "sorry 750" stays: a correction
      ctx,
    );
  // An open job: its own customer said any way, or nobody, is that job; never "Which job?" (openJob.ts)
  if (pageJobId !== null && !input.create && !choice) {
    const page = await shop.jobFacts(pageJobId);
    if (page) u = bindToOpenJob(u, input.text, page, ctx);
  }
  // The text the checks hold the reading to: the whole conversation when the sentence goes on with it.
  let checkText = input.text;
  if (carry && earlier.length > 0) {
    // A save with no clear amount ("Amount not understood", "Two amounts heard"): the figure said next is its bill.
    const figure =
      u.intent === "correct" && u.correct?.field === "amount"
        ? Number(u.correct.value)
        : u.fields.amount;
    if (carry.job_id !== undefined) {
      if (
        !choice &&
        figure !== null &&
        u.paid_now === undefined &&
        continues(u, parse(earlier.join(". "), ctx)) &&
        (await shop.jobFacts(carry.job_id))
      ) {
        const out = await correctToday(
          carry.job_id,
          { amount: figure, cost: u.fields.parts_cost },
          u,
          req,
          shop,
          now,
          true,
        );
        return {
          intent: "correct",
          outcome: out,
          last: out.change ?? undefined,
          touched: carry.job_id,
        };
      }
    } else if (!(u.intent === "unknown" && hasMeasure(input.text))) {
      // Anything else unsaid: read with the sentences before it, the new words first (carry.ts)
      const joined = withCarry(u, { ...carry, texts: earlier }, input.text, ctx);
      if (joined) {
        u = joined.u;
        checkText = joined.text;
        trace.carried = true;
      }
    }
  }
  // The customer and job this session last touched (focus.ts): never on a job page, for a tap or a "New job", in the
  // hands-free window, or when the sentence or the conversation before it names somebody.
  const focus =
    input.focus && pageJobId === null && !choice && !input.create && !window && !trace.carried
      ? input.focus
      : null;
  // a sentence that is the focus job's by its figures or its date alone ("kal aaunga")
  let onFocus = false;
  // "unhi ke yahan ..." with nobody to point at: asked who, never saved for a customer called "unhi"
  if (!focus && pageJobId === null && u.target.customer_said !== null && namesNobody(u.target))
    u = { ...u, target: nobody(u.target) };
  if (focus && namesNobody(u.target)) {
    if (pointsBack(input.text)) {
      // "unke yahan light lagayi" is read as "Mehta ji ke yahan light lagayi": the same path as the name said
      const said = nameIn(input.text, focus.name);
      if (given === null) u = parse(said, ctx);
      u = { ...u, target: focusTarget(focus, ctx) };
      checkText = said;
    } else if (ctx.shopKind === "solo" && u.intent === "unknown" && !hasMeasure(input.text)) {
      // nothing alone, but with the name it says a date, a status or money: for the job just touched
      const r = parse(`${focus.name} ${input.text}`, ctx);
      const f = r.fields;
      if (
        r.intent === "update_job" &&
        [f.due, f.status, f.amount, f.parts_cost, f.payment].some((v) => v !== null)
      ) {
        u = { ...r, target: u.target };
        onFocus = true;
      }
    }
  }
  trace.read = u;

  // In the hands-free window only an undo or a correction counts (design 6.6, T9).
  if (window && u.intent !== "undo" && u.intent !== "correct") return DROPPED;
  // A feature that is not built yet is answered before any check, whoever speaks (plan decision 13).
  if (!built(u)) return { intent: u.intent, outcome: errorOutcome(reply.r21()), last: undefined };
  if (u.intent === "unknown") {
    // P1 item 11: a Hisaab question on the Jobs mic opens the chat with it asked (design 6.7). Not for a technician.
    // A community question is answered by rules, and opens the chat with it asked, like a Hisaab question.
    if (on("chat") && auth.role !== "technician" && communityKind(input.text) !== null) {
      const cm = await communityAnswer(
        q,
        { userId: auth.userId, shopId: auth.shopId, role: auth.role },
        input.text,
        istDay(now),
      );
      if (cm)
        return {
          intent: "ask_hisaab",
          outcome: { card: { kind: "open_chat", text: input.text }, reply: cm.reply },
          last: undefined,
        };
    }
    if (on("chat") && auth.role !== "technician" && hasMeasure(input.text)) {
      // Answered here, with the same chart-ready result the chat gets; the open_chat card stays for older apps.
      const a = await insightAnswer(q, auth.shopId, auth.role, input.text, now);
      return {
        intent: "ask_hisaab",
        outcome: {
          card: { kind: "open_chat", text: input.text },
          reply: a?.reply ?? openChatLine(),
          ...(a && { insight: a }),
        },
        last: undefined,
      };
    }
    // A technician's Hisaab question is the manager's to ask; the reply says what they can ask instead.
    if (auth.role === "technician" && hasMeasure(input.text))
      return { intent: "unknown", outcome: errorOutcome(reply.hisaabNotYours()), last: undefined };
    const asks = findPhrase(tokenize(input.text).tokens, QUESTION_WORDS) !== null;
    return {
      intent: "unknown",
      outcome: errorOutcome(asks ? reply.r39() : reply.r19()),
      last: undefined,
    };
  }
  if (u.intent === "undo") return undo();
  if (u.intent === "ask_mine")
    return { intent: "ask_mine", outcome: await applyMine(shop, req, now), last: undefined };
  if (u.intent === "ask_count" || u.intent === "ask_today")
    return { intent: u.intent, outcome: await applyCount(u, shop, now, req), last: undefined };
  // An open job's "sab theek hai" is that job's OK, never the whole shop's
  if (u.intent === "confirm_jobs") {
    if (pageJobId !== null && !choice && (await namesAnother(u, ctx, pageJobId, shop)))
      return {
        intent: u.intent,
        outcome: await otherJobOutcome(pageJobId, shop),
        last: undefined,
      };
    const out = await applyConfirm(u, pageJobId, req, shop, now);
    return { intent: "confirm_jobs", outcome: out, last: out.change ?? undefined };
  }
  // Voice-first plan, Phase 1a: removing a job and changing a place, phone or plate are not done by voice yet, and
  // their words are never saved as work.
  // "yeh job ...": with no name and no job page, the job this session just touched (2-minute rule).
  const justNow = () =>
    pageJobId === null && !u.target.named ? recentJob(q, shop, auth.sessionId, now) : null;
  // An open job is the one job a spoken edit may change. Naming another existing job saves nothing (the speaker opens
  // that job); a name nobody has is asked about. A tapped choice is the speaker's own pick.
  if (pageJobId !== null && !choice && !input.create) {
    if (STAYS_ON_PAGE.has(u.intent) && (await namesAnother(u, ctx, pageJobId, shop)))
      return {
        intent: u.intent,
        outcome: await otherJobOutcome(pageJobId, shop),
        last: undefined,
      };
  }
  if (u.intent === "remove_job") {
    // "Rao ji ka job galti se bana tha, hata do": the job of the customer or vehicle named. When that name fits
    // several jobs the speaker is asked, never a guess; "last" or "latest" says the newest.
    const resolved = await resolve(u, ctx, pageJobId, shop, { choice, recent: await justNow() });
    const ref =
      resolved.kind === "customer" && resolved.customer_id !== null
        ? `c${resolved.customer_id}`
        : resolved.kind === "no_active"
          ? resolved.ref
          : resolved.kind === "job" &&
              resolved.chosen_by === "named" &&
              u.target.job_number === null
            ? u.target.ref
            : null;
    let found = resolved;
    if (ref) {
      const ids = (
        await shop.historyJobs(
          ref.startsWith("v")
            ? { machineId: Number(ref.slice(1)) }
            : { customerId: Number(ref.slice(1)) },
        )
      ).map((j) => j.id);
      const newest = ids.at(-1);
      if (newest !== undefined)
        found =
          ids.length === 1 || LAST_JOB.test(input.text)
            ? { kind: "job", job_id: newest, chosen_by: "named" }
            : { kind: "several", job_ids: ids.slice(-3).reverse() };
    } else found = await newestOfNamed(resolved, shop);
    // "Sharma ji ka last job delete karo" when the name itself fits several entries
    if (found.kind === "several" && LAST_JOB.test(input.text)) {
      const facts = await Promise.all(found.job_ids.map((id) => shop.jobFacts(id)));
      const newest = facts.reduce(
        (a, f) => (f && (!a || f.number > a.number) ? f : a),
        null as (typeof facts)[number],
      );
      if (newest) found = { kind: "job", job_id: newest.id, chosen_by: "named" };
    }
    const out = await applyRemove(found, req, shop, now);
    return { intent: "remove_job", outcome: out, last: out.change ?? undefined };
  }
  // Phase 3: a phone, a place or a plate said for the customer's or the vehicle's job is saved like a typed edit.
  if (u.intent === "edit_field") {
    const edit = u.edit;
    const value = u.edit_value;
    const found = await resolve(u, ctx, pageJobId, shop, { choice, recent: await justNow() });
    // Several jobs of ONE customer are no doubt for a phone or a place, which belong to the customer.
    let jobId: number | null = null;
    if (found.kind === "several") {
      const facts = await Promise.all(found.job_ids.map((id) => shop.jobFacts(id)));
      const one = new Set(facts.map((f) => f?.customer_id ?? null));
      if ((edit === "phone" || edit === "place") && one.size === 1 && !one.has(null))
        jobId = found.job_ids[0] ?? null;
      else return { intent: u.intent, outcome: errorOutcome(reply.r14()), last: undefined };
    } else jobId = await jobOfFound(found, shop);
    if (!edit || !value || jobId === null)
      return {
        intent: u.intent,
        outcome: errorOutcome(jobId === null ? reply.r29() : reply.r19()),
        last: undefined,
      };
    const out = await applyEdit(jobId, { field: edit, value }, req, shop, now);
    return { intent: "edit_field", outcome: out, last: out.change ?? undefined, touched: jobId };
  }
  // An answer to a cost request is the manager's; anyone else's "manzoor" stays the update it always was.
  // A technician's "1800 manzoor" is the manager's to say, never a charge of 1800.
  if (u.intent === "decide" && auth.role === "technician")
    return { intent: "unknown", outcome: errorOutcome(reply.r33()), last: undefined };
  if (u.intent === "decide" && auth.role !== "manager") u = { ...u, intent: "update_job" };

  // Step 7: checks.
  const checked = check(u, checkText, ctx);
  if ("reject" in checked) trace.notes = ["rejected" as Note];
  else {
    trace.checked = checked.u;
    trace.notes = checked.notes;
  }
  if ("reject" in checked)
    return { intent: u.intent, outcome: errorOutcome(reply.r19()), last: undefined };
  // The money fits more than one reading (moneyGuard.ts): nothing is saved, the speaker picks one or says it again.
  if (checked.u.money_ask && checked.u.money_ask.length > 0 && on("money"))
    return {
      intent: "update_job",
      outcome: askOutcome(checked.u.money_ask, checkText, pageJobId),
      last: undefined,
    };

  // An amount that looks wrong (a slipped zero, a bill far from the parts cost) is asked about before it is saved. A tapped
  // choice (source "choice") is the speaker's yes: it saves, never asks again.
  if (!choice && on("money")) {
    const cu = checked.u;
    const f = cu.fields;
    const costSaid = cu.cost_items?.length
      ? cu.cost_items.reduce((a, x) => a + x.amount, 0)
      : f.parts_cost;
    let bill: number | null = null;
    let cost: number | null = null;
    if (cu.intent === "new_job") [bill, cost] = [f.amount, costSaid];
    else if (cu.intent === "update_job" && f.amount !== null) {
      // the job it lands on: its stored cost weighs a bill said alone
      const found = await resolve(cu, ctx, pageJobId, shop, { choice, recent: await justNow() });
      // new work for a known customer starts its own job: only a bare money sentence lands on their latest one
      const bare = [f.diagnosis, f.work_done, f.needs, f.parts_cost].every((v) => v === null);
      const jobId =
        found.kind === "job" || (found.kind === "customer" && bare)
          ? await jobOfFound(found, shop)
          : null;
      const sum = jobId === null ? null : await shop.summary(jobId);
      // money taken against a bill (paid_now, or a bare "500 mile" on a job with a total) is no charge; "liye" beside
      // work or parts is the charge itself
      const paying =
        cu.paid_now !== undefined || (f.payment === "received" && bare && !!sum?.total);
      if (!paying) [bill, cost] = [f.amount, costSaid ?? (sum && sum.cost > 0 ? sum.cost : null)];
    } else if (cu.intent === "correct" && cu.correct && typeof cu.correct.value !== "string") {
      // a correction replaces a figure of the job: it is weighed against the job's other figure
      const ref = pageJobId ?? (last?.kind !== "confirm" ? last?.job_ids[0] : undefined);
      const facts = ref === undefined ? null : await shop.jobFacts(ref);
      const sum = facts && ref !== undefined ? await shop.summary(ref) : null;
      if (cu.correct.field === "amount") [bill, cost] = [cu.correct.value, sum?.cost ?? null];
      else if (cu.correct.field === "parts_cost")
        [bill, cost] = [sum?.total ?? null, cu.correct.value];
    }
    const f0 = cu.fields;
    const sense = amountSense({
      bill,
      cost,
      work: [f0.work_done, f0.diagnosis, f0.complaint].filter(Boolean).join(" "),
    });
    if (sense?.severity === "ask")
      return askSense(sense, cu.intent, lineOf(input.text, cu.translations?.transcript));
  }

  // Step 8: find the job. Step 9: apply.
  if (checked.u.intent === "ask_history") return history(checked.u);
  if (checked.u.intent === "ask_status") {
    const found = await technicianScope(
      await resolve(checked.u, ctx, pageJobId, shop, { choice, recent: await justNow() }),
      auth,
      shop,
    );
    return {
      intent: "ask_status",
      outcome: await applyStatus(found, shop, auth.role),
      last: undefined,
      touched: found.kind === "job" ? found.job_id : undefined,
    };
  }
  const saved = (intent: string, out: Outcome & { change: LastChange | null }): Done => {
    const done: Done = {
      intent,
      outcome: out,
      last: out.change ?? undefined,
      touched: out.change?.job_ids[0],
    };
    // P1 item 7: a question is kept for a spoken answer, and the card says when it times out (reply 30).
    if (on("hands_free") && out.card.kind === "question") {
      const said = lineOf(input.text, checked.u.translations?.transcript)?.hi ?? input.text;
      const sentence = {
        text: input.text,
        text_hi: said,
        screen: input.screen,
        job_id: input.jobId,
      };
      done.question = questionOf(out.card.choices, sentence, now);
      done.outcome = {
        ...out,
        // a question that offers a New job is the person's to decide: no timer runs out on it
        card: out.card.choices.some((c) => c.create)
          ? out.card
          : {
              ...out.card,
              expires_at: new Date(now.getTime() + QUESTION_MS).toISOString(),
              timeout_reply: reply.r30(said),
            },
      };
    }
    return done;
  };
  if (checked.u.intent === "schedule") {
    // A solo account resolves to a customer: on a job page that names nobody, the command is about that job.
    let found = await resolve(checked.u, ctx, pageJobId, shop, { choice, recent: await justNow() });
    if (found.kind !== "job" && !checked.u.target.named && pageJobId !== null)
      found = { kind: "job", job_id: pageJobId, chosen_by: "page" };
    return saved("schedule", await applySchedule(checked.u, found, req, shop, now));
  }
  if (checked.u.intent === "decide") {
    const found = await resolve(checked.u, ctx, pageJobId, shop, { choice });
    const out = await applyVoiceDecision(checked.u, found, req, shop, now);
    // Like the tap, a decision is not undone, so an undo just after it must not reach back to an older change.
    const done = saved("decide", out);
    return out.card.kind === "saved" ? { ...done, last: null } : done;
  }
  if (checked.u.intent === "correct") {
    // Nothing named: the open page's job, else the job of the speaker's last change (design 5.4).
    // A solo account resolves to a customer, so this is also how a solo correction finds its job.
    let found = await resolve(checked.u, ctx, pageJobId, shop, { choice });
    const lastJob = last?.kind !== "confirm" ? last?.job_ids[0] : undefined;
    if (found.kind !== "job" && !checked.u.target.named) {
      if (pageJobId !== null) found = { kind: "job", job_id: pageJobId, chosen_by: "page" };
      else if (lastJob !== undefined) found = { kind: "job", job_id: lastJob, chosen_by: "recent" };
      else if (focus) found = { kind: "job", job_id: focus.job_id, chosen_by: "recent" };
    }
    // A solo customer (or a shop's entry with no open job) named in the sentence: the correction is for that
    // customer's newest job ("Mehta ji ka bill 3000 tha, galti se 2400 likha"), never a new one.
    // A solo customer who already has a job: the money said is that job's (moneyFix.ts), never "Nothing to change".
    if (ctx.shopKind === "solo" && pageJobId === null && !input.create) {
      const named = await namedMoney(checked.u, found, req, shop, now);
      if ("done" in named) return saved("correct", named.done);
    }
    found = await newestOfNamed(found, shop, true);
    // "nahi 300 liye, 400 parts ke the": the bill and the parts cost set together, one undo
    if (found.kind === "job" && pageJobId === null) {
      const both = await applyLastFix(found.job_id, input.text, checked.u, req, shop, now);
      if (both) return saved("correct", both);
    }
    // "parts 300 the" then "nahi 400 the": the last save was a parts cost, so the bare figure fixes the cost, not the bill
    if (
      found.kind === "job" &&
      pageJobId === null &&
      checked.u.correct?.field === "amount" &&
      last?.kind === "update" &&
      last.job_ids.includes(found.job_id) &&
      now.getTime() - new Date(last.at).getTime() < NAHI_UNDO_MS &&
      !/(?<![\p{L}])(?:amount|total|bill|charge)(?![\p{L}])/iu.test(input.text) &&
      (await shop.costUpdates(found.job_id)).some((l) => l.id === last.update_id)
    )
      checked.u.correct = { field: "parts_cost", value: checked.u.correct.value };
    return saved("correct", await applyCorrect(checked.u, found, req, shop, now));
  }
  if (checked.u.intent === "new_job") {
    const found = await resolve(checked.u, ctx, pageJobId, shop, { choice });
    // "naya job, Rane ji ka fan lagaya 500": a new job that also says its bill is saved with it, not an empty card
    const nf = checked.u.fields;
    if (nf.amount !== null && found.kind === "customer") {
      const t = checked.u.translations;
      const u2 = {
        ...checked.u,
        intent: "update_job" as const,
        fields: { ...nf, work_done: nf.complaint, complaint: null },
        ...(t?.complaint && { translations: { ...t, work_done: t.complaint } }),
      };
      const opts = { asks: on("new_job"), create: true, page: pageJobId };
      const out = await applyUpdate(u2, found, req, checked.notes, shop, now, opts);
      const done = saved("update_job", out);
      // banked, so "nahi, Gupta ji" right after can move this sale to the right customer
      if (out.card.kind === "saved")
        done.bank = { u: u2, notes: checked.notes, jobs: [], at: now.toISOString() };
      return done;
    }
    return saved(
      "new_job",
      await applyNewJob(checked.u, found, req, shop, now, { create: input.create }),
    );
  }
  // "parts 400 the" with no name, away from a job page: the parts cost of the job just changed, as an amount said
  // alone is (design 5.4).
  const lastJobId = last?.kind !== "confirm" ? last?.job_ids[0] : undefined;
  const cf = checked.u.fields;
  // "unhone 1000 hi diye, 800 baaki" / "he paid only 1000" right after a save: that job's money received is exactly
  // that, never another charge or payment on top.
  const onlyPaid = checked.u.paid_now ?? (cf.payment === "received" ? cf.amount : null);
  if (
    checked.u.intent === "update_job" &&
    pageJobId === null &&
    lastJobId !== undefined &&
    onlyPaid !== null &&
    ONLY_PAID.test(checkText) &&
    [cf.diagnosis, cf.work_done, cf.needs, cf.status].every((v) => v === null || v === "hi") &&
    // nobody named, or the customer of that job ("unhone" is read as the customer just touched)
    (checked.u.target.ref === null ||
      checked.u.target.ref === `c${(await shop.jobFacts(lastJobId))?.customer_id}`)
  ) {
    const out = await applyOnlyPaid(lastJobId, onlyPaid, req, shop, now);
    if (out?.card.kind === "saved") return saved("correct", out);
  }
  if (
    checked.u.intent === "update_job" &&
    pageJobId === null &&
    !checked.u.target.named &&
    checked.u.target.ref === null &&
    checked.u.target.job_number === null &&
    lastJobId !== undefined &&
    cf.amount === null &&
    cf.parts_cost !== null &&
    [cf.diagnosis, cf.work_done, cf.needs, cf.payment, cf.status].every((v) => v === null)
  ) {
    const out = await applyLastFix(lastJobId, input.text, checked.u, req, shop, now);
    if (out) return saved("correct", out);
  }
  // The 2-minute rule: an update in a shop that names nothing, away from a job page (design 5.3).
  const asks = on("new_job");
  let recent =
    asks && ctx.shopKind === "team" && pageJobId === null && !checked.u.target.named
      ? await recentJob(q, shop, auth.sessionId, now)
      : null;
  // Nobody named, soon after a job was touched in a solo shop (focus.ts): money, a date or a status alone is that job's ("300 aur",
  // "500 mile", "kal aaunga"); new work is asked about once, that customer offered first ("Mehta ji ke liye?").
  // A team shop keeps its own 2-minute rule and "Which job?" for these; only a pronoun reaches its focus.
  if (
    focus &&
    ctx.shopKind === "solo" &&
    recent === null &&
    namesNobody(checked.u.target) &&
    checked.u.intent === "update_job"
  ) {
    const f = checked.u.fields;
    if (
      onFocus ||
      ADDS_TO.test(input.text) ||
      [f.complaint, f.diagnosis, f.work_done, f.needs].every((v) => v === null)
    )
      recent = focus.job_id;
    else {
      const job = await shop.jobFacts(focus.job_id);
      const line = reply.forThem({
        customer: job?.customer ?? null,
        customerSpoken: job?.customer_spoken,
        vehicle: job?.vehicle ?? null,
        vehicleSpoken: job?.vehicle_spoken,
      });
      const choices = [
        pickJob(await shop.summary(focus.job_id), input.text),
        makeNew([], input.text),
      ];
      return saved("update_job", {
        reply: line,
        card: { kind: "question", choices },
        change: null,
      });
    }
  }
  // "Sharma ji ka 300 aur laga do": more for a named customer who has open jobs is added to one, never a new job;
  // with several open jobs the speaker is asked which
  if (
    ctx.shopKind === "solo" &&
    pageJobId === null &&
    !choice &&
    !input.create &&
    recent === null &&
    checked.u.intent === "update_job" &&
    checked.u.target.ref !== null &&
    checked.u.target.job_number === null &&
    ADDS_TO.test(input.text)
  ) {
    const open = await shop.activeJobsOf(checked.u.target.ref);
    if (open.length === 1) recent = open[0]?.id ?? null;
    // several open jobs: a job of today is taken as before (the newest, named); none of today, so the speaker is asked
    else if (
      open.length > 1 &&
      (checked.u.target.ref[0] !== "c" ||
        (await shop.todayJobOf(Number(checked.u.target.ref.slice(1)))) === null)
    ) {
      const choices = await Promise.all(
        open.map(async (j) => pickJob(await shop.summary(j.id), input.text)),
      );
      return saved("update_job", {
        reply: reply.r28(),
        card: { kind: "question", choices },
        change: null,
      });
    }
  }
  const found = await resolve(checked.u, ctx, pageJobId, shop, { choice, recent });
  // Solo: a new job with work done is not saved without its bill. With no amount, or two figures side by side and no
  // money word ("500 600"), the amount is asked for; the figure said next completes the job (carry.ts). Work added to
  // a job of today needs no amount, as before.
  if (ctx.shopKind === "solo" && pageJobId === null && !choice && found.kind === "customer") {
    const f = checked.u.fields;
    const moneyless =
      !/\d/u.test(checkText) &&
      f.amount === null &&
      f.parts_cost === null &&
      f.payment === null &&
      checked.u.paid_now === undefined &&
      checked.u.discount === undefined &&
      !checked.u.cost_items?.length;
    const twoBare =
      SIDE_BY_SIDE.test(checkText) && !MONEY_WORD.test(checkText) && !checked.u.cost_items?.length;
    const isNew =
      found.customer_id === null
        ? found.new_name !== null
        : (await shop.todayJobOf(found.customer_id)) === null;
    // "cleared the full balance" is a payment on the old bill (moneyFix.ts), not work
    const sayFix = readMoneyFix(checkText, [checked.u.target.customer_said]);
    const clears = sayFix?.kind === "pay";
    // an amount said but not understood: no job with a bill of 0 is made, the amount is asked for first
    const dropped =
      checked.notes.includes("amount_dropped") &&
      sayFix === null &&
      f.amount === null &&
      f.parts_cost === null &&
      checked.u.paid_now === undefined &&
      f.payment === null;
    if (
      f.work_done !== null &&
      f.status === null &&
      isNew &&
      !clears &&
      (moneyless || twoBare || dropped)
    )
      return {
        intent: "update_job",
        outcome: {
          card: { kind: "error", retry: false, doubt: true },
          reply: twoBare ? reply.askWhichAmount() : reply.askAmount(),
        },
        last: undefined,
      };
  }
  const opts = { asks, create: input.create, page: pageJobId };
  const out = await applyUpdate(checked.u, found, req, checked.notes, shop, now, opts);
  const done = saved("update_job", out);
  // The bank: a customer with more open jobs than the one the words reached keeps the others for "doosra wala".
  const ref = checked.u.target.ref;
  // A discount or a part payment is worked out from the job it was said on, so it is never said again on another.
  const relative = checked.u.discount !== undefined || checked.u.paid_now !== undefined;
  // a save that made its job ("Mehta ji ka naya job ... 500") is banked too, so "nahi, Gupta ji" can move it
  const savedId = found.kind === "job" ? found.job_id : out.change?.job_ids[0];
  if (out.card.kind === "saved" && savedId !== undefined && !relative) {
    const others =
      ref && found.kind === "job" && found.chosen_by === "named"
        ? (await shop.activeJobsOf(ref)).map((j) => j.id).filter((id) => id !== savedId)
        : [];
    done.bank = { u: checked.u, notes: checked.notes, jobs: others, at: now.toISOString() };
  }
  return done;
}

// "aur 200 ka switch bhi lagaya": more work for the same visit
const ADDS_TO = /(?<![\p{L}])(?:bhi|aur|also)(?![\p{L}])|भी|और/iu;
const ONLY_PAID = /(?<![\p{L}])(?:hi|only|sirf|bas)(?![\p{L}])|ही|सिर्फ़?/iu;

// "motor theek kiya 500 600": two figures with nothing but a space or a comma between them
const SIDE_BY_SIDE = /(?<![\d,.])\d+\s+\d+(?![\d,.])/u;
// any word that says what a figure is: then the figures are read as said, not asked about
const MONEY_WORD =
  /(?<![\p{L}])(?:bill|total|kul|amount|rate|liye|liya|lie|mile|mila|diye|diya|received|paid|charged|got|parts?|saman|samaan|cost|kharcha|lage|laga|lagi|labou?r|mazdoori|baaki|baki|pending|advance|rs|rupaye|rupees|nahi|aur|plus|discount)(?![\p{L}])|₹|बिल|कुल|लिए|मिले|दिए|पार्ट्स|सामान|खर्च|लगे|बाकी|रुपये|नहीं/iu;

/** The intents that save something: on an open job they save on that job or nothing. */
const STAYS_ON_PAGE = new Set<Intent>([
  "update_job",
  "correct",
  "schedule",
  "decide",
  "remove_job",
  "edit_field",
]);

// "galti se bana": the job made by mistake is the one just made
const LAST_JOB = /\b(?:last|latest|newest|pichla|pichhla|aakhri|galti se)\b|गलती से/i;

/** A customer (solo) or an entry with no open job, named in a command about a job, is that customer's newest job. */
/** A technician reads only jobs they are involved in; any other job answers as not found. */
async function technicianScope(
  found: Found,
  auth: { role: string; userId: number },
  shop: ShopDb,
): Promise<Found> {
  if (auth.role !== "technician" || found.kind !== "job") return found;
  return (await shop.involvedJobIds(auth.userId)).has(found.job_id) ? found : { kind: "none_fit" };
}

async function newestOfNamed(found: Found, shop: ShopDb, any = false): Promise<Found> {
  const ref =
    found.kind === "customer" && found.customer_id !== null
      ? `c${found.customer_id}`
      : found.kind === "no_active"
        ? found.ref
        : null;
  if (ref === null) return found;
  // a correction also reaches an open job (an open job is not "completed": it was "Nothing to change.")
  const id =
    (await shop.newestJobOf(ref, "completed")) ?? (any ? await shop.newestJobOf(ref, "any") : null);
  return id === null ? found : { kind: "job", job_id: id, chosen_by: "named" };
}

const NO_OTHER: Line = {
  hi: "दूसरा जॉब नहीं है।",
  en: "There is no other job to move it to.",
  kn: "ಸರಿಸಲು ಬೇರೆ job ಇಲ್ಲ.",
  bn: "সরানোর মতো অন্য job নেই।",
  ta: "மாற்ற வேறு job இல்லை.",
};

/** The longest a "nahi, doosra wala" or "nahi, Verma ji" may come after the save it corrects. */
const MOVE_MS = 60_000;

const readBank = async (q: Db, sessionId: string, last: LastChange | null, now: Date) => {
  const rows = await q.query<{ bank: Bank | null }>(
    "SELECT context -> 'bank' AS bank FROM session WHERE id = $1",
    [sessionId],
  );
  const bank = rows[0]?.bank ?? null;
  const fresh =
    bank && last?.kind === "update" && now.getTime() - new Date(last.at).getTime() < MOVE_MS;
  return fresh ? bank : null;
};

/** The first of these jobs that still exists and that this speaker may change, and the ones left after it. */
async function firstOpen(shop: ShopDb, req: Req, ids: number[]) {
  for (const [i, id] of ids.entries()) {
    const facts = await shop.jobFacts(id);
    if (facts && !isLocked(facts, req)) return { id, rest: ids.slice(i + 1) };
  }
  return null;
}

/**
 * Takes the last save back and says the same sentence again on another job, so the history shows one change. The
 * target is checked first, so a job that is gone or closed to this speaker leaves the first save as it was. The job the
 * sentence came from stays in the bank, so a "doosra wala" can come back to it.
 */
async function moveSave(
  bank: Bank,
  ids: number[],
  last: LastChange | null,
  req: Req,
  shop: ShopDb,
  q: Db,
  now: Date,
  newFor: Found | null = null,
): Promise<Done | null> {
  const target = newFor ? { id: -1, rest: [] as number[] } : await firstOpen(shop, req, ids);
  if (!target) return null;
  const from = last?.job_ids[0];
  // All or nothing: when the second job refuses the sentence (a payment just saved there, say), the first save stays.
  await q.query("SAVEPOINT move_save");
  const undone = await applyUndo(last, req, shop, now);
  if (!undone.cleared) {
    await q.query("ROLLBACK TO SAVEPOINT move_save");
    return { intent: "other_one", outcome: undone, last: undefined };
  }
  const out = await applyUpdate(
    bank.u,
    newFor ?? { kind: "job", job_id: target.id, chosen_by: "named" },
    req,
    bank.notes,
    shop,
    now,
    { asks: false, create: !!newFor, page: null },
  );
  if (out.card.kind !== "saved") {
    await q.query("ROLLBACK TO SAVEPOINT move_save");
    return { intent: "other_one", outcome: { reply: out.reply, card: out.card }, last: undefined };
  }
  return {
    intent: "other_one",
    outcome: out,
    last: out.change ?? null,
    undone: 0,
    touched: out.change?.job_ids[0] ?? target.id,
    bank: { ...bank, jobs: from === undefined || newFor ? target.rest : [...target.rest, from] },
  };
}

/** "nahi, doosra wala" right after a save: the same sentence goes to the customer's next open job, with no question. */
async function otherOne(
  last: LastChange | null,
  req: Req,
  shop: ShopDb,
  q: Db,
  sessionId: string,
  now: Date,
  trace: Trace,
): Promise<Done> {
  const bank = await readBank(q, sessionId, last, now);
  const moved = bank ? await moveSave(bank, bank.jobs, last, req, shop, q, now) : null;
  if (!bank || !moved)
    return { intent: "other_one", outcome: errorOutcome(NO_OTHER), last: undefined };
  trace.bank = bank;
  return moved;
}

/**
 * "nahi, Verma ji" right after a save: a name and nothing else. The sentence just saved goes to that customer's open
 * job instead. Null when the words are anything more than a name that fits one other customer with an open job.
 */
async function otherName(
  text: string,
  last: LastChange | null,
  req: Req,
  shop: ShopDb,
  q: Db,
  ctx: Parameters<typeof parse>[1],
  sessionId: string,
  now: Date,
  trace: Trace,
): Promise<Done | null> {
  const tokens = tokenize(text).tokens;
  const skip = matchAt(tokens, 0, CORRECTION_START);
  if (skip === 0 || skip >= tokens.length) return null;
  // "nahi Gupta ji ka tha": the name only, without the "ka tha / ke yahan tha"
  const rest = text
    .slice(tokens[skip]?.start)
    .replace(/\s+(?:ka|ki|ke)(?:\s+yahan)?\s+(?:tha|thi|the)\s*[.!?]*\s*$/iu, "");
  const bank = await readBank(q, sessionId, last, now);
  if (!bank) return null;
  const u = parse(rest, ctx);
  const f = u.fields;
  const bare = [f.amount, f.diagnosis, f.work_done, f.needs, f.status, f.payment].every(
    (v) => v === null,
  );
  const ref = u.target.ref;
  if (!bare || ref === null || ref === bank.u.target.ref) return null;
  const ids = (await shop.activeJobsOf(ref)).map((j) => j.id);
  const moved = await moveSave(
    { ...bank, u: { ...bank.u, target: { ...bank.u.target, ref } } },
    ids,
    last,
    req,
    shop,
    q,
    now,
    // the save made its own job and the right customer has no open one: the sale starts a job for them
    ids.length === 0 && last?.made_job && ref.startsWith("c")
      ? { kind: "customer", customer_id: Number(ref.slice(1)), new_name: null }
      : null,
  );
  if (!moved) return null;
  trace.bank = bank;
  // Phase 5: the name first heard, fixed to a name that sounds like it, is a spelling of that customer.
  const heard = bank.u.target.customer_said;
  if (heard && moved.outcome?.card.kind === "saved") {
    const cid = ref.startsWith("c")
      ? Number(ref.slice(1))
      : await shop.machineCustomer(Number(ref.slice(1)));
    const meant = ctx.entries.find((e) => e.ref === ref)?.customer;
    if (cid !== null && meant) await learnSpelling(shop, "customer", cid, heard, meant);
  }
  return moved;
}
