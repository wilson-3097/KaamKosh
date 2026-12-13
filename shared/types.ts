// The request and response types of design section 8. Apps and the API import these and nothing else of each other.

import type { Line } from "./strings.ts";
import type { Trade } from "./trades.ts";

export type Mode = { speech: "sarvam" | "none"; nlu: "model" | "rules"; limited: boolean };
/** features: the same list as Me.features, so the login screen knows whether to offer sign-up. */
export type Health = { mode: Mode; version: string; features: Feature[] };
export type Feature =
  | "new_job"
  | "correct"
  | "manager"
  | "refresh"
  | "money"
  | "cost_request"
  | "hands_free"
  | "my_work"
  | "signup"
  | "hisaab"
  | "chat";
export type JobStatus = "new" | "in_progress" | "waiting_parts" | "completed";
// A field ending in `_hi` is the same name in Devanagari, for the Hindi screens; it is the name itself when the
// name has no Devanagari form (gap doc D4). Fields are only ever added (design 8).
export type UserRef = {
  id: number;
  name: string;
  name_hi: string;
  role: "manager" | "technician" | "solo";
  shop_name: string;
  /** "+91 90000 00001", ready to show; null when the account has no mobile. */
  phone_label: string | null;
  /** "Electrician · works alone", "Vehicle technician · manager": the account menu's line, both scripts. */
  subtitle: Line;
  /** The shop's trade, with its label ("Electrician"). */
  trade: { id: string; label: Line };
  /** The profile photo as a small data: URL; null when none was set. */
  photo?: string | null;
};

/** GET and PUT /api/profile: what a worker tells about themselves. The mobile is the login and cannot be changed. */
export type Profile = {
  name: string;
  mobile: string | null;
  address: string;
  profession: string;
  expertise: string;
  /** The areas they work in, as they wrote them ("Rohini, Pitampura"). */
  areas: string;
  photo: string | null;
};
export type ProfileUpdate = Partial<Omit<Profile, "mobile">>;
export type Me = {
  user: UserRef;
  /** team_code (P1 item 9): the code teammates type to join, for the account sheet. Set only for a team's manager. */
  shop: { id: number; name: string; kind: "solo" | "team"; team_code: string | null };
  mode: Mode;
  features: Feature[];
};
export type LoginRequest = { mobile: string; otp: string };
export type LoginResponse = Me & { token: string; created?: true };

/** POST /api/signup (P1 item 9, J3): mobile is read like LoginRequest.mobile. 409 mobile_taken if it has an account. */
export type SignupRequest = { name: string; mobile: string };
/** The test OTP, shown on the OTP step (J4) and labelled as pretend. It stays the account's OTP for later logins. */
/** The sign-up code is not in the reply: it goes to the person by the server's channel (today the server log). */
export type SignupResponse =
  | { sent: true; resend_after_s?: number; expires_in_s?: number }
  | { otp: string };
/** POST /api/login/otp. With the demo provider the stored code comes back (`otp`; `created` when the call made the
 * account). With a real SMS provider the code goes to the phone and only `sent` comes back. */
export type LoginOtpResponse =
  | { otp: string; name: string; role: "manager" | "technician" | "solo"; created?: true }
  | { sent: true; resend_after_s: number; expires_in_s: number };
/** POST /api/signup/verify (J4 and J5). Answers LoginResponse, so the app skips a second login. A wrong or expired
 * OTP: 401 bad_login. kind "team" with a team_code joins the shop with that code as a technician (no such code: 404
 * bad_team_code); with no team_code (or an empty one) it starts a new team, and the person is its manager, with a
 * fresh team_code in the answer. trade (not for a join) defaults to "general". */
export type SignupVerifyRequest = {
  mobile: string;
  otp: string;
  kind: "solo" | "team";
  team_code?: string;
  trade?: Trade;
  /** Team sign-up only: the shop's name (B2). */
  shop_name?: string;
};

/** What a job row shows, made by the backend in both scripts: the frontend only displays it. */
export type JobLabels = {
  /** "₹1,200" (Indian grouping): the total, what is paid, and what is due. */
  total: string;
  paid: string;
  due_amount: string;
  /** The day of the latest activity ("Today · Sat, Nov 28", "Yesterday · …", "Wed, Nov 25") and its time "11:40". */
  day: Line;
  time: string;
  /** "Today", "Tomorrow", "Mon", "Nov 26"; null with no due day. */
  due: Line | null;
  status: Line;
  /** "Paid", "Pending", "Part paid"; null before any payment word. */
  payment: Line | null;
  /** "Late" when overdue. */
  late: Line | null;
  /** "141 Sharma ji · Swift" (the customer or the vehicle alone when only one is known). */
  title: Line;
};

