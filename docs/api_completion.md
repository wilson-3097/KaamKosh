# KaamKosh API completion tracker and reference

For the people building the web and mobile apps. Every endpoint below is built, tested and verified, and was pushed to `main`. An endpoint is added here in the same push that ships it, so if it is not on this page, it is not ready to integrate. Last updated with the push that added the two-script fields (Hindi and English) for the v2 screens.

The exact types are in [`shared/types.ts`](../shared/types.ts) (import them: `import type { SayResponse } from "@kaamkosh/shared/types"`). The screens are in [`canvas/`](../canvas/). Product rules are in [`kaamkosh-specs.md`](kaamkosh-specs.md) and the design in [`kaamkosh-system-design.md`](kaamkosh-system-design.md).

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
| `GET /api/summary` | The manager's tiles and today's line | Ready |
| `POST /api/jobs/:id/confirm` | The manager's OK by tap | Ready |
| `PATCH /api/jobs/:id` | Fix a customer, vehicle or complaint by typing | Ready |
| `POST /api/signup` | Sign-up step 1: name and mobile in, test OTP out | Ready |
| `POST /api/signup/verify` | Sign-up step 2: OTP checked, account made, signed in | Ready |

Coming next (not on this page until pushed): money pending and payment, cost requests, My work and the passport, Hisaab, the chat, hands-free. The first pass of the screens-v2 changes (Devanagari-only names, `_hi` fields, richer cards) is also coming: see [`screens-vs-api-gap.md`](screens-vs-api-gap.md). Those only add fields.

---

## 1. Run it

```bash
docker compose up -d --build        # API and database, http://localhost:8080
```

With no keys the app still runs: `mode.speech` is `"none"` (hide the mic) and a rules parser reads typed sentences.

Working on the frontend with its own dev server (Vite on 5173, for example)? Either proxy `/api` to `http://localhost:8080` (Vite: `server.proxy`), or start the API with `CORS_ORIGINS=http://localhost:5173` in `.env`.

To put the sample data back after you have been saving things:

```bash
npm run seed:reset
```

That also ends every session, so log in again.

### Sample logins

| Who | Mobile | OTP | Role | Sees |
|---|---|---|---|---|
| Imran | 9000000001 | 1111 | solo | His own 12 jobs (a solo list) |
| Meena | 9000000002 | 2222 | manager | The shop's jobs 117 to 141, the summary |
| Raju | 9000000003 | 3333 | technician | The same shop |
| Salim | 9000000004 | 4444 | technician | The same shop |
| Deepak | 9000000005 | 5555 | technician | The same shop |

Imran, Meena and the shop team share one sample world. Anything one of them saves shows for the others, so use `npm run seed:reset` to start clean.

---

## 2. Conventions

- **Base URL.** Same origin as the app in production. JSON in and out, except `POST /api/say`, which is `multipart/form-data`.
- **Auth.** After login, send `Authorization: Bearer <token>` on every call except `GET /api/health` and `POST /api/login`. Keep the token on the device. A `401 no_session` means log in again.
- **Language.** Every line the API words comes as `{ "hi": "...", "en": "..." }`. Show the one the user chose. The language is a device setting, nothing is stored on the server. **One script per screen** (design system rule 2): a Hindi screen shows only Devanagari, an English screen only English. See "Two scripts" below for which field to read.
- **Money** is a whole number of rupees (`1500`). Show it as `₹1,500`.
- **Dates.** `at`, `completed_at`, `deleted_at` are ISO timestamps in UTC (`2026-11-27T18:16:50.371Z`). `due` is an India calendar day (`2026-11-28`). Show times in India time (UTC+5:30, no daylight saving).
- **Job status** is `new | in_progress | waiting_parts | completed`. **Payment** is `received | pending | null` (null: not said).
- **Errors** are `{ "error": "<code>" }` with a status:

