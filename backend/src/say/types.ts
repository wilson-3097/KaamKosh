// The types of the sentence loop (design section 1, 4.2). Pure types, plus one constructor.
import type { Line } from "@kaamkosh/shared/strings";
import type { Card, CostReason, InsightResult, JobStatus } from "@kaamkosh/shared/types";

/** One vehicle or machine, or one customer who has none. ref is "v" + machine id, or "c" + customer id. */
export type RefEntry = {
  ref: string;
  customer: string | null;
  customer_spoken: string | null;
  place: string | null;
  vehicle: string | null;
  vehicle_spoken: string | null;
  /** Spellings the speech service gave for the customer and the vehicle that the shop fixed (Phase 5). */
  customer_aliases: string[];
  vehicle_aliases: string[];
  plate_last4: string | null;
  job_number: number | null;
  status: JobStatus | null;
  /** Rupees still owed on the job, and its age in days: told to the model so a payment finds the old job. */
  due?: number;
  age_days?: number;
};

/** entries: every entry of the shop, most recently active first. */
export type ParseCtx = {
  shopKind: "solo" | "team";
  onJobPage: boolean;
  entries: RefEntry[];
  members: { name: string; name_spoken: string | null }[];
  jobNumbers: number[];
};

export type Fast =
  | { kind: "undo" }
  | { kind: "undo_if_recent" }
  | { kind: "other_one" }
  | { kind: "history_unnamed" }
  // "aakhri wala hata do", "seat ka update hata do": words is what the update says, empty for "the last one"
  | { kind: "remove_update"; words: string[] }
  | null;

export type Note = "amount_dropped" | "two_amounts";

/** One way to read a sentence's money, offered when the words do not settle it. `text` is the same as a sentence the
 * rules read exactly; `title` is what the choice shows. */
export type MoneyReading = {
  lines: { description: string; amount: number }[];
  costs: { description: string; amount: number }[];
  bill: number | null;
  received: number | null;
  text: string;
  title: Line;
};

export type Found =
  | { kind: "job"; job_id: number; chosen_by: "named" | "page" | "recent" | "choice" }
  | { kind: "customer"; customer_id: number | null; new_name: string | null }
  | { kind: "no_active"; ref: string }
  | { kind: "several"; job_ids: number[] }
  | { kind: "none_fit" }
  | { kind: "none_named" };

export type Req = {
  sessionId: string;
  userId: number;
  clientId: string;
  transcript: string;
  source: string;
  /** Absent is treated as not a manager. */
  role?: "manager" | "technician" | "solo";
};

/** parts: a reply the screens draw in two pieces (reply 12 on D1), beside the whole line. */
export type Outcome = {
  card: Card;
  reply: Line;
  parts?: { title: Line; line: Line };
  /** A Hisaab question answered in this reply: the chart-ready result the chat would have drawn. */
  insight?: { reply: Line; result: InsightResult };
};

export type Intent =
  | "update_job"
  | "ask_history"
  | "ask_status"
  | "ask_mine"
  | "undo"
  | "unknown"
  | "new_job"
  | "correct"
  | "ask_count"
  | "ask_today"
  | "confirm_jobs"
  // Read by the rules alone, never asked of a model (voice-first plan, Phase 1a):
  | "schedule" // who does the job, and by when ("Raju ko do", "kal shaam tak")
  | "decide" // the manager's answer to a cost request
  | "remove_job" // "galti se bana, hata do"
  | "edit_field"; // the place, phone or plate of a customer or vehicle

/** The free text that gets a translation pair (gap doc D1). */
export const TEXT_KEYS = ["transcript", "complaint", "diagnosis", "work_done", "needs"] as const;
export type TextKey = (typeof TEXT_KEYS)[number];
/** A side is present only when it passed the checks; a missing side reads as the raw text. */
export type Pair = { hi?: string; en?: string; kn?: string; bn?: string; ta?: string };
export type Pairs = Partial<Record<TextKey, Pair>>;

export type Understood = {
  intent: Intent;
  target: {
    named: boolean;
    job_number: number | null;
    ref: string | null;
    alternatives: string[];
    customer_said: string | null;
    place_said: string | null;
    vehicle_said: string | null;
    plate_last4: string | null;
  };
  /** Tasks said with their prices ("TV ke 1000, fans ke 500"): the job's line items. `fields.amount` is their sum. */
  items?: { description: string; amount: number }[];
  /** What each thing cost the speaker ("fan 500, light 300 cost me"); `fields.parts_cost` is their sum. */
  cost_items?: { description: string; amount: number }[];
  /** Several tasks with amounts that cannot be told apart (cost or price): no total is saved, the speaker is asked. */
  amount_unclear?: boolean;
  /** The money guard (moneyGuard.ts) found the amounts open to more than one reading: nothing is saved, the speaker
   * picks one of these. */
  money_ask?: MoneyReading[];
  /** "loss of 500": the cost is the bill plus this, worked out where the bill is known (apply). */
  loss?: number;
  /** When the visit is ("kal subah 10 baje"): "HH:MM" on a 24 hour clock. Read by the rules only. */
  visit_time?: string | null;
  /** "500 liye, 200 baaki": the part paid now. `fields.amount` is then the bill, 700; the rest (200) is due. */
  paid_now?: number;
  /** "kaam ho gaya, baaki 1200 kal denge": only an amount still due is said. For a customer who already owes, it is a
   * note on that debt and saves nothing; with no unpaid job it is a new debt entry as always. Rules only. */
  due_only?: boolean;
  /** "100 kam kiye": rupees taken off the bill. Read by the rules only; `fields.amount` is then null. */
  discount?: number;
  fields: {
    complaint: string | null;
    diagnosis: string | null;
    work_done: string | null;
    parts: string[];
    needs: string | null;
    amount: number | null;
    amount_kind: "charged" | "estimate" | "total" | null;
    /** P1 item 10: what was paid for parts, said with the parts words; saved as its own `cost` row. */
    parts_cost: number | null;
    payment: "received" | "pending" | null;
    status: "in_progress" | "waiting_parts" | "completed" | null;
    due: string | null;
    assignee_said: string | null;
  };
  correct: {
    field: "amount" | "status" | "work_done" | "diagnosis" | "parts_cost";
    value: string | number;
  } | null;
  count_type: "open" | "overdue" | "waiting_parts" | "awaiting_ok" | "payment_pending" | null;
  /** `decide`: the answer said. A send-back with no reason said has reason null, and is not sent. */
  decision?: { value: "approved" | "sent_back"; reason: CostReason | null };
  /** `edit_field`: the field the sentence changes. */
  edit?: "place" | "phone" | "plate";
  /** `edit_field`: the new value as said: ten digits, the last four of a plate, or the place's words. */
  edit_value?: string;
  /** The model's Hindi and English for the transcript and each text field. Absent on the rules path. */
  translations?: Pairs;
};

/** Every field null, false or []. */
export function emptyUnderstood(intent: Intent): Understood {
  return {
    intent,
    target: {
      named: false,
      job_number: null,
      ref: null,
      alternatives: [],
      customer_said: null,
      place_said: null,
      vehicle_said: null,
      plate_last4: null,
    },
    fields: {
      complaint: null,
      diagnosis: null,
      work_done: null,
      parts: [],
      needs: null,
      amount: null,
      amount_kind: null,
      parts_cost: null,
      payment: null,
      status: null,
      due: null,
      assignee_said: null,
    },
    correct: null,
    count_type: null,
  };
}