export type JobSummary = {
  id: number;
  number: number;
  /** The customer record, for the customer page; null for a job with no customer. */
  customer_id: number | null;
  customer: string | null;
  customer_hi: string | null;
  vehicle: string | null;
  vehicle_hi: string | null;
  plate_last4: string | null;
  /** The customer's place (a locality or shop name), in both scripts; null when none was said. */
  place: string | null;
  place_hi: string | null;
  status: JobStatus;
  total: number;
  /** "partial": something was received, not all of the total. */
  payment: "received" | "pending" | "partial" | null;
  /** Rupees received so far (never more than `total`), the part of it that came before the job was done (an
   * advance), and what is still due (`total` less `paid`). */
  paid: number;
  advance: number;
  due_amount: number;
  /** What the work cost the shop (the live cost updates added up); 0 when no cost was said. */
  cost: number;
  /** total - cost when a cost is known (null otherwise). Below zero it is a loss; with nothing charged it is minus the cost. */
  profit: number | null;
  /** Money is owed on this job (the one rule every pending figure uses): due and finished, or marked pending/part
   * paid. Draw "owed" from this, never from `due_amount` or `payment` alone. */
  owed: boolean;
  /** The time of day of the visit ("10:30"), when one was said; `due` is its day. */
  visit_time: string | null;
  due: string | null;
  is_repeat: boolean;
  assignee: string | null;
  assignee_hi: string | null;
  overdue: boolean;
  confirmed: boolean;
  /** Who gave the manager's OK and when (H3); null until confirmed. */
  confirmed_by: string | null;
  confirmed_by_hi: string | null;
  confirmed_at: string | null;
  completed_at: string | null;
  /** When the job was logged (its row's creation time, ISO); never moves with later updates. */
  created_at: string;
  /** Latest activity: the newest live update, else the job's creation. For day groups. */
  at: string;
  /** The display strings of this row, ready to show (money, dates, status, payment). */
  labels: JobLabels;
  /** The newest live update's work (else finding), then its need, in both scripts; a job with no such update
   * shows its complaint; else null. B1 and J1 rows, the G1 box. */
  work: Line | null;
};
export type TimelineItem = {
  id: number;
  author: string;
  author_hi: string;
  at: string;
  transcript: string;
  diagnosis: string | null;
  work_done: string | null;
  needs: string | null;
  /** Gap doc D1: the same text in both scripts, for the screen's language. Null when the raw field is null; a
   * side the model did not give (or no model) is the raw text as said. */
  transcript_t: Line | null;
  diagnosis_t: Line | null;
  work_done_t: Line | null;
  needs_t: Line | null;
  amount: number | null;
  amount_kind: "charged" | "estimate" | "total" | "payment" | "cost" | null; // cost: a parts cost (P1 item 10)
  payment: "received" | "pending" | null;
  status: JobStatus | null;
  /** The language it was said in (hi, en, kn, bn, ta), when known; null for typed edits and old rows. */
  lang: "hi" | "en" | "kn" | "bn" | "ta" | null;
  /** How it was entered (voice, typed, tap, ...); null on old rows. */
  source: string | null;
  deleted_by: string | null;
  deleted_by_hi: string | null;
  deleted_at: string | null;
  /** A cost request (P1 item 6, I1, I2): an update with a need and an estimate, in a team shop. "pending" until
   * the manager answers; null for any other update. reason: a CostReason when sent back, labels in REASONS. */
  decision: "pending" | "approved" | "sent_back" | null;
  reason: string | null;
  decided_by: string | null;
  decided_by_hi: string | null;
  decided_at: string | null;
  /** "cost_request": an update the manager answers (decision is not null); "update" for any other. */
  kind: "update" | "cost_request";
  /** The sentence as shown, in both scripts (gap doc section 2): the same pair as transcript_t, or null when there
   * is nothing to show. */
  text: Line | null;
  /** The short line a row shows: the work done, else the finding, then the need. Null when it has none. */
  work: Line | null;
  /** G6: the amount before the newest correction of this update, and who corrected it. Null when never corrected. */
  old_amount: number | null;
  changed_by: string | null;
  changed_by_hi: string | null;
};
/** One row of the change log (P1 item 2): a field changed by voice or by typing. `update_id` is set when the
 * field belongs to an update. Old and new values are text, as stored. */
export type ChangeItem = {
  id: number;
  update_id: number | null;
  field: string;
  old_value: string | null;
  new_value: string | null;
  by: string;
  by_hi: string;
  at: string;
};
export type JobDetail = {
  /** place: the customer's place as stored ("Sector 12"), place_hi in Devanagari ("सेक्टर 12"). */
  job: JobSummary & {
    complaint: string | null;
    complaint_t: Line | null;
    place: string | null;
    place_hi: string | null;
    /** "3rd visit": which visit of this vehicle the job is (1 for the first); null for a job with no vehicle. */
    visit_number: number | null;
  };
  /** The shop's jobs just before and after this one by number, for Previous and Next on the web job page. */
  neighbors: { prev_id: number | null; next_id: number | null };
  timeline: TimelineItem[];
  /** The update the heard line quotes: the newest live (not undone) spoken one with words; null when none. */
  heard_id: number | null;
  changes: ChangeItem[]; // P1 item 2, newest first
  /** The job's priced tasks ("TV repair", 1000): the line items of its bill. Their sum is the job's total when the
   * bill was said as items. Empty for a job priced with one amount. `minutes`: the time the task takes, when said. */
  items: { id: number; description: string; amount: number; minutes: number | null }[];
  /** What each thing cost the shop ("fan 500, light 300"); empty when only a total cost was said. */
  cost_items: { id: number; description: string; amount: number }[];
  /** Each task with what it was charged (null when only its cost was said) and what it cost (null when no cost was said),
   * the items and the cost items joined by task name. Empty for a technician, whom no money is shown. */
  breakdown: { task: string; charged: number | null; cost: number | null }[];
  /** "Earlier here": up to five other jobs of the same customer, newest first (none when the job has no customer). */
  earlier: { id: number; number: number; at: string; work: string | null; amount: number }[];
};
/**
 * PATCH /api/jobs/:id (P1 item 2): fix one field by typing. Answers SayResponse, once only per client_id. `amount`
 * (the bill) is whole rupees 1 to 999999999. `finding` and `work_done` are text (any role). The money fields are the
 * owner's or the manager's: `parts_cost` is my whole cost (0 clears it); `payment` is "paid" (all that is due) or the
 * rupees received now; `received` is the whole money received so far, 0 (pending) to the total (paid), lowered or
 * raised. `lang`: the language the typed words are in (hi, en, kn, bn, ta), kept on the timeline entry.
 */
