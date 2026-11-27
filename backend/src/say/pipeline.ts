// The sentence loop (design section 3, steps 2 and 5 to 10). A sentence that is already text goes through fast
// rules, understanding, checks, finding the job, applying and the reply, inside ONE transaction that first takes
// the shop's advisory lock. Nothing in here awaits speech or the model: the route does that before and after.
import type { Feature, SayResponse } from "@kaamkosh/shared/types";
import type { Deps } from "../app.ts";
import { FEATURES, NAHI_UNDO_MS, RECENT_MS, STALE_CLAIM_MS } from "../config.ts";
import type { Db } from "../db.ts";
import { notFound } from "../errors.ts";
import { modeFor } from "../mode.ts";
import type { Auth } from "../routes/auth.ts";
import { type ShopDb, shopDb } from "../shopdb.ts";
import {
  applyConfirm,
  applyCorrect,
  applyCount,
  applyEdit,
  applyHistory,
  applyNewJob,
  applyUndo,
  applyUpdate,
  type LastChange,
} from "./apply.ts";
import { check } from "./checks.ts";
import { fastRule } from "./fastRules.ts";
import { findPhrase, QUESTION_WORDS } from "./lexicon.ts";
import { tokenize } from "./numbers.ts";
import { parse } from "./parser.ts";
import * as reply from "./reply.ts";
import { buildCtx, resolve } from "./resolve.ts";
import { emptyUnderstood, type Intent, type Outcome, type Req, type Understood } from "./types.ts";

export type SayInput = {
  text: string;
  screen: "jobs" | "job" | "home";
  source: "typed" | "choice" | "voice" | "device_speech";
  jobId: number | null;
  create: boolean; // P1 item 1
  clientId: string;
};

// A P1 intent whose feature is not switched on in FEATURES gets reply 21 (design 4.1, plan decision 13).
const FEATURE_OF: Partial<Record<Intent, Feature>> = {
  new_job: "new_job",
  correct: "correct",
  ask_count: "manager",
  ask_today: "manager",
  confirm_jobs: "manager",
};
const on = (f: Feature) => FEATURES.includes(f);
const built = (u: Understood) => {
  const f = u.count_type === "payment_pending" ? "money" : FEATURE_OF[u.intent]; // "paisa baaki" is P1 item 5
  return f === undefined || on(f);
};

const errorOutcome = (line: { hi: string; en: string }): Outcome => ({
  card: { kind: "error", retry: false },
  reply: line,
});

// ---------------------------------------------------------------- once only (design 3, step 2)

export type Claim = { state: "run" } | { state: "done"; response: SayResponse } | { state: "busy" };

/** Inserts the request_log row for (session, client id), or reports what is already there. */
export async function claim(
  db: Db,
  sessionId: string,
  clientId: string,
  userId: number,
  now: Date,
): Promise<Claim> {
  const stale = new Date(now.getTime() - STALE_CLAIM_MS).toISOString();
  // One statement: a new row, or the takeover of a row with no response that is old enough, is ours to run.
  const mine = await db.query(
    `INSERT INTO request_log (session_id, client_id, user_id, created_at) VALUES ($1, $2, $3, $4)
     ON CONFLICT (session_id, client_id) DO UPDATE SET created_at = EXCLUDED.created_at, user_id = EXCLUDED.user_id
       WHERE request_log.response IS NULL AND request_log.created_at <= $5
     RETURNING 1`,
    [sessionId, clientId, userId, now.toISOString(), stale],
  );
  if (mine.length > 0) return { state: "run" };
  // The response is stored as text, not jsonb: jsonb reorders keys, and a replay must be byte for byte the same.
  const row = (
    await db.query<{ response: string | null }>(
      "SELECT response FROM request_log WHERE session_id = $1 AND client_id = $2",
      [sessionId, clientId],
    )
  )[0];
  if (row?.response) return { state: "done", response: JSON.parse(row.response) as SayResponse };
  return { state: "busy" };
}

/** Deletes the row after a failure before saving, so Retry runs again. */
export async function release(db: Db, sessionId: string, clientId: string): Promise<void> {
  await db.query(
    "DELETE FROM request_log WHERE session_id = $1 AND client_id = $2 AND response IS NULL",
    [sessionId, clientId],
  );
}

/** Stores a response that came from no sentence (nothing heard), so a replay of the same id returns it. */
export async function storeResponse(
  db: Db,
  sessionId: string,
  clientId: string,
  res: SayResponse,
  source: string,
): Promise<void> {
  await db.query(
    `UPDATE request_log SET response = $3, mode = $4, source = $5, transcript = $6, intent = $7, outcome = $8,
            ms_stt = $9, ms_nlu = $10, ms_total = $11 WHERE session_id = $1 AND client_id = $2`,
    [
      sessionId,
      clientId,
      JSON.stringify(res),
      `${res.mode.speech}/${res.mode.nlu}`,
      source,
      res.transcript,
      res.intent,
      res.card?.kind ?? null,
      res.ms.stt,
      res.ms.nlu,
      res.ms.total,
    ],
  );
}

