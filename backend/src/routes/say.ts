// POST /api/say and POST /api/undo (design sections 3 and 8). Step 1 (the session) is the token hook;
// step 2 (once only) is `claim`; the rest is the pipeline.
import type { Mode, SayResponse } from "@kaamkosh/shared/types";
import "@fastify/multipart";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Deps } from "../app.ts";
import { AUDIO_TYPES, MAX_TEXT_CHARS } from "../config.ts";
import { ApiException, badRequest, textOk } from "../errors.ts";
import { countModel, countSpeech, modeFor, switchOff } from "../mode.ts";
import { answerOf } from "../say/answer.ts";
import { fastRule } from "../say/fastRules.ts";
import { understand } from "../say/model.ts";
import {
  claim,
  on,
  readQuestion,
  release,
  runSentence,
  runUndo,
  type SayInput,
  storeResponse,
} from "../say/pipeline.ts";
import { REPLY_22, REPLY_23, r20, r30 } from "../say/reply.ts";
import { buildCtx } from "../say/resolve.ts";
import type { Understood } from "../say/types.ts";
import { type ShopDb, shopDb } from "../shopdb.ts";
import { transcribe } from "../stt.ts";
import { istDay } from "../time.ts";
import type { AuthHook } from "./auth.ts";

const MAX_ID = 2_147_483_647;
const SCREENS = ["jobs", "job", "home"] as const; // home: the manager home, from P1 item 3
const SOURCES = ["typed", "choice", "voice", "device_speech"] as const;

type Audio = { bytes: Uint8Array; type: string; name: string };
type Parsed = { fields: Record<string, string>; audio: Audio | null };

/** A response that comes from no sentence: a speech failure, no microphone, nothing heard. */
function plain(
  mode: Mode,
  line: { hi: string; en: string },
  retry: boolean,
  transcript: string | null,
  timing = { stt: 0, nlu: 0 },
): SayResponse {
  return {
    mode,
    transcript,
    intent: "unknown",
    reply: line,
    card: { kind: "error", retry, doubt: false },
    ms: { ...timing, total: timing.stt + timing.nlu },
  };
}

/** The shop's names for the speech service: members first, then customers and vehicles, most recent first. */
async function keyTerms(shop: ShopDb): Promise<string[]> {
  const [members, entries] = await Promise.all([shop.members(), shop.entries()]);
  return [...members.map((m) => m.name), ...entries.flatMap((e) => [e.customer, e.vehicle])]
    .filter((x): x is string => typeof x === "string")
    .slice(0, 200);
}

/** The entry of the open job page, for the model. */
async function pageEntry(shop: ShopDb, jobId: number | null): Promise<string | null> {
  const f = jobId === null ? null : await shop.jobFacts(jobId);
  if (!f) return null;
  return f.machine_id !== null
    ? `v${f.machine_id}`
    : f.customer_id !== null
      ? `c${f.customer_id}`
      : null;
}

export const clientIdOk = (v: unknown): v is string =>
  typeof v === "string" && v.length >= 1 && v.length <= 64;

export async function readForm(req: FastifyRequest): Promise<Parsed> {
  if (!req.isMultipart()) throw badRequest();
  const fields: Record<string, string> = {};
  let audio: Audio | null = null;
  for await (const part of req.parts()) {
    if (part.type === "file") {
      if (part.fieldname !== "audio" || audio !== null) throw badRequest();
      const type = part.mimetype.split(";")[0]?.trim().toLowerCase() ?? "";
      audio = { bytes: await part.toBuffer(), type, name: part.filename || "audio" }; // throws 413 when over the size limit
    } else if (typeof part.value === "string" && !(part.fieldname in fields)) {
      fields[part.fieldname] = textOk(part.value);
    } else {
      throw badRequest();
    }
  }
  return { fields, audio };
}

