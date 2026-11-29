# Frontend integration notes: what the adapter maps

For whoever writes the live adapter behind `frontend/src/api/index.js` (the seam that today answers from the in-browser mock). It comes from a read-only audit of the frontend branch `feat/frontend-implementation` against the real API on 28 Nov: every backend answer below was a real call. The reference for every field is [`api_completion.md`](../architecture/api_completion.md); this page only lists where the two sides differ and the exact change.

**Already fixed on the backend** (nothing to map any more): `GET /api/summary` has `kind` (`"manager"` or `"solo"`) and the solo money fields at the top level; the manager's OK is a `done` card with `can_undo: true`, `count` and `jobs`; `POST /api/say` accepts `screen` `summary` and `mywork`; `GET /api/me/work` returns `passport_token`; a saved card has `is_new`; job page rows have `kind`, `text`, `work`, `old_amount`, `changed_by` and `changed_by_hi`; a sign-up OTP has four digits; `kind: "team"` with no `team_code` starts a team and the person is its manager; "Bose ji ke paise mil gaye" (no amount) settles the pending job; the OTP is trimmed (as the mock does); a "New job" tap on a job page (`create`, no `job_id`) is accepted and saves to a new job; a spoken "nahi" to a "Which job?" question closes it (it no longer undoes the last save). The full list of 28 Nov changes is at the top of [`api_completion.md`](../architecture/api_completion.md).

## 1. From `call(name, args)` to HTTP

All calls send `Authorization: Bearer <token>` except `health`, `login`, `signup`, `signupVerify` and `passport`. Errors are always `{ "error": "<code>" }`: build the `ApiError` from the **body's** code and the response's status (`Retry-After` in seconds when present; 409 and 404 each carry two codes).

