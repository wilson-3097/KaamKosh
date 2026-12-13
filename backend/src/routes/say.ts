// kn, bn, ta: draft, needs native review.
// POST /api/say and POST /api/undo (design sections 3 and 8). Step 1 (the session) is the token hook;
// step 2 (once only) is `once`; the rest is the pipeline.

import type { Line } from "@kaamkosh/shared/strings";
import type { Mode, SayResponse, SayScreen } from "@kaamkosh/shared/types";
import "@fastify/multipart";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Deps } from "../app.ts";
import {
  AUDIO_TYPES,
  LIMITS,
  MAX_ID,
  MAX_TEXT_CHARS,
  SPEECH_LANGS,
  type SpeechLang,
  STT_MAX_KEYTERMS,
} from "../config.ts";
import { ApiException, badRequest, textOk } from "../errors.ts";
import { countModel, countSpeech, modeFor } from "../mode.ts";
import { hideMoney } from "../noMoney.ts";
import { answerOf } from "../say/answer.ts";
import { carryFor } from "../say/carry.ts";
import { isCommunityLine } from "../say/communityVoice.ts";
import { devaEnglish } from "../say/devaEnglish.ts";
import { fastRule } from "../say/fastRules.ts";
import { focusBrief, readFocus } from "../say/focus.ts";
import { understand } from "../say/model.ts";
import { moneyWords } from "../say/moneyWords.ts";
import { openJobFacts } from "../say/openJob.ts";
import { normHeard, parse } from "../say/parser.ts";
import {
  cancelAllHeld,
  cancelHeld,
  commitHeld,
  commitPending,
  heldPending,
  newestHeld,
  on,
  once,
  pauseHeld,
  readQuestion,
  release,
  runSentence,
  runUndo,
  type SayInput,
  storeResponse,
} from "../say/pipeline.ts";
import { receiptOf } from "../say/receipt.ts";
import { rulesDecide, rulesOwn, withRulesFill } from "../say/reconcile.ts";
import { REPLY_22, REPLY_23, r20, r30 } from "../say/reply.ts";
import { buildCtx } from "../say/resolve.ts";
import { isStopListening, startsWithStop } from "../say/stopListening.ts";
import type { Understood } from "../say/types.ts";
import { type ShopDb, shopDb } from "../shopdb.ts";
import { type Audio, type Engine, transcribe } from "../stt.ts";
import { switchOff } from "../switches.ts";
import { istDay } from "../time.ts";
import { type Auth, type AuthHook, limiterOf } from "./auth.ts";

const SCREENS: readonly SayScreen[] = ["jobs", "job", "home", "summary", "mywork", "community"];
/** "haan" or "nahi" alone, said while a sentence is held: the answer to its read-back. */
const YES =
  /^(haan|han|ha|haa|ji haan|haan ji|ji|theek hai|thik hai|sahi hai|haan ji sahi hai|haan sahi hai|haan save kar do|haan save karo|ok|okay|yes|save karo|save kar do|kar do|हाँ|हां|हा|ठीक है|सेव करो)$/u;
// "nahi nahi", "nahi ji", "galat hai": a refusal in other words is still a refusal, never a save
const NO =
  /^((nahi|nahin|nhi|na|no|नहीं|नही)( (nahi|nahin|nhi|na|no|नहीं|नही))*( ji| जी)?|cancel|cancel karo|rehne do|mat karo|galat hai|galat|wrong|रहने दो|कैंसिल|गलत है)$/u;