export function registerSay(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  app.post("/api/say", { onRequest: authHook }, async (req) => {
    const { fields, audio } = await readForm(req);
    const auth = req.auth;

    if (!clientIdOk(fields.client_id)) throw badRequest();
    const screen = SCREENS.find((s) => s === fields.screen);
    const source = SOURCES.find((s) => s === fields.source);
    if (!screen || !source) throw badRequest();
    if ((fields.text === undefined) === (audio === null)) throw badRequest(); // exactly one of text or audio
    let jobId: number | null = null;
    if (fields.job_id !== undefined) {
      if (!/^\d+$/.test(fields.job_id) || Number(fields.job_id) > MAX_ID) throw badRequest();
      jobId = Number(fields.job_id);
    }
    if (screen === "job" && jobId === null) throw badRequest();
    if (fields.create !== undefined && fields.create !== "true") throw badRequest();
    if (fields.in_cancel_window !== undefined && fields.in_cancel_window !== "true")
      throw badRequest();
    // P1 item 7: without hands-free the field changes nothing.
    const inWindow = fields.in_cancel_window === "true" && on("hands_free");

    let text = "";
    if (fields.text !== undefined) {
      text = fields.text.trim();
      if (text === "") throw badRequest();
      if (Array.from(text).length > MAX_TEXT_CHARS) throw new ApiException(413, "too_large");
    }
    if (audio && !(audio.type in AUDIO_TYPES)) throw badRequest();

    // Once only comes first: a retry of a stored request gets its response, even at the cap.
    const c = await claim(
      deps.db,
      auth.sessionId,
      fields.client_id,
      auth.userId,
      deps.now(),
      "say",
    );
    if (c.state === "done") return c.response;
    if (c.state === "busy") throw new ApiException(409, "in_progress");
    const input: SayInput = {
      text,
      screen,
      source,
      jobId,
      create: fields.create === "true",
      clientId: fields.client_id,
      claimedAt: c.token,
      inCancelWindow: inWindow,
    };
    const claimed = { sessionId: auth.sessionId, clientId: input.clientId, token: c.token };
    try {
      const mode = await modeFor(deps, { id: auth.userId });
      // With no speech key, a cap or a switched-off provider: reply 23, and the app hides the mic. Not stored,
      // so the same id runs once the mic is back.
      if (audio && mode.speech === "none") {
        await release(deps.db, auth.sessionId, input.clientId, c.token);
        return plain(mode, REPLY_23, false, null);
      }
      // The order is fixed: claim, speech, fast rule, model, then ONE transaction. No transaction is open
      // while speech or the model is awaited.
      const timing = { stt: 0, nlu: 0 };
      const shop = shopDb(deps.db, auth.shopId, deps.now);
      if (audio) {
        const stt = await transcribe(audio, await keyTerms(shop), deps);
        timing.stt = stt.ms;
        if (!stt.ok) {
          await release(deps.db, auth.sessionId, input.clientId, c.token);
          if (stt.why === "payment" || stt.why === "auth") {
            switchOff(deps, "sarvam");
            return plain(await modeFor(deps, { id: auth.userId }), REPLY_23, false, null, timing);
          }
          return plain(mode, REPLY_22, true, null, timing);
        }
        await countSpeech(deps.db, auth.userId, deps.now());
        input.text = stt.text;
        if (stt.text === "") {
          // Silence in the hands-free window is the usual case: nothing to say back.
          const res = inWindow
            ? {
                ...plain(mode, r20(), false, "", timing),
                intent: "ignored",
                reply: null,
                card: null,
              }
            : plain(mode, r20(), false, "", timing);
          await storeResponse(deps.db, claimed, res, input.source);
          return res;
        }
      }
      // Step 4 (P1 item 7): the session's open question. A spoken answer runs its sentence again exactly as a
      // tapped choice would; "nahi" closes it with reply 30. Anything else goes on, and the pipeline closes it.
      const open =
        on("hands_free") && source !== "choice"
          ? await readQuestion(deps.db, auth.sessionId, deps.now())
          : null;
      const answer = open ? answerOf(open, input.text) : null;
      if (open && answer === "no") input.declined = r30(open.text_hi);
      else if (open && answer !== null && answer !== "no") {
        Object.assign(input, {
          text: open.text,
          source: "choice",
          screen: open.screen,
          // as a tap sends it: a job choice fixes its job; "naya job" sends no job, or the page's job would win
          jobId: "job_id" in answer ? answer.job_id : null,
          create: "create" in answer,
        });
      }
      let understood: Understood | null = null;
      if (
        mode.nlu === "model" &&
        !inWindow && // only an undo or a correction counts there, and the rules read both
        !input.declined &&
        fastRule(input.text) === null &&
        (input.jobId === null || (await shop.jobFacts(input.jobId)))
      ) {
        const started = performance.now();
        const ctx = await buildCtx(shop, input.jobId !== null);
        const m = await understand(
          input.text,
          ctx,
          {
            screen: input.screen,
            role: auth.role,
            today: istDay(deps.now()),
            pageEntry: await pageEntry(shop, input.jobId),
          },
          deps,
        );
        timing.nlu = Math.round(performance.now() - started);
        understood = m.u;
        // Like speech: a refusal switches the model off for everyone for ten minutes. Only an answered call counts.
        if (m.why === "payment" || m.why === "auth") switchOff(deps, "model");
        if (m.why === "ok") await countModel(deps.db, auth.userId, deps.now());
      }
      return await runSentence(input, auth, deps, understood, timing);
    } catch (err) {
      await release(deps.db, auth.sessionId, input.clientId, c.token).catch(() => {});
      throw err;
    }
  });

  app.post("/api/undo", { onRequest: authHook }, async (req) => {
    const body = req.body as { client_id?: unknown } | null;
    if (!body || !clientIdOk(body.client_id)) throw badRequest();
    const auth = req.auth;
    const c = await claim(deps.db, auth.sessionId, body.client_id, auth.userId, deps.now(), "undo");
    if (c.state === "done") return c.response;
    if (c.state === "busy") throw new ApiException(409, "in_progress");
    try {
      return await runUndo(body.client_id, c.token, auth, deps);
    } catch (err) {
      await release(deps.db, auth.sessionId, body.client_id, c.token).catch(() => {});
      throw err;
    }
  });
}