// ---------------------------------------------------------------- the session's last change (design 6.3)

export async function readLastChange(db: Db, sessionId: string): Promise<LastChange | null> {
  const rows = await db.query<{ last: LastChange | null }>(
    "SELECT context -> 'last' AS last FROM session WHERE id = $1",
    [sessionId],
  );
  return rows[0]?.last ?? null;
}

export function writeLastChange(db: Db, sessionId: string, c: LastChange | null): Promise<void> {
  return setContext(db, sessionId, "last", c);
}

async function setContext(db: Db, sessionId: string, key: string, value: unknown): Promise<void> {
  if (value === null)
    await db.query("UPDATE session SET context = context - $2::text WHERE id = $1", [
      sessionId,
      key,
    ]);
  else
    await db.query(
      "UPDATE session SET context = jsonb_set(context, ARRAY[$2::text], $3::jsonb) WHERE id = $1",
      [sessionId, key, JSON.stringify(value)],
    );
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

/** `touched`: the job this sentence saved on or answered about, for the 2-minute rule. */
type Done = {
  intent: string;
  outcome: Outcome;
  last: LastChange | null | undefined;
  touched?: number;
};

type Work = (shop: ShopDb, q: Db, now: Date) => Promise<Done>;

/**
 * One transaction under the shop's lock: do the work, remember the session's last change, store the response
 * on the claimed request_log row. The mode is read first, because it may read the database and no query may
 * wait on the transaction that is open.
 */
async function execute(
  deps: Deps,
  auth: Auth,
  meta: { clientId: string; source: string; transcript: string | null },
  timing: { stt: number; nlu: number },
  work: Work,
): Promise<SayResponse> {
  const started = performance.now();
  const mode = await modeFor(deps, { id: auth.userId });
  return deps.db.tx(auth.shopId, async (q): Promise<SayResponse> => {
    const shop = shopDb(q, auth.shopId, deps.now);
    const done = await work(shop, q, deps.now());
    if (done.last !== undefined) await writeLastChange(q, auth.sessionId, done.last);
    if (done.touched !== undefined)
      await setContext(q, auth.sessionId, "touched", {
        job_id: done.touched,
        at: deps.now().toISOString(),
      });
    const spent = Math.max(0, Math.round(performance.now() - started));
    const res: SayResponse = {
      mode,
      transcript: meta.transcript,
      intent: done.intent,
      reply: done.outcome.reply,
      card: done.outcome.card,
      ms: { stt: timing.stt, nlu: timing.nlu, total: spent + timing.stt + timing.nlu },
    };
    await q.query(
      `UPDATE request_log SET response = $3, mode = $4, source = $5, transcript = $6, intent = $7, outcome = $8,
              ms_stt = $9, ms_nlu = $10, ms_total = $11
        WHERE session_id = $1 AND client_id = $2`,
      [
        auth.sessionId,
        meta.clientId,
        JSON.stringify(res),
        `${mode.speech}/${mode.nlu}`,
        meta.source,
        meta.transcript,
        done.intent,
        done.outcome.card.kind,
        res.ms.stt,
        res.ms.nlu,
        res.ms.total,
      ],
    );
    return res;
  });
}

/**
 * `understood` is the model's reading, when there was one (Task D3). `timing` carries the speech and model
 * milliseconds. The claim for (session, client id) must already be held: this stores the response on it.
 */
export function runSentence(
  input: SayInput,
  auth: Auth,
  deps: Deps,
  understood?: Understood | null,
  timing: { stt: number; nlu: number } = { stt: 0, nlu: 0 },
): Promise<SayResponse> {
  return execute(
    deps,
    auth,
    { clientId: input.clientId, source: input.source, transcript: input.text },
    timing,
    async (shop, q, now) => {
      if (input.jobId !== null && (await shop.jobFacts(input.jobId)) === null) throw notFound();
      const req: Req = {
        sessionId: auth.sessionId,
        userId: auth.userId,
        clientId: input.clientId,
        transcript: input.text,
        source: input.source,
        role: auth.role,
      };
      return decide(input, auth, req, shop, q, understood ?? null, now);
    },
  );
}

/** POST /api/undo: the Undo button. The same once-only rule and transaction as a sentence. */
export function runUndo(clientId: string, auth: Auth, deps: Deps): Promise<SayResponse> {
  return execute(
    deps,
    auth,
    { clientId, source: "tap", transcript: null },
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
      const out = await applyUndo(await readLastChange(q, auth.sessionId), req, shop, now);
      return { intent: "undo", outcome: out, last: out.cleared ? null : undefined };
    },
  );
}

/** PATCH /api/jobs/:id: a field fixed by typing. The same once-only rule and transaction as a sentence. */
export function runEdit(
  jobId: number,
  edit: { field: "customer" | "vehicle" | "complaint"; value: string },
  clientId: string,
  auth: Auth,
  deps: Deps,
): Promise<SayResponse> {
  return execute(
    deps,
    auth,
    { clientId, source: "typed", transcript: null },
    { stt: 0, nlu: 0 },
    async (shop, _q, now) => {
      if ((await shop.jobFacts(jobId)) === null) throw notFound();
      const req: Req = {
        sessionId: auth.sessionId,
        userId: auth.userId,
        clientId,
        transcript: "",
        source: "typed",
        role: auth.role,
      };
      const out = await applyEdit(jobId, edit, req, shop, now);
      return {
        intent: "correct",
        outcome: out,
        last: out.change ?? undefined,
        touched: out.change?.job_ids[0],
      };
    },
  );
}