| call | method and path | body | `client_id` |
|---|---|---|---|
| health | `GET /api/health` | none | none |
| login | `POST /api/login` | JSON `{mobile, otp}` | none |
| me | `GET /api/me` | none | none |
| logout | `POST /api/logout` | none; the answer is **204 with no body** (do not call `res.json()`; return `null`) | none |
| jobs | `GET /api/jobs` | none | none |
| job | `GET /api/jobs/:id` | none | none |
| editJob | `PATCH /api/jobs/:id` | JSON `{client_id, field, value}`; `field` is `customer`, `vehicle`, `complaint` or `amount` (for `amount`, `value` is a whole number of rupees, 1 to 999,999,999, as a number or as digits) | in the JSON body |
| say | `POST /api/say` | **multipart** `FormData`: `client_id`, `screen`, `source`, then `text` **or** `audio` (`form.append("audio", blob, "speech.webm")`). Add `job_id` only when it is not null (as a string) and `create` only when true (as `"true"`): `job_id=null` or `create=false` is a `400`. On a job page, the "New job" tap sends `screen=job` and `create=true` and **no** `job_id` (a `job_id` sent beside `create` is ignored, so the tap never saves onto the page's job; the job is the one the sentence is about). Never set `Content-Type` yourself | form field |
| undo | `POST /api/undo` | JSON `{client_id}` | in the JSON body |
| summary | `GET /api/summary` | none | none |
| confirmAll | `POST /api/jobs/confirm` | JSON `{client_id}` | in the JSON body |
| confirmJob | `POST /api/jobs/:id/confirm` | JSON `{client_id}` | in the JSON body |
| markPaid | `POST /api/jobs/:id/payment` | JSON `{client_id}` | in the JSON body |
| decide | `POST /api/updates/:id/decision` | JSON `{client_id, decision, reason?}`: see section 3 | in the JSON body |
| myWork | `GET /api/me/work` | none | none |
| passport | `GET /api/passport/:token` | none, no token | none |
| signup | `POST /api/signup` | JSON `{name, mobile}` | none |
| signupVerify | `POST /api/signup/verify` | JSON `{mobile, otp, kind, team_code?, trade?}` | none |

A `client_id` belongs to one route: the same id sent to another route is a `400`. The seam keys its ids by call name, so that holds.

## 2. The saved card

The card has `is_new`, `job`, `changes`, `line`, `note`, `old_amount`, `can_undo`, and `parts_cost` when a parts cost was said. It has **no** `title`, `amount`, `amount_kind`, `payment` or `status`.

- `amount`, `amount_kind`, `payment`, `status`: read them from `changes` (`changes.find((c) => c.field === "amount")?.value ?? null`, and the same for the other three). An estimate is in `changes`, not in `job.total`.
- The heading: word it from `is_new` with the frontend's own strings ("सेव हो गया" / "Saved", "नया जॉब बन गया" / "New job created").
- A correction (`old_amount` set) shows its struck amount even though the card has no `amount` block: draw `old_amount` outside that block.
- After a payment tap, `changes` holds `amount`, `amount_kind: "payment"` and `payment`, and `can_undo` is true. After a decision it holds `decision` (and `reason`) and `can_undo` is false: a decision is not undone.

## 3. Cost requests

| | Frontend mock | Backend |
|---|---|---|
| Timeline item `decision` | `null` unanswered, `"yes"`, `"no"` | `"pending"` unanswered, `"approved"`, `"sent_back"`; `null` for an ordinary update |
| Timeline item `kind` | `"cost_request"` | `"cost_request"` (now sent) |
| Request body of `decide` | `{decision: "yes"}` or `{decision: "no", reason}` | `{decision: "approved"}` or `{decision: "sent_back", reason}`; `reason` is required with `sent_back`, not allowed with `approved` |

Map in the adapter: `"yes"` to `"approved"`, `"no"` to `"sent_back"`, and read `"pending"` as unanswered (`undecided = decision === "pending"`). Or change the screens to use the backend's words. `reason` is `customer_refused`, `wrong_amount` or `not_needed` in both.

A manager's answer that is not valid is a `200` with an `error` card ("This cost request is already answered.", "Nothing to decide here."), not a `404`.

## 4. Answers and questions

- **"Several jobs match"** (D1): the answer has `about: null` and `reply_parts: { title, line }`. For the frontend's `matches` shape: `if (res.reply_parts && card.kind === "answer") { card.about = { kind: "matches", count: card.list.length, customer: null, customer_hi: null, vehicle: null, vehicle_hi: null, place: null, place_hi: null, total: null }; card.title = res.reply_parts.title; card.line = res.reply_parts.line; }`.
- **A spoken "nahi"** (the whole sentence) to a question, whether "Which job?" or the yes/no ones, closes it: `intent: "answer"` and an `error` card (`retry: false`, `doubt: false`) with the reply "Not saved." (`hi`: "सेव नहीं हुआ: " and the sentence that caused the question). Nothing is saved and nothing is undone.
- **A question card** has no `form`. A single choice that is not a job ("New job?") is the yes/no form: `form = choices.length === 1 && !choices[0].job ? "yes_no" : "jobs"`. The "Already open, add to it?" question has two choices (the job and "New job"), which reads fine as a list.
- **Money-pending rows** have `job` and `job_id` but no `at`: use `row.job.completed_at ?? row.job.at`.
- **Intents** the backend sends: `update_job`, `new_job`, `correct`, `ask_history`, `ask_count`, `ask_today`, `ask_hisaab`, `confirm_jobs`, `cost_decision`, `undo`, `answer`, `ignored`, `unknown`. A payment tap is `update_job`, "paisa baaki" is `ask_count`, a decision is `cost_decision`. The frontend only reads `intent === "undo"`, so nothing breaks; update the typedef.
- **An accounts question** ("Is mahine kitna kamaya?") answers `intent: "ask_hisaab"`, reply "Answering in the chat." and `card: { kind: "open_chat", text }`. The frontend has no chat screen yet. The easy and good way: when the card is `open_chat`, call `POST /api/ask` with `{client_id, text: card.text}` and show its `reply` as a plain message (the answer is counted by code and equals Hisaab's figures). Or leave `chat` and `hisaab` out of what you use and the sentence still gets a polite line.
- **Parts cost.** A sentence with a price and a parts cost saves two rows: the update (with the sentence) and a row with `amount_kind: "cost"` that reads "Parts cost 180 rupees". Add `"cost"` to the `amount_kind` type, and draw that row as a parts line, not as a second charge.

## 5. Errors

The backend's codes: `bad_request` 400, `no_session` 401, `bad_login` 401, `not_allowed` 403, `not_found` 404, `bad_team_code` 404, `in_progress` 409, `mobile_taken` 409, `too_large` 413, `slow_down` 429, `server_error` 500 or 503.

- Add `not_allowed`, `mobile_taken` and `bad_team_code` to `ErrorCode` and `STATUS_OF`. Take the status from the response when you build the error.
- `mobile_taken`: show "इस नंबर का खाता पहले से है, लॉग इन कीजिए।" with a link to the login (`SIGNUP_TAKEN` in `shared/strings.ts`). `bad_team_code`: show "यह टीम कोड नहीं मिला, दोबारा देखिए।" (`SIGNUP_BAD_CODE`).
- `slow_down` carries `Retry-After` (up to 3600 seconds). A name over 40 characters on sign-up is a `400`: set `maxLength={40}`.
- A technician calling `GET /api/hisaab` or the chat gets `403 not_allowed`; a technician's confirm or decision is a `200` with an error card "Only the manager can do this.".

## 6. Smaller differences

- **Sign-up trade.** The verify call takes `trade` (`vehicle`, `electrician`, `general`) for a solo worker and for a new team. Without it every new worker's Work Passport says "Other work". Add the picker (gap decision D5).
- **`doubt` on error cards** is `true` only for "which job?", "no job by that name", "name the job" and "open the job" (replies 11, 13, 14, 29). "Only the manager can do this.", "Nothing to change.", "Nothing is waiting." and "Nothing to remove." are `doubt: false` (red). Fix the mock.
- **Order.** `GET /api/jobs` and the manager's `to_confirm` list are by latest activity, not by job number. Fix the mock and its fixtures.
- **Solo money numbers** follow decision D3: `received` and `jobs` are this month's, `pending` and `pending_jobs` are every unpaid job of any month. The mock counts the last four weeks.
- **`PATCH /api/jobs/:id`** takes `customer`, `vehicle`, `complaint` or `amount` (a whole number of rupees, as a number or digits); an amount can also be corrected by saying it. An earlier version of this page said `amount` was not accepted: it is.
- **`Me.shop.team_code`** is a string for a manager (the owner of a newly started team too) and `null` for everyone else.
- **Hands-free** (`in_cancel_window`, `ignored`) is for later: the frontend does not send them.
- **ETag.** The poll routes (`jobs`, a job, `summary`, `hisaab`) send an `ETag`; a browser `fetch` revalidates on its own. A `304` has no body.

## 7. Done (28 Nov): where the adapter lives

- **The adapter is written.** `frontend/src/api/live/` holds the HTTP calls of section 1 and the mappings of sections 2 to 6 (one small function per shape, each with tests). The seam (`frontend/src/api/index.js`) uses it by default; the in-browser mock answers only in the tests and in a dev server started with `VITE_API=mock` (a build needs `VITE_ALLOW_MOCK_BUILD=true` as well, so it cannot ship by accident).
- **`docker compose up` runs two app containers and the database.** `web` (nginx, `infra/Dockerfile.web`, `infra/nginx.conf`) serves the built frontend on `http://localhost:8080` and passes `/api` to `api` over the compose network. The browser sees one origin, so there is no CORS and the installable app works. `api` alone is on `127.0.0.1:8081`.
- **A browser app on its own dev server** proxies `/api` to `http://localhost:8080` (Vite does: `frontend/vite.config.js`), or the API is started with `CORS_ORIGINS=http://localhost:5173`. A phone on the Wi-Fi needs `API_BIND=0.0.0.0` in `.env`.
- **An accounts question** (`open_chat`) is answered in place: the adapter sends `card.text` to `POST /api/ask` and the sheet shows that reply as a plain message. There is still no chat screen.
- **Frames.** The API and the web container refuse to be put in a frame on another origin (`X-Frame-Options: SAMEORIGIN`). The installable app on the same origin is not affected.

## 8. The job as a form (28 Nov night)

Render `GET /api/jobs/:id` as a form: the customer and place, `due` (when), the complaint or summary, a task table from `items` (description, amount, minutes when present), the `total`, then `advance`, `paid`, `due_amount`, and the `payment` chip (`received`, `pending`, `partial`). `visit_time` and per-item `minutes` are null until the parser reads them. A summary question day by day returns `series`; a plain period returns `figures`. See api_completion.md.
