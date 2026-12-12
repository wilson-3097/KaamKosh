// kn, bn, ta: draft, needs native review.
// Voice with a job open: what a spoken edit does when it must change only that job (see jobVoice.ts for the words).
import type { Line } from "@kaamkosh/shared/strings";
import { NAHI_UNDO_MS } from "../config.ts";
import { grouped } from "../display.ts";
import type { ShopDb } from "../shopdb.ts";
import { amountSense, type Sense } from "./amountSense.ts";
import {
  applyAddCost,
  applyCorrectFigure,
  applyRaiseBillAndReceived,
  applySetBill,
  applySetCost,
  type LangReq,
  type LastChange,
} from "./apply.ts";
import {
  type About,
  type Correction,
  type FromTo,
  readBare,
  readCorrection,
  readFromTo,
  readPart,
  readSetFigure,
} from "./jobVoice.ts";
import { KEEP, raiseBill } from "./raiseBill.ts";
import * as reply from "./reply.ts";
import { resolve } from "./resolve.ts";
import type { Outcome, ParseCtx, Understood } from "./types.ts";

export type JobDone = {
  intent: string;
  outcome: Outcome;
  last: LastChange | null | undefined;
  touched?: number;
};

const errorOutcome = (line: Line): Outcome => ({
  card: { kind: "error", retry: false, doubt: true },
  reply: line,
});

const TITLES: Record<About, Line> = {
  amount: { hi: "बिल", en: "Bill", kn: "ಬಿಲ್", bn: "বিল", ta: "பில்" },
  received: {
    hi: "मिले पैसे",
    en: "Received",
    kn: "ಬಂದ ಹಣ",
    bn: "পাওয়া টাকা",
    ta: "வந்த பணம்",
  },
  cost: {
    hi: "सामान का खर्च",
    en: "Parts cost",
    kn: "ಸಾಮಾನು ಖರ್ಚು",
    bn: "সামানের খরচ",
    ta: "சாமான் செலவு",
  },
};
/** The sentence a tapped choice sends back: the readers know it, and it names the figure. A correction says the
 * old figure too ("not 500 set received to 100"), and the tap sets that figure whether or not the old one is found. */
const SAYS: Record<About, string> = {
  amount: "set amount to",
  received: "set received to",
  cost: "set parts cost to",
};

/** What a correction on the open job is about: the words, else the job's own figures. A list: ask. */
async function aboutOf(c: Correction, jobId: number, shop: ShopDb): Promise<About | About[]> {
  if (c.about) return c.about;
  if (c.old === null) return "amount";
  const j = await shop.summary(jobId);
  const [bill, notes, lines] = await Promise.all([
    shop.billNotes(jobId),
    shop.receivedNotes(jobId),
    shop.costLines(jobId),
  ]);
  const hit: About[] = [];
  if (c.old === j.total || bill.some((r) => r.amount === c.old)) hit.push("amount");
  if ((j.paid > 0 && c.old === j.paid) || notes.some((n) => n.amount === c.old))
    hit.push("received");
  if ((j.cost > 0 && c.old === j.cost) || lines.some((l) => l.amount === c.old)) hit.push("cost");
  if (hit.length === 1) return hit[0] as About;
  // a job paid in full: the bill and the money received are one figure, and the bill is what is corrected
  if (hit.length === 2 && hit[0] === "amount" && hit[1] === "received" && j.total === j.paid)
    return "amount";
  if (hit.length > 1) return hit;
  // the figure is none of the job's: with only the bill to change, it is the bill; else the speaker says which
  const present: About[] = [];
  if (j.total > 0) present.push("amount");
  if (j.paid > 0) present.push("received");
  if (j.cost > 0) present.push("cost");
  return present.length >= 2 ? present : "amount";
}

/**
 * A change from one figure to another changes the one field that holds the old figure: the field said, else the one of
 * the job's figures it is. A figure that is none of them, or more than one, is asked about and nothing is saved.
 */
