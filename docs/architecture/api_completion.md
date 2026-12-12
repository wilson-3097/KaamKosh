# KaamKosh API completion tracker and reference

For the people building the web and mobile apps. Every endpoint below is built, tested and verified, and was pushed to `main`. An endpoint is added here in the same push that ships it, so if it is not on this page, it is not ready to integrate. Last updated with the fixes from the five-reviewer pass of 28 Nov (see "Changed on 28 Nov" below).

The exact types are in [`shared/types.ts`](../../shared/types.ts) (import them: `import type { SayResponse } from "@kaamkosh/shared/types"`). The screens are in [`canvas/`](../../canvas/). Writing the live adapter for the frontend? [`frontend-integration-notes.md`](../engineering/frontend-integration-notes.md) lists where the frontend mock and this API differ, with the exact mapping. Product rules are in [`kaamkosh-specs.md`](../product/kaamkosh-specs.md) and the design in [`kaamkosh-system-design.md`](kaamkosh-system-design.md).

**Fields are only ever added, never renamed or removed.** If a field you use goes missing, that is a bug: tell Wilson.

## What is ready

| Endpoint | What it does | Status |
|---|---|---|
| `GET /api/health` | Is the server up, and which services are on | Ready |
| `POST /api/login` | Mobile number and OTP in, token out | Ready |
| `GET /api/me` | Who is signed in, which features are on | Ready |
| `POST /api/logout` | Ends the session | Ready |
| `GET /api/jobs` | The jobs list (solo and shop) | Ready |
| `GET /api/jobs/:id` | One job with its timeline and change log | Ready |
| `POST /api/say` | A spoken or typed sentence, or a tapped choice | Ready |
| `POST /api/undo` | The Undo button | Ready |
| `GET /api/summary` | The Summary tab: a team's tiles and counts, or a solo worker's money (`kind` says which) | Ready |
| `POST /api/jobs/:id/confirm` | The manager's OK by tap | Ready |
| `PATCH /api/jobs/:id` | Fix a customer, vehicle, complaint or amount by typing | Ready |
| `POST /api/jobs/confirm` | "All good": the OK on every job awaiting it | Ready |
| `POST /api/jobs/:id/payment` | The "मिले" tap: a pending payment is received | Ready |
| `POST /api/updates/:id/decision` | The manager answers a cost request | Ready |
| `GET /api/hisaab` | Hisaab: the six insights (solo and manager) | Ready (no v2 screen yet) |
| `POST /api/ask` | The chat: a question, typed or spoken | Ready (no v2 screen yet) |
| `GET /api/ask` | The chat history, last 50 messages | Ready (no v2 screen yet) |
| `POST /api/signup` | Sign-up step 1: name and mobile in, `{ otp }` out (the app shows it as the test OTP); `{ sent: true }` instead when the server runs with `SHOW_OTP=false` or `SIGNUP_OTP_IN_REPLY=false` (see section 33) | Ready |
| `POST /api/signup/verify` | Sign-up step 2: OTP checked, account made, signed in | Ready |
| `GET /api/me/work` | My work: your own finished jobs, and the link to your Work Passport | Ready |
| `GET /api/passport/:token` | The public Work Passport page, no login | Ready |
| `POST /api/held/:id/commit` · `POST /api/held/:id/cancel` | Read back, then save: commit or cancel a held sentence (section 9) | Ready |
| `GET /api/jobs?tab=&q=` | The jobs list with tabs, counts, day groups and search (section 23) | Ready |
| `GET /api/customers/:id` · `POST /api/customers/:id/merge` | The customer page and merging two customers | Ready |
| `GET /api/jobs/export.csv` | The jobs export | Ready |
| `GET /api/hints?screen=` · `GET /api/brief` · `GET /api/today` | Sentences to try, the morning line, the value strip (section 22) | Ready |
| `GET /api/jobs/:id/bill?kind=bill\|remind&lang=` | The bill or reminder message and its WhatsApp and UPI links (section 22) | Ready |
| `GET /api/words` · `DELETE /api/words` | The spellings a shop has taught the app: list and delete (section 27) | Ready |

The change list for the frontend team, in one page, is [`frontend-handoff.md`](../engineering/frontend-handoff.md). Nothing else is planned for the server in this release. What is still open is the live deployment: until the speech and model keys are set, `mode.speech` is `"none"` and sentences are read by rules. The screens-v2 gap analysis is in [`screens-vs-api-gap.md`](screens-vs-api-gap.md).

---

## Changed on 28 Nov, afternoon (voice-first plan, Phase 1a)

Fields were only added. The plan this follows is `docs/plans/2026-11-28-voice-first-accuracy.md`.

