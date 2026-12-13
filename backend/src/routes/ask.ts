// POST /api/ask and GET /api/ask (P1 item 11, design 6.7): the chat, for the solo owner and the manager only.
// The order follows /api/say: once only, speech, the model, then the count in a READ ONLY transaction, then one
// short write transaction for the chat's own rows and the stored response. Nothing is open while a provider is
// awaited, and nothing but chat_message and request_log is ever written.

import type { Line } from "@kaamkosh/shared/strings";
import type {
  AskCommunity,
  AskResponse,
  ChatMessage,
  InsightQuery,
  Mode,
} from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { communityAnswer } from "../ask/community.ts";
import { LIMITS } from "../config.ts";
import type { Db } from "../db.ts";
import { badRequest, notAllowed } from "../errors.ts";
import {
  type Answer,
  type AskCtx,
  checkedAnswer,
  checkRead,
  readByModel,
} from "../insights/ask.ts";
import { enrich } from "../insights/askDetail.ts";
import { daySaid, type Read, readByRules, saysPeriod } from "../insights/askRules.ts";
import { metrics } from "../insights/metrics.ts";
import { savedQuery } from "../insights/saved.ts";
import { countModel, countSpeech, modeFor } from "../mode.ts";
import { once, storeOn } from "../say/pipeline.ts";
import { r20 } from "../say/reply.ts";
import { r47, r48 } from "../say/replyAsk.ts";
import { type Audio, transcribe } from "../stt.ts";
import { istDay } from "../time.ts";
import { type Auth, type AuthHook, limiterOf } from "./auth.ts";
import { clientIdOk, hear, readForm, sentenceOf } from "./say.ts";

const KEEP = 50; // messages kept per user (design 7)
const COUNT_TIMEOUT_MS = 2000; // design 4.6: the chat's counts run with a 2-second statement timeout

/** Stores the response on this run's claimed request_log row, source "ask". Zero rows: someone took the claim
 * over, so storeOn throws 409 and the chat rows written in the same transaction roll back. */
const store = (
  q: Db,
  auth: Auth,
  clientId: string,
  token: string,
  res: AskResponse,
  outcome: string,
) =>
  storeOn(q, { sessionId: auth.sessionId, clientId, token }, res, {
    mode: `${res.mode.speech}/${res.mode.nlu}`,
    source: "ask",
    transcript: res.transcript,
    intent: "ask_hisaab",
    outcome,
  });

async function lastQueries(db: Db, userId: number): Promise<InsightQuery[]> {
  const rows = await db.query<{ query: InsightQuery }>(
    `SELECT query FROM chat_message WHERE user_id = $1 AND role = 'app' AND query IS NOT NULL
      ORDER BY id DESC LIMIT 3`,
    [userId],
  );
  return rows.map((r) => r.query);
}

