// Every line the demo video says into the app (scripts/demo/fixture.ts, docs/video/DEMO-SCRIPT.md), run in recording
// order on a freshly seeded in-memory database at a fixed clock, through the real /api/say and /api/ask. Nothing
// touches the local or live database.
//
//   node scripts/demo/run.ts            the rules alone (no model key)
//   node scripts/demo/run.ts --model    with the model as the live app reads (keys from ../.env; real calls)
//   node scripts/demo/run.ts --deva     the lines as the phone's Hindi recogniser writes them (Devanagari)
//
// check.ts runs both scripts; stage.ts runs them ten times the way the app speaks (hold, then commit).
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { HeldResult, SayResponse } from "@kaamkosh/shared/types";
import { buildApp } from "../../src/app.ts";
import { connectTest, type Db } from "../../src/db.ts";
import { seedIfEmpty } from "../../src/seed.ts";
import {
  type Delta,
  type Find,
  type JobExpect,
  LINES,
  monthPattern,
  NONE,
  parseDemoNow,
  type Who,
} from "./fixture.ts";

export type RunOptions = {
  deva: boolean;
  model: boolean;
  /** direct: a sentence saves at once. stage: hold, then commit, then replay the same client_id once */
  mode: "direct" | "stage";
  now?: Date;
  quiet?: boolean;
};
export type Check = { beat: string; said: string; ok: boolean; got: string };
/** What a line did, stripped of anything that changes from run to run (ids, timings). */
export type TraceEntry = {
  id: string;
  intent: string | null;
  card: string | null;
  reply: string;
  held: boolean;
  review: boolean;
  delta: Delta | null;
  job: Record<string, unknown> | null;
  replay: "same" | "differs" | "rows_added" | "n/a";
};
export type RunResult = {
  checks: Check[];
  trace: TraceEntry[];
  totals: Delta;
  modes: Record<string, number>;
  calls: string[];
};

const PEOPLE: Record<Who, [mobile: string, otp: string]> = {
  imran: ["9000000001", "111111"],
  raju: ["9000000003", "333333"],
  meena: ["9000000002", "222222"],
};
const TABLES = ["job", "job_update", "job_item", "customer"] as const;

function form(fields: Record<string, string>) {
  const b = `----demo${randomUUID()}`;
  const body = Object.entries(fields)
    .map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)
    .join("");
  return { body: `${body}--${b}--\r\n`, type: `multipart/form-data; boundary=${b}` };
}
/** A response without what differs between two identical answers (timings). */
const stable = (r: SayResponse): unknown => {
  const { ms: _ms, stt: _stt, ...rest } = r as SayResponse & { ms?: number; stt?: unknown };
  return rest;
};
const en = (r: { reply?: { en?: string } | null; intent?: string } | null) =>
  `${r?.intent ? `[${r.intent}] ` : ""}${r?.reply?.en ?? JSON.stringify(r)}`;