export type JobEdit = {
  client_id: string;
  field:
    | "customer"
    | "vehicle"
    | "complaint"
    | "amount"
    | "finding"
    | "work_done"
    | "parts_cost"
    | "payment"
    | "received";
  value: string | number;
  lang?: "hi" | "en" | "kn" | "bn" | "ta";
};
/** PATCH /api/jobs/:id/costs/:itemId: change one part (a `cost_items` id). At least one of the two. Answers SayResponse;
 * the line gets a new id, so read the job again. DELETE the same path (client_id in the body or the query) removes it. */
export type CostLineEdit = {
  client_id: string;
  description?: string;
  amount?: number;
  lang?: "hi" | "en" | "kn" | "bn" | "ta";
};

export type Card =
  | {
      kind: "saved";
      /** This save made the job: a "new job" sentence, or a job made by tapping "New job". */
      is_new: boolean;
      job: JobSummary;
      changes: { field: string; value: string | number }[];
      /** The box's text in both scripts: the work (else the finding), then the need; a new job's complaint. */
      line: Line | null;
      can_undo: boolean;
      /** Replies 3, 4 and 5 ("दो रकम सुनीं, 500 रखी।"), drawn apart from the box (D4, D5); also inside `reply`. */
      note: Line | null;
      /** A corrected amount's old value, drawn struck through (G5); null for anything else. */
      old_amount: number | null;
      /** P1 item 10: a parts cost said in the sentence, saved as its own `cost` update beside this one. Absent when none. */
      parts_cost?: number;
    }
  | {
      kind: "answer";
      about: {
        customer: string;
        customer_hi: string;
        vehicle: string | null;
        vehicle_hi: string | null;
        place: string | null;
        count: number;
        /** "history": whose past work it is. "pending": money pending (H5), with `total` the sum of the rows. */
        kind: "history" | "pending";
        total: number | null;
      } | null;
      list: {
        title: string;
        subtitle: string;
        amount: number | null;
        payment: "received" | "pending" | "partial" | null;
        job_id: number | null;
        /** A row that is a job (D1, counts, the OK, money pending): the job as on the list, for its row and marks. */
        job?: JobSummary;
        /** History rows only: the row's text in both scripts (the title is the raw text). */
        text?: Line;
        /** History rows only (C5, C6): when, who, and the update's own amount kind and status for the marks. */
        at?: string;
        author?: string;
        author_hi?: string;
        amount_kind?: "charged" | "estimate" | "total" | "payment" | "cost" | null;
        status?: JobStatus | null;
      }[];
    }
  | {
      kind: "question";
      /** "money": the money guard asks whether one reading of the amounts is right (not a duplicate-job question). */
      about?: "money";
      choices: {
        title: string;
        subtitle: string;
        text: string;
        job_id?: number;
        create?: boolean;
        /** A choice that is a job (G2): the job as on the list. */
        job?: JobSummary;
        /** A choice that is not a job ("New job"): its title in both scripts. */
        title_t?: Line;
        /** Words that choose it when said ("set", "jodo"): the whole answer, in any script. */
        says?: string[];
      }[];
      /** P1 item 7, hands-free: a spoken answer counts until this time (ISO, UTC). After it the app shows
       * `timeout_reply` (reply 30, "सेव नहीं हुआ: …") in place of `reply`, and the choices stay tappable. */
      expires_at?: string;
      timeout_reply?: Line;
    }
  /** An action finished and there is nothing to draw but the reply: an undo (can_undo false), or the OK (H2:
   * can_undo true, count and jobs are what got the OK, now confirmed). */
  | { kind: "done"; can_undo: boolean; count?: number; jobs?: JobSummary[] }
  /** doubt: true for "which job?" and "no job by that name" (D2, D3: an amber badge), false for errors (E1, E2: red). */
  | { kind: "error"; retry: boolean; doubt: boolean }
  | { kind: "open_chat"; text: string };
/** What to do next, so the user is not asked to speak and confirm again and again. */
export type NextAction =
  | { action: "undo"; label: Line }
  | { action: "commit" | "cancel"; label: Line; held_id: string }
  /** Say this (an example sentence in `hint`) to carry on or fix it. */
  | { action: "say"; label: Line; hint: Line }
  /** A choice that answers a question: send `text` as `source: "choice"` with `job_id` / `create`. */
  | { action: "choose"; label: Line; text: string; job_id?: number; create?: boolean }
  | { action: "open_job"; label: Line; job_id: number }
  | { action: "open_chat"; label: Line; text: string }
  | { action: "retry" | "type" | "ask_manager" | "ok"; label: Line };

/** Every reply says: what happened, what was updated, whether it worked, why not, and what to do next. */
export type Receipt = {
  /** saved: kept. held: read back, not saved yet. answered: a read. needs_input: asks a choice. done: an action
   * finished (undo, the OK). failed: nothing was saved. */
  status: "saved" | "held" | "answered" | "needs_input" | "done" | "failed";
  /** true: it worked. false: it failed. null: waiting for the user's choice. */
  ok: boolean | null;
  /** Whether anything was written to the database. */
  saved: boolean;
  /** What happened, in both scripts (the reply). */
  what: Line;
  /** What was updated: each field with its old and new value (from is null for a new value). */
  changes: { field: string; label: Line; from: string | number | null; to: string | number }[];
  created: { type: "job" | "payment" | "items"; id: number | null; label: Line }[];
  updated: { type: "job"; id: number; label: Line }[];
  removed: { type: "job" | "update"; id: number | null; label: Line }[];
  /** Why it failed: a stable code (no_open_job, not_understood, not_allowed, job_locked, undo_refused, ...). */
  reason: { code: string; text: Line } | null;
  /** The sentence was saved but something was not clear (amount_unclear, two_amounts). */
  warnings: { code: string; text: Line }[];
  next: NextAction[];
  /** The job as it stands now, its line items and its money, when the reply is about a job. */
  job: JobSummary | null;
  items: { id: number; description: string; amount: number; minutes: number | null }[];
  money: {
    total: number;
    paid: number;
    advance: number;
    due_amount: number;
    payment: JobSummary["payment"];
  } | null;
};

