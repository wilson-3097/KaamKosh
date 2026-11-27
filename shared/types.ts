// The request and response types of design section 8. Apps and the API import these and nothing else of each other.

export type Mode = { speech: "sarvam" | "none"; nlu: "model" | "rules"; limited: boolean };
export type Health = { mode: Mode; version: string };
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
  shop: { id: number; name: string; kind: "solo" | "team" };
  mode: Mode;
  features: Feature[];
};
export type LoginRequest = { mobile: string; otp: string };
export type LoginResponse = Me & { token: string };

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
  amount_kind: "charged" | "estimate" | "total" | "payment" | null;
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

export type ApiError = {
  error:
    | "bad_request"
    | "no_session"
    | "bad_login"
    | "not_found"
    | "in_progress"
    | "too_large"
    | "slow_down"
    | "server_error";
};
