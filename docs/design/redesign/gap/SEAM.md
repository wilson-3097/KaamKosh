# SEAM: the API seam and data layer for the gap screens (G0a)

Everything here is in `frontend/src/api/**` and `frontend/src/data/**`. A screen imports `api` from `@/api` and the hooks from `@/data/queries.js`, `@/data/mutations.js`, `@/data/jobFilters.js`, `@/data/keys.js`, and nothing else of the API.

Live and mock answer in the same shape: the mock's answers go through the same normalisers as the live adapter's (`api/mock/index.js`). Examples below are real answers of the running API (Meena, manager), trimmed. `Line` is `{ hi, en, kn?, bn?, ta? }`: show it with `pickLine`, never rebuild it. A `Line` the server composes (reply, receipt.what, reason.text, warnings, next labels, hints, brief, today, bill text, labels) is drawn as received.

Rules that hold for every call: a failure rejects with `ApiError` (`error.code`, `error.status`, `error.retryAfter`); a refusal that the server answers with HTTP 200 (a technician's "Only the manager can do this.", a locked job, nothing to change) is NOT an error: it is a normal reply with `refused` set (see "A reply").

## Error codes

| code | status | when | what the screen does |
|---|---|---|---|
| `slow_down` | 429 | more than 40 sentences a minute from one user | `error.retryAfter` is whole seconds (from `Retry-After`; null if the server sent none). Toast "Too fast, try again in N s". The seam keeps the same `client_id`, so Retry after the wait is the same action. |
| `too_large` | 413 | audio over 800,000 bytes (this is "audio_too_big"), or text over 300 characters | On a say with `audio` it means the clip was too long. Check `MAX_AUDIO_BYTES` (exported by `@/api`, 800000) before sending. A 413 whose body is the web server's own is also `too_large`. |
| `not_allowed` | 403 | technician calls words, bill, export, hisaab, chat, customer | "Only the manager can do this" |
| `bad_request` | 400 | a bad filter value, unknown `screen` for hints, a `lang` outside the five | a bug, not a state |
| `in_progress` | 409 | commit of a held sentence while the server is saving it | ask again after a moment |
| `not_found` | 404 | unknown or another user's held id, unknown job | |
| `network`, `server_error`, `no_session`, `bad_login` | | as before | |

Speech failing (Sarvam and Whisper both down) is not an error: the reply is HTTP 200, `card.kind: "error"`, `card.retry: true`, `refused.code: "no_network"` ("No network."), `receipt.next` has `retry` and `type`. No microphone on this server: `refused.code: "no_mic"`. A clip with no speech: `refused.code: "no_audio"` (the "Nothing heard" card).

## A reply (SayResponse), everything new

`api.say`, `api.undo`, `api.editJob`, `api.editContact`, `api.confirmJob`, `api.confirmAll`, `api.markPaid`, `api.decide` all return this. Existing fields (`transcript`, `intent`, `reply`, `reply_parts`, `card`, `receipt`, `mode`, `ms`) are unchanged. New, ALWAYS present (null when absent, never undefined):

| field | shape | meaning |
|---|---|---|
| `heard` | `null` or `{ text, spans: [{ start, end, kind: "money"\|"phone"\|"name", value: number\|null }] }` | the sentence as received, in the script it was said (Kannada, Bengali, Tamil letters stay as they are). Offsets are into `text`; spans are sorted, never overlap, always inside `text` (bad ones are dropped by the adapter). Underline `name` in blue, `money` in amber. |
| `reply_lang` | `"hi"`, `"en"` or `null` | the script the speaker used. `"en"` for kn, bn, ta speech ("Reply is in English because you spoke Kannada"). Speak the reply with this language. |
| `held` | `null` or `{ id, line, commit_after_ms }` | only when `hold: true` was sent and the sentence would save. `line` is the read-back (a copy of `reply`). Nothing is saved yet: `card.can_undo` is false, `receipt.status` is `"held"`, `receipt.next` has `commit` and `cancel` (with `held_id`). |
| `insight` | `null` or `{ reply: Line, result: InsightResult }` | a Hisaab question answered in the same reply (`intent: "ask_hisaab"`). `result` is the chart-ready shape the Ask screen draws (`figures`, `table`, `series`, `compare`). Never for a technician. |
| `refused` | `null` or `{ code, text: Line }` | `receipt.reason` when `receipt.status === "failed"`. Draw `refused.text` as the card's own text. Codes: `no_open_job`, `job_unclear`, `name_missing`, `not_understood`, `no_audio`, `no_network`, `no_mic`, `not_allowed`, `job_locked`, `undo_refused`, `nothing_to_undo`, `nothing_to_change`, `not_by_voice`, `not_available`, `already_answered`, `reason_needed`, `nothing_to_decide`, `timed_out`, else `failed`. |
| `repeatPayment` | boolean | the same payment said twice within two minutes: nothing was saved, `card.kind: "error"`, `reply` says "₹2,400 was just saved. To add it again, say "phir se"." Draw an "Add again" button that sends `api.say({ ..., text: `${response.transcript} phir se` })`. |

`receipt` (every reply with a card; unchanged keys plus):
- `changes[]`: `{ field, label: Line, from, to, before, after }`. `before` and `after` equal `from` and `to`; `before` is null for a new value. A correction has the old amount in `before`. Fields seen: `work_done`, `diagnosis`, `needs`, `amount`, `amount_kind`, `payment`, `status`, `assignee`, `due`, `customer`, `vehicle`, `complaint`, `phone`, `place`.
- `warnings[]`: `{ code, text: Line }`, codes `amount_unclear`, `two_amounts`, `amount_unusual` ("₹80,000 is far from the usual ₹1,000 for this kind of work. If it is wrong, say "hata do"."). Draw `amount_unusual` as a quiet note beside Undo.
- `next[]`: `{ action, label: Line, ... }` with `action` `undo`, `commit`/`cancel` (`held_id`), `say` (`hint: Line` example sentence), `choose` (`text`, `job_id?`, `create?`), `open_job` (`job_id`), `open_chat` (`text`), `retry`, `type`, `ask_manager`, `ok`. Draw the chips as received; tapping `say` sends `hint` as a typed sentence.
- `status`: `saved` | `held` | `answered` | `needs_input` | `done` | `failed`. `reason`, `job`, `items`, `money` as before.

New intents seen on `intent`: `ask_status`, `ask_mine`, `edit_field`, `schedule`, `decide`, `remove_job`, `other_one`, `cancel_held`. Card kinds did not change (`ask_status` and `ask_mine` are `answer` cards whose `list` rows carry `job`; `remove_job` is `receipt.status: "done"` with `removed[]` and `can_undo`; `other_one` is `saved` or `done`).

Real example (held, trimmed):
```json
{ "intent": "update_job", "transcript": "brake pad badla, 300 rupaye",
  "reply": { "en": "On job 141 (Sharma ji, Swift): work done, ₹300 charged. Job total ₹2,100." },
  "card": { "kind": "saved", "can_undo": false, "...": "..." },
  "held": { "id": "75630876-7dca-41a4-9124-76e13aad49c3", "line": { "en": "On job 141 ..." }, "commit_after_ms": 4000 },
  "heard": { "text": "brake pad badla, 300 rupaye", "spans": [{ "start": 17, "end": 20, "kind": "money", "value": 300 }] },
  "reply_lang": "en", "insight": null, "refused": null, "repeatPayment": false,
  "receipt": { "status": "held", "ok": true, "saved": false,
    "changes": [{ "field": "amount", "label": { "en": "Amount" }, "from": null, "to": 300, "before": null, "after": 300 }],
    "warnings": [], "next": [{ "action": "commit", "held_id": "75630876-..." }, { "action": "cancel", "held_id": "75630876-..." }, { "action": "say", "hint": { "en": "2100 rupaye liye" } }] } }
```

## say, new arguments

`api.say({ screen, source, text, audio, job_id, create, hold, in_cancel_window, lang, client_id })`
- `hold: true`: sent as `hold=true`. A sentence that would save is read back and not saved. Questions, answers and errors are never held (they come back as before, `held: null`).
- `lang`: `"hi"|"en"|"kn"|"bn"|"ta"`, the language of the AUDIO. Sent as a form field only when `audio` is present (a typed sentence needs none). Default Hindi when absent. Another value is `bad_request`.
- The server saves a held sentence itself after 20 s if the app never calls commit; "haan"/"nahi" said aloud commit/cancel it (`intent: "cancel_held"`, reply "Okay, nothing saved."). Any other sentence commits the held one first.

## Held sentences

`api.commitHeld(id)` and `api.cancelHeld(id)` return the same shape, `{ status: "committed"|"cancelled", response: SayResponse|null, outcome }`. Both are safe to repeat. `response` is a normal reply (all fields above). `outcome` tells the four endings apart:

| outcome | when | response |
|---|---|---|
| `"saved"` | commit saved the sentence (or a cancel arrived after it was saved) | the saved reply: `receipt.status "saved"`, `card.can_undo` true |
| `"drifted"` | the commit-time refusal: "The job changed meanwhile, so nothing was saved. Please say it again." | `intent: "answer"`, `card: { kind: "error", doubt: true }`, the server's `reply`, NO receipt. Draw `response.reply` in the error state of the held card. |
| `"cancelled"` | a cancel went through | null |
| `"gave_up"` | a commit that finds the sentence cancelled: the server dropped it after two minutes of failing (a stuck commit), or another phone cancelled it | null. Draw "Could not save, please say it again" (an app string); never spin. |

Real: `{ "status": "cancelled", "response": null, "outcome": "cancelled" }`. A commit whose request itself fails (500 while the server retries) rejects: after a `server_error` or `network` on commit, ask again; when the answer is `gave_up` stop. 409 `in_progress`: ask again.

Hooks: `useCommitHeld()`, `useCancelHeld()` (`mutate(heldId)`; result carries `outcome`). A saved commit refreshes the lists.

## Reads

| call | args | returns |
|---|---|---|
| `api.hints(screen)` | `"first_run"\|"jobs"\|"job"\|"hisaab"\|"ask"` | `{ screen, hints: [{ say: Line, why: Line\|null }] }`. Role-aware (a technician is not offered assigning). Tapping a chip sends `say` as a typed sentence. |
| `api.brief()` | | `{ line: Line\|null, due_today, late, pending_total: number\|null, pending_jobs: [{ job_id, title: Line, due_amount: "₹1,800" }] (max 3), say: [{ say, why }] }`. `line` null: draw nothing. `pending_total` null and `pending_jobs` [] for a technician. |
| `api.today()` | | `{ sentences, jobs_saved, money: number\|null, taps_saved, line: Line, month: { sentences, jobs, money\|null, line: Line } }`. `money` null for a technician. |
| `api.words()` | | `{ words: [{ entity: "customer"\|"vehicle", id, name, alias }] }`. Manager or solo; a technician gets `not_allowed` (do not call it for a technician). |
| `api.deleteWord({ entity, id, alias })` | | `{ ok: true }`. Deletes only what you pass. |
| `api.bill(jobId, kind, { lang }?)` | `kind` `"bill"\|"remind"`; `lang` `"hi"\|"en"` (makes the WhatsApp link carry the Hindi text) | `{ kind, text: Line, phone: string\|null, wa_url: string\|null, upi_url: string\|null, due: number }`. `wa_url` is null without the customer's phone (then draw Copy only, and hint to add the phone); `upi_url` is null unless the server has a UPI id and money is due. Not for a technician (`not_allowed`). The server sends nothing: the app opens `wa_url` or copies `text`. |

Real bill (trimmed): `{ "kind": "remind", "text": { "en": "Hello Sharma ji, a gentle reminder from Meena Service Centre.\nTotal: ₹2,100\nDue: ₹2,100", "hi": "..." }, "phone": "9876543210", "wa_url": "https://wa.me/919876543210?text=...", "upi_url": null, "due": 2100 }`.

Hooks (`@/data/queries.js`): `useHints(screen, { enabled })`, `useBrief()`, `useToday()`, `useWords({ enabled })` (pass `enabled: false` for a technician), `useBill(jobId, kind, { lang, enabled })` (turn `enabled` on when the preview sheet opens). `useDeleteWord()` (`mutate({ entity, id, alias })`, refreshes `KEYS.words`). Keys: `KEYS.hints(screen)`, `KEYS.brief`, `KEYS.today`, `KEYS.words`, `KEYS.bill(jobId, kind, lang)`.

## The jobs list

`api.jobs(filters?)` returns:
```json
{ "jobs": [ { "id": 29, "number": 133, "customer_id": 14, "...JobSummary": "", "due_amount": 1500, "labels": { "total": "₹1,500", "title": { "en": "133 Dubey ji · Dzire" } } } ],
  "counts": { "all": 81, "open": 7, "new": 0, "in_progress": 4, "waiting_parts": 3, "late": 2, "completed_today": 2, "pending": 3, "this_week": 10, "mine": 0 },
  "groups": [ { "day": "", "label": { "hi": "", "en": "" }, "ids": [37, 29, 30] } ],
  "shown": 3, "flat": true }
```
- `counts`: every tab of the WHOLE shop, whatever the filters (chips never change while you filter). All ten keys are always there.
- `groups`: the rows shown by India day, newest first: `{ day: "2026-11-28", label: Line "Today · Sat, Nov 28", ids }`. Look each id up in `jobs`; do not sort or group in the app. With `sort` `amount_high`, `amount_low` or `due_high` there is ONE group with `day: ""` and an empty label: `flat` is true, draw a plain list with no day header. With no rows `groups` is `[]`.
- `shown`: `jobs.length` ("2 jobs", "Show 5 jobs", "Export these 12 jobs").
- Every row has `labels` (`JobLabels`: `total`, `paid`, `due_amount`, `day`, `time`, `due`, `status`, `payment`, `late`, `title`): draw them as received.
- `filters`: see "jobFilters". Bad values are dropped by the seam (`cleanFilters`), so the API never answers 400 for them. A technician may call it with filters; the screen offers only the technician's rows.
- `api.exportJobs(filters?)` sends the SAME query to `GET /api/jobs/export.csv` and resolves `{ filename, blob }`. Technician: `not_allowed`. Hook `useExportJobs()` (`mutateAsync(filters)`).
- `useJobs(filters?)`: with no filters the key is `["jobs"]` as before; filtered lists are `["jobs", "<query>"]`; invalidating `["jobs"]` reaches both. A new filter keeps the old rows on screen (`isPlaceholderData`) until the new ones are in.

## The job as a form

`api.job(id)` (`useJob(id)`) returns the existing shape plus, on `job`:
- `paid`, `advance`, `due_amount`, `total`, `visit_time` ("HH:MM" or null), `place` / `place_hi`, `visit_number`, `labels`: as sent.
- `payment_state`: `"unpaid" | "partial" | "paid"`, from `payment` (`null`/`"pending"` unpaid, `"partial"`, `"received"` paid). Use it for the Payment chip (Part paid), never `due_amount > 0`.
- `estimate`: `{ amount, update_id, at }` of the newest live estimate row, or null. `amount_kind`: `"total"` when `total > 0`, `"estimate"` when there is only an estimate (draw "Estimate ₹1,500 · not added"), else null.
- `discount`: number or null. The API has no discount field; it is derived ONLY when `items` exist and add up to more than `total` (`items_total - total`). Otherwise null: draw no discount line, do not guess.
- `confirm`: `{ state: "confirmed" | "awaiting" | "not_ready", by, by_hi, at }`. `awaiting` = completed and not confirmed (the manager's Confirm button). `not_ready` = not completed yet.
- Beside `job`: `items` (`[{ id, description, amount, minutes }]`), `items_total` (their sum), `timeline`, `neighbors`, `earlier`, `changes` (the API's rows, `old_value` / `new_value`) and `log`:
  `log: [{ id, update_id, field, before, after, by, by_hi, at }]`, newest first (the same rows with before/after names). `field` is the API's: `amount`, `status`, `payment`, `customer`, `vehicle`, `complaint`. A phone or place edit is logged under `customer` (the API's name for it; `after` is the new value).

Real (Sharma ji, trimmed): `"job": { "id": 37, "total": 2100, "paid": 0, "advance": 0, "due_amount": 2100, "visit_time": null, "place": "Rohini", "payment_state": "unpaid", "estimate": { "amount": 1800, "update_id": 1302 }, "amount_kind": "total", "discount": null, "confirm": { "state": "not_ready", "by": null } }`, `"log": [{ "field": "amount", "before": "900", "after": "1800", "by": "Raju", "update_id": 1302 }]`.

### Editing

- `api.editJob(id, { field, value })`: `PATCH /api/jobs/:id`. Fields: `customer`, `vehicle`, `complaint`, `amount` (whole rupees 1 to 999,999,999 as number or digits). Nothing else (a `phone` is a 400). Returns a reply (`intent: "correct"`). A locked (confirmed) job for a technician and "nothing to change" come back as 200 with `refused` (`job_locked`, `nothing_to_change`) and the server's text in `refused.text`. NOTE: a technician may fix an amount of their own newest update; a manager's edit applies to the job's newest update.
- `api.editContact(jobId, { field: "phone" | "place", value })`: the customer's phone (ten digits, spaces allowed) or place. There is no PATCH field for these: the server reads them from a sentence said on the job's page, so the seam says `number <digits> hai` / `jagah <value> hai` on `screen: "job"` for you. Reply `intent: "edit_field"`, `receipt.changes[0]` = `{ field: "phone"|"place", before, after }`, `can_undo` true (Undo puts it back). Technician: `refused.code: "not_allowed"` ("Only the manager can do this."). A wrong phone: a `refused` reply from the server. Any job of the customer works; the customer page (`api.customer(id).customer.phone / place`) shows the result after `["customer"]` is refreshed.
- `api.confirmJob(id)` and `api.confirmAll()` (`useConfirmJob()`, `useConfirmAll()`): `POST /api/jobs/:id/confirm` and `/api/jobs/confirm`, unchanged and checked against the live API: `intent: "confirm_jobs"`, `card: { kind: "done", can_undo: true, count, jobs }`; a technician gets HTTP 200 with `refused.code: "not_allowed"`; nothing waiting is `refused` with "Nothing is waiting.". The "Confirm all" count is `summary.counts.to_confirm` (or `counts` of the list with `confirmed: false` and `status: ["completed"]`).
- `useEditJob()` (`mutate({ id, field, value })`), `useEditContact()` (`mutate({ jobId, field, value })`). Both refresh the lists, the job page, the customer page, the summary, the brief and the day strip, only when the reply wrote something (`didChange`). A refused reply refreshes nothing.
- Undo (`api.undo()`) takes back the LAST change of the session only (one step).

Customer page (`api.customer(id)`): `customer { id, name, name_hi, place, place_hi, phone, since }`, `jobs[]` (each with `visit_time`, `due`, `due_amount`, `labels`), `stats { jobs, earned, paid, pending }`, `latest`. Technician: `not_allowed` (draw the hidden state).

## jobFilters (`@/data/jobFilters.js`) and the filter object

The filter object (`@/api/filters.js`, type `JobFilters`; every key optional):
`{ tab, q, status: string[], payment, assignee, customer_id: number, period, from, to, min_amount, max_amount, repeat: boolean, confirmed: boolean, sort }`.
Values: `tab` one of `all open new in_progress waiting_parts late completed_today pending this_week mine`; `status` of `new in_progress waiting_parts completed`; `payment` `unpaid|partial|paid|due` (`due` = anything still owed); `assignee` a name, `me` or `none`; `period` `today|yesterday|week|month`; `from`/`to` `YYYY-MM-DD` (both needed); `sort` `newest|oldest|amount_high|amount_low|due_high`; `repeat` true = repeat customers; `confirmed` false = waiting for my OK.

The page URL uses the API's own names (`/jobs?status=new,in_progress&payment=due&sort=due_high&q=sharma`), so it can be shared and Back walks through the filters.

Exports:

| function | what |
|---|---|
| `filtersFromParams(searchParams)` | URL to filter object (accepts `URLSearchParams` or a string); drops bad values; includes `tab` and `q` |
| `paramsFromFilters(filters, base?)` | filter object to `URLSearchParams`; the parameters of `base` that are not filters (a `modal=`, etc.) are kept. Give to `setSearchParams`. |
| `withFilter(filters, patch)` | change rows: a key set to `null`/`undefined` is cleared; a `period` clears `from`/`to`, a range clears `period`. Returns a new object. |
| `clearFilters(filters)` | the "Clear" link: every row cleared, `tab` and `q` stay |
| `rowsFor({ role })` | rows of the Filter sheet for `me.user.role` (below) |
| `allowedFor(filters, { role })` | the filters with what the role may not use dropped (a technician's payment, amount, customer, others' assignee) |
| `activeChips(filters, { role }?)` | one chip per active row, in sheet order |
| `countActive(filters)` | the number on the Filter button (`tab` and `q` do not count; `sort` does, as the design shows "Filter 1" with "Sort: most owed") |
| `isNarrowed(filters)` | any row, tab other than All, or search words (for "No jobs match. Clear filters") |
| `exportParams(filters)` | `{ filters, query }`: what `api.exportJobs` sends (the cleaned filters) and the query string |
| `FILTER_PARAMS`, `ROWS` | the URL parameter names; the row ids in design order |

Rows (`rowsFor`): manager: `status payment assignee customer when amount repeat confirmed sort`. Solo: `status payment customer when amount repeat sort` (no Assigned to, no Waiting for my OK). Technician: `status when mine` (only Status, When, and "Mine only", which is `assignee: "me"`; the sheet says "Money and customer filters are the manager's."). The `customer` row has no picker of its own in the design (it is set from the customer page: `withFilter(f, { customer_id })`); `mine` writes `assignee: "me"`.

Chip: `{ id, labelKey, valueKeys: string[], text: string|null, args: {}, remove: JobFilters }`.
- `id`: the row: `status payment assignee mine customer when amount repeat confirmed sort`.
- `labelKey`: `filter.<id>` (the row's name: "Payment"; the design's chip reads "Payment: still owed", "With: Deepak", "Sort: most owed").
- `valueKeys`: strings keys of the value words, joined with ", " (status can be several). Empty when the value is not a word of the app.
- `text`: a value that reads the same in every language: an assignee name ("Deepak"), an amount range ("₹1,000 – ₹5,000", "₹500+", "≤ ₹500"). Else null.
- `args`: raw values for a chip that needs formatting or a lookup: `customer` `{ customer_id }` (look the name up from the loaded jobs or the customer page; fall back to "#id"), `when` with a range `{ from, to }` (format with the date helpers).
- `remove`: the filter object WITHOUT this chip (a range drops both ends, amount drops both): `setSearchParams(paramsFromFilters(chip.remove, searchParams))`.

STRINGS KEYS the screens must define (`{ hi, en }`; kn/bn/ta fall back to English; the seam and data layer own no strings file):
- row names (`labelKey`): `filter.status` Status, `filter.payment` Payment, `filter.assignee` With (chip) / "Given to" (sheet row: the screen may use another key for its heading), `filter.mine` Mine only, `filter.customer` Customer, `filter.when` When, `filter.amount` Amount, `filter.repeat` Repeat customer, `filter.confirmed` Waiting for my OK, `filter.sort` Sort.
- `filter.status.new|in_progress|waiting_parts|completed`; `filter.payment.unpaid` (Nothing received) `partial` (Part paid) `paid` (Paid) `due` (Still owed); `filter.assignee.me` (Mine only) `none` (Not given); `filter.period.today|yesterday|week|month` (Today, Yesterday, This week, This month); `filter.repeat.yes|no`; `filter.confirmed.yes|no`; `filter.sort.newest|oldest|amount_high|amount_low|due_high` (Newest first, Oldest first, Biggest first, Smallest first, Most owed first).
(The `valueKeys` use exactly these key names, so a screen can `t(key)` each one.)

## What is NOT sent (do not draw, or draw only what is there)

- A discount as a number unless items exist (see above). The full number plate (only `plate_last4`). A list endpoint for customers. Filtering by work type.
- `visit_time` and `due` are sent; `assignee` and `due` can be changed only by voice ("yeh job Raju ko do", "kal tak"): no call edits them, send the sentence with `api.say` (`screen: "job"`, `job_id`).
- Hisaab period chips and a "By person" filter: not served yet.
- Reply wording for kn, bn, ta: `Line`s carry them when the server has them, else English. `reply_lang` is `hi` or `en` only.

## Mock (offline dev and tests)

The mock mirrors all of the above: `jobs(filters)` filters, counts, groups and flat sorts (`api/mock/jobList.js`), `labels` on every row, `hold` / `commitHeld` / `cancelHeld` (a hold rolls the world back and keeps the sentence in memory; commit re-runs it; `drifted` when the job changed since; `gave_up` after two minutes of mock time; the 20 s server sweep is not simulated), `heard` and `reply_lang`, `hints`, `brief`, `today`, `words` (one example word for a team shop), `deleteWord`, `bill` (wa_url only when the customer has a phone), `editContact`, a technician's `not_allowed` on export, words and bill. Not simulated: `amount_unusual`, `repeatPayment`, `slow_down`, `insight` on the mic, `ask_status`, `ask_mine`, `schedule`, `remove_job`, `other_one` (they are live-only; the normalisers pass them through, so a screen test can feed a fixture).