/** `screen` of POST /api/say: where the sentence was said. `job` needs `job_id`; `community` also reads the Community commands (backend/src/say/communityVoice.ts). */
export type SayScreen = "jobs" | "job" | "home" | "summary" | "mywork" | "community";
export type SayResponse = {
  mode: Mode;
  transcript: string | null;
  /** A voice-control result that must be handled by the client, never by the job parser. */
  control?: "stop_listening";
  /** With `control`: a held read-back of this session was cancelled by the stop (nothing was saved). */
  held_cancelled?: boolean;
  /** A held read-back is still waiting (the sentence said now was silence or could not be heard): keep its
   * countdown. `remaining_ms` is what is left of its commit_after_ms, 0 when that has passed. */
  held_pending?: { id: string; remaining_ms: number };
  /** Held responses only. `required`: a person must say or tap yes; the server never saves it on its own (the
   * sweep cancels it). `reasons`: short codes (removal, amount_unusual, money_check, received_over_bill,
   * numbers_repaired), never user text. */
  review?: { required: boolean; reasons: string[] };
  /** Spoken sentences (audio) only: the speech engine that heard it and how long it took. */
  stt?: { provider: "sarvam" | "elevenlabs" | "whisper"; ms: number };
  intent: string;
  reply: Line | null;
  /** Only for a reply drawn in two parts (reply 12: "2 जॉब मिले" then "जॉब खोलकर बोलिए।"); reply is still whole. */
  reply_parts?: { title: Line; line: Line };
  card: Card | null;
  ms: { stt: number; nlu: number; total: number };
  /** Read back, then save: present only when the request sent `hold=true` and the sentence would change something.
   * Nothing is saved yet; `reply` is the read-back. Commit, cancel, or say nothing for `commit_after_ms`. */
  held?: { id: string; commit_after_ms: number };
  /** The detailed answer: what happened, what changed, success or failure, why, and what to do next. */
  receipt?: Receipt;
  /** The sentence with its amounts, phone numbers and customer name marked, so a wrong one is caught at a glance. */
  heard?: Heard | null;
  /** A Hisaab question said on the main mic, answered in this reply with the same chart-ready result the chat
   * draws (`reply` is its spoken line too). Absent for anything else. The `open_chat` card still comes with it
   * for older apps; an app that reads `insight` need not call /api/ask. */
  insight?: { reply: Line; result: InsightResult };
  /** The language the speaker used (hi, en, kn, bn or ta), so the reply can be shown in it. Absent when nothing was said. */
  reply_lang?: "hi" | "en" | "kn" | "bn" | "ta";
};

export type Heard = {
  text: string;
  spans: { start: number; end: number; kind: "money" | "phone" | "name"; value?: number }[];
};

/** POST /api/held/:id/commit and /cancel. Safe to repeat: a second call answers what the first did. */
export type HeldResult = { status: "committed" | "cancelled"; response: SayResponse | null };

/** GET /api/summary (P1 item 3): the four tiles, each with the jobs behind it, and today's line. The spoken counts
 * (reply 34) are the lengths of these lists. `kind` says which screen it is: "manager" for a team shop (any role;
 * the Summary tab is for the manager), "solo" for a one-person shop (H4, W15). */
type SummaryBase = {
  tiles: {
    open: JobSummary[];
    overdue: JobSummary[];
    waiting_parts: JobSummary[];
    awaiting_ok: JobSummary[];
  };
  today: {
    open: number;
    waiting_parts: number;
    completed_today: number;
    line: Line;
    /** Manager only: updates saved today and jobs opened today, and the sentence "2 jobs completed, 6 updates, 1 new
     * job." made from them. */
    updates?: number;
    new_jobs?: number;
    day_line?: Line;
  };
  /** The tiles' counts (H1, W14). to_confirm is the awaiting_ok tile's length. */
  counts: { open: number; overdue: number; waiting_parts: number; to_confirm: number };
  /** The shop's profit this India month: the jobs completed this month, billed less what the work cost (a job with
   * no cost said counts its whole bill). Null for a technician. */
  profit: { month: string; amount: number } | null;
};
/** GET /api/customers/:id, the web customer page ("All jobs here"): the customer, every job newest first, the
 * totals, and the newest job in full. 404 for a customer of another shop. */
export type CustomerPage = {
  customer: {
    id: number;
    name: string;
    name_hi: string;
    place: string | null;
    place_hi: string | null;
    phone: string | null;
    /** The day of the first job ("Customer since Aug 2026"). */
    since: string | null;
  };
  jobs: JobSummary[];
  /** earned: the bills of completed jobs. pending: what is still due on them. */
  stats: { jobs: number; earned: number; paid: number; pending: number };
  latest: JobDetail | null;
};

/** One row of the manager's "By technician" lane. current_job: the technician's job in progress (the newest one); null
 * when they have none. idle_since: with no current job, when their last job of today was completed (ISO); null when
 * they have finished nothing today. Both are null for a technician with nothing started. */
export type ByTechnician = {
  id: number;
  name: string;
  name_hi: string;
  open: number;
  done_today: number;
  current_job: {
    job_id: number;
    number: number;
    customer: string | null;
    customer_hi: string | null;
    vehicle: string | null;
    vehicle_hi: string | null;
    /** The newest update that said the work is in progress (ISO). */
    since: string | null;
  } | null;
  idle_since: string | null;
};