export async function runDemo(opts: RunOptions): Promise<RunResult> {
  const { deva, model, mode } = opts;
  const say_ = (p: readonly [string, string]) => p[deva ? 1 : 0];
  let current = new Date(opts.now ?? parseDemoNow());
  const clock0 = new Date(current);

  const env: Record<string, string> = { SIGNUP_OTP_IN_REPLY: "true" };
  if (model)
    for (const line of readFileSync(new URL("../../../.env", import.meta.url), "utf8").split(
      "\n",
    )) {
      const m = line.match(/^(LLM_API_KEY|LLM_BASE_URL|LLM_MODEL|GEMINI_API_KEY)=(.*)$/);
      if (m) env[m[1] as string] = (m[2] as string).replace(/^["']|["']$/g, "");
    }

  const db: Db = await connectTest();
  await seedIfEmpty(db, current, 5);
  const calls: string[] = [];
  const app = buildApp({
    db,
    now: () => new Date(current),
    env,
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      const res = await globalThis.fetch(input, init);
      calls.push(`${String(input).replace(/\?.*/, "").slice(0, 60)} ${res.status}`);
      return res;
    }) as typeof fetch,
  });
  await app.ready();

  const tokens = new Map<Who, { token: string; shop: number }>();
  async function actor(who: Who) {
    const known = tokens.get(who);
    if (known) return known;
    const [mobile, otp] = PEOPLE[who];
    const res = await app.inject({ method: "POST", url: "/api/login", payload: { mobile, otp } });
    const token = (JSON.parse(res.body) as { token: string }).token;
    const rows = await db.query<{ shop_id: number }>(
      'SELECT shop_id FROM "user" WHERE phone = $1',
      [mobile],
    );
    const made = { token, shop: Number(rows[0]?.shop_id) };
    tokens.set(who, made);
    return made;
  }
  // with the model, a pause between lines as when filming: the free tier allows about 8,000 tokens a minute
  const pause = () => (model ? new Promise((done) => setTimeout(done, 9000)) : Promise.resolve());
  const tick = () => {
    current = new Date(current.getTime() + 2000);
  };
  const modes: Record<string, number> = {};

  async function postSay(
    token: string,
    clientId: string,
    text: string,
    screen: string,
    extra: Record<string, string>,
  ): Promise<SayResponse> {
    const { body, type } = form({
      client_id: clientId,
      screen,
      source: "device_speech",
      text,
      ...(mode === "stage" ? { hold: "true" } : {}),
      ...extra,
    });
    const res = await app.inject({
      method: "POST",
      url: "/api/say",
      headers: { "content-type": type, authorization: `Bearer ${token}` },
      payload: body,
    });
    tick();
    return JSON.parse(res.body) as SayResponse;
  }
  /** Says a sentence the way the app does: in stage mode held, then committed by the user's tap. */
  async function say(
    token: string,
    text: string,
    screen = "jobs",
    extra: Record<string, string> = {},
  ): Promise<{
    res: SayResponse;
    first: SayResponse;
    clientId: string;
    held: boolean;
    review: boolean;
  }> {
    await pause();
    const clientId = randomUUID();
    const first = await postSay(token, clientId, text, screen, extra);
    let res = first;
    let held = false;
    if (mode === "stage" && first.held) {
      held = true;
      const out = await app.inject({
        method: "POST",
        url: `/api/held/${first.held.id}/commit`,
        headers: { authorization: `Bearer ${token}` },
      });
      tick();
      const done = JSON.parse(out.body) as HeldResult;
      if (done.status !== "committed" || !done.response)
        throw new Error(`commit of "${text}" answered ${out.body.slice(0, 200)}`);
      res = done.response;
    }
    const nlu = res.mode?.nlu ?? "none";
    modes[nlu] = (modes[nlu] ?? 0) + 1;
    return { res, first, clientId, held, review: first.review?.required === true };
  }
  async function ask(token: string, text: string): Promise<{ reply: { en: string } }> {
    await pause();
    const res = await app.inject({
      method: "POST",
      url: "/api/ask",
      headers: { authorization: `Bearer ${token}` },
      payload: { client_id: randomUUID(), text },
    });
    tick();
    return JSON.parse(res.body);
  }
  async function counts(): Promise<Delta> {
    const out = {} as Delta;
    for (const t of TABLES)
      out[t] = Number((await db.query<{ n: number }>(`SELECT count(*) AS n FROM ${t}`))[0]?.n);
    return out;
  }
  const diff = (a: Delta, b: Delta): Delta => ({
    job: b.job - a.job,
    job_update: b.job_update - a.job_update,
    job_item: b.job_item - a.job_item,
    customer: b.customer - a.customer,
  });
  const JOB_SQL = `SELECT j.id, j.number, j.total, j.paid, j.status, j.payment, j.due_date, j.deleted_at, c.name, c.phone,
            u.name AS tech,
            (SELECT coalesce(sum(i.amount), 0) FROM job_item i WHERE i.job_id = j.id AND i.kind = 'cost') AS cost_items,
            (SELECT count(*) FROM job_item i WHERE i.job_id = j.id AND i.kind = 'cost') AS n_cost
       FROM job j JOIN customer c ON c.id = j.customer_id LEFT JOIN "user" u ON u.id = j.assigned_to`;
  type Job = Record<string, unknown>;
  async function jobOf(name: string, shop: number): Promise<Job | null> {
    const rows = await db.query<Job>(
      `${JOB_SQL} WHERE c.name ILIKE $1 AND j.shop_id = $2 ORDER BY j.created_at DESC, j.id DESC LIMIT 1`,
      [`${name}%`, shop],
    );
    return rows[0] ?? null;
  }
  async function jobById(id: unknown): Promise<Job | null> {
    return (await db.query<Job>(`${JOB_SQL} WHERE j.id = $1`, [id]))[0] ?? null;
  }

  const out: Check[] = [];
  const trace: TraceEntry[] = [];
  const check = (beat: string, said: string, ok: boolean, got: string) => {
    out.push({ beat, said, ok, got });
    if (!opts.quiet) console.log(`${ok ? "PASS" : "FAIL"}  ${beat}  "${said}"\n      ${got}`);
  };
  const stepJob = new Map<string, Job>();
  const find = async (f: Find, shop: number): Promise<Job | null> => {
    if ("step" in f) {
      const known = stepJob.get(f.step);
      return known ? await jobById(known.id) : null;
    }
    return jobOf(say_(f), shop);
  };
  const describe = (j: Job | null) =>
    `job ${j?.number} ${j?.name} total ${j?.total} cost ${j?.cost_items} (${j?.n_cost} items) paid ${j?.paid} ${j?.status} ${j?.payment}${j?.tech ? ` -> ${j.tech}` : ""}${j?.deleted_at ? " DELETED" : ""}`;

  async function judge(
    e: JobExpect,
    j: Job | null,
    before: Job | null,
  ): Promise<{ ok: boolean; bad: string[] }> {
    const bad: string[] = [];
    const want = (name: string, ok: boolean) => {
      if (!ok) bad.push(name);
    };
    if (e.total !== undefined) want("total", Number(j?.total) === e.total);
    if (e.paid !== undefined) want("paid", Number(j?.paid) === e.paid);
    if (e.cost_items !== undefined) want("cost_items", Number(j?.cost_items) === e.cost_items);
    if (e.n_cost !== undefined) want("n_cost", Number(j?.n_cost) === e.n_cost);
    if (e.status !== undefined) want("status", j?.status === e.status);
    if (e.payment !== undefined) want("payment", j?.payment === e.payment);
    if (e.tech !== undefined) want("tech", j?.tech === e.tech);
    if (e.deleted !== undefined) want("deleted", (j?.deleted_at != null) === e.deleted);
    if (e.has_due) want("due_date", j?.due_date != null);
    if (e.phone_ends) want("phone", String(j?.phone ?? "").endsWith(e.phone_ends));
    if (e.same_job) want("same_job", j?.id === before?.id);
    if (e.paid_plus !== undefined)
      want("paid_plus", Number(j?.paid) === Number(before?.paid) + e.paid_plus);
    if (e.same_job_as) want("same_job_as", j?.id === stepJob.get(e.same_job_as)?.id);
    if (e.estimate !== undefined) {
      const req = await db.query<{ amount: number }>(
        `SELECT u.amount FROM job_update u JOIN job j ON j.id = u.job_id WHERE j.number = 143
          AND u.amount_kind = 'estimate' ORDER BY u.id DESC LIMIT 1`,
      );
      want("estimate", Number(req[0]?.amount) === e.estimate);
    }
    if (e.cost_update !== undefined) {
      const req = await db.query<{ amount: number }>(
        `SELECT amount FROM job_update WHERE job_id = $1 AND amount_kind = 'cost' AND deleted_at IS NULL
          ORDER BY id DESC LIMIT 1`,
        [j?.id],
      );
      want("cost_update", Number(req[0]?.amount) === e.cost_update);
    }
    return { ok: bad.length === 0, bad };
  }
  const snapshot = (j: Job | null): Record<string, unknown> | null =>
    j && {
      number: j.number,
      name: j.name,
      total: Number(j.total),
      paid: Number(j.paid),
      status: j.status,
      payment: j.payment,
      tech: j.tech ?? null,
      cost_items: Number(j.cost_items),
      n_cost: Number(j.n_cost),
      deleted: j.deleted_at != null,
    };

  /** The app sends the same client_id again after a lost answer: same answer, no new rows. */
  async function replayOf(
    token: string,
    s: { res: SayResponse; first: SayResponse; clientId: string },
    said: string,
    screen: string,
    extra: Record<string, string>,
    id: string,
  ): Promise<TraceEntry["replay"]> {
    if (mode !== "stage") return "n/a";
    const rows = await counts();
    const again = await postSay(token, s.clientId, said, screen, extra);
    const sameRows = JSON.stringify(rows) === JSON.stringify(await counts());
    const sameAnswer =
      JSON.stringify(stable(again)) === JSON.stringify(stable(s.first)) ||
      JSON.stringify(stable(again)) === JSON.stringify(stable(s.res));
    const replay = !sameRows ? "rows_added" : sameAnswer ? "same" : "differs";
    if (replay !== "same")
      check(`${id} replay`, said, false, `${replay}: ${en(again)} | first ${en(s.first)}`);
    return replay;
  }

  for (const line of LINES) {
    const { token, shop } = await actor(line.who);
    const said = say_(line.said);
    const ctx = line.context ? await find(line.context, shop) : null;
    const before = line.job ? await find(line.job.find, shop) : null;
    const rowsBefore = await counts();
    let reply = "";
    let intent: string | null = null;
    let card: string | null = null;
    let held = false;
    let review = false;
    let replay: TraceEntry["replay"] = "n/a";
    let shown = "";
    if (line.kind === "ask") {
      const a = await ask(token, said);
      reply = a.reply.en;
      shown = en(a);
    } else {
      const s = await say(
        token,
        said,
        line.screen ?? "jobs",
        ctx ? { job_id: String(ctx.id) } : {},
      );
      reply = s.res.reply?.en ?? "";
      intent = s.res.intent ?? null;
      card = s.res.card?.kind ?? null;
      held = s.held;
      review = s.review;
      shown = en(s.res);
      const extra = ctx ? { job_id: String(ctx.id) } : {};
      replay = await replayOf(token, s, said, line.screen ?? "jobs", extra, line.id);
    }
    const delta = diff(rowsBefore, await counts());
    const job = line.job ? await find(line.job.find, shop) : null;
    if (job) stepJob.set(line.id, job);
    const problems: string[] = [];
    if (line.intent && intent !== line.intent)
      problems.push(`intent ${intent} (want ${line.intent})`);
    if (line.reply && !monthPattern(line.reply, clock0).test(reply))
      problems.push(`reply does not match /${line.reply}/`);
    if (line.job) {
      const v = await judge(line.job.expect, job, before);
      if (!v.ok) problems.push(`job: ${v.bad.join(", ")}`);
    }
    const wantRows = line.delta ?? (line.kind === "ask" ? NONE : undefined);
    if (wantRows && JSON.stringify(delta) !== JSON.stringify(wantRows))
      problems.push(`rows ${JSON.stringify(delta)} (want ${JSON.stringify(wantRows)})`);
    check(
      line.id,
      said,
      problems.length === 0,
      `${shown}${job ? ` | ${describe(job)}` : ""}${wantRows ? ` | rows +${delta.job}/${delta.job_update}/${delta.job_item}/${delta.customer}` : ""}${problems.length ? ` | WRONG: ${problems.join("; ")}` : ""}`,
    );
    trace.push({
      id: line.id,
      intent,
      card,
      reply,
      held,
      review,
      delta,
      job: snapshot(job),
      replay,
    });
  }

  // When the read-back is wrong, the phrase that puts it right, said inside that line's job once the story is over.
  for (const line of LINES) {
    if (!line.recovery) continue;
    const { token } = await actor(line.who);
    const target = stepJob.get(line.id);
    const said = say_(line.recovery.said);
    const extra = { job_id: String(target?.id) };
    const s = await say(token, said, "job", extra);
    const replay = await replayOf(token, s, said, "job", extra, `${line.id} recovery`);
    const j = await jobById(target?.id);
    const v = await judge(line.recovery.expect, j, target ?? null);
    const wrongIntent = line.recovery.intent && s.res.intent !== line.recovery.intent;
    check(
      `${line.id} recovery`,
      said,
      v.ok && !wrongIntent,
      `${en(s.res)} | ${describe(j)}${v.ok ? "" : ` | WRONG: ${v.bad.join(", ")}`}`,
    );
    trace.push({
      id: `${line.id} recovery`,
      intent: s.res.intent ?? null,
      card: s.res.card?.kind ?? null,
      reply: s.res.reply?.en ?? "",
      held: s.held,
      review: s.review,
      delta: null,
      job: snapshot(j),
      replay,
    });
  }

  const totals = await counts();
  await app.close();
  await db.close?.();
  return { checks: out, trace, totals, modes, calls };
}

export function summary(r: RunResult, o: Pick<RunOptions, "deva" | "model">): string {
  const failed = r.checks.filter((c) => !c.ok);
  return `${r.checks.length - failed.length}/${r.checks.length} passed${o.model ? " (model)" : " (rules)"}${o.deva ? " (Devanagari)" : ""}`;
}

if (import.meta.main) {
  const o = { deva: process.argv.includes("--deva"), model: process.argv.includes("--model") };
  const r = await runDemo({ ...o, mode: "direct" });
  console.log(`nlu modes: ${JSON.stringify(r.modes)}; model calls: ${r.calls.length}`);
  for (const c of [...new Set(r.calls)])
    console.log(`  ${c} x${r.calls.filter((x) => x === c).length}`);
  console.log(`\n${summary(r, o)}`);
  process.exit(r.checks.some((c) => !c.ok) ? 1 : 0);
}
