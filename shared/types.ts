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
};
export type Me = {
  user: UserRef;
  /** team_code (P1 item 9): the code teammates type to join, for the account sheet. Set only for a team's manager. */
  shop: { id: number; name: string; kind: "solo" | "team"; team_code: string | null };
  mode: Mode;
  features: Feature[];
};
export type LoginRequest = { mobile: string; otp: string };
export type LoginResponse = Me & { token: string };

/** POST /api/signup (P1 item 9, J3): mobile is read like LoginRequest.mobile. 409 mobile_taken if it has an account. */
export type SignupRequest = { name: string; mobile: string };
/** The test OTP, shown on the OTP step (J4) and labelled as pretend. It stays the account's OTP for later logins. */
export type SignupResponse = { otp: string };
/** POST /api/signup/verify (J4 and J5). Answers LoginResponse, so the app skips a second login. A wrong or expired
 * OTP: 401 bad_login. kind "team" joins the shop with that team_code as a technician; no such code: 404
 * bad_team_code. trade (solo only) defaults to "general". */
export type SignupVerifyRequest = {
  mobile: string;
  otp: string;
  kind: "solo" | "team";
  team_code?: string;
  trade?: Trade;
};

export type JobSummary = {
  id: number;
  number: number;
  customer: string | null;
  customer_hi: string | null;
  vehicle: string | null;
  vehicle_hi: string | null;
  plate_last4: string | null;
  status: JobStatus;
  total: number;
  payment: "received" | "pending" | null;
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
  /** Latest activity: the newest live update, else the job's creation. For day groups. */
  at: string;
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
  amount_kind: "charged" | "estimate" | "total" | "payment" | null;
  payment: "received" | "pending" | null;
  status: JobStatus | null;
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
  };
  timeline: TimelineItem[];
  changes: ChangeItem[]; // P1 item 2, newest first
};
/** PATCH /api/jobs/:id (P1 item 2): fix a field by typing, such as a misheard name. Answers SayResponse. */
export type JobEdit = {
  client_id: string;
  field: "customer" | "vehicle" | "complaint";
  value: string;
};

export type Card =
  | {
      kind: "saved";
      job: JobSummary;
      changes: { field: string; value: string | number }[];
      /** The box's text in both scripts: the work (else the finding), then the need; a new job's complaint. */
      line: Line | null;
      can_undo: boolean;
      /** Replies 3, 4 and 5 ("दो रकम सुनीं, 500 रखी।"), drawn apart from the box (D4, D5); also inside `reply`. */
      note: Line | null;
      /** A corrected amount's old value, drawn struck through (G5); null for anything else. */
      old_amount: number | null;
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
        payment: "received" | "pending" | null;
        job_id: number | null;
        /** A row that is a job (D1, counts, the OK, money pending): the job as on the list, for its row and marks. */
        job?: JobSummary;
        /** History rows only: the row's text in both scripts (the title is the raw text). */
        text?: Line;
        /** History rows only (C5, C6): when, who, and the update's own amount kind and status for the marks. */
        at?: string;
        author?: string;
        author_hi?: string;
        amount_kind?: "charged" | "estimate" | "total" | "payment" | null;
        status?: JobStatus | null;
      }[];
      /** The OK (H2): true when the Undo button undoes it. */
      can_undo?: boolean;
    }
  | {
      kind: "question";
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
      }[];
    }
  | { kind: "done" }
  /** doubt: true for "which job?" and "no job by that name" (D2, D3: an amber badge), false for errors (E1, E2: red). */
  | { kind: "error"; retry: boolean; doubt: boolean }
  | { kind: "open_chat"; text: string };
export type SayResponse = {
  mode: Mode;
  transcript: string | null;
  intent: string;
  reply: { hi: string; en: string } | null;
  /** Only for a reply drawn in two parts (reply 12: "2 जॉब मिले" then "जॉब खोलकर बोलिए।"); reply is still whole. */
  reply_parts?: { title: Line; line: Line };
  card: Card | null;
  ms: { stt: number; nlu: number; total: number };
};

/** GET /api/summary (P1 item 3): the manager's four tiles, each with the jobs behind it, and today's line.
 * The spoken counts (reply 34) are the lengths of these lists. */
export type Summary = {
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
    line: { hi: string; en: string };
  };
  /** The tiles' counts (H1, W14). to_confirm is the awaiting_ok tile's length. */
  counts: { open: number; overdue: number; waiting_parts: number; to_confirm: number };
  /** Team shops (H1): the jobs awaiting the OK, the same list as tiles.awaiting_ok. Null for a solo worker. */
  to_confirm: JobSummary[] | null;
  /** Team shops (H1 "By technician"): each technician, and anyone else with open jobs, by open jobs. Null solo. */
  by_technician: { id: number; name: string; name_hi: string; open: number }[] | null;
  /** Solo workers (H4, W15, gap doc D3). Null for a team shop. */
  money: Money | null;
};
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

export type ApiError = {
  error:
    | "bad_request"
    | "no_session"
    | "bad_login"
    | "not_found"
    | "in_progress"
    | "too_large"
    | "slow_down"
    | "server_error"
    | "mobile_taken" // 409, sign-up with a number that has an account
    | "bad_team_code"; // 404, sign-up with a team code no team has
};