export type ManagerSummary = SummaryBase & {
  kind: "manager";
  /** H1: the jobs awaiting the OK, the same list as tiles.awaiting_ok. */
  to_confirm: JobSummary[];
  /** H1 "By technician": each technician, and anyone else with open jobs, by open jobs. */
  by_technician: ByTechnician[];
  /** The cost requests waiting for the manager's OK, oldest first, each with its job. */
  cost_requests: {
    update_id: number;
    job: JobSummary;
    author: string;
    author_hi: string;
    at: string;
    amount: number | null;
    text: Line | null;
  }[];
  /** Money pending on the shop's jobs (a part-paid job counts what is still due): the sum and the jobs. */
  pending: { total: number; jobs: JobSummary[] };
};
/** A solo worker's summary (H4, W15, gap doc D3): the money fields sit at the top level, beside the tiles. */
export type SoloSummary = SummaryBase & { kind: "solo" } & Money;
export type Summary = ManagerSummary | SoloSummary;
/** All in rupees. `month` is this India month ("2026-11"). received: jobs completed this month and paid. jobs: jobs
 * completed this month. pending and pending_jobs: every job with payment pending, of any month, newest first.
 * weeks: the last four Monday-to-Sunday weeks, oldest first, the current one last; earned is the total of the jobs
 * completed in the week, paid or not. */
export type Money = {
  month: string;
  received: number;
  pending: number;
  jobs: number;
  pending_jobs: JobSummary[];
  weeks: { from: string; to: string; earned: number }[];
};
/** POST /api/jobs/:id/confirm (P1 item 3): the manager's OK by tap. Answers SayResponse. POST /api/jobs/confirm
 * with the same body is "All good" (H1): the OK on every job awaiting it. */
export type ConfirmRequest = { client_id: string };
export type CostReason = "customer_refused" | "wrong_amount" | "not_needed";
/** POST /api/updates/:id/decision (P1 item 6, I2, I3): the manager's answer to a cost request. reason is
 * required with sent_back and not allowed with approved. Answers SayResponse; it is not undone. */
export type DecisionRequest = {
  client_id: string;
  decision: "approved" | "sent_back";
  reason?: CostReason;
};
/** POST /api/jobs/:id/payment (P1 item 5, the मिले button of H4 and H5): the pending payment received. Answers
 * SayResponse with a saved card (H6), undone by /api/undo. */
export type PaymentRequest = { client_id: string };

/** POST /api/jobs/:id/costs: one more part the work cost the shop. The owner's or the manager's (a technician gets
 * 403 not_allowed). description 1 to 80 characters, amount whole rupees 1 to 999999999. Answers SayResponse with a
 * saved card, undone by /api/undo; the same client_id answers once. */
export type CostAddRequest = { client_id: string; description: string; amount: number };

export type ApiError = {
  error:
    | "bad_request"
    | "no_session"
    | "bad_login"
    | "not_found"
    | "in_progress"
    | "too_large"
    | "too_many" // 413, more jobs in one bulk delete than the cap
    | "slow_down"
    | "server_error"
    | "mobile_taken" // 409, sign-up with a number that has an account
    | "bad_team_code" // 404, sign-up with a team code no team has
    | "otp_expired" // 401, no open code for the number, or the code ran out
    | "otp_cap" // 429, too many SMS codes today (the app's cap, a number's cap or the provider's)
    | "otp_failed" // 503, the SMS provider could not be reached
    | "already_taken" // 409, a Community job offer someone else took first
    | "not_allowed"; // 403, a technician asks for Hisaab or the chat (P1 items 10 and 11)
};

/** GET /api/hisaab (P1 item 10, design 6.7): the six insights. Months are calendar months in India time; "this
 * month" runs to today. work_types[].type is an id of shared/workTypes.ts ("other" for other work). people is the
 * three regular customers of the last six months (solo), or this month's jobs per technician (team). */
export type Hisaab = {
  month: string; // "2026-11"
  earned: {
    value: number;
    jobs: number;
    average: number | null;
    last_month: number;
    /** Ready to show: "₹14,250", "21 jobs · ₹679 per job", "October ₹16,900". */
    value_label: string;
    summary: Line;
    last_month_line: Line;
  };
  spent: { value: number; kept: number; value_label: string; kept_label: string };
  pending: { value: number; jobs: number; value_label: string; jobs_label: Line };
  /** The last six, oldest first. `label` is the axis name ("Jun" / "जून"); `earned_pct` and `spent_pct` are bar
   * lengths, 0 to 100, against the largest value shown. */
  months: {
    month: string;
    earned: number;
    spent: number;
    label: Line;
    earned_label: string;
    spent_label: string;
    earned_pct: number;
    spent_pct: number;
  }[];
  /** This month: the top four, then "other". `pct` is the bar against the largest. */
  work_types: {
    type: string;
    jobs: number;
    value: number;
    label: Line;
    jobs_label: Line;
    value_label: string;
    pct: number;
  }[];
  people: {
    kind: "customers" | "technicians";
    rows: {
      id: number;
      name: string;
      name_hi: string;
      jobs: number;
      /** What was charged. `cost`: what the work cost the shop. `profit`: charged less cost. */
      value: number;
      cost: number;
      profit: number;
      jobs_label: Line;
      value_label: string;
      cost_label: string;
      profit_label: string;
      pct: number;
    }[];
  };
  /** "Nov 1 – 28, 2026": the days this Hisaab covers. */
  range: Line;
  /** The lifetime totals at the top of Insights (`from` is the first record, `to` today): billed, cost, profit and all unpaid
   * money. `months` is the chart under them: each month of `months_from`..`months_to` (the days asked for with
   * ?from=&to=, else the last six months), with what was billed, what it cost and what was kept. */
  totals?: {
    from: string;
    to: string;
    months_from: string;
    months_to: string;
    range: Line;
    jobs: number;
    billed: number;
    cost: number;
    profit: number;
    pending: number;
    billed_label: string;
    cost_label: string;
    profit_label: string;
    pending_label: string;
    jobs_label: Line;
    pending_jobs_label: Line;
    months: {
      month: string;
      label: Line;
      billed: number;
      cost: number;
      profit: number;
      billed_label: string;
      cost_label: string;
      profit_label: string;
      billed_pct: number;
      cost_pct: number;
    }[];
  };
  /** "November 2026": the month shown, for the web picker's button. */
  month_label: Line;
  /** Every month from the first record to now, newest first, for the picker. */
  available_months: { month: string; label: Line }[];
};

