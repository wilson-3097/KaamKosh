# KaamKosh API map (backend at HEAD ed608ab, read 2026-11-28)

Sources read in full: `backend/src/app.ts`, `server.ts`, `config.ts`, `switches.ts`, `mode.ts`, `errors.ts`, `routes/{auth,signup,jobs,hisaab,work,say,ask}.ts`, `shopdb.ts`, `recompute.ts`, `insights/metrics.ts`, `say/{types,receipt,reply,replyAsk}.ts`, the dispatch of `say/pipeline.ts` and `summaryOf`/`tilesOf`/`moneyOf` in `say/apply.ts`, `seed.ts`, `seedHistory.ts`, `shared/{types,strings,trades,workTypes}.ts`, `docs/architecture/api_completion.md`, `docs/engineering/frontend-integration-notes.md`, `frontend/src/api/{index.js,types.js,errors.js}`, `frontend/src/api/live/{index.js,normalize.js,http.js}`.

Live check: `http://localhost:8081` (api container, image built 2026-11-28T16:21:01Z, i.e. after HEAD) and `http://localhost:8080` (nginx `web` container, image built 2026-11-28T09:37Z: it proxies `/api` fine but still serves the OLD frontend build).

---

## 0. The five things a screen builder must know first

1. **Every route in the code is served by the running API** (containers are NOT stale for the API). The `web` container's static frontend is the old build and must be rebuilt after the redesign.
2. **The live database is stale in one way**: it was seeded at 2026-11-28T09:40:10Z, before the `paid` / `advance` columns existed (commit 7f971b4, 20:05 IST). `schema.sql` adds them with `DEFAULT 0` and nothing backfills, so **every seeded job answers `paid: 0`, `advance: 0`, `due_amount == total`, even with `payment: "received"`** (e.g. Imran job 83: `total 200, payment "received", paid 0, due_amount 200`). `CustomerPage.stats` is wrong for the same reason (`paid: 0, pending: 1200` for a fully paid customer). The code is right (`deriveJob` would give `paid = total`); a reseed fixes it (`npm run seed:reset` or `docker compose down -v && docker compose up -d --build`). Until then: **bind "paid / pending" marks to `payment`, never to `due_amount > 0`**, or the whole list reads as unpaid.
3. **`mode.speech` is `"none"` and `mode.nlu` is `"rules"` on the running API** (no speech or model key reached the container). The mic must hide and the type box show; typed Hinglish is not translated, so `_t` pairs of new sentences hold the raw Latin words on both sides.
4. **The seam (`frontend/src/api/index.js`) has no call for 9 routes** the new screens need: customer page, merge, CSV export, hisaab (with month), chat history, chat ask, chat clear, held commit, held cancel. `say` also cannot send `hold` or `in_cancel_window`, and the live adapter swallows the `open_chat` card. See section 3.
5. **`frontend/src/api/types.js` is behind `shared/types.ts`**: missing `customer_id`, `paid`, `advance`, `due_amount`, `visit_time`, `payment: "partial"` on JobSummary; `items`, `earlier`, `neighbors`, `job.visit_number` on JobDetail; `done_today` on `by_technician`; `counts` on MyWork; `receipt`, `held` on SayResponse; `tiles`, `today` on Summary; `expires_at`, `timeout_reply` on QuestionCard. The live adapter spreads the raw answer (`{...job}`), so the fields DO arrive at the screens; only the typedefs lie.

---

## 1. Every route

Conventions (from `app.ts`, `errors.ts`, `auth.ts`):