| Status | `error` | When |
|---|---|---|
| 400 | `bad_request` | A field is missing or malformed |
| 401 | `no_session` | No token, a wrong token, or a logged-out one |
| 401 | `bad_login` | Wrong number or OTP |
| 404 | `not_found` | An id that does not exist, or belongs to another shop |
| 404 | `bad_team_code` | Sign-up: no team has that code |
| 409 | `in_progress` | The same `client_id` is still being worked on. Wait a second and send it again |
| 409 | `mobile_taken` | Sign-up: this number already has an account. Send the person to the login |
| 413 | `too_large` | Text over 300 characters, or audio over 300,000 bytes |
| 429 | `slow_down` | Five wrong logins in a minute. The `Retry-After` header says how many seconds |
| 500, 503 | `server_error` | Anything unexpected |

- **Once only.** `POST /api/say`, `/api/undo`, `PATCH /api/jobs/:id` and `POST /api/jobs/:id/confirm` take a `client_id`: make a fresh random string (a UUID) for each user action, 1 to 64 characters. Sending the **same** `client_id` again returns the **same** answer and saves nothing twice. So when a request fails because the network dropped, resend with the same `client_id`. For a new action, make a new one.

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
- `reply.hi` is Devanagari only (digits and rupee amounts excepted). Names inside it are in Devanagari when the name has a Devanagari form.

---

## 3. `GET /api/health`

No token. Use it to check the server is up.

```json
{ "mode": { "speech": "none", "nlu": "rules", "limited": false }, "version": "0.0.0" }
```

`mode` is explained under `GET /api/me`.

---

## 4. `POST /api/login`

```json
{ "mobile": "9000000003", "otp": "3333" }
```

`mobile` can have spaces, hyphens, `+91` or a leading `0`: it is cleaned to ten digits.

Response (`LoginResponse`):

```json
{
  "user": { "id": 3, "name": "Raju", "name_hi": "राजू", "role": "technician", "shop_name": "Meena Service Centre" },
  "shop": { "id": 2, "name": "Meena Service Centre", "kind": "team", "team_code": null },
  "mode": { "speech": "none", "nlu": "rules", "limited": false },
  "features": ["new_job", "correct", "manager", "signup"],
  "token": "9qIWMLRfNEEHi6T5_A_rZ-wqyJ-LbUmFJVWa06TSGQk"
}
```

- `user.role`: `solo`, `manager` or `technician`. `shop.kind`: `solo` (Imran's layout: a simple list) or `team` (job cards with who does what).
- `features`: the optional sections that are switched on. Show a header tab (such as Summary) only when its feature is listed. Today: `new_job`, `correct`, `manager`, `signup`. Show the sign-up links on the login screen only when `signup` is listed. The list is also in `GET /api/health` (`features`), so the login screen can know before anyone signs in.
- `shop.team_code`: the code a new person types to join this team. It is set only for a **manager** (show it in the account sheet, so Meena can tell her people); for everyone else it is `null`.
- Errors: `401 bad_login`, `429 slow_down`, `400 bad_request`.

## 5. `GET /api/me`

Same body as login without `token`. Call it on app start to restore a saved session (401 means the token is gone: show the login). It also refreshes `mode`.

**`mode`** decides what the screen offers:

| Field | Values | What to do |
|---|---|---|
| `speech` | `"sarvam"` or `"none"` | `"none"`: no microphone key, a cap was reached, or the provider is refusing. Hide the mic and show the text box only (screen E6, "No mic"). |
| `nlu` | `"model"` or `"rules"` | For information. The reply format is the same either way. |
| `limited` | boolean | A daily limit has been reached. Optional hint. Decide the mic from `speech` alone. |

## 6. `POST /api/logout`

No body. Returns `204` with no content. The token stops working.

---

## 7. `GET /api/jobs`

Returns `{ "jobs": JobSummary[] }`.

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

Poll this every 5 seconds to keep a second phone in sync. It is one query.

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
      "amount": 1500,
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
      "decided_at": null
    }
  ],
  "changes": [
    { "id": 5, "update_id": null, "field": "amount", "old_value": "1500", "new_value": "1200", "by": "Raju", "by_hi": "राजू", "at": "2026-11-27T18:20:00.000Z" }
  ]
}
```

- `timeline`: newest first. An item with `deleted_at` set was removed (by undo): show it struck through with "removed by `deleted_by`" (`deleted_by_hi` on a Hindi screen). `decision`, `reason`, `decided_by`, `decided_at` are for cost requests (not built yet, always null for now). The `_t` fields are the translations (see "Two scripts"). `amount_kind` is `charged | estimate | total | payment | null`. Any of `diagnosis`, `work_done`, `needs`, `amount`, `payment`, `status` can be null: show only what is there.
- `changes`: the change log, newest first. A correction shows the old value struck through and who changed it (screen G6). `field` is `amount`, `customer`, `vehicle`, `complaint`, and so on; the values are text.

---

## 9. `POST /api/say`

The one call behind the mic and the text box. It takes a sentence and either saves it, answers a question, or asks a short question back.

**Request**: `multipart/form-data` (use `FormData`). Send exactly one of `text` or `audio`.

| Field | Required | Value |
|---|---|---|
| `client_id` | yes | A fresh random string per action (see "Once only") |
| `screen` | yes | `jobs` (the list) or `job` (a job page is open) |
| `source` | yes | `typed` (the text box), `voice` (you send `audio`), `device_speech` (text from the phone's own speech recognition), `choice` (the user tapped a choice card) |
| `text` | one of | The sentence. Up to 300 characters |
| `audio` | one of | A file: `audio/webm`, `audio/mp4` or `audio/wav`, up to 300,000 bytes. Record at most 25 seconds |
| `job_id` | when `screen=job` | The open job's `id`. Also send it when answering a choice card that carries a `job_id` |
| `create` | only for a choice | `"true"` when the tapped choice has `create: true` |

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
  "reply_parts": null,
  "card": {
    "kind": "saved",
    "job": { "...JobSummary": "" },
    "changes": [ { "field": "work_done", "value": "naye brake pad laga diye" } ],
    "line": { "hi": "नए ब्रेक पैड लगाए", "en": "Fitted new brake pads" },
    "can_undo": true
  },
  "ms": { "stt": 0, "nlu": 0, "total": 18 }
}
```

