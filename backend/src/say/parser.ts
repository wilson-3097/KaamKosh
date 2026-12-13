// The rules parser (design 4.4). The no-key path, the model's fallback, and the check on every amount.

import { inNahiOrder } from "./jobVoice.ts";
import {
  AND_WORDS,
  APPROVE,
  ASSIGN_GIVE,
  ASSIGN_SELF,
  ASSIGNEE,
  COMMAND_WORDS,
  COMPLETED,
  CONFIRM_ALL,
  CONFIRM_NAME,
  CONNECTORS,
  CORRECTION_START,
  COST_AFTER,
  COST_AFTER_BARE,
  COST_BEFORE,
  COST_LEAD,
  COST_SET,
  COUNT_BAAKI,
  COUNT_LATE,
  COUNT_OK,
  COUNT_OPEN,
  COUNT_WAIT,
  COUNT_WORDS,
  CURRENCY,
  DE_DI,
  DECLINE,
  DISCOUNT,
  DUE_DAYS,
  DUE_EVENING,
  DUE_TAIL,
  EARNED_Q,
  ESTIMATE_WORDS,
  FILLER_WORDS,
  FINDING_WORDS,
  FULL_PAID,
  findPhrase,
  GAADI,
  HALF_PAID,
  HISTORY,
  HONORIFICS,
  IN_PROGRESS,
  ITEM_NOISE,
  LABOUR,
  LEFTOVER_WORDS,
  LOSS_FILLER,
  LOSS_WORDS,
  MINE_Q,
  MONEY_WORDS,
  matchAt,
  NAME_LEAD,
  NEED_WORDS,
  NEGATIONS,
  NEW_JOB,
  NO,
  OPENERS,
  PAST_WORDS,
  PAY_MODE,
  PAYMENT_CONTEXT,
  PAYMENT_PENDING_Q,
  PENDING,
  PENDING_SELF,
  PHONE_WORDS,
  type Phrase,
  PLACE_WORDS,
  PLATE_CUE,
  PLATE_WORDS,
  phrases,
  QUESTION_WORDS,
  REASON_AMOUNT,
  REASON_NOT_NEEDED,
  REASON_REFUSED,
  RECEIVED,
  RECEIVED_NE,
  REMOVE_JOB,
  SET_TO,
  SPENT_LEAD,
  SPENT_TAIL,
  STATED_BEFORE,
  STATUS_Q,
  THINGS,
  TODAY_Q,
  TOOK,
  TOTAL_WORDS,
  UNDO,
  WAITING_PARTS,
} from "./lexicon.ts";
import { readAmounts, readTasks } from "./multitask.ts";
import { indicScript, isIndic, latinName, normDeva, sameLoose, sameStrict } from "./names.ts";
import {
  findNumbers,
  MAX_AMOUNT,
  NUMBER_WORDS,
  type Num,
  phoneSpans,
  type Tok,
  tokenize,
} from "./numbers.ts";
import { readRoles, sayingOf, taskOf } from "./roles.ts";
import {
  emptyUnderstood,
  type Intent,
  type ParseCtx,
  type RefEntry,
  type Understood,
} from "./types.ts";

type Span = { start: number; end: number };
type Fields = Understood["fields"];

const KI_KA_KE = new Set(["ki", "ka", "ke", "की", "का", "के"]);
const SECTOR = new Set(["sector", "सेक्टर"]);
const JOB = new Set(["job", "जॉब", "जोब"]);
const LIYE = new Set(["liye", "लिए", "लिये"]);
const DUE_VALUE = new Map([
  ["aaj", "today"],
  ["आज", "today"],
  ["kal", "tomorrow"],
  ["कल", "tomorrow"],
  ["parson", "day_after"],
  ["parso", "day_after"],
  ["परसों", "day_after"],
]);
// Words that are never part of a new name or a new vehicle
const KNOWN_WORDS: Phrase[][] = [
  CONNECTORS,
  LEFTOVER_WORDS,
  MONEY_WORDS,
  NEED_WORDS,
  ESTIMATE_WORDS,
  TOTAL_WORDS,
  RECEIVED,
  PENDING,
  PAYMENT_CONTEXT,
  COMPLETED,
  DE_DI,
  WAITING_PARTS,
  IN_PROGRESS,
  FINDING_WORDS,
  QUESTION_WORDS,
  HONORIFICS,
  FILLER_WORDS,
  DUE_DAYS,
  DUE_EVENING,
  NEW_JOB,
  HISTORY,
  PAST_WORDS,
  ASSIGNEE,
  COST_AFTER,
  COST_BEFORE,
];
// A clause left with only these (and status phrases) carries no text
// "no, he paid 1000" and "he paid 2000 today": the "no" and the day are not work (a lone one would ask "For Fernandes ji?")
const SPOKEN_ASIDE = phrases("no, today");
const NO_TEXT: Phrase[][] = [LEFTOVER_WORDS, CONNECTORS, HONORIFICS, SPOKEN_ASIDE];

const longest = (tokens: Tok[], i: number, lists: Phrase[][]) =>
  Math.max(0, ...lists.map((list) => matchAt(tokens, i, list)));
const overlaps = (a: Span, b: Span | null | undefined) => !!b && a.start < b.end && a.end > b.start;

function isKnownWord(tokens: Tok[], i: number): boolean {
  const norm = tokens[i]?.norm ?? "";
  return longest(tokens, i, KNOWN_WORDS) > 0 || /^\d+$/.test(norm) || NUMBER_WORDS.has(norm);
}

/** The first span of up to three words, in one clause, that strictly matches the name or its spoken form. */
function windowMatch(
  tokens: Tok[],
  name: string,
  spoken: string | null,
  aliases: readonly string[] = [],
): Span | null {
  for (let len = 3; len >= 1; len--) {
    for (let i = 0; i + len <= tokens.length; i++) {
      if (tokens[i]?.clause !== tokens[i + len - 1]?.clause) continue;
      // a Kannada, Bengali or Tamil word of the language itself ("পেয়েছি", received) is no name, though its sound may fit one
      if (
        len === 1 &&
        indicScript(tokens[i]?.text ?? "") !== null &&
        (matchAt(tokens, i, RECEIVED) > 0 || matchAt(tokens, i, PENDING) > 0)
      )
        continue;
      const said = tokens
        .slice(i, i + len)
        .map((t) => t.text)
        .join(" ");
      if (sameStrict(said, { name, spoken, aliases })) return { start: i, end: i + len };
    }
  }
  return null;
}

function wordsAt(tokens: Tok[], words: string[]): Span | null {
  for (let i = 0; i + words.length <= tokens.length; i++) {
    if (words.every((w, k) => tokens[i + k]?.norm === w))
      return { start: i, end: i + words.length };
  }
  return null;
}

type Hit = {
  e: RefEntry;
  cust: Span | null;
  veh: Span | null;
  plateAt: number;
  place: Span | null;
};

function entryHits(tokens: Tok[], ctx: ParseCtx): Hit[] {
  const memo = new Map<string, Span | null>();
  const look = (name: string | null, spoken: string | null, aliases: readonly string[]) => {
    if (!name) return null;
    const key = `${name}|${spoken}|${aliases.join(",")}`;
    if (!memo.has(key)) memo.set(key, windowMatch(tokens, name, spoken, aliases));
    return memo.get(key) ?? null;
  };
  return ctx.entries.map((e) => ({
    e,
    cust: look(e.customer, e.customer_spoken, e.customer_aliases),
    veh: look(e.vehicle, e.vehicle_spoken, e.vehicle_aliases),
    plateAt: e.plate_last4 ? tokens.findIndex((t) => t.norm === e.plate_last4) : -1,
    place: e.place
      ? wordsAt(
          tokens,
          tokenize(e.place).tokens.map((t) => t.norm),
        )
      : null,
  }));
}

/** "job 141": the job number and the tokens it came from. */
function findJob(tokens: Tok[]): { number: number; span: Span } | null {
  for (let i = 0; i + 1 < tokens.length; i++) {
    const next = tokens[i + 1]?.norm ?? "";
    if (JOB.has(tokens[i]?.norm ?? "") && /^\d+$/.test(next))
      return { number: Number(next), span: { start: i, end: i + 2 } };
  }
  return null;
}

/** A bare number said first that is one of the team shop's job numbers, with words after it and no money word:
 * "141 Salim ko de do" is job 141, not ₹141. */
function leadingJob(tokens: Tok[], ctx: ParseCtx): { number: number; span: Span } | null {
  const first = tokens[0];
  if (ctx.shopKind !== "team" || !first || tokens.length < 2 || first.cur) return null;
  if (!/^\d+$/.test(first.norm) || !ctx.jobNumbers.includes(Number(first.norm))) return null;
  if (matchAt(tokens, 1, MONEY_WORDS) > 0 || matchAt(tokens, 1, CURRENCY) > 0) return null;
  // "100 kam kiye", "500 liye", "300 baaki": money said straight after the number, never a job number
  if ([DISCOUNT, RECEIVED, PENDING].some((list) => matchAt(tokens, 1, list) > 0)) return null;
  return { number: Number(first.norm), span: { start: 0, end: 1 } };
}

/** English "went to Wilson's house": a capitalised name, 's and a home word, anywhere in the sentence. */
const HOME_NOUNS = new Set("house home place shop garage office workshop store flat".split(" "));
function possessiveName(tokens: Tok[]): { name: Span; conn: Span; home: boolean } | null {
  for (let i = 0; i + 2 < tokens.length; i++) {
    const first = tokens[i];
    if (!first || !/^\p{Lu}\p{L}+$/u.test(first.text) || isKnownWord(tokens, i)) continue;
    // "Wilson's house" or "Wilson ji's house"
    const hon = matchAt(tokens, i + 1, HONORIFICS) === 1 ? 1 : 0;
    const at = i + 1 + hon;
    if (tokens[at]?.norm === "s" && HOME_NOUNS.has(tokens[at + 1]?.norm ?? ""))
      return {
        name: { start: i, end: i + 1 + hon },
        conn: { start: at, end: at + 2 },
        home: true,
      };
  }
  return null;
}

/** A new job's customer said mid-sentence: "Raju ko do, Dhingra ji ki Hector ...", "New job, Faisal ji's Venue ...". */
function newJobNameAnywhere(tokens: Tok[]) {
  for (let i = 1; i < tokens.length; i++) {
    const hit = newName(tokens, i);
    if (hit && !hit.home) return hit;
    const first = tokens[i];
    if (!first || !/^\p{Lu}\p{L}+$/u.test(first.text) || isKnownWord(tokens, i)) continue;
    const hon = matchAt(tokens, i + 1, HONORIFICS) === 1 ? 1 : 0;
    const at = i + 1 + hon;
    // the tokenizer drops the 's: "Faisal ji Venue"
    if (hon && /^\p{Lu}/u.test(tokens[at]?.text ?? ""))
      return { name: { start: i, end: i + 1 + hon }, conn: { start: at, end: at }, home: false };
  }
  return null;
}

/** "{name} (ji, sahab, bhai) ki, ka or ke" at a position: a customer the shop has not seen. */
function newName(tokens: Tok[], start: number): { name: Span; conn: Span; home: boolean } | null {
  // "Michael ke ghar ...": a capitalised name with no honorific, said with a home phrase, is a new customer too.
  const first = tokens[start];
  const homeConn = matchAt(tokens, start + 1, CONNECTORS);
  if (
    first &&
    /^\p{Lu}\p{L}+$/u.test(first.text) &&
    homeConn > 1 &&
    KI_KA_KE.has(tokens[start + 1]?.norm ?? "") &&
    !isKnownWord(tokens, start) &&
    matchAt(tokens, start, HONORIFICS) === 0
  )
    return {
      name: { start, end: start + 1 },
      conn: { start: start + 1, end: start + 1 + homeConn },
      home: true,
    };
  for (const k of [1, 2]) {
    const hon = start + k;
    const conn = matchAt(tokens, hon + 1, CONNECTORS);
    const words = tokens.slice(start, hon);
    if (
      words.length === k &&
      // "um Deepak bhai", "At Verma bhai", "suresh suresh ji": an opener or a repeat is not the name's first word
      !(
        k === 2 &&
        (matchAt(tokens, start, OPENERS) > 0 ||
          tokens[start]?.norm === "at" ||
          tokens[start]?.norm === tokens[start + 1]?.norm)
      ) &&
      matchAt(tokens, hon, HONORIFICS) === 1 &&
      conn > 0 &&
      KI_KA_KE.has(tokens[hon + 1]?.norm ?? "") &&
      words.every(
        (_, j) =>
          !isKnownWord(tokens, start + j) && tokens[start + j]?.clause === tokens[hon]?.clause,
      )
    ) {
      return {
        name: { start, end: hon + 1 },
        conn: { start: hon + 1, end: hon + 1 + conn },
        home: conn > 1,
      };
    }
  }
  // "Went to Rane ji house": a lead-in, one or two new words, an honorific, then house / home / 's or nothing
  const lead = matchAt(tokens, start, NAME_LEAD);
  if (lead > 0) {
    for (const k of [1, 2]) {
      const first = start + lead;
      const hon = first + k;
      const words = tokens.slice(first, hon);
      if (
        words.length === k &&
        matchAt(tokens, hon, HONORIFICS) === 1 &&
        words.every((_, j) => !isKnownWord(tokens, first + j))
      ) {
        const home = ["house", "home", "ghar", "yahan"].includes(tokens[hon + 1]?.norm ?? "");
        return {
          name: { start: first, end: hon + 1 },
          conn: { start: hon + 1, end: hon + 1 + (home ? 1 : 0) },
          home,
        };
      }
    }
  }
  return null;
}

const BILL_WORDS = new Set("bill बिल paise paisa पैसे charge चार्ज".split(" "));
const HOME_WORDS = new Set(["ghar", "yahan", "yaha", "घर", "यहाँ", "यहां"]);
const KAAM = new Set(["kaam", "काम"]);
const TO_FIX = phrases(
  "theek karne, thik karne, repair karne, theek karwane, banane, dekhne",
  "ठीक करने, रिपेयर करने, बनाने, देखने",
);
const CALLED = new Set(["called", "phoned", "rang"]);
const LEAD_AFTER = new Set(["then", "and", "today", "aur", "phir", "fir"]);
const PRONOUNS = new Set("it that he she there what who here let where".split(" "));
// Words that are never a name before an honorific: "kar diya ji", "kaam ho gaya bhai", "theek hai ji"
const NOT_NAMES = new Set(
  "kar kiya kiye diya diye gaya gayi gaye hai hain tha thi ho hua hue liya liye mila mile theek thik sahi accha achha acha haan han nahi bilkul chalo dekho bolo suno ok okay yes no thanks thank done sir boss bas aap tum main hum yeh woh ye wo us is un in for to of from with by on at i we my her his the a an and fixed repaired replaced changed charged serviced installed fitted checked cleaned took got paid received gave called visited met saw".split(
    " ",
  ),
);
// A place whose thing is fixed is not a customer's name: "office ka AC theek karne gaya"
const PLACES = new Set(
  "office dukaan dukan shop school mandir hotel factory company building society godown ऑफिस दफ्तर दुकान स्कूल मंदिर होटल फैक्ट्री कंपनी सोसाइटी गोदाम".split(
    " ",
  ),
);
/**
 * A customer the shop has not seen, said the ways the readers above do not take: after an opener ("aaj Khan sahab ke
 * ghar gaya"), with an honorific anywhere ("Kavita ji fridge job", "At Chauhan sahab place"), "Verma called", "Visited
 * Verma", or a bare name before "ke ghar", "ka kaam" or "ka fridge theek karne" at the start of a clause.
 */
