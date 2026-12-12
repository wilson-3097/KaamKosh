// The shop's money is not a technician's. Every answer a technician login receives passes through here: the figures
// are zeroed or dropped, and a reply that says one is cut back to the words around it. Nothing here runs for an owner
// or a manager.
import type { Line } from "@kaamkosh/shared/strings";
import type {
  Card,
  JobDetail,
  JobSummary,
  NextAction,
  Receipt,
  SayResponse,
  TimelineItem,
} from "@kaamkosh/shared/types";

// "₹1,500", "1,500 रुपये", "150 rupees": a figure with its currency, in the five scripts' words.
const UNITS =
  "(?:₹|rs\\.?|rupees?|rupaye|rupaiye|rupiye|रुपये|रुपए|रूपये|ರೂಪಾಯಿ|টাকা|ரூபாய்)(?![\\p{L}\\p{M}])";
// "7342 का बिल", "bill of 7342": a figure beside the word bill, which a spoken answer reads out of the work text
const BILL =
  "\\d[\\d,]*\\s*(?:(?:का|के|की|ka|ke|ki)\\s+)?(?:bill|बिल)|(?:bill|बिल)\\s*(?:of|का|ka)?\\s*\\d";
const FIGURE = new RegExp(`₹|\\d[\\d,]*(?:\\.\\d+)?\\s*${UNITS}|${BILL}`, "iu");
// a money row's own text: any digit, or a number said in words ("pandrah sau")
const NUMBERISH =
  /\d|(?<![\p{L}\p{M}])(?:sau|hazaar|hazar|lakh|thousand|hundred|rupees?|rupaye|सौ|हज़ार|हजार|लाख|रुपये|रुपए)/iu;

// "received" / "pending" said on its own as a clause ("work done, ₹800 charged, received"): the default-paid read-back
const STATUS_ONLY = /^(?:received|pending|मिले|मिला|बाकी|ಬಂದಿದೆ|ಬಾಕಿ|পাওয়া গেছে|বাকি|வந்தது|பாக்கி)$/iu;

/** The clauses of a sentence, each with the separator that came before it (commas inside brackets do not split). */
function clauses(body: string): { sep: string; text: string }[] {
  const out: { sep: string; text: string }[] = [];
  let depth = 0;
  let sep = "";
  let from = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0 && (c === "," || c === ":") && body[i + 1] === " ") {
      out.push({ sep, text: body.slice(from, i) });
      sep = `${c} `;
      from = i + 2;
      i++;
    }
  }
  out.push({ sep, text: body.slice(from) });
  return out;
}

/**
 * `text` without the parts that say money: whole sentences that are only money go, and in a mixed sentence the
 * clauses (cut at ", " and ": ") that carry a figure. `rowText` also drops a clause with any number in it.
 * "Saved on job 5 (Sharma ji, Swift): work done, ₹1,500 charged. Job total ₹3,000." becomes
 * "Saved on job 5 (Sharma ji, Swift): work done."
 */
export function stripMoney(text: string, rowText = false): string {
  const says = (s: string) => FIGURE.test(s) || (rowText && NUMBERISH.test(s));
  if (!says(text)) return text;
  return text
    .split(/(?<=[.।!?])\s+/)
    .map((sentence) => {
      if (!says(sentence)) return sentence;
      const end = /[.।!?]$/.exec(sentence)?.[0] ?? "";
      const kept = clauses(end ? sentence.slice(0, -1) : sentence).filter(
        (c) => !says(c.text) && !STATUS_ONLY.test(c.text.trim()),
      );
      if (kept.length === 0) return "";
      const body = kept.map((c, i) => (i === 0 ? c.text : `${c.sep}${c.text}`)).join("");
      return `${body.trim()}${end}`;
    })
    .filter((s) => s !== "")
    .join(" ");
}

const SAID: Line = { hi: "ठीक है।", en: "Done." };

/** A line with its money cut out; a language left with nothing is dropped (hi and en fall back to a plain "Done."). */
function line(l: Line, rowText = false): Line {
  const out: Line = { hi: stripMoney(l.hi, rowText), en: stripMoney(l.en, rowText) };
  for (const k of ["kn", "bn", "ta"] as const) {
    const v = l[k] === undefined ? "" : stripMoney(l[k], rowText);
    if (v !== "") out[k] = v;
  }
  if (out.hi === "") out.hi = SAID.hi;
  if (out.en === "") out.en = SAID.en;
  return out;
}
export const lineOrNull = (l: Line | null | undefined, rowText = false): Line | null =>
  l ? line(l, rowText) : null;