// The chat (P1 item 11, design 6.7). The model, or the no-key rules, only read a question into an InsightQuery;
// code checks it, counts it and words the answer from templates.
export type Measure = "earned" | "spent" | "kept" | "pending" | "jobs" | "average";
export type GroupBy =
  | "none"
  | "month"
  | "week"
  | "work_type"
  | "customer"
  | "technician"
  | "payment";
export type PeriodAsked =
  | {
      kind: "named";
      name:
        | "today"
        | "yesterday"
        | "this_week"
        | "last_week"
        | "this_month"
        | "last_month"
        | "this_year";
    }
  | { kind: "last_n"; unit: "days" | "weeks" | "months"; n: number }
  | { kind: "month"; month: number; year: number | null }
  | { kind: "range"; from: string; to: string };
/** period null: none was said. Then pending counts any date, a series the last six months, the rest this month.
 * Refs: customer_ref "c" + customer id, technician_ref "u" + user id, as sent to the model. */
export type InsightQuery = {
  measures: Measure[];
  group_by: GroupBy;
  period: PeriodAsked | null;
  compare_to: PeriodAsked | null;
  filter: {
    customer_ref?: string;
    work_type?: string;
    technician_ref?: string;
    payment?: "received" | "pending";
  };
  limit: number | null;
};
/** India days, both ends included, with the label every answer names. */
export type Period = {
  from: string;
  to: string;
  label_hi: string;
  label_en: string;
  /** kn, bn, ta: draft, needs native review. A reader falls back to label_en. */
  label_kn?: string;
  label_bn?: string;
  label_ta?: string;
};
/** table rows: label is a customer's or member's name, a work type id of shared/workTypes.ts, or a payment
 * ("received", "pending", "none"); value is money, also when measure is "jobs" (rows are then ordered by jobs). */
/** What the Ask report draws besides the figures, all counted by code (insights/askDetail.ts). Every field is
 * optional: an answer kept before these existed, or one the count could not enrich, has none. Words are made by
 * the app in the user's language: only days, ids, names and numbers travel here. */
export type AskDetail = {
  /** what the answer is about: "kept" when profit was asked (the measures hold kept) */
  focus: Measure;
  /** the focus measure per day, week (Monday) or month over the period, empty buckets included */
  trend?: { unit: "day" | "week" | "month"; points: { at: string; value: number }[] };
  /** the same measure over the period before (same length, or the month before a whole month) */
  prev?: { from: string; to: string; value: number };
  /** the best point of the trend */
  best?: { at: string; value: number };
  /** what jobs charged and what parts cost, over the period */
  parts?: { revenue: number; cost: number };
  /** finished jobs of the period by profit: the best and the worst (never the same job twice) */
  jobs?: { top: JobProfit[]; low: JobProfit[] };
  /** who owes, most first: with the days since the oldest due */
  owed?: { id: number | null; name: string | null; jobs: number; value: number; days: number }[];
  /** a table's whole total (the rows shown may be the top few) */
  total?: { value: number; jobs: number };
  /** ids of follow-up questions the app words in the user's language */
  followups: string[];
};
export type JobProfit = {
  id: number;
  name: string | null;
  revenue: number;
  cost: number;
  profit: number;
};
export type InsightResult = (
  | {
      kind: "figures";
      period: Period;
      figures: { measure: Measure; value: number | null }[];
      jobs: number;
    }
  | {
      kind: "table";
      period: Period;
      measure: Measure;
      rows: { label: string; jobs: number; value: number }[];
    }
  | {
      kind: "series";
      period: Period;
      unit: "month" | "week";
      measures: Measure[];
      rows: { label: string; values: number[] }[];
    }
  | {
      kind: "compare";
      measure: Measure;
      now: { period: Period; value: number };
      before: { period: Period; value: number };
    }
) & { detail?: AskDetail };
/** A Community answer in the chat (backend/src/ask/community.ts): a rate, the open job offers, or who has a part.
 * Never a customer name, amount or job id of another shop; phone only when the member shows it. */
export type AskCommunityRow = {
  text: string;
  by: string;
  area: string;
  phone: string | null;
  extra: string | null;
};
export type AskCommunity =
  | {
      kind: "rate";
      group: "parts" | "labour";
      rate: {
        item: string;
        low: number;
        high: number;
        reports: number;
        yours: number | null;
        verdict: "over" | "under" | "in" | null;
        diff: number;
      } | null;
    }
  | { kind: "jobs" | "parts" | "people" | "mine"; rows: AskCommunityRow[] } // jobs: extra is the day; parts: the price text (an ask: none); mine: extra is "waiting" or "taken", by the taker
  // where the caller's own price is over (parts) or under (labour) the area range
  | {
      kind: "over" | "under";
      rows: { item: string; low: number; high: number; yours: number; diff: number }[];
    };
/** POST /api/ask: multipart like /api/say (client_id, and text or the file field audio), or JSON
 * { client_id, text }. Solo and manager only; a technician gets 403 not_allowed. */
export type AskResponse = {
  mode: Mode;
  transcript: string | null;
  reply: Line;
  result: InsightResult | null;
  community?: AskCommunity;
  ms: { stt: number; nlu: number; total: number };
};
/** GET /api/ask: { messages: ChatMessage[] }, the user's last 50, oldest first. An app message carries its reply
 * lines and result; a user message has reply and result null. */