function spokenName(
  tokens: Tok[],
  ctx: ParseCtx,
): { name: Span; conn: Span; home: boolean } | null {
  const unknown = (i: number) => {
    const t = tokens[i];
    return (
      !!t &&
      /^[\p{L}\p{M}]{2,}$/u.test(t.norm) &&
      !isKnownWord(tokens, i) &&
      matchAt(tokens, i, THINGS) === 0 &&
      matchAt(tokens, i, OPENERS) === 0 &&
      !NOT_NAMES.has(t.norm) &&
      !PLACES.has(t.norm) &&
      !ctx.members.some((m) => sameStrict(t.text, { name: m.name, spoken: m.name_spoken }))
    );
  };
  // the first word of a clause, once its openers are skipped
  const clauseStart = (i: number) => {
    let p = i - 1;
    while (p >= 0 && tokens[p]?.clause === tokens[i]?.clause && matchAt(tokens, p, OPENERS) > 0)
      p--;
    return p < 0 || tokens[p]?.clause !== tokens[i]?.clause || matchAt(tokens, p, NAME_LEAD) > 0;
  };
  const span = (a: number, b: number, conn = 0, home = false) => ({
    name: { start: a, end: b },
    conn: { start: b, end: b + conn },
    home,
  });
  for (let i = 0; i < tokens.length; i++) {
    const seen = newName(tokens, i);
    if (seen && i > 0) return seen;
    // "Harish Menon's geyser repair": two capitalised new words and 's, at the start of a clause
    if (
      clauseStart(i) &&
      unknown(i) &&
      unknown(i + 1) &&
      tokens[i + 2]?.norm === "s" &&
      tokens[i]?.clause === tokens[i + 2]?.clause &&
      /^\p{Lu}/u.test(tokens[i]?.text ?? "") &&
      /^\p{Lu}/u.test(tokens[i + 1]?.text ?? "")
    )
      return span(i, i + 2, 1);
    if (!unknown(i)) continue;
    const clause = tokens[i]?.clause;
    const at = (k: number) => (tokens[k]?.clause === clause ? (tokens[k]?.norm ?? "") : "");
    // one or two new words and an honorific, not a member being given the job ("Raju bhai ko do")
    for (const k of [1, 2]) {
      const hon = i + k;
      if (
        k === 2 &&
        (!unknown(i + 1) || tokens[i]?.norm === tokens[i + 1]?.norm || tokens[i]?.norm === "at")
      )
        continue;
      if (
        matchAt(tokens, hon, HONORIFICS) === 1 &&
        tokens[hon]?.clause === clause &&
        // "Raju bhai ko do" gives the job to a member; "Tara ji ko bill diya" names the customer
        (at(hon + 1) !== "ko" || BILL_WORDS.has(at(hon + 2)))
      ) {
        const home =
          HOME_NOUNS.has(at(hon + 1)) || (at(hon + 1) === "s" && HOME_NOUNS.has(at(hon + 2)));
        return span(i, hon + 1, home ? (at(hon + 1) === "s" ? 2 : 1) : 0, home);
      }
    }
    if (!clauseStart(i)) continue;
    const next = at(i + 1);
    // "Verma called", "Verma's motor job", "Visited Verma", "went to Ramesh house"
    if (CALLED.has(next)) return span(i, i + 1);
    // a lead-in that ends just before this word: "visited", "went to", "i went to"
    const lead = [1, 2, 3].some((k) => i - k >= 0 && matchAt(tokens, i - k, NAME_LEAD) === k);
    // after "visited" or "went to", a capitalised new word is a name whatever follows ("Visited Saxena changed the AC")
    const capital = /^\p{Lu}/u.test(tokens[i]?.text ?? "");
    if (
      lead &&
      (capital ||
        next === "" ||
        HOME_NOUNS.has(next) ||
        HOME_WORDS.has(next) ||
        next === "s" ||
        LEAD_AFTER.has(next))
    )
      return span(i, i + 1, HOME_NOUNS.has(next) ? 1 : 0, HOME_NOUNS.has(next));
    if (next === "s" && !PRONOUNS.has(tokens[i]?.norm ?? "")) return span(i, i + 1, 1);
    // "Kavita ka scooter theek karne gaya", "Pandey ka kaam kiya", "रमेश के यहाँ गया"
    if (KI_KA_KE.has(next)) {
      const after = at(i + 2);
      if (HOME_WORDS.has(after)) return span(i, i + 1, 2, true);
      // "Pandey ka kaam kiya": only a capitalised word ("bijli ka kaam" is the kind of work)
      if (KAAM.has(after) && /^\p{Lu}/u.test(tokens[i]?.text ?? "")) return span(i, i + 1, 1);
      for (let p = i + 2; p < i + 6 && at(p) !== ""; p++)
        if (matchAt(tokens, p, TO_FIX) > 0) return span(i, i + 1, 1);
    }
  }
  return null;
}

// Common vehicle models: one word is the vehicle ("Swift brake pad" is the Swift, not "Swift brake").
const MODELS = new Set(
  "activa splendor pulsar shine jupiter bullet alto swift xuv300 xuv500 xuv700 wagonr bolero i10 i20 creta innova dzire baleno scorpio fortuner city verna ertiga nexon harrier access passion hero apache unicorn dio ntorq".split(
    " ",
  ),
);
// Colours said before a vehicle ("kaali Activa") describe it; they are not work.
const COLOURS = new Set(
  "kaali kaala kala kali safed lal laal neeli neela nila hari peeli peela silver grey gray white black red blue green yellow".split(
    " ",
  ),
);
/** In a shop, the next one or two words (in the clause, up to a known word) are the vehicle. */
function captureVehicle(tokens: Tok[], start: number): Span | null {
  if (MODELS.has(tokens[start]?.norm ?? "")) return { start, end: start + 1 };
  let end = start;
  while (
    end < start + 2 &&
    tokens[end]?.clause === tokens[start]?.clause &&
    !isKnownWord(tokens, end)
  )
    end++;
  return end > start ? { start, end } : null;
}

type Target = {
  target: Understood["target"];
  remove: Set<number>; // tokens that name the job: they are not text
  labelEnds: Set<number>; // a token that follows a vehicle label starts here
  known: boolean; // a known customer, vehicle, plate or job number
};

// Places said aloud: "Sector 12", "Block C", "Laxmi Nagar", "Rohini Colony", "mandir ke paas".
const PLACE_BEFORE = new Set(
  "sector block phase gali lane plot ward wing tower सेक्टर ब्लॉक फेज गली"
    .split(" ")
    .map((w) => normDeva(w).toLowerCase()),
);
const PLACE_AFTER = new Set(
  "nagar colony vihar enclave layout peth wadi puram bagh नगर कॉलोनी विहार एन्क्लेव चौक"
    .split(" ")
    .map((w) => normDeva(w).toLowerCase()),
);
const LANDMARK = new Set(
  "mandir school masjid church gurudwara hospital bank market मंदिर स्कूल मस्जिद अस्पताल बैंक बाज़ार बाजार"
    .split(" ")
    .map((w) => normDeva(w).toLowerCase()),
);
const PAAS = phrases("ke paas, ke pass, ke saamne, ke samne", "के पास, के सामने");
/** The place a sentence says, as token indexes: a word like Sector with the one after it, a name before Nagar or
 * Colony, or a landmark with "ke paas". Null when none. */
function readPlaceSaid(tokens: Tok[]): Span | null {
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i]?.norm ?? "";
    const next = tokens[i + 1];
    if (PLACE_BEFORE.has(w) && next && next.clause === tokens[i]?.clause) {
      let end = i + 2;
      // "Block C Rohini": a one-letter block is followed by its area
      if (
        /^[a-z\u0900-\u097f]$/.test(next.norm) &&
        tokens[end] &&
        /^[a-z\u0900-\u097f]{3,}$/.test(tokens[end]?.norm ?? "") &&
        tokens[end]?.clause === next.clause &&
        !CONNECTOR_WORDS.has(tokens[end]?.norm ?? "")
      )
        end++;
      return { start: i, end };
    }
    // "Laxmi Nagar": the name before it is capitalised (Latin) and is not a plain word like "gaadi"
    const before = tokens[i - 1];
    if (
      PLACE_AFTER.has(w) &&
      before &&
      before.clause === tokens[i]?.clause &&
      (isIndic(before.text) || /^\p{Lu}/u.test(before.text))
    )
      return { start: i - 1, end: i + 1 };
    if (LANDMARK.has(w) && matchAt(tokens, i + 1, PAAS) > 0)
      return { start: i, end: i + 1 + matchAt(tokens, i + 1, PAAS) };
  }
  return null;
}
const CONNECTOR_WORDS = new Set([
  "ka",
  "ki",
  "ke",
  "ne",
  "ko",
  "se",
  "mein",
  "wale",
  "wali",
  "में",
  "का",
  "की",
  "के",
  "ने",
  "को",
  "से",
]);
function findTarget(
  text: string,
  tokens: Tok[],
  ctx: ParseCtx,
  job: { number: number; span: Span } | null,
  newJobEnd: number | null,
  isNewJob: boolean,
): Target {
  const raw = (s: Span) => {
    const a = tokens[s.start];
    const b = tokens[s.end - 1];
    return a && b ? text.slice(a.start, b.end).replace(/\s+/g, " ") : "";
  };
  const hits = entryHits(tokens, ctx);
  const plated = hits.filter((h) => h.plateAt >= 0);
  const custHit = hits.find((h) => h.cust);

  // The vehicle whose plate appears; else the entries whose customer appears, narrowed by a vehicle
  // label that also appears; else the entries whose label appears.
  let cands = plated;
  if (cands.length === 0) {
    const byCust = hits.filter((h) => h.cust);
    const narrowed = byCust.filter((h) => h.veh);
    cands =
      byCust.length > 0 ? (narrowed.length > 0 ? narrowed : byCust) : hits.filter((h) => h.veh);
    // A customer named with another customer's vehicle ("Joshi ji ki Activa", the Activa being Verma ji's): both
    // are listed and the speaker is asked, neither is guessed
    if (byCust.length > 0 && narrowed.length === 0) {
      const owners = new Set(byCust.map((h) => h.e.customer));
      const strays = hits.filter((h) => h.veh && !h.cust && !owners.has(h.e.customer));
      if (strays.length > 0) cands = [...byCust, ...strays];
    }
  }
  const placed = cands.filter((h) => h.place);
  if (placed.length > 0) cands = placed;

  let fresh = custHit
    ? null
    : ((newJobEnd !== null ? newName(tokens, newJobEnd) : null) ??
      newName(tokens, 0) ??
      possessiveName(tokens) ??
      (isNewJob ? newJobNameAnywhere(tokens) : null) ??
      // a solo worker's customer is named straight; a shop names the vehicle, and a new one is a new job
      (ctx.shopKind === "solo" ? spokenName(tokens, ctx) : null));
  // a new customer is not another customer's vehicle, unless the name only sounds like the vehicle's customer
  // ("Sharman ji ki Swift": the speech service spelled Sharma ji badly, and the Swift is one entry's)
  if (fresh && plated.length === 0) {
    const said = tokens
      .slice(fresh.name.start, fresh.name.end)
      .map((t) => t.text)
      .join(" ");
    const near = hits.filter((h) => h.veh && h.e.customer && sameLoose(said, h.e.customer));
    if (near.length === 1) {
      cands = near;
      fresh = null;
    } else cands = [];
  }
  const captured =
    fresh && !fresh.home && ctx.shopKind === "team" ? captureVehicle(tokens, fresh.conn.end) : null;

  const remove = new Set<number>();
  const labelEnds = new Set<number>();
  const cut = (s: Span | null, connector = true) => {
    if (!s) return;
    for (let i = s.start; i < s.end; i++) remove.add(i);
    const n = connector ? matchAt(tokens, s.end, CONNECTORS) : 0;
    for (let i = s.end; i < s.end + n; i++) remove.add(i);
  };
  for (const h of hits) {
    cut(h.cust);
    cut(h.veh);
    if (h.veh) labelEnds.add(h.veh.end);
    if (h.plateAt >= 0) cut({ start: h.plateAt, end: h.plateAt + 1 });
  }
  for (const h of cands) cut(h.place);
  cut(job?.span ?? null);
  if (fresh) {
    cut(fresh.name, false);
    cut(fresh.conn, false);
  }
  cut(captured);
  if (captured) labelEnds.add(captured.end);
  // "Went to Sharma ji house": the lead-in and the house are not work
  const named = custHit?.cust ?? fresh?.name ?? null;
  const leadIn = matchAt(tokens, 0, NAME_LEAD);
  if (named && leadIn > 0 && named.start === leadIn) for (let i = 0; i < leadIn; i++) remove.add(i);
  if (named && ["house", "home"].includes(tokens[named.end]?.norm ?? "")) remove.add(named.end);

  const candVeh = cands.find((h) => h.veh);
  const vehSpan = candVeh?.veh ?? captured;
  const custSpan = custHit?.cust ?? fresh?.name ?? null;
  const placeHit = cands.find((h) => h.place);
  const plate =
    plated[0]?.e.plate_last4 ??
    (isNewJob
      ? tokens.find((t) => /^\d{4}$/.test(t.norm) && t.norm !== String(job?.number))?.norm
      : undefined);
  const known = hits.some((h) => h.cust || h.veh || h.plateAt >= 0) || job !== null;

  const t = emptyUnderstood("unknown").target;
  t.job_number = job?.number ?? null;
  t.plate_last4 = plate ?? null;
  t.named = known || fresh !== null || plate !== undefined;
  if (cands.length === 1) t.ref = cands[0]?.e.ref ?? null;
  else t.alternatives = cands.slice(0, 3).map((h) => h.e.ref);
  if (custSpan) {
    const said = raw(custSpan);
    t.customer_said = custHit
      ? isIndic(said)
        ? (custHit.e.customer ?? said)
        : said
      : latinName(said);
  }
  if (vehSpan) {
    const said = raw(vehSpan);
    t.vehicle_said = candVeh
      ? isIndic(said)
        ? (candVeh.e.vehicle ?? said)
        : said
      : latinName(said);
  }
  if (placeHit?.place) t.place_said = raw(placeHit.place);
  else {
    const said = readPlaceSaid(tokens);
    if (said) {
      t.place_said = raw(said);
      for (let i = said.start; i < said.end; i++) remove.add(i);
      const n = matchAt(tokens, said.end, CONNECTORS);
      for (let i = said.end; i < said.end + n; i++) remove.add(i);
    }
  }
  return { target: t, remove, labelEnds, known };
}