const text = (s: string | null, rowText = false): string | null =>
  s === null ? null : stripMoney(s, rowText);

/** A job summary with every figure of it zeroed. */
export const noMoney = (j: JobSummary): JobSummary => ({
  ...j,
  total: 0,
  payment: null,
  paid: 0,
  advance: 0,
  due_amount: 0,
  cost: 0,
  profit: null,
  owed: false,
  labels: { ...j.labels, total: "", paid: "", due_amount: "", payment: null },
  work: lineOrNull(j.work, true),
});

/** A job summary anywhere in a response (the summary's tiles, OK list, cost requests) without its money. */
export function scrubJobs<T>(x: T): T {
  if (Array.isArray(x)) return x.map(scrubJobs) as T;
  if (x === null || typeof x !== "object") return x;
  const o = x as Record<string, unknown>;
  if ("labels" in o && "due_amount" in o && "cost" in o)
    return noMoney(o as unknown as JobSummary) as T;
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, scrubJobs(v)])) as T;
}

const MONEY_FIELD = /^(amount|amount_kind|payment|cost|parts_cost|total)$/;
// an update that carries a figure: what was said in it is no more shown than the figure
const bears = (t: { amount: number | null }) => t.amount !== null;

// A technician's timeline keeps only the clauses of a sentence with no figure in them: a bill said inside a work
// sentence ("battery changed, bill of 7342") goes, and so does a count ("2 fans fitted").
function timelineItem(t: TimelineItem): TimelineItem {
  const row = bears(t);
  const what = lineOrNull(t.work_done_t ?? t.diagnosis_t ?? t.needs_t, true);
  return {
    ...t,
    amount: null,
    amount_kind: null,
    old_amount: null,
    payment: null,
    // the sentence of a money update is its figure: only what was done is kept
    transcript:
      text(row ? (t.work_done ?? t.diagnosis ?? t.needs ?? "") : t.transcript, true) ?? "",
    transcript_t: row ? what : lineOrNull(t.transcript_t, true),
    text: row ? what : lineOrNull(t.text, true),
    work_done: text(t.work_done, true),
    diagnosis: text(t.diagnosis, true),
    needs: text(t.needs, true),
    work_done_t: lineOrNull(t.work_done_t, true),
    diagnosis_t: lineOrNull(t.diagnosis_t, true),
    needs_t: lineOrNull(t.needs_t, true),
    work: lineOrNull(t.work, true),
  };
}

/** GET /api/jobs/:id for a technician: the job as the work, with no bill, cost, payment or amount anywhere. */
export function hideJobMoney(d: JobDetail): JobDetail {
  return {
    ...d,
    job: {
      ...d.job,
      ...noMoney(d.job),
      complaint: text(d.job.complaint),
      complaint_t: lineOrNull(d.job.complaint_t),
    },
    items: d.items.map((i) => ({ ...i, amount: 0 })),
    cost_items: [],
    breakdown: [],
    timeline: d.timeline.map(timelineItem),
    changes: d.changes.filter((c) => !MONEY_FIELD.test(c.field)),
    earlier: d.earlier.map((e) => ({ ...e, amount: 0, work: text(e.work) })),
  };
}