async function applyFromTo(
  c: FromTo,
  jobId: number,
  req: LangReq,
  shop: ShopDb,
  now: Date,
): Promise<JobDone> {
  const j = await shop.summary(jobId);
  const [bill, notes, lines] = await Promise.all([
    shop.billNotes(jobId),
    shop.receivedNotes(jobId),
    shop.costLines(jobId),
  ]);
  const holds: Record<About, number[]> = {
    // no bill row: the total is only the money received, not a bill of its own
    amount: [...(j.total > 0 && bill.length > 0 ? [j.total] : []), ...bill.map((r) => r.amount)],
    received: [...(j.paid > 0 ? [j.paid] : []), ...notes.map((n) => n.amount)],
    cost: [...(j.cost > 0 ? [j.cost] : []), ...lines.map((l) => l.amount)],
  };
  const hits = (c.about ? [c.about] : (Object.keys(holds) as About[])).filter((a) =>
    holds[a].includes(c.old),
  );
  const ask = (outcome: Outcome): JobDone => ({ intent: "correct", outcome, last: undefined });
  if (hits.length === 0) {
    // no field said: the speaker picks one of the job's figures (the tap sets it); a field said is not this figure
    const present = (Object.keys(holds) as About[]).filter((a) => holds[a].length > 0);
    return ask(
      c.about || present.length === 0
        ? errorOutcome(reply.noSuchFigure(c.old))
        : whichOne(present, c.value, c.old, jobId),
    );
  }
  if (hits.length > 1) return ask(whichOne(hits, c.value, c.old, jobId));
  const about = hits[0] as About;
  if (about === "received") {
    const over = await overBill(j.paid - c.old + c.value, jobId, req, shop, now);
    if (over) return over;
  }
  const out = await applyCorrectFigure(jobId, about, c.old, c.value, req, shop, now, true);
  return { intent: "correct", outcome: out, last: out.change ?? undefined, touched: jobId };
}

/**
 * Money received raised above the bill: with no bill said the bill follows it at once (Wilson: "if bill is not there,
 * received is what I wanted charged"); else the speaker is asked to raise the bill too. Null when it is within the bill.
 */
async function overBill(paid: number, jobId: number, req: LangReq, shop: ShopDb, now: Date) {
  const j = await shop.summary(jobId);
  if (paid <= j.paid) return null;
  if (j.paid > 0 && (await shop.billNotes(jobId)).length === 0) {
    const out = await applyRaiseBillAndReceived(jobId, paid, req, shop, now);
    return { intent: "correct", outcome: out, last: out.change ?? undefined, touched: jobId };
  }
  if (paid <= j.total) return null;
  return { intent: "correct", outcome: raiseBill(paid, j.total, jobId), last: undefined };
}

/** A bare figure on the job page: neither set nor added, so the speaker picks (the tap is read by the rules exactly). */
function bareOutcome(value: number, jobId: number): Outcome {
  const n = `₹${grouped(value)}`;
  const line: Line = {
    en: `${n}: is that the bill, or more to add?`,
    hi: `${n}: यह बिल है या और जोड़ना है?`,
    kn: `${n}: ಇದು ಬಿಲ್ ಅಥವಾ ಇನ್ನೂ ಸೇರಿಸಬೇಕೇ?`,
    bn: `${n}: এটা বিল, নাকি আরও যোগ করবেন?`,
    ta: `${n}: இது பில்லா, அல்லது மேலும் சேர்க்கவா?`,
  };
  const set: Line = {
    en: `Set the bill to ${n}`,
    hi: `बिल ${n} करें`,
    kn: `ಬಿಲ್ ${n} ಮಾಡಿ`,
    bn: `বিল ${n} করুন`,
    ta: `பில் ${n} ஆக்கு`,
  };
  const add: Line = {
    en: `Add ${n} more`,
    hi: `${n} और जोड़ें`,
    kn: `${n} ಇನ್ನೂ ಸೇರಿಸಿ`,
    bn: `আরও ${n} যোগ করুন`,
    ta: `மேலும் ${n} சேர்`,
  };
  return {
    reply: line,
    card: {
      kind: "question",
      about: "money",
      choices: [
        { title: set.en, title_t: set, subtitle: "", text: `bill ${value}`, job_id: jobId },
        { title: add.en, title_t: add, subtitle: "", text: `${value} aur lagao`, job_id: jobId },
      ],
    },
  };
}