const verdictOf = (text: string): "yes" | "no" | null => {
  const t = text
    .toLowerCase()
    .replace(/[.,!?।]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
  if (YES.test(t)) return "yes";
  if (NO.test(t)) return "no";
  // "nahi yeh galat hai", "save mat karo", "ek minute": a refusal or a pause with no figure is still a no, never a save
  if (/\d/u.test(t)) return null;
  return /^(nahi|nahin|nhi|no|नहीं|नही)( \S+){0,3}$/u.test(t) ||
    /\b(galat|wrong|cancel|mat karo|ek minute|ruko|wait)\b|गलत|मत करो/u.test(t)
    ? "no"
    : null;
};

// kept for older importers: the matcher now lives in say/stopListening.ts
export { isStopListening };

/** "Stop listening, save 500 for Raju": a stop and a job in one breath is neither; the speaker says the job again. */
const REPLY_STOP_AND_MORE: Line = {
  hi: "रुकने और सेव करने की बात एक साथ नहीं हो सकती। सेव करना हो तो रुकने वाले शब्द हटाकर दोबारा बोलिए।",
  en: "Stop and a job in one sentence is not clear. Nothing was saved. Say the job again without the stop words.",
  // kn, bn, ta: draft, needs native review
  kn: "ನಿಲ್ಲಿಸು ಮತ್ತು ಕೆಲಸ ಒಂದೇ ವಾಕ್ಯದಲ್ಲಿ ಸ್ಪಷ್ಟವಲ್ಲ. ಏನೂ ಸೇವ್ ಆಗಿಲ್ಲ. ನಿಲ್ಲಿಸುವ ಪದಗಳಿಲ್ಲದೆ ಮತ್ತೆ ಹೇಳಿ.",
  bn: "থামা আর কাজ একই বাক্যে স্পষ্ট নয়। কিছু সেভ হয়নি। থামার শব্দ ছাড়া আবার বলুন।",
  ta: "நிறுத்தமும் வேலையும் ஒரே வாக்கியத்தில் தெளிவாக இல்லை. எதுவும் சேவ் ஆகவில்லை. நிறுத்தும் வார்த்தைகள் இல்லாமல் மீண்டும் சொல்லுங்கள்.",
};

/** The numbers and decimal points of a sentence: what normHeard may have repaired. */
const numbersOf = (t: string): string => t.replace(/[^\d.]/gu, "");

const SOURCES = ["typed", "choice", "voice", "device_speech"] as const;

type Parsed = { fields: Record<string, string>; audio: Audio | null };

/** A response that comes from no sentence: a speech failure, no microphone, nothing heard. */
function plain(
  mode: Mode,
  line: Line,
  retry: boolean,
  transcript: string | null,
  timing = { stt: 0, nlu: 0 },
): SayResponse {
  const res: SayResponse = {
    mode,
    transcript,
    intent: "unknown",
    reply: line,
    card: { kind: "error", retry, doubt: false },
    ms: { ...timing, total: timing.stt + timing.nlu },
  };
  const receipt = receiptOf(res);
  return receipt ? { ...res, receipt } : res;
}

const TRADE_TERMS = [
  "baaki",
  "udhaar",
  "hazaar",
  "saadhe",
  "dedh",
  "dhai",
  "MCB",
  "inverter",
  "geyser",
  "wiring",
  "mazdoori",
  "advance",
  "saman",
  "parts",
  "labour",
  "discount",
  "pending",
];

/** The shop's names for the speech service: members first, then customers and vehicles, most recent first. */
async function keyTerms(shop: ShopDb): Promise<string[]> {
  const [members, entries] = await Promise.all([shop.members(), shop.entries()]);
  // Phase 5: the names the speech service got wrong before come first; a name once is enough, however many vehicles.
  const hard = entries
    .filter((e) => e.customer_aliases.length > 0 || e.vehicle_aliases.length > 0)
    .flatMap((e) => [e.customer, e.vehicle]);
  const names = [
    ...new Set(
      [
        ...hard,
        ...members.map((m) => m.name),
        ...entries.flatMap((e) => [e.customer, e.vehicle]),
      ].filter((x): x is string => typeof x === "string"),
    ),
  ];
  // the trade and money words go after the names, inside the speech service's limit
  return [...names.slice(0, STT_MAX_KEYTERMS - TRADE_TERMS.length), ...TRADE_TERMS];
}

/** The entry of the open job page, for the model. */
function pageEntry(
  f: { machine_id: number | null; customer_id: number | null } | null,
): string | null {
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

/**
 * The sentence of /api/say and /api/ask: exactly one of text (trimmed, 1 to 300 code points, else 400 or 413) or
 * audio of a known type. The text is "" when audio came.
 */
export function sentenceOf(fields: Record<string, string>, audio: Audio | null): string {
  if ((fields.text === undefined) === (audio === null)) throw badRequest();
  if (audio && !Object.hasOwn(AUDIO_TYPES, audio.type)) throw badRequest();
  // `lang` names the spoken language of the audio (hi, en, kn, bn, ta); Hindi when it is not sent
  if (fields.lang !== undefined && !Object.hasOwn(SPEECH_LANGS, fields.lang)) throw badRequest();
  if (audio && fields.lang !== undefined) audio.lang = fields.lang as SpeechLang;
  if (fields.text === undefined) return "";
  const text = fields.text.trim();
  if (text === "") throw badRequest();
  if (Array.from(text).length > MAX_TEXT_CHARS) throw new ApiException(413, "too_large");
  return normHeard(stripWake(text));
}

// "Hey KaamKosh, yeh job galti se bana, hata do": the wake phrase is not part of the sentence. The speech engine
// spells it many ways (Kamkosh, kaam kosh, कामकोष, kaam kaushal). Left alone when nothing else was said.
const WAKE =
  /^\s*(?:(?:hey|hi|hello|ok|okay|ए|हे|हाय|हेलो)[\s,]+)?(?:kaam|kam|काम)\s*(?:kosh|kos|kaushal|kaush|कोष|कोश|कौशल)(?![\p{L}])[\s,.!:;-]*/iu;
export function stripWake(text: string): string {
  const rest = text.replace(WAKE, "").trim();
  return rest === "" ? text : rest;
}

export type Heard =
  | { ok: true; text: string; raw: string; engine: Engine; lang?: SpeechLang; ms: number }
  | {
      ok: false;
      mode: Mode;
      line: Line;
      retry: boolean;
      /** The engine that failed and why, for the log (no text). */
      stt?: { provider: Engine; ms: number; why: string };
    };

/**
 * Speech for a claimed request (design 3, step 3). No speech: reply 23. A failed call: reply 22, retry; a refused
 * key switches the provider off and answers reply 23 in the new mode. Each failure releases the claim, so the same
 * id runs again. A sentence heard is counted. `timing.stt` is set.
 */
export async function hear(
  deps: Deps,
  auth: Auth,
  claimed: { clientId: string; token: string },
  mode: Mode,
  audio: Audio,
  terms: () => Promise<string[]>,
  timing: { stt: number },
): Promise<Heard> {
  const fail = async (
    m: Mode,
    line: Line,
    retry: boolean,
    stt?: { provider: Engine; ms: number; why: string },
  ): Promise<Heard> => {
    await release(deps.db, auth.sessionId, claimed.clientId, claimed.token);
    return { ok: false, mode: m, line, retry, ...(stt && { stt }) };
  };
  if (mode.speech === "none") return fail(mode, REPLY_23, false);
  const stt = await transcribe(audio, await terms(), deps);
  timing.stt = stt.ms;
  if (!stt.ok) {
    const seen = { provider: stt.engine, ms: stt.ms, why: stt.why };
    if (stt.why === "payment" || stt.why === "auth") {
      switchOff(deps, stt.engine);
      return fail(await modeFor(deps, { id: auth.userId }), REPLY_23, false, seen);
    }
    return fail(mode, REPLY_22, true, seen);
  }
  await countSpeech(deps.db, auth.userId, deps.now());
  return { ok: true, text: stt.text, raw: stt.raw, engine: stt.engine, lang: stt.lang, ms: stt.ms };
}

export function registerSay(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const takeSay = limiterOf(deps.now, LIMITS.sayPerUser);
  app.post("/api/say", { onRequest: authHook }, async (req, reply) => {
    const { fields, audio } = await readForm(req);
    const auth = req.auth;

    if (!clientIdOk(fields.client_id)) throw badRequest();
    const clientId = fields.client_id;
    const screen = SCREENS.find((s) => s === fields.screen);
    const source = SOURCES.find((s) => s === fields.source);
    if (!screen || !source) throw badRequest();
    let jobId: number | null = null;
    if (fields.job_id !== undefined) {
      if (!/^\d+$/.test(fields.job_id) || Number(fields.job_id) > MAX_ID) throw badRequest();
      jobId = Number(fields.job_id);
    }
    if (fields.create !== undefined && fields.create !== "true") throw badRequest();
    const create = fields.create === "true";
    // "New job" starts a job, from whatever page it was tapped on: that page's job is not the one to add to, and a
    // page that sends no job_id with it is not a bad request.
    if (create) jobId = null;
    if (screen === "job" && jobId === null && !create) throw badRequest();
    if (fields.in_cancel_window !== undefined && fields.in_cancel_window !== "true")
      throw badRequest();
    // P1 item 7: without hands-free the field changes nothing.
    const inWindow = fields.in_cancel_window === "true" && on("hands_free");
    if (fields.hold !== undefined && fields.hold !== "true") throw badRequest();
    // Read back, then save: only when the app asks, and never in the hands-free window.
    const hold = fields.hold === "true" && !inWindow;
    // A follow-up names the turn it answers; its words are the app's copy and are never read (the server's are).
    if (fields.prev_turn !== undefined && !clientIdOk(fields.prev_turn)) throw badRequest();
    if (
      fields.prev_transcript !== undefined &&
      Array.from(fields.prev_transcript).length > MAX_TEXT_CHARS
    )
      throw badRequest();
    const text = sentenceOf(fields, audio);

    // Once only comes first: a retry of a stored request gets its response, even at the cap.
    const said = await once(deps, auth, clientId, "say", async (token) => {
      // one slot per new sentence, never given back: more than 40 a minute from one user answers 429 with
      // Retry-After. A replay of a stored answer (same client_id) comes first and costs no slot.
      takeSay(`u${auth.userId}`, reply);
      const input: SayInput = {
        text,
        screen,
        source,
        jobId,
        create,
        clientId,
        claimedAt: token,
        inCancelWindow: inWindow,
        // typed or browser-heard text keeps the app's language for the record; audio gets the engine's below
        ...(fields.lang !== undefined && { lang: fields.lang as SpeechLang }),
        ...(fields.text !== undefined &&
          numbersOf(stripWake(fields.text.trim())) !== numbersOf(text) && {
            numbersRepaired: true,
          }),
      };
      const spoken = source === "voice" || source === "device_speech";
      // a stop or a silence leaves a held read-back as it was: the client keeps its countdown
      const withPending = async (r: SayResponse): Promise<SayResponse> => {
        const p = await heldPending(deps, auth.sessionId);
        return p ? { ...r, held_pending: p } : r;
      };
      let stt: SayResponse["stt"];
      const claimed = { sessionId: auth.sessionId, clientId, token };
      const mode = await modeFor(deps, { id: auth.userId });
      // The order is fixed: claim, speech, fast rule, model, then ONE transaction. No transaction is open
      // while speech or the model is awaited.
      const timing = { stt: 0, nlu: 0 };
      const shop = shopDb(deps.db, auth.shopId, deps.now);
      // A request that counted nothing keeps this mode for its response; one that did reads it again.
      let counted = false;
      if (audio) {
        // With no speech key, a cap or a switched-off provider: reply 23, and the app hides the mic. Not stored,
        // so the same id runs once the mic is back.
        const heard = await hear(deps, auth, claimed, mode, audio, () => keyTerms(shop), timing);
        if (!heard.ok) {
          if (heard.stt)
            req.log.info(
              { stt: { ...heard.stt, bytes: audio.bytes.length } },
              "speech call failed",
            );
          return withPending(plain(heard.mode, heard.line, heard.retry, null, timing));
        }
        counted = true;
        stt = { provider: heard.engine, ms: heard.ms };
        req.log.info(
          { stt: { provider: heard.engine, ms: heard.ms, bytes: audio.bytes.length, why: "ok" } },
          "speech heard",
        );
        input.text = normHeard(stripWake(heard.text));
        if (numbersOf(stripWake(heard.text)) !== numbersOf(input.text))
          input.numbersRepaired = true;
        input.raw = heard.raw;
        input.engine = heard.engine;
        input.spokenLang = heard.lang;
        if (heard.text === "") {
          // Silence in the hands-free window is the usual case: nothing to say back.
          const res = inWindow
            ? {
                ...plain(mode, r20(), false, "", timing),
                intent: "ignored",
                reply: null,
                card: null,
              }
            : plain(mode, r20(), false, "", timing);
          const out = { ...(await withPending(res)), stt };
          await storeResponse(deps.db, claimed, out, input.source);
          return out;
        }
      }
      // A stop phrase is a control for the microphone, from any source but a tapped choice. In the hands-free cancel
      // window "ruko" and "stop" are the undo word, so they are left to the undo rules there. Every other stop phrase
      // still stops the mic there. It writes nothing.
      const undoWord =
        inWindow && ["undo", "undo_if_recent"].includes(fastRule(input.text)?.kind ?? "");
      if (source !== "choice" && !undoWord) {
        const base = {
          mode,
          transcript: input.text,
          ms: { ...timing, total: timing.stt + timing.nlu },
          ...(stt && { stt }),
        };
        if (isStopListening(input.text)) {
          // a stop must not commit a held action: it drops it
          const cancelled = (await cancelAllHeld(deps, auth.sessionId)) > 0;
          const res: SayResponse = {
            ...base,
            control: "stop_listening",
            intent: "control",
            reply: null,
            card: null,
            ...(cancelled && { held_cancelled: true }),
          };
          await storeResponse(deps.db, claimed, res, input.source);
          return res;
        }
        if (startsWithStop(input.text)) {
          const res = await withPending({
            ...plain(mode, REPLY_STOP_AND_MORE, false, input.text, timing),
            card: { kind: "error", retry: false, doubt: true },
            ...(stt && { stt }),
          });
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
          text:
            typeof answer === "object" && "text" in answer && answer.text ? answer.text : open.text,
          source: "choice",
          screen: open.screen,
          // as a tap sends it: a job choice fixes its job; "naya job" sends no job, or the page's job would win
          jobId: answer === "yes" ? open.job_id : "job_id" in answer ? answer.job_id : null,
          create: answer !== "yes" && "create" in answer,
        });
      }
      // A sentence is held and read back: "haan" saves it, "nahi" drops it, anything else saves it first (the order is
      // kept) and then runs, so "nahi, 1200" corrects the record just saved.
      const pending = await newestHeld(deps, auth.sessionId);
      if (pending && source !== "choice") {
        const v = verdictOf(input.text);
        if (v === "yes") {
          const out = await commitHeld(deps, pending, auth.sessionId);
          // a cancel won the race: nothing was saved, and "haan" reads as a sentence of its own below
          if (out.response) {
            await storeResponse(deps.db, claimed, out.response, input.source);
            return out.response;
          }
        }
        // the sweep may have saved it a moment ago: then "nahi" runs below as a sentence, and undoes that save
        if (
          v === "no" &&
          (await cancelHeld(deps, pending, auth.sessionId)).status === "cancelled"
        ) {
          const res: SayResponse = {
            mode,
            transcript: input.text,
            intent: "cancel_held",
            reply: {
              hi: "ठीक है, कुछ सेव नहीं किया।",
              en: "Okay, nothing saved.",
              kn: "ಸರಿ, ಏನೂ ಸೇವ್ ಆಗಿಲ್ಲ.",
              bn: "ঠিক আছে, কিছু সেভ হয়নি।",
              ta: "சரி, எதுவும் சேவ் ஆகவில்லை.",
            },
            card: { kind: "done", can_undo: false },
            ms: { ...timing, total: timing.stt + timing.nlu },
          };
          const rc = receiptOf(res);
          if (rc)
            res.receipt = {
              ...rc,
              what: res.reply as Line,
              next: [
                {
                  action: "say",
                  label: {
                    en: "Say it again",
                    hi: "दोबारा बोलिए",
                    kn: "ಮತ್ತೆ ಹೇಳಿ",
                    bn: "আবার বলুন",
                    ta: "மீண்டும் சொல்லுங்கள்",
                  },
                  hint: {
                    en: "Sharma ji ki Swift, brake pad lagaye, 1500",
                    hi: "शर्मा जी की स्विफ्ट, ब्रेक पैड लगाए, 1500",
                    // an example to say stays in the words the parser reads
                    kn: "Sharma ji ki Swift, brake pad lagaye, 1500",
                    bn: "Sharma ji ki Swift, brake pad lagaye, 1500",
                    ta: "Sharma ji ki Swift, brake pad lagaye, 1500",
                  },
                },
              ],
            };
          await storeResponse(deps.db, claimed, res, input.source);
          return res;
        }
        await commitPending(deps, auth.sessionId);
      }
      // The conversation this sentence goes on with (say/carry.ts): Home and Jobs only, a job page keeps its own.
      [input.carry, input.focus] = await Promise.all([
        input.screen !== "job" && !inWindow
          ? carryFor(deps.db, auth.sessionId, deps.now(), fields.prev_turn)
          : null,
        // Who a pronoun or a bare follow-up is about (say/focus.ts): read once, so a held save commits the same way.
        input.jobId === null && !input.create && !inWindow
          ? readFocus(deps.db, shop, auth.sessionId, deps.now())
          : null,
      ]);
      let understood: Understood | null = null;
      if (
        mode.nlu === "model" &&
        !inWindow &&
        !input.declined &&
        fastRule(input.text) === null &&
        !(input.screen === "community" && isCommunityLine(moneyWords(devaEnglish(input.text))))
      ) {
        // only an undo or a correction counts in the window, and the rules read both
        const [page, ctx, openJob] = await Promise.all([
          input.jobId === null ? null : shop.jobFacts(input.jobId),
          buildCtx(shop, input.jobId !== null),
          input.jobId === null ? null : openJobFacts(shop, input.jobId),
        ]);
        if (input.jobId === null || page) {
          // the rules read the words as decide() reads them: number words, Devanagari and speech slips made plain
          const plain = moneyWords(devaEnglish(input.text));
          const rules = parse(plain, ctx);
          // A command or a Hisaab question is read by the rules alone: no model call, and nothing to count.
          // A plain work sentence the rules read whole, with nothing carried from before: the model is not waited on.
          const own =
            input.jobId === null &&
            input.carry === null &&
            input.focus === null &&
            rulesOwn(rules, plain);
          if (!rulesDecide(rules, plain) && !own) {
            const started = performance.now();
            const m = await understand(
              input.text,
              ctx,
              {
                screen: input.screen,
                role: auth.role,
                today: istDay(deps.now()),
                pageEntry: pageEntry(page),
                openJob,
                ...(input.carry && {
                  earlier: input.carry.texts.filter((t) => t !== input.text),
                  asked: input.carry.asked,
                }),
                ...(input.focus && { focus: await focusBrief(shop, input.focus) }),
              },
              deps,
            );
            timing.nlu = Math.round(performance.now() - started);
            req.log.info({ nlu: { ms: timing.nlu, why: m.why, via: m.via } }, "model understood");
            understood = m.u === null ? null : withRulesFill(m.u, rules, plain);
            // Only an answered call counts. A provider that refused us is switched off inside llm.ts.
            if (m.why === "ok") await countModel(deps.db, auth.userId, deps.now());
            counted = true;
          }
        }
      }
      const done = await runSentence(
        input,
        auth,
        deps,
        understood,
        timing,
        counted ? undefined : mode,
        hold,
      );
      // a spoken change that was not read back first: allowed as before, but visible in the log
      if (
        spoken &&
        !hold &&
        !inWindow &&
        !done.held &&
        (done.card?.kind === "saved" ||
          (done.card?.kind === "done" &&
            (done.intent === "remove_job" || done.intent === "remove_update")))
      )
        req.log.info({ say: { no_hold: true, source } }, "spoken change without a read-back");
      if (!stt) return done;
      // the stored copy carries it too, so a replay of this id is the same bytes
      const out = { ...done, stt };
      if (!done.held)
        await deps.db.query(
          "UPDATE request_log SET response = $4 WHERE session_id = $1 AND client_id = $2 AND created_at = $3",
          [auth.sessionId, clientId, token, JSON.stringify(out)],
        );
      return out;
    });
    return auth.role === "technician" ? hideMoney(said) : said;
  });

  // Read back, then save: the app commits (haan, a tap, silence for commit_after_ms) or cancels. Safe to repeat.
  // "pause": Edit was pressed; the draft is kept held and the server's sweep waits again (say pipeline pauseHeld).
  for (const act of ["commit", "cancel", "pause"] as const)
    app.post<{ Params: { id: string } }>(
      `/api/held/:id/${act}`,
      { onRequest: authHook },
      async (req) => {
        const id = req.params.id;
        if (!/^[0-9a-f-]{36}$/.test(id)) throw badRequest();
        const out = await (act === "commit"
          ? commitHeld(deps, id, req.auth.sessionId)
          : act === "pause"
            ? pauseHeld(deps, id, req.auth.sessionId)
            : cancelHeld(deps, id, req.auth.sessionId));
        if (!("response" in out)) return out;
        return req.auth.role === "technician" && out.response
          ? { ...out, response: hideMoney(out.response) }
          : out;
      },
    );

  app.post("/api/undo", { onRequest: authHook }, async (req) => {
    const body = req.body as { client_id?: unknown; target_client_id?: unknown } | null;
    if (!body || !clientIdOk(body.client_id)) throw badRequest();
    if (body.target_client_id !== undefined && !clientIdOk(body.target_client_id))
      throw badRequest();
    const clientId = body.client_id;
    const target = body.target_client_id;
    const done = await once(deps, req.auth, clientId, "undo", (token) =>
      runUndo(clientId, token, req.auth, deps, target),
    );
    return req.auth.role === "technician" ? hideMoney(done) : done;
  });
}
