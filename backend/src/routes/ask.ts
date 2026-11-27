// POST /api/ask and GET /api/ask (P1 item 11, design 6.7): the chat, for the solo owner and the manager only.
// The order follows /api/say: once only, speech, the model, then the count in a READ ONLY transaction, then one
// short write transaction for the chat's own rows and the stored response. Nothing is open while a provider is
// awaited, and nothing but chat_message and request_log is ever written.

import type { Line } from "@kaamkosh/shared/strings";
import type { AskResponse, ChatMessage, InsightQuery, Mode } from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { AUDIO_TYPES, MAX_TEXT_CHARS } from "../config.ts";
import type { Db } from "../db.ts";
import { ApiException, badRequest } from "../errors.ts";
import {
  type Answer,
  type AskCtx,
  checkedAnswer,
  checkRead,
  readByModel,
} from "../insights/ask.ts";
import { type Read, readByRules } from "../insights/askRules.ts";
import { metrics } from "../insights/metrics.ts";
import { countModel, countSpeech, modeFor, switchOff } from "../mode.ts";
import { claim, release } from "../say/pipeline.ts";
import { REPLY_22, REPLY_23, r20 } from "../say/reply.ts";
import { r47, r48 } from "../say/replyAsk.ts";
import { transcribe } from "../stt.ts";
import { istDay } from "../time.ts";
import type { Auth, AuthHook } from "./auth.ts";
import { notAllowed } from "./hisaab.ts";
import { clientIdOk, readForm } from "./say.ts";

const KEEP = 50; // messages kept per user (design 7)
const COUNT_TIMEOUT_MS = 2000; // design 4.6: the chat's counts run with a 2-second statement timeout

type Audio = { bytes: Uint8Array; type: string; name: string };

/** Stores the response on this run's claimed request_log row, source "ask". Zero rows: someone took the claim
 * over, so throw 409 and the chat rows written in the same transaction roll back. */
async function store(
  q: Db,
  auth: Auth,
  clientId: string,
  token: string,
  res: AskResponse,
  outcome: string,
): Promise<void> {
  const rows = await q.query(
    `UPDATE request_log SET response = $4, mode = $5, source = 'ask', transcript = $6, intent = 'ask_hisaab',
            outcome = $7, ms_stt = $8, ms_nlu = $9, ms_total = $10
      WHERE session_id = $1 AND client_id = $2 AND created_at = $3 AND response IS NULL RETURNING 1`,
    [
      auth.sessionId,
      clientId,
      token,
      JSON.stringify(res),
      `${res.mode.speech}/${res.mode.nlu}`,
      res.transcript,
      outcome,
      res.ms.stt,
      res.ms.nlu,
      res.ms.total,
    ],
  );
  if (rows.length === 0) throw new ApiException(409, "in_progress");
}

async function lastQueries(db: Db, userId: number): Promise<InsightQuery[]> {
  const rows = await db.query<{ query: InsightQuery }>(
    `SELECT query FROM chat_message WHERE user_id = $1 AND role = 'app' AND query IS NOT NULL
      ORDER BY id DESC LIMIT 3`,
    [userId],
  );
  return rows.map((r) => r.query);
}