/** The last change of this session when it was a charge, payment or cost saved just now on this job: its kind, and
 * the figure it holds ("nahi 1200" corrects that one). Null when there is none, or it was a different job or old. */
async function lastFigure(
  last: LastChange | null,
  jobId: number,
  shop: ShopDb,
  now: Date,
): Promise<{ about: About; old: number } | null> {
  if (!last?.job_ids.includes(jobId)) return null;
  if (now.getTime() - new Date(last.at).getTime() >= NAHI_UNDO_MS) return null;
  // a parts cost set from the page is a correction (badlav) that holds its cost row
  const costId = last.kind === "update" ? last.update_id : last.cost_id;
  const costs = await shop.costUpdates(jobId);
  if (costs.some((l) => l.id === costId))
    return { about: "cost", old: costs.reduce((n, l) => n + l.amount, 0) };
  if (last.kind !== "update") return null;
  const bill = (await shop.billNotes(jobId)).find((r) => r.id === last.update_id);
  if (bill) return { about: "amount", old: bill.amount };
  const paid = (await shop.receivedNotes(jobId)).find((r) => r.id === last.update_id);
  if (paid) return { about: "received", old: paid.amount };
  return null;
}

/** The sentences the two choices of "Raise the bill too?" send back. */
const RAISE = /^raise bill and received to (\d+)$/;

function whichOne(about: About[], value: number, old: number | null, jobId: number): Outcome {
  return {
    reply: reply.whichFigure(old ?? value),
    card: {
      kind: "question",
      choices: about.map((a) => ({
        title: TITLES[a].en,
        title_t: TITLES[a],
        subtitle: old === null ? "" : `₹${old} → ₹${value}`,
        text: old === null ? `${SAYS[a]} ${value}` : `not ${old} ${SAYS[a]} ${value}`,
        job_id: jobId,
      })),
    },
  };
}

/**
 * The sentences that must change the open job only: a corrected figure ("nahi 500 nahi 100 hua tha") and one more part
 * ("battery 800 cost"). Null when the sentence is neither, and the general rules read it.
 */
export async function applyJobSpeech(
  text: string,
  jobId: number,
  req: LangReq,
  shop: ShopDb,
  now: Date,
  window: boolean,
  /** A tapped choice: the speaker picked the field, so an old figure that is none of its figures is not an error. */
  choice = false,
  /** The session's last change: "nahi 1200" with no old figure corrects the figure just said. */
  last: LastChange | null = null,
): Promise<JobDone | null> {
  const tech = req.role === "technician";
  // the answer to "Raise the bill too?"
  if (choice && text.trim() === KEEP)
    return {
      intent: "correct",
      outcome: { card: { kind: "done", can_undo: false }, reply: reply.keptFigures() },
      last: undefined,
    };
  const raise = choice ? RAISE.exec(text.trim()) : null;
  if (raise) {
    const out = await applyRaiseBillAndReceived(jobId, Number(raise[1]), req, shop, now);
    return { intent: "correct", outcome: out, last: out.change ?? undefined, touched: jobId };
  }
  // a technician's corrections keep the rules that hold them to their own updates
  // "700 ki jagah 800", "instead of 700 I got 800": a tapped choice comes back as "not 700 set received to 800" and is
  // read below, where the field is the one picked
  const ft = tech || choice ? null : readFromTo(text);
  if (ft) return applyFromTo(ft, jobId, req, shop, now);
  const read = tech ? null : readCorrection(text);
  if (read) {
    let c = read;
    let about = await aboutOf(c, jobId, shop);
    if (about === "amount" && c.old === null) {
      // "nahi 1200": the figure just said, else the whole bill; "set amount to 1200": the whole bill
      const was = c.set || c.about ? null : await lastFigure(last, jobId, shop, now);
      if (was) {
        about = was.about;
        c = { ...c, old: was.old };
      } else {
        const out = await applySetBill(jobId, c.value, req, shop, now);
        return { intent: "correct", outcome: out, last: out.change ?? undefined, touched: jobId };
      }
    }
    if (Array.isArray(about))
      return {
        intent: "correct",
        outcome: whichOne(about, c.value, c.old, jobId),
        last: undefined,
      };
    if (about === "received") {
      // the money received after the change: one note changed, or the whole of it set
      const j = await shop.summary(jobId);
      const note = (await shop.receivedNotes(jobId)).find((n) => n.amount === c.old);
      const paid = note && c.old !== null && c.old !== j.paid ? j.paid - c.old + c.value : c.value;
      const over = await overBill(paid, jobId, req, shop, now);
      if (over) return over;
    }
    const out = await applyCorrectFigure(jobId, about, c.old, c.value, req, shop, now, !choice);
    return { intent: "correct", outcome: out, last: out.change ?? undefined, touched: jobId };
  }
  const set = tech ? null : readSetFigure(text);
  if (set) {
    const out =
      set.about === "cost"
        ? await applySetCost(jobId, set.value, req, shop, now)
        : await applySetBill(jobId, set.value, req, shop, now);
    return { intent: "correct", outcome: out, last: out.change ?? undefined, touched: jobId };
  }
  const bare = tech || choice || window ? null : readBare(text);
  if (bare) return { intent: "correct", outcome: bareOutcome(bare, jobId), last: undefined };
  const p = window ? null : readPart(text);
  if (p && tech)
    return { intent: "update_job", outcome: errorOutcome(reply.r33()), last: undefined };
  if (p) {
    const out = await applyAddCost(jobId, p.description, p.amount, req, shop, now);
    return { intent: "update_job", outcome: out, last: out.change ?? undefined, touched: jobId };
  }
  return null;
}