/** "no" in Kannada, Bengali and Tamil, said between a wrong number and the right one. */
const INDIC_NO = ["ಇಲ್ಲ", "ಇಲ್ಲಾ", "ಅಲ್ಲ", "இல்லை", "இல்ல"];
// Words that sit between a wrong number and the right one when a speaker changes their mind.
const MIND_WORD = new Set([
  "nahi",
  "nahin",
  "nhi",
  "नहीं",
  "नही",
  "matlab",
  "मतलब",
  "sorry",
  "सॉरी",
  "actually",
  "ruko",
  "रुको",
  "wait",
  "mean",
  "no",
  ...INDIC_NO,
]);
const DISCOUNT_NOUNS = new Set(["discount", "rebate", "डिस्काउंट"]);
/** "advance 300 liya": the verb that says it was received. */
const ADVANCE_DONE = new Set(
  "liya liye mila mile diya diye aaya aaye लिया लिए मिला मिले दिया दिए आया आए".split(" "),
);
const EDIT_NOUNS = new Set(
  "amount total bill rate price kimat rakam daam रकम बिल टोटल कीमत दाम".split(" "),
);
const MISTAKE_WORDS = new Set(["galti", "galat", "ghalat", "गलती", "गलत"]);
/** "2400 likha", "2400 daal diya": the amount that was written down wrongly. */
const WROTE_WORDS = new Set(
  "likha likhi likhe likh daala dala daal bhara bhar लिखा लिखी लिखे लिख डाला डाल भरा भर".split(" "),
);
/** Words that may stand beside "baaki 1200 kal denge" and still leave it only a note about what is owed. */
const DUE_FILLER = new Set(
  "kaam ho gaya hua hui ji ka ki ke ne kal parso baad mein me denge dega degi dena dene hai hain ab tak ko se shaam subah abhi bhi baaki baki ye wo woh bas sirf".split(
    " ",
  ),
);
const ADVANCE_WORDS = new Set(["advance", "एडवांस"]);
const TIME_UNITS = new Set(
  "din dino ghante ghanta minute min mins hafte hafta mahine mahina saal baje days day hours hour weeks week दिन घंटे घंटा मिनट हफ्ते हफ्ता महीने साल बजे".split(
    " ",
  ),
);
const NAHI_WORDS = new Set(["nahi", "nahin", "nhi", "नहीं", "नही", ...INDIC_NO]);
const MIND_FILLER = new Set([
  ...MIND_WORD,
  "i",
  "mera",
  "मेरा",
  "oh",
  "arre",
  "अरे",
  "no",
  "ji",
  "जी",
]);
const PAYER = new Set(
  "ne ने unhone unhonne usne inhone isne unhoney उन्होंने उन्होने उसने इन्होंने इन्होने इसने".split(" "),
);
function readPayment(tokens: Tok[], amounts: Num[]) {
  // The first amount's clause is read first, and only there does "follows an amount" count.
  // Any clause with paise, paisa or payment may carry a payment word of its own.
  const home = amounts[0] ? tokens[amounts[0].start]?.clause : undefined;
  const clauses = [...new Set(tokens.map((t) => t.clause))].sort(
    (a, b) => Number(b === home) - Number(a === home),
  );
  // "Gupta ji ne 300 diye", "unhone mujhe 500 diye": someone paid, so "diye" is money received
  const payer = tokens.some((t) => PAYER.has(t.norm));
  for (const c of clauses) {
    const idx = tokens.flatMap((t, i) => (t.clause === c ? [i] : []));
    const context = idx.filter((i) => matchAt(tokens, i, PAYMENT_CONTEXT) > 0);
    for (let k = 0; k < idx.length; ) {
      const i = idx[k] ?? 0;
      const rec = Math.max(
        matchAt(tokens, i, RECEIVED),
        payer ? matchAt(tokens, i, RECEIVED_NE) : 0,
      );
      const pen = matchAt(tokens, i, PENDING);
      const len = Math.max(rec, pen);
      if (len === 0) {
        k++;
        continue;
      }
      k += len;
      const prev = tokens[i - 1];
      const cancelled = prev !== undefined && matchAt(tokens, i - 1, NO) === 1; // "nahi" just before it
      const afterKe =
        LIYE.has(tokens[i]?.norm ?? "") && (prev?.norm === "ke" || prev?.norm === "के");
      const follows =
        c === home && amounts.some((a) => tokens[a.start]?.clause === c && a.start < i);
      // "paisa nahi mila", "500 diye nahi": money not received is money pending
      const notPaid = rec > 0 && (cancelled || matchAt(tokens, i + len, NO) === 1) && !afterKe;
      // "UPI se aaya", "gpay kar diya", "cash mila": a pay mode in the phrase says it was money, wherever it stands
      const selfPay =
        rec > 0 &&
        (Array.from({ length: rec }, (_, k) => matchAt(tokens, i + k, PAY_MODE)).some(
          (m) => m > 0,
        ) ||
          matchAt(tokens, i, FULL_PAID) > 0 ||
          tokens[i]?.norm === "gave"); // "Cyrus ji gave another 1500": English money said before its amount
      const selfPending = pen > 0 && matchAt(tokens, i, PENDING_SELF) > 0;
      if (selfPending)
        return { payment: "pending" as const, at: { start: i, end: i + len }, context };
      // "fan lagaya, 800, pending": a clause of nothing but the cue, right after the amount's own clause
      if (
        pen > rec &&
        typeof c === "number" &&
        typeof home === "number" &&
        c === home + 1 &&
        idx.length <= len + 1
      )
        return { payment: "pending" as const, at: { start: i, end: i + len }, context };
      if (notPaid && (follows || context.length > 0 || selfPay))
        return { payment: "pending" as const, at: { start: i, end: i + len }, context };
      if (!cancelled && !afterKe && (follows || context.length > 0 || selfPay)) {
        return {
          payment: rec >= pen ? ("received" as const) : ("pending" as const),
          at: { start: i, end: i + len },
          context,
        };
      }
    }
  }
  return null;
}

const WILL_BE = new Set(
  "hoga hogi honge jayega jayegi jaayega jaayegi jayenge ho जाएगा होगा होगी".split(" "),
);
/** A future verb in the same clause, within three words after a status word. */
function saidOfFuture(tokens: Tok[], from: number, clause: number | undefined): boolean {
  for (let k = from; k < from + 3 && tokens[k] !== undefined && tokens[k]?.clause === clause; k++) {
    const w = tokens[k]?.norm ?? "";
    if (w !== "ho" && (FUTURE_VERBS.has(w) || WILL_BE.has(w))) return true;
  }
  return false;
}

function readStatus(tokens: Tok[], labelEnds: Set<number>) {
  const marks: [Phrase[], NonNullable<Fields["status"]>][] = [
    [COMPLETED, "completed"],
    [WAITING_PARTS, "waiting_parts"],
    [IN_PROGRESS, "in_progress"],
  ];
  const idx = new Set<number>();
  let status: Fields["status"] = null;
  for (let i = 0; i < tokens.length; ) {
    let len = 0;
    let kind: NonNullable<Fields["status"]> = "completed";
    for (const [list, k] of marks) {
      const n = matchAt(tokens, i, list);
      if (n > len) [len, kind] = [n, k];
    }
    // "de di" counts only straight after gaadi or a vehicle's label
    const dd = matchAt(tokens, i, DE_DI);
    if (dd > len && i > 0 && (matchAt(tokens, i - 1, GAADI) > 0 || labelEnds.has(i)))
      [len, kind] = [dd, "completed"];
    if (len === 0) {
      i++;
      continue;
    }
    // "kaam kal complete karenge", "ho jayega": said of the future, nothing is completed yet (Phase 4 repair case).
    if (kind === "completed" && saidOfFuture(tokens, i + len, tokens[i]?.clause)) {
      i += len;
      continue;
    }
    for (let j = i; j < i + len; j++) idx.add(j);
    const negated = matchAt(tokens, i + len, NO) > 0;
    if (!negated) status = kind;
    else if (kind === "completed") status = "in_progress";
    i += len;
  }
  return { status, idx };
}

const BILL_NOUNS = new Set(
  "kaam service bill total hua tha laga ban banaya kharcha repair kaam. काम सर्विस बिल हुआ था लगा बना".split(
    " ",
  ),
);
/** "500 ka discount": a ka, ki or ke between the amount and the discount word is skipped. */
const discountAt = (tokens: Tok[], at: number): number =>
  KI_KA_KE.has(tokens[at]?.norm ?? "") ? at + 1 : at;
/** A number that may be rupees: not a plate, not a vehicle's model ("Pulsar 220", "i20"), not a sector, not a count. */
function mayBeMoney(
  tokens: Tok[],
  n: Num,
  ctx: ParseCtx,
  o: { newJob: boolean; labelEnds: Set<number> },
): boolean {
  const norm = tokens[n.start]?.norm ?? "";
  const plates = new Set(ctx.entries.map((e) => e.plate_last4));
  const aPlate = n.end - n.start === 1 && /^\d{4}$/.test(norm) && (o.newJob || plates.has(norm));
  return (
    n.value >= 50 &&
    !aPlate &&
    // a digit run right after a vehicle ("Pulsar 220", "i20") is its model; a number said in words is money
    !(
      o.labelEnds.has(n.start) &&
      tokens[n.start - 1]?.clause === tokens[n.start]?.clause &&
      /^\d/.test(norm)
    ) &&
    !SECTOR.has(tokens[n.start - 1]?.norm ?? "")
  );
}
function pickAmounts(
  tokens: Tok[],
  nums: Num[],
  ctx: ParseCtx,
  o: { correction: boolean; newJob: boolean; labelEnds: Set<number>; stolen: Set<number> },
): Num[] {
  // any number in a correction, except a bare "do" (give) that the number words read as 2
  if (o.correction)
    return nums.filter(
      (n) => !(n.end - n.start === 1 && ["do", "दो"].includes(tokens[n.start]?.norm ?? "")),
    );
  const money = nums.filter(
    (n) =>
      n.hasCurrencyMark ||
      // "500 UPI se mile", "500 cash mila": a received phrase right after the number, in its clause
      (matchAt(tokens, n.end, RECEIVED) > 0 &&
        (matchAt(tokens, n.end, PAY_MODE) > 0 ||
          ["abhi", "अभी"].includes(tokens[n.end]?.norm ?? "")) &&
        tokens[n.end]?.clause === tokens[n.start]?.clause) ||
      (matchAt(tokens, n.end, MONEY_WORDS) > 0 &&
        !o.stolen.has(n.end) &&
        // the money word belongs to its own clause: "service 500, total 9000" does not make 500 a total
        tokens[n.end]?.clause === tokens[n.start]?.clause) ||
      // "500 mile, baaki 200": the pending word comes before its number
      (matchAt(tokens, n.start - 1, PENDING) === 1 &&
        tokens[n.start - 1]?.clause === tokens[n.start]?.clause),
  );
  if (money.length > 0) {
    // "800 ka kaam hua, 500 mile" and "kul 2000, 500 baaki": the bill is said without a money word, and a payment
    // word beside the other number says what it is. The bill joins, so the pair reads as a part payment.
    const payWord = (n: Num) =>
      matchAt(tokens, n.end + matchAt(tokens, n.end, CURRENCY), RECEIVED) > 0 ||
      matchAt(tokens, n.end + matchAt(tokens, n.end, CURRENCY), PENDING) > 0 ||
      matchAt(tokens, n.start - 1, PENDING) === 1;
    const billish = (n: Num) =>
      matchAt(tokens, n.start - 1, TOTAL_WORDS) === 1 ||
      (KI_KA_KE.has(tokens[n.end]?.norm ?? "") && BILL_NOUNS.has(tokens[n.end + 1]?.norm ?? ""));
    if (money.length === 1 && payWord(money[0] as Num)) {
      const bill = nums.find(
        (n) => n !== money[0] && n.value > (money[0] as Num).value && billish(n),
      );
      if (bill) return [bill, ...money].sort((x, y) => x.start - y.start);
      // "geyser badla 1200, 500 cash mila": one bigger number ends an earlier clause, with no label at all
      const m = money[0] as Num;
      const lone = nums.filter(
        (n) =>
          n !== m &&
          n.value >= 300 &&
          n.value > m.value &&
          tokens[n.start]?.clause !== tokens[m.start]?.clause,
      );
      if (lone.length === 1 && lone[0]) return [lone[0], m].sort((x, y) => x.start - y.start);
    }
    return money;
  }
  const said = nums.filter((n) => mayBeMoney(tokens, n, ctx, o));
  // "service 500, total 9000": one amount named the total, and it is the biggest, so the others are its parts
  const named = said.filter((n) => matchAt(tokens, n.start - 1, TOTAL_WORDS) === 1);
  const top = named[0];
  if (
    named.length === 1 &&
    top &&
    said.length > 1 &&
    said.every(
      (n) =>
        n === top ||
        (n.value < top.value &&
          !DISCOUNT_NOUNS.has(tokens[n.start - 1]?.norm ?? "") &&
          // a number with a received or pending word is a payment, left for the ledger to read
          matchAt(tokens, n.end + matchAt(tokens, n.end, CURRENCY), RECEIVED) === 0 &&
          matchAt(tokens, n.end + matchAt(tokens, n.end, CURRENCY), PENDING) === 0 &&
          matchAt(tokens, discountAt(tokens, n.end), DISCOUNT) === 0),
    )
  )
    return [top];
  return said;
}

const HOUR_WORDS = new Map([
  ["ek", 1],
  ["do", 2],
  ["teen", 3],
  ["char", 4],
  ["paanch", 5],
  ["panch", 5],
  ["chhe", 6],
  ["cheh", 6],
  ["saat", 7],
  ["aath", 8],
  ["nau", 9],
  ["das", 10],
  ["gyarah", 11],
  ["barah", 12],
]);
const MORNING = new Set(["subah", "savere", "morning", "सुबह", "सवेरे"]);
const AFTERNOON = new Set(["dopahar", "दोपहर", "afternoon"]);
const EVENING = new Set(["shaam", "sham", "raat", "evening", "night", "शाम", "रात"]);
const BAJE = new Set(["baje", "बजे", "o'clock", "oclock"]);
/** "15000 km service", "5 litre oil", "2 ton AC": a reading or a size, never rupees. */
const MEASURE_UNITS = new Set(
  "km kms kilometre kilometer kilometres kilometers kmpl litre litres liter liters ltr ton tonne watt watts kw kva amp amps hp mm cc inch inches kg kgs gram grams gm ml volt volts ft feet foot meter metre meters metres mtr din दिन किलो किलोमीटर लीटर टन वाट".split(
    " ",
  ),
);