- JSON in and out, body limit 10 KiB; `POST /api/say` and (optionally) `POST /api/ask` are `multipart/form-data` (1 file max, 300,000 bytes, 12 fields, 8 KiB per field).
- Auth: `Authorization: Bearer <token>` (regex `^Bearer (\S+)$`). Missing/unknown token: `401 {"error":"no_session"}`.
- Errors are always `{ "error": code }`. Codes (`ApiError` in shared/types.ts): `bad_request` 400, `no_session` 401, `bad_login` 401, `not_allowed` 403, `not_found` 404, `bad_team_code` 404, `in_progress` 409, `mobile_taken` 409, `too_large` 413, `slow_down` 429 (+ `Retry-After` seconds), `server_error` 500/503. Unknown `/api/*` path: `404 not_found`. Any other 4xx Fastify error is collapsed to `400 bad_request`.
- Every response carries `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: SAMEORIGIN`.
- CORS only for origins in `CORS_ORIGINS` (empty in the running container: an `OPTIONS` from `http://localhost:5173` answers 404). Allowed methods are **`GET, POST, PATCH` only**: `DELETE /api/ask` cannot be called cross-origin. Same origin (nginx on 8080, or the Vite proxy `"/api": "http://localhost:8080"` in `frontend/vite.config.js`) is the supported path.
- ETag (weak, sha1 of the body) + `If-None-Match` -> `304` with empty body on: `GET /api/jobs`, `GET /api/jobs/:id`, `GET /api/customers/:id`, `GET /api/summary`, `GET /api/hisaab`. NOT on `/api/me`, `/api/ask`, `/api/me/work`, `/api/passport/:token`, `/api/jobs/export.csv`. The designed poll is 5 s on jobs.
- Once-only (`client_id`, 1 to 64 chars): `POST /api/say`, `/api/undo`, `/api/ask`, `PATCH /api/jobs/:id`, `POST /api/jobs/:id/confirm`, `/api/jobs/confirm`, `/api/jobs/:id/payment`, `/api/updates/:id/decision`. Same id + same route = stored answer replayed; same id on another route = `400`; a run still going = `409 in_progress`. NOT once-only (no client_id): `POST /api/customers/:id/merge`, `DELETE /api/ask`, `POST /api/held/:id/{commit,cancel}` (idempotent by state), login, signup, logout.
- Path ids (`:id`): non-digits -> `400`; larger than 2147483647 -> `404`.
- Role checks. HTTP 403 only for: technician on `GET/POST/DELETE /api/ask`, `GET /api/hisaab`, `POST /api/customers/:id/merge`. Everything else that is "manager only" (confirm, decision) answers **HTTP 200 with an `error` card** "Only the manager can do this." `GET /api/summary`, `GET /api/customers/:id`, `GET /api/jobs/export.csv` are NOT refused for a technician (hiding is the app's job).

| # | Method + path | Auth | Who | Request | Response | ETag | Errors |
|---|---|---|---|---|---|---|---|
| 1 | `GET /api/health` | none | anyone | none | `Health` | no | 503 `server_error` (db down) |
| 2 | `POST /api/login` | none | anyone | JSON `LoginRequest {mobile, otp}` (mobile: spaces, hyphens, `+91`, leading `0` cleaned; otp trimmed) | `LoginResponse = Me & {token}` | no | 400, 401 `bad_login`, 429 `slow_down` |
| 3 | `GET /api/me` | Bearer | all | none | `Me` | no | 401 |
| 4 | `POST /api/logout` | Bearer | all | none | **204, no body** | no | 401 |
| 5 | `POST /api/signup` | none | anyone (feature `signup`) | JSON `SignupRequest {name (1..40 chars), mobile}` | `SignupResponse {otp}` (4 digits, valid 10 min) | no | 400, 409 `mobile_taken`, 429 |
| 6 | `POST /api/signup/verify` | none | anyone | JSON `SignupVerifyRequest {mobile, otp, kind: "solo"\|"team", team_code?, trade?}` | `LoginResponse` | no | 400, 401 `bad_login`, 404 `bad_team_code`, 409 `mobile_taken`, 429 |
| 7 | `GET /api/jobs` | Bearer | all | none | `{ jobs: JobSummary[] }` | yes | 401 |
| 8 | `GET /api/jobs/export.csv` | Bearer | all (no role check) | none | `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="kaamkosh-jobs.csv"` | no | 401 |
| 9 | `GET /api/jobs/:id` | Bearer | all, own shop | none | `JobDetail` | yes | 400, 401, 404 |
| 10 | `PATCH /api/jobs/:id` | Bearer | all (rules inside) | JSON `JobEdit {client_id, field, value}` | `SayResponse` (`intent: "correct"`, saved card) | no | 400, 404, 409, 413 |
| 11 | `GET /api/customers/:id` | Bearer | all, own shop (no role check) | none | `CustomerPage` | yes | 400, 401, 404 |
| 12 | `POST /api/customers/:id/merge` | Bearer | solo, manager | JSON `{ into: number }` (integer 1..2147483647); **no client_id** | `{ merged: true, into }` | no | 400 bad body, 403 technician, 404 (either id not in shop, or `from === into`) |
| 13 | `GET /api/summary` | Bearer | all (technician gets the shop's too) | none | `Summary = ManagerSummary \| SoloSummary` | yes | 401 |
| 14 | `POST /api/jobs/:id/confirm` | Bearer | manager (others: 200 + error card) | JSON `ConfirmRequest {client_id}` | `SayResponse` (`intent: "confirm_jobs"`, done card with `count`, `jobs`, `can_undo: true`) | no | 400, 409 |
| 15 | `POST /api/jobs/confirm` | Bearer | manager | JSON `{client_id}` | same, "All good" | no | 400, 409 |
| 16 | `POST /api/updates/:id/decision` | Bearer | manager | JSON `DecisionRequest {client_id, decision: "approved"\|"sent_back", reason?}`; reason required with `sent_back`, forbidden with `approved` | `SayResponse` (`intent: "cost_decision"`, saved card, not undoable) | no | 400, 409 |
| 17 | `POST /api/jobs/:id/payment` | Bearer | all | JSON `PaymentRequest {client_id}` | `SayResponse` (`intent: "update_job"`, saved card, undoable) | no | 400, 409 |
| 18 | `GET /api/hisaab[?month=YYYY-MM]` | Bearer | solo, manager | optional `month` matching `^\d{4}-(0[1-9]\|1[0-2])$` and `<=` this India month | `Hisaab` | yes | 400 (malformed or future month), 403 technician |
| 19 | `POST /api/say` | Bearer | all | multipart (below) | `SayResponse` | no | 400, 404 (job_id not in shop), 409, 413 |
| 20 | `POST /api/held/:id/commit` | Bearer | owner session | none; `:id` matches `^[0-9a-f-]{36}$` | `HeldResult {status: "committed"\|"cancelled", response: SayResponse\|null}` | no | 400, 404, 409 `in_progress` |
| 21 | `POST /api/held/:id/cancel` | Bearer | owner session | none | `HeldResult` | no | 400, 404, 409 |
| 22 | `POST /api/undo` | Bearer | all | JSON `{client_id}` | `SayResponse` (`intent: "undo"`, `transcript: null`, done card) | no | 400, 409 |
| 23 | `GET /api/ask` | Bearer | solo, manager | none | `{ messages: ChatMessage[] }` last 50, oldest first | no | 403 technician |
| 24 | `POST /api/ask` | Bearer | solo, manager | multipart (`client_id`, `text` or file `audio`) or JSON `{client_id, text}` | `AskResponse` | no | 400, 403, 409, 413 |
| 25 | `DELETE /api/ask` | Bearer | solo, manager | none | **204, no body** (deletes the caller's own chat only) | no | 403 technician |
| 26 | `GET /api/me/work` | Bearer | all | none (first call creates the passport token) | `MyWork` | no | 401, 404 (account gone) |
| 27 | `GET /api/passport/:token` | **none** | public | token `^[A-Za-z0-9_-]{16,64}$` | `Passport` | no | 404 (unknown or malformed, same answer), 429 after 5 misses a minute per address |

Non-API: any `GET` outside `/api` answers the web app's `index.html` when `WEB_DIR` is set (it is `""` in compose: nginx serves the app). `/p/<token>` is a FRONTEND page that calls route 27.

### 1.1 Types (verbatim from `shared/types.ts`)

```ts
export type Line = { hi: string; en: string };            // shared/strings.ts
export type Mode = { speech: "sarvam" | "none"; nlu: "model" | "rules"; limited: boolean };
export type Health = { mode: Mode; version: string; features: Feature[] };
export type Feature = "new_job" | "correct" | "manager" | "refresh" | "money" | "cost_request"
  | "hands_free" | "my_work" | "signup" | "hisaab" | "chat";
export type JobStatus = "new" | "in_progress" | "waiting_parts" | "completed";
export type UserRef = { id: number; name: string; name_hi: string;
  role: "manager" | "technician" | "solo"; shop_name: string };
export type Me = {
  user: UserRef;
  shop: { id: number; name: string; kind: "solo" | "team"; team_code: string | null };
  mode: Mode;
  features: Feature[];
};
export type LoginRequest = { mobile: string; otp: string };
export type LoginResponse = Me & { token: string };
export type SignupRequest = { name: string; mobile: string };
export type SignupResponse = { otp: string };
export type SignupVerifyRequest = { mobile: string; otp: string; kind: "solo" | "team";
  team_code?: string; trade?: Trade };              // Trade = "vehicle" | "electrician" | "general"

export type JobSummary = {
  id: number;
  number: number;
  customer_id: number | null;
  customer: string | null;
  customer_hi: string | null;
  vehicle: string | null;
  vehicle_hi: string | null;
  plate_last4: string | null;
  status: JobStatus;
  total: number;
  payment: "received" | "pending" | "partial" | null;
  paid: number;
  advance: number;
  due_amount: number;          // GREATEST(total - paid, 0)
  visit_time: string | null;   // "HH:MM" 24h
  due: string | null;          // "YYYY-MM-DD" India day
  is_repeat: boolean;
  assignee: string | null;
  assignee_hi: string | null;
  overdue: boolean;            // due < today (IST) and status <> completed
  confirmed: boolean;
  confirmed_by: string | null;
  confirmed_by_hi: string | null;
  confirmed_at: string | null;
  completed_at: string | null;
  at: string;                  // newest live update, else creation
  work: Line | null;           // newest live update's work|finding, then need; else the complaint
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
  transcript_t: Line | null;
  diagnosis_t: Line | null;
  work_done_t: Line | null;
  needs_t: Line | null;
  amount: number | null;
  amount_kind: "charged" | "estimate" | "total" | "payment" | "cost" | null;
  payment: "received" | "pending" | null;
  status: JobStatus | null;
  deleted_by: string | null;
  deleted_by_hi: string | null;
  deleted_at: string | null;
  decision: "pending" | "approved" | "sent_back" | null;
  reason: string | null;       // CostReason when sent back
  decided_by: string | null;
  decided_by_hi: string | null;
  decided_at: string | null;
  kind: "update" | "cost_request";
  text: Line | null;
  work: Line | null;
  old_amount: number | null;
  changed_by: string | null;
  changed_by_hi: string | null;
};
export type ChangeItem = { id: number; update_id: number | null; field: string;
  old_value: string | null; new_value: string | null; by: string; by_hi: string; at: string };
export type JobDetail = {
  job: JobSummary & {
    complaint: string | null;
    complaint_t: Line | null;
    place: string | null;
    place_hi: string | null;
    visit_number: number | null;   // nth visit of this vehicle; null with no vehicle
  };
  neighbors: { prev_id: number | null; next_id: number | null };   // by job NUMBER in the shop
  timeline: TimelineItem[];        // ORDER BY update id DESC, removed ones included
  changes: ChangeItem[];           // newest first
  items: { id: number; description: string; amount: number; minutes: number | null }[];
  earlier: { id: number; number: number; at: string; work: string | null; amount: number }[]; // max 5
};
export type JobEdit = { client_id: string; field: "customer" | "vehicle" | "complaint" | "amount";
  value: string | number };

export type CustomerPage = {
  customer: { id: number; name: string; name_hi: string; place: string | null;
    place_hi: string | null; phone: string | null; since: string | null };
  jobs: JobSummary[];
  stats: { jobs: number; earned: number; paid: number; pending: number };
  latest: JobDetail | null;
};

type SummaryBase = {
  tiles: { open: JobSummary[]; overdue: JobSummary[]; waiting_parts: JobSummary[]; awaiting_ok: JobSummary[] };
  today: { open: number; waiting_parts: number; completed_today: number; line: { hi: string; en: string } };
  counts: { open: number; overdue: number; waiting_parts: number; to_confirm: number };
};
export type ManagerSummary = SummaryBase & {
  kind: "manager";
  to_confirm: JobSummary[];
  by_technician: { id: number; name: string; name_hi: string; open: number; done_today: number }[];
};
export type SoloSummary = SummaryBase & { kind: "solo" } & Money;
export type Money = { month: string; received: number; pending: number; jobs: number;
  pending_jobs: JobSummary[]; weeks: { from: string; to: string; earned: number }[] };

export type ConfirmRequest = { client_id: string };
export type CostReason = "customer_refused" | "wrong_amount" | "not_needed";
export type DecisionRequest = { client_id: string; decision: "approved" | "sent_back"; reason?: CostReason };
export type PaymentRequest = { client_id: string };

export type Hisaab = {
  month: string; // "2026-11"
  earned: { value: number; jobs: number; average: number | null; last_month: number };
  spent: { value: number; kept: number };
  pending: { value: number; jobs: number };
  months: { month: string; earned: number; spent: number }[]; // the last six, oldest first
  work_types: { type: string; jobs: number; value: number }[]; // top four, then "other"
  people: { kind: "customers" | "technicians";
    rows: { id: number; name: string; jobs: number; value: number }[] };
};

export type Stamp = "self" | "employer";
export type MyWork = {
  count: number;
  counts: { employer: number; self: number; since: string | null };
  rows: { job_id: number; at: string; customer: string | null; customer_hi: string | null;
    vehicle: string | null; vehicle_hi: string | null; work: Line | null; stamp: Stamp }[];
  passport_url: string;
  passport_token: string;
};
export type Passport = { name: string; name_hi: string; trade: Line; count: number;
  rows: { at: string; work: Line | null; stamp: Stamp }[] };
```

### 1.2 Field semantics that are easy to get wrong

- **Bilingual rule.** Names: `x` (Latin, English screens) and `x_hi` (Devanagari; equals the Latin name when no Devanagari form; null only when the name is null). Server-worded lines and free text: `{hi, en}` pairs (`work`, `text`, `*_t`, `reply`, `line`, `note`, `today.line`, `trade`, receipt labels). **Not bilingual** (plain strings only): `JobDetail.earlier[].work` (raw text as said, e.g. `"switch board ki wiring theek ki"`), `items[].description`, `Hisaab.people.rows[].name` (no `name_hi`), `ChatMessage.text` (the English reply for an app message), `InsightResult` table `rows[].label`, answer-card `list[].title/subtitle`, question `choices[].title/subtitle`, `ChangeItem.old_value/new_value`, `TimelineItem.reason` (a code: label it from `REASONS` in shared/strings.ts), `Hisaab.work_types[].type` (an id: label it with `workTypeLabel(id)` from shared/workTypes.ts; `"other"` -> `{hi:"बाकी काम", en:"Other work"}`).
- **Order of `GET /api/jobs`.** Team: not-completed first, then completed, each by latest activity DESC, then id DESC. Solo: by `created_at` DESC. Removed jobs are absent.
- **`timeline` order is `update id DESC`, not time.** A seeded parts-cost row (id above its job's priced row) is listed first although it is 30 minutes older. Sort by `at` on the client if the design needs time order.
- **`CustomerPage`.** `jobs` = `listJobs()` filtered by `customer_id` (so the shop order above, not strictly newest first in a team shop). `stats.jobs` = all jobs; `stats.earned` = sum of `total` of completed jobs; `stats.paid` = sum of `paid` of all jobs; `stats.pending` = sum of `due_amount` of all jobs. `latest` = `getJob(jobs[0].id)`; null for a customer with no jobs. `customer.since` is an ISO timestamp (min `created_at`), not a day. `customer.phone` is null for every seeded customer.
- **`neighbors`** is by job number within the shop (live jobs only), independent of the list order: on a team shop "Next" does not follow the Jobs list order.
- **Summary tiles** (`tilesOf`): `open` = status <> completed; `overdue` = `j.overdue`; `waiting_parts` = status waiting_parts; `awaiting_ok` = completed and not confirmed, team only (always `[]` for solo). `today.completed_today` = jobs whose `completed_at` is today in IST. `ManagerSummary.to_confirm` is the same array as `tiles.awaiting_ok`.
- **Solo money** (`moneyOf`): `received` = totals of jobs completed this India month with `payment === "received"`; `jobs` = jobs completed this month; `pending`/`pending_jobs` = every job with `payment === "pending"` of any month (a `"partial"` job is NOT counted); `weeks` = last four Mon..Sun weeks, oldest first, `earned` = totals completed in the week.
- **`by_technician`**: every technician plus anyone else with open jobs; `open` = assigned, not completed; `done_today` = assigned, completed today (IST). Ordered `open DESC, id`.
- **Hisaab** (`insights/metrics.ts`): `earned` = totals of jobs completed in the month (to today for the current month; the whole month for a past one); `spent` = `amount_kind: "cost"` rows created in the month; `pending` = jobs with `payment = 'pending'` of ANY date (also when `?month=` is a past month); `months` = the six months ending at the asked month, months before the shop's first job left out (so a past month can return fewer than six); `work_types` = top four by value, then `"other"`; `people` = solo: three customers with most jobs over the six months ending at the asked month; team: technicians of the asked month.
- **`MyWork.counts.since`** is the completion timestamp of the oldest row (ISO), null with no rows. `stamp: "employer"` only on a team job whose OK was given by someone other than the worker. `passport_url` = `LIVE_URL + "/p/" + token`; `LIVE_URL` is `""` in compose, so it is the relative `/p/<token>`.
- **`Me.features`**: a technician never has `hisaab` or `chat`. `shop.team_code` is set only for the manager of a team.

### 1.3 `POST /api/say` request (multipart)

| Field | Rule |
|---|---|
| `client_id` | required, 1..64 chars |
| `screen` | required: `jobs` \| `job` \| `home` \| `summary` \| `mywork` (`SayScreen`) |
| `source` | required: `typed` \| `choice` \| `voice` \| `device_speech` |
| `text` | exactly one of `text` / `audio`; trimmed, 1..300 code points (413 above) |
| `audio` | file field named `audio`; `audio/webm`, `audio/mp4`, `audio/wav`; max 300,000 bytes (413) |
| `job_id` | digits; required when `screen=job` unless `create=true`; a job not in the shop is 404 |
| `create` | only the string `"true"`; wins over `job_id` |
| `in_cancel_window` | only `"true"` (hands-free) |
| `hold` | only `"true"`: a sentence that would save is read back and NOT saved (`held` in the response) |

Any of `job_id=null`, `create=false`, `hold=false` is a 400: leave the field out.

### 1.4 CSV export

Header exactly: `Job,Date,Customer,Vehicle,Work,Status,Total,Paid,Due,Payment`. `Date` = `at.slice(0,10)` (a UTC day, not IST), `Work` = `work.en` (English only, on Hindi screens too), `Customer`/`Vehicle` Latin. Cells starting with `= + - @ TAB CR` are prefixed with `'`. It needs the Bearer header, so a plain `<a href>` cannot download it: fetch as text/blob and save through an object URL.

---

## 2. The say / reply contract

```ts
export type SayResponse = {
  mode: Mode;
  transcript: string | null;
  intent: string;
  reply: { hi: string; en: string } | null;
  reply_parts?: { title: Line; line: Line };   // only reply 12 "2 jobs match" / "Open one and say it again."
  card: Card | null;
  ms: { stt: number; nlu: number; total: number };
  held?: { id: string; commit_after_ms: number };   // only with hold=true and a card "saved"; commit_after_ms = 4000
  receipt?: Receipt;                                // present whenever card is not null
};
export type HeldResult = { status: "committed" | "cancelled"; response: SayResponse | null };
```

Routes that answer a `SayResponse`: `POST /api/say`, `/api/undo`, `PATCH /api/jobs/:id`, `POST /api/jobs/:id/confirm`, `/api/jobs/confirm`, `/api/jobs/:id/payment`, `/api/updates/:id/decision`, and inside `HeldResult.response`.

### 2.1 Intents actually sent (`pipeline.ts`, `say.ts`)

`update_job`, `new_job`, `correct`, `schedule`, `decide` (spoken decision), `cost_decision` (tapped decision), `ask_history`, `ask_count`, `ask_today`, `ask_hisaab` (with card `open_chat`), `confirm_jobs`, `undo`, `remove_job`, `edit_field` (both: error "can't be made by voice yet"), `answer` (a spoken "nahi" to a question: error card "Not saved."), `cancel_held` ("nahi" to a held sentence: done card, reply "Okay, nothing saved."), `ignored` (hands-free window: `reply: null`, `card: null`, no receipt), `unknown`. (`docs/engineering/frontend-integration-notes.md` and `frontend/src/api/types.js` list only 13 of these.)

### 2.2 Cards (verbatim)

```ts
export type Card =
  | { kind: "saved";
      is_new: boolean;
      job: JobSummary;
      changes: { field: string; value: string | number }[];
      line: Line | null;
      can_undo: boolean;
      note: Line | null;
      old_amount: number | null;
      parts_cost?: number; }
  | { kind: "answer";
      about: { customer: string; customer_hi: string; vehicle: string | null; vehicle_hi: string | null;
               place: string | null; count: number; kind: "history" | "pending"; total: number | null } | null;
      list: { title: string; subtitle: string; amount: number | null;
              payment: "received" | "pending" | "partial" | null; job_id: number | null;
              job?: JobSummary; text?: Line; at?: string; author?: string; author_hi?: string;
              amount_kind?: "charged" | "estimate" | "total" | "payment" | "cost" | null;
              status?: JobStatus | null; }[]; }
  | { kind: "question";
      choices: { title: string; subtitle: string; text: string; job_id?: number; create?: boolean;
                 job?: JobSummary; title_t?: Line; }[];
      expires_at?: string;       // now + 60 s (hands_free is on)
      timeout_reply?: Line; }    // reply 30: {hi:"सेव नहीं हुआ: <sentence>", en:"Not saved."}
  | { kind: "done"; can_undo: boolean; count?: number; jobs?: JobSummary[] }
  | { kind: "error"; retry: boolean; doubt: boolean }
  | { kind: "open_chat"; text: string };
```

- `saved.changes[].field` values seen: `diagnosis`, `work_done`, `needs`, `amount`, `amount_kind`, `payment`, `status`, `assignee`, `due`, `customer`, `vehicle`, `complaint`, `decision`, `reason`. The card has NO `title`, `amount`, `amount_kind`, `payment`, `status` of its own (the live adapter derives them from `changes`).
- `open_chat` IS sent today (docs section 9 still says "reserved"): any non-technician sentence on the main mic that the rules read as an accounts question (`intent: "ask_hisaab"`, reply `{hi:"हिसाब चैट में देखिए।", en:"Answering in the chat."}`). The screen should open the Ask page and send `card.text` to `POST /api/ask`.
- `error.doubt: true` (amber) only for replies 11, 13, 14, 29; everything else red. `error.retry: true` only for the speech failure "No network." (`REPLY_22`).
- A held response: same `saved` card with `can_undo: false`, `reply` without the closing "Saved." / "सेव हो गया।", `held: {id, commit_after_ms: 4000}`; the server commits by itself after 20 s (`HELD_SWEEP_MS`).

### 2.3 The receipt (added by commit c151703; `say/receipt.ts`)

```ts
export type NextAction =
  | { action: "undo"; label: Line }
  | { action: "commit" | "cancel"; label: Line; held_id: string }
  | { action: "say"; label: Line; hint: Line }
  | { action: "choose"; label: Line; text: string; job_id?: number; create?: boolean }
  | { action: "open_job"; label: Line; job_id: number }
  | { action: "open_chat"; label: Line; text: string }
  | { action: "retry" | "type" | "ask_manager" | "ok"; label: Line };

export type Receipt = {
  status: "saved" | "held" | "answered" | "needs_input" | "done" | "failed";
  ok: boolean | null;          // true worked, false failed, null waiting for a choice
  saved: boolean;              // whether anything was written
  what: Line;                  // the reply
  changes: { field: string; label: Line; from: string | number | null; to: string | number }[];
  created: { type: "job" | "payment" | "items"; id: number | null; label: Line }[];
  updated: { type: "job"; id: number; label: Line }[];
  removed: { type: "job" | "update"; id: number | null; label: Line }[];
  reason: { code: string; text: Line } | null;
  warnings: { code: string; text: Line }[];
  next: NextAction[];
  job: JobSummary | null;
  items: { id: number; description: string; amount: number; minutes: number | null }[];
  money: { total: number; paid: number; advance: number; due_amount: number;
           payment: JobSummary["payment"] } | null;
};
```

How it is built, per card kind:

| card | `status` | `ok` | `saved` | filled |
|---|---|---|---|---|
| `saved` | `saved` | true | true | `changes` (label from the table below; `from` = `old_amount` only for field `amount`, else null), `created` (job when `is_new`; `items` "N priced tasks"; `payment` "A payment note"), `updated` (the job when not new), `warnings`, `next`, `job`, `items`, `money` |
| `saved` + `held` | `held` | true | false | same, `next` = `commit`, `cancel` (both with `held_id`), then the `say` hints |
| `answer` | `answered` | true | false | `next` = `open_job` for the first five rows with a `job_id` (label = the row title on both sides) |
| `question` | `needs_input` | null | false | `next` = one `choose` per choice (`label` from `title_t` else `title`) |
| `open_chat` | `answered` | true | false | `next` = `[{action:"open_chat", label:{en:"See the answer", hi:"जवाब देखिए"}, text}]` |
| `done` | `done` | true | false | `updated` = the confirmed jobs; `removed` = `[{type:"update", id:null, label: what}]` when intent is `undo`; `next` = undo when `can_undo` |
| `error` | `failed` | false | false | `reason {code, text: what}`, `next` (per code; `retry` unshifted when `card.retry`) |
| card null (`ignored`) | no receipt | | | |

Field labels (`FIELD_LABEL`): `diagnosis` Finding / समस्या; `work_done` Work done / काम; `needs` Needs / ज़रूरत; `amount` Amount / रकम; `amount_kind` Amount type / रकम का प्रकार; `payment` Payment / पेमेंट; `status` Status / स्थिति; `assignee` With / किसके पास; `due` Due / कब तक; `customer` Customer / ग्राहक; `vehicle` Vehicle / गाड़ी; `complaint` Complaint / शिकायत. Any other field: its own name on both sides.

Job label: `Job {number} · {customer} · {vehicle}` / `जॉब {number} · {customer_hi} · {vehicle_hi}`.

Reason codes (matched on the English reply): `no_open_job`, `job_unclear`, `name_missing`, `not_understood`, `no_audio`, `no_network`, `no_mic`, `not_allowed`, `job_locked`, `undo_refused`, `nothing_to_undo`, `nothing_to_change`, `not_by_voice`, `not_available`, `already_answered`, `reason_needed`, `nothing_to_decide`, `timed_out`, else `failed`. Warnings: `amount_unclear`, `two_amounts`.

Fixed `next` labels: undo `Undo this` / `यह हटाइए`; commit `Save it` / `सेव कीजिए`; cancel `Cancel` / `रहने दीजिए`; say-again `Say it again` / `दोबारा बोलिए` (hint `Sharma ji ki Swift, brake pad lagaye, 1500 liye` / `शर्मा जी की स्विफ्ट, ब्रेक पैड लगाए, 1500 लिए`); type `Type it instead` / `लिखकर बताइए`; retry `Try again` / `फिर कोशिश कीजिए`; ask manager `Ask the manager` / `मैनेजर से कहिए`; saved follow-up `Say more for this job, no name needed` / `इसी जॉब के बारे में और बोलिए, नाम नहीं चाहिए`; due `₹{due_amount} is due: say when it is received` / `₹{due_amount} बाकी है: मिलने पर बोलिए` (added when `payment !== "received" && total > 0 && due_amount > 0`).

### 2.4 Reply wording (server words it; `say/reply.ts`, `say/replyAsk.ts`)

The screens only show `reply[lang]`. Fixed lines worth knowing: `REPLY_22` "No network." / "नेटवर्क नहीं है।"; `REPLY_23` "No microphone here. Type instead." / "माइक यहाँ नहीं चलेगा, लिखिए।"; r19 "Not understood. Nothing was saved." / "समझ नहीं आया, दोबारा बोलिए।"; r20 "Nothing heard. Hold the phone closer." / "आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए।"; r21 "Not available yet." / "यह अभी नहीं आता।"; r33 "Only the manager can do this." / "यह सिर्फ़ मैनेजर कर सकते हैं।"; r18 "This job is closed. Ask the manager." / "यह जॉब बंद है, मैनेजर से कहिए।"; r36 `{open} open, {waiting} waiting for parts, {done} completed today.` / `{open} जॉब खुले, {waiting} पार्ट्स के इंतज़ार में, {done} आज पूरे।`. Client-side strings in shared/strings.ts: `LOGIN_BAD` "Wrong OTP" / "ओटीपी गलत है"; `LOGIN_WAIT`; `SIGNUP_TAKEN`; `SIGNUP_BAD_CODE`; `WHY_NOT` "Why not?" / "क्यों नहीं?"; `REASONS`; `STAMPS` (`self` "Self recorded" / "खुद दर्ज किया", `employer` "Employer attested" / "मालिक ने पक्का किया"); `TRADES`.

### 2.5 The chat

```ts
export type AskResponse = { mode: Mode; transcript: string | null; reply: { hi: string; en: string };
  result: InsightResult | null; ms: { stt: number; nlu: number; total: number } };
export type ChatMessage = { id: number; role: "user" | "app"; text: string;
  reply: { hi: string; en: string } | null; result: InsightResult | null; at: string };
export type Measure = "earned" | "spent" | "kept" | "pending" | "jobs" | "average";
export type Period = { from: string; to: string; label_hi: string; label_en: string };
export type InsightResult =
  | { kind: "figures"; period: Period; figures: { measure: Measure; value: number | null }[]; jobs: number }
  | { kind: "table"; period: Period; measure: Measure; rows: { label: string; jobs: number; value: number }[] }
  | { kind: "series"; period: Period; unit: "month" | "week"; measures: Measure[];
      rows: { label: string; values: number[] }[] }
  | { kind: "compare"; measure: Measure; now: { period: Period; value: number };
      before: { period: Period; value: number } };
```

`result` null = a line only (r47 "That information is unavailable here. Try: how much did I earn last month?", r48 "Ask about your accounts here. To log work, speak on Jobs."). History keeps 50 messages per user; a user message has `reply: null, result: null`; an app message's `text` is the English reply (draw `reply[lang]`). No receipt on `/api/ask`.

---

## 3. Coverage: route -> seam call

| Route | Seam call (`api.<name>` in `frontend/src/api/index.js`) | Notes |
|---|---|---|
| `GET /api/health` | `health()` | |
| `POST /api/login` | `login({mobile, otp})` | |
| `GET /api/me` | `me({timeoutMs})` | |
| `POST /api/logout` | `logout()` | |
| `POST /api/signup` | `signup({mobile, name})` | |
| `POST /api/signup/verify` | `signupVerify({mobile, otp, kind, team_code, trade})` | |
| `GET /api/jobs` | `jobs()` | no ETag handling of its own (browser cache does it) |
| `GET /api/jobs/:id` | `job(id)` | `items`, `earlier`, `neighbors`, `visit_number` pass through un-normalized and untyped |
| `PATCH /api/jobs/:id` | `editJob(id, {field, value})` | |
| `GET /api/summary` | `summary()` | `tiles`, `today`, `done_today` pass through; typedef lacks them |
| `POST /api/jobs/:id/confirm` | `confirmJob(id)` | |
| `POST /api/jobs/confirm` | `confirmAll()` | |
| `POST /api/jobs/:id/payment` | `markPaid(id)` | |
| `POST /api/updates/:id/decision` | `decide(updateId, {decision, reason})` | screens say `"yes"`/`"no"`, adapter maps to `approved`/`sent_back`; timeline `decision` is mapped `pending -> null`, `approved -> "yes"`, `sent_back -> "no"` |
| `POST /api/say` | `say({screen, source, text, audio, job_id, create, client_id})` | **cannot send `hold` or `in_cancel_window`**; adapter replaces an `open_chat` card by a hidden `POST /api/ask` and returns `card: null` |
| `POST /api/undo` | `undo()` | |
| `GET /api/me/work` | `myWork()` | `counts` passes through, typedef lacks it |
| `GET /api/passport/:token` | `passport(token)` | |
| `GET /api/jobs/export.csv` | **MISSING** | |
| `GET /api/customers/:id` | **MISSING** | |
| `POST /api/customers/:id/merge` | **MISSING** | |
| `GET /api/hisaab[?month]` | **MISSING** | |
| `GET /api/ask` | **MISSING** | |
| `POST /api/ask` | **MISSING** as a seam call (only used inside the live adapter's `answerFromChat`) | |
| `DELETE /api/ask` | **MISSING** | |
| `POST /api/held/:id/commit` | **MISSING** | |
| `POST /api/held/:id/cancel` | **MISSING** | |

The mock adapter (`frontend/src/api/mock/`) answers the same call names as the live one; every new call below needs a mock handler too, because the tests (`MODE === "test"`) always run on the mock.

### 3.1 Proposed seam calls for the MISSING routes

`request()` in `live/http.js` types its method as `"GET" | "POST" | "PATCH"`, returns `null` for 204/304, and rejects a 200 that is not JSON with `502 server_error`: **CSV needs a text path and `DELETE` must be allowed in the typedef** (fetch itself does not care).

| Seam call | Arguments | Live adapter | Screen-side shape |
|---|---|---|---|
| `api.customer(id)` | customer id (number) | `GET /api/customers/${part(id)}` -> `normalizeCustomer`: `jobs: jobsOf(a.jobs)`, `latest: a.latest ? normalizeJobDetail(a.latest) : null`, `customer.name_hi ?? name`, `place_hi ?? place` | `CustomerPage` as in 1.1 (with the adapter's `"yes"/"no"/null` decision mapping inside `latest.timeline`) |
| `api.mergeCustomer(id, { into })` | from id, target id | `POST /api/customers/${part(id)}/merge` json `{ into: Number(into) }`; not once (no `client_id`); afterwards invalidate `jobs`, `customer(into)`, `customer(id)` (now 404) | `{ merged: true, into: number }`; 403 `not_allowed` for a technician (hide the button from `me.user.role`), 404 when the ids are equal or foreign |
| `api.exportJobs()` | none | `GET /api/jobs/export.csv` with the Bearer header, read `response.text()` (new `requestText` helper, or a `{ as: "text" }` option of `request`) | `{ filename: "kaamkosh-jobs.csv", text: string }` (or a `Blob`); the screen saves it via `URL.createObjectURL` |
| `api.hisaab({ month } = {})` | optional `"YYYY-MM"` | `GET /api/hisaab` or `GET /api/hisaab?month=${month}` (the month is not personal data); `normalizeHisaab`: lists defaulted to `[]`, `people.rows[].name_hi = name` (API has none) | `Hisaab` as in 1.1; 403 for a technician; 400 for a future month (disable "next" at `me`'s current India month) |
| `api.chat()` | none | `GET /api/ask` | `{ messages: ChatMessage[] }`, oldest first |
| `api.ask({ text, audio, client_id })` | text or a recorded Blob; optional caller id | once (`call("ask", [...], true, client_id)`); JSON `{client_id, text}` for text, multipart (`client_id` + file `audio`, name from `clipName`) for audio | `AskResponse`; append the question and the answer to the thread; show `reply[lang]`, draw `result` by `kind` |
| `api.clearChat()` | none | `DELETE /api/ask` -> `null` (204) | `null`; then empty the thread. Same origin only (CORS allows no DELETE) |
| `api.commitHeld(heldId)` | `held.id` of a say response | `POST /api/held/${part(heldId)}/commit`, no body; `response` through `said()` (normalizeSay) when not null | `{ status: "committed" \| "cancelled", response: SayResponse \| null }` |
| `api.cancelHeld(heldId)` | same | `POST /api/held/${part(heldId)}/cancel` | same |

Changes to existing calls:

- `api.say`: add `hold` and `in_cancel_window` to the argument object and to `sayForm` (append `"true"` only when true).
- `api.say` and the `open_chat` card: the redesign has an Ask page (`web-imran-ask`, `imran-chat`). Stop swallowing the card in `live/index.js` (`answerFromChat`): pass `card: { kind: "open_chat", text }` through and let the screen navigate to Ask and call `api.ask({ text })`. If the technician-facing screens keep no chat, nothing changes for them (a technician never gets `open_chat`).
- `normalizeSay`: `receipt` and `held` already survive the spread; add `receipt.job = normalizeJob(receipt.job)` for symmetry, and type both.
- `types.js`: bring `JobSummary`, `JobDetail`, `TimelineItem`, `ManagerSummary`, `SoloSummary`, `MyWork`, `SayResponse`, `SayRequest`, `QuestionCard`, intents up to section 1.1 / 2.

---

## 4. Feature flags and roles

`FEATURES` (config.ts), all on: `new_job`, `correct`, `manager`, `refresh`, `money`, `cost_request`, `hands_free`, `my_work`, `signup`, `hisaab`, `chat`.

- `GET /api/health` -> `{ mode, version: "0.0.0", features: FEATURES }` (the full list, also before login: the login screen shows the sign-up link when `signup` is in it). `mode` here is computed with no user (no caps).
- `GET /api/me` -> `Me`; `features` = FEATURES minus `hisaab` and `chat` for a technician.
- `mode`: `speech: "sarvam"` only when `SARVAM_API_KEY` is set, not switched off, and no cap reached (100 spoken sentences per user per India day; 300 per day for the provider); `nlu: "model"` while some provider (claude, groq, gemini) has a key and is not switched off and the daily 2000 cap is not reached; `limited` true when a cap did the switching. Decide the mic from `speech` alone. Every `SayResponse`/`AskResponse` carries the current `mode`.

| Persona | Login | `user` | `shop` | `features` | May do |
|---|---|---|---|---|---|
| Imran | (seeded login) | id 1, role `solo`, name_hi इमरान | id 1 "Imran Electricals", kind `solo`, team_code null | all 11 | everything on his own shop: jobs, job, say, undo, edit, payment tap, summary (`kind: "solo"`, money), hisaab, chat, customer page, merge, export, my work, passport. No OK step exists (awaiting_ok always empty); a cost request never exists in a solo shop (decision stays null) |
| Meena | (seeded login) | id 2, role `manager`, name_hi मीना | id 2 "Meena Service Centre", kind `team`, team_code `"4WKPRX"` (random per seed) | all 11 | everything; the OK (`confirm`, "All good"), cost decisions, summary (`kind: "manager"`), hisaab (people = technicians), chat, merge, export. Her My work is empty (`count: 0`) |
| Raju | (seeded login) | id 3, role `technician`, name_hi राजू | same shop, team_code null | 9 (no `hisaab`, no `chat`) | jobs, job, say, undo, edit, payment tap, my work, passport, customer page (200), export (200), summary (200, same body as Meena's: hide it). 403 on hisaab, chat (GET/POST/DELETE), merge. Confirm / decision: 200 with error card "Only the manager can do this." Cannot add to a confirmed job except a payment note ("This job is closed. Ask the manager.") |
| Salim | (seeded login) | id 4, role `technician`, name_hi सलीम | same shop | same 9 | same as Raju |
| (Deepak | (seeded login) | id 5, technician | same shop | same 9 | same) |

`JUDGE_KITS` logins are no longer seeded: they hold no data and sign in as any new number does. Only the test suite builds them (`seedIfEmpty(db, now, 5)`).

---

## 5. Seed data (dates relative to the seed instant; the live DB was seeded 2026-11-28T09:40:10Z = 15:10 IST today)

### 5.1 Imran Electricals (shop 1, solo, trade `electrician`)

- 83 jobs, numbered 1..83 by date (renumbered after the history is added), **all `completed`**, no vehicle, no assignee, no due date, never confirmed. `GET /api/jobs` returns them newest first: 83 first.
- The twelve recent jobs (numbers 72..83, ids 1..12), each one update at 11:00 IST `N` days ago, transcript `"<work>, <amount> rupaye"`:

| # | id | Customer (id) | Work (en) | ₹ | Days ago | Payment |
|---|---|---|---|---|---|---|
| 72 | 1 | Mehta ji (3) | Replaced the geyser element | 850 | 53 | received |
| 73 | 2 | Yadav ji (4) | Fitted a new switchboard | 1200 | 48 | received |
| 74 | 3 | Sharma ji (1) | Fixed the switchboard wiring | 900 | 42 | received |
| 75 | 4 | Bose ji (5) | Connected the inverter battery | 600 | 37 | received |
| 76 | 5 | Nair ji (6) | Replaced the fan capacitor | 250 | 31 | received |
| 77 | 6 | Rao ji (7) | Replaced the MCB | 450 | 26 | received |
| 78 | 7 | Mehta ji (3) | Rewired the kitchen | 2400 | 21 | **pending** |
| 79 | 8 | Yadav ji (4) | Replaced the tube light holder | 150 | 16 | received |
| 80 | 9 | Gupta ji (2) | Fixed the meter board at the shop | 1800 | 12 | received |
| 81 | 10 | Bose ji (5) | Fitted two fans | 1400 | 9 | **pending** |
| 82 | 11 | Sharma ji (1) | Replaced the fan regulator | 300 | 6 | received |
| 83 | 12 | Nair ji (6) | Replaced the socket | 200 | 3 | received |

- Customers 1..7: Sharma ji (शर्मा जी, place "Sector 12" / "सेक्टर 12"), Gupta ji (गुप्ता जी, place "dukaan" / "दुकान"), Mehta ji, Yadav ji, Bose ji, Nair ji, Rao ji. No phones.
- Parts-cost rows (`amount_kind: "cost"`, transcript `saamaan N ka aaya`, 30 min before the job's update) on jobs 72 (300), 73 (350), 77 (180), 78 (650), 81 (500).
- History: 71 older jobs (numbers 1..71), 55 to 180 days back, 3 to 5 a week, on twelve other customers (ids 30..41: Kulkarni, Saxena, Mishra, Pandey, Tiwari, Chauhan, Bansal, Malhotra, Arora, Sethi, Khanna, Rastogi ji), all paid, a parts cost on about half.
- Live figures today: summary `received 2900, pending 3800, jobs 7`, weeks `2850, 150, 3500, 200`; hisaab Nov `earned 6700 (7 jobs, avg 957), last_month 5250, spent 1330, kept 5370, pending 3800 (2 jobs)`; regulars Tiwari ji 10 jobs ₹3900, Kulkarni ji 9 jobs ₹5150, Sethi ji 8 jobs ₹7550.

### 5.2 Meena Service Centre (shop 2, team, trade `vehicle`)

Users: Meena (2, manager), Raju (3), Salim (4), Deepak (5). 81 jobs, numbers 61..141.

Open jobs (ids 31..37), all created by Meena:

| # | id | Customer (id) | Vehicle · plate | Assignee | Status | Due | Complaint (en) | Latest update |
|---|---|---|---|---|---|---|---|---|
| 135 | 31 | Singh ji (13) | Bolero · 5566 | Raju | in_progress | today | The vehicle keeps stalling | 20 h ago "Work is in progress" |
| 136 | 32 | Patel ji (12) | Alto · 3141 | Deepak | in_progress | today-2 (**overdue**) | AC is not cooling | 48 h ago finding "Found a gas leak" |
| 137 | 33 | Joshi ji (11) | Pulsar · 9090 | Salim | waiting_parts | today+2 | Noise from the chain | 40 h ago "Waiting for parts" |
| 138 | 34 | Iyer ji (10) | i20 · 7788 | Raju | waiting_parts | today+1 | Does not start | 10 h ago need "Needs a battery", **estimate ₹4500, cost request pending** (update id 33) |
| 139 | 35 | Khan sahab (9) | Splendor · 2468 | Deepak | waiting_parts | today-1 (**overdue**) | The chain is loose | 30 h ago need "Needs a chain set", **estimate ₹1800, cost request pending** |
| 140 | 36 | Sharma ji (8) | WagonR · 4321 | Salim | in_progress | today | Service is due | 5 h ago "Work on the WagonR is in progress" |
| 141 | 37 | Sharma ji (8) | Swift · 1234 | Raju | new | today+1 | Noise from the brakes | none (repeat, 3rd visit) |

Completed today, awaiting the OK (payment null): 133 (id 29) Dubey ji · Dzire 6021 · Salim · "Serviced and washed" ₹1500; 134 (id 30) Thomas ji · Access 8810 · Deepak · "Changed the brake oil" ₹600.

Completed and confirmed by Meena (confirmed_at = completed_at + 3 h), paid: 117..132 (ids 13..28), 54 down to 4 days ago, rotating Raju, Salim, Deepak; includes Sharma ji's Swift twice (120 "Changed the oil and filter" ₹1100; 128 "Replaced the clutch plate" ₹3600, repeat) and Verma ji's Activa 5678 (124 "Fixed the self start" ₹750); parts costs on 118 (600), 119 (2100), 123 (1500), 125 (700), 127 (120), 129 (300), 131 (250). History 61..116: 60 to 180 days back, twelve more customers with one vehicle each, completed, confirmed, paid.

Live figures today: summary counts `open 7, overdue 2, waiting_parts 3, to_confirm 2`, `completed_today 2`; `by_technician` Raju 3 open / 0 done today, Salim 2 / 1, Deepak 2 / 1; hisaab Nov `earned 11950 (10 jobs, avg 1195), last_month 10800, spent 1370, kept 10580, pending 0`; My work: Raju 29 (all employer), Salim 23 (22 employer, 1 self), Meena 0.

Non-seed rows present in the live DB: job 141 has two **removed** timeline rows (ids 1247, 1248, Raju, written and undone at 09:40:10Z, raw Latin text on both sides of every `_t` pair), and Imran's chat holds one question and answer ("Pichhle mahine kitna kamaya?"). These look like a post-seed smoke test; they are useful samples for "Show removed" and the Ask thread.

### 5.3 Differences from `docs/architecture/api_completion.md`

- The sample-login table says Imran has "7 recent ones in the last weeks"; the seed makes 12 recent jobs (7 fall in November). All of Imran's jobs are completed: his `tiles` and `today` are all zero.
- Section 7's `JobSummary` example lacks `customer_id`, `paid`, `advance`, `due_amount`, `visit_time`; section 8's `JobDetail` example lacks `items`, `earlier`, `neighbors`, `visit_number`; section 11's `by_technician` example lacks `done_today`; section 19's `MyWork` example lacks `counts`. The "Changed on 28 Nov, late night" notes do describe them.
- Section 2 says payment is `received | pending | null`; it can be `"partial"`.
- Section 9 says `open_chat` is "reserved (not sent yet)"; it is sent (section 18 of the same doc says so too).
- The passport limiter allows 5 misses a minute per address (`LOGIN_TRIES = 5`); the sixth gets 429 (the doc's "after six unknown tokens" means that sixth one).
- The ETag list in the docs omits `GET /api/customers/:id`, which also has one.

---

## 6. Live check (real responses, trimmed)

All calls were logins with the seeded users plus GETs. Nothing was posted to `/api/say`, nothing was written but four session rows and the passport tokens that `GET /api/me/work` creates on first use.

### 6.1 Status of every GET, per persona (http://localhost:8081)

| Route | Imran (solo) | Meena (manager) | Raju (technician) | Salim |
|---|---|---|---|---|
| `GET /api/health` (no token) | 200 | | | |
| `POST /api/login` | 200 | 200 | 200 | 200 |
| `GET /api/me` | 200 | 200 | 200 | 200 |
| `GET /api/jobs` | 200, 83 jobs, ETag | 200, 81 jobs, ETag; `If-None-Match` -> 304, 0 bytes | 200, byte-identical to Meena's | |
| `GET /api/jobs/export.csv` | 200 | 200 | 200 (not refused) | |
| `GET /api/jobs/:id` | 200 (11, 7); 404 for the shop's 37; 400 for `abc`; 404 for `99999999999` | 200 (34, 37, 14), ETag | 200 (34, identical to Meena's) | |
| `GET /api/customers/:id` | 200 (1); 404 for the shop's 8 | 200 (8), ETag; 404 for 999999 | 200 (8, not refused) | |
| `GET /api/summary` | 200 `kind: "solo"` | 200 `kind: "manager"` | 200, identical to Meena's | |
| `GET /api/hisaab` | 200 | 200 | **403 `not_allowed`** | |
| `GET /api/hisaab?month=2026-10` | 200 | 200 | | |
| `GET /api/hisaab?month=2026-12`, `?month=2026-1` | 400 `bad_request` | | | |
| `GET /api/ask` | 200 (2 messages) | 200 `{"messages":[]}` | **403 `not_allowed`** | |
| `GET /api/me/work` | 200 (83 rows) | 200 (0 rows) | 200 (29 rows) | 200 (23 rows) |
| `GET /api/passport/:token` (no token) | 200 | | 200 | |
| `GET /api/passport/<unknown>`, `/x` | 404 `not_found` | | | |
| `GET /api/jobs` with no token | 401 `{"error":"no_session"}` | | | |
| `GET /api/nope` | 404 `not_found` | | | |

Through nginx (`http://localhost:8080`) as Imran: `/api/me`, `/api/jobs`, `/api/jobs/11`, `/api/customers/1`, `/api/hisaab?month=2026-10`, `/api/jobs/export.csv`, `/api/me/work`, `/api/ask`, `/api/summary` all 200. `GET http://localhost:8080/p/x` answers the (old) web app's HTML.

Not called (they write): `POST /api/say`, `/api/undo`, `/api/ask`, `DELETE /api/ask`, `PATCH /api/jobs/:id`, the confirm / payment / decision / merge / held / signup / logout routes. They are registered in the same build (`registerJobs`, `registerSay`, `registerAsk`, `registerSignup`), and the newest of them (`/api/customers/:id`, `export.csv`, `?month=`) answer, so the running image is HEAD.

### 6.2 Real payloads


#### GET /api/health

```json
{
  "mode": {
    "speech": "none",
    "nlu": "rules",
    "limited": false
  },
  "version": "0.0.0",
  "features": [
    "new_job",
    "correct",
    "manager",
    "refresh",
    "money",
    "cost_request",
    "hands_free",
    "my_work",
    "signup",
    "hisaab",
    "chat"
  ]
}
```

#### GET /api/me as Imran (solo)

```json
{"user":{"id":1,"name":"Imran","name_hi":"इमरान","role":"solo","shop_name":"Imran Electricals"},"shop":{"id":1,"name":"Imran Electricals","kind":"solo","team_code":null},"mode":{"speech":"none","nlu":"rules","limited":false},"features":["new_job","correct","manager","refresh","money","cost_request","hands_free","my_work","signup","hisaab","chat"]}
```

#### GET /api/me as Meena (manager)

```json
{"user":{"id":2,"name":"Meena","name_hi":"मीना","role":"manager","shop_name":"Meena Service Centre"},"shop":{"id":2,"name":"Meena Service Centre","kind":"team","team_code":"4WKPRX"},"mode":{"speech":"none","nlu":"rules","limited":false},"features":["new_job","correct","manager","refresh","money","cost_request","hands_free","my_work","signup","hisaab","chat"]}
```

#### GET /api/me as Raju (technician; Salim's is the same with id 4, name Salim, name_hi सलीम)

```json
{"user":{"id":3,"name":"Raju","name_hi":"राजू","role":"technician","shop_name":"Meena Service Centre"},"shop":{"id":2,"name":"Meena Service Centre","kind":"team","team_code":null},"mode":{"speech":"none","nlu":"rules","limited":false},"features":["new_job","correct","manager","refresh","money","cost_request","hands_free","my_work","signup"]}
```

#### GET /api/jobs as Imran: 83 rows; the first and a pending one (note paid 0 / due_amount == total on a received job: stale column, section 0.2)

```json
{
  "jobs_count": 83,
  "jobs[0]": {
    "id": 12,
    "number": 83,
    "customer": "Nair ji",
    "customer_hi": "नायर जी",
    "vehicle": null,
    "vehicle_hi": null,
    "plate_last4": null,
    "status": "completed",
    "total": 200,
    "payment": "received",
    "paid": 0,
    "advance": 0,
    "due_amount": 200,
    "visit_time": null,
    "due": null,
    "is_repeat": false,
    "assignee": null,
    "assignee_hi": null,
    "overdue": false,
    "confirmed": false,
    "confirmed_by": null,
    "confirmed_by_hi": null,
    "confirmed_at": null,
    "completed_at": "2026-11-25T05:30:00.000Z",
    "customer_id": 6,
    "at": "2026-11-25T05:30:00.000Z",
    "work": {
      "hi": "सॉकेट बदला",
      "en": "Replaced the socket"
    }
  },
  "jobs[2]": {
    "id": 10,
    "number": 81,
    "customer": "Bose ji",
    "customer_hi": "बोस जी",
    "vehicle": null,
    "vehicle_hi": null,
    "plate_last4": null,
    "status": "completed",
    "total": 1400,
    "payment": "pending",
    "paid": 0,
    "advance": 0,
    "due_amount": 1400,
    "visit_time": null,
    "due": null,
    "is_repeat": false,
    "assignee": null,
    "assignee_hi": null,
    "overdue": false,
    "confirmed": false,
    "confirmed_by": null,
    "confirmed_by_hi": null,
    "confirmed_at": null,
    "completed_at": "2026-11-19T05:30:00.000Z",
    "customer_id": 5,
    "at": "2026-11-19T05:30:00.000Z",
    "work": {
      "hi": "दो पंखे लगाए",
      "en": "Fitted two fans"
    }
  }
}
```

#### GET /api/jobs as Meena (Raju gets the same bytes): 81 rows; a new job, an overdue waiting_parts job, one awaiting the OK, a confirmed one

```json
{
  "jobs_count": 81,
  "order_by_number": [
    141,
    140,
    138,
    135,
    139,
    137,
    136,
    134,
    133,
    132,
    131,
    130
  ],
  "jobs[0]": {
    "id": 37,
    "number": 141,
    "customer": "Sharma ji",
    "customer_hi": "शर्मा जी",
    "vehicle": "Swift",
    "vehicle_hi": "स्विफ्ट",
    "plate_last4": "1234",
    "status": "new",
    "total": 0,
    "payment": null,
    "paid": 0,
    "advance": 0,
    "due_amount": 0,
    "visit_time": null,
    "due": "2026-11-29",
    "is_repeat": true,
    "assignee": "Raju",
    "assignee_hi": "राजू",
    "overdue": false,
    "confirmed": false,
    "confirmed_by": null,
    "confirmed_by_hi": null,
    "confirmed_at": null,
    "completed_at": null,
    "customer_id": 8,
    "at": "2026-11-28T07:40:10.229Z",
    "work": {
      "hi": "ब्रेक से आवाज़ आ रही है",
      "en": "Noise from the brakes"
    }
  },
  "jobs[4]": {
    "id": 35,
    "number": 139,
    "customer": "Khan sahab",
    "customer_hi": "खान साहब",
    "vehicle": "Splendor",
    "vehicle_hi": "स्प्लेंडर",
    "plate_last4": "2468",
    "status": "waiting_parts",
    "total": 0,
    "payment": null,
    "paid": 0,
    "advance": 0,
    "due_amount": 0,
    "visit_time": null,
    "due": "2026-11-27",
    "is_repeat": false,
    "assignee": "Deepak",
    "assignee_hi": "दीपक",
    "overdue": true,
    "confirmed": false,
    "confirmed_by": null,
    "confirmed_by_hi": null,
    "confirmed_at": null,
    "completed_at": null,
    "customer_id": 9,
    "at": "2026-11-27T03:40:10.229Z",
    "work": {
      "hi": "चेन सेट चाहिए",
      "en": "Needs a chain set"
    }
  },
  "jobs[7]": {
    "id": 30,
    "number": 134,
    "customer": "Thomas ji",
    "customer_hi": "थॉमस जी",
    "vehicle": "Access",
    "vehicle_hi": "एक्सेस",
    "plate_last4": "8810",
    "status": "completed",
    "total": 600,
    "payment": null,
    "paid": 0,
    "advance": 0,
    "due_amount": 600,
    "visit_time": null,
    "due": "2026-11-28",
    "is_repeat": false,
    "assignee": "Deepak",
    "assignee_hi": "दीपक",
    "overdue": false,
    "confirmed": false,
    "confirmed_by": null,
    "confirmed_by_hi": null,
    "confirmed_at": null,
    "completed_at": "2026-11-28T09:40:10.229Z",
    "customer_id": 15,
    "at": "2026-11-28T09:40:10.229Z",
    "work": {
      "hi": "ब्रेक ऑयल बदला",
      "en": "Changed the brake oil"
    }
  },
  "jobs[9]": {
    "id": 28,
    "number": 132,
    "customer": "Qureshi ji",
    "customer_hi": "कुरैशी जी",
    "vehicle": "Thar",
    "vehicle_hi": "थार",
    "plate_last4": "1515",
    "status": "completed",
    "total": 1100,
    "payment": "received",
    "paid": 0,
    "advance": 0,
    "due_amount": 1100,
    "visit_time": null,
    "due": null,
    "is_repeat": false,
    "assignee": "Raju",
    "assignee_hi": "राजू",
    "overdue": false,
    "confirmed": true,
    "confirmed_by": "Meena",
    "confirmed_by_hi": "मीना",
    "confirmed_at": "2026-11-24T08:30:00.000Z",
    "completed_at": "2026-11-24T05:30:00.000Z",
    "customer_id": 29,
    "at": "2026-11-24T05:30:00.000Z",
    "work": {
      "hi": "सर्विस की",
      "en": "Serviced"
    }
  }
}
```

#### GET /api/jobs/11 as Imran (solo job 82, Sharma ji; full)

```json
{
  "job": {
    "id": 11,
    "number": 82,
    "customer": "Sharma ji",
    "customer_hi": "शर्मा जी",
    "vehicle": null,
    "vehicle_hi": null,
    "plate_last4": null,
    "status": "completed",
    "total": 300,
    "payment": "received",
    "paid": 0,
    "advance": 0,
    "due_amount": 300,
    "visit_time": null,
    "due": null,
    "is_repeat": false,
    "assignee": null,
    "assignee_hi": null,
    "overdue": false,
    "confirmed": false,
    "confirmed_by": null,
    "confirmed_by_hi": null,
    "confirmed_at": null,
    "completed_at": "2026-11-22T05:30:00.000Z",
    "customer_id": 1,
    "at": "2026-11-22T05:30:00.000Z",
    "work": {
      "hi": "पंखे का रेगुलेटर बदला",
      "en": "Replaced the fan regulator"
    },
    "complaint": null,
    "complaint_t": null,
    "place": "Sector 12",
    "place_hi": "सेक्टर 12",
    "visit_number": null
  },
  "timeline": [
    {
      "id": 11,
      "author": "Imran",
      "author_hi": "इमरान",
      "at": "2026-11-22T05:30:00.000Z",
      "transcript": "pankhe ka regulator badla, 300 rupaye",
      "diagnosis": null,
      "work_done": "pankhe ka regulator badla",
      "needs": null,
      "amount": 300,
      "amount_kind": "charged",
      "payment": "received",
      "status": "completed",
      "deleted_by": null,
      "deleted_by_hi": null,
      "deleted_at": null,
      "decision": null,
      "reason": null,
      "decided_by": null,
      "decided_by_hi": null,
      "decided_at": null,
      "transcript_t": {
        "hi": "पंखे का रेगुलेटर बदला, 300 रुपये",
        "en": "Replaced the fan regulator, 300 rupees"
      },
      "diagnosis_t": null,
      "work_done_t": {
        "hi": "पंखे का रेगुलेटर बदला",
        "en": "Replaced the fan regulator"
      },
      "needs_t": null,
      "kind": "update",
      "text": {
        "hi": "पंखे का रेगुलेटर बदला, 300 रुपये",
        "en": "Replaced the fan regulator, 300 rupees"
      },
      "work": {
        "hi": "पंखे का रेगुलेटर बदला",
        "en": "Replaced the fan regulator"
      },
      "old_amount": null,
      "changed_by": null,
      "changed_by_hi": null
    }
  ],
  "changes": [],
  "items": [],
  "neighbors": {
    "prev_id": 10,
    "next_id": 12
  },
  "earlier": [
    {
      "id": 3,
      "number": 74,
      "at": "2026-10-17T05:30:00.000Z",
      "amount": 900,
      "work": "switch board ki wiring theek ki"
    }
  ]
}
```

#### GET /api/jobs/7 as Imran (job 78, Mehta ji, pending, with a parts-cost row; trimmed keys)

```json
{
  "job": {
    "id": 7,
    "number": 78,
    "customer": "Mehta ji",
    "total": 2400,
    "payment": "pending",
    "paid": 0,
    "advance": 0,
    "due_amount": 2400
  },
  "timeline": [
    {
      "id": 40,
      "at": "2026-11-07T05:00:00.000Z",
      "transcript": "saamaan 650 ka aaya",
      "text": {
        "hi": "सामान 650 का आया",
        "en": "Parts cost 650 rupees"
      },
      "work": null,
      "amount": 650,
      "amount_kind": "cost",
      "payment": null,
      "status": null,
      "kind": "update",
      "decision": null
    },
    {
      "id": 7,
      "at": "2026-11-07T05:30:00.000Z",
      "transcript": "kitchen ki wiring badli, 2400 rupaye",
      "text": {
        "hi": "रसोई की वायरिंग बदली, 2400 रुपये",
        "en": "Rewired the kitchen, 2,400 rupees"
      },
      "work": {
        "hi": "रसोई की वायरिंग बदली",
        "en": "Rewired the kitchen"
      },
      "amount": 2400,
      "amount_kind": "charged",
      "payment": "pending",
      "status": "completed",
      "kind": "update",
      "decision": null
    }
  ],
  "items": [],
  "neighbors": {
    "prev_id": 6,
    "next_id": 8
  },
  "earlier": [
    {
      "id": 1,
      "number": 72,
      "at": "2026-10-06T05:30:00.000Z",
      "amount": 850,
      "work": "geyser ka element badla"
    }
  ]
}
```

#### GET /api/jobs/34 as Meena (shop job 138 with a pending cost request; full; Raju gets the same bytes)

```json
{
  "job": {
    "id": 34,
    "number": 138,
    "customer": "Iyer ji",
    "customer_hi": "अय्यर जी",
    "vehicle": "i20",
    "vehicle_hi": "आई ट्वेंटी",
    "plate_last4": "7788",
    "status": "waiting_parts",
    "total": 0,
    "payment": null,
    "paid": 0,
    "advance": 0,
    "due_amount": 0,
    "visit_time": null,
    "due": "2026-11-29",
    "is_repeat": false,
    "assignee": "Raju",
    "assignee_hi": "राजू",
    "overdue": false,
    "confirmed": false,
    "confirmed_by": null,
    "confirmed_by_hi": null,
    "confirmed_at": null,
    "completed_at": null,
    "customer_id": 10,
    "at": "2026-11-27T23:40:10.229Z",
    "work": {
      "hi": "बैटरी चाहिए",
      "en": "Needs a battery"
    },
    "complaint": "start nahi hoti",
    "complaint_t": {
      "hi": "स्टार्ट नहीं होती",
      "en": "Does not start"
    },
    "place": null,
    "place_hi": null,
    "visit_number": 1
  },
  "timeline": [
    {
      "id": 33,
      "author": "Raju",
      "author_hi": "राजू",
      "at": "2026-11-27T23:40:10.229Z",
      "transcript": "battery chahiye, saadhe chaar hazaar ka kharcha hai",
      "diagnosis": null,
      "work_done": null,
      "needs": "battery",
      "amount": 4500,
      "amount_kind": "estimate",
      "payment": null,
      "status": "waiting_parts",
      "deleted_by": null,
      "deleted_by_hi": null,
      "deleted_at": null,
      "decision": "pending",
      "reason": null,
      "decided_by": null,
      "decided_by_hi": null,
      "decided_at": null,
      "transcript_t": {
        "hi": "बैटरी चाहिए, साढ़े चार हज़ार का खर्चा है",
        "en": "Needs a battery, it will cost 4,500 rupees"
      },
      "diagnosis_t": null,
      "work_done_t": null,
      "needs_t": {
        "hi": "बैटरी चाहिए",
        "en": "Needs a battery"
      },
      "kind": "cost_request",
      "text": {
        "hi": "बैटरी चाहिए, साढ़े चार हज़ार का खर्चा है",
        "en": "Needs a battery, it will cost 4,500 rupees"
      },
      "work": {
        "hi": "बैटरी चाहिए",
        "en": "Needs a battery"
      },
      "old_amount": null,
      "changed_by": null,
      "changed_by_hi": null
    }
  ],
  "changes": [],
  "items": [],
  "neighbors": {
    "prev_id": 33,
    "next_id": 35
  },
  "earlier": []
}
```

#### GET /api/jobs/37 as Meena (job 141, Sharma ji Swift: 3rd visit, earlier jobs, two REMOVED timeline rows with untranslated text; trimmed keys)

```json
{
  "job": {
    "id": 37,
    "number": 141,
    "customer_id": 8,
    "customer": "Sharma ji",
    "customer_hi": "शर्मा जी",
    "vehicle": "Swift",
    "vehicle_hi": "स्विफ्ट",
    "plate_last4": "1234",
    "status": "new",
    "total": 0,
    "payment": null,
    "due": "2026-11-29",
    "is_repeat": true,
    "assignee": "Raju",
    "assignee_hi": "राजू",
    "overdue": false,
    "at": "2026-11-28T07:40:10.229Z",
    "work": {
      "hi": "ब्रेक से आवाज़ आ रही है",
      "en": "Noise from the brakes"
    },
    "complaint": "brake se awaaz aa rahi hai",
    "complaint_t": {
      "hi": "ब्रेक से आवाज़ आ रही है",
      "en": "Noise from the brakes"
    },
    "place": null,
    "place_hi": null,
    "visit_number": 3
  },
  "neighbors": {
    "prev_id": 36,
    "next_id": null
  },
  "items": [],
  "changes": [],
  "earlier": [
    {
      "id": 36,
      "number": 140,
      "at": "2026-11-27T03:40:10.229Z",
      "amount": 0,
      "work": null
    },
    {
      "id": 24,
      "number": 128,
      "at": "2026-11-11T05:30:00.000Z",
      "amount": 3600,
      "work": "clutch plate badli"
    },
    {
      "id": 16,
      "number": 120,
      "at": "2026-10-15T05:30:00.000Z",
      "amount": 1100,
      "work": "oil aur filter badla"
    }
  ],
  "timeline": [
    {
      "id": 1248,
      "author": "Raju",
      "author_hi": "राजू",
      "at": "2026-11-28T09:40:10.971Z",
      "transcript": "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
      "work_done": "naye brake pad laga diye",
      "needs": null,
      "amount": 1500,
      "amount_kind": "charged",
      "status": "completed",
      "deleted_by": "Raju",
      "deleted_by_hi": "राजू",
      "deleted_at": "2026-11-28T09:40:11.005Z",
      "decision": null,
      "kind": "update",
      "text": {
        "hi": "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
        "en": "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di."
      },
      "work": {
        "hi": "naye brake pad laga diye",
        "en": "naye brake pad laga diye"
      }
    },
    {
      "id": 1247,
      "author": "Raju",
      "author_hi": "राजू",
      "at": "2026-11-28T09:40:10.912Z",
      "transcript": "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.",
      "work_done": null,
      "needs": "naye lagane padenge",
      "amount": 1500,
      "amount_kind": "estimate",
      "status": null,
      "deleted_by": "Raju",
      "deleted_by_hi": "राजू",
      "deleted_at": "2026-11-28T09:40:10.953Z",
      "decision": null,
      "kind": "update",
      "text": {
        "hi": "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.",
        "en": "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai."
      },
      "work": {
        "hi": "aage ke brake pad ghis gaye hain, naye lagane padenge",
        "en": "aage ke brake pad ghis gaye hain, naye lagane padenge"
      }
    }
  ]
}
```

#### GET /api/jobs/14 as Meena (job 118, completed and confirmed, parts cost row first because timeline is by id DESC; trimmed keys)

```json
{
  "job": {
    "id": 14,
    "number": 118,
    "customer": "Bhatt ji",
    "vehicle": "City",
    "status": "completed",
    "total": 1400,
    "payment": "received",
    "paid": 0,
    "due_amount": 1400,
    "assignee": "Salim",
    "confirmed": true,
    "confirmed_by": "Meena",
    "confirmed_by_hi": "मीना",
    "confirmed_at": "2026-10-09T08:30:00.000Z",
    "completed_at": "2026-10-09T05:30:00.000Z",
    "visit_number": 1
  },
  "neighbors": {
    "prev_id": 13,
    "next_id": 15
  },
  "timeline": [
    {
      "id": 151,
      "author": "Salim",
      "at": "2026-10-09T05:00:00.000Z",
      "text": {
        "hi": "सामान 600 का आया",
        "en": "Parts cost 600 rupees"
      },
      "work": null,
      "amount": 600,
      "amount_kind": "cost",
      "payment": null,
      "status": null,
      "kind": "update"
    },
    {
      "id": 14,
      "author": "Salim",
      "at": "2026-10-09T05:30:00.000Z",
      "text": {
        "hi": "ब्रेक पैड बदले, 1400 रुपये",
        "en": "Replaced the brake pads, 1,400 rupees"
      },
      "work": {
        "hi": "ब्रेक पैड बदले",
        "en": "Replaced the brake pads"
      },
      "amount": 1400,
      "amount_kind": "charged",
      "payment": "received",
      "status": "completed",
      "kind": "update"
    }
  ]
}
```

#### GET /api/customers/1 as Imran (Sharma ji; jobs rows are full JobSummary, trimmed here; latest is a full JobDetail)

```json
{
  "customer": {
    "id": 1,
    "name": "Sharma ji",
    "name_hi": "शर्मा जी",
    "place": "Sector 12",
    "place_hi": "सेक्टर 12",
    "phone": null,
    "since": "2026-10-17T04:30:00.000Z"
  },
  "stats": {
    "jobs": 2,
    "earned": 1200,
    "paid": 0,
    "pending": 1200
  },
  "jobs": [
    {
      "id": 11,
      "number": 82,
      "customer_id": 1,
      "status": "completed",
      "total": 300,
      "payment": "received",
      "paid": 0,
      "due_amount": 300,
      "completed_at": "2026-11-22T05:30:00.000Z",
      "at": "2026-11-22T05:30:00.000Z",
      "work": {
        "hi": "पंखे का रेगुलेटर बदला",
        "en": "Replaced the fan regulator"
      }
    },
    {
      "id": 3,
      "number": 74,
      "customer_id": 1,
      "status": "completed",
      "total": 900,
      "payment": "received",
      "paid": 0,
      "due_amount": 900,
      "completed_at": "2026-10-17T05:30:00.000Z",
      "at": "2026-10-17T05:30:00.000Z",
      "work": {
        "hi": "स्विचबोर्ड की वायरिंग ठीक की",
        "en": "Fixed the switchboard wiring"
      }
    }
  ],
  "latest": {
    "job": {
      "id": 11,
      "number": 82,
      "place": "Sector 12",
      "place_hi": "सेक्टर 12",
      "visit_number": null
    },
    "neighbors": {
      "prev_id": 10,
      "next_id": 12
    },
    "timeline_count": 1,
    "items": [],
    "changes": [],
    "earlier": [
      {
        "id": 3,
        "number": 74,
        "at": "2026-10-17T05:30:00.000Z",
        "amount": 900,
        "work": "switch board ki wiring theek ki"
      }
    ]
  }
}
```

#### GET /api/customers/8 as Meena (Sharma ji of the shop; trimmed keys)

```json
{
  "customer": {
    "id": 8,
    "name": "Sharma ji",
    "name_hi": "शर्मा जी",
    "place": null,
    "place_hi": null,
    "phone": null,
    "since": "2026-10-14T05:30:00.000Z"
  },
  "stats": {
    "jobs": 4,
    "earned": 4700,
    "paid": 0,
    "pending": 4700
  },
  "jobs": [
    {
      "id": 37,
      "number": 141,
      "vehicle": "Swift",
      "plate_last4": "1234",
      "status": "new",
      "total": 0,
      "payment": null,
      "paid": 0,
      "due_amount": 0,
      "assignee": "Raju",
      "at": "2026-11-28T07:40:10.229Z",
      "work": {
        "hi": "ब्रेक से आवाज़ आ रही है",
        "en": "Noise from the brakes"
      }
    },
    {
      "id": 36,
      "number": 140,
      "vehicle": "WagonR",
      "plate_last4": "4321",
      "status": "in_progress",
      "total": 0,
      "payment": null,
      "paid": 0,
      "due_amount": 0,
      "assignee": "Salim",
      "at": "2026-11-28T04:40:10.229Z",
      "work": {
        "hi": "सर्विस का समय हो गया है",
        "en": "Service is due"
      }
    },
    {
      "id": 24,
      "number": 128,
      "vehicle": "Swift",
      "plate_last4": "1234",
      "status": "completed",
      "total": 3600,
      "payment": "received",
      "paid": 0,
      "due_amount": 3600,
      "assignee": "Deepak",
      "at": "2026-11-11T05:30:00.000Z",
      "work": {
        "hi": "क्लच प्लेट बदली",
        "en": "Replaced the clutch plate"
      }
    },
    {
      "id": 16,
      "number": 120,
      "vehicle": "Swift",
      "plate_last4": "1234",
      "status": "completed",
      "total": 1100,
      "payment": "received",
      "paid": 0,
      "due_amount": 1100,
      "assignee": "Raju",
      "at": "2026-10-15T05:30:00.000Z",
      "work": {
        "hi": "ऑयल और फ़िल्टर बदला",
        "en": "Changed the oil and filter"
      }
    }
  ],
  "latest": {
    "job": {
      "id": 37,
      "number": 141,
      "status": "new",
      "visit_number": 3
    },
    "neighbors": {
      "prev_id": 36,
      "next_id": null
    },
    "timeline_count": 2
  }
}
```

#### GET /api/summary as Imran (solo; tiles shown as lengths, pending_jobs rows are full JobSummary)

```json
{
  "kind": "solo",
  "tiles": {
    "open": 0,
    "overdue": 0,
    "waiting_parts": 0,
    "awaiting_ok": 0
  },
  "today": {
    "open": 0,
    "waiting_parts": 0,
    "completed_today": 0,
    "line": {
      "hi": "0 जॉब खुले, 0 पार्ट्स के इंतज़ार में, 0 आज पूरे।",
      "en": "0 open, 0 waiting for parts, 0 completed today."
    }
  },
  "counts": {
    "open": 0,
    "overdue": 0,
    "waiting_parts": 0,
    "to_confirm": 0
  },
  "month": "2026-11",
  "received": 2900,
  "pending": 3800,
  "jobs": 7,
  "pending_jobs": [
    {
      "id": 10,
      "number": 81,
      "customer": "Bose ji",
      "customer_hi": "बोस जी",
      "total": 1400,
      "payment": "pending",
      "paid": 0,
      "due_amount": 1400,
      "completed_at": "2026-11-19T05:30:00.000Z",
      "work": {
        "hi": "दो पंखे लगाए",
        "en": "Fitted two fans"
      }
    },
    {
      "id": 7,
      "number": 78,
      "customer": "Mehta ji",
      "customer_hi": "मेहता जी",
      "total": 2400,
      "payment": "pending",
      "paid": 0,
      "due_amount": 2400,
      "completed_at": "2026-11-07T05:30:00.000Z",
      "work": {
        "hi": "रसोई की वायरिंग बदली",
        "en": "Rewired the kitchen"
      }
    }
  ],
  "weeks": [
    {
      "from": "2026-11-02",
      "to": "2026-11-08",
      "earned": 2850
    },
    {
      "from": "2026-11-09",
      "to": "2026-11-15",
      "earned": 150
    },
    {
      "from": "2026-11-16",
      "to": "2026-11-22",
      "earned": 3500
    },
    {
      "from": "2026-11-23",
      "to": "2026-11-29",
      "earned": 200
    }
  ]
}
```

#### GET /api/summary as Meena (manager; tiles shown as job numbers, each is a full JobSummary[]; Raju gets the same bytes)

```json
{
  "kind": "manager",
  "tiles": {
    "open": [
      141,
      140,
      138,
      135,
      139,
      137,
      136
    ],
    "overdue": [
      139,
      136
    ],
    "waiting_parts": [
      138,
      139,
      137
    ],
    "awaiting_ok": [
      134,
      133
    ]
  },
  "today": {
    "open": 7,
    "waiting_parts": 3,
    "completed_today": 2,
    "line": {
      "hi": "7 जॉब खुले, 3 पार्ट्स के इंतज़ार में, 2 आज पूरे।",
      "en": "7 open, 3 waiting for parts, 2 completed today."
    }
  },
  "counts": {
    "open": 7,
    "overdue": 2,
    "waiting_parts": 3,
    "to_confirm": 2
  },
  "to_confirm": [
    {
      "id": 30,
      "number": 134,
      "customer": "Thomas ji",
      "customer_hi": "थॉमस जी",
      "vehicle": "Access",
      "vehicle_hi": "एक्सेस",
      "plate_last4": "8810",
      "status": "completed",
      "total": 600,
      "payment": null,
      "assignee": "Deepak",
      "assignee_hi": "दीपक",
      "confirmed": false,
      "completed_at": "2026-11-28T09:40:10.229Z",
      "at": "2026-11-28T09:40:10.229Z",
      "work": {
        "hi": "ब्रेक ऑयल बदला",
        "en": "Changed the brake oil"
      }
    },
    {
      "id": 29,
      "number": 133,
      "customer": "Dubey ji",
      "customer_hi": "दुबे जी",
      "vehicle": "Dzire",
      "vehicle_hi": "डिज़ायर",
      "plate_last4": "6021",
      "status": "completed",
      "total": 1500,
      "payment": null,
      "assignee": "Salim",
      "assignee_hi": "सलीम",
      "confirmed": false,
      "completed_at": "2026-11-28T09:40:10.229Z",
      "at": "2026-11-28T09:40:10.229Z",
      "work": {
        "hi": "सर्विस और धुलाई की",
        "en": "Serviced and washed"
      }
    }
  ],
  "by_technician": [
    {
      "id": 3,
      "name": "Raju",
      "name_hi": "राजू",
      "open": 3,
      "done_today": 0
    },
    {
      "id": 4,
      "name": "Salim",
      "name_hi": "सलीम",
      "open": 2,
      "done_today": 1
    },
    {
      "id": 5,
      "name": "Deepak",
      "name_hi": "दीपक",
      "open": 2,
      "done_today": 1
    }
  ]
}
```

#### GET /api/hisaab as Imran

```json
{"month":"2026-11","earned":{"value":6700,"jobs":7,"average":957,"last_month":5250},"spent":{"value":1330,"kept":5370},"pending":{"value":3800,"jobs":2},"months":[{"month":"2026-06","earned":9550,"spent":970},{"month":"2026-07","earned":13900,"spent":2800},{"month":"2026-08","earned":7350,"spent":1080},{"month":"2026-09","earned":11200,"spent":970},{"month":"2026-10","earned":5250,"spent":960},{"month":"2026-11","earned":6700,"spent":1330}],"work_types":[{"type":"wiring","jobs":1,"value":2400},{"type":"switch_socket","jobs":2,"value":2000},{"type":"fan","jobs":2,"value":1700},{"type":"mcb_fuse","jobs":1,"value":450},{"type":"other","jobs":1,"value":150}],"people":{"kind":"customers","rows":[{"id":34,"name":"Tiwari ji","jobs":10,"value":3900},{"id":30,"name":"Kulkarni ji","jobs":9,"value":5150},{"id":39,"name":"Sethi ji","jobs":8,"value":7550}]}}
```

#### GET /api/hisaab?month=2026-10 as Imran (five months: May is before the shop's first job)

```json
{"month":"2026-10","earned":{"value":5250,"jobs":7,"average":750,"last_month":11200},"spent":{"value":960,"kept":4290},"pending":{"value":3800,"jobs":2},"months":[{"month":"2026-06","earned":9550,"spent":970},{"month":"2026-07","earned":13900,"spent":2800},{"month":"2026-08","earned":7350,"spent":1080},{"month":"2026-09","earned":11200,"spent":970},{"month":"2026-10","earned":5250,"spent":960}],"work_types":[{"type":"switch_socket","jobs":2,"value":1900},{"type":"wiring","jobs":2,"value":1650},{"type":"appliance","jobs":1,"value":850},{"type":"inverter_battery","jobs":1,"value":600},{"type":"other","jobs":1,"value":250}],"people":{"kind":"customers","rows":[{"id":34,"name":"Tiwari ji","jobs":10,"value":3900},{"id":30,"name":"Kulkarni ji","jobs":9,"value":5150},{"id":39,"name":"Sethi ji","jobs":8,"value":7550}]}}
```

#### GET /api/hisaab as Meena

```json
{"month":"2026-11","earned":{"value":11950,"jobs":10,"average":1195,"last_month":10800},"spent":{"value":1370,"kept":10580},"pending":{"value":0,"jobs":0},"months":[{"month":"2026-06","earned":22300,"spent":5720},{"month":"2026-07","earned":19900,"spent":3130},{"month":"2026-08","earned":13500,"spent":1690},{"month":"2026-09","earned":15700,"spent":4100},{"month":"2026-10","earned":10800,"spent":4200},{"month":"2026-11","earned":11950,"spent":1370}],"work_types":[{"type":"engine_oil","jobs":3,"value":3800},{"type":"clutch_gears","jobs":1,"value":3600},{"type":"brakes","jobs":1,"value":600},{"type":"other","jobs":5,"value":3950}],"people":{"kind":"technicians","rows":[{"id":5,"name":"Deepak","jobs":4,"value":6600},{"id":3,"name":"Raju","jobs":3,"value":2800},{"id":4,"name":"Salim","jobs":3,"value":2550}]}}
```

#### GET /api/hisaab?month=2026-10 as Meena

```json
{"month":"2026-10","earned":{"value":10800,"jobs":8,"average":1350,"last_month":15700},"spent":{"value":4200,"kept":6600},"pending":{"value":0,"jobs":0},"months":[{"month":"2026-06","earned":22300,"spent":5720},{"month":"2026-07","earned":19900,"spent":3130},{"month":"2026-08","earned":13500,"spent":1690},{"month":"2026-09","earned":15700,"spent":4100},{"month":"2026-10","earned":10800,"spent":4200}],"work_types":[{"type":"battery_electrical","jobs":2,"value":3950},{"type":"chain_tyres","jobs":2,"value":3050},{"type":"engine_oil","jobs":2,"value":2000},{"type":"brakes","jobs":1,"value":1400},{"type":"other","jobs":1,"value":400}],"people":{"kind":"technicians","rows":[{"id":3,"name":"Raju","jobs":3,"value":4400},{"id":4,"name":"Salim","jobs":3,"value":2800},{"id":5,"name":"Deepak","jobs":2,"value":3600}]}}
```

#### GET /api/ask as Imran (Meena: {"messages":[]})

```json
{
  "messages": [
    {
      "id": 1,
      "role": "user",
      "text": "Pichhle mahine kitna kamaya?",
      "reply": null,
      "result": null,
      "at": "2026-11-28T09:40:11.109Z"
    },
    {
      "id": 2,
      "role": "app",
      "text": "October: earned ₹5,250 from 7 jobs. Spent ₹960 on parts, kept ₹4,290.",
      "reply": {
        "en": "October: earned ₹5,250 from 7 jobs. Spent ₹960 on parts, kept ₹4,290.",
        "hi": "अक्टूबर में ₹5,250 की कमाई, 7 जॉब। सामान पर ₹960 खर्च, ₹4,290 बचे।"
      },
      "result": {
        "jobs": 7,
        "kind": "figures",
        "period": {
          "to": "2026-10-31",
          "from": "2026-10-01",
          "label_en": "October",
          "label_hi": "अक्टूबर"
        },
        "figures": [
          {
            "value": 5250,
            "measure": "earned"
          },
          {
            "value": 960,
            "measure": "spent"
          },
          {
            "value": 4290,
            "measure": "kept"
          }
        ]
      },
      "at": "2026-11-28T09:40:11.109Z"
    }
  ]
}
```

#### GET /api/me/work as Imran (83 rows, first two)

```json
{
  "count": 83,
  "counts": {
    "employer": 0,
    "self": 83,
    "since": "2026-06-01T06:30:00.000Z"
  },
  "rows": [
    {
      "job_id": 12,
      "at": "2026-11-25T05:30:00.000Z",
      "customer": "Nair ji",
      "customer_hi": "नायर जी",
      "vehicle": null,
      "vehicle_hi": null,
      "work": {
        "hi": "सॉकेट बदला",
        "en": "Replaced the socket"
      },
      "stamp": "self"
    },
    {
      "job_id": 11,
      "at": "2026-11-22T05:30:00.000Z",
      "customer": "Sharma ji",
      "customer_hi": "शर्मा जी",
      "vehicle": null,
      "vehicle_hi": null,
      "work": {
        "hi": "पंखे का रेगुलेटर बदला",
        "en": "Replaced the fan regulator"
      },
      "stamp": "self"
    }
  ],
  "passport_url": "/p/<24-char token>",
  "passport_token": "<24-char token>"
}
```

#### GET /api/me/work as Raju (29 rows, first two)

```json
{
  "count": 29,
  "counts": {
    "employer": 29,
    "self": 0,
    "since": "2026-06-03T11:30:00.000Z"
  },
  "rows": [
    {
      "job_id": 28,
      "at": "2026-11-24T05:30:00.000Z",
      "customer": "Qureshi ji",
      "customer_hi": "कुरैशी जी",
      "vehicle": "Thar",
      "vehicle_hi": "थार",
      "work": {
        "hi": "सर्विस की",
        "en": "Serviced"
      },
      "stamp": "employer"
    },
    {
      "job_id": 25,
      "at": "2026-11-14T05:30:00.000Z",
      "customer": "Menon ji",
      "customer_hi": "मेनन जी",
      "vehicle": "Hunter",
      "vehicle_hi": "हंटर",
      "work": {
        "hi": "इंजन ट्यूनिंग की",
        "en": "Tuned the engine"
      },
      "stamp": "employer"
    }
  ],
  "passport_url": "/p/<24-char token>",
  "passport_token": "<24-char token>"
}
```

#### GET /api/me/work as Salim (23 rows; the newest is today's job 133, still self recorded)

```json
{
  "count": 23,
  "counts": {
    "employer": 22,
    "self": 1,
    "since": "2026-06-05T04:30:00.000Z"
  },
  "rows": [
    {
      "job_id": 29,
      "at": "2026-11-28T09:40:10.229Z",
      "customer": "Dubey ji",
      "customer_hi": "दुबे जी",
      "vehicle": "Dzire",
      "vehicle_hi": "डिज़ायर",
      "work": {
        "hi": "सर्विस और धुलाई की",
        "en": "Serviced and washed"
      },
      "stamp": "self"
    }
  ],
  "passport_url": "/p/<24-char token>",
  "passport_token": "<24-char token>"
}
```

#### GET /api/me/work as Meena

```json
{
  "count": 0,
  "counts": {
    "employer": 0,
    "self": 0,
    "since": null
  },
  "rows": [],
  "passport_url": "/p/<24-char token>",
  "passport_token": "<24-char token>"
}
```

#### GET /api/passport/<Raju's token> (no Authorization header; 29 rows, first three)

```json
{
  "name": "Raju",
  "name_hi": "राजू",
  "trade": {
    "hi": "गाड़ी मैकेनिक",
    "en": "Vehicle technician"
  },
  "count": 29,
  "rows": [
    {
      "at": "2026-11-24T05:30:00.000Z",
      "work": {
        "hi": "सर्विस की",
        "en": "Serviced"
      },
      "stamp": "employer"
    },
    {
      "at": "2026-11-14T05:30:00.000Z",
      "work": {
        "hi": "इंजन ट्यूनिंग की",
        "en": "Tuned the engine"
      },
      "stamp": "employer"
    },
    {
      "at": "2026-11-04T05:30:00.000Z",
      "work": {
        "hi": "व्हील बैलेंसिंग की",
        "en": "Balanced the wheels"
      },
      "stamp": "employer"
    }
  ]
}
```

#### GET /api/passport/<Imran's token>

```json
{
  "name": "Imran",
  "name_hi": "इमरान",
  "trade": {
    "hi": "इलेक्ट्रीशियन",
    "en": "Electrician"
  },
  "count": 83,
  "rows": [
    {
      "at": "2026-11-25T05:30:00.000Z",
      "work": {
        "hi": "सॉकेट बदला",
        "en": "Replaced the socket"
      },
      "stamp": "self"
    }
  ]
}
```

#### GET /api/jobs/export.csv as Meena (first 6 of 82 lines)

```text
Job,Date,Customer,Vehicle,Work,Status,Total,Paid,Due,Payment
141,2026-11-28,Sharma ji,Swift,Noise from the brakes,new,0,0,0,
140,2026-11-28,Sharma ji,WagonR,Service is due,in_progress,0,0,0,
138,2026-11-27,Iyer ji,i20,Needs a battery,waiting_parts,0,0,0,
135,2026-11-27,Singh ji,Bolero,The vehicle keeps stalling,in_progress,0,0,0,
139,2026-11-27,Khan sahab,Splendor,Needs a chain set,waiting_parts,0,0,0,
```

#### GET /api/jobs/export.csv as Imran (first 4 lines)

```text
Job,Date,Customer,Vehicle,Work,Status,Total,Paid,Due,Payment
83,2026-11-25,Nair ji,,Replaced the socket,completed,200,0,200,received
82,2026-11-22,Sharma ji,,Replaced the fan regulator,completed,300,0,300,received
81,2026-11-19,Bose ji,,Fitted two fans,completed,1400,0,1400,pending
```

### 6.3 What the live answers show that the docs and types do not say

1. **Stale money columns (data, not code).** Every seeded job has `paid: 0`, `advance: 0`, `due_amount == total`, whatever its `payment`. `CustomerPage.stats.paid` is 0 and `stats.pending` equals `earned` for fully paid customers; the CSV's `Paid` column is 0 and `Due` equals `Total`. `Summary.pending` (3800) and `Hisaab.pending` (3800, 2 jobs) are right, because they are computed from `payment === "pending"`. After a reseed, `paid == total` and `due_amount == 0` on received jobs. Screens should mark a job unpaid from `payment` (`pending` or `partial`), and show `due_amount` only then.
2. `mode` is `{"speech":"none","nlu":"rules","limited":false}` for everyone: no mic, rules parser. Voice screens (listening, thinking, hands-free) cannot be exercised against this container until keys are set in `.env`.
3. A technician is NOT refused `GET /api/summary`, `GET /api/customers/:id` or `GET /api/jobs/export.csv` (same bytes as the manager). The shop's money in them is hidden only if the app hides it.
4. `GET /api/customers/:id`: `customer.since` is a full ISO timestamp (`"2026-10-17T04:30:00.000Z"`), `phone` is null for all seeded customers, `jobs` follows the list order (team: open first), and the response also has an ETag.
5. `JobDetail.earlier[].work` is the raw text as said (`"clutch plate badli"`), one string, no Hindi side; `earlier[].work` is null and `amount` 0 for an open job with no work yet (job 140 in job 141's list).
6. `timeline` is ordered by update id: on jobs 78 and 118 the parts-cost row (30 minutes OLDER) is first.
7. Removed rows on job 141 carry `deleted_by`, `deleted_by_hi`, `deleted_at`, and their `_t` pairs are the raw Latin sentence on both sides (written with no model).
8. Stored chat results come back from JSONB with their keys in a different order than a fresh `POST /api/ask` answer (`{"jobs":7,"kind":"figures","period":{"to":...,"from":...}}`): never depend on key order.
9. `Hisaab.people.rows[]` has only `name` (Latin). `Hisaab.months` can hold fewer than six rows for a past month.
10. `MyWork.counts.since` is an ISO timestamp. Meena's My work is `{count:0, counts:{employer:0,self:0,since:null}, rows:[]}` (an empty state the design must handle). Salim has one `self` row (today's job 133, awaiting the OK).
11. Imran has no open, overdue or waiting job at all: `GET /api/summary` tiles are four empty lists and `today.line` is "0 open, 0 waiting for parts, 0 completed today." Any "open jobs" sample on a solo screen has no live counterpart until a job is created through `POST /api/say`.
12. `/api/health` and `/api/me` report `version: "0.0.0"`.
13. `CORS_ORIGINS` is empty in the running container: use the same origin (`http://localhost:8080`) or the Vite proxy; a direct browser call from `http://localhost:5173` to `:8081` is blocked.
14. The `web` container still serves the frontend built at 09:37Z; `/p/<token>` on 8080 returns that old app's `index.html`. It needs `docker compose up -d --build web` after the redesign lands (not done here).