export function registerAsk(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  app.get("/api/ask", { onRequest: authHook }, async (req) => {
    if (req.auth.role === "technician") throw notAllowed();
    const rows = await deps.db.query<{
      id: number;
      role: "user" | "app";
      text: string;
      result: { reply: Line; result: ChatMessage["result"] } | null;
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
      at: r.created_at,
    }));
    return { messages };
  });

  app.post("/api/ask", { onRequest: authHook }, async (req) => {
    const auth = req.auth;
    if (auth.role === "technician") throw notAllowed();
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
    if ((fields.text === undefined) === (audio === null)) throw badRequest();
    let text = fields.text?.trim() ?? "";
    if (fields.text !== undefined) {
      if (text === "") throw badRequest();
      if (Array.from(text).length > MAX_TEXT_CHARS) throw new ApiException(413, "too_large");
    }
    if (audio && !(audio.type in AUDIO_TYPES)) throw badRequest();

    const c = await claim(deps.db, auth.sessionId, clientId, auth.userId, deps.now(), "ask");
    if (c.state === "done") return c.response as unknown as AskResponse;
    if (c.state === "busy") throw new ApiException(409, "in_progress");
    const started = performance.now();
    const timing = { stt: 0, nlu: 0 };
    const out = (mode: Mode, reply: Line, transcript: string | null): AskResponse => ({
      mode,
      transcript,
      reply,
      result: null,
      ms: { ...timing, total: timing.stt + timing.nlu },
    });
    try {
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
        if (mode.speech === "none") {
          await release(deps.db, auth.sessionId, clientId, c.token);
          return out(mode, REPLY_23, null);
        }
        const stt = await transcribe(audio, customers.map((x) => x.name).slice(0, 50), deps);
        timing.stt = stt.ms;
        if (!stt.ok) {
          await release(deps.db, auth.sessionId, clientId, c.token);
          if (stt.why === "payment" || stt.why === "auth") {
            switchOff(deps, "sarvam");
            return out(await modeFor(deps, { id: auth.userId }), REPLY_23, null);
          }
          return out(mode, REPLY_22, null);
        }
        await countSpeech(deps.db, auth.userId, deps.now());
        text = stt.text;
        if (text === "") {
          const res = out(mode, r20(), "");
          await deps.db.tx(null, (q) => store(q, auth, clientId, c.token, res, "error"));
          return res;
        }
      }

      // Step 1: read the question. A model that fails to answer leaves it to the rules; a model that answers
      // with output that fails the checks gets reply 47.
      let read: Read | null = null;
      let modelRefused = false;
      if (mode.nlu === "model") {
        const t0 = performance.now();
        const r = await readByModel(text, ctx, await lastQueries(deps.db, auth.userId), deps);
        timing.nlu = Math.round(performance.now() - t0);
        if (r.why === "payment" || r.why === "auth") switchOff(deps, "model");
        if (r.why === "ok") {
          await countModel(deps.db, auth.userId, deps.now());
          read = r.read;
          modelRefused = r.read === null;
        }
      }
      if (read === null && !modelRefused) {
        read = readByRules(text, {
          trade: shop.trade,
          shopKind: shop.kind,
          customers: customers.map((x) => ({ ref: `c${x.id}`, name: x.name, spoken: null })),
        });
        // The rules' query passes the same checks as the model's (a technician grouping for solo is reply 47).
        if (read.query) read = checkRead(read, ctx);
      }

      // Steps 2 to 5: count in a READ ONLY transaction with a 2-second statement timeout, then word and check.
      let a: Answer;
      if (read?.kind === "insight" && read.query) {
        const query = read.query;
        a = await deps.db.tx(null, async (q) => {
          await q.query("SET TRANSACTION READ ONLY");
          await q.query(`SET LOCAL statement_timeout = ${COUNT_TIMEOUT_MS}`);
          return checkedAnswer(query, metrics(q, auth.shopId), ctx);
        });
        if (a.miss) req.log.warn({ miss: a.miss }, "chat answer failed the number check");
      } else if (read?.kind === "work_sentence") {
        a = { reply: r48(), result: null };
      } else {
        a = { reply: r47(), result: null };
      }

      // Step 6: keep the question and the answer, the newest 50 per user, and the response for a replay.
      const spent = Math.max(0, Math.round(performance.now() - started));
      const res: AskResponse = {
        mode,
        transcript: text,
        reply: a.reply,
        result: a.result,
        ms: { ...timing, total: Math.max(spent, timing.stt + timing.nlu) },
      };
      const query = read?.kind === "insight" ? read.query : null; // the model reads follow-ups from it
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
            JSON.stringify({ reply: a.reply, result: a.result }),
            at,
          ],
        );
        await q.query(
          `DELETE FROM chat_message WHERE user_id = $1 AND id NOT IN
             (SELECT id FROM chat_message WHERE user_id = $1 ORDER BY id DESC LIMIT ${KEEP})`,
          [auth.userId],
        );
        await store(q, auth, clientId, c.token, res, a.result?.kind ?? "reply");
      });
      return res;
    } catch (err) {
      await release(deps.db, auth.sessionId, clientId, c.token).catch(() => {});
      throw err;
    }
  });
}