| Field | Meaning |
|---|---|
| `transcript` | What was heard (voice) or typed, exactly as the speaker said it. `null` for a tap action such as undo |
| `intent` | What the server understood: `update_job`, `new_job`, `correct`, `ask_history`, `undo`, `confirm_jobs`, `ask_count`, `ask_today`, `unknown` |
| `reply` | The line to show and speak (both languages), or null |
| `card` | What to draw (below), or null |
| `reply_parts` | For the "several jobs" answer only: the reply split in two, `{ title, line }` (for example title "2 जॉब मिले", line "जॉब खोलकर बोलिए।"). A screen that draws a title and a line apart uses it. Null otherwise. `reply` is always filled too |
| `ms` | Timing in milliseconds, for debugging |
| `mode` | The current mode, so the mic can hide itself at once |

Show `reply` in the user's language and read it aloud (the browser's speech synthesis) when the voice is on. Draw the `card` under it.

### The cards (`card.kind`)

**`saved`**: a job was created or changed (screens B4, C2, C4, G3 to G6, H3).
`job` is the job as it is now (update the list row from it), `changes` lists what changed (`field` and `value`), `line` is the text for the details box in the user's language (`{hi, en}`, null when nothing was written), `can_undo` says whether to show the Undo button.

**`answer`**: a question was answered (history, counts). `about` is what it is about (`customer`, `vehicle`, `place`, `count`, with `customer_hi` and `vehicle_hi` for Hindi screens), or null. `list` is the rows: `title` and `subtitle` (plain text, English-leaning: for a two-script row use `text.hi` or `text.en` when `text` is present), `amount`, `payment`, and `job_id` (tap to open that job; null when there is none).

```json
{ "kind": "answer",
  "about": { "customer": "Sharma ji", "customer_hi": "शर्मा जी", "vehicle": null, "vehicle_hi": null, "place": "Sector 12", "count": 2 },
  "list": [ { "title": "pankhe ka regulator badla", "subtitle": "Imran · 22 Nov", "amount": 300, "payment": "received", "job_id": 11,
              "text": { "hi": "पंखे का रेगुलेटर बदला", "en": "Replaced the fan regulator" } } ] }
```