- **`POST /api/say` has four more `intent` values,** each read without the model:
  - `schedule`: "yeh job Raju ko do", "Sharma ji ki WagonR kal shaam tak deni hai". It sets the job's assignee and due day and answers with a `saved` card whose `changes` hold `assignee` and/or `due` (the same fields as a new job's), `can_undo: true`. An undo puts the old values back. A technician may give a job only to themselves; anything else is reply "Only the manager can do this."
  - `decide`: the manager's "1800 manzoor" or "nahi, customer ne mana kar diya" answers the waiting cost request of the job said (else of the open page, else the shop's only one), with the same `saved` card and reply as `POST /api/updates/:id/decision`. It is never a charge. An amount said must be the request's ("The request is for ₹1800. Nothing approved."), and a send-back needs one of the three reasons. From anyone but the manager the sentence stays the update it was.
  - `remove_job` ("galti se bana, hata do") and `edit_field` (a customer's place, a mobile number, a number plate): they work now (Phase 3, section 25). This note is the state of the afternoon of 28 Nov.
- **A mobile number or a number plate is never read as rupees,** and no amount above nine digits is read. "Verma ji ka phone number 9876543210 hai" used to fail with a 500.
- **"kal shaam tak" is tomorrow** (it was today).
- **A command is a command only when the sentence says nothing else.** "Khan sahab ki Splendor, customer ne estimate approve kar diya, clutch plate badal di, 1800 liye" is an update (work and ₹1800 received), not an approval; "purani battery ki jagah nayi battery dali" is work, not a place change; "nahi manzoor hai", "na manzoor" and "namanzoor" are refusals (a refusal with no reason asks for one). A number plate needs its series letters ("ka 25000" is work and money). On a solo shop a due day said on a job page, or with a customer's name ("Gupta ji ka kaam kal tak dena hai"), goes to that job.

## Changed on 28 Nov, night (job as a form: line items and a money ledger) — CONTRACT CHANGE for the frontend

Fields were only added; `payment` gained a value.

- **`GET /api/jobs/:id` returns `items: { id, description, amount, minutes: number | null }[]`.** "TV ke 1000, fans ke 500, tube light ke 200" (or the long English sentence) is saved as three items and the job total is their sum (1700). Render it as the form's task table. An undo or a deleted update removes its items. `minutes` is always null for now (not read from speech yet). If the amount of an update with items is corrected so that the items no longer add up, `items` leaves them out; an undo brings them back.
- **Job summaries (list and detail) gain `paid`, `advance`, `due_amount` and `visit_time`.** `paid` is the money received (never above `total`), `due_amount` is `total - paid`. `advance` is what was received before the work was marked done; a solo worker's first update is already "done", so it reads 0 there. `visit_time` is `"HH:MM"` (24 hour clock) when a visit time was said with a new job or an update ("naya job Priya, geyser ki repair, kal subah 10 baje", "shaam 5 baje", "3:30 baje", "10 am"); "kal" or "aaj" before it sets the due day. Otherwise null.
- **`payment` can be `"partial"`:** the last word was "received" but `paid` is below `total` ("500 advance mila" on a 1700 job: paid 500, due 1200). "1200 mil gaye" then makes it `"received"`. Insight rows grouped by payment can say `partial`.
- **"advance diye / mila" counts as money received.**
- **Summary questions:** "last week" / "pichhle hafte" answers `figures`; ask day by day ("din ke hisaab se", "day wise") for `series` (chart) and a list of jobs for `table`.
- **Main mic:** "total kitna aaya", "aaj kitna aaya" and "<known customer> ka kitna baaki hai" now open the accounts chat (`open_chat`, answered by `/api/ask`) instead of answering a count of today's jobs or the whole shop's pending money.
- **Part payment in one sentence:** "500 liye, 200 baaki" (either order) saves a bill of ₹700 and a payment row of ₹500: the job is `payment: "partial"`, `paid` 500, `due_amount` 200, the reply adds "₹500 received, ₹200 due." One undo takes both back. "500 liye, 800 liye" (two payments) still keeps the first and says so.
- **Money fixes:** the same amount said again with "completed" ("gaadi de di, 1500 rupaye" after a 1500 bill) restates the bill and adds nothing (it doubled it to 3000 before). "100 kam kiye", "50 chhod diye", "discount" lower the bill: saved as a `total` row of the bill less the discount; more than the bill is an error.
- **Also:** "sabse zyada paisa kisne diya?" opens the chat (earned, per customer); a count the model invents for a sentence the rules do not read ("kal ka plan kya hai") is refused and answers "not understood".
- **Not done yet:** per-item minutes are not parsed; a visit sentence that names a new customer without "naya job" ("Michael ke ghar kal 10 baje jaana hai") is not understood; the reply to a per-customer question does not name the customer.

## Changed on 28 Nov, late night (read back, then save; earlier jobs) — CONTRACT CHANGE for the frontend

Fields and routes were only added. Nothing changes for an app that does not send `hold`.

- **`POST /api/say` takes an optional form field `hold=true`.** A sentence that would save something (card `saved`) is then **not saved**: the reply carries `held: { id, commit_after_ms: 5000 }`, `reply` is the read-back (the facts without the closing "Saved."), and `card.can_undo` is false. Questions, answers and errors are never held and come back as before.
- **`POST /api/held/:id/commit`** saves it now (the same save as without `hold`, run for real); **`POST /api/held/:id/cancel`** drops it. Both answer `{ status: "committed" | "cancelled", response: SayResponse | null }` and are safe to repeat (a second call answers what the first did; a commit after a cancel stays cancelled). Another user's id is a 404; a call while the commit is running is a 409 `in_progress`.
- **What the app does:** read the reply aloud, show a countdown and a cancel button, call commit when `commit_after_ms` passes in silence (or on "haan" or a tap), cancel on "nahi" or a tap.
- **Spoken answers:** while a sentence is held, a next sentence of only "haan", "theek hai", "ok", "save karo" (and the Devanagari forms) commits it and answers with the saved response; "nahi", "cancel", "rehne do" drops it (`intent: "cancel_held"`, reply "Okay, nothing saved."). Any other sentence commits the held one first, then runs, so "nahi, 1200" corrects the record just saved.
- **If the app never calls back,** the server saves the held sentence after 20 seconds.
- **`GET /api/jobs/:id` returns `earlier: { id, number, at, work, amount }[]`:** up to five other jobs of the same customer, newest first ("Earlier here" on the job page); empty when the job has no customer.

## Changed on 28 Nov, late night (the receipt on every reply) — CONTRACT CHANGE for the frontend

`POST /api/say`, `/api/undo`, `/api/held/:id/commit` and the other action routes that answer a `SayResponse` now carry **`receipt`** (added; nothing removed). It answers, in both scripts: what happened, what was updated, did it work, if not why, and what next, so the app does not have to ask the user to speak and confirm again.

- `status`: `saved` (kept) | `held` (read back, not saved yet) | `answered` (a read) | `needs_input` (a choice is asked) | `done` (an undo, the OK) | `failed` (nothing saved).
- `ok`: `true` worked, `false` failed, `null` waiting for the user's choice. `saved`: whether anything was written.
- `what`: the reply. `changes[]`: `{ field, label, from, to }`, with the old amount in `from` for a correction. `created[]` (a job, the line items, a payment note), `updated[]`, `removed[]`.
- `reason`: `{ code, text }` on failure. Codes: `no_open_job`, `job_unclear`, `name_missing`, `not_understood`, `no_audio`, `no_network`, `no_mic`, `not_allowed`, `job_locked`, `undo_refused`, `nothing_to_undo`, `nothing_to_change`, `not_by_voice`, `not_available`, `already_answered`, `reason_needed`, `nothing_to_decide`, `timed_out`, else `failed`.
- `warnings[]`: saved, but not clear: `amount_unclear`, `two_amounts`, `amount_unusual` (section 30).
- `next[]`: what to do now. `action` is `undo`, `commit` / `cancel` (with `held_id`), `say` (with an example sentence in `hint`), `choose` (send `text` back with `source: "choice"`, `job_id`, `create`), `open_job`, `open_chat`, `retry`, `type`, `ask_manager` or `ok`.
- `job`, `items`, `money`: the job as it stands now with its line items and `{ total, paid, advance, due_amount, payment }`, when the reply is about a job.

Every voice state drawn in the web "voice panel, every state" screen has a receipt: saved, new job, no job for the name (`no_open_job` with a say hint to start one), several jobs fit, which job (`needs_input`), amount not clear (`warnings`), two amounts, correction (from and to), undo, nothing heard, no network, no mic, not understood, job closed, only the manager, not available yet, sab theek hai.

## Changed on 28 Nov, late night (web screens: customer page, export, team today) — CONTRACT CHANGE for the frontend

Matches the new web designs (`en-web-*`, `hi-web-*`). Fields and routes only added.

- **`GET /api/customers/:id` → `CustomerPage`** (Customer page, "All jobs here"): `customer { id, name, name_hi, place, place_hi, phone, since }` ("Customer since Aug 2026"), `jobs[]` (every `JobSummary`, newest first: date, work, amount, payment), `stats { jobs, earned, paid, pending }` ("From Sharma ji: Jobs 3, Earned, Pending") and `latest` (the newest job in full, the selected job panel). 404 for another shop's customer.
- **`POST /api/customers/:id/merge` `{ into }`** ("Merge customer"): moves every job and vehicle to `into`, removes the customer. 403 for a technician, 404 when either is not in the shop or they are the same, 400 for a bad body.
- **`JobSummary.customer_id`** (new; null for a job with no customer) links a row to the customer page.
- **`GET /api/jobs/export.pdf`** (what "Export" downloads now): the same filtered jobs as a landscape A4 PDF (`Job, Date, Customer, Work, Status, Billed, My cost, Profit, Paid, Due`), header row on every page, `application/pdf`, `kaamkosh-jobs.pdf`. Not for a technician (403). Helvetica only: a character outside Latin-1 prints as `?`. The CSV route stays for spreadsheets.
- **Loss.** `profit` on a job is `total - cost` whenever a cost is known, so it is negative for a loss, and minus the cost when nothing was charged. "500 ka nuksan hua" / "loss of 500" is read as a cost of the bill plus 500 (the bill said in the sentence, else the job's own). Insights totals, months and people rows carry the same signed profit; the screens word a negative one as a loss.
- **Reply language.** `reply_lang` on a say answer is the language the speaker used: the one Sarvam detected (`language_code`), else the script of the sentence, and romanised Hindi counts as Hindi. The app speaks the reply in it whatever the screen language is.
- **`GET /api/jobs/export.csv`** ("Export"): the shop's jobs as CSV (`Job, Date, Customer, Vehicle, Work, Status, Total, Paid, Due, Payment`); a cell that starts with `= + - @` is made text.
- **`GET /api/jobs/:id`** adds `neighbors { prev_id, next_id }` (Previous and Next on the web job page, by job number) and `job.visit_number` ("3rd visit" of this vehicle; null with no vehicle).
- **`GET /api/summary` (manager) `by_technician[]`** adds `done_today` ("Team today: 2 open · 0 done today").
- **`GET /api/me/work`** adds `counts { employer, self, since }` ("Employer attested 31", "Self recorded 7", "since Jun 2026").
- **`DELETE /api/ask`** ("Clear" on the Ask page): deletes the caller's chat history, 204; 403 for a technician.
- **`GET /api/hisaab?month=2026-10`** (the Hisaab month picker): the same six insights for that month (a past month runs the whole month; the six-month chart ends at it). A later or malformed month is a 400.
- **Already supported by existing routes:** the Jobs table's tabs and search (filter `GET /api/jobs` on the client: `payment`, `at`, `customer`, `work`), the manager board columns (group by `status`, `overdue`), Show removed (`timeline[].deleted_at`), the right-column voice panel (every state has a `receipt`).

## Changed on 28 Nov, late night (display-ready data: the frontend only displays) — CONTRACT CHANGE for the frontend

Decision: all processing happens in the backend. The audit is `docs/product/design-vs-api-audit-2026-11-28.md`; this is its first slice.

- **Money in every reply uses Indian grouping:** "₹1,500", "₹1,42,600", Hindi "1,500 रुपये" (it was "₹1500"). The frontend's own `money()` must not regroup it.
- **Every `JobSummary` carries `labels`** (list rows, job page, cards, answer rows): `total`, `paid`, `due_amount` ("₹1,200"), `day` ("Today · Sat, Nov 28" / "आज · शनि, 28 नवं"), `time` ("11:40", 24 hour, India time), `due` ("Today", "Tomorrow", "Mon", "Nov 26"; null with none), `status` (`{hi,en}`), `payment` ("Paid", "Pending", "Part paid"; null before any), `late` ("Late" when overdue), `title` ("141 Sharma ji · Swift"). Display them as they are; no formatting, no mapping of `status` or `payment` to words in the frontend.
- **Still to come from the audit:** the same for the timeline, Hisaab, chat results, passport, and the manager home (cost requests, pending money); the jobs list with tab counts and day groups; the full plate number.

## Status of the planned phases

Every phase below shipped to `main`; its shapes are in the numbered sections named here. The plan is `docs/plans/2026-11-28-voice-first-accuracy.md`.

- **Phase 1b, read back, then save:** section 9 and the 28 Nov late-night note above (`hold=true`, `held`, commit and cancel).
- **Phase 1c, part payments:** `paid`, `due`, `payment: "partial"`, `amount_kind` `discount` and `due`.
- **Phase 2, reading India:** numbers, places, payment words, change of mind (README, `docs/engineering/golden-set.md`).
- **Phase 3, one mic:** section 25. The `open_chat` card is still sent for older apps; the answer is in `insight`.
- **Phase 4, the receipt, the bank and quiet repair:** every reply has `receipt` (section 9); quiet corrections are in section 26 and the fixes after review in 28.
- **Phase 5, a memory of each shop's words:** section 27.
- **Phase 6, hearing:** section 29.
- **After the coverage review:** money safety and the usual-bill warning, section 30.
- **Phase 7, the coverage matrix:** `docs/architecture/coverage-matrix.md`. **Phase 8, the golden set:** `docs/engineering/golden-set.md`.

## Changed on 28 Nov (contract changes first, then behaviour)

Fields were only added; nothing was renamed or removed. Two behaviours that an earlier version of this page described have changed, so read the first two items if you wrote code from it.

- **`POST /api/say`, a "New job" tap on a job page.** `create: "true"` now wins over `job_id`: the page's job is never the target of the tap, and a `job_id` sent beside `create` is ignored. The job is the one the sentence is about: a new job for a customer or vehicle that has no open job (the "Start a new job?" answer), and for a "naya job" sentence a new job even when one is open; a sentence that points at an open job still saves to that job. `screen: "job"` with **no** `job_id` is accepted when `create` is `"true"` (before, it was a `400`; adding a `job_id` to get past it saved the sentence on the wrong job). Without `create`, `screen: "job"` still needs a `job_id`.
- **A spoken "nahi" to a "Which job?" question** now closes the question like "nahi" to the yes/no ones: `intent: "answer"`, an `error` card with the reply "Not saved." Before, it was read as an undo of the save made just before. Nothing is saved or undone.
- **OTPs are trimmed.** Spaces around the OTP in `POST /api/login` and `POST /api/signup/verify` are ignored (a pasted OTP often has one).
- **The published sample and judge logins are not locked out by wrong tries.** Their OTPs are public, so a stranger's guesses can no longer lock Imran, Meena or Raju out for an hour. The per-address limits still hold. Any other number keeps all three limits.
- **Safe response headers.** Every response carries `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and `X-Frame-Options: SAMEORIGIN` (the app may not be put in a frame on another origin).
- **The server's access log hides a Work Passport token** (`/api/passport/<token>` and `/p/<token>` are logged as `/api/passport/[redacted]`).
- **Docker publishes the app on this machine only** (`127.0.0.1:8080`) because the API container holds your keys. To test from a phone on the same Wi-Fi, set `API_BIND=0.0.0.0` in `.env`.
- **A model can no longer approve, undo or correct on its own.** "All good" (confirm all jobs), undo and a correction are done only when the sentence says so, as the rules read it; a model that returns one of them for another sentence is overruled. A text field a model returns that leaves out a "nahi" the speaker said ("brake pad nahi badla" read as "brake pad badla") is replaced by the speaker's own words, and one longer than the sentence is dropped (the sentence is saved as the work). Heard text over 300 characters is cut at a word, never inside a number.
- **The rules read more of what people say.** Amounts such as `1.5 hazaar`, `1,25,000`, `2k`, `1500rs`, `ek lakh`, `pandra sau`, `dhaai sau`, `sawa do hazaar` and `teen sau aur pachaas`; `estimate` and `andaza` as an estimate; `mil gaye`, `total` and `advance` as money words; `khule` as "open"; `jee` as an honorific; `parso`; "1200 nahi 1500" as a correction. On a team shop a bare first number that is an existing job number ("141 Salim ko de do") is the job, not an amount. Wording tables: Appendix B of the system design.
- **A place that was said is saved with a new customer** (solo and team shops), so a second "Sharma ji" said with another place is a second customer. On a solo shop the next sentence finds him by that place; a team shop finds people through their vehicles.
- **Saving a payment on a solo job page** goes to that job. Before, "400 rupaye mile" said on a job page whose job had no payment said made a second job and Hisaab counted the money twice.

---

## 1. Run it

```bash
docker compose up -d --build        # the app on http://localhost:8080 (web container; /api goes on to the API container)
```

With no keys the app still runs: `mode.speech` is `"none"` (hide the mic) and a rules parser reads typed sentences.

The keys are optional and go in `.env` (copy `.env.example`): `SARVAM_API_KEY` for speech, and for the model any of `ANTHROPIC_API_KEY` (Claude, local runs), `LLM_API_KEY` (Groq) and `GEMINI_API_KEY`. The model providers are tried in that order, each only when it has a key; a provider that fails, is rate limited or refuses us is skipped for a while and the next one answers, and with none left the rules parser answers. `LLM_ORDER` (a comma list of `claude`, `groq`, `gemini`) picks and orders them; the deployed link uses `groq,gemini`. The start-up log names the providers that run.

Three containers start: `db`, `api` and `web`. `web` (nginx) serves the app on port 8080 and passes `/api` to `api`, so every call in this page works on `http://localhost:8080/api/...`. The API alone is also on `127.0.0.1:8081`. Both are published on this machine only, because the API container holds your keys. A phone on the same Wi-Fi reaches the app only if you set `API_BIND=0.0.0.0` in `.env` first.

Working on the frontend with its own dev server (Vite on 5173, for example)? Either proxy `/api` to `http://localhost:8080` (Vite: `server.proxy`), or start the API with `CORS_ORIGINS=http://localhost:5173` in `.env`.

To put the sample data back after you have been saving things:

```bash
npm run seed:reset
```

That also ends every session, so log in again.

### Sample logins

| Who | Mobile | OTP | Role | Sees |
|---|---|---|---|---|
| Imran | (seeded) | (private) | solo | His own 83 jobs (a solo list; 7 recent ones in the last weeks, the older ones are six months of history, all completed) |
| Meena | (seeded) | (private) | manager | The shop's 81 jobs, numbers 61 to 141, and the summary |
| Raju | (seeded) | (private) | technician | The same shop |
| Salim | (seeded) | (private) | technician | The same shop |
| Deepak | (seeded) | (private) | technician | The same shop |

Imran, Meena and the shop team share one sample world. Anything one of them saves shows for the others, so use `npm run seed:reset` to start clean.

---

## 2. Conventions

- **Base URL.** Same origin as the app in production. JSON in and out, except `POST /api/say`, which is `multipart/form-data`.
- **Auth.** After login, send `Authorization: Bearer <token>` on every call except `GET /api/health`, `POST /api/login`, `POST /api/signup`, `POST /api/signup/verify` and `GET /api/passport/:token`. Keep the token on the device. A `401 no_session` means log in again.
- **Language.** Every line the API words comes as `{ "hi": "...", "en": "..." }`. Show the one the user chose. The language is a device setting, nothing is stored on the server. **One script per screen** (design system rule 2): a Hindi screen shows only Devanagari, an English screen only English. See "Two scripts" below for which field to read.
- **Money** is a whole number of rupees (`1500`). Show it as `₹1,500`.
- **Dates.** `at`, `completed_at`, `deleted_at` are ISO timestamps in UTC (`2026-11-27T18:16:50.371Z`). `due` is an India calendar day (`2026-11-28`). Show times in India time (UTC+5:30, no daylight saving).
- **Job status** is `new | in_progress | waiting_parts | completed`. **Payment** is `received | partial | pending | null` (null: not said; partial: part paid, the rest due).
- **Errors** are `{ "error": "<code>" }` with a status:

| Status | `error` | When |
|---|---|---|
| 400 | `bad_request` | A field is missing or malformed, a text holds a NUL byte, or a `client_id` was already used on another route |
| 401 | `no_session` | No token, a wrong token, or a logged-out one |
| 401 | `bad_login` | Wrong number or OTP |
| 403 | `not_allowed` | (also) a technician asking for a customer page (`GET /api/customers/:id`) |
| 403 | `not_allowed` | A technician calls Hisaab, the chat, the jobs export (`export.csv`), the bill route, `GET/DELETE /api/words` or a customer merge. Sign-up answers `404 not_found` when the feature is off |
| 404 | `not_found` | An id that does not exist, or belongs to another shop |
| 404 | `bad_team_code` | Sign-up: no team has that code |
| 409 | `in_progress` | The same `client_id` is still being worked on. Wait a second and send it again |
| 409 | `mobile_taken` | Sign-up: this number already has an account. Send the person to the login |
| 413 | `too_large` | Text over 300 characters, or audio over 800,000 bytes |
| 429 | `slow_down` | Too many tries: wrong OTPs, too many sign-ups or wrong team codes from one address, too many unknown passport links, or more than 40 sentences a minute from one user on `/api/say`. The `Retry-After` header says how many seconds (up to 3600); a browser app on another origin can read it |
| 500, 503 | `server_error` | Anything unexpected |

- **Once only.** Every call that saves takes a `client_id`: `POST /api/say`, `/api/undo`, `PATCH /api/jobs/:id`, `POST /api/jobs/:id/confirm`, `POST /api/jobs/confirm`, `POST /api/jobs/:id/payment`, `POST /api/updates/:id/decision` and `POST /api/ask`. Make a fresh random string (a UUID) for each user action, 1 to 64 characters. Sending the **same** `client_id` again to the **same** route returns the **same** answer and saves nothing twice. So when a request fails because the network dropped, resend with the same `client_id`. For a new action, make a new one. A `client_id` belongs to one route: the same string sent to another route is a `400 bad_request`.
- **Polling.** `GET /api/jobs`, `GET /api/jobs/:id`, `GET /api/summary` and `GET /api/hisaab` answer with an `ETag`. Send it back as `If-None-Match` on the next poll: when nothing changed the server answers `304` with no body, so keep what you have. A browser's `fetch` may do this by itself and hand you the stored body; a native client sends the header itself.
- **Sessions.** A token that has not been used for 30 days stops working (`401 no_session`: show the login).

### Two scripts: which field to read

| What | English screen | Hindi screen |
|---|---|---|
| A name (customer, vehicle, technician, the user) | `customer`, `vehicle`, `assignee`, `author`, `name` | `customer_hi`, `vehicle_hi`, `assignee_hi`, `author_hi`, `name_hi` |
| A line the server words (`reply`, a summary line) | `.en` | `.hi` |
| Free text the speaker said (complaint, finding, work done, need, the sentence) | `complaint_t.en`, `work_done_t.en`, `diagnosis_t.en`, `needs_t.en`, `transcript_t.en`, `work.en`, `line.en`, `text.en` | the same with `.hi` |
| A place | `place` | `place_hi` |

- A `_hi` name is filled whenever the name exists (null only when the name itself is null). When a name has no Devanagari form, `_hi` holds the Latin name, so you can render it without a check.
- The `_t` fields are **translations**: the sentence rewritten in Devanagari for Hindi and in English for English. They are written by the AI model in the same call that understood the sentence. The raw words as the person said or typed them stay in `complaint`, `work_done`, `transcript` and so on (use those for "as said", for example under a quote mark).
- **When the model is off** (no key), failed or its answer was rejected, both sides of a `_t` pair hold the raw words, exactly as said (usually Latin letters). That is expected for a typed Hinglish sentence in the no-key build. It is not an error.
- The seeded sample data has proper Hindi and English for every line.
- `reply.hi` is Devanagari for everything the server words (digits and rupee amounts excepted). Names inside it are in Devanagari when the name has a Devanagari form. **The words the speaker said** are not translated by the server when the model is off, failed or was rejected: they appear as said (usually Latin) inside `reply.hi` (for example "शर्मा जी, स्विफ्ट: naye brake pad laga diye, 1500 रुपये, पूरा। सेव हो गया।"), in `timeout_reply.hi`, and in a typed-fix reply. With the model on, they are Devanagari. Plan for Latin letters inside Hindi lines when no model key is set.

---

## 3. `GET /api/health`

No token. Use it to check the server is up.

```json
{ "mode": { "speech": "none", "nlu": "rules", "limited": false }, "version": "0.0.0", "features": ["new_job", "correct", "manager", "refresh", "money", "cost_request", "hands_free", "my_work", "signup", "hisaab", "chat"] }
```

`mode` is explained under `GET /api/me`.

---

## 4. `POST /api/login`

```json
{ "mobile": "<ten digits>", "otp": "<code>" }
```

`mobile` can have spaces, hyphens, `+91` or a leading `0`: it is cleaned to ten digits.

Response (`LoginResponse`):

```json
{
  "user": { "id": 3, "name": "Raju", "name_hi": "राजू", "role": "technician", "shop_name": "Meena Service Centre" },
  "shop": { "id": 2, "name": "Meena Service Centre", "kind": "team", "team_code": null },
  "mode": { "speech": "none", "nlu": "rules", "limited": false },
  "features": ["new_job", "correct", "manager", "refresh", "money", "cost_request", "hands_free", "my_work", "signup", "hisaab", "chat"],
  "token": "9qIWMLRfNEEHi6T5_A_rZ-wqyJ-LbUmFJVWa06TSGQk"
}
```

- `user.role`: `solo`, `manager` or `technician`. `shop.kind`: `solo` (Imran's layout: a simple list) or `team` (job cards with who does what).
- `features`: the optional sections that are switched on. Show a header tab (such as Summary) only when its feature is listed. Today: `new_job`, `correct`, `manager`, `refresh`, `money`, `cost_request`, `hands_free`, `my_work`, `signup`, `hisaab`, `chat`. Show the sign-up links on the login screen only when `signup` is listed. A **technician's** list never has `hisaab` or `chat`: the server leaves them out, so show a tab only when its feature is in `me.features`. The list is also in `GET /api/health` (`features`), so the login screen can know before anyone signs in.
- `shop.team_code`: the code a new person types to join this team. It is set only for a **manager** (show it in the account sheet, so Meena can tell her people); for everyone else it is `null`.
- Errors: `401 bad_login`, `429 slow_down`, `400 bad_request`.
- Wrong OTPs are limited: 5 a minute per number and address, and 30 an hour per address. The 20 an hour per number (from any address) applies only when the server runs with `SHOW_OTP=false`, and only for a number that has an account; with the OTP shown (the default) there is no per-number limit. A number that has had 20 wrong tries then answers `429 slow_down` for up to an hour, even for the right OTP; `Retry-After` says how long. The sample and judge-kit numbers (their OTPs are published) have no per-number limit, only the per-address ones. Spaces around the OTP are ignored. Limits live in the server's memory: while testing, `docker compose restart api` clears them.

## 5. `GET /api/me`

Same body as login without `token`. Call it on app start to restore a saved session (401 means the token is gone: show the login). It also refreshes `mode`.

**`mode`** decides what the screen offers:

| Field | Values | What to do |
|---|---|---|
| `speech` | `"sarvam"` or `"none"` | `"none"`: no microphone key, a cap was reached, or the provider is refusing. Hide the mic and show the text box only (screen E6, "No mic"). |
| `nlu` | `"model"` or `"rules"` | For information. `"model"` while at least one model provider has a key and is not switched off, `"rules"` otherwise. The reply format is the same either way. |
| `limited` | boolean | A daily limit has been reached. Optional hint. Decide the mic from `speech` alone. |

## 6. `POST /api/logout`

No body. Returns `204` with no content. The token stops working.

---

## 7. `GET /api/jobs`

Returns `{ "jobs": JobSummary[], "counts", "groups" }` (the `JobList` type; section 23).

- **Team shop:** jobs not completed first, then completed, each group by latest activity, newest first.
- **Solo:** newest first.
- A job removed by an undo is not in the list.

`JobSummary`:

```json
{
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
  "at": "2026-11-27T17:03:29.813Z",
  "work": { "hi": "ब्रेक से आवाज़ आ रही है", "en": "Noise from the brakes" }
}
```

| Field | Meaning |
|---|---|
| `id` | The database id. Use it in URLs (`/api/jobs/37`) and as `job_id` |
| `number` | The job number the shop sees (141). Show this one |
| `customer`, `vehicle`, `plate_last4` | Can be null (a solo job may have no vehicle) |
| `total` | Rupees charged or quoted so far. 0 when nothing was priced |
| `payment` | `received`, `pending`, or null |
| `due` | The due day, or null |
| `is_repeat` | This vehicle has been in before |
| `assignee` | The technician's name, or null |
| `overdue` | Due day passed and not completed (computed by the server: do not compare dates on the device) |
| `confirmed` | The manager has given the OK |
| `completed_at` | When it was completed, or null |
| `customer_hi`, `vehicle_hi`, `assignee_hi` | The Hindi-screen forms of the names (see "Two scripts") |
| `confirmed_by`, `confirmed_by_hi`, `confirmed_at` | Who gave the manager's OK and when (screen H3). Null until confirmed |
| `at` | The latest activity on the job (its newest update, or its creation). Use it for day groups such as "Today" and "Yesterday" |
| `work` | The one line a row shows under the title: the latest work or finding, or the complaint when there is no update yet. A `{hi, en}` pair, or null |

Poll this every 5 seconds to keep a second phone in sync (an unchanged list answers `304`: see "Polling" above). The list itself is one database statement (a poll is two queries with the token check).

## 8. `GET /api/jobs/:id`

`404 not_found` for an unknown id or another shop's job.

```json
{
  "job": {
    "...all JobSummary fields": "",
    "complaint": "brake se awaaz aa rahi hai",
    "complaint_t": { "hi": "ब्रेक से आवाज़ आ रही है", "en": "Noise from the brakes" },
    "place": "Sector 12",
    "place_hi": "सेक्टर 12"
  },
  "timeline": [
    {
      "id": 183,
      "author": "Raju",
      "author_hi": "राजू",
      "at": "2026-11-27T18:16:50.371Z",
      "transcript": "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
      "transcript_t": { "hi": "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।", "en": "Sharma ji's Swift: fitted new brake pads, 1,500 rupees, car handed over." },
      "diagnosis": null,
      "work_done": "naye brake pad laga diye",
      "work_done_t": { "hi": "नए ब्रेक पैड लगाए", "en": "Fitted new brake pads" },
      "diagnosis_t": null,
      "needs": null,
      "needs_t": null,
      "amount": 1200,
      "amount_kind": "charged",
      "payment": null,
      "status": "completed",
      "deleted_by": "Raju",
      "deleted_by_hi": "राजू",
      "deleted_at": "2026-11-27T18:16:50.393Z",
      "decision": null,
      "reason": null,
      "decided_by": null,
      "decided_by_hi": null,
      "decided_at": null,
      "kind": "update",
      "text": { "hi": "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी।", "en": "Sharma ji's Swift: fitted new brake pads, 1,500 rupees, car handed over." },
      "work": { "hi": "नए ब्रेक पैड लगाए", "en": "Fitted new brake pads" },
      "old_amount": 1500,
      "changed_by": "Raju",
      "changed_by_hi": "राजू"
    }
  ],
  "changes": [
    { "id": 5, "update_id": null, "field": "amount", "old_value": "1500", "new_value": "1200", "by": "Raju", "by_hi": "राजू", "at": "2026-11-27T18:20:00.000Z" }
  ]
}
```

- `timeline`: newest first. An item with `deleted_at` set was removed (by undo): show it struck through with "removed by `deleted_by`" (`deleted_by_hi` on a Hindi screen). `decision`, `reason`, `decided_by`, `decided_at` are for cost requests (see "Cost requests"): `decision` is `null` for ordinary updates, `"pending"` on a need with an estimate that the manager has not answered, then `"approved"` or `"sent_back"`. The `_t` fields are the translations (see "Two scripts"). `amount_kind` is `charged | estimate | total | payment | cost | null` (`cost` is a parts cost row). Any of `diagnosis`, `work_done`, `needs`, `amount`, `payment`, `status` can be null: show only what is there.
- The fields a row is drawn from: `kind` is `"update"`, or `"cost_request"` for an item the manager answers (its `decision` is not null: draw the OK and No buttons while it is `"pending"`). `text` is the sentence as shown, in both scripts (the same pair as `transcript_t`; null when there is nothing to show). `work` is the short line under it: the work done, else the finding, then the need, in both scripts (null when none). `old_amount`, `changed_by` and `changed_by_hi` are set when this row's amount was corrected: draw `old_amount` struck through (it is the amount as first said) with "changed by"; they are null when it never was, or when an undo put it back. A system row has no sentence of its own: a payment tap reads "₹2400 received" and a parts cost beside a sentence reads "Parts cost 180 rupees" (`amount_kind` is `"cost"`).
- `changes`: the change log, newest first. A correction shows the old value struck through and who changed it (screen G6). `field` is `amount`, `status`, `payment`, `customer`, `vehicle` or `complaint`; the values are text. A typed rename is listed as `customer` or `vehicle` (the API's names, once each), never as database column names.

---

## 9. `POST /api/say`

The one call behind the mic and the text box. It takes a sentence and either saves it, answers a question, or asks a short question back.

**Request**: `multipart/form-data` (use `FormData`). Send exactly one of `text` or `audio`.

| Field | Required | Value |
|---|---|---|
| `client_id` | yes | A fresh random string per action (see "Once only") |
| `screen` | yes | The screen the mic is on: `jobs` (the list), `job` (a job page is open), `home` (the manager's home), `summary` (the Summary tab) or `mywork` (My work). Only `job` changes what the server does: it needs `job_id`, unless `create` is `"true"` |
| `source` | yes | `typed` (the text box), `voice` (you send `audio`), `device_speech` (text from the phone's own speech recognition), `choice` (the user tapped a choice card) |
| `text` | one of | The sentence. Up to 300 characters |
| `audio` | one of | A file: `audio/webm`, `audio/mp4` or `audio/wav`, up to 800,000 bytes. Record at most 25 seconds |
| `job_id` | when `screen=job` (not when `create` is `"true"`) | The open job's `id`. Also send it when answering a choice card that carries a `job_id`. Ignored when `create` is `"true"` |
| `create` | only for a choice | `"true"` when the tapped choice has `create: true`, and on the job page's "New job" tap. It wins over `job_id`: the page's job is not used to find the sentence's job, so the tap never saves onto it |
| `in_cancel_window` | hands-free only | `"true"` when this audio was heard in the few seconds after a reply was spoken (see "Hands-free" below) |

```js
const form = new FormData();
form.append("client_id", crypto.randomUUID());
form.append("screen", "jobs");
form.append("source", "typed");
form.append("text", "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.");
const res = await fetch("/api/say", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
const answer = await res.json();   // SayResponse
```

For voice, append the recorded `Blob` as `form.append("audio", blob, "speech.webm")` instead of `text`. Do not set the `Content-Type` header yourself: the browser adds the multipart boundary.

**Response** (`SayResponse`):

```json
{
  "mode": { "speech": "none", "nlu": "rules", "limited": false },
  "transcript": "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
  "intent": "update_job",
  "reply": {
    "hi": "शर्मा जी, स्विफ्ट: नए ब्रेक पैड लगाए, 1500 रुपये, पूरा। सेव हो गया।",
    "en": "Saved on job 141 (Sharma ji, Swift): work done, ₹1500 charged, completed."
  },
  "card": {
    "kind": "saved",
    "is_new": false,
    "job": { "...JobSummary": "" },
    "changes": [
      { "field": "work_done", "value": "naye brake pad laga diye" },
      { "field": "amount", "value": 1500 },
      { "field": "amount_kind", "value": "charged" },
      { "field": "status", "value": "completed" }
    ],
    "line": { "hi": "नए ब्रेक पैड लगाए", "en": "Fitted new brake pads" },
    "note": null,
    "old_amount": null,
    "can_undo": true
  },
  "ms": { "stt": 0, "nlu": 0, "total": 18 }
}
```

| Field | Meaning |
|---|---|
| `transcript` | What was heard (voice) or typed, exactly as the speaker said it. `null` for a tap action such as undo |
| `intent` | What the server understood: `update_job`, `new_job`, `correct`, `ask_history`, `undo`, `confirm_jobs`, `cost_decision`, `ask_count`, `ask_today`, `ask_hisaab`, `ask_status`, `ask_mine`, `edit_field`, `remove_job`, `other_one`, `cancel_held`, `schedule` (a due day or assignee said alone), `decide` (the manager's spoken answer to a cost request; the tap route answers `cost_decision`), `answer` (a spoken answer to an open question was refused), `ignored` (hands-free window), `unknown` |
| `reply` | The line to show and speak (both languages), or null |
| `card` | What to draw (below), or null |
| `reply_parts` | For the "several jobs" answer only: the reply split in two, `{ "title": {hi, en}, "line": {hi, en} }` (for example title "2 जॉब मिले", line "जॉब खोलकर बोलिए।"). A screen that draws a title and a line apart uses it. **The key is absent** (not null) in every other response: test `res.reply_parts` for truthiness. `reply` is always filled too |
| `ms` | Timing in milliseconds, for debugging |
| `mode` | The current mode, so the mic can hide itself at once |

Show `reply` in the user's language and read it aloud (the browser's speech synthesis) when the voice is on. Draw the `card` under it.

### The cards (`card.kind`)

**`saved`**: a job was created or changed (screens B4, C2, C4, G3 to G6, H3).
`is_new` is true when this save made the job (a "new job" sentence, or a job made by tapping "New job"): the sheet's heading is "नया जॉब बन गया" / "New job created" then, "सेव हो गया" / "Saved" otherwise. `job` is the job as it is now (update the list row from it), `changes` lists what changed (`field` and `value`), `line` is the text for the details box in the user's language (`{hi, en}`, null when nothing was written), `can_undo` says whether to show the Undo button. `note` is a short `{hi, en}` line to draw **apart** from the box (screens D4 and D5, for example "Two amounts heard. Kept ₹500."), or null. `old_amount` is set when an amount was corrected: draw it struck through next to the new total (G5, G6). In `changes`, the `value` of `amount` is always a number (a correction too), the other fields are text. `parts_cost` (a number, rupees) is present only when the sentence also said what the parts cost ("saamaan 180 ka aaya"); it is saved as a second timeline row (`amount_kind: "cost"`, reading "Parts cost 180 rupees"; the sentence itself is on the update row) and feeds Hisaab's "spent".

**`answer`**: a question was answered (history, counts). `about` is what it is about (`customer`, `vehicle`, `place`, `count`, with `customer_hi` and `vehicle_hi` for Hindi screens), or null. `about.kind` is `"history"` (whose past work this is) or `"pending"` (money pending: `total` is the sum, screen H5; `customer` is empty then). A row that is a job carries `job`, the full `JobSummary`, for its marks; history rows carry `at`, `author`, `author_hi`, `amount_kind` and `status` of that update. `list` is the rows: `title` and `subtitle` (plain text, English-leaning: for a two-script row use `text.hi` or `text.en` when `text` is present), `amount`, `payment`, and `job_id` (tap to open that job; null when there is none).

```json
{ "kind": "answer",
  "about": { "customer": "Sharma ji", "customer_hi": "शर्मा जी", "vehicle": null, "vehicle_hi": null, "place": "Sector 12", "count": 2, "kind": "history", "total": null },
  "list": [ { "title": "pankhe ka regulator badla", "subtitle": "Imran · 22 Nov", "amount": 300, "payment": "received", "job_id": 11,
              "text": { "hi": "पंखे का रेगुलेटर बदला", "en": "Replaced the fan regulator" } } ] }
```

**`question`**: the server needs one short answer before it can save (screens D1, D3, G2 to G4: "Which job?", "Start a new one?"). `choices` are buttons: show `title` and `subtitle`. A choice that is a job carries `job` (a full `JobSummary`, use it to draw the row with its marks); the "new job" choice has `title_t` (`{hi, en}`) instead. When the user taps one, send **another** `/api/say` with `source: "choice"`, `text` set to that choice's `text`, `job_id` set to the choice's `job_id` if it has one, and `create: "true"` if the choice has `create: true`. Use a new `client_id`. The server then saves to the job that was tapped.

```json
{ "kind": "question",
  "choices": [
    { "title": "140 · Sharma ji · WagonR 4321", "subtitle": "in progress · Salim", "text": "Sharma ji brake pad laga diye, 500 rupaye", "job_id": 36, "job": { "...JobSummary": "" } },
    { "title": "141 · Sharma ji · Swift 1234", "subtitle": "new · Raju", "text": "Sharma ji brake pad laga diye, 500 rupaye", "job_id": 37, "job": { "...JobSummary": "" } }
  ],
  "expires_at": "2026-11-28T06:31:00.000Z",
  "timeout_reply": { "hi": "सेव नहीं हुआ: ...", "en": "Not saved." } }
```

**`done`**: an action finished and there is nothing to draw but the `reply` (screens B5, H2): `{ "kind": "done", "can_undo": false }` after an undo, and `{ "kind": "done", "can_undo": true, "count": 2, "jobs": [ "JobSummary", "..." ] }` after the manager's OK (H2). Show the `reply` with its badge, and the Undo button when `can_undo` is true. `count` and `jobs` (now with `confirmed: true`) are only on the OK.

**`error`**: nothing was saved (screens D2, D3, D6, E1 to E3). `retry: true` means show a Retry button (the same `client_id` is safe to resend); `false` means the user should say or type it again. `doubt: true` means the server is unsure rather than failed ("Which job?", "No job by that name"): draw the **amber** badge; `doubt: false` is a real error: **red**.

**`open_chat`**: sent with a Hisaab question for older apps; the answer is already in `insight` (section 25), so a current app draws `insight.result` and ignores this card.

### Replies you should expect

The server decides the wording, so just show `reply`. A few cases worth knowing:

- A sentence it cannot read: `intent: "unknown"`, reply "Not understood. Nothing was saved.", an `error` card.
- A feature that is not switched on yet answers "Not available yet." with an `error` card.
- `audio` sent when `mode.speech` is `"none"`: reply "No microphone here. Type instead." with an `error` card. Hide the mic when `mode.speech` is `"none"` so this does not happen.
- Speech service failed: reply "No network." with `error.retry: true` (show a Retry button).
- A technician saying a manager-only thing ("Sab theek hai"): reply "Only the manager can do this."
- A payment note whose amount is not the job's total ("800 rupaye baaki" on a job whose total is 750, a part payment): the amount is kept as the payment note and **the total does not change**. The reply ends with "Job total ₹750." (`{ "hi": "कुल 750 रुपये।", "en": "Job total ₹750." }`), and `card.note` holds the same line.

### Hands-free (P1 item 7)

For an app that listens without a button. Two parts, both optional: an app that ignores them keeps working.

**1. Answering a question by voice.** When a reply is a `question` card, the server keeps that question for the session for **60 seconds**: the card has `expires_at` (ISO time) and `timeout_reply` (`{hi, en}`, what to show or say when no answer comes: "Not saved."). The next sentence is first tried as the answer, by rules only. A whole-sentence answer runs the original sentence exactly as a tap would have:

| The question | Spoken answers that count |
|---|---|
| "Which job?" | A customer's name, a word of the vehicle (`Swift wali`), the plate digits, the job number, or a position (`pehla`, `doosra`, `teesra`); or `nahi`, `no`, as the whole sentence, which closes the question with the reply "Not saved." |
| "Start a new job?" / "Add to the open job?" | `haan`, `ha`, `ji`, `yes` / `nahi`, `no`, as the whole sentence. `nahi` closes the question with the reply "Not saved." |

Anything else is a new sentence: the question is closed and the sentence is handled normally. (`nahi` as the whole sentence is an answer to either kind of question: nothing is saved and nothing is undone. This changed on 28 Nov; it used to undo the save made just before the question.) After `expires_at` the question stays on the screen as `timeout_reply` until it is tapped.

**2. The cancel window.** The few seconds right after the app speaks a reply, in which "hata do" or "nahi" cancels what was just saved. Send `in_cancel_window=true` on the `/api/say` call for audio heard in that window. Inside it only an **undo** or a **correction** counts. Anything else, silence included, is dropped: the server answers

```json
{ "intent": "ignored", "reply": null, "card": null, "...": "mode, transcript, ms as usual" }
```

Draw nothing for `ignored`. This is the only case where `reply` and `card` are both null.

### Sentences to try (no keys needed)

From [`shared/samples.ts`](../../shared/samples.ts), as Imran (solo) and Raju (shop):

| As | Say or type | Result |
|---|---|---|
| Imran | Sharma ji ke yahan pehle kya kiya tha? | `answer` card, 2 rows |
| Imran | Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye. | `saved` card, ₹450 charged |
| Raju | Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai. | `saved`, ₹1500 estimate |
| Raju | Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di. | `saved`, completed |
| Raju | Naya job, Verma ji ki Activa, self start nahi ho raha | `saved`, new job 142 |
| Raju | Nahi, amount barah sau hai | `saved`, amount corrected (only straight after a priced save, such as the line above it; otherwise "Nothing to change.") |
| Raju | Sharma ji brake pad laga diye, 500 rupaye | `question` card (two open Sharma jobs: 140 and 141) |
| Imran | Sharma ji ke ghar MCB badla, saadhe char sau rupaye liye, saamaan 180 ka aaya | `saved`, ₹450 charged, ₹180 parts cost (`parts_cost: 180`) |
| Imran | Bose ji ke paise mil gaye | `saved`, a payment note on Bose ji's pending job 81, ₹1400 received (with no amount said, the job's total; with no pending job it is read as an ordinary update) |
| Anyone | Hata do | undo (a parts cost goes with its save) |
| Meena | Sab theek hai | the OK for the jobs waiting for it |

Devanagari works too (`शर्मा जी की स्विफ्ट, ...`).

---

## 10. `POST /api/undo`

The Undo button on a saved sheet.

```json
{ "client_id": "<fresh uuid>" }
```

Returns a `SayResponse` with `intent: "undo"`, `transcript: null`, a reply such as "Removed the last change on Sharma ji." and a `done` card. Undo works once, on this session's last change, and only while nothing was added to that job after it (otherwise the reply is "That job changed since. Say a new update.").

---

## 11. `GET /api/summary`

For the Summary tab (हिसाब on the Hindi screens, screens H1, H4, W14, W15). Show the tab when `features` contains `manager` or `money` **and** the user is a manager or solo worker (`user.role`). The numbers are the shop's. The server does not refuse a technician (it answers 200 with the shop's summary), so hiding the tab for technicians is the app's job.

**Switch on `kind`.** A team shop gets `"manager"`, a one-person shop gets `"solo"`. Both carry `tiles`, `today` and `counts`.

```json
{
  "kind": "manager",
  "tiles": {
    "open": [ "JobSummary", "..." ],
    "overdue": [ "JobSummary" ],
    "waiting_parts": [ "JobSummary" ],
    "awaiting_ok": [ "JobSummary" ]
  },
  "today": {
    "open": 7,
    "waiting_parts": 3,
    "completed_today": 2,
    "line": { "hi": "7 जॉब खुले, 3 पार्ट्स के इंतज़ार में, 2 आज पूरे।", "en": "7 open, 3 waiting for parts, 2 completed today." }
  },
  "counts": { "open": 7, "overdue": 2, "waiting_parts": 3, "to_confirm": 2 },
  "to_confirm": [ "JobSummary" ],
  "by_technician": [ { "id": 3, "name": "Raju", "name_hi": "राजू", "open": 3 } ]
}
```

- **Team shop, `kind: "manager"` (H1 and W14).** `counts` are the four tile numbers. Each tile's full list is in `tiles`. `to_confirm` is the list of jobs awaiting the OK (the same as `tiles.awaiting_ok`). `by_technician` is open jobs per technician. There are no money fields.
- **Solo worker, `kind: "solo"` (H4 and W15).** There is no `to_confirm` and no `by_technician`; the money fields sit at the top level, beside `tiles`, `today` and `counts`:

```json
{
  "kind": "solo",
  "tiles": { "...": "as above" }, "today": { "...": "as above" }, "counts": { "...": "as above" },
  "month": "2026-11",
  "received": 2900,
  "pending": 3800,
  "jobs": 7,
  "pending_jobs": [ "JobSummary", "..." ],
  "weeks": [
    { "from": "2026-11-02", "to": "2026-11-08", "earned": 2850 },
    { "from": "2026-11-09", "to": "2026-11-15", "earned": 150 },
    { "from": "2026-11-16", "to": "2026-11-22", "earned": 3500 },
    { "from": "2026-11-23", "to": "2026-11-29", "earned": 200 }
  ]
}
```

`received` is jobs completed this month **and paid**, `jobs` is jobs completed this month, `pending` and `pending_jobs` are every job still waiting for payment (any month, newest first), and `weeks` are the last four Monday-to-Sunday weeks (India time), oldest first with the current week last. `earned` in a week is the total of jobs completed that week, paid or not. For the bars, scale to the biggest week.

> Changed on 28 Nov, before any integration: the solo worker's money fields used to sit under a `money` object and there was no `kind`. They are now at the top level, as the screens read them.

## 12. `POST /api/jobs/:id/confirm` and `POST /api/jobs/confirm`

The manager's OK. `POST /api/jobs/:id/confirm` is the OK on one job; `POST /api/jobs/confirm` is **"All good"** (H1): the OK on every job awaiting it. Body for both: `{ "client_id": "<fresh uuid>" }`. Manager only.

Returns a `SayResponse`: `intent: "confirm_jobs"`, a reply such as "2 jobs confirmed." (screen H2) and a `done` card with `can_undo: true`, `count` and `jobs` (the confirmed jobs, each with `confirmed: true`, `confirmed_by` and `confirmed_at` for H3). An `error` card with a reason when it cannot: "Nothing is waiting.", "Only the manager can do this." (a technician gets HTTP 200 with that error card, not an HTTP error). Undo with `POST /api/undo`.

After the OK, a technician cannot add to the job (reply "This job is closed. Ask the manager.") except a payment note.

## 13. `PATCH /api/jobs/:id`

Fix a name that was misheard, by typing (screen G7).

```json
{ "client_id": "<fresh uuid>", "field": "customer", "value": "Sharma ji" }
```

`field` is `customer`, `vehicle`, `complaint` or `amount`. `value` is the new text, up to 300 characters; for `amount` it is the new price in rupees, a whole number from 1 to 999,999,999, sent as a number or as digits (`1200` or `"1200"`), and anything else is `400 bad_request`. Returns a `SayResponse` with `intent: "correct"` and a `saved` card, for example "Job 142 (Verma ji, Activa): customer changed from Verma ji to Sharma ji." The old value goes in the change log. It can be undone. An amount fix reads like the spoken "nahi, barah sau": the card says the amount changed from the old value to the new one, and the job's total follows.

---

## 14. Sign-up (screens J3, J4, J5)

No SMS is sent. The app shows the test OTP itself (that is the pretend part of this prototype). Both calls need **no token** and are rate-limited (`429 slow_down`, with a `Retry-After` header in seconds). `POST /api/signup` counts **every** call (each one makes a new OTP), also for a number that already has an account: 5 a minute per number and address, 10 an hour per address, 200 an hour in all. `verify` counts wrong tries (a wrong OTP, or a wrong team code): 5 a minute per number and address, and 30 an hour per address (wrong login OTPs count in the same 30); wrong team codes also count 10 an hour per address and 50 an hour in all.

### `POST /api/signup`: step 1 (J3)

```json
{ "name": "Sonu", "mobile": "9111111111" }
```

- `name`: up to 40 characters, Hindi (Devanagari) or Latin. A name typed in Devanagari is also used when someone says it by voice. It is stored as typed: `user.name` (the "English" field) comes back in Devanagari for such a user, and `user.name_hi` is the same name.
- `mobile`: cleaned like login (spaces, hyphens, `+91`, leading `0`), ten digits.

Response: `{ "otp": "708512" }`, six digits like the seeded sample logins. **Show this OTP on the next screen (J4)**, for example as "Your OTP is 708512", and let the person type it back. It is valid for 10 minutes and is kept in the database, so a restart of the server does not lose it. Asking again for the same number gives a new OTP and cancels the old one. A wrong OTP leaves it valid for another try.

Errors: `400 bad_request` (empty or too long name, a bad number), `409 mobile_taken` (this number already has an account: show the login), `429 slow_down`.

### `POST /api/signup/verify`: step 2 (J4, J5)

For a solo worker:

```json
{ "mobile": "9111111111", "otp": "708512", "kind": "solo", "trade": "electrician" }
```

For someone joining a team (J5):

```json
{ "mobile": "9111111111", "otp": "708512", "kind": "team", "team_code": "2ZGLRB" }
```

For someone starting a team (the same screen, no code typed):

```json
{ "mobile": "9111111111", "otp": "708512", "kind": "team", "trade": "electrician" }
```

- `kind`: `solo` makes a new one-person shop named after the person. `team` with a `team_code` makes the person a **technician** of the team whose code was typed. `team` with **no** `team_code` (absent, empty or blank) **starts a new team**: the person is its **manager**, the shop is named after them, and the answer's `shop.team_code` is the code their people type to join.
- `team_code`: only to join. Case and spaces do not matter (`2zg lrb` works). It must be a string (a number is a `400`).
- `trade`: optional, for `solo` and for a new team (not for a join). One of the ids below. Missing means `general`.

| `trade` | Hindi | English |
|---|---|---|
| `vehicle` | गाड़ी मैकेनिक | Vehicle technician |
| `electrician` | इलेक्ट्रीशियन | Electrician |
| `general` | दूसरा काम | Other work |

The same list, with both labels, is exported from `shared/trades.ts` (`TRADES`).

Response: the same `LoginResponse` as `POST /api/login`, including `token`. **The person is signed in already: skip the login screen** and go to the jobs screen.

```json
{
  "user": { "id": 26, "name": "Sonu", "name_hi": "Sonu", "role": "solo", "shop_name": "Sonu" },
  "shop": { "id": 11, "name": "Sonu", "kind": "solo", "team_code": null },
  "mode": { "speech": "none", "nlu": "rules", "limited": false },
  "features": ["new_job", "correct", "manager", "refresh", "money", "cost_request", "hands_free", "my_work", "signup", "hisaab", "chat"],
  "token": "ElBRYk0O..."
}
```

A new solo user starts with an empty job list. They can log in later with their mobile number and the OTP they were shown.

Errors: `400 bad_request` (a missing field, an unknown `kind` or `trade`), `401 bad_login` (wrong OTP, an expired OTP, or no sign-up started for this number: send the person back to step 1), `404 bad_team_code` (show the line below), `409 mobile_taken` (the account was made in the meantime), `429 slow_down`. A wrong team code counts as a wrong try.

Two lines the app can show for the errors, ready in `shared/strings.ts` (`SIGNUP_TAKEN`, `SIGNUP_BAD_CODE`):

| Error | Hindi | English |
|---|---|---|
| `mobile_taken` | इस नंबर का खाता पहले से है, लॉग इन कीजिए। | This number already has an account. Log in. |
| `bad_team_code` | यह टीम कोड नहीं मिला, दोबारा देखिए। | No team has this code. Check it again. |

**Try it:** log in as Meena (a seeded login) and read `shop.team_code` from the response; use it as the `team_code` for a team sign-up. The sample team's code is random and changes whenever the data is reseeded.

---

## 15. Money pending and payment (screens H4 to H6)

**Spoken:** "Paisa baaki kitna hai?" through `/api/say` answers with an `answer` card whose `about.kind` is `"pending"`. `about.total` is the sum, `list` has one row per unpaid job, each with `job_id` and the full `job`. Reply: "2 jobs unpaid, ₹3800 in all." A technician gets the reply "Only the manager can do this." with an `error` card (the question is for the manager and solo worker).

```json
{ "intent": "ask_count",
  "reply": { "hi": "2 जॉब का पैसा बाकी है, कुल 3800 रुपये।", "en": "2 jobs unpaid, ₹3800 in all." },
  "card": { "kind": "answer",
    "about": { "customer": "", "customer_hi": "", "vehicle": null, "vehicle_hi": null, "place": null, "count": 2, "kind": "pending", "total": 3800 },
    "list": [ { "title": "81 · Bose ji", "subtitle": "completed", "amount": 1400, "payment": "pending", "job_id": 10, "job": { "...JobSummary": "" } } ] } }
```

**The "मिले" button:** `POST /api/jobs/:id/payment`, body `{ "client_id": "<fresh uuid>" }`. It marks the job's pending payment as received. Returns a `SayResponse` with a `saved` card (screen H6) and the reply "Saved for Mehta ji: payment note, ₹2400 received."; `card.job.payment` is now `"received"`. Anyone in the shop may tap it, also on a confirmed job. Undo takes it back (`POST /api/undo`). A job with nothing pending answers "Nothing is pending on this job." (an `error` card).

The money summary for a solo worker is in `GET /api/summary` (`kind: "solo"`: `received`, `pending`, `pending_jobs`, `weeks`).

---

## 16. Cost requests (screens I1 to I3)

A technician's **need with an estimate** ("brake pad ghis gaye, naye lagane padenge, 1500 ka kharcha") is a cost request for the manager. In a team shop, such a timeline item has `decision: "pending"` and `amount_kind: "estimate"`, with `needs` and `needs_t`.

The manager answers it: `POST /api/updates/:id/decision` where `:id` is the **timeline item's** `id`.

```json
{ "client_id": "<fresh uuid>", "decision": "sent_back", "reason": "customer_refused" }
```

- `decision`: `approved` or `sent_back`.
- `reason`: required with `sent_back`, not allowed with `approved`: `customer_refused`, `wrong_amount` or `not_needed`. The three reason labels, in both languages, are in `shared/strings.ts` as `REASONS`, and the lines for a refused answer are in `WHY_NOT`. (`STAMPS` there is the work passport's two stamps, not for cost requests.)
- Manager only (a technician gets HTTP 200 and an `error` card "Only the manager can do this."). Answered once: a second answer is refused.

Returns a `SayResponse`: `intent: "cost_decision"`, reply "Job 139 (Khan sahab, Splendor): estimate sent back, customer refused." and a `saved` card. The job's timeline item then carries:

```json
{ "decision": "sent_back", "reason": "customer_refused", "decided_by": "Meena", "decided_by_hi": "मीना", "decided_at": "2026-11-27T19:27:17.202Z" }
```

Work never waits for the answer: the technician can keep saving updates on the job. A decision is **not** undoable.

---

## 17. Hisaab (solo and manager; no v2 screen yet)

`GET /api/hisaab`. Show it when `features` contains `hisaab` (technicians never get it: a call gets `403 not_allowed`). Money is in rupees; months are calendar months in India time and "this month" runs up to today.

```json
{
  "month": "2026-11",
  "earned":  { "value": 6700, "jobs": 7, "average": 957, "last_month": 5250 },
  "spent":   { "value": 1330, "kept": 5370 },
  "pending": { "value": 3800, "jobs": 2 },
  "months": [ { "month": "2026-06", "earned": 9550, "spent": 970 }, "... six months, oldest first" ],
  "work_types": [ { "type": "wiring", "jobs": 1, "value": 2400 }, "... top four, then \"other\"" ],
  "people": { "kind": "customers", "rows": [ { "id": 34, "name": "Tiwari ji", "jobs": 10, "value": 3900 } ] }
}
```

- `spent` is parts costs; `kept` is earned minus spent. `earned.average` is null when there are no jobs.
- `work_types[].type` is an id from [`shared/workTypes.ts`](../../shared/workTypes.ts); it also has the Hindi and English labels. `"other"` is other work.
- `people.kind` is `customers` for a solo worker (the three regular customers) and `technicians` for a manager (this month's jobs per technician).

---

## 18. The chat (solo and manager; no v2 screen yet)

Questions about the accounts, in words. Show it when `features` contains `chat`. A technician gets `403 not_allowed`. The model (or, with no key, a rules reader) only reads the question into a query; **code counts and templates word the answer**, so every number equals Hisaab's.

### `POST /api/ask`

Same form as `/api/say` (`multipart/form-data` with `client_id` and either `text` or an `audio` file), or JSON `{ "client_id": "<fresh uuid>", "text": "Pichhle mahine kitna kamaya?" }`. Same once-only rule.

```json
{
  "transcript": "Pichhle mahine kitna kamaya?",
  "reply": {
    "hi": "अक्टूबर में ₹5,250 की कमाई, 7 जॉब। सामान पर ₹960 खर्च, ₹4,290 बचे।",
    "en": "October: earned ₹5,250 from 7 jobs. Spent ₹960 on parts, kept ₹4,290."
  },
  "result": {
    "kind": "figures",
    "period": { "from": "2026-10-01", "to": "2026-10-31", "label_hi": "अक्टूबर", "label_en": "October" },
    "figures": [ { "measure": "earned", "value": 5250 }, { "measure": "spent", "value": 960 }, { "measure": "kept", "value": 4290 } ],
    "jobs": 7
  },
  "mode": { "speech": "none", "nlu": "rules", "limited": false },
  "ms": { "stt": 0, "nlu": 0, "total": 9 }
}
```

`result.kind` says how to draw it: `figures` (a few numbers), `table` (`rows` of `label`, `jobs`, `value`; the `label` is a name, a work type id or a payment word `received | pending | none`), `series` (`rows` of `label` with `values` per measure, for a chart), `compare` (`now` and `before`, each with a `period` and `value`). `result` is null when the answer is only a line (the question could not be read, or the data is missing: then `reply` says so and suggests a question that works). Always show `reply`.

### `GET /api/ask`

`{ "messages": [ { "id": 1, "role": "user", "text": "...", "reply": null, "result": null, "at": "..." }, { "id": 2, "role": "app", "text": "...", "reply": { "hi": "...", "en": "..." }, "result": { }, "at": "..." } ] }`: the last 50 messages, oldest first. An app message's `text` is the **English** reply: draw `reply.hi` or `reply.en` for the user's language, not `text`.

### From the Jobs mic

If a user on the Jobs screen says an accounts question, `POST /api/say` answers with `intent: "ask_hisaab"` and `card: { "kind": "open_chat", "text": "<the question>" }`. Open the chat and send `card.text` to `POST /api/ask`.

---

## 19. My work and the Work Passport (screens J1, J2, W17)

Show the My work entry when `features` contains `my_work` (every role has it).

### `GET /api/me/work`

Needs the token. The person's own finished jobs, newest first, and the link they can share.

```json
{
  "count": 29,
  "rows": [
    { "job_id": 28, "at": "2026-11-24T05:30:00.000Z",
      "customer": "Qureshi ji", "customer_hi": "कुरैशी जी", "vehicle": "Thar", "vehicle_hi": "थार",
      "work": { "hi": "सर्विस की", "en": "Serviced" }, "stamp": "employer" }
  ],
  "passport_url": "/p/Y-XVS4JTv3LcZ1VigQ4__6pc",
  "passport_token": "Y-XVS4JTv3LcZ1VigQ4__6pc"
}
```

- `rows`: the completed jobs that are the person's: assigned to them, or not assigned and finished by their own update (a solo worker: all their completed jobs). `count` is the number of rows. A new account has `count: 0` and `rows: []`.
- `at` is when the job was completed. `work` is the newest work done, else the finding (never the complaint or the need), as a `{hi, en}` pair, or null when none was said. `job_id` opens the job (`GET /api/jobs/:id`).
- `stamp`: `self` while only the worker said so, `employer` once the manager's OK is on that team job. The two labels, in both languages, are `STAMPS` in [`shared/strings.ts`](../../shared/strings.ts).
- `passport_url` is the share link: the server's `LIVE_URL` plus `/p/<token>`, or only `/p/<token>` when the server has no `LIVE_URL` (local). `passport_token` is the token alone, for an app that builds the link on its own origin (`${location.origin}/p/${passport_token}`). The token is made the first time the person opens My work and is the same every time after.

### `GET /api/passport/:token`

**No token needed**: this is the page behind the shared link (the page itself, `/p/<token>`, is the frontend's; it calls this with the token from its address).

```json
{
  "name": "Raju", "name_hi": "राजू",
  "trade": { "hi": "गाड़ी मैकेनिक", "en": "Vehicle technician" },
  "count": 29,
  "rows": [ { "at": "2026-11-24T05:30:00.000Z", "work": { "hi": "सर्विस की", "en": "Serviced" }, "stamp": "employer" } ]
}
```

- Public on purpose, so it holds only the name, the trade and the dated work lines with their stamp. **Never a customer, vehicle, plate, price or phone number.** The work lines are what the worker said: if they spoke a customer's name inside a work line, it shows here too.
- Errors: `404 not_found` for a token that does not exist, was removed or is malformed (the same answer for all three, so nobody can tell which). `429 slow_down` (with `Retry-After`) after six unknown tokens in a minute from one address; a known link opens as often as you like.

---

## 20. A typical flow

1. **Start.** Read the saved token. If there is one, `GET /api/me`; on 401 show the login.
2. **Login.** `POST /api/login`. Keep `token`, `user.role`, `shop.kind`, `features`, `mode`.
3. **Home.** `GET /api/jobs`. Draw the solo or shop layout from `shop.kind`. Show the mic only when `mode.speech !== "none"`.
4. **Speak or type.** `POST /api/say`. Show `reply`, draw `card`. If it is a `saved` card, update that row from `card.job` without refetching.
5. **A `question` card.** Draw the buttons. On a tap, `POST /api/say` again with `source: "choice"`.
6. **Open a job.** `GET /api/jobs/:id`. While it is open, send `screen: "job"` and `job_id` with `/api/say`.
7. **Undo.** `POST /api/undo` from the sheet's button.
8. **Logout.** `POST /api/logout`, then forget the token.

---

## 21. After you pull: reset your local database

Some pushes add database columns and sample data (sign-up's team codes, the Hindi and English pairs). A local database made before that push will not have them. After pulling, run:

```bash
docker compose down -v && docker compose up -d --build
```

That deletes the local sample data and recreates it (there is nothing else in it). A fresh clone needs nothing.

---

## 22. Around the mic: hints, the morning line, the value strip, the bill (29 Nov)

All of this is made by the server; the app only draws it. All need a login. Types are in `shared/types.ts`.

**`GET /api/hints?screen=first_run|jobs|job|hisaab|ask`** → `Hints`: `{screen, hints: [{say: Line, why: Line}]}`. "Try saying" chips. Tapping one sends `say` as a typed sentence. The list depends on the role (a technician is not offered "assign"). Any other `screen` is 400.

**`GET /api/brief`** → `Brief`: `line` ("2 jobs due today, 1 late, ₹1,450 pending", or null when there is nothing to say), `due_today`, `late`, `pending_total` (null for a technician), `pending_jobs` (up to three, with `title` and `due_amount` ready to show), `say` (follow-up chips). Show it on Jobs when the app opens; speak it if the user taps it.

**`GET /api/today`** → `TodayStrip`: `sentences` saved today, `jobs_saved`, `money` received (null for a technician), `taps_saved` (an estimate: four a sentence), `line` for today and `month` for the month, both with a ready `line`. For the "value" strip and Hisaab.

**`GET /api/jobs/:id/bill?kind=bill|remind`** → `BillMessage`: `text` (both scripts: items, total, received, due), `phone`, `wa_url` (a `wa.me` link with the English text, or the Hindi text with `?lang=hi`; null without the customer's phone), `upi_url` (null unless `UPI_ID` is set in the server's `.env` and money is due) and `due`. Not for a technician (403). The app opens `wa_url`; the server sends nothing itself.

**On every `/api/say` reply (new fields, additive):**
- `heard`: `{text, spans: [{start, end, kind: "money"|"phone"|"name", value?}]}`. The sentence with each amount, phone number and the customer's name marked, so the app can highlight them and let the user fix a wrong one. Offsets are into `text`.
- `reply_lang`: `"hi"` or `"en"`, the script the speaker used. Show that half of each `Line` in the reply, whatever the app's toggle says.
- `receipt` and `held` as in section 21 of the earlier notes (unchanged).

Offline: send the same `client_id` again when the network is back; the server saves once (`request_log`), so a queued sentence can be retried safely.

---

## 23. Home screens: counts, groups, search, cost requests, account menu (29 Nov)

All additive. Nothing the app already reads has changed shape, except that money pending now counts part-paid jobs (see the last bullet).

**`GET /api/jobs?tab=&q=`** → `JobList` `{jobs, counts, groups}`.
- `tab`: `all` (default) · `open` · `new` · `in_progress` · `waiting_parts` · `late` · `completed_today` · `pending` · `this_week` · `mine` (open jobs assigned to the caller). Any other value is 400.
- `q`: a name (either script), vehicle, plate digits, or job number, up to 100 characters.
- `counts`: every tab's number for the **whole** shop, whatever `tab` or `q` is, so tab chips never change while you filter.
- `groups`: the rows shown, grouped by India day, newest first: `{day: "2026-11-28", label: {hi, en} "Today · Sat, Nov 28", ids: [...]}`. Draw `groups`, look each id up in `jobs`. No client sorting, grouping or header building.

**`GET /api/summary` (manager)** gains:
- `cost_requests[]`: `{update_id, job (JobSummary with labels), author, author_hi, at, amount, text}`, oldest first. The OK/No buttons call `POST /api/updates/:id/decision` with `update_id`.
- `pending`: `{total, jobs[]}`: money pending on the shop (a part-paid job counts what is still due).
- `today.updates`, `today.new_jobs`, `today.day_line` ("2 jobs completed, 6 updates, 1 new job.", both scripts).

**`GET /api/me` and login** gain `user.phone_label` ("+91 90000 00001"), `user.subtitle` ("Electrician · works alone", both scripts) and `user.trade {id, label}`.

**Per-customer money questions** on the mic or the chat ("Sharma ji ka kitna baaki hai?", "Sharma ji ka total kitna hua", "Sharma ji ne kitna diya") are read as insight questions filtered to that customer, and the reply starts with the customer's name ("Sharma ji: ₹1,200 pending, on 1 job.").

**Money pending changed.** A job part-paid (`payment: "partial"`) now counts in "money pending" (solo summary, the spoken count, Hisaab's list), and the sum is what is **due**, not the bill. Before, only fully unpaid jobs counted and the sum was their bills.

**Still not stored, so not sent:** the full number plate (only the last four digits are kept), the job's `estimate` in a row, and an available-months list for Hisaab's picker. These are listed in the audit.

---

## 24. Hisaab and passport: every label made by the server (29 Nov)

Additive. The raw numbers are unchanged; each now has its display twin, so the app does no money formatting, month naming or bar maths.

**`GET /api/hisaab?month=`** gains:
- `earned.value_label` ("₹14,250"), `earned.summary` ("21 jobs · ₹679 per job"), `earned.last_month_line` ("October ₹16,900"). Each is a `{hi, en}` Line except `value_label`.
- `spent.value_label`, `spent.kept_label`, `pending.value_label`, `pending.jobs_label` ("2 jobs").
- `months[]`: `label` (axis "Jun" / "जून"), `earned_label`, `spent_label`, `earned_pct` and `spent_pct` (bar lengths 0 to 100, against the largest value in the six).
- `work_types[]`: `label` (Line, from the shop's trade), `jobs_label`, `value_label`, `pct`.
- `people.rows[]`: `name_hi`, `jobs_label`, `value_label`, `pct`.
- `range` ("Nov 1 – 28, 2026"), `month_label` ("November 2026"), and `available_months[]` (`{month, label}`, newest first, from the first record to now) for the web picker.
- Money is always Indian grouping (`₹1,42,600`).

**`GET /api/me/work`** gains `since_label` ("since Jun 2026" / "जून 2026 से") and per row `number` (the job number) and `date_label` ("Today" or "Nov 28").
**`GET /api/passport/:token`** gains `counts {employer, self}`, `since_label`, and per row `date_label`. A passport still never carries a customer, vehicle, price or phone.

Not yet: the passport's work-by-type bars and the shop's employer count need a work-type pass over completed jobs; the passport link is `/p/<token>` (the design draws `/w/`; the app reads the token from `passport_url`, so either path works once routed).

---

## 25. One mic for every action (Phase 3, 29 Nov)

**A Hisaab question is answered in the same reply.** `POST /api/say` with "is mahine kitna kamaya?" now returns `intent: "ask_hisaab"`, `reply` (the answer's own line, both scripts) and a new field `insight: {reply, result}`. `result` is the same chart-ready `InsightResult` the chat screen draws (`GET /api/ask` messages). The `open_chat` card still comes with it for older apps; an app that reads `insight` need not call `/api/ask`. A technician never gets `insight` (the shop's money is not theirs).

**Where a job stands.** "Sharma ji ki gaadi ka kya hua?" → `intent: "ask_status"`: the newest job of that customer or vehicle, read back as `Job 141 (Sharma ji): In progress. <work>. Bill ₹1,500, ₹300 received, ₹1,200 due.`, with an `answer` card whose `list` holds that job (open it from there). Several matching customers ask which, as before.

**Phone, place and plate by voice.** "Sharma ji ka number 98765 43210 hai", "Sharma ji ki jagah Rohini hai", "Swift ka number DL 3C AB 1234 hai" → `intent: "edit_field"`, saved on the customer (phone, place) or the vehicle (the last four digits of the plate), logged in the change log, and undone with "undo" or `POST /api/undo`. A phone must be a ten-digit mobile; the plate keeps its last four digits. Several jobs of one customer are not a doubt for a phone or a place. A manager's locked (confirmed) job stays closed to a technician as before.

### Remove, take, and own work by voice
- "yeh job galti se bana, hata do" → `intent: "remove_job"`: a soft delete, `receipt.status: "done"`, taken back by "undo" ("The job is back."). With no name and no job page, "yeh job" is the job this session just touched (the 2-minute rule). Not for a technician (403 reply), not for a job the manager has confirmed.
- "yeh job mujhe do" / "mere naam kar do" → the speaker takes the job (a technician may only assign themselves).
- "mera aaj ka kaam" / "my jobs" → `intent: "ask_mine"`: the speaker's own open jobs as an `answer` card (a solo shop: every open job).

## 26. Quiet corrections and the sentence trace (Phase 4)

- "nahi, doosra wala" / "doosra" / "other one", said right after a save (within 60 seconds) that reached one of a customer's several open jobs: the first save is taken back and the same sentence is saved on the customer's next open job, with no question. `intent: "other_one"`, `receipt.status: "done"` or `"saved"` as any save. With no other job left, or nothing just saved, the reply says "There is no other job to move it to." and nothing changes. The frontend needs nothing new: it shows the reply and the receipt like any other.
- Every sentence leaves one row in the internal `say_trace` table (the words heard, the model's raw reading, the rules' reading, the checked reading, the check notes, the bank of next choices). It is never sent to the phone and is deleted after 30 days.

### More quiet corrections and wrong-data cases
- "nahi, Verma ji" (a name and nothing else) right after a save: the saved sentence moves to that customer's open job, as "doosra wala" does (`intent: "other_one"`). More words than a name, such as "nahi, 600" or "nahi, brake pad", are never read as a move.
- A short plate ("DL 4521") is never money: the amount said after it is kept and the plate digits are not saved as a bill.
- "kaam kal complete karenge" and "ho jayega" are said of tomorrow: the due day is set and nothing is marked completed.
- Checks that already held, now pinned by tests: a model's amount that is really a phone number, a job number, a count ("4 tyre") or a time ("3 baje") is dropped, as are plate digits and a "completed" said of the future.

## 27. A memory of each shop's words (Phase 5)

- A name fixed by typing (`PATCH /api/jobs/:id`, field `customer`) or by "nahi, Verma ji" is remembered as a spelling of the customer when the old name sounds like the new one (never Sharma to Gupta, never under four letters, never with a digit). It is stored on the customer or vehicle itself (up to five), so the next time the speech service gives the old spelling the right customer is found. A spelling that equals another entry's name makes both match, so the "Which job?" question is asked. The transcript is never changed. Nothing new is needed from the frontend to learn or to match.
- `GET /api/words` (manager or solo) returns `{ words: [{ entity: "customer" | "vehicle", id, name, alias }] }`; `DELETE /api/words?entity=customer|vehicle&id=&alias=` removes one. A technician gets 403 on both. Show it as "Learned words" with a delete button.
- Speech key terms put the names that were misheard before first, once each.
- "nahi, doosra wala" and "nahi, Verma ji" must be within 60 seconds of the save and need the "nahi"; a job that is gone or closed to the speaker leaves the first save as it was; the job the sentence came from stays one "doosra wala" away; a discount or part payment is never said again on another job. They also work when a model reads the sentence.
- `say_trace` rows are deleted after 30 days.

## 28. Fixes after a fresh review (Phases 3 and 4)

- "mera aaj ka kaam", "kya hua?" and the other commands are read by the rules alone, so a model can no longer turn them into saved work. "Swift ka mera kaam ho gaya" is a completion, not a list request.
- "yeh job ..." now also works for a due day or assignee ("yeh job Raju ko do") and for "kya hua?"; "kya hua?" also works on an open job page.
- A technician can no longer change a customer's phone or place by voice or by `PATCH /api/jobs/:id` (reply "Only the manager can do this."); a misheard name or plate can still be fixed. A technician's accounts question gets the same reply.
- A place said with other work in the sentence ("address Rohini hai, brake pad badle") is no longer saved as a place edit that loses the work; a place stops before "mein", "par", "side", "ke paas".
- Digits that make 8 to 12 digits but no valid mobile number, after "number", are never read as a bill. Roman spellings of Hindi numbers 29 to 98 ("unnaas", "tirasi", "athattar") are read, so "unnaas sau" is 4900, not 100.
- More phrases: remove ("is job ko hata do", "remove this job"), take ("main lunga"), own work ("mere kaam", "what are my jobs today").

## 29. Hearing: a backup and the exact words (Phase 6)

- Speech is heard by Sarvam first and by Groq's Whisper (`whisper-large-v3-turbo`, set `WHISPER_MODEL` to change it) when Sarvam has no key, is switched off, fails, times out or is rate limited. It uses the same Groq key as the model (`LLM_API_KEY`) and only on Groq's own endpoint. `mode.speech` keeps its two values: `"sarvam"` means a mic works through either engine, `"none"` that neither does. The shop's names go to Whisper as its prompt. The model name is unconfirmed until it is run once with a real key.
- A recording under 1,500 bytes is no speech and is refused without a call (`transcript: ""`, the usual "Nothing heard" reply). A text Whisper makes up on silence ("Thank you for watching", "धन्यवाद", subtitle credits), or a clip it judges silent, is treated the same.
- `say_trace` keeps the full text as heard (`heard_raw`, never cut at 300 characters) and the engine (`sarvam` or `whisper`). No audio is kept.

## 30. Money safety (after the coverage review)

- The same payment said twice within two minutes ("Mehta ji, 2400 rupaye mile" again) saves nothing and answers "₹2,400 was just saved. To add it again, say "phir se"." (`card.kind: "error"`). A customer who pays again no longer starts a new job with it. A sentence with "phir se", "dobara", "again" or "ek aur" adds it. The मिले button is not affected: it says nothing and is once-only by its client id.
- A payment (an amount, or "paise mil gaye") for a customer who has several unpaid jobs goes to the one whose due is exactly that amount; otherwise the speaker is asked "Which job?" with up to three of them (a solo shop gets the list as text). It is never split across jobs and never goes to the newest by guess.

### A bill far from the shop's usual

When a sentence sets an amount and the job's resulting total is more than five times, or less than a fifth of, the median total of the shop's other jobs of the same kind of work (at least five, never the catch-all "other"), the reply is still saved and `receipt.warnings` carries `{ code: "amount_unusual", text }`: "₹80,000 is far from the usual ₹1,000 for this kind of work. If it is wrong, say "hata do"." Show it beside the receipt; nothing is blocked.

## 31. Kannada, Bengali and Tamil (first version, 29 Nov)

- `POST /api/say` takes an optional form field `lang`: `hi` (the default), `en`, `kn`, `bn` or `ta`. It names the language of the **audio**; Sarvam is asked for `kn-IN`, `bn-IN` or `ta-IN`, and Whisper for `kn`, `bn` or `ta`. Any other value is a `400`. It does nothing to typed text.
- Typed or heard text in those scripts is read by the rules: their digits, number words (1 to 99, the tens and hundreds as one word, thousand, lakh), the rupee words (ರೂಪಾಯಿ, টাকা, ரூபாய்), and the words for received, due and done. The model reads the rest.
- Replies carry Kannada, Bengali and Tamil text too (section 34). `reply_lang` is still `hi` or `en`: a sentence in these scripts answers with `reply_lang: "en"`.
- Tested 29 Nov with the real models: a sentence in these scripts is **not saved** ("1 job matches. Open one and say it again."), because the customer name written in that script does not match a Latin or Devanagari name; the same sentence with the name in Latin letters is saved. The app therefore listens in Hindi or English.
- Not yet: names and work words in their scripts for the rules path, and per-user language setting.

---

## 32. Jobs filters (29 Nov)

Additive. `GET /api/jobs` and `GET /api/jobs/export.csv` take these optional query filters, combined with AND, together with the existing `tab=` and `q=`. A bad value is 400. `counts` stay the whole shop's.

- `status=new,in_progress,waiting_parts,completed` (one or more, comma list)
- `payment=unpaid|partial|paid|due` (`due` is any job with money still owed)
- `assignee=<name>|me|none`
- `customer_id=<id>`
- `period=today|yesterday|week|month`, or `from=YYYY-MM-DD` and `to=YYYY-MM-DD` (India day of the job's latest activity)
- `min_amount=`, `max_amount=` (rupees, on the job total)
- `repeat=1|0`, `confirmed=1|0`
- `sort=newest|oldest|amount_high|amount_low|due_high`. With an amount sort `groups` is one group with an empty label (no day headers).

Code: `backend/src/routes/jobFilters.ts`; tests: `jobFilters.test.ts`. The design list and screens are in `docs/product/design-gap-for-biswa.md`, section G.

---

## 33. Sign-up OTP out of the reply (29 Nov)

`POST /api/signup` answers `{ "otp" }` (the pretend OTP) unless the server hides the code (`SHOW_OTP=false`, or `SHOW_OTP` unset with `NODE_ENV=production`) or runs with `SIGNUP_OTP_IN_REPLY=false`; then it answers `{ "sent": true }` and the code is not in the reply. The code is stored for the verify step; the server log (`sign-up OTP issued`) records only the last four digits of the number, not the code, and no SMS is wired yet, so SHOW_OTP=false needs an SMS sender first. The automated tests and the local mock set `SIGNUP_OTP_IN_REPLY=true`.

Frontend: the sign-up OTP page shows the amber "test OTP" box only when the reply carried one, and otherwise passes the typed code on; the API checks it at `POST /api/signup/verify`. The design's "fake OTP" box belongs to demo servers only.

**Still needed before strangers can sign up:** a real way to deliver the code (an SMS provider). Until then the code cannot be delivered to anyone with SHOW_OTP=false.

---

## 34. Kannada, Bengali and Tamil in every Line (29 Nov)

Additive. A `Line` is `{ hi, en, kn?, bn?, ta? }`. The server fills `kn`, `bn` and `ta` on the lines it composes: replies, receipts and warnings, status and payment labels, due and date labels, summaries, insights, work types and trades. A reader shows `line[lang] ?? line.en ?? line.hi`. `Period` gains `label_kn?`, `label_bn?` and `label_ta?` the same way. Hindi and English are byte for byte what they were: checked over 1,150 answers (five logins, every GET route, 176 sentences each, questions and undo) against the build before the change.

Not translated, and shown as stored: customer and vehicle names, work text the person typed or said, phone numbers. A line with no `kn` shows English.

All three languages are a draft written by Claude, with no native review. Still English only on the server: the day summary, open-jobs list, "job removed", job status read and "job is back" in `say/apply.ts`; the hint and brief sentences in `routes/assist.ts`; the group labels in `routes/jobs.ts`.

Cost: the same answers grew from 3.2 MB to 4.0 MB (job lists +23%, say replies +40%).

Code: `backend/src/say/lang3.ts` (words per script) and the templates beside each line; test: `backend/src/say/localise.test.ts` (every reply function has all three languages, in their own script, with the English line's numbers).
