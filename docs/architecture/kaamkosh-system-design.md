# KaamKosh: system design (final)

Version 3, 27 Nov 2026, updated the same evening for login and one shared database (Wilson's decisions, in the table below; the specs and the design brief, `kaamkosh-design-review.md`, match them). This document says **how** to build KaamKosh. Its companion, `kaamkosh-specs.md`, says **what** the product does and why, and holds the tiers (P0, P1), the acceptance checks, the sample lines and the video path. Where the two seem to differ, the specs decide behaviour and this document decides structure. Version 2 is kept as `kaamkosh-system-design-v2.md`.

The backend is one API with no UI code in it. The installable web app uses it now. A React Native app, which the team decides on once the web app works, will use the same one. Nothing here has been run. Section 15 lists what to test first. Hindi lines are written in Latin letters in this document so that anyone can read them. The app writes its own Hindi in Devanagari; Appendix A has those forms.

**How to read this.** Everyone: sections 1 to 3 and 13. Core lane: 5 to 10 and 12. Voice lane: 2, 4 and 15, with Appendix B. Screens lane: 6.6, 8 and 9, with Appendix A and the specs' section 11. Sections 4.5, 14 and 16 and the two appendices are for looking things up, not for reading through.

**Wilson's decisions, 27 Nov evening.** They override the specs where the two differ.

> Update 12 Dec 2026: the sample data is now the team's world only. Judge-kit logins are not seeded (no data, no account); only the test suite builds kit copies. Read the judge-kit text below as history.

| Decision | What it changes here |
|---|---|
| No demo mode. It is a full app | No demo label, no "key not set" or "today's limit reached" line, no visitor copies or their codes, no 14-day cleanup, no Reset, no user switch, no `POST /api/session`, no sample chips, no reviewer's guide in the app, no joining a copy with a code (2, 8, 9, 12) |
| Login with a mobile number and a mock OTP | The team's five seeded users, kept privately by the team, and four judge kits of three users each, also private. All have fixed numbers and OTPs, never shown on screen. No SMS. `POST /api/login`, `GET /api/me` with a token, `POST /api/logout` (8, 9). Login is P0 |
| One shared database | Within one world (the team's, or a judge kit's), everyone logged in as Imran sees the same data. The seed runs once, on an empty database. The team reseeds with `npm run seed:reset`, never from the app (9, 10, 12) |
| Judge kits (27 Nov night) | Four more copies of the sample world, one per judge kit, each with Imran, Raju and Meena logins. Isolation is by shop, so nothing new is needed beyond the seed (9, 10) |
| Reloading and limits (27 Nov night) | Reseed once, just before submitting, never during judging. Login tries are counted per number and IP address. A daily voice cap of 100 sentences per user, a proposal; the providers' daily counters guard spending (9). Nothing limits a judge (Wilson, 27 Nov night): judge-kit users have no voice cap, and the provider counters and key balances are sized so judging cannot reach them |
| No key, same app | No speech key: the mic is hidden (unless browser speech passed T7) and typed sentences go to the rules parser. Over a user's daily cap of spoken sentences: that user's mic is hidden until the next day. Nothing on screen says why (2, 6.6, 9) |
| Sign-up stays P1 item 9, built last | Unchanged |
| First screen | `docker compose up` with no keys shows the login screen. CI logs in as Imran, then finds "Sharma" (12) |
| Laptop | The same phone-width column, centred, with nothing beside it (8) |
| Postgres and serverless (27 Nov night) | Postgres instead of a SQLite file: Supabase's free Postgres in Mumbai on the live link, a Postgres container in `docker compose`, PGlite in tests. The same Docker image runs on AWS (Amazon ECS Express Mode) in Mumbai, one task kept running (hosting moved from Google Cloud Run to AWS on 28 Nov). Neon was dropped for Supabase: no Mumbai region, and its free plan sleeps after 5 idle minutes. Providers, costs and setup: `docs/architecture/infra-setup.md`. Trade fields sit in `jsonb` for future professions. Firebase was dropped: Functions need the paid Blaze plan, and a Firebase backend would not start with `docker compose up` and no keys (1, 7, 12) |
| Hisaab and chat (27 Nov night) | P1 item 10: a Hisaab screen of six insights, a parts cost amount and work types. P1 item 11, after it: a chat for questions about one's own work and money. The model only reads the question into a fixed query; code counts; templates word the answer (6.7) |
| Kept from earlier today | One language on screen, picked with the हिं · EN switch in the account menu |
| Screens | The design brief, `kaamkosh-design-review.md`, with its mockups: short words and icons together. The reply sheet shows a badge, a title, the reply line, what was saved, Undo and OK; the line is also spoken on a phone. Typing is behind a Type button beside the mic (6.6, 8) |

## Start tonight

| Lane | Friday evening and night |
|---|---|
| Core and data | Public repo. Dockerfile and compose (12). Tables (7). Seed (10). The types of section 8. Login and token sessions (9): `POST /api/login`, `POST /api/logout`, `GET /api/me`, `/api/jobs`, `/api/jobs/:id`, `/api/health`. Fresh-clone check in CI. Live link: the image on Cloud Run, the database on Supabase, both in Mumbai |
| Voice and understanding | Keys with spending caps. The spike page: record, send to Sarvam, show the transcript and the time taken, speak one line. A script that runs 20 sentences through each candidate model. Then number words and the rules parser with their tests (4.4), which need no key |
| Screens and proof | Login and OTP screens. Jobs screen and job page, read-only. The bottom bar: mic, Type button, text box. Reply sheet. The account menu with the हिं · EN switch. Deck draft with the team's logins and the judge kits. Book Sunday's testers |

## 1. Architecture

```mermaid
flowchart LR
  subgraph Apps[Apps: no business rules in them]
    WEB[Installable web app]
    RN[React Native app, planned]
  end
  WEB -- JSON and audio, bearer token --> API
  RN -. the same calls .-> API
  subgraph Backend[One backend: no UI code in it]
    API[API server] --> FAST{Fast rule matches?}
    FAST -- yes --> CORE
    FAST -- no --> NLU{Model key set?}
    NLU -- yes --> LLM[Model]
    NLU -- no or failed --> RULES[Rules parser]
    LLM --> CORE[Check, find the job, apply, reply from a template]
    RULES --> CORE
    CORE --> DB[(Postgres)]
  end
  API -. audio .-> STT[Speech to text]
```

| Part | Choice |
|---|---|
| Language | TypeScript everywhere |
| Backend | One API server: Node 24 LTS (pinned in the Dockerfile) with Fastify, one process, port 8080. JSON over HTTP with a bearer token. It holds every rule and words every reply, and has no UI code |
| Database | Postgres 17 through `pg` (node-postgres) with a small pool. Supabase's free Postgres (Mumbai) on the live link; a `db` container in `docker compose`; PGlite (Postgres in the test process) in tests. Core fields are relational, so money sums and grouping are plain SQL; trade-specific fields are `jsonb` (7) |
| Web app | React with Vite, installable (a web app manifest and icons). It is built to static files. The API container serves them from `WEB_DIR` so that one command starts everything; they can be hosted anywhere else by setting `VITE_API_URL` in the web build and adding that address to `CORS_ORIGINS`: two settings, no code change |
| React Native app | Planned. The team decides once the web app works. It calls the same API and needs no backend change (section 8) |
| Speech to text | Sarvam, with a key |
| Understanding | One model behind one adapter, with a key. The rules parser without one |
| Voice | The device's own voice: `speechSynthesis` in the browser, the phone's text-to-speech in a React Native app. The text is always on screen |
| Hosting | Serverless containers: the same Docker image on AWS (Amazon ECS Express Mode: Fargate behind a managed load balancer), one task at most, HTTPS on its own address (12) |

### Code layout

One repo. `backend/` imports nothing from an app. An app imports only `shared/` and talks to the API over HTTP. So a second app is a new folder, not a backend change.

| Path | Holds | Saturday lane |
|---|---|---|
| `shared/types.ts` | The request and response types of section 8 | Core |
| `shared/samples.ts` | The sample lines with their English lines and the feature each needs, used by the tests and copied into the README. No app shows them | Screens |
| `backend/src/db.ts`, `schema.sql`, `seed.ts` | Tables, the shop filter, the sample world | Core |
| `backend/src/routes/` | One file per route group: login and me, jobs, say; from P1 items 10 and 11, hisaab and ask | Core |
| `backend/src/insights/metrics.ts`, `ask.ts`, `askRules.ts` | Every measure of 6.7, the chat's steps, and the no-key question rules (P1 items 10 and 11) | Core |
| `shared/trades.ts` | Each trade's machine word and its extra job and machine fields, checked before they are stored in `details` (7) | Core |
| `shared/workTypes.ts` | The work types per trade and their keywords (Appendix B), used by `recomputeJob` and by the chat | Core |
| `backend/src/say/types.ts` | The types below | Core |
| `backend/src/say/pipeline.ts` | The ten steps of section 3 | Core |
| `backend/src/say/resolve.ts`, `apply.ts`, `reply.ts`, `names.ts` | Finding the job; saving, history, undo and the lock; the reply templates; the name helper of 5.5 | Core |
| `backend/src/say/numbers.ts`, `parser.ts`, `fastRules.ts` | Number words, the rules parser, fast rules | Voice |
| `backend/src/stt.ts`, `say/model.ts`, `say/checks.ts` | The speech call, the model adapter, the checks of 4.3 | Voice |
| `shared/strings.ts` | Labels, the login screen's lines, and replies 22 and 23, used by every app and by `backend/` | Screens |
| `frontend/src/screens/`, `recorder.ts`, `speak.ts` | The web app: screens, the text box, recording, the voice | Screens |
| `mobile/` | The React Native app, if the team goes ahead. It reuses `shared/` | later |
| `spike/` | The throwaway voice test page and the 20-sentence script | Voice |

```ts
// backend/src/say/types.ts
type RefEntry = { ref: string; customer: string | null; customer_spoken: string | null; place: string | null;
                  vehicle: string | null; vehicle_spoken: string | null; plate_last4: string | null;
                  job_number: number | null; status: JobStatus | null };
// ref is "v" + machine id, or "c" + customer id for a customer with no machine
type ParseCtx = { shopKind: "solo" | "team"; onJobPage: boolean; entries: RefEntry[];
                  members: { name: string; name_spoken: string | null }[]; jobNumbers: number[] };

type Fast = { kind: "undo" } | { kind: "undo_if_recent" } | { kind: "history_unnamed" } | null;
function fastRule(text: string): Fast;                        // fastRules.ts
function parse(text: string, ctx: ParseCtx): Understood;      // parser.ts; Understood is the JSON of 4.2

type Note = "amount_dropped" | "two_amounts";
function check(u: Understood, text: string, ctx: ParseCtx):   // checks.ts
  { u: Understood; notes: Note[] } | { reject: 19 | 33 };

type Found =
  | { kind: "job"; job_id: number; chosen_by: "named" | "page" | "recent" | "choice" }
  | { kind: "customer"; customer_id: number | null; new_name: string | null }   // solo account
  | { kind: "no_active"; ref: string }
  | { kind: "several"; job_ids: number[] }
  | { kind: "none_fit" }
  | { kind: "none_named" };
function resolve(u: Understood, ctx: ParseCtx, pageJobId: number | null, userId: number): Found;   // resolve.ts

type Req = { sessionId: string; userId: number; clientId: string; transcript: string; source: string };
type Outcome = { card: Card; reply: { hi: string; en: string } };   // Card is in section 8
function apply(u: Understood, found: Found, req: Req, notes: Note[]): Outcome;   // apply.ts
```

- The parser gets every entry of the shop. The model gets the 40 most recently active.
- `apply.ts` does the saving, the history query, undo and (from P1 item 3) the lock check, and builds the card. `reply.ts` holds one template function per reply number of 4.5, which `apply.ts` calls with the values it needs.
- `fastRule` cannot see the age of the last change, so "nahi" alone comes back as `undo_if_recent` and the pipeline decides.

## 2. Modes and services

Two switches, each set by whether its key is present: `speech` is `sarvam` or `none` (`sarvam` means a mic works through Sarvam or, as its backup, Groq's Whisper with the same key as the model: section 6.11); `nlu` is `model` while any model provider that has a key is not switched off, else `rules`. `GET /api/me` and every reply report both.

| | No keys (what the organisers run) | Both keys (live link, video) |
|---|---|---|
| Input | The text box, and the browser's own speech recognition if test T7 passes | A recording sent to Sarvam. The text box still works |
| Understanding | Fast rules, then the rules parser | Fast rules, then the model, with the rules parser behind it |
| Everything else, login included | identical | identical |

With only the speech key, speech goes to the rules parser. With only the model key, typed text goes to the model, and there is no speech path, so the mic is hidden (6.6). No label tells the user which keys are set: the mic shows or hides, and that is all. When a user passes the daily cap of spoken sentences (9), the API reports `speech: "none"` and `limited: true` for that user until the next day in India time; the mic hides and typing still works.

| Service | Settings | Limit | If it fails |
|---|---|---|---|
| Speech: Sarvam | Model saaras:v4, mode `codemix` or `translit` (picked by T1), language hint `hi-IN`, key terms (up to 50: the shop's customer names, member names, vehicle models). Clips up to 30 s. **Checked against Sarvam's documentation on 27 Nov; unconfirmed until T1 and T4 pass** | 6 s | Keep the screen as it is, say "Network nahi hai", offer Retry (resends the same recording) and the text box |
| Model | Up to three providers, tried in turn, each only when it has a key: Claude (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`; local runs), Groq (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`) and Gemini (`GEMINI_API_KEY`, `GEMINI_BASE_URL`, `GEMINI_MODEL`). `LLM_ORDER` picks and orders them; the deployed link sets `groq,gemini`. Groq and Gemini speak the common chat-completions format: strict JSON-schema output (`response_format`), `reasoning_effort` low, temperature 0, no `seed`, a low output limit. Claude gets the schema in its prompt and answers as text, which the same checks hold to the shape (the Claude 5 models refuse a set temperature and a forced tool call). A provider that refuses us (402, 401, 403, or Claude's 400 "credit balance") is skipped for 10 minutes, one that is rate limited for its `Retry-After` (5 to 60 s), one that fails or times out for 15 s. Defaults: Groq `openai/gpt-oss-20b`, Gemini `gemini-3.5-flash-lite`, Claude `claude-haiku-5-5`; T5 also tries `openai/gpt-oss-120b` and Sarvam's `sarvam-105b-conversations`. The rules read the commands (a count, today, "sab theek hai", a Hisaab question) without asking the model, decide a new job against an update by its words, and fill in a fact the model left out | 4 s each, 6 s in all | The next provider; with none left, the rules parser answers |
| Voice: the device | Hindi voice, one line per reply | none | The reply is on screen |

A rate-limit refusal sends that one sentence to the rules parser (model) or shows Retry (speech). Only a provider's global daily counter (9) or a payment error switches the mode for everyone. After a payment error the server tries the provider again after 10 minutes.

## 3. The voice call

`POST /api/say` does everything between a sentence and its reply.

1. **Session.** Find it from the bearer token. None: answer 401 `no_session`, and the app shows the login screen.
2. **Once only.** Insert a `request_log` row keyed on (session, `client_id`) before any work. A row with a response: return it. A row without one: answer 409 and the phone keeps waiting. A request that fails before saving deletes its row, so Retry runs again. On 409 the phone asks again after a second with the same `client_id`. A row with no response that is older than 15 s is deleted, and the request runs again.
3. **Text.** Audio goes to speech-to-text. Typed text or a tapped choice is used as it is. Nothing heard: reply 20.
4. **Open question (P1 item 7).** If this user has one, try the sentence as its answer, by rules (6.4). Not an answer: close the question and go on.
5. **Fast rules, no model.** Only when the whole sentence matches:
   - "hata do", or another phrase of the Undo list: undo.
   - "nahi" alone: undo when the speaker's last change is under 30 seconds old, otherwise reply 19. It never goes to the model.
   - A history question that names nothing: on a job page, that job's history; otherwise reply 11.
   - In P1: "sab theek hai", the counts, "paisa baaki" and "aaj kya hua".
6. **Understand.** The model when a key is set; the rules parser otherwise, or when the model fails.
7. **Checks** (4.3).
8. **Find the job** (5).
9. **Apply**: the lock check (from P1 item 3), then write the change, recompute the job and remember this user's last change.
10. **Reply** from a template (4.5) and store the response in `request_log`. Steps 9 and 10 are one transaction. Log the timings.

Reply numbers refer to the table in 4.5.

## 4. Understanding

At most one model call per sentence. The model never writes to the database and never words a reply.

### 4.1 Intents

| Intent | Tier | Example | Action |
|---|---|---|---|
| `update_job` | P0 | "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di" | Shop: add an update to the job found (5). Solo: save a finished job under the customer |
| `ask_history` | P0 | "Sharma ji ki Swift mein pehle kya hua tha?" | Query (6.5) |
| `undo` | P0 | "Hata do" | Remove the speaker's last change (6.3) |
| `unknown` | P0 | anything else | Nothing saved |
| `new_job` | P1 item 1 | "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai" | Open a job card |
| `correct` | P1 item 2 | "Nahi, amount barah sau hai" | Change one field (6.2) |
| `ask_count` | P1 item 3 | "Kitne job parts ke wait mein hain?" | Query. "Paisa baaki" is P1 item 5 |
| `ask_today` | P1 item 3 | "Aaj kya hua?" | Query |
| `confirm_jobs` | P1 item 3 | "Sab theek hai" / "Sharma ji wala theek hai" | The manager's OK on every job awaiting it; with a name, on every awaiting job of that customer |
| `ask_hisaab` | P1 item 11 | "Pichhle mahine kitna kamaya?" | Answered in the same reply (`insight`) and the chat opens for older apps (6.7, 6.9). Not for a technician: reply 33 |
| `ask_status` | Phase 3 | "Sharma ji ki gaadi ka kya hua?" | Read the job's status, work, bill and due back (6.9) |
| `ask_mine` | Phase 3 | "Mera aaj ka kaam" | The speaker's own open jobs (6.9) |
| `edit_field` | Phase 3 | "Sharma ji ka number 9876543210 hai", "Sharma ji ki jagah Rohini hai" | Phone, place (the customer's) or plate (the vehicle's last four digits), logged and undoable. Not for a technician (phone, place) |
| `remove_job` | Phase 3 | "Yeh job galti se bana, hata do", "job 141 hata do" | A soft delete, taken back by "undo". Not for a technician, nor a confirmed job |
| `schedule` | P1 | "Sharma ji ki Swift kal tak deni hai", "Raju ko do", "mujhe do" | A due day or an assignee |
| `other_one` | Phase 4 | "Nahi, doosra wala", "nahi, Verma ji" | Undo the last save and say it again on another job (6.9) |

- A sentence that starts with "nahi" and carries a value is a correction, never an undo.
- An intent whose feature is not built yet gets reply 21 and saves nothing.
- `unknown` gets reply 19, or reply 39 when the sentence has a question word of Appendix B.

### 4.2 The model call

**It receives:** the transcript; the screen; the speaker's role; today's date in India time; the open job page, if any; the shop's member names; and a reference list of up to 40 entries, most recently active first. An entry is one vehicle or machine, or one customer who has none. `job_number` and `status` describe its active job and are null when it has none.

```json
{ "ref": "v31", "customer": "Sharma ji", "place": null, "vehicle": "Swift", "plate_last4": "1234", "job_number": 141, "status": "new" }
```

**It returns** this shape, fixed from day one so that P1 changes no contract:

```json
{
  "intent": "update_job",
  "target": { "named": true, "job_number": null, "ref": "v31", "alternatives": [],
              "customer_said": "Sharma ji", "place_said": null, "vehicle_said": "Swift", "plate_last4": null },
  "fields": { "complaint": null, "diagnosis": null, "work_done": "naye brake pad laga diye", "parts": ["brake pad"],
              "needs": null, "amount": 1500, "amount_kind": "charged", "payment": null, "parts_cost": null,
              "status": "completed", "due": null, "assignee_said": null },
  "items": null,   // [{ "description": "TV repair", "amount": 1000 }, ...] when two or more priced tasks are said; the sum must equal fields.amount

  "correct": null, "count_type": null
}
```

| Field | Rule |
|---|---|
| `items` | Optional. Priced tasks as (description, amount) pairs. Checked by code: the sum equals `amount` and each price was said, else dropped (the rules' reading stands) |
| `named` | False when the speaker names no customer, vehicle, plate or job number |
| `ref` | An entry from the list when exactly one fits what was said |
| `alternatives` | Two or three refs when it cannot tell which; then `ref` is null |
| `customer_said`, `vehicle_said` | The words as said, in Latin letters, used to create new records |
| `complaint` | The problem, in a new job |
| `needs` | A part or work being asked for ("lagane padenge", "chahiye") |
| `amount_kind` | `charged`, `estimate` (said with a need or with "kharcha"), or `total` (said with total, kul, bill) |
| `parts_cost` | P1 item 10: what the technician paid, said with the parts words of Appendix B ("MCB 180 ka aaya"), or null. Checked against the numbers said like `amount`. Never a price, never "kharcha" |
| `payment` | `received` (liye, mile), `pending` (baaki, udhaar), or null |
| `status` | `in_progress`, `waiting_parts`, `completed`, or null. A negated completion ("complete nahi hua") is `in_progress` |
| `due` | `today`, `tomorrow`, `day_after`, a date, or null |
| `correct` | `{ "field": "amount", "value": 1200 }`; field is amount, status, work_done or diagnosis |
| `count_type` | `open`, `overdue`, `waiting_parts`, `awaiting_ok`, `payment_pending` |
| Text fields | The speaker's own words, never translated or tidied |

### 4.3 Checks by code

The first three rows apply to the model's output. The rest apply on both paths.

| Check | If it fails |
|---|---|
| The output parses and the intent is known | Use the rules parser |
| Every ref belongs to this shop and was in the list | Treat as not found |
| The chosen entry's customer, vehicle or plate appears in the transcript (loose compare, 5.5) | Treat it as an alternative |
| The amount equals a number the rules parser finds in the transcript | Drop the amount, save the rest, and add reply 4 |
| The rules parser finds one amount in the transcript, not two different ones | Keep the first, take the payment from its clause, and add reply 5 |
| On a job that exists, the model filed the problem as the `complaint` (only a new job has one; the rules file the same words as a finding) | Save it as the finding, in speech order and with its translation pair; said twice, it is kept once |
| Each text field is made of words from the transcript | Store the transcript as `work_done` |
| A record has something to save: a finding, work, a need, an amount, a payment or a status | Reply 19 |
| Only a manager confirms | Reply 33 |
| From P1 item 3, after the job is found, in `apply.ts`: only the manager changes a confirmed job. Anyone may still add a payment note (6.1) | Reply 18 |

### 4.4 Rules parser

It returns the same shape as the model. It is the no-key path, the fallback when the model fails, and the check on every amount. The transcript is always stored and shown, so words it leaves out of the fields are not lost. All its word lists are in Appendix B.

**Intent.** The first row that matches wins.

| # | When the sentence | Intent |
|---|---|---|
| 1 | is a phrase of the Undo list and nothing else | undo |
| 2 | starts with nahi or galat and carries a value | correct |
| 3 | has "naya job", "new job", "job banao" or "job card banao" | new job |
| 4 | has the word history, or a question word with pehle, pahle or pichhli | history |
| 5 | has "aaj kya hua" | today |
| 6 | has kitne, kitni or kitna | count. The pairs are tried in this order: parts or wait → waiting for parts; OK or confirm → awaiting the OK; late or overdue → overdue; kitna with baaki → payment pending; open or baaki → open |
| 7 | has any other question word | unknown, answered with reply 39. From P1 item 11, a question with a measure word of Appendix B ("Hisaab questions") is `ask_hisaab` |
| 8 | has "paisa baaki" or "kiska baaki", no amount and no known name | count of payment pending |
| 9 | is "sab theek hai", or a name and "wala theek hai", and nothing else | confirm |
| 10 | has a status word, an amount, a need word, a finding word, or a known customer, vehicle, plate or job number; or is said on a job page | update |
| 11 | anything else | unknown |

**Fields.**

| Part | Rule |
|---|---|
| Promise | The sample lines and close variants, in the Hindi-English mix they use, typed in Latin or Devanagari letters. Not plain English: the English versions of the sample lines are translations, not inputs |
| Matching | Whole words only. Every Latin entry of Appendix B is matched in text of either script; the Devanagari column adds forms. Commas, full stops, question marks, the danda and hyphens separate words |
| Numbers | Read from a normalised copy; stored text keeps the words as said. Digits in both scripts. Words 1 to 99 from a written table in both scripts, with sau and hazaar. Dedh is one and a half, dhai two and a half. Saadhe adds a half, sava adds a quarter and paune takes a quarter off the unit that follows: saadhe char sau is 450, sava sau is 125, paune do sau is 175 |
| Target | A name appears when its Latin form or its spoken form matches by the strict compare of 5.5. The vehicle whose plate appears; else the entries whose customer name appears, narrowed by a vehicle label that also appears; else the entries whose label appears. One gives `ref`; two or three give `alternatives`; with more, the three most recently active. "job 141" gives the job number. A new name, only at the start of the sentence or straight after the new-job words: "{name} (ji, sahab, bhai)" followed by ki, ka or ke. In a shop the next one or two words, up to the comma, are the vehicle. After ke ghar, ke yahan or ke liye, and on a solo account, there is no vehicle: the rest of the clause is text |
| Amount | A number followed by a money word. Or any number in a correction. Or, when no number in the sentence has a money word, a bare number of 50 or more that is not a known plate or a job number and does not follow a vehicle label or the word sector. Four digits are a plate only when they match a plate of this shop or the intent is new job |
| Amount kind | Estimate when its clause has an estimate word, or when the sentence has a need and no work done. Total when its clause has total, kul or bill. Otherwise charged |
| Payment | Received or pending, from the lists. A payment word counts only when it follows an amount in its clause, or when the clause has paise, paisa or payment. Nahi just before it cancels it. "Liye" after "ke" is never a payment word |
| Status | Completed, waiting for parts or in progress, from the lists. "De di" or "de diya" counts as completed only straight after gaadi or the vehicle's label. A completed word followed by nahi sets in progress. Any other status word followed by nahi sets nothing |
| Due (P1) | Aaj, kal or parson is a due day only when followed by tak, deni hai or dena hai. Shaam tak is today. The phrase takes every such word that follows |
| Assignee (P1) | "{member} ko do" or "ko de do" |
| Parts | The rules parser returns none |
| Text | Split at commas, full stops, question marks and the danda; speech with no commas is one clause. From each clause remove the intent's own words, the target with its connector (the longest first), the amount with its money word, a payment word that counted, a due phrase and an assignee phrase. A status phrase stays when other words remain in its clause. A clause left with only a status phrase, or only left-over words, is empty. What is left is text: in a new job it is the complaint; with a finding word it is the diagnosis; with a need word it is `needs`; otherwise `work_done`. Two clauses of one kind are joined with a comma |

### 4.5 Replies

Every reply has a Hindi line and an English line. The app shows the one for the language picked, never both, and speaks it on a phone. The English line names what was saved and the numbers. The speaker's own words are never translated.

- `{what}` is the work done, else the finding. A need, if one was said, follows it.
- `{money}` is "{amount} rupaye" when charged, "kharcha {amount} rupaye" for an estimate, "total {amount} rupaye" for a total, with "mile" or "baaki" when said. A parts cost (P1 item 10) adds "saamaan {cost} rupaye" after it. With a payment and no amount it is "paise mile" or "paise baaki".
- `{status}` is "kaam chalu", "parts ka wait" or "complete", only when one was said. In a history reply it is the job's status, which may also be "naya".
- In the English line, `{fields}` lists what was saved, in this order: finding, work done, need. `{kind}` is charged, estimate or total, and a payment that was said follows it: "₹450 charged, received". A payment note reads "payment note, ₹1500 received". `{status}` is in progress, waiting for parts or completed.
- Parts that were not said are left out. In the Hindi line a name is written in its spoken form when it has one.

| # | Case | Hindi, as it reads | English line |
|---|---|---|---|
| 1 | Update saved, shop. For a job made from an update (P1), "Naya job {n}." and "New job {n}." go in front | "{customer}, {vehicle}: {what}, {money}, {status}. Save ho gaya." | "Saved on job {n} ({customer}, {vehicle}): {fields}, ₹{amount} {kind}, {status}." |
| 2 | Job saved, solo | "{customer}: {what}, {money}. Save ho gaya." With no customer it starts "Kaam:" | "Saved for {customer}: {fields}, ₹{amount} {kind}." |
| 3 | Added when a charged or total amount lands on a job that already had one | "Total {total} rupaye." | "Job total ₹{total}." |
| 4 | Added when the amount was dropped | "Amount samajh nahi aaya, dobara boliye." | "Amount not understood. Say it again." |
| 5 | Added when two amounts were heard | "Do amount sune, {first} rakha." | "Two amounts heard. Kept ₹{first}." |
| 6 | History: the active job has an update with text | "{author} ne bataya: {text}. Status: {status}." Then "Pehle {k} baar aayi thi." when it has earlier visits | "{author} reported this. Status: {status}. {k} earlier visits." |
| 7 | History: earlier visits of a vehicle | "{k} baar aayi thi, pichhli baar {work}." | "{k} earlier visits. The last one is read out." |
| 8 | History: earlier jobs for a customer | "{k} baar gaye the, pichhli baar {work}." | "{k} earlier jobs. The last one is read out." |
| 9 | History: known, with no earlier work | "Pehli baar hai, koi purana kaam nahi mila." | "First visit. No earlier work found." |
| 10 | History: the name fits nothing | "Is naam ka koi kaam nahi mila." | "No work found under that name." |
| 11 | History: nothing named | "Kiska? Naam boliye." | "Whose? Say the name." |
| 12 | Several jobs fit (P0) | "{n} job mile. Job khol kar boliye." | "{n} jobs match. Open one and say it again." |
| 13 | No open job by that name, in a shop (P0) | "Is naam ka khula job nahi mila." | "No open job by that name." |
| 14 | Nothing named, in a shop (P0) | "Kaun sa job? Job khol kar boliye, ya naam boliye." | "Which job? Open one, or say the customer's name." |
| 15 | Undo done | "{customer}: {change} hata diya." | "Removed the last change on {customer}." |
| 16 | Nothing to undo | "Hatane ko kuch nahi hai." | "Nothing to remove." |
| 17 | Undo refused: changed since | "{customer} ke job mein baad mein badlav hua hai, naya update boliye." | "That job changed since. Say a new update." |
| 18 | The job is confirmed (P1) | "Ye job band hai, manager se kahiye." | "This job is closed. Ask the manager." |
| 19 | Not understood | "Samajh nahi aaya, dobara boliye." | "Not understood. Nothing was saved." |
| 20 | Nothing heard | "Awaaz nahi aayi, phone munh ke paas laakar boliye." | "Nothing heard. Hold the phone closer." |
| 21 | The feature is not built yet | "Ye abhi nahi aata." | "Not available yet." |
| 22 | The speech call failed | "Network nahi hai." | "No network. Retry, or type." |
| 23 | No microphone here | "Mic yahan nahi chalega, likhiye." | "No microphone here. Type instead." |
| 24 | New job (P1) | "{customer} ka naya job ban gaya, number {n}." | "New job {n} for {customer}." |
| 25 | Question: known, no open job (P1) | "{customer} ki {vehicle} ka khula job nahi hai. Naya job banaoon?" | "No open job for this vehicle. Start a new one?" |
| 26 | Question: nothing fits (P1) | "{customer_said} ki {vehicle_said} nahi mili. Naya job banaoon?" | "Not found. Start a new job for {customer_said}?" |
| 27 | Question: a job is already open (P1) | "{customer} ki {vehicle} ka job pehle se khula hai. Usi mein jodoon?" | "A job is already open for this vehicle. Add to it?" |
| 28 | Question: which (P1) | "Kaun sa job?" | "Which job?" |
| 29 | New job with nothing named (P1) | "Customer ya gaadi ka naam boliye." | "Say the customer or the vehicle." |
| 30 | A question timed out (P1) | "Save nahi hua: {transcript}" | "Not saved." |
| 31 | Correction (P1) | "{customer}, {vehicle}: amount {old} se {new} kar diya." | "Job {n} ({customer}, {vehicle}): amount changed from ₹{old} to ₹{new}." |
| 32 | Nothing to correct (P1) | "Badalne ko kuch nahi hai." | "Nothing to change." |
| 33 | Only the manager may (P1) | "Ye sirf manager kar sakte hain." | "Only the manager can do this." |
| 34 | Counts (P1) | "{n} job parts ke wait mein hain." / "{n} job open hain." / "{n} job late hain." / "{n} job OK ke liye baaki hain." For one, each ends "hai". For none: "Koi job nahi hai." | "{n} jobs are waiting for parts." / "{n} jobs are open." / "{n} jobs are overdue." / "{n} jobs await the OK." |
| 35 | Payment pending (P1) | "{n} job ka paisa baaki hai, kul {sum} rupaye." | "{n} jobs unpaid, ₹{sum} in all." |
| 36 | Today (P1) | "{open} job open, {waiting} parts ke wait mein, {done} aaj complete." | "{open} open, {waiting} waiting for parts, {done} completed today." |
| 37 | The OK (P1) | "{n} job confirm ho gaye." (for one: "1 job confirm ho gaya.") / "Koi job baaki nahi hai." | "{n} jobs confirmed." / "Nothing is waiting." |
| 38 | Undo of an OK (P1) | "{n} job ka confirm hata diya." | "Withdrew the OK on {n} jobs." |
| 39 | Cannot answer | "Iska jawab abhi nahi hai." | "No answer for that yet." |
| 40 | Chat: earned (P1 item 11) | "{period} mein ₹{earned} ki kamaai, {n} job." With spending: "Saamaan par ₹{spent} kharch, ₹{kept} bache." | "{period}: earned ₹{earned} from {n} jobs." With spending: "Spent ₹{spent} on parts, kept ₹{kept}." |
| 41 | Chat: spent | "{period} mein saamaan par ₹{spent} kharch, {n} job mein." | "{period}: spent ₹{spent} on parts, across {n} jobs." |
| 42 | Chat: pending | "₹{pending} baaki hai, {n} job ka." | "₹{pending} pending, on {n} jobs." |
| 43 | Chat: a table | "{period} mein {top} se sabse zyada: ₹{value}, {n} job." | "{period}: most from {top}, ₹{value} from {n} jobs." |
| 44 | Chat: over time | "Pichhle {k} {mahine / hafte} ka hisaab." | "The last {k} {months / weeks}." |
| 45 | Chat: a comparison | "{period} mein ₹{now}, {before_period} mein ₹{before}. ₹{diff} {zyada / kam}." | "{period}: ₹{now}. {before_period}: ₹{before}. ₹{diff} {more / less}." |
| 46 | Chat: jobs or average | "{period} mein {n} job." / "{period} mein ek job ka ausat ₹{avg}." | "{period}: {n} jobs." / "{period}: ₹{avg} a job on average." |
| 47 | Chat: unavailable | "Yeh jaankari abhi anuplabdh hai. Aise poochhiye: pichhle mahine kitna kamaya?" | "That information is unavailable here. Try: how much did I earn last month?" |
| 48 | Chat: a work sentence | "Yahan hisaab poochhiye. Kaam likhne ke liye Jobs par boliye." | "Ask about your accounts here. To log work, speak on Jobs." |
| 49 | Chat: absent | "{period} mein record khaali hai." | "No records for {period}." |
| 50 | Chat: insufficient | "{period} mein {tulna / ausat} ke liye record kam hain." | "{period}: too few records for {a comparison / an average}." |

- `{change}` is "update", "naya job" or "badlav". Undo of an OK uses reply 38.
- `{text}` is `{what}`, with any need, of the active job's newest live update that has a finding, work or need. `{author}` is that update's author.
- `{work}` of a job is the `work_done` of its live updates in order, joined by commas, the last two when there are more. A job with no `work_done` uses its finding, else its complaint. With none of these the line ends after the count.
- A payment note uses reply 1 with no `{what}`: "Sharma ji, Swift: 1500 rupaye mile. Save ho gaya." It never gets reply 3.

The English lines the workflow tests compare:

| Sample line | English line |
|---|---|
| Imran's history, on a freshly seeded database | "2 earlier jobs. The last one is read out." |
| Imran's work line | "Saved for Sharma ji: finding, work done, ₹450 charged, received." |
| Raju's history, on a freshly seeded database | "2 earlier visits. The last one is read out." |
| Raju's finding | "Saved on job 141 (Sharma ji, Swift): finding, need, ₹1500 estimate." |
| Raju's work line | "Saved on job 141 (Sharma ji, Swift): work done, ₹1500 charged, completed." |
| "Hata do" after it | "Removed the last change on Sharma ji." |
| "1500 rupaye liye" after the work line | "Saved on job 141 (Sharma ji, Swift): payment note, ₹1500 received." |

### 4.6 Limits on the model

The model reads; code decides and writes. This holds for the voice path and the chat.

| Rule | How it is held |
|---|---|
| The model never touches the database, never writes SQL and never words a reply | It returns only the fixed JSON of 4.2 or 6.7. `apply.ts` and `metrics.ts` hold every query, with every value bound as a parameter. Replies come from the templates of 4.5 |
| Its output is checked before use | A strict parse of the fixed shape: a known intent, known enums, no extra fields. Anything else goes to the rules parser (voice) or gets reply 47 (chat) |
| It cannot pick the shop, the user or another shop's record | The shop and the user come from the session token, never from model output. A ref must be one sent in this call's list (4.3) |
| It cannot invent an amount or a text | An amount is kept only when the rules parser finds the same number in the transcript; a text field only when it is made of the transcript's words (4.3) |
| The database checks every write again, and every save can be taken back | Foreign keys and `CHECK` constraints on every closed set; one transaction per sentence under the shop's lock; a removed update is kept and shown, never deleted; Undo and "nahi" take a save back (6.3) |
| The chat only reads | Its counts run in a `READ ONLY` transaction with a 2-second statement timeout. Its only writes are its own `chat_message` and `request_log` rows, made by code |
| Words said cannot change these rules | The transcript and the names go to the model as data inside a JSON field. A sentence that tells the model to do something else still yields only the fixed shape, and every check above still applies |

## 5. Finding the job

### 5.1 What identifies a job

| The speaker says | Example | Strength |
|---|---|---|
| Nothing, on a job page | — | Exact: that job |
| Job number | "job 141" | Exact |
| Last four digits of a plate | "1234 wali Swift" | Strong |
| Customer, with or without a place | "Sector 12 wale Sharma ji" | Strong among active jobs |
| Vehicle or machine | "Swift" | Medium |

A spoken name beats the open page, unless it names the open page's own customer or vehicle.

### 5.2 Active jobs

In a shop, a name finds a job only while it is active: not completed, or completed in the last 48 hours, so "1500 liye" said after "complete" still lands on it. By name, older jobs only answer history questions. A job page, a job number or a tapped choice reaches a job of any age; the lock still applies.

### 5.3 Order

```mermaid
flowchart TD
  A[Sentence understood] --> B{Tapped choice, or a shop job page with nothing named?}
  B -- yes --> J[That job]
  B -- no --> C{Job number said?}
  C -- yes --> J
  C -- no --> D{One entry fits?}
  D -- yes --> P{Is it the entry of the open job page?}
  P -- yes --> J
  P -- no --> E[Active job of that entry, or the customer on a solo account]
  D -- no --> F{Two or three fit?}
  F -- yes --> G{Is the job of the open page one of them?}
  G -- yes --> J
  G -- no --> H[Several fit]
  F -- no --> I{Was anything named?}
  I -- yes --> K[Nothing fits]
  I -- no --> L{P1 item 1: a job this user touched in the last 2 minutes?}
  L -- yes --> J
  L -- no --> M[Nothing found]
```

- Of an entry's active jobs, a not-completed one comes first; of two, the newest.
- "Touched" means this user saved a change on the job or got a history answer for it. The 2-minute rule is never used for `update_job` on a solo account.

### 5.4 What happens next

| Result | `update_job`, shop | `update_job`, solo | `new_job` (P1) | `ask_history` |
|---|---|---|---|---|
| An active job | Add the update | — | If that job is not completed, ask question 27. Yes stores the complaint as a finding. Otherwise create, with Repeat | 6.5 |
| Known, no active job | Ask question 25 | Save a finished job under the customer | Create; Repeat if it has earlier jobs | 6.5 |
| Several fit | Ask question 28, up to three choices | Ask which customer, by place | Ask question 28 | List the matches |
| Named, nothing fits | Ask question 26. Yes creates the customer, vehicle and job with this update | Create the customer and save the finished job | Create the customer, vehicle and job | Reply 10 |
| Nothing named, nothing found | Ask question 28, offering the shop's three most recently active jobs | Save a finished job with no customer | Reply 29 | Reply 11 |

**P0 asks no questions and skips the 2-minute rule.** Several fit: reply 12 with the matches listed; the speaker opens one and says it again. No active job, or nothing fits, in a shop: reply 13. Nothing named and no job page: reply 14. Nothing is saved in these cases. The questions and the 2-minute rule arrive with P1 item 1.

**A tapped choice needs no memory.** It sends the original sentence again with the chosen job fixed (`source: "choice"` and `job_id`), or with `create: true` for "Naya job banaoon?". Only a spoken answer needs the open question (6.4).

**A job made by `create: true` from an update** has no complaint, is assigned to the speaker, gets Repeat by the usual rule, and takes its status and total from the update. The reply is "Naya job {n}." followed by reply 1.

**The solo rule (changed 30 Nov).** In a solo account `update_job` for a customer who already has a job today is added to that job as one more update, and the read-back says so ("adding to today's job"); a job of an earlier day is never reused, and "naya job" or "alag job" still starts another. A customer with no job today, or no customer named, still gets a new job with one update, from any screen. A job the manager confirmed today is not reopened. On a job page with no customer named, the open job supplies only the customer. The status is completed unless the sentence says otherwise: `apply.ts` writes `completed` on the update itself when the sentence carries no status, and the seed does the same for Imran's jobs. The customer and the machine are both optional.

**`correct` (P1 item 2)** finds its job the same way. With nothing named and no job page, it is the job of the speaker's last change. None: reply 32.

**`confirm_jobs` (P1 item 3)** never asks which. With a name it looks only among the jobs awaiting the OK for that customer or vehicle and confirms all of them. None: "Koi job baaki nahi hai."

**A payment-only sentence** has an amount with a payment word and no finding, work or need. On an active job or on a job page it is a payment note from P0 (6.1). **With P1 item 5:** when it names an entry with no active job, it goes to that entry's newest completed job and never asks question 25; on a solo account it goes to that customer's newest job with payment pending. Until then the P0 rules above apply: reply 13 in a shop, a new job by the solo rule.

**Repeat.** A new job for a vehicle whose earlier jobs are all completed gets a Repeat flag.

### 5.5 Names

Names are stored in Latin letters, with the spoken form beside them. One helper turns Devanagari into Latin, lowercases, treats w as v and ph as f, and drops "ji" and spaces.

| Compare | Rule | Used when |
|---|---|---|
| Strict | Equal after the helper, or equal to the stored spoken form. When a place is said, it must match too | Code alone decides that a new name is an existing customer |
| Loose | Vowels dropped; one letter off for names of four letters or more | Checking the model's choice against the transcript, and reading an answer to "which one?" |

T2 shows which script the speech service returns for names, and so how much of this is needed.

## 6. State and rules

### 6.1 Job

```mermaid
stateDiagram-v2
  [*] --> new
  new --> in_progress: first update
  new --> completed
  in_progress --> waiting_parts
  waiting_parts --> in_progress
  in_progress --> completed
  waiting_parts --> completed
  completed --> in_progress: a later update says so
  completed --> confirmed: OK from the manager, P1
```

- The diagram shows the usual paths. The rule is: a job's status is the status of its newest live update that carries one. With none it is `new` before any update and `in_progress` after. Any of the three statuses may follow any other; only `confirmed` needs `completed` first.
- `confirmed` is a mark on a completed job, with who and when. Completion never waits for it. A solo job needs none. If the status stops being completed, the mark is cleared.
- **Payment note.** An amount said with a payment word and with no finding, work or need is stored with kind `payment`. It sets the job's payment and never adds to the total. Code decides this when applying (`isPaymentNote`); the model and the parser still say `charged`.
- **Total** = the newest live `total` amount, if any, plus the `charged` amounts after it; else the sum of the `charged` amounts; with no charged or total amount at all, the newest live payment amount. An `estimate` is shown and never added.
- **Payment** = the payment of the newest live update that carries one, except that a job whose received money is below its total is `partial` (28 Nov night).
- **Paid, advance, due (28 Nov night).** `paid` = the sum of the live updates that say "received" (an update with no amount settles the whole total; estimate and cost rows never count), never above `total`. `due_amount` = `total - paid`, never below zero. `advance` = what was received before the first update that marked the job completed (0 for a solo job, whose first update is already completed: a known limit). `payment` is `partial` when the newest word is "received" and `paid` < `total`. All three are written by `recomputeJob`.
- **Line items (28 Nov night).** A sentence with several priced tasks ("TV ke 1000, fans ke 500, tube light ke 200") is read as (item, amount) pairs by `readItems` in the parser, never by the model alone: the rules decide it (`rulesDecide`) when there are two or more pairs, and `check()` keeps a model's items only when their sum equals the amount and every price was said. The update owns its items (`job_item.update_id`): an undo or a deleted update drops them, because every read joins live updates only. The job total is the sum of the charged amounts, so it equals the sum of its items.
- **Lock.** Once a job is confirmed, only the manager may change it. Anyone in the shop may still add a payment note. The lock check arrives with the OK, in P1 item 3. Until then the confirmed sample jobs can be changed like any other.
- **Counts:** open = not completed. Waiting for parts = that status. Overdue = due day before today and not completed. Awaiting the OK = completed and not confirmed, in a team shop. Completed today = completed time is today. Payment pending = payment is `pending`.
- One function, `recomputeJob`, derives status, total, payment, paid, advance and completed time from the live updates. Every change calls it.

### 6.2 Updates and corrections

- An update is one sentence by one person on one job. Updates are never merged. Each stores how its job was chosen: named, page, recent, or choice.
- `correct` (P1) changes one field on the speaker's own newest live update of the target job that has that field. A manager with no such update changes the newest one. Anyone else with none gets reply 33.
- The old value goes to `change_log`, and the timeline shows "changed from ₹1500 by Raju".
- A field edited by typing on the job page (P1) is logged the same way. This is the fix for a misheard name.

### 6.3 Last change and undo

| Rule | Detail |
|---|---|
| Remembered | One last change per session: its kind (update, naya job, badlav, confirm), its job or jobs, its update, its time. Two phones logged in as one user each keep their own |
| "Hata do" or the Undo button | Removes it, once, at any time |
| "Nahi" alone | The same, when it is under 30 seconds old |
| Refused | When the job has been confirmed since (reply 18), or anyone else has added to or changed it since (reply 17). A change from another session counts as someone else's, even under the same user. A manager can still undo their own OK |
| What removing means | The update is marked deleted, with who removed it. A job made together with its first update (every solo save, and a `create: true` job) is removed with it; its kind is `update` on a solo account. A correction puts the old value back. An OK is withdrawn from every job that sentence confirmed. Customers and vehicles created with it stay |
| Still visible | A removed update shows struck through on the job page, with who removed it and when. A removed job leaves the lists and the history counts |
| Nothing to remove | Reply 16 |

### 6.4 Open question (P1 item 7)

Tapped answers need none of this. For spoken answers, one question is kept per session for 60 seconds, with the sentence that caused it. The next sentence is tried as the answer, by rules only.

| Question | Accepted spoken answers |
|---|---|
| Which? | A choice's customer, any word of its vehicle label, plate digits, job number or position (pehla, doosra, teesra); nahi, no, as the whole sentence declines it |
| "Naya job banaoon?" / "Usi mein jodoon?" | haan, ha, ji, yes / nahi, no, as the whole sentence |

"Nahi" or "no" as the whole sentence declines either kind: nothing runs, the question is closed and the reply is 30. Said to "Which?" it used to be a new sentence, and the usual "nahi" undid the save made just before it (found on 28 Nov by a reviewer, bug log row 86).

A recognised answer runs the stored sentence again exactly as a tapped choice would. A question that times out stays on screen as reply 30 until it is tapped.

### 6.5 History

| Asked about | Spoken reply | Card |
|---|---|---|
| A vehicle whose active job has an update with text | 6: the handover line, then the count of earlier visits | Every update, newest first, with author and date |
| A vehicle with earlier jobs and no such update | 7 | The same |
| A customer on a solo account | 8 | The same |
| Known, with no earlier work | 9 | Empty |
| A name that fits nothing | 10 | Empty |
| Several fit | 12 | The matching jobs |
| Nothing named and no job page | 11 | An error card |

The card's `about` gives the sheet's title: whose history it is, and how many earlier jobs or visits. Each row carries its amount and payment, for the marks.

Earlier visits are the vehicle's other live jobs, not the active one.

### 6.6 On the phone

| Matter | P0 | Later, only if its test passes |
|---|---|---|
| Start | A tap on the mic | P1 item 7: the installed shortcut opens with `?listen=1` and starts listening (T10) |
| Stop | A tap anywhere. Hard stop at 25 s with a countdown | P1 item 7: stops by itself after a pause (T10) |
| Cancel | The Undo button, or a mic tap and "hata do" or "nahi" | P1 item 7: "nahi" heard in the 5 s read-back after a reply, sent with `in_cancel_window`. Audio from that window counts only as an undo or a correction; anything else is dropped (T9) |
| Answer a question | P1 item 1: a tap on a choice | P1 item 7: a spoken answer; the mic reopening by itself (T9) |

Always, from P0:

- With a mic, the Type button beside it opens the text box. With no speech path, the text box shows in place of the mic.
- The mic shows only when a speech path exists (`speech` is `sarvam`, or browser speech passed T7) and the browser can record. `speech` is `none` with no key, and for a user over the daily cap until the next day (9). Nothing on screen says why the mic is missing. The mic permission is explained before the browser asks.
- The mic state is visible: ready, listening, thinking, speaking, error.
- The screen reacts within 0.1 s of a tap. A save shows a large tick.
- The voice speaks each reply on a phone-width screen and is silent on a wide one. Any tap stops it.
- Retry resends the same recording.

P1 polish: a vibration on save (twice for a question or an error), keeping the screen awake, and a switch for the voice.

**Script.** The app writes its own Hindi (labels, replies) in Devanagari, with English words such as job, brake pad and complete in Latin letters. Appendix A has every line. In `reply.hi` a name is written in its spoken form when it has one, so that the voice reads it well. Lists, cards and API types carry the Latin name. The speaker's words are stored and shown as they arrived: as the speech service returned them, or as typed. Reply templates live in `backend/src/say/reply.ts`, except replies 22 and 23, which live once in `shared/strings.ts`, in Hindi and English, because an app must show them with no answer from the API; `reply.ts` imports them from there. Labels are in `shared/strings.ts`; the sample lines in `shared/samples.ts`. Tests compare the English line and the card, never the Hindi wording. If the Devanagari sample lines are not passing the parser tests by Saturday midday, the README gives them in Latin letters instead, and only the replies stay in Devanagari.

### 6.7 Hisaab and chat (P1 items 10 and 11)

The specs' section 9 says what each shows. Both are for the solo owner and the manager; a technician gets 403 `not_allowed`. Code counts every number. The AI only reads a chat question.

**Numbers.** One module, `backend/src/insights/metrics.ts`, holds every definition, and both Hisaab and the chat call it. Every query goes through the shop filter, leaves out removed jobs and updates, and binds every value as a parameter. Months and days are India time.

| Measure | SQL, in words |
|---|---|
| `earned` | Sum of `job.total` for jobs with `completed_at` in the period |
| `spent` | Sum of `update.amount` where `amount_kind = 'cost'`, by `update.created_at` in the period |
| `kept` | `earned` minus `spent` |
| `pending` | Sum of `job.total` where `payment = 'pending'`, any date unless a period is asked |
| `jobs` | Count of jobs completed in the period |
| `average` | `earned` divided by `jobs`, rounded to the rupee; null with no jobs |

**Parts cost.** A new `amount_kind`, `cost`: what the technician paid for parts or material. It is stored as its own update row beside the priced update, so one sentence can carry a price and a cost. `recomputeJob` never adds it to the total. Said alone ("MCB 180 ka aaya") it is saved on the job the sentence finds, like a payment note.

**Work type.** `job.work_type` is set by `recomputeJob` from the job's complaint and its updates' finding, work and parts, using the keyword lists of `shared/workTypes.ts` (Appendix B): the first type in list order whose word appears, else `other`. No model is involved, so the no-key build groups the same way.

**Hisaab.** `GET /api/hisaab` returns the six insights in one response, with a fixed `now` in tests:

```ts
type Hisaab = {
  month: string;                                   // "2026-11"
  earned: { value: number; jobs: number; average: number | null; last_month: number };
  spent: { value: number; kept: number };
  pending: { value: number; jobs: number };
  months: { month: string; earned: number; spent: number }[];          // the last six, oldest first
  work_types: { type: string; jobs: number; value: number }[];         // this month: the top four, then "other"
  people: { kind: "customers" | "technicians"; rows: { id: number; name: string; jobs: number; value: number }[] };
};
```

**The chat.** `POST /api/ask` takes `{ client_id, text }` or audio, like `/api/say`, and returns `AskResponse`. `GET /api/ask` returns the user's last 50 messages. The chat never writes anything except its own `chat_message` rows.

```ts
type Measure = "earned" | "spent" | "kept" | "pending" | "jobs" | "average";
type GroupBy = "none" | "month" | "week" | "work_type" | "customer" | "technician" | "payment";
type PeriodAsked =
  | { kind: "named"; name: "today" | "yesterday" | "this_week" | "last_week" | "this_month" | "last_month" | "this_year" }
  | { kind: "last_n"; unit: "days" | "weeks" | "months"; n: number }
  | { kind: "month"; month: number; year: number | null }
  | { kind: "range"; from: string; to: string };
type InsightQuery = { measures: Measure[]; group_by: GroupBy; period: PeriodAsked; compare_to: PeriodAsked | null;
  filter: { customer_ref?: string; work_type?: string; technician_ref?: string; payment?: "received" | "pending" };
  limit: number | null };
type Period = { from: string; to: string; label_hi: string; label_en: string };   // dates, India time, both ends included
type InsightResult =
  | { kind: "figures"; period: Period; figures: { measure: Measure; value: number | null }[]; jobs: number }
  | { kind: "table"; period: Period; measure: Measure; rows: { label: string; jobs: number; value: number }[] }
  | { kind: "series"; period: Period; unit: "month" | "week"; measures: Measure[]; rows: { label: string; values: number[] }[] }   // one or two measures, at most 24 rows
  | { kind: "compare"; measure: Measure; now: { period: Period; value: number }; before: { period: Period; value: number } };
type AskResponse = { mode: Mode; transcript: string | null; reply: { hi: string; en: string };
  result: InsightResult | null; ms: { stt: number; nlu: number; total: number } };
```

| Step | What happens |
|---|---|
| 1. Read the question | With the model key: one model call. It gets the question, today's date in India time, the trade's work types, up to 200 of the shop's customer names with refs, the technicians with refs (manager only), and the last three queries for follow-ups. It returns `{ "kind": "insight" | "work_sentence" | "other", "query": InsightQuery | null }`. With no key: the rules of Appendix B ("Hisaab questions") |
| 2. Check | Every enum is known. Refs exist in this shop. A month is 1 to 12; a range is at most 24 months and ends no later than today; a series by week covers at most 24 weeks. `limit` is at most 10. `technician` grouping only for a manager. Anything that fails gets reply 47 |
| 3. Resolve the period | Code turns `PeriodAsked` into dates and labels. "Is mahine" runs to today |
| 4. Count | `metrics.ts`, as above, in a `READ ONLY` transaction (4.6). No text from the model reaches SQL |
| 5. Reply | Replies 40 to 50 of 4.5, from templates. Numbers come from step 4 only. Before sending, code checks that every number in the line is in the result; if one is not, the answer is reply 47 and the miss is logged |
| 6. Keep | A `chat_message` row each for the question and the answer, and a `request_log` row with `source = ask` |

**What the app draws.** Code picks `kind` from the query's shape; the model never picks a chart or writes a word the user sees. Every view shows the reply line above it and the period below it.

| Query | `kind` | The app draws |
|---|---|---|
| No grouping | `figures` | One to three number tiles (totals, counts, an average) |
| Grouped by work type, customer, technician or payment | `table` | Rows, largest first, each with a plain bar; `limit` rows, five by default |
| Grouped by month or week | `series` | A bar chart; two bars a row when two measures are asked, such as earned and spent |
| With `compare_to` | `compare` | Two tiles and the difference, up or down |

**Accuracy.** The chat answers simple questions only: totals, counts, averages and comparisons over a period, grouped at most one way. It never makes up a number, and it never says that something "is not" so. When data is missing it says so in one of three replies:

| Case | Reply |
|---|---|
| Unavailable: the question asks for something outside the measures, or fails a check | 47 |
| Absent: no records in the period, or a period wholly before the shop's first record | 49 |
| Insufficient: an average with no completed jobs, or a comparison with no records on one side | 50 |

A period that starts before the shop's first record starts on that record's day, and its label says so ("3 Sep se"), so an untracked month never shows as ₹0.

- A follow-up ("aur usse pehle wale mahine?") is read by the model with the last query; the rules parser does not read follow-ups and answers reply 47.
- `kind: "work_sentence"` gets reply 48 and saves nothing.
- On the Jobs mic, the intent `ask_hisaab` (P1 item 11) returns a card `{ kind: "open_chat"; text }`; the app opens the chat and sends that text to `/api/ask`. Before item 11 it stays reply 39.
- Speed: one model call and a few indexed queries; the target is the same 3 s with keys.

### 6.8 Around the mic (29 Nov)

A voice-first screen needs more than the reply. `backend/src/routes/assist.ts` makes four small reads from data the server already has: `/api/hints` (sentences worth saying, by screen and role), `/api/brief` (the morning line: due today, late, money pending), `/api/today` (sentences saved, jobs saved, money received, taps saved as an estimate of four a sentence, for today and the month) and `/api/jobs/:id/bill` (the bill or reminder text in both scripts, a `wa.me` link when the customer has a phone, a `upi://` link when `UPI_ID` is set and money is due). The server sends nothing to the customer; the app opens the link.

Every say reply also carries `heard` (the sentence with amounts, phone numbers and the customer's name marked as spans; built by the same number reader the rules use, in `say/receipt.ts`) and `reply_lang` (the script the speaker used). Both are computed after the sentence is understood and never change what is saved.

### 6.9 One mic for every action, receipts, quiet repair (Phases 3 and 4)

**One mic.** Every action has a sentence (sections 4.1 and the coverage matrix in `docs/architecture/coverage-matrix.md`). A question is answered in the say reply itself: a Hisaab question carries `insight` (the same chart-ready result as `/api/ask`), "kya hua?" reads the job back, "mera aaj ka kaam" lists the speaker's open jobs. "Yeh job ..." with no name and no job page means the job this session just touched in the last two minutes (the 2-minute rule), for removing, editing, scheduling and "kya hua?". The commands that a model reads badly (counts, today, status, own work, removal, edits, scheduling, decisions) are decided by the rules alone: `rulesDecide` in `say/reconcile.ts` skips the model call for them.

**Roles.** A technician may fix a misheard name or a plate, set a due day, take a job for themselves and add work; the customer's phone and place, removing a job and the accounts are the manager's or the owner's, and each refusal says "Only the manager can do this." (reply 33).

**The receipt.** Every reply carries `receipt` (status, what changed before and after, a reason code, warnings and next actions), built from the finished response by `say/receipt.ts` inside the save's transaction. Warnings today: amount unclear, two amounts, and `amount_unusual` (a bill more than five times above or a fifth below the median of the shop's other jobs of the same kind of work, at least five of them, never "other"; saved and flagged, never blocked).

**The sentence trace.** Each sentence leaves one `say_trace` row, never sent to the phone: the words heard (`heard`, and `heard_raw` uncut), the engine, the model's raw reading, the rules' reading, the checked reading, the check notes and the bank. It is deleted after 30 days.

**The bank and quiet repair.** After an update saved on one of a customer's several open jobs, the session keeps a bank: the checked sentence and the customer's other open jobs. Within 60 seconds, "nahi, doosra wala" takes the save back and says the same sentence on the next job, and "nahi, Verma ji" (a name and nothing else) says it on that customer's job. The target is checked first (a job that is gone, or closed to the speaker, leaves the first save as it was); the job the sentence came from stays in the bank; a discount or part payment is never banked, because it is worked out from the job it was said on. Both work when a model reads the sentence.

**Repair, cheapest first.** Fix it in code (the checks of 4.3, the number reader, a restated number); ask the next model provider (4.2); save what is certain and skip the rest, said on the receipt; ask a question only when the job itself is in doubt. The targeted model repair call of the plan is not built: it would spend free-tier quota after a failure, against the rule that money is never guessed.

### 6.10 A memory of each shop's words (Phase 5)

`customer.aliases` and `machine.aliases` hold up to five spellings the speech service gave that the shop then fixed ("Sharman ji" for "Sharma ji"). They are learned in the same transaction as the fix, from a typed rename and from "nahi, Verma ji", only when the old name sounds like the new (`aliasWorthKeeping` in `say/names.ts`: loose-equal, not equal, four letters or more, no digit) and is not another entry's exact name. They live on the row, so they go with it, and `mergeCustomers` unions them. `sameStrict` matches an alias as it matches the name, so the rules path, the checks and the model path (where an entry's alias counts as its name said, and each entry carries `heard_as`) find the customer. If an alias also equals another entry's name, both entries match and the existing "Which job?" question is asked. Sarvam's key terms list the names that were misheard first, once each. `GET /api/words` and `DELETE /api/words` let the owner or manager see and remove them. Design and reviews: `docs/design/designs/phase5-shop-word-memory.md`.

### 6.11 Hearing: Sarvam, Whisper, the exact words (Phase 6)

`stt.ts` calls Sarvam first. When Sarvam has no key, is switched off, fails, times out or is rate limited, Groq's Whisper (`whisper-large-v3-turbo`; `WHISPER_MODEL` overrides it) hears the audio with the same Groq key as the model, only on Groq's own endpoint, with the shop's names as its prompt. A refused key switches that engine off for ten minutes; both failing returns the first failure. A recording under 1,500 bytes is empty with no call. Whisper's made-up lines on silence ("Thank you for watching", "धन्यवाद", subtitle credits) and clips it judges silent (`no_speech_prob`) are empty. The text read by the loop is cut to 300 characters between words; the trace keeps the whole. No audio is kept. The Whisper model name is unconfirmed until it has run once with a real key.

### 6.12 Money safety

- The same payment (same customer, same amount) said again within two minutes saves nothing and asks; "phir se", "dobara", "again" or "ek aur" adds it. A tap on मिले is not guarded (it is once-only by its client id).
- A payment for a customer with several unpaid jobs goes to the job whose due is exactly the amount, else the speaker is asked "Which job?"; it is never split and never goes to the newest by guess.
- A short plate ("DL 4521") is never money; digits after the word "number" that make 8 to 12 digits and no valid mobile are never a bill; "kaam kal complete karenge" completes nothing; a number said in words after a vehicle name is money, a digit run there is a model number.

## 7. Data model

```mermaid
erDiagram
  SHOP ||--o{ USER : has
  USER ||--o{ SESSION : has
  SHOP ||--o{ CUSTOMER : has
  CUSTOMER ||--o{ MACHINE : owns
  CUSTOMER ||--o{ JOB : has
  MACHINE ||--o{ JOB : has
  JOB ||--o{ UPDATE : has
  JOB ||--o{ JOB_ITEM : lists
  UPDATE ||--o{ JOB_ITEM : owns
  USER ||--o{ UPDATE : writes
```

| Table | Columns |
|---|---|
| `shop` | id, name, kind (solo, team), trade, team_code (P1) |
| `user` | id, shop_id, name, name_spoken, phone (ten digits, unique: the login number; null for a member with no login), otp (the fixed mock OTP), role (manager, technician, solo), voice_day, voice_count (the daily cap of section 9), no_voice_cap (true for judge-kit users, set by the seed) |
| `customer` | id, shop_id, name, name_spoken, place, phone, aliases (`text[]`, up to five heard spellings, Phase 5) |
| `machine` | id, shop_id, customer_id, label, label_spoken, plate, plate_last4, aliases (`text[]`, Phase 5), details (trade fields, `jsonb`). A vehicle or an appliance |
| `job` | id, shop_id, number (unique per shop), customer_id (may be null), machine_id (may be null), complaint, due_date, assigned_to, is_repeat, status, total, payment (received, pending, partial), paid, advance, visit_time (text, not read from speech yet), work_type (P1 item 10, set by `recomputeJob`), details (trade fields, `jsonb`), created_by, created_at, completed_at, confirmed_by, confirmed_at, deleted_at, deleted_by |
| `update` | id, job_id, user_id, transcript, diagnosis, work_done, parts, needs, amount, amount_kind (charged, estimate, total, payment, cost from P1 item 10), payment, status, chosen_by, decision, decided_by, decided_at, reason, source, created_at, deleted_at, deleted_by |
| `job_item` | id, job_id, update_id, description, amount, minutes (null for now), created order. One priced task of a job, owned by the update that said it. Row-level security on, like every shop table |
| `held_save` | id, session_id, user_id, shop_id, role, client_id, token (the request claim), input, understood, response (the read-back as sent), state (held, committing, committed, cancelled), result, created_at. Read back, then save: a sentence sent with `hold=true` waits here; the state moves held to committing in one statement, so a commit runs once |
| `change_log` | id, entity (job, update, customer, machine), entity_id, field, old_value, new_value, changed_by, changed_at |
| `session` | id (random, the token), user_id, context (last change, last job touched and when, open question), created_at, last_seen_at |
| `request_log` | session_id + client_id (unique), user_id, mode, source, transcript, intent, outcome, response, ms_stt, ms_nlu, ms_total, created_at |
| `say_trace` | id, shop_id (cascade), user_id, client_id, source, heard, heard_raw, engine (sarvam, whisper), intent, outcome, model, read, checked, notes, bank (all `jsonb`), created_at. One row per sentence, never sent to the phone, deleted after 30 days (6.9) |
| `usage` | day, provider, count |
| `chat_message` | id, user_id, role (user, app), text, query (JSON), result (JSON), created_at. P1 item 11. The 50 newest per user are kept |
| `schema_version` | id (always 1), hash (sha256 of `schema.sql` as last applied), applied_at. The start-up check below |

- Indexes: `job(shop_id, completed_at)` and `update(amount_kind, created_at)` for Hisaab, `job(shop_id, status)`, `job(machine_id)`, `job(customer_id)`, `update(job_id, created_at)`, `machine(shop_id)`.
- Times are stored in UTC. Today, kal, overdue and "completed today" use Asia/Kolkata.
- `decision` (pending, approved, sent_back) is used only by cost requests (P1).
- Every query goes through one layer that filters by shop. Ids from the model must pass it too.
- Types: ids are identity integers, money is `integer`, times are `timestamptz`, `due_date` is `date`, JSON is `jsonb`. The driver returns a sum as a number, a date as `YYYY-MM-DD` and a time as ISO text ending in `Z`.
- Writes: each write runs in one transaction whose first statement is `pg_advisory_xact_lock(shop_id)`, so writes in one shop run one at a time. No transaction stays open while speech or the model is awaited. Inside the process, one shop's transactions also queue before they take a pool connection, so a busy shop cannot hold the whole pool while it waits for its lock.
- Start-up: `schema.sql` is applied only when its hash differs from `schema_version.hash`, under an advisory lock (key 4242000001) taken on a connection of its own, with `lock_timeout` 10 s; the first-start seed takes the same lock, so two servers starting together take turns. A database on another host is reached over TLS (certificate not checked) unless the URL gives `sslmode`; `localhost` and a compose service name stay plain.
- Future professions: a trade's extra fields (an AC's brand and tonnage, a vehicle's odometer) go in `job.details` and `machine.details`, checked against `shared/trades.ts`. A new profession is a new entry there and in `workTypes.ts`, not a table change. Money, status and history use only the shared columns, so Hisaab and the chat work for every trade.

## 8. API

The API is the only way in. The web app and any other app use the same calls, and no call needs a cookie. A caller gets a token from `POST /api/login` and sends `Authorization: Bearer <token>` on every other call, `GET /api/me` included. Only three calls answer with no token: `POST /api/login`, `GET /api/health` and `GET /api/passport/:token`. No call creates a user, a shop or sample data, except sign-up in P1. `CORS_ORIGINS` lists the web origins allowed to call it from a browser; a native app needs none.

| The API does | An app does |
|---|---|
| Understands the sentence, finds the job, saves, and words the reply in Hindi and English | Records the audio, or takes typed text |
| Holds every rule: totals, the lock, undo, limits | Holds no rule. It lays out screens and shows the card it is given |
| Returns `reply.hi` as text | Speaks `reply.hi` with the device's voice |
| Checks the mobile number and OTP, and keeps sessions | Shows the login screen, keeps the token and sends it on every call |

A P1 route's request and response types go into `shared/types.ts` in the same commit as the route, before any app calls it. A tap route that changes a job returns `SayResponse`, so every app shows it like a spoken change.

| Method and path | Tier | Purpose |
|---|---|---|
| `POST /api/login` | P0 | `LoginRequest`. A known mobile number with its OTP: a new session, and `LoginResponse` (`Me` with the session's `token`). Anything else: 401 `bad_login`. More than 5 tries in a minute for one number from one IP address: 429 `slow_down` (9) |
| `GET /api/me` | P0 | Needs the token. Returns `Me`. No token, or an unknown one: 401 `no_session`. Never creates anything |
| `POST /api/logout` | P0 | Ends this session. Answers 204. The token then gets 401 |
| `POST /api/say` | P0 | The voice call (3). Returns `SayResponse` |
| `POST /api/undo` | P0 | `{client_id}`. Removes this user's last change. Returns `SayResponse` with intent `undo` and a null transcript |
| `GET /api/jobs` | P0 | `{ jobs: JobSummary[] }`, deleted jobs left out. Shop: not-completed jobs first, then completed, each by latest activity. Solo: newest first |
| `GET /api/jobs/:id` | P0 | `JobDetail`, timeline newest first. The change log is added in P1 |
| `GET /api/health` | P0 | `Health`: modes and version. Needs no token. Runs `SELECT 1`, so the uptime check keeps the database active; 503 when the database fails |
| `PATCH /api/jobs/:id` | P1 | Edit a field by typing |
| `GET /api/summary` | P1 | The counts, today's line, and the jobs awaiting the OK |
| `POST /api/jobs/:id/confirm` | P1 | The OK by tap |
| `POST /api/jobs/:id/payment` | P1 | Marks a job's payment received |
| `POST /api/held/:id/commit` · `POST /api/held/:id/cancel` | Phase 1b | Read back, then save: commit or cancel a held sentence (also done by a spoken "haan" or "nahi", or by the server after 20 s) |
| `GET /api/jobs?tab=&q=` | Phase 2 | The list with tabs, counts, day groups and search |
| `GET /api/customers/:id` · `POST /api/customers/:id/merge` | P2 | The customer page; merging two customers (their spellings are kept) |
| `GET /api/hints?screen=` · `GET /api/brief` · `GET /api/today` | 29 Nov | Sentences to try, the morning line, the value strip (6.8) |
| `GET /api/jobs/:id/bill?kind=bill\|remind&lang=` | 29 Nov | The bill or reminder message with `wa.me` and `upi://` links (6.8) |
| `GET /api/words` · `DELETE /api/words?entity=&id=&alias=` | Phase 5 | The owner's list of learned spellings (6.10). 403 for a technician |
| `POST /api/updates/:id/decision` | P1 | The manager's answer to a cost request: `decision` is `approved` or `sent_back`; with `sent_back`, `reason` is `customer_refused`, `wrong_amount` or `not_needed`. The three reason labels and the two passport stamps live in `shared/strings.ts` |
| `GET /api/me/work`, `GET /api/passport/:token` | P1 | Mera kaam, with `passport_url`, the full web address of the public page; and the public passport as JSON, which needs no token. The web app shows it as a page at `/p/:token` |
| `GET /api/hisaab` | P1 item 10 | `Hisaab` (6.7). Solo and manager; a technician gets 403 `not_allowed` |
| `POST /api/ask`, `GET /api/ask` | P1 item 11 | A chat question, as text or audio, returning `AskResponse`; and the user's last 50 messages (6.7). Solo and manager only |
| `POST /api/signup`, `/api/signup/verify` | P1 item 9 | Sign-up, built last. It makes a user with a mobile number and an OTP, who then logs in with `POST /api/login` |

`POST /api/say` is always `multipart/form-data`. Fields: `client_id`; `screen` (`jobs` or `job`; from P1 item 3 also `home`); `source` (`voice`, `device_speech`, `typed`, `choice`); and either `text` or the file field `audio` (WebM with Opus from most browsers; MP4 or M4A with AAC from an iPhone's browser or a React Native app; or WAV). The server passes the file to the speech service as it is. It also takes `job_id` (on a job page, or from a tapped choice), `create` (from a tapped "naya job" choice) and, in P1, `in_cancel_window`. Every field except `audio` is text: `job_id` as digits, `create` and `in_cancel_window` as `true`. The `audio` part carries a file name with the right ending and its type: `.webm` with `audio/webm`, `.m4a` or `.mp4` with `audio/mp4`, `.wav` with `audio/wav` (to confirm in T1). Only the part before any semicolon is compared, because a browser may send `audio/webm;codecs=opus`. A type outside these three is refused with 400. `device_speech` means the words were recognised on the device, by the browser or by the phone.

```ts
// shared/types.ts
type Mode = { speech: "sarvam" | "none"; nlu: "model" | "rules"; limited: boolean };
// For this user. speech is "none" with no key and also while the user is over the daily cap, so an app
// decides the mic from speech alone. limited says the cause (a cap, not a missing key) for logs and tests; no app shows it
type Health = { mode: Mode; version: string };
type Feature = "new_job" | "correct" | "manager" | "refresh" | "money" | "cost_request" | "hands_free" | "my_work" | "signup" | "hisaab" | "chat";
// refresh is P1 item 4: open screens refresh every 5 s, so a second phone sees changes
type JobStatus = "new" | "in_progress" | "waiting_parts" | "completed";
type UserRef = { id: number; name: string; role: "manager" | "technician" | "solo"; shop_name: string };   // the header and the account menu
type Me = { user: UserRef; shop: { id: number; name: string; kind: "solo" | "team" };   // kind picks the solo or shop screens
            mode: Mode; features: Feature[] };   // features: the P1 items that are switched on
type LoginRequest = { mobile: string; otp: string };   // mobile: the server removes spaces and a leading +91 or 0, then needs ten digits
type LoginResponse = Me & { token: string };

type JobSummary = { id: number; number: number; customer: string | null; vehicle: string | null;
  plate_last4: string | null; status: JobStatus; total: number; payment: "received" | "pending" | "partial" | null;
  paid: number; advance: number; due_amount: number; visit_time: string | null;
  due: string | null; is_repeat: boolean; assignee: string | null; overdue: boolean; confirmed: boolean;
  completed_at: string | null };
type TimelineItem = { id: number; author: string; at: string; transcript: string;
  diagnosis: string | null; work_done: string | null; needs: string | null; amount: number | null;
  amount_kind: "charged" | "estimate" | "total" | "payment" | null;
  payment: "received" | "pending" | null; status: JobStatus | null;
  deleted_by: string | null; deleted_at: string | null };
type JobItem = { id: number; description: string; amount: number; minutes: number | null };   // one row of the job form's task table
type JobDetail = { job: JobSummary & { complaint: string | null }; timeline: TimelineItem[]; items: JobItem[] };

type Card =
  | { kind: "saved"; job: JobSummary; changes: { field: string; value: string | number }[]; can_undo: boolean }
  | { kind: "answer"; about: { customer: string; vehicle: string | null; place: string | null; count: number } | null;
      list: { title: string; subtitle: string; amount: number | null; payment: "received" | "pending" | null; job_id: number | null }[] }
  | { kind: "question"; choices: { title: string; subtitle: string; text: string; job_id?: number; create?: boolean }[] }
  | { kind: "done" }
  | { kind: "error"; retry: boolean }
  | { kind: "open_chat"; text: string };   // P1 item 11: the app opens the chat and sends text to /api/ask
type SayResponse = { mode: Mode; transcript: string | null; intent: string;
  reply: { hi: string; en: string } | null; card: Card | null;
  ms: { stt: number; nlu: number; total: number } };
```

`changes` lists what was written to the update, in this order and with these names: diagnosis, work_done, needs, amount, amount_kind, payment, status. `amount_kind` is `payment` for a payment note. An app shows each row as its value alone, with no field name: the three text fields as said, `amount` as ₹{value}, and `amount_kind`, `payment` and `status` through labels in `shared/strings.ts`.

`due` is a calendar date, `YYYY-MM-DD`, in India time. `at` and `completed_at` are ISO 8601 in UTC, ending in `Z`. An app shows times in India time (UTC+5:30 all year) whatever the device's zone, and finds aaj and kal by comparing `due` with today's date in India time. Late comes from `overdue`, never from the app's own comparison.

`features` comes from one constant in `backend/`. Hiding a P1 item at the freeze is one edit there, and it reaches every app.

| `card.kind` | Used for |
|---|---|
| `saved` | An update or a solo job saved, including an estimate, a payment note, a dropped amount and two amounts. The screen fetches the list again, or the open job when that is the job saved |
| `answer` | Any history reply except 11: `list` holds the updates found, newest first (title: the update's text; subtitle: author and date); empty when there is none. `about` names whose history it is, for the sheet's title: the customer, the vehicle or the place, and the number of earlier jobs or visits. Each row carries its amount and payment, for the marks. Also several fit: `list` holds the matching jobs (title "141 · Sharma ji · Swift 1234"; subtitle: status and who has it), and `about` is null. A tap opens the job. In P1, the counts |
| `question` (P1) | The questions of 5.4. A tap calls `/api/say` with `source: "choice"`, that `text`, and its `job_id` or `create` |
| `done` | Undo done. The screen fetches the list again |
| `error` | Everything that saves nothing and lists nothing: replies 11, 13, 14, 16, 17, 19 to 23 and 39; from P1 also 18, 29, 32 and 33. `retry` is true only for reply 22: the app keeps the recording and shows Retry. For every other error it drops the recording |

`reply: null` with `card: null` happens only in P1, for audio ignored in the hands-free window.

**Errors.** A sentence that is understood but saves nothing is not an error: it comes back as 200 with a reply and an `error` card. So does a failed speech call (reply 22), whose `request_log` row is deleted so that Retry runs again. Anything else that fails answers with one of these statuses and the body `{ "error": "<code>" }`.

| Status | `error` | When | What an app does |
|---|---|---|---|
| 400 | `bad_request` | A field is missing or malformed | Nothing to show. It is a bug in the app |
| 401 | `no_session` | No token, or one the server no longer knows: after logout, or after the team reseeded | Drops the token and shows the login screen |
| 401 | `bad_login` | `POST /api/login` with an unknown number or a wrong OTP. One error for both, so a number cannot be tested | Stays on the OTP step and shows the error line of Appendix A. Back returns to the number, still filled in |
| 404 | `not_found` | An id that is unknown, or belongs to another shop | Loads the list again |
| 409 | `in_progress` | The same `client_id` is still being worked on | Asks again after a second |
| 413 | `too_large` | Audio or text over the limits of section 9 | Shows the error state. The recorder's settings should make this impossible |
| 429 | `slow_down` | More than 5 login tries in a minute for one mobile number from one IP address (P0) | Shows the wait line of Appendix A on the login screen |
| 500 to 599 | `server_error`, or no JSON body | The server failed | Treats it as no network: reply 22, keeps the recording, Retry with the same `client_id` |

- Audio sent while `speech` is `none` (no key, or a cap was reached) comes back as 200 with reply 23, an `error` card and the current `mode`. The app then hides the mic.
- With no network an app cannot reach the API at all. It shows reply 22 from `shared/strings.ts` and keeps the recording for Retry. Reply 23, for a device with no microphone, is also shown by the app itself.

**What an app sets.**

| Setting | Web app | React Native app |
|---|---|---|
| The API's address | `VITE_API_URL`, set when the web app is built. Empty, the default, means its own origin | The API's address on the live link by default, with a field to change it. A build that should also reach a laptop running Docker must allow plain HTTP |
| The token | From `POST /api/login`, kept in `localStorage`. With no token stored, or after any 401 `no_session`, drop the token and show the login screen. Logout in the account menu calls `POST /api/logout` and drops the token | The same calls and the same rule, kept in the device's secure storage |
| The login screen | Two steps, both with digit keyboards: the mobile number and Aage (Next), then the OTP and Shuru karein (Start). Only the second step calls `POST /api/login`, so a wrong number shows as the one error on the OTP step. It never shows or hints at the seeded numbers or OTPs | The same |
| Layout | One phone-width column at every screen width. On a laptop it is centred, with nothing beside it | Full screen |
| `client_id` | A new random id for every sentence, reused only for that sentence's retries. A tapped choice and `POST /api/undo` are new requests and take new ids | The same |
| The recorder | Mono, about 24 kbps Opus | Mono, 16 kHz, at most 32 kbps AAC |
| Recording | Tap to start, a tap anywhere to stop, a hard stop at 25 s with a countdown. The server checks only the size | The same |
| Mic permission | Explained on the app's own screen before the browser's prompt | The same, before the system's prompt |
| The mic | Shown only while `mode.speech` is `sarvam` and the browser can record, or when browser speech passed T7. Otherwise the text box takes its place, and nothing says why | Shown only while `mode.speech` is `sarvam` and the app may record |
| The voice | `speechSynthesis`, language `hi-IN`, or `en-IN` when EN is picked, on a phone-width screen only | The phone's text-to-speech, the same languages, on every screen |
| Screens | The solo screens when `shop.kind` is `solo`, the shop screens otherwise. A P1 screen shows only when its feature is in `Me.features` | The same |
| After a change | After a `saved` or `done` card, fetch the list again, or the open job when that is the job changed. After login, fetch the list | The same |
| Refresh (P1 item 4) | `GET /api/jobs`, or the open job, every 5 s while the screen is visible | The same |
| Waiting | Give up on `POST /api/say` after 15 s and treat it as no network. On 409 ask again at most 10 times | The same |

Both apps speak the reply line of the language picked (`reply.hi`, or `reply.en` when EN is picked) for every response that has a reply, errors included, and nothing else. Any tap stops the voice. With no voice for that language on the device nothing is spoken and the reply stays on screen. The 15 s is the two time limits of section 2 plus a margin, not a measurement.

**Old apps.** The paths carry no version number. An installed app can be older than the API. So from the first React Native build installed on any phone, or the freeze on Sunday, whichever comes first, a response only gains fields: none is renamed or removed, and no new request field is required.

An example of `saved`, as the app writes it:

```json
{
  "mode": { "speech": "sarvam", "nlu": "model", "limited": false },
  "transcript": "शर्मा जी की Swift, नए brake pad लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी",
  "intent": "update_job",
  "reply": { "hi": "शर्मा जी, Swift: नए brake pad लगा दिए, 1500 रुपये, complete। Save हो गया।",
             "en": "Saved on job 141 (Sharma ji, Swift): work done, ₹1500 charged, completed." },
  "card": {
    "kind": "saved",
    "job": { "id": 25, "number": 141, "customer": "Sharma ji", "vehicle": "Swift", "plate_last4": "1234",
             "status": "completed", "total": 1500, "payment": null, "due": "2026-11-28", "is_repeat": true,
             "assignee": "Raju", "overdue": false, "confirmed": false, "completed_at": "2026-11-27T10:05:00Z" },
    "changes": [ { "field": "work_done", "value": "नए brake pad लगा दिए" }, { "field": "amount", "value": 1500 }, { "field": "amount_kind", "value": "charged" }, { "field": "status", "value": "completed" } ],
    "can_undo": true
  },
  "ms": { "stt": 900, "nlu": 500, "total": 1500 }
}
```

## 9. Users, login and sessions

The team's five users are seeded (10), each with a fixed mobile number and a fixed mock OTP, and so are four judge kits (below). **The numbers are a proposal; Wilson may change them.** The logins are kept privately by the team and are not published. None is ever shown on screen.

| User | Mobile number | OTP | Role |
|---|---|---|---|
| Imran | (seeded) | (private) | Solo electrician |
| Meena | (seeded) | (private) | Manager, Meena Service Centre |
| Raju | (seeded) | (private) | Technician |
| Salim | (seeded) | (private) | Technician |
| Deepak | (seeded) | (private) | Technician |

Each judge kit is its own copy of the sample world (10), in shops of its own, with three logins. Salim and Deepak are members there with no login.

| Kit | Imran, solo | Raju, technician | Meena, manager |
|---|---|---|---|
| Judge 1 | (private) | (private) | (private) |
| Judge 2 | (private) | (private) | (private) |
| Judge 3 | (private) | (private) | (private) |
| Judge 4 | (private) | (private) | (private) |

| Matter | Rule |
|---|---|
| First screen | The login screen, whenever the app holds no token |
| Login | `POST /api/login` with the mobile number and OTP. The number is read as ten digits after removing spaces and a leading +91 or 0. A match makes a new session and returns its token with `Me`. An unknown number and a wrong OTP get the same 401 `bad_login`. No SMS is sent: the OTP is fixed per user |
| Tries | At most 5 tries a minute per mobile number and IP address, counted in memory. The sixth answers 429 `slow_down`. One device's typos never block another device on the same number. Behind the host's proxy the address is the forwarded one (Fastify `trustProxy`) |
| Token | A random 32-byte id looked up in `session`, sent as `Authorization: Bearer`. Nothing is signed, so no secret is needed. The web app keeps it in `localStorage`; a React Native app keeps it in the device's secure storage. Before real customer data, the API also accepts the same token from an HttpOnly cookie that it sets for the web app when both are on one site. The `Authorization` header stays the contract for every other app, and no call requires the cookie |
| Without a token | Only `POST /api/login`, `GET /api/health`, the web app's files and `GET /api/passport/:token`. Every other `/api` route answers 401 `no_session`. Nothing creates a user or data without login, except sign-up (P1 item 9) |
| Logout | `POST /api/logout` deletes this session. A session otherwise lasts until a reseed |
| Several phones, several users | Each phone logs in on its own. One user may have several sessions; each keeps its own last change and open question (6.3, 6.4). Showing several users means logging in as each in turn, on one phone or several. Open screens refresh every 5 s from P1 item 4 |
| One shared database | One database holds five worlds: the team's and one per judge kit. Within a world, everyone logged in as Imran sees and changes the same data, as in a real app. Judges each have their own kit, so they never see each other's changes. A world drifts from section 10 only as its own users save |
| Reseed | `npm run seed:reset`, run by the team: `docker compose exec api npm run seed:reset` locally; for the live link, from a team laptop with the live `DATABASE_URL` (Supabase's session pooler) set in that shell, never in a file. It deletes all data, seeds every world again, and so ends every session. Run once, just before submitting, and never during judging. No route and no button in any app |
| Real people's details | None on the public link, Sunday's tests included. Testers use made-up customer names and no phone numbers |
| Size limits (P0) | Audio over 300 KB is refused with 413, or over 1 MB if T1 falls back to WAV. So is text over 300 characters. 25 seconds stays under 300 KB at up to about 90 kbps, so every recorder is set to mono at 32 kbps or less. A native recorder's default quality is usually far higher (to check), so the React Native app must set it |
| Counters (before the live link is shared) | A daily cap of 100 spoken sentences per user (a proposal), kept on the `user` row. Judge-kit users have none (`user.no_voice_cap`, set by the seed): nothing limits a judge. It is generous on purpose: the providers' daily counters below are the spending guard. Above it, that user's `mode.speech` is `none` until the next day in India time: the mic hides and typing still works. The cap is per user, so every phone logged in as Imran shares it. One global daily counter per provider, sized from the key's balance. Judge-kit sentences do not count toward it, so other users cannot use it up and hide a judge's mic; the key's balance is the only limit on judges; when the speech counter is reached the mic hides for everyone, and when the model's is reached the rules parser answers, until the next day. In every case `mode.limited` is true and nothing on screen says so |
| New users and shops | Made by sign-up (P1 item 9). Never deleted, except by a reseed |

## 10. Sample world

The seed runs once, by itself, when the server starts on an empty database, and again only through `npm run seed:reset` (9). Dates are relative to the day the seed runs, so "today", "tomorrow", the overdue jobs and the 48 hours of 5.2 drift as days pass. The team reseeds just before submitting. A reseed during judging would wipe what judges did and log them out. Every name is made up. Each customer, vehicle and member is seeded in Latin and Devanagari spellings. `seed.ts` builds the world below with one function and runs it five times, each time in shops of its own: once for the team and once per judge kit. The users get the mobile numbers and OTPs of section 9; in a judge kit, Salim and Deepak have no login.

**Imran, electrician (solo).** About 90 finished jobs over six months, so Hisaab has six months to show (P1 item 10). The newest twelve, over eight weeks, are the ones the sample lines use, two of them with payment pending. The older ones come from a fixed list in `seed.ts` with a fixed random seed: made-up customers and Gupta ji (never Sharma or Verma), every work type, three to five jobs a week, and a parts cost on about half, at 10 to 35% of the price. Sharma ji (Sector 12) has two, the last "pankhe ka regulator badla". Gupta ji (dukaan) has one. The other nine belong to Mehta ji, Yadav ji, Bose ji, Nair ji and Rao ji. His customers have no machines, and no two share a name.

**Meena Service Centre, vehicles (team).** Meena is the manager; Raju, Salim and Deepak are technicians. Job cards 117 to 141:

| Jobs | Customer, vehicle (plate ends) | Status | With | Due | Notes |
|---|---|---|---|---|---|
| 141 | Sharma ji, Swift (1234) | new | Raju | tomorrow | Complaint "brake se awaaz aa rahi hai". No updates yet |
| 140 | Sharma ji, WagonR (4321) | in progress | Salim | today | So "Sharma ji ki gaadi" fits two |
| 139 | Khan sahab, Splendor (2468) | waiting for parts | Deepak | yesterday | Overdue. Need "chain set", estimate ₹1,800 |
| 138 | Iyer ji, i20 (7788) | waiting for parts | Raju | tomorrow | Need "battery", estimate ₹4,500 |
| 137 | Joshi ji, Pulsar (9090) | waiting for parts | Salim | day after | |
| 136 | Patel ji, Alto (3141) | in progress | Deepak | two days ago | Overdue |
| 135 | Singh ji, Bolero (5566) | in progress | Raju | today | |
| 133, 134 | Dubey ji, Dzire (6021); Thomas ji, Access (8810) | completed today | Salim, Deepak | today | Awaiting the OK. One charged amount each |
| 117 to 132 | sixteen jobs | completed, confirmed | | | Sharma ji's Swift twice, the last "clutch plate badli". Verma ji's Activa (5678) once, so it is saved with no open job and the new-job line makes job 142 |

On the day of the seed: 7 open, 3 waiting for parts, 2 overdue, 2 awaiting the OK.

Seed rules:

1. Every seeded job except 141 has at least one update by the person it is with, and the newest carries the status in the table. 139 and 138 carry the need and estimate shown.
2. Jobs 117 to 132 were completed between 3 and 56 days before the seed runs. The thirteen not named here use made-up customers from a fixed list in `seed.ts`, one update each.
3. Sharma appears only on jobs 140 and 141, the two earlier Swift jobs, and once among Imran's customers. Within a world, no customer name is shared between the two shops except Sharma ji. Every world holds the same names.
4. The seed runs `recomputeJob` on every job. A seed test asserts the statuses in the table and the four counts in every world.
5. The seed never runs on a database that has data. A restart keeps everything.
6. The shop also gets jobs 61 to 116, completed and confirmed two to six months before the seed, spread over the three technicians, with parts costs on most, from the same fixed list (never Sharma or Verma, never the Swift). So Hisaab and the chat have months to count, and the four counts and the history replies stay as above.
7. The Hisaab test runs the seed with a fixed `now` and pins every figure of `GET /api/hisaab` for Imran and Meena.

The sample lines that run on this data are in the specs, section 12.

## 11. Speed

Targets run **from the tap that stops the recording to the reply on screen**. They are targets; nothing has been measured.

| Path | Target |
|---|---|
| Fast rules: undo, history with nothing named, and in P1 counts and the OK | about 1.3 s by voice; at once when typed or tapped |
| Updates, new jobs, corrections, named history | about 2 to 2.5 s |
| Worst case | Speech is cut at 6 s and the model at 4 s; then the rules parser answers |

The time is in the two network calls, not in the database: an in-process file database answers in well under a millisecond at this size (an estimate).

| Lever | Detail |
|---|---|
| Skip the model when rules are sure | Step 5 of section 3 |
| One model call does everything | Intent, fields and which entry |
| Keep that call small | Short prompt, at most 40 entries, strict JSON, low output limit, the fastest model that passes T5 |
| No model in the reply | Templates, spoken by the phone's own voice: no extra call, no audio download |
| Connections stay open | Keep-alive to both providers |
| Small audio | Opus, mono, about 24 kbps: roughly 30 KB for 10 seconds. The upload starts at the stop tap |
| Server near the providers | Mumbai: AWS `ap-south-1` and Supabase `ap-south-1` |
| Show progress at once | The thinking state within 0.1 s of the tap, then the transcript and card, then the voice |
| Measure | `request_log` timings. The deck quotes the median for `source = voice` only, labelled as server time, with the count, plus one stopwatch figure from the video |

## 12. Docker, CI, hosting, keys

| Matter | Rule |
|---|---|
| Start | `docker compose up` on a fresh clone, with no keys and no uncommitted file, starts two services, `api` and `db` (Postgres 17, data on a named volume, its port bound to localhost only, on 5442, since 5432 and 5433 are often taken by other Postgres servers), and shows the login screen on port 8080. Imran's seeded login (kept privately) opens his Jobs screen |
| Keys | All optional in compose (`${SARVAM_API_KEY:-}`, `${ANTHROPIC_API_KEY:-}`, `${LLM_API_KEY:-}`, `${GEMINI_API_KEY:-}`). `DATABASE_URL` defaults to compose's `db`; on AWS it is Supabase's session pooler connection string (IPv4, port 5432), kept in AWS Secrets Manager with the other keys. API clients are created per request, never at start. `LIVE_URL` is not a secret: its value is committed in `docker-compose.yml`. It builds `passport_url` (P1 item 8) and nothing else. `CORS_ORIGINS` is empty by default. `LIVE_URL` is the web app's address; while the API container serves the web files it is also the API's address |
| Image | Debian-slim Node image, not Alpine. Dependencies and the web app are installed and built inside the image, and the API serves the built files from `WEB_DIR` (leave it empty to run the API alone). `WEB_DIR` is set in the Dockerfile to the folder the web build was copied to. With it set, a GET outside `/api` returns the matching file, or `index.html` when there is none. Everything under `/api` is the API only: an unknown path there answers 404 `not_found` as JSON; `.dockerignore` excludes `node_modules`. The database driver is plain JavaScript, so the image needs no compiler |
| Server | Listens on `0.0.0.0`. The seed needs no manual step: it runs by itself on an empty database (10) |
| Reseed | Team only: `docker compose exec api npm run seed:reset` locally; for the live link, `npm run seed:reset` from a team laptop with the live `DATABASE_URL` in the shell. It wipes all data and ends every session (9) |
| CI | On every push: `docker compose up`; fetch `/` and check that it answers 200 with HTML, and that the first script the page names also answers 200; check that `GET /api/me` with no token answers 401; call `POST /api/login` with Imran's number and OTP, then `/api/jobs` with the token it returned, and find "Sharma". Then the automated tests (14) |
| Secrets | Never in the repo or in any app. `.env.example` only. Keys live in the host's settings |
| Spending | A cap at each provider from the day the key is made, the counters in section 9, and a look at the balance every morning |
| Hosting | AWS in Mumbai (`ap-south-1`): Amazon ECS Express Mode, deployed from a team laptop with `npm run deploy:aws -- all` (`infra/aws/`): one Fargate task behind a managed load balancer, always running (`minTaskCount` and `maxTaskCount` 1), so no judge waits for a cold start, and login tries are counted in memory. Express Mode gives HTTPS on its own address. The team's AWS credits pay for it; set a budget alert on day one. Keys and `DATABASE_URL` live in AWS Secrets Manager, one secret each, read when a task starts. Supabase's Postgres in Mumbai (`ap-south-1`) holds the data: always on, paused only after a week with no activity. Setup: `docs/architecture/infra-setup.md` and `infra/aws/README.md` |
| Cold start | One ECS task stays running and Supabase does not sleep, so no request waits for a wake-up. Measure the first request on the live link anyway |
| The database | On Supabase. Take a `pg_dump` before a risky change; a reseed rebuilds the sample data. Every table has row-level security on with no policies: the app's role owns the tables and is unaffected, and Supabase's web API sees nothing. Avoid table changes once Sunday's tests have begun: a table change needs a reseed, which wipes everything testers and judges did |
| Uptime | An outside check (UptimeRobot's free plan) calls `/api/health` every 5 minutes until the finale. `/api/health` runs `SELECT 1`, so the check also keeps Supabase active |

## 13. Build order

P0 and the P1 order are defined in the specs, section 13. This is how P0 is reached. Hours are rough estimates, not measurements.

| # | Step | When | Done when | Hours |
|---|---|---|---|---|
| 0 | Name one owner each for the repo and submission, the deck, and the user tests. Create the keys with caps. Check email and Discord for a rubric or a Docker template. Book Sunday's testers | Fri evening | | 2 |
| 1 | Skeleton: the Core lane, login, and the read-only screens of the Start tonight table | Fri night | A fresh clone with no keys shows the login screen; Imran's number and OTP open his jobs; a wrong OTP shows the error; CI is green | 15 |
| 2 | Voice spike and the 20-sentence script, beside steps 1 and 3 | Fri night, Sat morning | T1 to T6 each have a yes or a written fallback, by Saturday midday | 5 |
| 3 | The loop by typing, solo first: number words, the rules parser and its tests, fast rules, `/api/say` with text, the solo rule, customer history, the reply sheet with the phone's voice, Undo, the bottom bar (mic, Type button, text box), the account menu with the हिं · EN switch | Fri night, Sat morning | Logged in as Imran, his two lines, typed in Devanagari and in Latin letters, and "Hata do" after the work line, pass on a freshly seeded database with no keys | 15 |
| 4 | The shop path by typing: finding the job (page, number, plate, one match by name), statuses, totals with estimates, vehicle history, the matches list | Sat afternoon | Raju's three lines pass with no keys | 8 |
| 5a | Voice with the rules parser: the recorder with tap to stop, Sarvam with key terms, the time limit and Retry, mic states, the permission screen | Sat afternoon | By voice on a phone on the live link, each P0 line lands on the right job or customer with the right amount, kind, status and payment. History gives the right count and author. "Hata do" removes the last save. Reply wording is not compared | 8 |
| 5b | The model: the adapter, the reference list, the checks of 4.3, the fallbacks | Sat evening | The same, with the model understanding. The 20 sentences pass T5 | 8 |
| 5c | Gate work: the workflow tests of section 14, a backup video take, the deck's four topics as text | Sat evening | | 3 |
| | **Gate, Saturday 9 pm:** P0 passes both ways | | | |
| 6 | Counters (9). Then P1 items in the specs' order, each behind its check. Item 10, Hisaab, comes after item 3 and is about 5 hours: parts cost in the parser and the model, work types, `metrics.ts`, `/api/hisaab`, the screen. Item 11, the chat, comes after item 6 and is about 10 hours: the ask model call and its checks, the no-key rules, `/api/ask`, the chat screen | Sunday | | |
| 7 | Technician test with whatever works; film it | Sunday midday | Notes on three questions: which labels they could not read, any save filed under the wrong job, and recognition beside a running engine (T8). Testers work unaided | |
| | **Freeze, Sunday 9 pm:** anything not working is hidden | | | |
| 8 | No new features. Final video, deck, README, every link opened signed out. Submit by 6 pm and confirm the dashboard shows the right commit | Monday | | |

These rough figures add up to about 64 hours. Three people working Friday evening and all of Saturday have about 50. A coding tool will shorten some steps, but the plan does not count on it. So the cuts are decided now, not at 8 pm on Saturday:

| If behind at 7 pm on Saturday | Moves to Sunday morning | P0 work then left in the gate, of about 64 hours |
|---|---|---|
| First cut | 5b, the model. Voice is then understood by the rules parser | about 56 hours |
| Second cut | Step 4, the shop path. The gate is taken on Imran's lines | about 48 hours |

**The gate never goes below this:** a fresh clone passes Imran's lines with no keys, and the same lines pass by voice on the live link.

**React Native.** The team decides after the gate. It needs no backend change: the same token, the same calls, and M4A audio (T1). Its own work is recording, speaking the reply and the screens.

## 14. Tests

| Kind | What |
|---|---|
| Fresh clone | Section 12 |
| Seed | The statuses of the table in section 10 and the four counts, in each of the five worlds. A second start on the same database does not seed again |
| Login | Each seeded number (the team's five and the kits' twelve) with its OTP gets a token and the right `Me`; "90000 00001", "9000000001" and "+91 9000000001" are the same number. A wrong OTP and an unknown number both get 401 `bad_login`. The sixth try in a minute for one number from one address gets 429 `slow_down`; a try from another address is still checked. `GET /api/me` with no token gets 401 and creates no row. After `POST /api/logout` the token gets 401. Two sessions of Imran: an undo on one does not remove the other's change |
| Rules parser | Every sample line in both scripts; the number table in both scripts; "kaam complete nahi hua"; one "ke liye" sentence; one "de diye" sentence; "job 139, chain set order kar diya"; one sentence with no commas; one sentence with two amounts ("Sharma ji ki Swift, 500 liye, 200 baaki"); "paune do sau rupaye" is 175; "parts nahi mile" sets no payment; "naye brake pad laga diye" said on a job page is an update; "Joshi ji ki Pulsar 150 ki chain tight ki, do sau rupaye liye" keeps 200; "Iyer ji ki i20, brake check kiye, sab theek hai" is an update |
| Workflows | The specs' sample lines as typed requests against a freshly seeded PGlite database of the test's own (never the Docker volume or the live database), sent straight to the API after `POST /api/login` as the speaker, as a second app would: in order, and the lines that name a customer out of order. They compare the English line and the card |
| Money | "1500 ka kharcha hai", then "1500 rupaye, gaadi de di": the total is ₹1,500. Then "1500 rupaye liye": the total is still ₹1,500 and payment is received. On a new job, "1500 rupaye liye" and then "1500 rupaye, gaadi de di": the total is ₹1,500 |
| Undo | A solo save and then "hata do": the job is gone and the history count is back to 2 |
| Once only | The same `client_id` twice saves once |
| Isolation | A user of one shop cannot read or change another shop's job, including across judge kits and the team's world. Hisaab and the chat count only the caller's shop |
| Postgres types and writes | A sum comes back as a number, a due date as `YYYY-MM-DD`, a time as ISO text ending in `Z`. Two sentences for one shop sent at once both save, one after the other, and each job's total is right. A trade field outside `shared/trades.ts` is refused |
| Hisaab (P1 item 10) | On a small fixture, each of the six insights equals a hand count. A parts cost never changes a total and never counts as earned. "Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye" adds ₹450 to earned and ₹180 to spent. Work types follow Appendix B. A technician gets 403 |
| Chat (P1 item 11) | The no-key rules read the plain forms of Appendix B. A query with an unknown enum, a ref from another shop, a future range or a range over 24 months gets reply 47. Every chat answer equals `metrics.ts` for the same query, and so Hisaab's figure. Each query shape gets its `kind`. Every number in a reply is in its result. A period wholly before the shop's first record gets reply 49; one that starts before it is labelled from that day; a comparison with an empty side and an average with no jobs get reply 50. No chat template, in either language, contains "is not", "isn't", "nahi hai" or "नहीं है". A follow-up reuses the last query. No table but `chat_message` and `request_log` changes. A work sentence gets reply 48 |
| Model limits (4.6) | A fake model returns hostile output: a ref from another shop, a `shop_id` field, SQL text in `work_done`, an amount that was not said, an unknown intent. No row of another shop changes, the amount is dropped with reply 4, and the saved update holds only the transcript's words. The same output on `/api/ask` gets reply 47 and changes no table but `chat_message` and `request_log` |
| Daily cap | A user over the cap gets `speech: "none"` and `limited: true`, typed sentences still save, and another user keeps the mic. A judge-kit user is never capped |
| Golden set (Phase 8) | `say/golden.ts`: 124 sentences of five trades in three scripts, read by the rules in every `npm run check`, with a ratchet against `golden.baseline.json` (`docs/engineering/golden-set.md`) |
| Coverage matrix (Phase 7) | `routes/matrix.test.ts`: every action for each role that has it, in each script it is said in; 70 cells (`docs/architecture/coverage-matrix.md`) |
| Model test set | About 20 real sentences with the expected output, used to pick the model and to catch prompt changes |

## 15. Test first on a real Android phone

| # | Test | Pass | If it fails |
|---|---|---|---|
| T1 | Sarvam accepts the recording as sent: WebM with Opus from the Android browser, and one M4A file (AAC, mono, 16 kHz) made with the same phone's recorder app and uploaded through the spike page, whether or not the React Native app goes ahead | A transcript comes back for each. The same clips in `codemix` and `translit` mode: keep the mode whose lines the rules parser reads right more often | Record 16 kHz mono WAV in the app whose format failed |
| T2 | Five real sentences: which script, digits or number words, commas or none | Written down | The parser already takes both; with no commas the sentence is one clause |
| T3 | The phone's Hindi voice reads the Devanagari reply lines | A listener repeats the amount correctly | Voice off by default; consider Sarvam's voice |
| T4 | The key-terms and language-hint settings exist and help | Names right in 5 of 5 | Drop the setting |
| T5 | Each candidate model (Groq's `openai/gpt-oss-20b` and `openai/gpt-oss-120b`, Sarvam's `sarvam-105b-conversations`) on 20 real, messy sentences, timed from the server. Count how often each check in 4.3 fires | No wrong job saved and every amount right; asking is fine | Try the next larger model |
| T6 | Timings on mobile data | Median within 3 s of the stop tap | Accept slower replies; do not rewrite |
| T7 | The browser's own speech recognition on `http://localhost` in the Docker build | A Hindi sentence is transcribed | The text box only, which is all the README promises |
| T8 | Ten sentences beside a running engine | 8 of 10 saved to the right job with the right amount. Count any update saved to the wrong job | Say so in the deck; hold the phone closer |
| T9 | P1: listening straight after the app speaks, alone and with a second person talking | No false undo in 10 replies | No "nahi" window and no mic reopening |
| T10 | P1: the installed shortcut opens listening with no tap; stop on silence in noise | 5 of 5 | Each stays off |
| T11 | The phone's font shows Devanagari clearly; the screen stays awake; a recording from an iPhone's browser, sent to Sarvam | Noted | Say what was tested |

## 16. Edge cases

| Case | Behaviour |
|---|---|
| Two people update one job at once | Both updates are kept; the status follows the later one |
| The same sentence arrives twice | Section 3, step 2 |
| One sentence holds an update and a question | The first intent wins |
| A technician names a confirmed job (from P1 item 3) | Reply 18, unless it is a payment note |
| An amount said twice, once as an estimate | Counted once (6.1) |
| A payment said after the price | A payment note; the total does not change (6.1) |
| Part payment ("500 liye, 200 baaki") | Read as a bill and a payment (28 Nov): "500 liye, 200 baaki" is a bill of 700 (`Understood.paid_now` = 500; a payment row is saved beside the update); two payments in one sentence keep the first and add reply 5. A payment said on its own is kept: "500 advance mila" on a ₹1700 job gives paid 500, due 1200, payment `partial` |
| A typed sentence the rules parser cannot read | Nothing is saved; reply 19 |
| Opened by IP address or plain HTTP from another machine | No microphone there: reply 23, and the text box |
| A reviewer has no microphone or no Hindi | They type the README's sample lines and pick EN with the हिं · EN switch |
| A provider's quota runs out | Speech: the mic hides for everyone. Model: the rules parser answers. No notice; typing completes the sample flows |
| A user passes the daily voice cap | That user's mic hides until the next day in India time; typing still works; other users keep theirs. Judge-kit users have no cap |
| The phone has no Hindi voice | The reply is on screen |
| Two people on one login (two judges on one kit, or anyone on the team's logins) | They share that world's data, as in a real shop, and on the team's logins that user's voice cap (judge kits have none). Each undo removes only that phone's last change; reply 17 if another phone changed the job since (6.3) |
| Five wrong logins in a minute for one number | 429 for a minute, for that number from that address only |
| A token from before a reseed or a logout | 401 `no_session`; the app shows the login screen |
| Opened on a laptop | The same phone-width column, centred, nothing beside it. The voice is silent on a wide screen, so the reply sheet, with its line, is all a laptop user gets |
| More than 40 vehicles in a shop | Only the 40 most recently active go to the model; others are reached by job number or from their page |
| Two customers with one name | Told apart by place or vehicle; a new name never merges unless equal (5.5). A known limit |
| Midnight | Day logic uses India time |

## Appendix A: the app's Hindi in Devanagari

Written and proofread by language models only, not yet by a person. One Hindi reader on the team should read it once before it goes into the strings files.

### Replies, by the numbers of 4.5

| # | Devanagari |
|---|---|
| 1 | "{customer}, {vehicle}: {what}, {money}, {status}। Save हो गया।" For a job made from an update, "नया job {n}।" goes in front |
| 1, 2 | `{money}`: "{amount} रुपये" / "खर्चा {amount} रुपये" / "total {amount} रुपये", with "मिले" or "बाकी". With a payment and no amount: "पैसे मिले" / "पैसे बाकी". `{status}`: "नया" / "काम चालू" / "parts का wait" / "complete" |
| 2 | "{customer}: {what}, {money}। Save हो गया।" With no customer: "काम: …" |
| 3 | "Total {total} रुपये।" |
| 4 | "Amount समझ नहीं आया, दोबारा बोलिए।" |
| 5 | "दो amount सुने, {first} रखा।" |
| 6 | "{author} ने बताया: {text}। Status: {status}।" Then "पहले {k} बार आई थी।" |
| 7 | "{k} बार आई थी, पिछली बार {work}।" |
| 8 | "{k} बार गए थे, पिछली बार {work}।" |
| 9 | "पहली बार है, कोई पुराना काम नहीं मिला।" |
| 10 | "इस नाम का कोई काम नहीं मिला।" |
| 11 | "किसका? नाम बोलिए।" |
| 12 | "{n} job मिले। Job खोलकर बोलिए।" |
| 13 | "इस नाम का खुला job नहीं मिला।" |
| 14 | "कौन सा job? Job खोलकर बोलिए, या नाम बोलिए।" |
| 15 | "{customer}: {change} हटा दिया।" `{change}`: "update" / "नया job" / "बदलाव" |
| 16 | "हटाने को कुछ नहीं है।" |
| 17 | "{customer} के job में बाद में बदलाव हुआ है, नया update बोलिए।" |
| 18 | "यह job बंद है, manager से कहिए।" |
| 19 | "समझ नहीं आया, दोबारा बोलिए।" |
| 20 | "आवाज़ नहीं आई, phone मुँह के पास लाकर बोलिए।" |
| 21 | "यह अभी नहीं आता।" |
| 22 | "Network नहीं है।" |
| 23 | "Mic यहाँ नहीं चलेगा, लिखिए।" |
| 24 | "{customer} का नया job बन गया, number {n}।" |
| 25 | "{customer} की {vehicle} का खुला job नहीं है। नया job बनाऊँ?" |
| 26 | "{customer_said} की {vehicle_said} नहीं मिली। नया job बनाऊँ?" |
| 27 | "{customer} की {vehicle} का job पहले से खुला है। उसी में जोड़ूँ?" |
| 28 | "कौन सा job?" |
| 29 | "Customer या गाड़ी का नाम बोलिए।" |
| 30 | "Save नहीं हुआ: {transcript}" |
| 31 | "{customer}, {vehicle}: amount {old} से {new} कर दिया।" |
| 32 | "बदलने को कुछ नहीं है।" |
| 33 | "यह सिर्फ़ manager कर सकते हैं।" |
| 34 | "{n} job parts के wait में हैं।" / "{n} job open हैं।" / "{n} job late हैं।" / "{n} job OK के लिए बाकी हैं।" For one, each ends "है।" For none: "कोई job नहीं है।" |
| 35 | "{n} job का पैसा बाकी है, कुल {sum} रुपये।" |
| 36 | "{open} job open, {waiting} parts के wait में, {done} आज complete।" |
| 37 | "{n} job confirm हो गए।" (for one: "1 job confirm हो गया।") / "कोई job बाकी नहीं है।" |
| 38 | "{n} job का confirm हटा दिया।" |
| 39 | "इसका जवाब अभी नहीं है।" |
| 1, 2 (P1 item 10) | A parts cost adds "सामान {cost} रुपये" after `{money}` |
| 40 | "{period} में ₹{earned} की कमाई, {n} job।" With spending: "सामान पर ₹{spent} खर्च, ₹{kept} बचे।" |
| 41 | "{period} में सामान पर ₹{spent} खर्च, {n} job में।" |
| 42 | "₹{pending} बाकी है, {n} job का।" |
| 43 | "{period} में {top} से सबसे ज़्यादा: ₹{value}, {n} job।" |
| 44 | "पिछले {k} {महीने / हफ़्ते} का हिसाब।" |
| 45 | "{period} में ₹{now}, {before_period} में ₹{before}। ₹{diff} {ज़्यादा / कम}।" |
| 46 | "{period} में {n} job।" / "{period} में एक job का औसत ₹{avg}।" |
| 47 | "यह जानकारी अभी अनुपलब्ध है। ऐसे पूछिए: पिछले महीने कितना कमाया?" |
| 48 | "यहाँ हिसाब पूछिए। काम लिखने के लिए Jobs पर बोलिए।" |
| 49 | "{period} में रिकॉर्ड खाली है।" |
| 50 | "{period} में {तुलना / औसत} के लिए रिकॉर्ड कम हैं।" |

### Sample lines

Used by the tests and listed in the README. No app shows them.

| Sample line, as it reads | Devanagari |
|---|---|
| Sharma ji ke yahan pehle kya kiya tha? | शर्मा जी के यहाँ पहले क्या किया था? |
| Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye. | शर्मा जी के घर MCB बार-बार trip हो रहा था, नया MCB लगाया, साढ़े चार सौ रुपये लिए। |
| Sharma ji ki Swift mein pehle kya hua tha? | शर्मा जी की Swift में पहले क्या हुआ था? |
| Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai. | शर्मा जी की Swift, आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है। |
| Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di. | शर्मा जी की Swift, नए brake pad लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी। |
| Hata do. | हटा दो। |
| Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai. | नया job, वर्मा जी की Activa, self start नहीं हो रहा, राजू को दो, कल तक देनी है। |
| Nahi, amount barah sau hai. | नहीं, amount बारह सौ है। |
| Kitne job parts ke wait mein hain? | कितने job parts के wait में हैं? |
| Sab theek hai. | सब ठीक है। |

### Labels

| Label | In the app |
|---|---|
| Undo | हटाओ |
| Send; the text box hint | भेजो; यहाँ लिखिए |
| Retry | दोबारा |
| Statuses | नया · काम चालू · parts का wait · complete |
| Due | आज · कल · late |
| Mic states | सुन रहा हूँ · समझ रहा हूँ |
| Why the mic is needed | बोलकर काम लिखने के लिए mic चालू कीजिए |
| Repeat flag | दोबारा आई |
| Amount kinds | खर्चा · total |
| Payment | मिले · बाकी |
| Login (draft) | मोबाइल नंबर · आगे · OTP डालिए · +91 … पर भेजा गया · शुरू करें · बोलिए, काम लिख जाएगा. In English: Mobile number · Next · Enter the OTP · Sent to +91 … · Start · Speak, and the work is written down |
| Login errors (draft) | "Number या OTP गलत है।" / "Wrong number or OTP." For 429: "एक मिनट रुककर फिर कोशिश कीजिए।" / "Wait a minute and try again." |
| Account menu (draft) | हिं · EN · Logout. In English: हिं · EN · Log out |
| Bottom bar (draft) | बोलिए · लिखें · "बोलिए: किसका काम, क्या किया, कितने पैसे". In English: Speak · Type · "Say who, what you did, and how much" |
| Listening (draft) | "0:18 बाकी" · "रोकने के लिए कहीं भी दबाएँ" · किसका काम · क्या किया · कितने पैसे. In English: "0:18 left" · "Tap anywhere to stop" · Who · What · How much |
| Sheets (draft) | Save हो गया · ठीक है · पिछला काम · "{k} बार" · "बोल रहा है… टैप करके रोकें". In English: Saved · OK · Past work · "{k} times" · "Speaking… tap to stop" |
| Lists and job page (draft) | आज · कल · खुले job · शिकायत · अपडेट · हटाया · कल तक · आज तक · "अभी कोई job नहीं।". In English: Today · Yesterday · Open jobs · Complaint · Updates · Removed · Due tomorrow · Due today · "No jobs yet." |
| Mic button (draft) | Mic चालू करें. In English: Allow mic |
| Hisaab (draft, P1 item 10) | हिसाब · इस महीने की कमाई · पिछला महीना · औसतन ₹{avg} एक job · सामान पर खर्च · बचा · बाकी पैसा · महीने के हिसाब से · कमाई · काम के प्रकार · इस महीने · पक्के customer · 6 महीने · किसने कितना काम किया · बाकी काम · "अभी कोई हिसाब नहीं। काम बोलिए, यहाँ दिखेगा।". In English: Accounts · Earned this month · Last month · ₹{avg} a job on average · Spent on parts · Kept · Money pending · Month by month · Earned · Work by type · This month · Regular customers · 6 months · Jobs by technician · Other work · "No accounts yet. Log work and it shows here." |
| Chat (draft, P1 item 11) | पूछिए · आपके काम का हिसाब · "पूछिए: कमाई, खर्च, बाकी, किस काम से…" · "जैसे: पिछले महीने कितना कमाया?". In English: Ask · About your work · "Ask: earned, spent, pending, which work…" · "For example: how much did I earn last month?" |
| Work types (draft, P1 item 10) | Wiring · MCB, fuse · पंखा · Geyser · Switch, socket · Inverter, battery · Light; Brake · Clutch · Battery · Chain, tyre · Engine, oil · Body · बाकी काम. In English: Wiring · MCB and fuse · Fan · Geyser and appliances · Switch and socket · Inverter and battery · Lights; Brakes · Clutch and gears · Battery and electrical · Chain and tyres · Engine and oil · Body · Other work |

## Appendix B: the parser's word lists

Every Latin entry is matched in text of either script; the Devanagari column adds forms. Before matching, Devanagari text is normalised: the nukta is dropped, and the chandrabindu and the anusvara are treated alike. Common spellings are listed; add more as T2 and the testers show them. Like Appendix A, these lists were written and proofread by language models only, so one Hindi reader should read them once.

| List | Latin | Devanagari |
|---|---|---|
| Undo | hata do, hatao, hata dijiye, undo, cancel | हटा दो, हटाओ, हटा दीजिए |
| "Nahi" alone | nahi, nahin, nhi, galat hai | नहीं, नही, गलत है |
| Correction start | nahi, nahin, nhi, galat | नहीं, नही, गलत |
| New job | naya job, new job, job banao, job bana do, job card banao | नया job, नया जॉब, न्यू जॉब, जॉब बनाओ, जॉब बना दो, job card बनाओ |
| History | history; pehle, pahle or pichhli with a question word | पहले, पिछली |
| Question words | kya, kaun, kab, kahan, kyun, kitna, kitne, kitni | क्या, कौन, कब, कहाँ, क्यों, कितना, कितने, कितनी |
| Count pairs | parts, wait / OK, confirm / late, overdue / open, khule, khula, khuli, baaki, baki | खुले, खुला, खुली, बाकी |
| Payment pending | paisa baaki, paise baaki, kiska baaki | पैसा बाकी, पैसे बाकी, किसका बाकी |
| Today | aaj kya hua | आज क्या हुआ |
| Confirm | sab theek hai, sab thik hai, wala theek hai | सब ठीक है, वाला ठीक है |
| Money words | rupaye, rupay, rupees, rs, liye, mile, mil gaye, mil gaya, baaki, total, kul, bill, advance, ka kharcha, ka kharch, ka estimate, ka andaza, ka bill, ka total | रुपये, रुपए, रूपये, लिए, लिये, मिले, मिल गए, मिल गया, बाकी, टोटल, कुल, बिल, एडवांस, का खर्चा, का खर्च, का एस्टीमेट, का अंदाज़ा, का अंदाजा, का बिल, का टोटल |
| Need words | chahiye, padega, padegi, padenge, lagega, lagegi, lagenge | चाहिए, चाहिये, पड़ेगा, पड़ेगी, पड़ेंगे, लगेगा, लगेगी, लगेंगे |
| Estimate words | the need words, and kharcha, kharch, estimate, estimated, andaza, andaja | खर्चा, खर्च, एस्टीमेट, अंदाज़ा, अंदाजा |
| Total | total, kul, bill | कुल, टोटल, बिल |
| Received | liye (not after ke), mile, mil gaye, mil gaya, le liye, le liya, de diye, received, paid | लिए, लिये, मिले, मिल गए, मिल गया, ले लिए, ले लिया, दे दिए, दे दिये |
| Pending | baaki, baki, udhaar, pending | बाकी, उधार |
| Payment context | paise, paisa, payment, advance | पैसे, पैसा, एडवांस |
| Parts cost (P1 item 10) | after an amount: ka aaya, ki aayi, ke aaye, ka laga, ki lagi, ke lage, mein laga, mein lage, ka liya, kharida, kharidi, kharide; or saamaan, maal or parts before an amount | का आया, की आई, के आए, का लगा, की लगी, के लगे, में लगा, में लगे, का लिया, खरीदा, खरीदी, खरीदे; सामान, माल |
| Work types, electrician (P1 item 10) | Wiring: wiring, taar, wire, fitting · MCB and fuse: mcb, fuse, trip, db · Fan: pankha, pankhe, fan, regulator · Geyser and appliances: geyser, heater, iron, mixer, cooler, motor · Switch and socket: switch, socket, board · Inverter and battery: inverter, battery · Lights: light, tubelight, bulb, led | तार, पंखा, पंखे, गीज़र, बत्ती |
| Work types, vehicles (P1 item 10) | Brakes: brake, pad, disc · Clutch and gears: clutch, gear · Battery and electrical: battery, self, start, light, wiring · Chain and tyres: chain, sprocket, tyre, tire, puncture · Engine and oil: engine, oil, service, tuning, filter · Body: dent, paint, body, glass | ब्रेक, क्लच, चेन, टायर, इंजन |
| Hisaab questions (P1 item 11) | Measures: kamaya, kamaai, kamai, kitna mila (earned); kharcha hua, saamaan pe, kitna laga (spent); bacha, bache (kept); baaki, udhaar (pending); kitne job (jobs); ausat, average (average). Periods: aaj, kal, is hafte, pichhle hafte, is mahine, pichhle mahine, a month's name, is saal. Groupings: har mahine, mahine ke hisaab se (month); kis kaam, kaam ke hisaab se (work type); kis customer, kiska (customer); kisne (technician) | कमाया, कमाई, खर्चा हुआ, बचा, बाकी, कितने job, औसत; आज, कल, इस हफ्ते, पिछले हफ्ते, इस महीने, पिछले महीने, इस साल; हर महीने, किस काम, किस customer, किसने |
| Completed | complete, completed, done, kaam ho gaya, kaam khatam, theek kar diya, theek kar di, theek ho gayi, thik kar diya, ban gayi, tayyar hai, taiyar hai, ready hai. Also de di or de diya, straight after gaadi or the vehicle's label | काम हो गया, काम खत्म, ठीक कर दिया, ठीक कर दी, ठीक हो गई, बन गई, तैयार है, ready है, दे दी, दे दिया, कंप्लीट |
| Waiting for parts | order kiya, order kiye, order kar diya, order kar diye, parts ka wait, parts ke wait, mangaya, mangaye, mangayi, mangwaya, mangwaye, mangwayi | order किया, order किए, order किये, order कर दिया, order कर दिए, parts का wait, parts के wait, मंगाया, मंगाए, मंगाई, मंगवाया, मंगवाए, मंगवाई, ऑर्डर |
| In progress | kaam chalu, kaam chal raha hai, dekh raha hoon, khol diya | काम चालू, काम चल रहा है, देख रहा हूँ, खोल दिया |
| Due (P1) | aaj, kal, parson, parso, shaam tak; then tak, deni hai, dena hai | आज, कल, परसों, शाम तक; then तक, देनी है, देना है |
| Assignee (P1) | ko do, ko de do | को दो, को दे दो |
| Yes or no (P1) | haan, ha, haan ji, ji haan, ji, yes / nahi, no | हाँ, हां, हाँ जी, जी हाँ, जी / नहीं |
| Position (P1) | pehla, pehli, doosra, doosri, teesra, teesri | पहला, पहली, दूसरा, दूसरी, तीसरा, तीसरी |
| Connectors | ki, ka, ke, ke ghar, ke yahan, ke liye, wali, wale, mein, ne, ko, se | की, का, के, के घर, के यहाँ, के लिए, के लिये, वाली, वाले, में, मे, ने, को, से |
| Honorifics | ji, jee, sahab, bhai | जी, साहब, भाई |
| Finding words | kharab, toota, tooti, ghis, leak, awaaz, trip, band, nahi chal | खराब, टूटा, टूटी, घिस, आवाज़, बंद, बन्द, नहीं चल, लीक, ट्रिप |
| Left-over words | hai, hain, tha, thi, the, thin, ho, hoon, gaadi, gadi, kaam | है, हैं, था, थी, थे, थीं, हो, हूँ, गाड़ी, काम |
| Number words | a written table of 1 to 99 with common spellings (pandra, unees and unis beside pandrah and unnis); sau, hazaar, hazar, hajar, lakh, lac, dedh, dhai, dhaai, saadhe, sadhe, sava, sawa, paune. Also read as numbers: 1,250 and 1,25,000 (Indian grouping), 1.5 hazaar and 2.5 lakh (a decimal with a unit), 2k, 1500rs, and parts joined by aur ("teen sau aur pachaas" is 350). "saath" is 60 only beside a rupee word or a currency mark, or beside sau, hazaar or lakh ("saath rupaye", "ek sau saath"); otherwise it is "with" ("saath hi", "ke saath") | सौ, हज़ार, लाख, डेढ़, ढाई, साढ़े, सवा, पौने; पन्द्रह beside पंद्रह; और joins the parts |
