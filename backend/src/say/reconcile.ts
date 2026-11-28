// The rules beside the model (design 4.6). A model reads a free sentence well and a closed command badly, and a
// small one leaves words out, so the rules decide the commands and fill in what the model did not take.
import { hasMeasure } from "../insights/askRules.ts";
import type { Understood } from "./types.ts";

/**
 * True when the rules read the sentence exactly and the model is not asked: a count, today's summary, the manager's
 * "sab theek hai", or a Hisaab question (a money word the rules take for no work). Asked, both real models read
 * "Is mahine kitna kamaya?" as a count of open jobs. Skipping the call also saves a request of the free tier.
 */
export function rulesDecide(rules: Understood, text: string): boolean {
  const { intent } = rules;
  return (
    intent === "ask_count" ||
    intent === "ask_today" ||
    intent === "confirm_jobs" ||
    (intent === "unknown" && hasMeasure(text))
  );
}

const TEXTS = ["complaint", "diagnosis", "work_done", "needs"] as const;
// Only the words the rules slot by a trigger (a new job, a finding word, a need word). `work_done` is their catch-all
// for whatever is left, status phrases included ("kaam complete nahi hua"), so a model that left it out is believed.
const FILLED = ["complaint", "diagnosis", "needs"] as const;
// Facts the rules read by trigger words (rupees and number words, "liye", "baaki", "complete", "parts ka wait", "kal
// tak", "Raju ko do"). The checks already keep a model's value of these only where the rules agree.
const FACTS = ["payment", "status", "due", "assignee_said", "parts_cost"] as const;
const WORK = ["update_job", "new_job"];

/**
 * The model's reading made whole with the rules'. null: the rules' reading stands alone, because the model gave up
 * on a sentence the rules read. Between work readings the rules decide what is read from trigger words and the
 * model fills the rest:
 * - a job is opened only by its words ("naya job"): the rules' update_job or new_job is the intent. Real models
 *   took "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau" for a new job;
 * - a fact the model left empty and the rules read (the amount, a payment, a status, a due day) is the rules';
 * - a model that took none of the words (complaint, finding, work, need) from a sentence in which the rules found a
 *   complaint, a finding or a need gets those from the rules. A model that took some is believed about the rest.
 * Everything else stays the model's.
 */
export function withRulesFill(model: Understood, rules: Understood): Understood | null {
  if (model.intent === "unknown" && rules.intent !== "unknown") return null;
  if (!WORK.includes(model.intent) || !WORK.includes(rules.intent)) return model;
  const m = model.fields;
  const r = rules.fields;
  const fields = { ...m };
  if (m.amount === null && r.amount !== null) {
    fields.amount = r.amount;
    fields.amount_kind = r.amount_kind;
  }
  for (const k of FACTS) if (m[k] === null) fields[k] = r[k] as never;
  if (TEXTS.every((k) => m[k] === null)) for (const k of FILLED) fields[k] = r[k];
  const out = { ...model, intent: rules.intent, fields };
  return JSON.stringify(out) === JSON.stringify(model) ? model : out;
}