/** The clock time of a visit: "subah 10 baje", "3:30 baje", "10 am", "shaam 5 baje" as "HH:MM", with the words that said it. */
function readVisitTime(tokens: Tok[]): { span: Span; time: string } | null {
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t) continue;
    const hour = /^\d{1,2}$/.test(t.norm) ? Number(t.norm) : (HOUR_WORDS.get(t.norm) ?? 0);
    if (hour < 1 || hour > 12) continue;
    let end = i + 1;
    let minute = 0;
    const m = tokens[end];
    if (m && /^\d{2}$/.test(m.norm) && Number(m.norm) < 60) {
      minute = Number(m.norm);
      end += 1;
    }
    const after = tokens[end]?.norm ?? "";
    const ampm = after === "am" || after === "pm" ? after : null;
    if (!BAJE.has(after) && !ampm) continue;
    end += 1;
    let start = i;
    const part = tokens[i - 1]?.norm ?? "";
    const known = MORNING.has(part) || AFTERNOON.has(part) || EVENING.has(part);
    if (known) start = i - 1;
    let h = hour;
    if (ampm === "pm" || EVENING.has(part) || AFTERNOON.has(part)) {
      if (h < 12) h += 12;
    } else if (ampm === "am" || MORNING.has(part)) {
      if (h === 12) h = 0;
    } else if (h <= 6) h += 12; // "5 baje" with no word is the afternoon: shops open in the morning
    if (EVENING.has(part) && hour === 12) h = 0;
    return {
      span: { start, end },
      time: `${String(h).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    };
  }
  return null;
}

/**
 * A sentence with several prices, and a total or the money received: "MCB 180, wire 220, labour 300, total 700, 200
 * abhi diye" is a bill of 700 with 200 paid; "battery 8500, service 500, UPI se 9000 aaye" is a bill of 9000 (the
 * parts) with 9000 paid, never 18000. The numbers followed by a received word are the payment, the number after a
 * total word is the bill, and without one the other prices add up to it.
 */
function readLedger(
  tokens: Tok[],
  amounts: Num[],
): { amounts: Num[]; split: { paid: number; due: number } } | null {
  if (amounts.length < 3) return null;
  const word = (n: Num) => n.end + matchAt(tokens, n.end, CURRENCY);
  const received = amounts.filter(
    (n) =>
      matchAt(tokens, word(n), RECEIVED) > 0 && tokens[word(n)]?.clause === tokens[n.start]?.clause,
  );
  if (received.length === 0) return null;
  const rest = amounts.filter((n) => !received.includes(n));
  const paid = received.reduce((sum, n) => sum + n.value, 0);
  const named = rest.filter(
    (n) =>
      matchAt(tokens, n.start - 1, TOTAL_WORDS) === 1 ||
      (matchAt(tokens, n.end, TOTAL_WORDS) === 1 &&
        tokens[n.end]?.clause === tokens[n.start]?.clause),
  );
  const total = named.length === 1 ? named[0] : undefined;
  const bill = total ? total.value : rest.length >= 2 ? rest.reduce((n, x) => n + x.value, 0) : 0;
  if (bill <= 0 || paid > bill) return null;
  return {
    amounts,
    split: { paid, due: bill - paid },
  };
}

/** "500 liye, 200 baaki" (either order): two amounts, one with a received word after it and one with "baaki". */
function readSplit(tokens: Tok[], amounts: Num[]): { paid: number; due: number } | null {
  if (amounts.length !== 2) return null;
  const word = (n: Num) => n.end + matchAt(tokens, n.end, CURRENCY);
  const [a, b] = amounts as [Num, Num];
  // "500 unhone mujhe diye, labor ke 300 abhi bhi pending hain": the word may stand a few words after its amount, in
  // the same clause and before the next amount
  const payer = tokens.some((t) => PAYER.has(t.norm));
  const recList = payer ? [...RECEIVED, ...RECEIVED_NE] : RECEIVED;
  const near = (n: Num, next: Num | undefined, list: readonly Phrase[]) => {
    for (let k = word(n); k < word(n) + 4 && k < (next?.start ?? tokens.length); k++) {
      if (tokens[k]?.clause !== tokens[n.start]?.clause) return false;
      if (matchAt(tokens, k, list) > 0) return true;
    }
    return false;
  };
  const recA = near(a, b, recList);
  const penB =
    near(b, undefined, PENDING) ||
    (matchAt(tokens, b.start - 1, PENDING) === 1 && b.start - 1 >= a.end);
  if (recA && penB) return { paid: a.value, due: b.value };
  const penA = near(a, b, PENDING) || matchAt(tokens, a.start - 1, PENDING) === 1;
  const recB = near(b, undefined, recList);
  if (penA && recB) return { paid: b.value, due: a.value };
  // "700 ka kaam, 500 liye": the bill, then part of it paid
  const bare = matchAt(tokens, word(a), RECEIVED) === 0 && !penA;
  if (bare && recB && a.value >= b.value) return { paid: b.value, due: a.value - b.value };
  // "kul 2000, 500 baaki": the bill, then what is still due
  if (bare && penB && a.value > b.value) return { paid: a.value - b.value, due: b.value };
  return null;
}

/** Due phrase: a day word followed by tak, deni hai or dena hai, taking every such word that follows. */
// "kal" by tense: "kal aayenge" (will come) is tomorrow; "kal aaye the" (came) is yesterday and sets no due day.
const FUTURE_VERBS = new Set(
  "aayenge aayega aayegi aaenge aaunga aaungi aayengi lenge laenge lunga launga dunga denge dungi karenge karunga karungi bhejunga bhejenge milenge milega ayenge ayega ayenge आएंगे आएगा आऊंगा लेंगे दूंगा देंगे करेंगे करूंगा भेजूंगा मिलेंगे".split(
    " ",
  ),
);
function readDue(tokens: Tok[]): { span: Span; due: string } | null {
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i]?.norm ?? "";
    if (matchAt(tokens, i, DUE_DAYS) === 1 && DUE_VALUE.has(w)) {
      // the verb is in the same clause, within three words after the day
      for (let k = i + 1; k <= i + 3 && tokens[k]?.clause === tokens[i]?.clause; k++)
        if (FUTURE_VERBS.has(tokens[k]?.norm ?? ""))
          return { span: { start: i, end: i + 1 }, due: DUE_VALUE.get(w) ?? "" };
    }
    // "kal shaam tak" is the day said, by its evening; "shaam tak" alone is today's
    const day = matchAt(tokens, i, DUE_DAYS);
    const evening = matchAt(tokens, i + day, DUE_EVENING);
    if (evening + day === 0) continue;
    let end = i + day + evening;
    const first = end;
    for (let n = matchAt(tokens, end, DUE_TAIL); n > 0; n = matchAt(tokens, end, DUE_TAIL))
      end += n;
    if (evening > 0 || end > first)
      return {
        span: { start: i, end },
        due: day > 0 ? (DUE_VALUE.get(tokens[i]?.norm ?? "") ?? "") : "today",
      };
  }
  return null;
}

// Indian number plates: a state code, the district, its series letters and four digits ("DL 3C AB 1234", "MH12AB4521").
// The letters are required, so "ka 25000" is no plate. "ka", "or" and "up" are words as well as state codes: said in
// small letters and apart, they make a plate only beside the word "number" ("ka 20 ft 1200" is work and money).
// Two capitals and four digits that start no plate ("AC 2 ton 1500") are left alone.
const STATES =
  "an|ap|ar|as|br|cg|ch|dd|dl|dn|ga|gj|hp|hr|jh|jk|ka|kl|la|ld|mh|ml|mn|mp|mz|nl|od|or|pb|py|rj|sk|tn|tr|ts|uk|up|wb";
const STATE_WORDS = new Set(["an", "as", "hp", "ka", "la", "ml", "mp", "or", "up"]);
const PLATE = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${STATES})[\\s-]?\\d{1,2}(?:[a-z]{1,3}(?:[\\s-][a-z]{1,3})?|[\\s-][a-z]{1,3})[\\s-]?\\d{4}(?![\\p{L}\\p{N}])`,
  "giu",
);
// A state code in capitals and four digits, with no series letters ("DL 4521"): a plate said short, never money.
const PLATE_BARE = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${STATES.toUpperCase()})[\\s-]?\\d{4}(?![\\p{L}\\p{N}])`,
  "gu",
);
function plateSpans(text: string, tokens: Tok[]): Span[] {
  const cued = findPhrase(tokens, PLATE_CUE) !== null;
  const out: Span[] = [];
  for (const m of text.matchAll(PLATE_BARE)) {
    const from = m.index ?? 0;
    const to = from + m[0].length;
    const inside = tokens.flatMap((t, i) => (t.start >= from && t.end <= to ? [i] : []));
    out.push({ start: inside[0] ?? 0, end: (inside[inside.length - 1] ?? -1) + 1 });
  }
  for (const m of text.matchAll(PLATE)) {
    const code = m[0].slice(0, 2);
    const apart = /[\s-]/.test(m[0]);
    if (STATE_WORDS.has(code.toLowerCase()) && apart && code !== code.toUpperCase() && !cued)
      continue;
    const from = m.index ?? 0;
    const to = from + m[0].length;
    const inside = tokens.flatMap((t, i) => (t.start >= from && t.end <= to ? [i] : []));
    out.push({ start: inside[0] ?? 0, end: (inside[inside.length - 1] ?? -1) + 1 });
  }
  return out;
}

/** The field a sentence changes, when it names one with its value: a mobile number with a phone word, a plate with a
 * number word, or a place word straight after the job's name ("Sharma ji ki jagah ...", "address ..."). "Battery ki
 * jagah" (instead of) and "short ka pata" (found out) follow no name, so they are work. `named` holds the tokens
 * that name the job. */
function readEdit(
  tokens: Tok[],
  phones: Span[],
  plates: Span[],
  named: Set<number>,
): "place" | "phone" | "plate" | null {
  if (phones.length > 0 && findPhrase(tokens, PHONE_WORDS)) return "phone";
  if (plates.length > 0 && findPhrase(tokens, PLATE_WORDS)) return "plate";
  const place = tokens.some(
    (_, i) =>
      matchAt(tokens, i, PLACE_WORDS) > 0 &&
      (i === 0 || named.has(i - 1) || matchAt(tokens, i - 1, LEFTOVER_WORDS) > 0),
  );
  return place ? "place" : null;
}

/**
 * A manager's answer to a cost request: "manzoor", or a refusal. A negation anywhere in the word's clause, before or
 * after it, turns it around ("nahi manzoor", "manzoor nahi", "na manzoor", "namanzoor"), because a wrong approval
 * is final and a wrong "say why" costs a few seconds. A refusal can also come after the job's name: a "nahi" that
 * opens a clause, with a reason.
 */
function readDecision(tokens: Tok[]): Understood["decision"] {
  const reason = REASONS.find(([list]) => findPhrase(tokens, list) !== null)?.[1] ?? null;
  const yes = findPhrase(tokens, APPROVE);
  const no = findPhrase(tokens, DECLINE);
  const at = yes ?? no;
  if (at) {
    const clause = tokens[at.start]?.clause;
    const before = tokens[at.start - 1]?.norm;
    const negated =
      no !== null ||
      before === "na" ||
      before === "ना" ||
      tokens.some((t, i) => t.clause === clause && matchAt(tokens, i, NEGATIONS) > 0);
    return negated ? { value: "sent_back", reason } : { value: "approved", reason: null };
  }
  const opens = tokens.some(
    (t, i) =>
      matchAt(tokens, i, CORRECTION_START) > 0 && (i === 0 || tokens[i - 1]?.clause !== t.clause),
  );
  if (reason && opens) return { value: "sent_back", reason };
  return undefined;
}
const REASONS = [
  [REASON_REFUSED, "customer_refused"],
  [REASON_AMOUNT, "wrong_amount"],
  [REASON_NOT_NEEDED, "not_needed"],
] as const;

/** "{member} ko do": the member's name, and the tokens of the phrase. */
/** The name the speaker takes a job as: resolved to their own account by the apply step. */
export const ASSIGN_ME = "@me";
function readAssignee(tokens: Tok[], ctx: ParseCtx): { name: string; span: Span } | null {
  for (let i = 0; i < tokens.length; i++) {
    const self = matchAt(tokens, i, ASSIGN_SELF);
    if (self > 0) return { name: ASSIGN_ME, span: { start: i, end: i + self } };
  }
  for (let i = 1; i < tokens.length; i++) {
    const n = matchAt(tokens, i, ASSIGNEE);
    const prev = tokens[i - 1];
    const m =
      n > 0 && prev
        ? ctx.members.find((x) => sameStrict(prev.text, { name: x.name, spoken: x.name_spoken }))
        : undefined;
    if (m) return { name: m.name, span: { start: i - 1, end: i + n } };
  }
  // "give this job to Raju", "assign job 41 to Raju", "assign Raju to this job"
  for (let i = 0; i < tokens.length; i++) {
    if (!["give", "assign", "allot"].includes(tokens[i]?.norm ?? "")) continue;
    const named = (k: number) => {
      const t = tokens[k];
      return t
        ? ctx.members.find((x) => sameStrict(t.text, { name: x.name, spoken: x.name_spoken }))
        : undefined;
    };
    for (let j = i + 1; j < Math.min(tokens.length - 1, i + 6); j++) {
      const m = tokens[j]?.norm === "to" ? named(j + 1) : undefined;
      if (m) return { name: m.name, span: { start: i, end: j + 2 } };
    }
    const first = named(i + 1);
    if (first) {
      // "assign Raju to job 41": the "to" goes with it
      const end = tokens[i + 2]?.norm === "to" ? i + 3 : i + 2;
      return { name: first.name, span: { start: i, end } };
    }
  }
  // "Deepak ko Fernandes ki Pulsar do": the member, "ko", a few job words with no number, then "do" ends the clause
  for (let i = 0; i < tokens.length - 2; i++) {
    const t = tokens[i];
    if (!t || (tokens[i + 1]?.norm !== "ko" && tokens[i + 1]?.norm !== "को")) continue;
    const m = ctx.members.find((x) => sameStrict(t.text, { name: x.name, spoken: x.name_spoken }));
    if (!m) continue;
    for (let j = i + 2; j < Math.min(tokens.length, i + 7); j++) {
      const w = tokens[j];
      if (!w || w.clause !== t.clause) break;
      const end = matchAt(tokens, j, ASSIGN_GIVE);
      // "do" closes the clause (it is also the number two, so it is read before the number test)
      if (end > 0 && (j + end >= tokens.length || tokens[j + end]?.clause !== t.clause))
        return { name: m.name, span: { start: i, end: j + end } };
      if (/\d/.test(w.norm) || NUMBER_WORDS.has(w.norm)) break;
    }
  }
  return null;
}

function countType(tokens: Tok[]): Understood["count_type"] {
  const has = (list: Phrase[]) => findPhrase(tokens, list) !== null;
  if (has(COUNT_WAIT)) return "waiting_parts";
  if (has(COUNT_OK)) return "awaiting_ok";
  if (has(COUNT_LATE)) return "overdue";
  if (
    has(COUNT_BAAKI) &&
    findPhrase(tokens, COUNT_WORDS) &&
    tokens.some((t) => t.norm === "kitna" || t.norm === "कितना")
  )
    return "payment_pending";
  if (has(COUNT_OPEN) || has(COUNT_BAAKI)) return "open";
  return null;
}

/**
 * Parts costs (P1 item 10): a number followed (after an optional rupaye) by a parts phrase, or straight after
 * saamaan, maal or parts (an optional ki, ka or ke between). `span` is what leaves the text: the number, its
 * words, and the item named before it when that one word is all its clause holds before it ("tubelight 250 ki
 * aayi"). Work said with no comma ("MCB badla 180 ka aaya") is never lost; it may keep the item's word.
 */
const COST_FILLER = new Set(
  "around about approx approximately roughly was is of tha thi rs rupees to ko at hai".split(" "),
);
// Small words left at the edge of a clause once its money and names are gone ("वहां iPad ठीक किया", "और जिसमें से
// मुझे"): they are never the work. Inside a clause they stay.
const EDGE =
  /^(?:और|aur|and|जिसमें|जिसमे|जिसके|से|मुझे|वहां|वहाँ|यहां|यहाँ|उनका|उनकी|उनके|उसका|उसकी|उसके|तो|फिर|करने|then|so)$/iu;
function edgeTrim(text: string): string {
  const words = text
    .trim()
    .replace(/[,\s]+$/u, "")
    .split(/\s+/u);
  while (words.length > 0 && EDGE.test((words[0] ?? "").replace(/[,]/g, ""))) words.shift();
  while (words.length > 0 && EDGE.test((words.at(-1) ?? "").replace(/[,]/g, ""))) words.pop();
  return words.join(" ").replace(/^[,\s]+|[,\s]+$/gu, "");
}

/** The item a cost span names ("fan 500 ka aaya": fan): the words of the span less the number and the cost words. */
function costName(tokens: Tok[], c: { num: Num; span: Span }): string {
  const words: string[] = [];
  for (let i = c.span.start; i < c.span.end; ) {
    if (i >= c.num.start && i < c.num.end) {
      i = c.num.end;
      continue;
    }
    const here = Math.max(
      matchAt(tokens, i, COST_AFTER),
      matchAt(tokens, i, COST_BEFORE),
      matchAt(tokens, i, COST_LEAD),
      // "जिसके 300 लगे": the bare verb after a cost is not the item's name
      i >= c.num.end ? matchAt(tokens, i, COST_AFTER_BARE) : 0,
      matchAt(tokens, i, CURRENCY),
      matchAt(tokens, i, ITEM_NOISE),
    );
    if (here > 0) {
      i += here;
      continue;
    }
    if (!KI_KA_KE.has(tokens[i]?.norm ?? "")) words.push(tokens[i]?.text ?? "");
    i++;
  }
  return words.join(" ").trim();
}

/** "loss of 500", "500 ka nuksan", "nuksan hua 500": the number beside a loss word, or undefined. */
function readLoss(tokens: Tok[], nums: Num[]): Num | undefined {
  return nums.find((n) => {
    const clause = tokens[n.start]?.clause;
    const near = (i: number, step: number) => {
      // up to three filler words, then a loss word
      for (let k = 0, p = i; k <= 3 && tokens[p]?.clause === clause; k++, p += step) {
        if (matchAt(tokens, p, LOSS_WORDS) > 0) return true;
        if (!LOSS_FILLER.has(tokens[p]?.norm ?? "") && matchAt(tokens, p, CURRENCY) === 0)
          return false;
      }
      return false;
    };
    return near(n.start - 1, -1) || near(n.end, 1);
  });
}

// "which cost me 200": a relative pronoun is not the item; the thing is in the clause before
const RELATIVE = new Set("which that it they jo jiske jiska jisme जो जिसके जिसका जिसमें".split(" "));
function readCosts(
  tokens: Tok[],
  nums: Num[],
  taken: Set<number>,
): { num: Num; span: Span; set?: boolean }[] {
  const out: { num: Num; span: Span; set?: boolean }[] = [];
  for (const n of nums) {
    const clause = tokens[n.start]?.clause;
    let end = n.end + matchAt(tokens, n.end, CURRENCY);
    const mine = [
      "mujhe",
      "मुझे",
      "humein",
      "hume",
      "हमें",
      "jiske",
      "jisme",
      "jismein",
      "jisme",
      "जिसके",
      "जिसमें",
      "जिसमे",
      "uske",
      "उसके",
    ].includes(tokens[n.start - 1]?.norm ?? "");
    const after = Math.max(
      matchAt(tokens, end, COST_AFTER),
      mine ? matchAt(tokens, end, COST_AFTER_BARE) : 0,
    );
    end += after;
    let start = n.start;
    const link = KI_KA_KE.has(tokens[start - 1]?.norm ?? "") ? 1 : 0;
    let before = matchAt(tokens, start - 1 - link, COST_BEFORE) === 1;
    if (before) start -= 1 + link;
    // "it cost me around 1500": the phrase, then fillers, then the number
    if (!before && after === 0) {
      let p = n.start - 1;
      while (p >= 0 && COST_FILLER.has(tokens[p]?.norm ?? "")) p--;
      for (let len = 1; len <= 3 && p - len + 1 >= 0; len++) {
        if (matchAt(tokens, p - len + 1, COST_LEAD) === len) {
          start = p - len + 1;
          before = true;
          break;
        }
      }
    }
    // "parts cost 300", "set parts cost to 300": the figure is the job's whole parts cost
    let set = false;
    if (!before && after === 0) {
      let p = n.start - 1;
      while (p >= 0 && COST_FILLER.has(tokens[p]?.norm ?? "")) p--;
      for (let len = 1; len <= 4 && p - len + 1 >= 0; len++)
        if (matchAt(tokens, p - len + 1, COST_SET) === len) {
          start = p - len + 1;
          before = true;
          set = true;
          break;
        }
    }
    // "kharcha 600 hua", "खर्चा 5300 रुपये हुआ": spent, said with its verb
    if (!before && after === 0 && matchAt(tokens, n.start - 1, SPENT_LEAD) === 1) {
      const tail = matchAt(tokens, end, SPENT_TAIL);
      if (tail > 0 && tokens[end]?.clause === clause) {
        start = n.start - 1;
        end += tail;
        before = true;
      }
    }
    // "parts mein 1450 lage", "parts cost me 300": the verb after the number goes with the cost
    if (before && after === 0 && tokens[end]?.clause === clause)
      end += Math.max(matchAt(tokens, end, SPENT_TAIL), matchAt(tokens, end, COST_AFTER_BARE));
    if (after === 0 && !before) continue;
    const lead: number[] = [];
    for (let i = start - 1; i >= 0 && tokens[i]?.clause === clause; i--)
      if (!taken.has(i)) lead.push(i);
    let item =
      lead.length === 1 &&
      !isKnownWord(tokens, lead[0] as number) &&
      !RELATIVE.has(tokens[lead[0] as number]?.norm ?? "")
        ? lead
        : [];
    // "fan cost me 500": the word straight before the cost phrase is the thing
    const prev = start - 1;
    if (
      item.length === 0 &&
      before &&
      prev >= 0 &&
      tokens[prev]?.clause === clause &&
      !taken.has(prev) &&
      !isKnownWord(tokens, prev) &&
      !["and", "aur", "और", "it", "which", "jo", "जो"].includes(tokens[prev]?.norm ?? "")
    )
      item = [prev];
    out.push({ num: n, span: { start: Math.min(start, ...item), end }, ...(set && { set }) });
  }
  return out;
}

/**
 * Tasks said with their prices: "TV ke 1000, fans ke 500 aur tube light ke 200". Each amount sits in a part of its own
 * (a clause, or what "aur" splits off) with the words of its task; the task is those words less the job's name, the
 * price and the filler around it. Null unless two or more amounts each have such a task.
 */
function readItems(
  tokens: Tok[],
  amounts: Num[],
  remove: Set<number>,
): { description: string; amount: number }[] | null {
  if (amounts.length < 2) return null;
  // an amount beside a payment word ("baaki 1200", "500 mile") is money paid or owed, not the price of an item
  const payment = (a: Num) =>
    matchAt(tokens, a.start - 1, PENDING) === 1 ||
    matchAt(tokens, a.end, PENDING) > 0 ||
    matchAt(tokens, a.end, RECEIVED) > 0;
  if (amounts.some(payment)) return null;
  const part: number[] = [];
  let k = 0;
  for (const [i, t] of tokens.entries()) {
    if (i > 0 && t.clause !== tokens[i - 1]?.clause) k++;
    const and = matchAt(tokens, i, AND_WORDS) > 0;
    if (and) k++;
    part.push(and ? -1 : k);
    if (and) k++;
  }
  const items: { description: string; amount: number }[] = [];
  const used = new Set<number>();
  for (const a of amounts) {
    const id = part[a.start] ?? -1;
    if (id < 0 || used.has(id)) return null;
    used.add(id);
    let words = tokens.flatMap((_t, i) => (part[i] === id && !remove.has(i) ? [i] : []));
    // "Michael ke ghar TV": the words before "ke ghar" or "ke yahan" are the customer's
    const home = words.findIndex((i) =>
      ["ghar", "yahan", "यहाँ", "घर"].includes(tokens[i]?.norm ?? ""),
    );
    if (home >= 0) words = words.slice(home + 1);
    const kept: string[] = [];
    for (let j = 0; j < words.length; ) {
      const i = words[j] as number;
      const n = Math.max(matchAt(tokens, i, ITEM_NOISE), matchAt(tokens, i, MONEY_WORDS));
      if (n > 0) j += n;
      else {
        kept.push(tokens[i]?.text ?? "");
        j++;
      }
    }
    const description = kept.join(" ").trim();
    if (description === "") return null;
    items.push({ description, amount: a.value });
  }
  return items;
}

/** True when the clause still holds a word that is not removed, not a status phrase and not a filler word. */
function clauseHasContent(toks: Tok[], rem: number[], status: Set<number>): boolean {
  for (let k = 0; k < rem.length; ) {
    if (status.has(rem[k] ?? -1)) k++;
    else {
      const n = longest(toks, k, NO_TEXT);
      if (n === 0) return true;
      k += n;
    }
  }
  return false;
}

type Read = ReturnType<typeof read>;

function read(raw: string, ctx: ParseCtx) {
  // "abhi 350 diye": the amount stands between the two words of "abhi diye", a received phrase; say it in that order
  const text = raw.replace(
    /(?<![\p{L}\p{N}])(abhi|अभी)\s+(\d[\d,]*(?:\.\d+)?)\s*(?:rupaye|rupay|rs\.?|₹|रुपये)?\s+(diye|diya|liye|liya|mile|mila|दिए|दिया|लिए|लिया|मिले|मिला)(?![\p{L}\p{N}])/giu,
    "$2 $1 $3",
  );
  const { tokens } = tokenize(text);
  const newJob = findPhrase(tokens, NEW_JOB);
  const job = findJob(tokens) ?? leadingJob(tokens, ctx);
  const undo = findPhrase(tokens, UNDO);
  // A phone number or a plate is never money, nor is a number too large to be rupees
  const phones = phoneSpans(tokens, text, findPhrase(tokens, PHONE_WORDS) !== null);
  const plates = plateSpans(text, tokens);
  // A phone word followed by digit groups that make 8 to 12 digits but no valid number ("98765 4321"): never a bill.
  const junk = new Set<number>();
  if (phones.length === 0) {
    const w = findPhrase(tokens, PHONE_WORDS);
    if (w) {
      const run: number[] = [];
      for (let k = w.end; k < tokens.length && /^\d+$/.test(tokens[k]?.text ?? ""); k++)
        run.push(k);
      const digits = run.reduce((n, k) => n + (tokens[k]?.text.length ?? 0), 0);
      if (digits >= 8 && digits <= 12) for (const k of run) junk.add(k);
    }
  }
  const nums = findNumbers(tokens).filter(
    (n) =>
      !junk.has(n.start) &&
      !overlaps(n, job?.span) &&
      !overlaps(n, undo) &&
      !phones.some((p) => overlaps(n, p)) &&
      !plates.some((p) => overlaps(n, p)) &&
      !MEASURE_UNITS.has(tokens[n.end]?.norm ?? "") &&
      n.value <= MAX_AMOUNT,
  );
  const tg = findTarget(text, tokens, ctx, job, newJob?.end ?? null, newJob !== null);
  const edit = readEdit(tokens, phones, plates, tg.remove);
  // the new value of a voice edit: ten digits, the last four of the plate, or the place's words
  const editValue = ((): string | undefined => {
    if (edit === "phone" && phones[0])
      return tokens
        .slice(phones[0].start, phones[0].end)
        .map((t) => t.norm)
        .join("")
        .slice(-10);
    if (edit === "plate" && plates[0])
      return tokens
        .slice(plates[0].start, plates[0].end)
        .map((t) => t.norm)
        .join("")
        .slice(-4);
    if (edit === "place") {
      if (tg.target.place_said) return tg.target.place_said;
      // "jagah Rohini hai": the words after the place word, up to "hai"
      const at = tokens.findIndex((_, i) => matchAt(tokens, i, PLACE_WORDS) > 0);
      if (at >= 0) {
        const words: string[] = [];
        for (let i = at + matchAt(tokens, at, PLACE_WORDS); i < tokens.length; i++) {
          const w = tokens[i]?.norm ?? "";
          if (
            [
              "hai",
              "hain",
              "है",
              "हैं",
              "ho",
              "kar",
              "do",
              "mein",
              "me",
              "par",
              "side",
              "ke",
              "में",
              "पर",
            ].includes(w)
          )
            break;
          words.push(tokens[i]?.text ?? "");
        }
        return words.join(" ").trim() || undefined;
      }
    }
    return undefined;
  })();
  const st = readStatus(tokens, tg.labelEnds);
  const startsNahi = matchAt(tokens, 0, CORRECTION_START) > 0;
  // A cost is never the price: it leaves the numbers before the amounts are picked. A correction has none.
  // Several tasks with their own costs, prices and a total: read as a whole, or held when they cannot be told apart.
  // "labour 500, parts 300, received 1000": labour said bare is a cost when a separate amount is also said; alone, or
  // as "labour charge 500" / "meri mazdoori 500", it is the income. A cost reads as "parts" to every reader below.
  if (!startsNahi) {
    const mine = new Set(["meri", "mera", "my", "मेरी", "मेरा"]);
    const lab = nums.filter(
      (n) =>
        matchAt(tokens, n.start - 1, LABOUR) === 1 &&
        !mine.has(tokens[n.start - 2]?.norm ?? "") &&
        // a pending or received word after the number says the labour is money due or paid
        !(
          tokens[n.end]?.clause === tokens[n.start]?.clause &&
          (matchAt(tokens, n.end, PENDING) > 0 || matchAt(tokens, n.end, RECEIVED) > 0)
        ),
    );
    if (lab.length > 0) {
      const rest = nums.filter((n) => !lab.includes(n));
      // a separate amount said as charged, billed, total, received or pending: a price alone ("pipe 200") is not one
      const stated = (n: Num) => {
        const k = n.end + matchAt(tokens, n.end, CURRENCY);
        const near = (i: number, list: readonly Phrase[]) =>
          matchAt(tokens, i, list) > 0 && tokens[i]?.clause === tokens[n.start]?.clause;
        return (
          matchAt(tokens, n.start - 1, TOTAL_WORDS) === 1 ||
          matchAt(tokens, n.start - 1, STATED_BEFORE) === 1 ||
          matchAt(tokens, n.start - 1, PENDING) === 1 ||
          near(k, RECEIVED) ||
          near(k, PENDING) ||
          near(k, TOOK)
        );
      };
      // every other price must be stated: "clutch 3500, labour 500, total 4000" has labour inside the total, not a cost
      const loose = rest.filter(
        (n) =>
          mayBeMoney(tokens, n, ctx, { newJob: newJob !== null, labelEnds: tg.labelEnds }) &&
          !readCosts(tokens, rest, tg.remove).some((c) => c.num === n),
      );
      const priceds = loose.length > 0 && loose.every(stated) ? loose : [];
      if (priceds.length > 0)
        for (const n of lab)
          tokens[n.start - 1] = { ...(tokens[n.start - 1] as Tok), text: "parts", norm: "parts" };
    }
  }
  // "cost 300", "kharcha 300", "material 300" starting a clause: the parts cost, said bare (mid-clause "TV cost 100" is an item)
  if (!startsNahi)
    for (const n of nums) {
      const w = tokens[n.start - 1];
      if (
        w &&
        ["cost", "कॉस्ट", "kharcha", "kharch", "खर्चा", "खर्च"].includes(w.norm) &&
        tokens[n.start - 2]?.clause !== w.clause &&
        // "cost 800 kar do" alone is the older set-the-cost reading; beside other money or words it is a cost
        (n.start - 1 > 0 || nums.some((x) => x !== n && x.value >= 50))
      )
        tokens[n.start - 1] = { ...w, text: "parts", norm: "parts" };
    }
  let multi = startsNahi ? null : readTasks(tokens, nums, tg.remove);
  let costs = multi ? multi.costs : startsNahi ? [] : readCosts(tokens, nums, tg.remove);
  const loss = startsNahi || multi ? undefined : readLoss(tokens, nums);
  const pricedAll = multi
    ? multi.priced
    : nums.filter((n) => !costs.some((c) => c.num === n) && n !== loss);
  // "fan 500, advance 300": "advance" before a number belongs to that number (the money already received), never
  // to the number before it
  // "1500 rupaye, 500 advance liya tha, baaki 1000": with the bill and the due also said, "advance" after its number
  // marks that number as the money received, and the bill and the due make the split
  const advBefore = pricedAll.find((n) => ADVANCE_WORDS.has(tokens[n.start - 1]?.norm ?? ""));
  // "600 advance mile", "got 2300 as advance": the word after the number (or its rupees), in its clause
  const advWordAfter = (n: Num) => {
    let k = n.end + matchAt(tokens, n.end, CURRENCY);
    if (["as", "in"].includes(tokens[k]?.norm ?? "")) k++;
    return ADVANCE_WORDS.has(tokens[k]?.norm ?? "") && tokens[k]?.clause === tokens[n.start]?.clause
      ? k
      : -1;
  };
  const advAfter = advBefore ? undefined : pricedAll.find((n) => advWordAfter(n) >= 0);
  const advAt = advBefore ?? advAfter;
  const advWord = advBefore ? advBefore.start - 1 : advAfter ? advWordAfter(advAfter) : -1;
  const stolen = new Set<number>(advAt ? [advWord] : []);
  const priced = pricedAll.filter((n) => n !== advAt);
  // "1200 nahi 1500", "1200, nahi nahi, 1500", "1200 matlab 1500", "1200 sorry 1500": the number after a change of
  // mind that stands between two numbers is the right one
  let gapOf = 0;
  let swapNahi = false;
  const swapped = priced.find((n, k) => {
    const b = priced[k + 1];
    if (b === undefined) return false;
    let g = 0;
    let said = false;
    let nahi = false;
    // "1200 rupaye, matlab 1500": the rupee word of the first number is not a gap
    for (let i = n.end + matchAt(tokens, n.end, CURRENCY); i < b.start; i++) {
      const w = tokens[i]?.norm ?? "";
      if (!MIND_FILLER.has(w)) return false;
      if (MIND_WORD.has(w)) said = true;
      if (NAHI_WORDS.has(w)) nahi = true;
      g++;
    }
    // Only "nahi" may swap any two numbers. The other words ("matlab", "sorry", "wait") swap only two amounts that look
    // like money, so "500, ruko 3 din" and "2 matlab 3 tyre" keep their first number.
    const moneyLike = (x: Num) => x.hasCurrencyMark || x.value >= 50;
    const timeAfter = TIME_UNITS.has(tokens[b.end]?.norm ?? "");
    if (!nahi && (!moneyLike(n) || !moneyLike(b) || timeAfter)) return false;
    gapOf = g;
    swapNahi = nahi;
    return said && g > 0;
  });
  // "bill 3000 tha, galti se 2400 likha": the amount written by mistake, and the one it should have been
  const mistaken = tokens.some((t) => MISTAKE_WORDS.has(t.norm))
    ? priced.find((n) => WROTE_WORDS.has(tokens[n.end]?.norm ?? ""))
    : undefined;
  const others = mistaken ? priced.filter((n) => n !== mistaken && n.value >= 50) : [];
  // "amount 1500 kar do", "total 2000 rakho": the bill is set to the number after the noun
  const setTo = priced.find(
    (n) =>
      (EDIT_NOUNS.has(tokens[n.start - 1]?.norm ?? "") &&
        matchAt(tokens, n.end + matchAt(tokens, n.end, CURRENCY), SET_TO) > 0) ||
      // "change amount to 700", "set amount 700"
      (EDIT_NOUNS.has(tokens[n.start - 2]?.norm ?? "") &&
        ["to", "ko", "को"].includes(tokens[n.start - 1]?.norm ?? "")) ||
      (EDIT_NOUNS.has(tokens[n.start - 1]?.norm ?? "") &&
        ["set", "change", "make", "update"].includes(tokens[n.start - 2]?.norm ?? "")),
  );
  const fixRight = others.length === 1 ? others[0] : setTo;
  const right = swapped ? priced[priced.indexOf(swapped) + 1] : fixRight;
  // starts with nahi or galat and carries a value: a number, or a status word
  const correction =
    (startsNahi && (priced.length > 0 || st.idx.size > 0)) ||
    (right !== undefined && swapNahi) ||
    fixRight !== undefined;
  const selfFixed = correction && !startsNahi && fixRight === undefined && swapNahi;
  const picked = multi
    ? multi.priced
    : right
      ? [right]
      : pickAmounts(tokens, priced, ctx, {
          correction,
          newJob: newJob !== null,
          labelEnds: tg.labelEnds,
          stolen,
        });
  // "advance 300 liya", no bill said: the advance alone is the amount, received (a payment note)
  const advanceOnly = advAt !== undefined && picked.length === 0 && !correction;
  const spoken = advanceOnly ? [advAt] : picked;
  const ledger = readLedger(tokens, spoken);
  let amounts = ledger ? ledger.amounts : spoken;
  let pay = advanceOnly
    ? {
        payment: "received" as const,
        at: { start: advAt.end, end: advAt.end },
        context: [] as number[],
      }
    : readPayment(tokens, spoken);
  let split = ledger ? ledger.split : readSplit(tokens, amounts);
  // "barah sau, aadhe mile", "two thousand, half paid": half of the one amount said came in
  const half = amounts.length === 1 && split === null ? findPhrase(tokens, HALF_PAID) : null;
  if (half && amounts[0]) {
    const paid = Math.floor(amounts[0].value / 2);
    split = { paid, due: amounts[0].value - paid };
    pay = null;
  }
  // "100 kam kiye", or "bill 1000 tha, 100 kam kiye": the last amount, when the discount words follow it
  // "100 kam kiye, bill 900 tha" too: the amount the discount words follow, wherever it stands
  const discountAmount =
    amounts.length <= 2
      ? amounts.find(
          (n) =>
            // the words after the number, in its own clause: "bill 3000, discount 500" keeps 3000 a bill
            (matchAt(
              tokens,
              discountAt(tokens, n.end + matchAt(tokens, n.end, CURRENCY)),
              DISCOUNT,
            ) > 0 &&
              tokens[n.end]?.clause === tokens[n.start]?.clause) ||
            // "discount 500", "rebate 200": the noun before the number
            DISCOUNT_NOUNS.has(tokens[n.start - 1]?.norm ?? "") ||
            // "a discount of 300"
            (tokens[n.start - 1]?.norm === "of" &&
              DISCOUNT_NOUNS.has(tokens[n.start - 2]?.norm ?? "")),
        )
      : undefined;
  const discount = discountAmount ? discountAmount.value : null;
  // What each amount is, from the words beside it (roles.ts): used when every amount has one and they add up.
  // the costs their phrases say ("parts cost me 1950"); the multi-task reader also takes a bare amount for a cost, which
  // the roles weigh themselves ("fixed geyser for 1400, brake for 3600, charged 5000": prices that make the bill)
  const roleCosts = multi ? readCosts(tokens, nums, tg.remove) : costs;
  let roles =
    !correction &&
    !newJob &&
    // several tasks the multi-task reader holds stay held (multitask.test.ts), unless the money says itself twice over
    discountAmount === undefined &&
    loss === undefined &&
    mistaken === undefined &&
    setTo === undefined
      ? readRoles(
          tokens,
          nums.filter(
            (n) =>
              mayBeMoney(tokens, n, ctx, { newJob: false, labelEnds: tg.labelEnds }) &&
              !roleCosts.some((c) => c.num === n) &&
              !(swapped && right && n === swapped),
          ),
          tg.remove,
          tokens.some((t) => PAYER.has(t.norm)),
        )
      : null;
  // Held tasks are read only when the money cannot be taken two ways: prices with the bill they add up to, money taken
  // with no other bill, an advance, or a payment with what is still due. "TV ke 1000" beside costs with no bill, or
  // "charge him 2000, paid 1000 cash" (paid by whom: the customer, or the speaker for parts?), stay held.
  if (
    roles &&
    multi?.hold &&
    // prices with no bill: read only beside one cost of the whole job, never "for" prices ("fan for 400" may be a cost)
    // bare "lage" costs beside tasks need the bill or the money taken said ("fan ke 500 lage, TV ke 1000" is held)
    ((roles.spent.length > 0 && roles.billNum === null && roles.paidSaid === 0) ||
      (roles.priceNums.length > 1 &&
        roles.billNum === null &&
        (roles.priceByFor || roleCosts.length > 1) &&
        // money taken that is just their sum says they are prices
        !(roles.paidSaid > 0 && !roles.paidPlain && roles.paid === roles.bill)) ||
      (roles.paidPlain && roles.billNum !== null && roles.dueSaid === 0))
  )
    roles = null;
  // tasks each priced with their parts, then the money received (multitask.ts): the sums are read, not guessed
  const perTaskPaid = multi && !multi.hold && multi.items && multi.paid !== undefined;
  if (perTaskPaid) roles = null;
  if (roles) {
    // the multi-task reader's costs when they are the same ones (their item words stay work); else the phrases' costs,
    // with the thing they name left in the work text ("fixed his fan costed me 400": "fixed his fan")
    const said = [...roleCosts, ...roles.spent].sort((a, b) => a.num.start - b.num.start);
    const multiSame =
      multi !== null &&
      !multi.hold &&
      multi.costs.length === said.length &&
      multi.costs.every((c) => said.some((x) => x.num === c.num));
    costs =
      multiSame && multi
        ? multi.costs
        : said.map((c) => {
            // a clause of only the thing and its cost ("MCB 180 ka aaya") is not work
            if (tokens[c.span.start - 1]?.clause !== tokens[c.span.start]?.clause) return c;
            let at = c.span.start;
            while (
              at < c.num.start &&
              ![COST_LEAD, COST_SET, COST_BEFORE, SPENT_LEAD].some(
                (l) => matchAt(tokens, at, l) > 0,
              )
            )
              at++;
            return { ...c, span: { start: at, end: c.span.end } };
          });
    // the multi-task reader's cost items stand only when the costs are the same ones
    const same = (a: Num[], b: Num[]) => a.length === b.length && a.every((x) => b.includes(x));
    if (
      multi?.hold ||
      (multi &&
        !same(
          multi.costs.map((c) => c.num),
          costs.map((c) => c.num),
        ))
    )
      multi = null;
    amounts = roles.order;
    // "1200 total, abhi 1200 UPI se mile": the bill and the money paid both said; kept as paid now in full
    const both = roles.billNum !== null && roles.order.length > 1;
    const part =
      roles.paid !== null &&
      roles.bill !== null &&
      (roles.paid < roles.bill || (both && roles.priceNums.length === 0));
    split = part
      ? { paid: roles.paid as number, due: (roles.bill as number) - (roles.paid as number) }
      : half // "3000 ka kaam kiya, aadha mila": the roles name no payment, the half stands
        ? split
        : null;
    // a part payment keeps the older readers' payment word for the checks (saidFacts); parse() clears it with the split
    if (!part && roles.paid !== null)
      pay = {
        payment: "received",
        at: pay?.at ?? { start: 0, end: 0 },
        context: pay?.context ?? [],
      };
  }
  // Three or more amounts, every one told by the words beside it and adding up: that reading stands (multitask.ts).
  const sums =
    !correction &&
    !newJob &&
    discountAmount === undefined &&
    loss === undefined &&
    mistaken === undefined &&
    setTo === undefined
      ? readAmounts(
          tokens,
          nums.filter((n) =>
            mayBeMoney(tokens, n, ctx, { newJob: false, labelEnds: tg.labelEnds }),
          ),
          tg.remove,
        )
      : null;
  // beside a task reading the multi-task reader trusts, this one stands when money was received or a number retracted:
  // that is what the multi-task reader cannot place
  if (sums && !perTaskPaid && (!multi || multi.hold || sums.paid !== null || sums.retracted)) {
    multi = sums.multi;
    costs = sums.multi.costs;
    roles = null;
    // the checks hold a model's split to the numbers the rules find: the bill first, then the money paid and the due
    amounts = sums.said;
    const total = sums.bill?.value ?? 0;
    split =
      sums.paid !== null && sums.paid > 0 && sums.paid < total
        ? { paid: sums.paid, due: total - sums.paid }
        : null;
    // no money said: the older reading of "he paid", "payment pending" stands
    if (sums.paid !== null && sums.paid > 0)
      pay =
        sums.bill && sums.paid === total
          ? pay?.payment === "received"
            ? pay
            : {
                payment: "received" as const,
                at: { start: sums.bill.end, end: sums.bill.end },
                context: [] as number[],
              }
          : null;
  }
  if (perTaskPaid && multi?.items && multi.paid !== undefined) {
    const bill = multi.items.reduce((n, x) => n + x.amount, 0);
    amounts = multi.priced;
    costs = multi.costs;
    split = multi.paid < bill ? { paid: multi.paid, due: bill - multi.paid } : null;
    pay =
      multi.paid === bill
        ? { payment: "received" as const, at: { start: 0, end: 0 }, context: [] as number[] }
        : null;
  }
  // "baaki 800", "pending 800": the one amount said after its pending word is money owed, never paid by default
  const only = amounts[0];
  if (
    pay === null &&
    split === null &&
    amounts.length === 1 &&
    only &&
    matchAt(tokens, only.start - 1, PENDING) === 1 &&
    tokens[only.start - 1]?.clause === tokens[only.start]?.clause
  )
    pay = {
      payment: "pending" as const,
      at: { start: only.start - 1, end: only.start },
      context: [] as number[],
    };
  // "geyser theek kiya, 1500, abhi baaki hai": the one amount with a pending word anywhere and no received word
  if (
    pay === null &&
    split === null &&
    amounts.length === 1 &&
    !tokens.some((_, i) => matchAt(tokens, i, RECEIVED) > 0)
  ) {
    const at = tokens.findIndex((_, i) => matchAt(tokens, i, PENDING) > 0);
    if (at >= 0) {
      let start = at;
      let end = at + matchAt(tokens, at, PENDING);
      // the filler words of the cue go with it ("abhi", "hai")
      if (["abhi", "ab", "अभी"].includes(tokens[start - 1]?.norm ?? "")) start--;
      if (["hai", "hain", "है", "हैं"].includes(tokens[end]?.norm ?? "")) end++;
      pay = { payment: "pending" as const, at: { start, end }, context: [] as number[] };
    }
  }
  const visit = readVisitTime(tokens);
  let due = readDue(tokens);
  // "kal subah 10 baje": the day before the clock time is the visit's day
  const dayBefore = visit ? matchAt(tokens, visit.span.start - 1, DUE_DAYS) : 0;
  if (!due && visit && dayBefore === 1)
    due = {
      span: { start: visit.span.start - 1, end: visit.span.start },
      due: DUE_VALUE.get(tokens[visit.span.start - 1]?.norm ?? "") ?? "",
    };
  const who = readAssignee(tokens, ctx);

  // Text: from each clause remove what names the job, the amount with its money word, a payment
  // word that counted, a due phrase, an assignee phrase and the new-job words.
  const remove = new Set(tg.remove);
  const drop = (s: Span | null | undefined) => {
    for (let i = s?.start ?? 0; i < (s?.end ?? 0); i++) remove.add(i);
  };
  if (swapped && right) {
    drop(swapped);
    drop({ start: swapped.end, end: swapped.end + gapOf });
  }
  if (advAt) {
    drop(advAt);
    drop({ start: advWord, end: advWord + 1 });
    if (advanceOnly && ADVANCE_DONE.has(tokens[advAt.end]?.norm ?? ""))
      drop({ start: advAt.end, end: advAt.end + 1 });
    // "600 advance mile", "took 900 advance": the words that say it was received
    for (const at of [advWord + 1, advAt.start - 1])
      if (
        ADVANCE_DONE.has(tokens[at]?.norm ?? "") ||
        matchAt(tokens, at, TOOK) === 1 ||
        ["got", "received"].includes(tokens[at]?.norm ?? "")
      )
        drop({ start: at, end: at + 1 });
    if (advWord > advAt.end) drop({ start: advAt.end, end: advWord });
  }
  const payer = tokens.some((t) => PAYER.has(t.norm));
  // "charged 1200", "I will charge him 2000", "2800 charge kiya": the words that say the amount go with it, in an update
  for (const n of [...amounts, ...(swapped && right ? [swapped] : [])])
    if (!correction || selfFixed) for (const i of sayingOf(tokens, n, payer)) remove.add(i);
  for (const n of amounts) {
    drop(n);
    drop({ start: n.end, end: n.end + matchAt(tokens, n.end, MONEY_WORDS) });
    if (matchAt(tokens, n.start - 1, PENDING) === 1) drop({ start: n.start - 1, end: n.start });
    // "liye 1000", "mile 500": the received word said before its amount is not work ("ke liye 500" is "for")
    for (let k = 1; k <= 3; k++)
      if (
        matchAt(tokens, n.start - k, RECEIVED) === k &&
        !(
          LIYE.has(tokens[n.start - k]?.norm ?? "") &&
          ["ke", "के"].includes(tokens[n.start - k - 1]?.norm ?? "")
        )
      )
        drop({ start: n.start - k, end: n.start });
    // "1000 abhi diye", "200 baaki": a split's received and pending words are not work
    if (split) {
      const after = n.end + matchAt(tokens, n.end, CURRENCY);
      drop({
        start: after,
        end: after + Math.max(matchAt(tokens, after, RECEIVED), matchAt(tokens, after, PENDING)),
      });
    }
  }
  // how it was paid is dropped only beside the money it belongs to
  const nearMoney = (i: number) =>
    amounts.some((n) => i >= n.start - 3 && i <= n.end + 3) ||
    (pay !== null && i >= pay.at.start - 3 && i <= pay.at.end + 3);
  if (pay) {
    drop(pay.at);
    for (const i of pay.context) drop({ start: i, end: i + 1 });
    // "and he paid", "he will pay later": who paid, and the "and" before, are not work
    let p = pay.at.start - 1;
    if (["he", "she", "they", "customer"].includes(tokens[p]?.norm ?? "")) remove.add(p--);
    if (["and", "aur", "और", "then"].includes(tokens[p]?.norm ?? "") && pay.at.end > pay.at.start)
      remove.add(p);
  }
  for (const c of costs) {
    drop(c.span);
    // "mujhe 1500 lage", "cost me": the speaker's pronoun goes with it
    if (["mujhe", "मुझे", "mera", "मेरा", "mere", "मेरे"].includes(tokens[c.span.start - 1]?.norm ?? ""))
      drop({ start: c.span.start - 1, end: c.span.start });
  }
  // "I took 3000", "3000 liya": the taking is not work, and neither are the filler words in front of it
  if (costs.length > 0)
    for (const n of amounts) {
      const after = n.end + matchAt(tokens, n.end, CURRENCY);
      drop({ start: after, end: after + matchAt(tokens, after, TOOK) });
      for (let k = 1; k <= 3; k++)
        if (matchAt(tokens, n.start - k, TOOK) === k) {
          drop({ start: n.start - k, end: n.start });
          const lead = tokens[n.start - k - 1]?.norm ?? "";
          if (["and", "aur", "और", "i", "maine", "मैंने", "he", "she"].includes(lead))
            drop({ start: n.start - k - 1, end: n.start - k });
        }
      const before = tokens[n.start - 1]?.norm ?? "";
      if (["and", "aur", "और", "maine", "मैंने"].includes(before))
        drop({ start: n.start - 1, end: n.start });
    }
  for (const i of roles?.drop ?? []) remove.add(i);
  drop(due?.span);
  drop(half);
  // "500 kam kiye", "discount 300": the discount and its words are money, not work
  if (discountAmount) {
    drop(discountAmount);
    const after = discountAmount.end + matchAt(tokens, discountAmount.end, CURRENCY);
    const at = discountAt(tokens, after);
    drop({ start: after, end: at + matchAt(tokens, at, DISCOUNT) });
    if (DISCOUNT_NOUNS.has(tokens[discountAmount.start - 1]?.norm ?? ""))
      drop({ start: discountAmount.start - 1, end: discountAmount.start });
  }
  drop(visit?.span);
  drop(who?.span);
  drop(newJob);
  // a number plate and a colour said before a vehicle are not work
  for (const pl of plates) drop(pl);
  for (let i = 0; i < tokens.length - 1; i++)
    if (
      COLOURS.has(tokens[i]?.norm ?? "") &&
      (MODELS.has(tokens[i + 1]?.norm ?? "") || plates.some((pl) => pl.start === i + 1))
    )
      remove.add(i);
  if (pay)
    for (let i = 0; i < tokens.length; i++)
      if (matchAt(tokens, i, PAY_MODE) > 0 && nearMoney(i))
        drop({ start: i, end: i + matchAt(tokens, i, PAY_MODE) });
  for (const i of multi?.drop ?? []) remove.add(i);
  // "मैं गया था और उसका TV ठीक किया जिसके ...": the trip, the pronouns and a "जिसके" whose cost has gone are not work
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i]?.norm ?? "";
    const next = tokens[i + 1]?.norm ?? "";
    if (["गया", "गई", "गए"].includes(w) && ["था", "थी", "थे"].includes(next)) {
      remove.add(i).add(i + 1);
      if (["और", "aur", "and"].includes(tokens[i + 2]?.norm ?? "")) remove.add(i + 2);
      if (["मैं", "main"].includes(tokens[i - 1]?.norm ?? "")) remove.add(i - 1);
    } else if (["उसका", "उसकी", "उनका", "उनकी", "उसे", "उन्हें", "मैं"].includes(w)) remove.add(i);
    else if (
      ["जिसके", "इसके", "जिसमें", "इसमें", "which", "jiske", "iske"].includes(w) &&
      (i === tokens.length - 1 || remove.has(i + 1))
    )
      remove.add(i);
    else if (
      ["का", "के", "की"].includes(w) &&
      remove.has(i - 1) &&
      i > 0 &&
      /\d/.test(tokens[i - 2]?.norm ?? "")
    )
      remove.add(i);
  }
  const items = correction
    ? null
    : roles
      ? roles.items
      : multi
        ? multi.items
        : readItems(tokens, amounts, remove);

  const parts: Record<"complaint" | "diagnosis" | "work_done" | "needs", string[]> = {
    complaint: [],
    diagnosis: [],
    work_done: [],
    needs: [],
  };
  for (const c of new Set(tokens.map((t) => t.clause))) {
    const rem = tokens.flatMap((t, i) => (t.clause === c && !remove.has(i) ? [i] : []));
    const toks = rem.flatMap((i) => (tokens[i] ? [tokens[i]] : []));
    if (!clauseHasContent(toks, rem, st.idx)) continue;
    // cut from the original text: a gap between neighbours stays (a hyphen), spaces collapse
    const said = toks.map((t, k) => {
      const prev = toks[k - 1];
      if (!prev) return t.text;
      const gap =
        rem[k] === (rem[k - 1] ?? -2) + 1
          ? text.slice(prev.end, t.start).replace(/\s+/g, " ")
          : " ";
      return (gap.trim() === "" ? " " : gap) + t.text;
    });
    const slot = newJob
      ? "complaint"
      : findPhrase(toks, FINDING_WORDS)
        ? "diagnosis"
        : findPhrase(toks, NEED_WORDS)
          ? "needs"
          : "work_done";
    const clean = edgeTrim(said.join(""));
    if (clean) parts[slot].push(clean);
  }
  const joined = (k: keyof typeof parts) => (parts[k].length > 0 ? parts[k].join(", ") : null);

  // A command is only a command when the sentence holds nothing else: its own words, the job's name and a polite
  // "kar do" are not content; a work word, a second amount or a payment is (Phase 1a review).
  const own = new Set<number>(remove);
  for (const list of [
    APPROVE,
    DECLINE,
    REASON_REFUSED,
    REASON_AMOUNT,
    REASON_NOT_NEEDED,
    REMOVE_JOB,
    PLACE_WORDS,
    PHONE_WORDS,
    PLATE_WORDS,
    COMMAND_WORDS,
    NEGATIONS,
    CORRECTION_START,
  ])
    tokens.forEach((_, i) => {
      for (let k = matchAt(tokens, i, list); k > 0; k--) own.add(i + k - 1);
    });
  for (const [i, t] of tokens.entries()) if (t.norm === "na" || t.norm === "ना") own.add(i);
  for (const sp of [...phones, ...plates]) for (let i = sp.start; i < sp.end; i++) own.add(i);
  const bare = ![...new Set(tokens.map((t) => t.clause))].some((c) => {
    const rem = tokens.flatMap((t, i) => (t.clause === c && !own.has(i) ? [i] : []));
    return clauseHasContent(
      rem.flatMap((i) => (tokens[i] ? [tokens[i]] : [])),
      rem,
      st.idx,
    );
  });

  let kind: Fields["amount_kind"] = null;
  const first = amounts[0];
  if (first) {
    const c = tokens[first.start]?.clause;
    // "kharcha 350 hua aur unhone 400 diye": an expense word that says a cost is not an estimate of the bill
    const inCost = (i: number) =>
      costs.some(
        (x) => (i >= x.span.start && i < x.span.end) || (i >= x.num.start - 2 && i < x.num.start),
      );
    const inClause = (list: Phrase[]) =>
      tokens.some((t, i) => t.clause === c && !inCost(i) && matchAt(tokens, i, list) > 0);
    const needNoWork = findPhrase(tokens, NEED_WORDS) !== null && parts.work_done.length === 0;
    kind =
      inClause(ESTIMATE_WORDS) || needNoWork
        ? "estimate"
        : inClause(TOTAL_WORDS)
          ? "total"
          : "charged";
  }
  return {
    tokens,
    costSet: costs.length === 1 ? costs.find((c) => "set" in c && c.set)?.num : undefined,
    newJob,
    job,
    tg,
    st,
    correction,
    // "fixed the switch, 3400 nahi, 2800 charge kiya": a change of mind inside an update, not a correction of a save
    selfFix: selfFixed,
    amounts,
    costs,
    loss,
    pay,
    due,
    visit,
    split,
    editValue,
    advance: advanceOnly ? null : (advAt?.value ?? null),
    advanceOnly,
    discount,
    who,
    edit,
    bare,
    items,
    multi,
    kind,
    text: {
      complaint: joined("complaint"),
      diagnosis: joined("diagnosis"),
      work_done: joined("work_done"),
      needs: joined("needs"),
    },
  };
}

function pickIntent(r: Read, ctx: ParseCtx): { intent: Intent; count: Understood["count_type"] } {
  const { tokens } = r;
  const has = (list: Phrase[]) => findPhrase(tokens, list) !== null;
  const whole = (list: Phrase[]) => matchAt(tokens, 0, list) === tokens.length;
  let count: Understood["count_type"] = null;
  const pick = (intent: Intent) => ({ intent, count });
  if (whole(UNDO)) return pick("undo"); // 1
  if (has(MINE_Q) && r.amounts.length === 0 && r.st.status === null) return pick("ask_mine");
  // with work said beside it: "1200 nahi, 1500 kar do" is only a correction, with a polite "kar do"
  if (r.correction && !(r.selfFix && !r.bare)) return pick("correct"); // 2
  // "parts cost 300": the job's parts cost is set to that figure, when nothing else is said
  if (r.costSet && r.amounts.length === 0 && r.st.idx.size === 0 && !r.pay && r.bare && !r.who)
    return pick("correct");
  if (r.newJob) return pick("new_job"); // 3
  // "pichhle mahine kitna kharcha hua?" is an accounts question, not a job's history: a past word with "kitna" is not history
  if (has(HISTORY) || (has(PAST_WORDS) && has(QUESTION_WORDS) && !has(COUNT_WORDS)))
    return pick("ask_history"); // 4
  if (has(TODAY_Q)) return pick("ask_today"); // 5
  // "uska status waiting parts kar do": a set-verb with a status value is an update, not a question
  if (
    has(STATUS_Q) &&
    (r.tg.known || ctx.onJobPage) &&
    r.amounts.length === 0 &&
    !(r.st.status !== null && has(COMMAND_WORDS))
  )
    return pick("ask_status");
  // A money question about a named customer, or "kitna aaya": the accounts chat answers it, not a count of jobs.
  if (has(COUNT_WORDS) && (has(EARNED_Q) || (r.tg.known && has(COUNT_BAAKI))))
    return pick("unknown");
  // "I charged 3,000, of which he paid 1,500": a sentence that says two amounts reports work, it does not ask a count
  if (has(COUNT_WORDS) && r.amounts.length < 2) {
    // "kaun se jobs ka paisa baaki hai": the jobs with money pending, not a count of open ones
    if (
      has(COUNT_BAAKI) &&
      tokens.some((t) => ["paisa", "paise", "पैसा", "पैसे"].includes(t.norm)) &&
      countType(tokens) !== "awaiting_ok" &&
      countType(tokens) !== "overdue" &&
      countType(tokens) !== "waiting_parts" &&
      r.amounts.length === 0 &&
      !r.tg.known
    ) {
      count = "payment_pending";
      return pick("ask_count");
    }
    // 6: with no pair that fits there is nothing to count, and row 7 answers
    count = countType(tokens);
    if (count) return pick("ask_count");
  }
  if (has(QUESTION_WORDS)) return pick("unknown"); // 7
  if (has(PAYMENT_PENDING_Q) && r.amounts.length === 0 && !r.tg.known) {
    count = "payment_pending"; // 8
    return pick("ask_count");
  }
  // Commands that act on the job are read before work, so that their words never become work. A command is only a
  // command when the sentence holds nothing else (no work, payment, status or second amount): then the whole
  // sentence is read as it always was, and nothing the speaker said is lost (Phase 1a review).
  const clean =
    r.st.idx.size === 0 &&
    r.costs.length === 0 &&
    !r.pay &&
    !has(NEED_WORDS) &&
    !has(FINDING_WORDS);
  const plain = clean && r.amounts.length === 0;
  const negated = tokens.some((_, i) => matchAt(tokens, i, NEGATIONS) > 0);
  if (has(REMOVE_JOB) && plain && r.bare && !negated) return pick("remove_job");
  // "job 141 hata do": a job number said with the words of an undo
  if (has(UNDO) && findJob(tokens) !== null && r.amounts.length === 0 && !negated)
    return pick("remove_job");
  // "Joshi ji ka hata do": a customer's name, then the words of an undo, and nothing else
  const undoAt = tokens.findIndex((_, i) => matchAt(tokens, i, UNDO) > 0);
  const KA = ["ka", "ki", "ke", "का", "की", "के"];
  const WORK_NOUN = ["kaam", "job", "entry", "काम", "जॉब"];
  const before = tokens[undoAt - 1]?.norm ?? "";
  const nameThenCommand =
    KA.includes(before) ||
    (WORK_NOUN.includes(before) && KA.includes(tokens[undoAt - 2]?.norm ?? ""));
  if (undoAt >= 2 && plain && !negated && tokens.length <= 7 && nameThenCommand) {
    // "Malhotra ji ka kaam undo" takes back the last change; "hata do" removes the customer's job
    return pick(["undo", "अनडू"].includes(tokens[undoAt]?.norm ?? "") ? "undo" : "remove_job");
  }
  if (clean && r.amounts.length <= 1 && r.bare && readDecision(tokens)) return pick("decide");
  // A place is said in one clause: another clause is work, which an edit would lose.
  const oneClause = tokens.every((t) => t.clause === tokens[0]?.clause);
  if (r.edit && plain && (r.edit === "place" ? oneClause : r.bare)) return pick("edit_field");
  const noText = Object.values(r.text).every((v) => v === null);
  if ((r.who || r.due) && plain && noText) return pick("schedule");
  const nameThen = findPhrase(tokens, CONFIRM_NAME);
  if (whole(CONFIRM_ALL) || (nameThen && nameThen.start > 0 && nameThen.end === tokens.length))
    return pick("confirm_jobs"); // 9
  const update =
    r.st.idx.size > 0 ||
    r.amounts.length > 0 ||
    r.costs.length > 0 ||
    r.multi?.hold === true ||
    has(NEED_WORDS) ||
    has(FINDING_WORDS) ||
    r.tg.known ||
    ctx.onJobPage;
  return pick(update ? "update_job" : "unknown"); // 10, 11
}

// A refund is not built: saved as a charge it would raise the bill, so it is not understood and nothing is saved.
const REFUND =
  /\brefund\b|\b(?:wapas|vapas|waapas)\s+(?:kiye|kiya|kar|diye|diya|de)\b|रिफंड|वापस\s+(?:किए|किया|कर|दिए|दिया|दे)/i;

// Chrome hears "स्विच के साठ लगे" (60) as "के साथ लगे" (with): in that frame it is the number.
const SAATH_LAGE = /(के|ke)\s+(साथ|saath)\s+(?=(लगे|लगा|लगी|lage|laga|lagi)(?![\p{L}]))/giu;

// Chrome sometimes writes "1500 mile" as 15000: money received is more than the bill said beside it by one zero.
const BILL_SAID = /(?<![\d,.])(\d[\d,]*)\s*(?:ka|का)\s*(?:bill|बिल|total|टोटल)/iu;
const SLIP =
  /(?<![\d.,])(\d{4,6})(\s*(?:rupaye|rupees|रुपये)?\s*(?:mile|mila|मिले|मिला|liye|लिए|diye|दिए))(?![\p{L}])/giu;

/**
 * What Chrome writes wrongly, set right once, at the door: every later step (the rules, the model's checks, the stored
 * words) then reads the same text. Idempotent.
 */
export function normHeard(input: string): string {
  const text = input
    .replace(SAATH_LAGE, "$1 60 ")
    .replace(/\bbil\b/gi, "bill") // "bil": a speech-service slip
    // "XUV 700", "i 20", "एक्सयूवी 700": a model's digits are part of its name, not money
    .replace(
      /(?<![\p{L}\p{N}])(xuv|एक्सयूवी)\s+(300|500|700)(?!\d)/giu,
      (_m, a: string, n: string) => `${/^xuv$/i.test(a) ? a : "XUV"}${n}`,
    )
    .replace(/(?<![\p{L}\p{N}])i\s+(10|20)(?![\d,.])/giu, "i$1");
  return (
    text
      .replace(SLIP, (all, n: string, rest: string) => {
        const bill = Number((text.match(BILL_SAID)?.[1] ?? "0").replaceAll(",", ""));
        const got = Number(n);
        return bill > 0 && got > bill && got % 10 === 0 && got / 10 >= 100 && got / 10 <= bill
          ? `${got / 10}${rest}`
          : all;
      })
      .replace(/(\d{1,2})\.(\d{3})(?!\d)/g, "$1$2")
      .replace(/काबिल/g, "का बिल")
      // "billed 2000" says the bill like "bill 2000" does, to every reader
      .replace(/(?<![\p{L}\p{N}])billed(?![\p{L}\p{N}])/giu, "bill")
  );
}

// "parts 800 nahi 600 the", "the parts were 600, not 800": the parts cost is set to the figure meant, like "parts cost 600"
const COST_FROM_TO = [
  /\b(parts?|saman|samaan|saaman|material|kharcha)(?:\s+(?:ke|ka|ki))?\s+\d+\s*(?:rs|rupaye|rupees)?\s*,?\s*(?:nahi|nhi|nahin)\s*,?\s*(\d+)/i,
  /\b(parts?|material)\s+(?:were|was|cost|is)\s+(\d+)\s*(?:rs|rupees)?\s*,?\s*not\s+\d+/i,
  /\b(parts?|saman|samaan|saaman|material)(?:\s+(?:ke|ka|ki))?\s+(\d+)\s+(?:the|tha|thi)\b/i,
];
export function parse(text: string, ctx: ParseCtx): Understood {
  text = inNahiOrder(normHeard(text));
  for (const re of COST_FROM_TO) text = text.replace(re, "$1 cost $2");
  const r = read(text, ctx);
  if (r.tokens.length === 0) return emptyUnderstood("unknown");
  if (REFUND.test(text) && /\d|[०-९]/.test(text)) return emptyUnderstood("unknown");
  const { intent: resolved, count } = pickIntent(r, ctx);
  const u = emptyUnderstood(resolved);
  u.count_type = count;
  const targeted: Intent[] = [
    "ask_history",
    "ask_status",
    "ask_mine",
    "confirm_jobs",
    "correct",
    "update_job",
    "new_job",
    "schedule",
    "decide",
    "remove_job",
    "edit_field",
  ];
  if (targeted.includes(resolved)) u.target = r.tg.target;
  if (resolved === "schedule") {
    u.fields.due = r.due?.due ?? null;
    u.fields.assignee_said = r.who?.name ?? null;
  }
  if (resolved === "edit_field") {
    u.edit = r.edit ?? undefined;
    u.edit_value = r.editValue;
  }
  // A decision keeps the update's reading too: from anyone but the manager it is an update (pipeline).
  if (resolved === "decide") u.decision = readDecision(r.tokens);
  if (
    resolved === "update_job" ||
    resolved === "new_job" ||
    resolved === "correct" ||
    resolved === "decide"
  ) {
    const f = u.fields;
    const first = r.amounts[0];
    f.amount = first?.value ?? null;
    f.amount_kind = first ? r.kind : null;
    f.payment = r.pay?.payment ?? null;
    // "bache 1500 de diye" / "remaining 1500 paid": the amount is the balance payment, not a new bill.
    // This is especially important on an open job page: the existing bill supplies the context and only paid_now
    // should be applied. Keep the item words after the payment (for example "MCB ke") out of the money meaning.
    const dueBeforeAmount =
      first !== undefined &&
      r.tokens.some(
        (_, i) =>
          i < first.start &&
          (matchAt(r.tokens, i, PENDING) > 0 ||
            ["bache", "बचे", "remaining", "बाकी", "बचा"].includes(r.tokens[i]?.norm ?? "")),
      );
    const paymentAfterAmount =
      first !== undefined &&
      r.pay?.payment === "received" &&
      (r.pay.at.start >= first.end || r.pay.at.end > first.start);
    if (
      first &&
      r.amounts.length === 1 &&
      dueBeforeAmount &&
      paymentAfterAmount &&
      (resolved === "update_job" || resolved === "decide")
    ) {
      u.paid_now = first.value;
      f.amount = null;
      f.amount_kind = null;
      f.payment = null;
    }
    // "it cost me 1500, I took 3000": what the work cost, and the one amount taken for it, is in hand
    if (
      f.payment === null &&
      r.costs.length > 0 &&
      first &&
      r.amounts.length === 1 &&
      r.tokens.some(
        (_, i) => i >= first.start - 3 && i <= first.end + 3 && matchAt(r.tokens, i, TOOK) > 0,
      )
    )
      f.payment = "received";
    f.status = statusOf(r);
    if (resolved === "correct") {
      if (first) u.correct = { field: "amount", value: first.value };
      else if (r.costSet) u.correct = { field: "parts_cost", value: r.costSet.value };
      else if (f.status) u.correct = { field: "status", value: f.status };
    } else {
      Object.assign(f, r.text, { due: r.due?.due ?? null, assignee_said: r.who?.name ?? null });
      // In an open-job payment such as "bache 1500 de diye MCB ke", words after the payment can be a reference
      // to the existing item, not new work. Keep this as a payment-only update so the bill is not raised.
      if (u.paid_now !== undefined && f.amount === null && dueBeforeAmount && paymentAfterAmount) {
        f.work_done = null;
        f.diagnosis = null;
        f.needs = null;
        f.payment = null;
      }
      if (resolved === "update_job" || resolved === "decide" || resolved === "new_job" || r.multi)
        f.parts_cost = r.costs.length > 0 ? r.costs.reduce((n, c) => n + c.num.value, 0) : null;
      // several tasks said, their amounts not to be told apart: nothing is totalled, the speaker is asked
      if (r.multi?.hold) u.amount_unclear = true;
      // "fan 500, light 300, TV 1200 cost me": each thing with what it cost, when there are several
      if ((resolved === "update_job" || resolved === "new_job") && r.loss) u.loss = r.loss.value;
      if (
        r.multi &&
        (r.multi.costItems.length > 1 || (r.multi.costItems.length > 0 && r.multi.items))
      )
        u.cost_items = r.multi.costItems.map((c) => ({
          ...c,
          description: edgeTrim(c.description) || c.description,
        }));
      else if ((resolved === "update_job" || resolved === "decide") && r.costs.length > 1) {
        const named = r.costs.map((c) => ({
          // "brake theek kiya, 1000 ka part laga": the task is the clause before when the cost's own has none
          description: edgeTrim(
            costName(r.tokens, c) || taskOf(r.tokens, c.num, new Set(r.tg.remove)),
          ),
          amount: c.num.value,
        }));
        if (named.every((x) => x.description !== "")) u.cost_items = named;
      }
      if (resolved === "update_job" || resolved === "new_job")
        if (r.visit) u.visit_time = r.visit.time;
      // "fan ka capacitor badla, advance 300 liya": work with an advance and no bill. The 300 is money received now, and
      // nothing is charged until a bill is said; reading it as a bill of 300 would show the job as paid in full.
      if (
        r.advanceOnly &&
        first &&
        (f.work_done || f.diagnosis || f.needs) &&
        (resolved === "update_job" || resolved === "new_job")
      ) {
        u.paid_now = first.value;
        f.amount = null;
        f.amount_kind = null;
        f.payment = null;
        f.status ??= "in_progress";
      }
      // "Tiwari ji ka kaam ho gaya, baaki 1200 kal denge": only the amount still due is said, with no other work.
      // Marked for the apply step, which knows whether the customer already owes (then it is a note, not a bill).
      if (
        resolved === "update_job" &&
        first &&
        r.amounts.length === 1 &&
        !r.split &&
        r.discount === null &&
        (matchAt(r.tokens, first.start - 1, PENDING) === 1 ||
          matchAt(r.tokens, first.end, PENDING) > 0) &&
        !f.diagnosis &&
        !f.needs &&
        (f.work_done ?? "")
          .toLowerCase()
          .split(/[\s,]+/)
          .filter((w) => w !== "")
          .every((w) => DUE_FILLER.has(w))
      )
        u.due_only = true;
      if (r.discount !== null && resolved === "update_job") {
        u.discount = r.discount;
        f.amount = null;
        f.amount_kind = null;
        f.payment = null;
      }
      if (r.split && (resolved === "update_job" || resolved === "new_job")) {
        u.paid_now = r.split.paid;
        f.amount = r.split.paid + r.split.due;
        f.amount_kind = r.kind === "total" ? "total" : "charged";
        f.payment = null;
      }
      // "fan 500, advance 300": the advance is money received now, and the bill is the amount said
      if (
        r.advance !== null &&
        f.amount !== null &&
        !r.split &&
        (resolved === "update_job" || resolved === "new_job")
      ) {
        u.paid_now = Math.min(
          r.advance,
          r.items ? r.items.reduce((n, x) => n + x.amount, 0) : f.amount,
        );
        f.payment = null;
      }
      // Priced tasks: the items are kept, and the amount is their sum
      if (
        (resolved === "update_job" || resolved === "new_job") &&
        r.items &&
        (!r.split || r.multi?.paid !== undefined) &&
        r.discount === null
      ) {
        u.items = r.items;
        f.amount = r.items.reduce((n, x) => n + x.amount, 0);
        f.amount_kind = r.kind ?? "charged";
      }
    }
  }
  return u;
}

/** Every amount the rules see, in order. The checks compare the model's amount with these. */
export function findAmounts(text: string, ctx: ParseCtx): number[] {
  return read(text, ctx).amounts.map((n) => n.value);
}

/** Every parts cost the rules see, in order. The checks hold the model's parts_cost to these. */
export function findCosts(text: string, ctx: ParseCtx): number[] {
  return read(text, ctx).costs.map((c) => c.num.value);
}

/** The status said. */
function statusOf(r: ReturnType<typeof read>): Fields["status"] {
  return r.st.status;
}

/** What the rules read as said: the checks keep a model's status, payment, kind and due only where these agree. */
export function saidFacts(
  text: string,
  ctx: ParseCtx,
): Pick<Understood["fields"], "status" | "payment" | "amount_kind" | "due"> {
  const r = read(text, ctx);
  return {
    // an advance taken ("2000 advance mila") says the job is under way when no other status was said
    status: statusOf(r) ?? (r.advanceOnly ? "in_progress" : null),
    payment: r.pay?.payment ?? null,
    amount_kind: r.amounts[0] ? r.kind : null,
    due: r.due?.due ?? null,
  };
}

/** The job number said ("job 141"), or null. The checks hold the model's job number to it. */
export function jobNumberSaid(text: string): number | null {
  return findJob(tokenize(text).tokens)?.number ?? null;
}