/** POST /api/jobs/:id/confirm: the manager's OK by tap. */
export function runConfirm(
  jobId: number,
  clientId: string,
  auth: Auth,
  deps: Deps,
): Promise<SayResponse> {
  const meta = { clientId, source: "tap", transcript: null };
  return execute(deps, auth, meta, { stt: 0, nlu: 0 }, async (shop, _q, now) => {
    if ((await shop.jobFacts(jobId)) === null) throw notFound();
    const req: Req = {
      sessionId: auth.sessionId,
      userId: auth.userId,
      clientId,
      transcript: "",
      source: "tap",
      role: auth.role,
    };
    const out = await applyConfirm(null, jobId, req, shop, now);
    return { intent: "confirm_jobs", outcome: out, last: out.change ?? undefined };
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
): Promise<Done> {
  const pageJobId = input.jobId;
  const choice = input.source === "choice";
  const last = await readLastChange(q, auth.sessionId);
  const undo = async (): Promise<Done> => {
    const out = await applyUndo(last, req, shop, now);
    return { intent: "undo", outcome: out, last: out.cleared ? null : undefined };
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
  const ctx = await buildCtx(shop, pageJobId !== null);
  const history = async (u: Understood): Promise<Done> => {
    const found = await resolve(u, ctx, pageJobId, shop, { choice });
    return {
      intent: "ask_history",
      outcome: await applyHistory(u, found, shop),
      last: undefined,
      touched: found.kind === "job" ? found.job_id : undefined,
    };
  };
  if (fast?.kind === "history_unnamed") return history(emptyUnderstood("ask_history"));

  // Step 6: understand.
  const u = given ?? parse(input.text, ctx);

  // A feature that is not built yet is answered before any check, whoever speaks (plan decision 13).
  if (!built(u)) return { intent: u.intent, outcome: errorOutcome(reply.r21()), last: undefined };
  if (u.intent === "unknown") {
    const asks = findPhrase(tokenize(input.text).tokens, QUESTION_WORDS) !== null;
    return {
      intent: "unknown",
      outcome: errorOutcome(asks ? reply.r39() : reply.r19()),
      last: undefined,
    };
  }
  if (u.intent === "undo") return undo();
  if (u.intent === "ask_count" || u.intent === "ask_today")
    return { intent: u.intent, outcome: await applyCount(u, shop, now), last: undefined };
  if (u.intent === "confirm_jobs") {
    const out = await applyConfirm(u, null, req, shop, now);
    return { intent: "confirm_jobs", outcome: out, last: out.change ?? undefined };
  }

  // Step 7: checks.
  const checked = check(u, input.text, ctx);
  if ("reject" in checked)
    return { intent: u.intent, outcome: errorOutcome(reply.r19()), last: undefined };

  // Step 8: find the job. Step 9: apply.
  if (checked.u.intent === "ask_history") return history(checked.u);
  const saved = (intent: string, out: Outcome & { change: LastChange | null }): Done => ({
    intent,
    outcome: out,
    last: out.change ?? undefined,
    touched: out.change?.job_ids[0],
  });
  if (checked.u.intent === "correct") {
    // Nothing named: the open page's job, else the job of the speaker's last change (design 5.4).
    // A solo account resolves to a customer, so this is also how a solo correction finds its job.
    let found = await resolve(checked.u, ctx, pageJobId, shop, { choice });
    const lastJob = last?.kind !== "confirm" ? last?.job_ids[0] : undefined;
    if (found.kind !== "job" && !checked.u.target.named) {
      if (pageJobId !== null) found = { kind: "job", job_id: pageJobId, chosen_by: "page" };
      else if (lastJob !== undefined) found = { kind: "job", job_id: lastJob, chosen_by: "recent" };
    }
    return saved("correct", await applyCorrect(checked.u, found, req, shop, now));
  }
  if (checked.u.intent === "new_job") {
    const found = await resolve(checked.u, ctx, pageJobId, shop, { choice });
    return saved(
      "new_job",
      await applyNewJob(checked.u, found, req, shop, now, { create: input.create }),
    );
  }
  // The 2-minute rule: an update in a shop that names nothing, away from a job page (design 5.3).
  const asks = on("new_job");
  const recent =
    asks && ctx.shopKind === "team" && pageJobId === null && !checked.u.target.named
      ? await recentJob(q, shop, auth.sessionId, now)
      : null;
  const found = await resolve(checked.u, ctx, pageJobId, shop, { choice, recent });
  const opts = { asks, create: input.create };
  return saved(
    "update_job",
    await applyUpdate(checked.u, found, req, checked.notes, shop, now, opts),
  );
}