export function registerAsk(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const takeAsk = limiterOf(deps.now, LIMITS.askPerUser);
  app.get("/api/ask", { onRequest: authHook }, async (req) => {
    if (req.auth.role === "technician") throw notAllowed();
    const rows = await deps.db.query<{
      id: number;
      role: "user" | "app";
      text: string;
      result: { reply: Line; result: ChatMessage["result"]; community?: AskCommunity } | null;
      created_at: string;
    }>(
      `SELECT * FROM (SELECT id, role, text, result, created_at FROM chat_message WHERE user_id = $1
        ORDER BY id DESC LIMIT ${KEEP}) m ORDER BY id`,
      [req.auth.userId],
    );
    const messages: ChatMessage[] = rows.map((r) => ({
      id: r.id,
      role: r.role,
      text: r.text,
      reply: r.result?.reply ?? null,
      result: r.result?.result ?? null,
      ...(r.result?.community && { community: r.result.community }),
      at: r.created_at,
    }));
    return { messages };
  });

  // The web Ask page's "Clear": the user's own chat history only.
  app.delete("/api/ask", { onRequest: authHook }, async (req, reply) => {
    if (req.auth.role === "technician") throw notAllowed();
    await deps.db.query("DELETE FROM chat_message WHERE user_id = $1", [req.auth.userId]);
    return reply.code(204).send();
  });

  // The Ask box's mic: what was said, as text for the box. Nothing is asked or stored; the person sends it.
  app.post("/api/transcribe", { onRequest: authHook }, async (req, reply) => {
    const auth = req.auth;
    if (auth.role === "technician") throw notAllowed();
    takeAsk(String(auth.userId), reply);
    if (!req.isMultipart()) throw badRequest();
    // No speech (no key, a cap, a provider switched off): the same mode the other speech routes answer, and the app shows its type-instead message.
    const mode = await modeFor(deps, { id: auth.userId });
    if (mode.speech === "none") return { text: "", error: "limited", mode };
    const { audio } = await readForm(req);
    if (!audio) throw badRequest();
    const names = (await metrics(deps.db, auth.shopId).names("customer")).map((x) => x.name);
    const stt = await transcribe(audio, names.slice(0, 50), deps);
    if (!stt.ok) return { text: "", error: stt.why };
    await countSpeech(deps.db, auth.userId, deps.now());
    return { text: stt.text };
  });

  app.post("/api/ask", { onRequest: authHook }, async (req, reply) => {
    const auth = req.auth;
    if (auth.role === "technician") throw notAllowed();
    takeAsk(String(auth.userId), reply);
    // Multipart like /api/say, or JSON { client_id, text }.
    let fields: Record<string, string> = {};
    let audio: Audio | null = null;
    if (req.isMultipart()) ({ fields, audio } = await readForm(req));
    else {
      const body = req.body as Record<string, unknown> | null;
      for (const k of ["client_id", "text"])
        if (typeof body?.[k] === "string") fields[k] = body[k] as string;
    }
    if (!clientIdOk(fields.client_id)) throw badRequest();
    const clientId = fields.client_id;
    let text = sentenceOf(fields, audio);

    return once<AskResponse>(deps, auth, clientId, "ask", async (token) => {
      const started = performance.now();
      const timing = { stt: 0, nlu: 0 };
      const out = (mode: Mode, reply: Line, transcript: string | null): AskResponse => ({
        mode,
        transcript,
        reply,
        result: null,
        ms: { ...timing, total: timing.stt + timing.nlu },
      });
      const mode = await modeFor(deps, { id: auth.userId });
      const today = istDay(deps.now());
      const m = metrics(deps.db, auth.shopId);
      const shop = (
        await deps.db.query<{ kind: "solo" | "team"; trade: string }>(
          "SELECT kind, trade FROM shop WHERE id = $1",
          [auth.shopId],
        )
      )[0] as { kind: "solo" | "team"; trade: string };
      const [customers, technicians] = await Promise.all([
        m.names("customer"),
        m.names("technician"),
      ]);
      const ctx: AskCtx = { today, role: auth.role, trade: shop.trade, customers, technicians };

      if (audio) {
        const terms = async () => customers.map((x) => x.name).slice(0, 50);
        const heard = await hear(deps, auth, { clientId, token }, mode, audio, terms, timing);
        if (!heard.ok) return out(heard.mode, heard.line, null);
        text = heard.text;
        if (text === "") {
          const res = out(mode, r20(), "");
          await deps.db.tx(null, (q) => store(q, auth, clientId, token, res, "error"));
          return res;
        }
      }

      // Step 6: keep the question and the answer, the newest 50 per user, and the response for a replay.
      // `query`: the model reads follow-ups from it.
      const keep = async (a: Answer, query: InsightQuery | null, community?: AskCommunity) => {
        const spent = Math.max(0, Math.round(performance.now() - started));
        const res: AskResponse = {
          mode,
          transcript: text,
          reply: a.reply,
          result: a.result,
          ...(community && { community }),
          ms: { ...timing, total: Math.max(spent, timing.stt + timing.nlu) },
        };
        await deps.db.tx(null, async (q) => {
          const at = deps.now().toISOString();
          await q.query(
            `INSERT INTO chat_message (user_id, role, text, created_at) VALUES ($1, 'user', $2, $3)`,
            [auth.userId, text, at],
          );
          await q.query(
            `INSERT INTO chat_message (user_id, role, text, query, result, created_at)
             VALUES ($1, 'app', $2, $3, $4, $5)`,
            [
              auth.userId,
              a.reply.en,
              query === null ? null : JSON.stringify(query),
              JSON.stringify({ reply: a.reply, result: a.result, ...(community && { community }) }),
              at,
            ],
          );
          await q.query(
            `DELETE FROM chat_message WHERE user_id = $1 AND id NOT IN
               (SELECT id FROM chat_message WHERE user_id = $1 ORDER BY id DESC LIMIT ${KEEP})`,
            [auth.userId],
          );
          await store(
            q,
            auth,
            clientId,
            token,
            res,
            a.result?.kind ?? (community ? `community_${community.kind}` : "reply"),
          );
        });
        return res;
      };

      // Community questions (rates, open jobs, who has a part) are read by rules first, no model.
      const cm = await deps.db.tx(null, async (q) => {
        await q.query("SET TRANSACTION READ ONLY");
        return communityAnswer(q, auth, text, today);
      });
      if (cm) return keep({ reply: cm.reply, result: null }, null, cm.community);

      // Step 1: read the question. A model that fails to answer leaves it to the rules; a model that answers
      // with output that fails the checks gets reply 47.
      let read: Read | null = null;
      let modelRefused = false;
      const rulesRead = () =>
        readByRules(text, {
          trade: shop.trade,
          shopKind: shop.kind,
          customers: customers.map((x) => ({ ref: `c${x.id}`, name: x.name, spoken: null })),
        });
      // The questions asked most have their query written once (insights/saved.ts): no model, no guess.
      const saved = savedQuery(text);
      if (saved) read = checkRead({ kind: "insight", query: saved }, ctx);
      if (read === null && mode.nlu === "model") {
        const t0 = performance.now();
        const r = await readByModel(text, ctx, await lastQueries(deps.db, auth.userId), deps);
        timing.nlu = Math.round(performance.now() - t0);
        if (r.why === "ok") {
          await countModel(deps.db, auth.userId, deps.now());
          read = r.read;
          modelRefused = r.read === null;
          // A model that picks a period nobody said (it likes "today") is overruled: no period means this month.
          if (read?.query?.period && !saysPeriod(text))
            read = { ...read, query: { ...read.query, period: null, compare_to: null } };
        }
      }
      // The model's query is checked against the words (owner, 30 Nov: "November" read as last month): what the
      // question says in so many words, a period, a measure, a customer, overrules the model's guess.
      const rules = rulesRead();
      const ruled = rules.query ? checkRead(rules, ctx) : null;
      if (!saved && read?.kind === "insight" && read.query && ruled?.query) {
        const m = read.query;
        const r = ruled.query;
        const reviewed: typeof m = {
          ...m,
          measures: [...new Set([...r.measures, ...m.measures])],
          period: r.period ?? m.period,
          compare_to: r.period ? (r.compare_to ?? null) : m.compare_to,
          filter: { ...m.filter, ...r.filter },
        };
        read = checkRead({ ...read, query: reviewed }, ctx) ?? ruled;
      } else if (!saved && read !== null && read.kind !== "insight" && ruled?.kind === "insight") {
        // a model that refused or missed a plain question about the numbers: the rules answer it
        read = ruled;
      } else if (read === null && !modelRefused) {
        // The rules' query passes the same checks as the model's (a technician grouping for solo is reply 47).
        read = rules.query ? ruled : rules;
      }

      // A day said with its month ("27th of November") is that day, whatever the model picked.
      const day = daySaid(text, ctx.today);
      if (day && read?.kind === "insight" && read.query)
        read = { ...read, query: { ...read.query, period: day } };

      // Steps 2 to 5: count in a READ ONLY transaction with a 2-second statement timeout, then word and check.
      let a: Answer;
      if (read?.kind === "insight" && read.query) {
        const query = read.query;
        a = await deps.db.tx(null, async (q) => {
          await q.query("SET TRANSACTION READ ONLY");
          await q.query(`SET LOCAL statement_timeout = ${COUNT_TIMEOUT_MS}`);
          const mm = metrics(q, auth.shopId);
          return enrich(await checkedAnswer(query, mm, ctx), query, mm, ctx);
        });
        if (a.miss) req.log.warn({ miss: a.miss }, "chat answer failed the number check");
      } else if (read?.kind === "work_sentence") {
        a = { reply: r48(), result: null };
      } else {
        a = { reply: r47(), result: null };
      }

      return keep(a, read?.kind === "insight" ? read.query : null);
    });
  });
}
