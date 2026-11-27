// The request and response types of design section 8. Apps and the API import these and nothing else of each other.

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
export type UserRef = {
  id: number;
  name: string;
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
  vehicle: string | null;
  plate_last4: string | null;
  status: JobStatus;
  total: number;
  payment: "received" | "pending" | null;
  due: string | null;
  is_repeat: boolean;
  assignee: string | null;
  overdue: boolean;
  confirmed: boolean;
  completed_at: string | null;
};
export type TimelineItem = {
  id: number;
  author: string;
  at: string;
  transcript: string;
  diagnosis: string | null;
  work_done: string | null;
  needs: string | null;
  amount: number | null;
  amount_kind: "charged" | "estimate" | "total" | "payment" | "cost" | null; // cost: a parts cost (P1 item 10)
  payment: "received" | "pending" | null;
  status: JobStatus | null;
  deleted_by: string | null;
  deleted_at: string | null;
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
  at: string;
};
export type JobDetail = {
  job: JobSummary & { complaint: string | null };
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
      can_undo: boolean;
    }
  | {
      kind: "answer";
      about: {
        customer: string;
        vehicle: string | null;
        place: string | null;
        count: number;
      } | null;
      list: {
        title: string;
        subtitle: string;
        amount: number | null;
        payment: "received" | "pending" | null;
        job_id: number | null;
      }[];
    }
  | {
      kind: "question";
      choices: {
        title: string;
        subtitle: string;
        text: string;
        job_id?: number;
        create?: boolean;
      }[];
    }
  | { kind: "done" }
  | { kind: "error"; retry: boolean }
  | { kind: "open_chat"; text: string };
export type SayResponse = {
  mode: Mode;
  transcript: string | null;
  intent: string;
  reply: { hi: string; en: string } | null;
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
};
/** POST /api/jobs/:id/confirm (P1 item 3): the manager's OK by tap. Answers SayResponse. */
export type ConfirmRequest = { client_id: string };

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
    | "bad_team_code" // 404, sign-up with a team code no team has
    | "not_allowed"; // 403, a technician asks for Hisaab or the chat (P1 items 10 and 11)
};

/** GET /api/hisaab (P1 item 10, design 6.7): the six insights. Months are calendar months in India time; "this
 * month" runs to today. work_types[].type is an id of shared/workTypes.ts ("other" for other work). people is the
 * three regular customers of the last six months (solo), or this month's jobs per technician (team). */
export type Hisaab = {
  month: string; // "2026-11"
  earned: { value: number; jobs: number; average: number | null; last_month: number };
  spent: { value: number; kept: number };
  pending: { value: number; jobs: number };
  months: { month: string; earned: number; spent: number }[]; // the last six, oldest first
  work_types: { type: string; jobs: number; value: number }[]; // this month: the top four, then "other"
  people: {
    kind: "customers" | "technicians";
    rows: { id: number; name: string; jobs: number; value: number }[];
  };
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
export type Period = { from: string; to: string; label_hi: string; label_en: string };
/** table rows: label is a customer's or member's name, a work type id of shared/workTypes.ts, or a payment
 * ("received", "pending", "none"); value is money, also when measure is "jobs" (rows are then ordered by jobs). */
export type InsightResult =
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
    };
/** POST /api/ask: multipart like /api/say (client_id, and text or the file field audio), or JSON
 * { client_id, text }. Solo and manager only; a technician gets 403 not_allowed. */
export type AskResponse = {
  mode: Mode;
  transcript: string | null;
  reply: { hi: string; en: string };
  result: InsightResult | null;
  ms: { stt: number; nlu: number; total: number };
};
/** GET /api/ask: { messages: ChatMessage[] }, the user's last 50, oldest first. An app message carries its reply
 * lines and result; a user message has reply and result null. */
export type ChatMessage = {
  id: number;
  role: "user" | "app";
  text: string;
  reply: { hi: string; en: string } | null;
  result: InsightResult | null;
  at: string;
};