**`question`**: the server needs one short answer before it can save (screens D1, D3, G2 to G4: "Which job?", "Start a new one?"). `choices` are buttons: show `title` and `subtitle`. When the user taps one, send **another** `/api/say` with `source: "choice"`, `text` set to that choice's `text`, `job_id` set to the choice's `job_id` if it has one, and `create: "true"` if the choice has `create: true`. Use a new `client_id`. The server then saves to the job that was tapped.

```json
{ "kind": "question",
  "choices": [
    { "title": "142 · Sharma ji · Activa 5678", "subtitle": "in progress", "text": "Sharma ji brake pad laga diye, 500 rupaye", "job_id": 187 },
    { "title": "141 · Sharma ji · Swift 1234", "subtitle": "new · Raju", "text": "Sharma ji brake pad laga diye, 500 rupaye", "job_id": 37 }
  ] }
```

**`done`**: an action finished and there is nothing to draw (for example an undo). Show the `reply`.

**`error`**: nothing was saved (screens D2, D6, E1 to E3). `retry: true` means show a Retry button (the same `client_id` is safe to resend); `false` means the user should say or type it again.

**`open_chat`**: reserved for the chat (not sent yet).

### Replies you should expect

The server decides the wording, so just show `reply`. A few cases worth knowing:

- A sentence it cannot read: `intent: "unknown"`, reply "Not understood. Nothing was saved.", an `error` card.
- A feature that is not switched on yet answers "Not available yet." with an `error` card.
- `audio` sent when `mode.speech` is `"none"`: reply "No microphone here. Type instead." with an `error` card. Hide the mic when `mode.speech` is `"none"` so this does not happen.
- Speech service failed: reply "No network. Retry, or type." with `error.retry: true`.
- A technician saying a manager-only thing ("Sab theek hai"): reply "Only the manager can do this."

### Sentences to try (no keys needed)

From [`shared/samples.ts`](../shared/samples.ts), as Imran (solo) and Raju (shop):

| As | Say or type | Result |
|---|---|---|
| Imran | Sharma ji ke yahan pehle kya kiya tha? | `answer` card, 2 rows |
| Imran | Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye. | `saved` card, ₹450 charged |
| Raju | Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai. | `saved`, ₹1500 estimate |
| Raju | Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di. | `saved`, completed |
| Raju | Naya job, Verma ji ki Activa, self start nahi ho raha | `saved`, new job 142 |
| Raju | Nahi, amount barah sau hai | `saved`, amount corrected |
| Raju | Sharma ji brake pad laga diye, 500 rupaye | `question` card (three Sharma jobs) |
| Anyone | Hata do | undo |
| Meena | Sab theek hai | the OK for the jobs waiting for it |

Devanagari works too (`शर्मा जी की स्विफ्ट, ...`).

---

## 10. `POST /api/undo`

The Undo button on a saved sheet.

```json
{ "client_id": "<fresh uuid>" }
```

Returns a `SayResponse` with `intent: "undo"`, `transcript: null`, a reply such as "Removed the last change on Sharma ji." and a `done` card. Undo works once, on this session's last change, and only while nothing was added to that job after it (otherwise: "Cannot remove: something was added since.").

---

## 11. `GET /api/summary`

For the manager's Summary tab. Show the tab when `features` contains `"manager"`. Any signed-in user can call it, but the numbers are the shop's.

```json
{
  "tiles": {
    "open": [ "JobSummary", "..." ],
    "overdue": [ "JobSummary" ],
    "waiting_parts": [ "JobSummary" ],
    "awaiting_ok": [ "JobSummary" ]
  },
  "today": {
    "open": 8,
    "waiting_parts": 3,
    "completed_today": 2,
    "line": { "hi": "8 job open, 3 parts के wait में, 2 आज complete।", "en": "8 open, 3 waiting for parts, 2 completed today." }
  }
}
```

Each tile is the full list of jobs behind it: the tile's number is `list.length`, and a tap on a tile shows the list. `awaiting_ok` are jobs completed and not yet confirmed. `today.line` is a ready-made sentence.