/** An open-job correction or added part that would make the bill or the cost look wrong beside the job's other figure. */
export async function senseOfJobSpeech(
  text: string,
  jobId: number,
  shop: ShopDb,
): Promise<Sense | null> {
  const c = readCorrection(text);
  const set = c ? null : readSetFigure(text);
  const p = c || set ? null : readPart(text);
  if (!c && !set && !p) return null;
  const j = await shop.summary(jobId);
  if (set)
    return set.about === "cost"
      ? amountSense({ bill: j.total, cost: set.value })
      : amountSense({ bill: set.value, cost: j.cost, paid: j.paid });
  if (c) {
    const about = await aboutOf(c, jobId, shop);
    if (about === "amount")
      return amountSense({ bill: c.value, cost: j.cost, ...(c.set && { paid: j.paid }) });
    if (about === "cost") return amountSense({ bill: j.total, cost: c.value });
    return null;
  }
  return p ? amountSense({ bill: j.total, cost: j.cost + p.amount }) : null;
}

/**
 * True when the sentence would save on a job or customer that is not the open one: it names another existing job, or
 * (a solo shop) another customer. Such a sentence saves nothing. A name nobody has, or a customer with several jobs,
 * is not refused here: the general rules ask, and only a tap on a choice makes or picks a job.
 */
export async function namesAnother(
  u: Understood,
  ctx: ParseCtx,
  pageJobId: number,
  shop: ShopDb,
): Promise<boolean> {
  if (!u.target.named) return false;
  const found = await resolve(u, ctx, pageJobId, shop);
  if (found.kind === "job") return found.job_id !== pageJobId;
  // a known customer with no open job: new work is asked about (New job?), but a payment or cost note would be added to
  // their old job
  if (found.kind === "no_active")
    return !(u.fields.work_done || u.fields.diagnosis || u.fields.needs);
  if (found.kind === "customer") {
    const page = await shop.jobFacts(pageJobId);
    return found.customer_id !== page?.customer_id;
  }
  return false;
}

/** The refusal for speech that names another job: amber, nothing saved. */
export async function otherJobOutcome(pageJobId: number, shop: ShopDb): Promise<Outcome> {
  return errorOutcome(reply.otherJobOnPage((await shop.jobFacts(pageJobId))?.number ?? pageJobId));
}

export { raiseBill };