function cardOf(card: Card): Card {
  switch (card.kind) {
    case "saved": {
      const { parts_cost: _cost, ...rest } = card;
      return {
        ...rest,
        job: noMoney(card.job),
        changes: card.changes.filter((c) => !MONEY_FIELD.test(c.field)),
        line: lineOrNull(card.line),
        note: card.note && stripNote(card.note),
        old_amount: null,
      };
    }
    case "answer":
      return {
        ...card,
        about: card.about && { ...card.about, total: null },
        list: card.list
          // a payment or a parts cost is a row of nothing but money
          .filter((r) => r.amount_kind !== "payment" && r.amount_kind !== "cost")
          .map((r) => {
            // a job row keeps its number, customer and vehicle; a history row is a sentence that may hold a bill
            const row = !r.job;
            return {
              ...r,
              title: stripMoney(r.title, row),
              subtitle: stripMoney(r.subtitle),
              amount: null,
              payment: null,
              ...(r.job && { job: noMoney(r.job) }),
              ...(r.text && { text: line(r.text, row) }),
            };
          }),
      };
    case "question":
      return {
        ...card,
        choices: card.choices.map((c) => ({
          ...c,
          title: stripMoney(c.title),
          subtitle: stripMoney(c.subtitle),
          ...(c.job && { job: noMoney(c.job) }),
          ...(c.title_t && { title_t: line(c.title_t) }),
        })),
        ...(card.timeout_reply && { timeout_reply: line(card.timeout_reply) }),
      };
    case "done":
      return { ...card, ...(card.jobs && { jobs: card.jobs.map(noMoney) }) };
    default:
      return card;
  }
}

/** The notes of a saved card are the money lines (total, received, due): what is left of them, or null. */
function stripNote(note: Line): Line | null {
  const l = { hi: stripMoney(note.hi), en: stripMoney(note.en) };
  return l.hi === "" && l.en === "" ? null : line(note);
}

function nextOf(n: NextAction): NextAction | null {
  switch (n.action) {
    case "say": {
      // an example sentence with a figure keeps its words and loses the figure; none left, no example
      const hint = line(n.hint, true);
      return stripMoney(n.hint.en, true) === "" ? null : { ...n, label: line(n.label), hint };
    }
    case "open_job":
    case "retry":
    case "type":
    case "ask_manager":
    case "ok":
    case "undo":
    case "commit":
    case "cancel":
    case "open_chat":
    case "choose":
      return { ...n, label: line(n.label) };
  }
}

function receiptOf(r: Receipt, card: Card | null): Receipt {
  // an answer's "open this" actions are its rows' own titles: made again from the rows as they are now shown
  const rows =
    card?.kind === "answer"
      ? card.list.slice(0, 5).flatMap((row) =>
          row.job_id === null
            ? []
            : [
                {
                  action: "open_job" as const,
                  label: { hi: row.title, en: row.title },
                  job_id: row.job_id,
                },
              ],
        )
      : null;
  return {
    ...r,
    what: line(r.what),
    changes: r.changes
      .filter((c) => !MONEY_FIELD.test(c.field))
      .map((c) => ({ ...c, label: line(c.label) })),
    // a payment note and "N priced tasks" say the bill is there
    created: r.created.filter((c) => c.type === "job").map((c) => ({ ...c, label: line(c.label) })),
    updated: r.updated.map((u) => ({ ...u, label: line(u.label) })),
    removed: r.removed.map((u) => ({ ...u, label: line(u.label) })),
    reason: r.reason && { ...r.reason, text: line(r.reason.text) },
    warnings: r.warnings
      .filter((w) => !/amount/.test(w.code))
      .map((w) => ({ ...w, text: line(w.text) })),
    next: rows ?? r.next.map(nextOf).filter((n): n is NextAction => n !== null),
    job: r.job && noMoney(r.job),
    items: r.items.map((i) => ({ ...i, amount: 0 })),
    money: null,
  };
}

/** A technician is never told the shop's money: an answer keeps its words and its cards and loses their figures. */
export function hideMoney(res: SayResponse): SayResponse {
  const { insight: _insight, ...rest } = res;
  const card = res.card && cardOf(res.card);
  return {
    ...rest,
    reply: lineOrNull(res.reply),
    ...(res.reply_parts && {
      reply_parts: { title: line(res.reply_parts.title), line: line(res.reply_parts.line) },
    }),
    card,
    ...(res.receipt && { receipt: receiptOf(res.receipt, card) }),
  };
}

/** GET /api/summary for a technician: the tiles and the OK list stay, the money of them goes. */
export function hideSummaryMoney<T extends object>(out: T): T {
  const safe = scrubJobs(out) as Record<string, unknown>;
  if ("pending" in safe) safe.pending = { total: 0, jobs: [] };
  if ("profit" in safe) safe.profit = null;
  if (Array.isArray(safe.cost_requests))
    safe.cost_requests = (safe.cost_requests as { amount: number | null; text: Line | null }[]).map(
      (r) => ({ ...r, amount: null, text: lineOrNull(r.text, true) }),
    );
  return safe as T;
}