## 12. `POST /api/jobs/:id/confirm`

The manager's OK on one job by tap. `{ "client_id": "<fresh uuid>" }`. Returns a `SayResponse` (a `saved` card with the job now `confirmed: true`, or an `error` card with a reply saying why not: for example "Nothing is waiting." or "Only the manager can do this."). It can be undone with `/api/undo`.

After the OK, a technician cannot add to the job (reply "This job is confirmed and locked.") except a payment note.

## 13. `PATCH /api/jobs/:id`

Fix a name that was misheard, by typing (screen G7).

```json
{ "client_id": "<fresh uuid>", "field": "customer", "value": "Sharma ji" }
```

`field` is `customer`, `vehicle` or `complaint`. `value` is the new text, up to 300 characters. Returns a `SayResponse` with `intent: "correct"` and a `saved` card, for example "Job 142 (Verma ji, Activa): customer changed from Verma ji to Sharma ji." The old value goes in the change log. It can be undone.

---

## 14. Sign-up (screens J3, J4, J5)

No SMS is sent. The app shows the test OTP itself (that is the pretend part of this prototype). Both calls need **no token**, and both are rate-limited like login (`429 slow_down`).

### `POST /api/signup`: step 1 (J3)

```json
{ "name": "Sonu", "mobile": "9111111111" }
```

- `name`: up to 40 characters, Hindi (Devanagari) or Latin. A name typed in Devanagari is also used when someone says it by voice.
- `mobile`: cleaned like login (spaces, hyphens, `+91`, leading `0`), ten digits.

Response: `{ "otp": "7085" }`. **Show this OTP on the next screen (J4)**, for example as "Your OTP is 7085", and let the person type it back. It is valid for 10 minutes. Asking again for the same number gives a new OTP and cancels the old one.

Errors: `400 bad_request` (empty or too long name, a bad number), `409 mobile_taken` (this number already has an account: show the login), `429 slow_down`.

### `POST /api/signup/verify`: step 2 (J4, J5)

For a solo worker:

```json
{ "mobile": "9111111111", "otp": "7085", "kind": "solo", "trade": "electrician" }
```

For someone joining a team (J5):

```json
{ "mobile": "9111111111", "otp": "7085", "kind": "team", "team_code": "2ZGLRB" }
```

- `kind`: `solo` makes a new one-person shop named after the person. `team` makes the person a **technician** of the team whose code was typed. There is no way to start a new team from sign-up.
- `team_code`: required when `kind` is `team`. Case and spaces do not matter (`2zg lrb` works).
- `trade`: optional, only for `solo`. One of the ids below. Missing means `general`.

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
  "features": ["new_job", "correct", "manager", "signup"],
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

**Try it:** log in as Meena (9000000002 / 2222) and read `shop.team_code` from the response; use it as the `team_code` for a team sign-up. The sample team's code is random and changes whenever the data is reseeded.

---

## 15. A typical flow

1. **Start.** Read the saved token. If there is one, `GET /api/me`; on 401 show the login.
2. **Login.** `POST /api/login`. Keep `token`, `user.role`, `shop.kind`, `features`, `mode`.
3. **Home.** `GET /api/jobs`. Draw the solo or shop layout from `shop.kind`. Show the mic only when `mode.speech !== "none"`.
4. **Speak or type.** `POST /api/say`. Show `reply`, draw `card`. If it is a `saved` card, update that row from `card.job` without refetching.
5. **A `question` card.** Draw the buttons. On a tap, `POST /api/say` again with `source: "choice"`.
6. **Open a job.** `GET /api/jobs/:id`. While it is open, send `screen: "job"` and `job_id` with `/api/say`.
7. **Undo.** `POST /api/undo` from the sheet's button.
8. **Logout.** `POST /api/logout`, then forget the token.

---

## 16. After you pull: reset your local database

Some pushes add database columns and sample data (sign-up's team codes, the Hindi and English pairs). A local database made before that push will not have them. After pulling, run:

```bash
docker compose down -v && docker compose up -d --build
```

That deletes the local sample data and recreates it (there is nothing else in it). A fresh clone needs nothing.