export type ChatMessage = {
  id: number;
  role: "user" | "app";
  text: string;
  reply: Line | null;
  result: InsightResult | null;
  community?: AskCommunity;
  at: string;
};

/** "self" until the manager's OK on a team job, then "employer". Labels in STAMPS (shared/strings.ts). */
export type Stamp = "self" | "employer";
/** GET /api/me/work (P1 item 8, J1 and W17): the user's own completed jobs, newest first. A job is the user's when
 * it is assigned to them, or, unassigned, when they said it was finished. at: when it was completed. work: the
 * newest work done, else finding, in both scripts; null when none was said. passport_url: LIVE_URL + "/p/" + the
 * token, or the relative "/p/<token>" when LIVE_URL is empty; the web app reads the token from it. */
export type MyWork = {
  count: number;
  /** The stamps counted, and the day of the first job ("since Jun 2026"). */
  counts: { employer: number; self: number; since: string | null };
  /** "since Jun 2026" / "जून 2026 से"; null with no jobs. */
  since_label: Line | null;
  rows: {
    job_id: number;
    /** The job number ("141"), and the completion day ready to show ("Today", "Nov 28"). */
    number: number;
    date_label: Line;
    at: string;
    customer: string | null;
    customer_hi: string | null;
    vehicle: string | null;
    vehicle_hi: string | null;
    work: Line | null;
    stamp: Stamp;
  }[];
  passport_url: string;
  /** The token alone: the last part of passport_url, for a screen that builds the link on its own origin. */
  passport_token: string;
};
/** GET /api/passport/:token (P1 item 8, J2), no session needed: the same rows with no customer, vehicle, price
 * or phone. An unknown token answers 404 not_found; too many unknown tokens from one address, 429 slow_down. */
export type Passport = {
  name: string;
  name_hi: string;
  trade: Line;
  count: number;
  /** The stamps counted, as on MyWork; no customer, price or phone is ever in a passport. */
  counts: { employer: number; self: number };
  since_label: Line | null;
  rows: { at: string; date_label: Line; work: Line | null; stamp: Stamp }[];
};

/** GET /api/hints?screen=jobs|job|hisaab|ask|first_run: sentences worth saying on this screen, for the role. The
 * app draws them as "Try saying" chips; tapping one sends `say` as typed text. */
export type Hints = { screen: string; hints: { say: Line; why: Line }[] };

/** GET /api/brief: the morning line the app says first ("3 jobs due today, ₹1,450 pending"). `line` is null when
 * there is nothing to say. `say` are follow-up sentences ("yaad dila do") for chips. */
export type Brief = {
  line: Line | null;
  due_today: number;
  late: number;
  pending_total: number | null;
  pending_jobs: { job_id: number; title: Line; due_amount: string }[];
  say: { say: Line; why: Line }[];
};

/** GET /api/today: the value strip ("12 sentences, 5 jobs saved, ₹4,300 noted, about 48 taps saved"). `taps_saved`
 * is an estimate (four taps a sentence). `money` is null for a technician. */
export type TodayStrip = {
  sentences: number;
  jobs_saved: number;
  money: number | null;
  taps_saved: number;
  line: Line;
  month: { sentences: number; jobs: number; money: number | null; line: Line };
};

/** GET /api/jobs/:id/bill?kind=bill|remind: the message to send the customer, ready for WhatsApp. `wa_url` needs the
 * customer's phone and `upi_url` needs UPI_ID in the server's environment and money still due; each is null
 * otherwise. Not for a technician. */
export type BillMessage = {
  kind: "bill" | "remind";
  text: Line;
  phone: string | null;
  wa_url: string | null;
  upi_url: string | null;
  due: number;
};

/** GET /api/jobs: the rows shown (filtered by ?tab= and ?q=), the tab counts of the whole shop, and the rows grouped
 * by India day with the header ready ("Today · Sat, Nov 28"). Rows inside a group keep the list's order. */
export type JobList = {
  jobs: JobSummary[];
  counts: Record<
    | "all"
    | "open"
    | "finished"
    | "new"
    | "in_progress"
    | "waiting_parts"
    | "late"
    | "completed_today"
    | "pending"
    | "this_week"
    | "mine",
    number
  >;
  groups: { day: string; label: Line; ids: number[] }[];
};

// ---------------------------------------------------------------- Web Home, layout A (docs/design/web-home-api.md)

/** What one line of the day's timeline is. work: a finding or work note; bill: a bill said; payment: money received;
 * cost: money the work cost; request: a cost request; decision: the manager's answer to one; done: a job finished;
 * confirmed: the manager's OK. */
export type DayFeedKind =
  | "job_new"
  | "work"
  | "bill"
  | "payment"
  | "cost"
  | "request"
  | "decision"
  | "done"
  | "confirmed";
export type DayFeedItem = {
  /** Stable key for a list, e.g. "u12" (an update), "j7:done" (a job event). */
  key: string;
  kind: DayFeedKind;
  at: string;
  job_id: number;
  number: number;
  customer: string | null;
  customer_hi: string | null;
  vehicle: string | null;
  vehicle_hi: string | null;
  /** Who did it; null when unknown (a job with nobody on it). */
  by: string | null;
  by_hi: string | null;
  /** The sentence or the work, in both scripts; null when there is none. */
  text: Line | null;
  /** bill, payment, cost, request: the rupees; null otherwise. */
  amount: number | null;
  /** request and decision: where the request stands; null otherwise. */
  decision: "pending" | "approved" | "sent_back" | null;
  reason: string | null;
};
/** GET /api/home/day: the manager's and the solo owner's day, oldest first. A technician gets 403 not_allowed. */
export type HomeDay = {
  /** This India day, "2026-12-12". */
  day: string;
  totals: {
    jobs_done: number;
    jobs_new: number;
    updates: number;
    money_in: number;
    money_out: number;
  };
  feed: DayFeedItem[];
  /** Who owes the shop money, oldest first: one row a customer. */
  owed: {
    customer_id: number | null;
    customer: string | null;
    customer_hi: string | null;
    total: number;
    jobs: number;
    /** The newest job still owing: the one a reminder is about (GET /api/jobs/:id/bill?kind=remind). */
    job_id: number;
    /** Whole days since the oldest owing job was completed, or created when it never was; 0 = today. */
    oldest_days: number;
  }[];
  /** Finished jobs with no bill said yet, newest first (at most 20). */
  no_bill: JobSummary[];
  /** Jobs not finished and due today or tomorrow, by day then visit time (at most 20). */
  upcoming: JobSummary[];
};

