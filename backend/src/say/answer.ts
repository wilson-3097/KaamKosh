// A spoken answer to the session's open question (design 6.4, P1 item 7), by rules only. The whole sentence must
// be the answer: a new sentence that only mentions a choice's name is not one, so it is never lost to the old one.
import type { Card, SayScreen } from "@kaamkosh/shared/types";
import {
  CONNECTORS,
  HONORIFICS,
  LEFTOVER_WORDS,
  matchAt,
  NAHI_ALONE,
  NO,
  type Phrase,
  POSITION,
  phrases,
  YES,
} from "./lexicon.ts";
import { sameLoose, sameStrict } from "./names.ts";
import { type Tok, tokenize } from "./numbers.ts";

/** What the session keeps of a question card: the sentence that caused it, and how to recognise each choice. */
export type OpenQuestion = {
  at: string;
  text: string;
  /** The sentence's Hindi side, for reply 30. */
  text_hi: string;
  screen: SayScreen;
  job_id: number | null;
  /** "Naya job banaoon?" or "Usi mein jodoon?": a yes takes the first choice. Else "which?". */
  yes_no: boolean;
  /** The money question (amountSense.ts): a yes runs the sentence again as it was said, on its own job or none. */
  confirm?: boolean;
  choices: {
    job_id?: number;
    create?: boolean;
    number?: number;
    names: string[]; // customer and vehicle, each in both scripts
    plate: string | null;
    /** A choice with its own words ("set", "jodo"): said as the whole answer it runs `text` on its job. */
    says?: string[];
    text?: string;
  }[];
};

export type Answer =
  | { job_id: number; text?: string }
  | { create: true; text?: string }
  | "yes"
  | "no";

type Choice = Extract<Card, { kind: "question" }>["choices"][number];
export function questionOf(
  choices: Choice[],
  sentence: Pick<OpenQuestion, "text" | "text_hi" | "screen" | "job_id">,
  at: Date,
): OpenQuestion {
  return {
    at: at.toISOString(),
    ...sentence,
    // "Naya job banaoon?" and "Add to it?" (one job or none, and a New job) are answered by a yes; several jobs and a New job is "which?"
    yes_no: choices.some((c) => c.create) && choices.filter((c) => !c.create).length <= 1,
    choices: choices.map((c) => ({
      ...(c.job_id !== undefined && { job_id: c.job_id }),
      ...(c.create && { create: true }),
      ...(c.job && { number: c.job.number }),
      names: [c.job?.customer, c.job?.customer_hi, c.job?.vehicle, c.job?.vehicle_hi].filter(
        (x): x is string => !!x,
      ),
      plate: c.job?.plate_last4 ?? null,
      ...((c.says || c.create) && { ...(c.says && { says: c.says }), text: c.text }),
    })),
  };
}

const FILLER: Phrase[][] = [
  CONNECTORS,
  HONORIFICS,
  LEFTOVER_WORDS,
  phrases("job, wala, wali, wale, number", "जॉब, वाला, वाली, वाले, नंबर"),
];
const PLACE = ["pehla", "pehli", "doosra", "doosri", "teesra", "teesri"];
const PLACE_HI = ["पहला", "पहली", "दूसरा", "दूसरी", "तीसरा", "तीसरी"];

const pick = (c: OpenQuestion["choices"][number] | undefined): Answer | null =>
  c === undefined
    ? null
    : c.job_id !== undefined
      ? { job_id: c.job_id, ...(c.text !== undefined && c.says && { text: c.text }) }
      : { create: true, ...(c.text !== undefined && { text: c.text }) };

// "haan, set kar do": what is said around the choice's own words
const ANSWER_FILLER = new Set([
  "haan",
  "han",
  "ha",
  "ji",
  "jee",
  "please",
  "rupaye",
  "rupees",
  "rs",
  "हाँ",
  "हां",
  "जी",
]);

function describes(t: Tok, c: OpenQuestion["choices"][number]): boolean {
  if (t.norm === String(c.number) || t.norm === c.plate) return true;
  return c.names.some((name) =>
    tokenize(name).tokens.some(
      (w) =>
        w.norm === t.norm ||
        sameStrict(t.text, { name: w.text, spoken: null }) ||
        sameLoose(t.text, w.text),
    ),
  );
}

// "haan sahi hai", "theek hai, save karo", "yes, correct": a yes with words that only agree is still the yes
const AGREE = phrases(
  "sahi, sahi hai, theek, theek hai, thik hai, bilkul, correct, right, ok, okay, save, save karo, save kar do, kar do, karo, rakho, yahi, hai",
  "सही, सही है, ठीक, ठीक है, बिल्कुल, सेव, सेव करो, कर दो, करो, रखो, यही, है",
);
/** The whole sentence is a yes: a yes word ("haan") or "sahi hai" / "theek hai", with only agreeing words around it. */
export function sayingYes(text: string): boolean {
  const toks = tokenize(text).tokens;
  let yes = false;
  for (let i = 0; i < toks.length; ) {
    const y = matchAt(toks, i, YES);
    const a = matchAt(toks, i, AGREE);
    if (y === 0 && a === 0) return false;
    yes ||=
      y > 0 ||
      ["sahi", "theek", "thik", "correct", "ok", "okay", "bilkul", "सही", "ठीक", "बिल्कुल"].includes(
        toks[i]?.norm ?? "",
      );
    i += Math.max(y, a);
  }
  return yes;
}

export function answerOf(q: OpenQuestion, text: string): Answer | null {
  const toks = tokenize(text).tokens;
  if (toks.length === 0) return null;
  const whole = (list: Phrase[]) => matchAt(toks, 0, list) === toks.length;
  // "Nahi" as the whole sentence declines either kind of question. Said to "which job?" it must not go on as an undo
  // of the save made just before it.
  if (whole(NO) || whole(NAHI_ALONE)) return "no";
  if (q.confirm) return sayingYes(text) ? "yes" : null;
  if (q.yes_no) return sayingYes(text) ? pick(q.choices[0]) : null;
  // "Bill karein ya aur jodein?": the words of one choice, with any figure left out
  if (q.choices.some((c) => c.says)) {
    const said = toks
      .map((t) => t.norm)
      .filter((x) => !/^[\d,]+$/.test(x) && !ANSWER_FILLER.has(x))
      .join(" ");
    const plain = (x: string) =>
      tokenize(x)
        .tokens.map((t) => t.norm)
        .join(" ");
    return pick(q.choices.find((c) => c.says?.some((x) => plain(x) === said)));
  }
  const make = q.choices.find((c) => c.create);
  if (make && /^(naya|nayi|new)( job)?$/i.test(toks.map((t) => t.norm).join(" ")))
    return pick(make);
  // The words that are not filler: a position alone, or words that all describe exactly one choice.
  const said: Tok[] = [];
  for (let i = 0; i < toks.length; ) {
    const n = Math.max(...FILLER.map((list) => matchAt(toks, i, list)));
    if (n === 0) said.push(toks[i] as Tok);
    i += n || 1;
  }
  if (said.length === 0) return null;
  const only = said.length === 1 && matchAt(said, 0, POSITION) === 1 ? (said[0] as Tok).norm : null;
  if (only !== null) {
    const k = Math.max(PLACE.indexOf(only), PLACE_HI.indexOf(only));
    return pick(q.choices[Math.floor(k / 2)]);
  }
  const fits = q.choices.filter((c) => said.every((t) => describes(t, c)));
  return fits.length === 1 ? pick(fits[0]) : null;
}