/** One job on a technician's Home. No money field exists on it. address is always null (only the customer's place
 * is stored); a customer phone is never sent. */
export type TechHomeJob = {
  job_id: number;
  number: number;
  status: JobStatus;
  customer: string | null;
  customer_hi: string | null;
  vehicle: string | null;
  vehicle_hi: string | null;
  plate_last4: string | null;
  place: string | null;
  place_hi: string | null;
  address: null;
  /** What was asked for (the complaint), "what to do"; null when none was said. */
  complaint: Line | null;
  /** The newest live note on the job (work, finding or need), money cut out; null when none. */
  last_update: { at: string; text: Line | null } | null;
  due: string | null;
  visit_time: string | null;
  /** The newest update that said the work is in progress (ISO); null before it was started. */
  started_at: string | null;
  /** The minutes said on the job's tasks, added up; null when none was said. */
  minutes_spent: number | null;
  completed_at: string | null;
  /** Finished and the manager has not given the OK yet. */
  awaiting_ok: boolean;
  /** In progress and no work or finding of mine said on it today: it waits for my update. */
  needs_update: boolean;
};
/** GET /api/me/home: a technician's day. Technician only (manager and solo get 403 not_allowed). jobs: the jobs given
 * to me that are not finished, then the ones I finished today, in day order: finished (oldest first), then
 * in progress, then the rest by due day and visit time. */
export type TechHome = {
  day: string;
  jobs: TechHomeJob[];
  /** The job in progress (the newest started), and the next one to start (status "new", earliest due and visit time). */
  current: TechHomeJob | null;
  next: TechHomeJob | null;
  counts: {
    /** jobs given to me that are not finished, plus the ones I finished today. */
    today: number;
    done_today: number;
    /** Finished in the last 7 India days, today included. */
    done_week: number;
    /** jobs with needs_update. */
    needs_update: number;
    /** My cost requests not answered yet. */
    requests_open: number;
  };
  /** Finished jobs a day, the last 7 India days, oldest first, today last. */
  week: { day: string; done: number }[];
};
/** GET /api/me/requests: the cost requests I sent, newest first (at most 50). Technician only. The amount is never
 * sent. */
export type TechRequests = {
  requests: {
    update_id: number;
    job_id: number;
    number: number;
    customer: string | null;
    customer_hi: string | null;
    vehicle: string | null;
    vehicle_hi: string | null;
    /** What I asked for ("a new tyre"), money cut out. */
    text: Line | null;
    at: string;
    decision: "pending" | "approved" | "sent_back";
    reason: string | null;
    decided_at: string | null;
    decided_by: string | null;
    decided_by_hi: string | null;
  }[];
};

/** Community (docs/design/community-proposal-2026-12-13.html). A member as others see them; phone is null when they hide it. */
export type CommunityPerson = {
  user_id: number;
  name: string;
  trade: string;
  area: string;
  phone: string | null;
  free: boolean;
};
export type CommunityRate = {
  item: string;
  low: number;
  high: number;
  /** How many prices stand behind the range: the seeded pool plus members' own jobs. */
  reports?: number;
  yours: number | null;
  verdict: "over" | "under" | "in" | null;
  diff: number;
};
/** customer: only for the taker (taken_by_me) and the owner (my_offers); never in `text`. taker: my_offers only. */
export type CommunityOffer = {
  id: number;
  text: string;
  trade: string;
  area: string;
  day: string; // "today", "tomorrow" or a date
  by: CommunityPerson;
  status: "open" | "taken";
  mine: boolean;
  taken_by_me: boolean;
  customer: string | null;
  taker?: CommunityPerson | null;
};
export type CommunityPart = {
  id: number;
  text: string;
  price_text: string | null;
  by: CommunityPerson;
  mine: boolean;
};
export type CommunityAsk = {
  id: number;
  text: string;
  by: CommunityPerson;
  mine: boolean;
  have: CommunityPerson[];
  i_have: boolean;
};
export type Community = {
  area: string;
  members: number;
  sample: true;
  me: {
    user_id: number;
    name: string;
    trade: string;
    area: string;
    free: boolean;
    show_phone: boolean;
    can_offer: boolean;
  };
  jobs_today: number;
  rates: { parts: CommunityRate[]; labour: CommunityRate[] };
  offers: CommunityOffer[];
  my_offers: CommunityOffer[];
  my_open_jobs: { job_id: number; work: string; customer: string }[];
  parts: CommunityPart[];
  asks: CommunityAsk[];
  people: CommunityPerson[];
};
export type CommunityProfile = CommunityPerson & {
  does: string | null;
  since: string;
  shared: { taken: number; given: number };
  parts: { id: number; text: string; price_text: string | null }[];
};
export type CommunityPostRequest = {
  kind: "job_offer" | "part_have" | "part_ask";
  text?: string;
  price_text?: string;
  job_id?: number;
};
/** share_work: count = jobs today, amount = other members free today. */
export type CommunityAction = {
  id: "service_due" | "parts_over" | "rate_under" | "share_work";
  count?: number;
  amount?: number;
  item?: string;
  low?: number;
  high?: number;
  yours?: number;
};
