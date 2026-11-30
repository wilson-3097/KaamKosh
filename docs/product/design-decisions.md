# Design decisions

Deviations from the agreed docs, with the reason. Newest first.

## 30 Nov: final-submission behaviour (Wilson)

- **The read-back saves itself after 5 seconds** (was 4 s). A compact card does not block the screen; **Save now** or "haan" saves at once, **Cancel** or "nahi" cancels.
- **Tooltips and help bulbs** explain each control in the app.
- **"Hata do" by voice removes the last update of a job** (said alone), as well as taking back a just-saved sentence.
- **A repeated cost for the same part amends the waiting cost request** instead of making a second one.
- **A second sentence for a customer who already has a job today is added to that job**; the read-back says so. "Naya job" or "alag job" still starts another. This replaces "every solo sentence is a new job".
- **A sentence with many amounts is read by the rules and the model together:** costs per task, the bill, what was received, what is due.
- **Early in the month, "this month" answers use the last 30 days.**
- **Technicians never see shop money:** the server refuses prices, totals and Hisaab (403).

## 28 Nov, afternoon: the voice-first plan (Wilson)

The plan is `docs/plans/2026-11-28-voice-first-accuracy.md`. Wilson decided:

- **A part payment leaves the job partly paid** ("500 liye, 200 baaki"), with what was paid and what is due (Phase 1c).
- **The same charge said again at hand-over restates the bill** and adds nothing: the same amount, completion words, no work (Phase 1c).
- **A solo payment with an amount and no known customer still makes a new job.** (30 Nov: a second sentence for a customer who already has a job *today* now goes onto that job; "naya job" starts another. See `docs/architecture/kaamkosh-system-design.md`, "The solo rule".)
- **Read back, then save.** A sentence that changes something is read aloud first; "haan" or a tap saves at once, "nahi" cancels, silence saves after 5 seconds (Phase 1b; 4 seconds at first, 10 s in one draft, 5 s since 30 Nov). This replaces "save at once, nahi undoes" of 27 Nov.
- **The exact words are kept, not the audio recording.**
- **Model accuracy is measured inside, later,** once the backend works and handles every case (Phase 8).
- **Follow the recommendations that are right:** replace a wrong model amount when the sentence holds exactly one; a count that names someone answers for that person; Groq Whisper as the speech backup without a new `mode.speech` value.

Calls made in Phase 1a, each reversible by saying so:

- **Commands are read by the rules alone, before work, and never asked of a model:** who does a job and by when (`schedule`), the manager's answer to a cost request (`decide`), removing a job and changing a place, phone or plate. Their words are never saved as work.
- **A technician can give a job only to themselves.** Giving it to someone else is the manager's.
- **A spoken answer to a cost request is final, as the tap is,** until Phase 1b holds every save for its read-back. An amount said with "manzoor" must be the request's, and "manzoor nahi" with no reason asks for one of the three reasons.
- **"theek hai, kar do" is not an approval:** a worker says it too.
- **Removing a job and changing a place, phone or plate by voice save nothing yet** and say so; Phase 3 makes them work.
- **A command is a command only when the sentence holds nothing else** (found by the independent review of 1a): a work word, a status, a payment or a second amount makes it the update it always was, so nothing the speaker said is lost to a command that saves nothing. Where one wrong reading is final (an approval), every doubt reads as the harmless side: a "nahi" anywhere beside "manzoor" is a refusal.
- **A word that is also a state code ("ka", "or", "up") is a plate only in capitals, run together or beside "number"**; every plate needs its series letters. Grouped digits are a phone number only with a phone word or a plus sign.

## 28 Nov, later: after the five-reviewer pass

Five reviewers read commit `29db6c0` (sentence to record, security, data and operations, API contract, and a keyless-rules scenario walk). Every finding they proved was fixed, with a test that failed first wherever a test can see it; the rows are 72 to 91 in [`bug-log.md`](../engineering/bug-log.md). What was decided on the way, so it can be reversed by saying so:

- **Start-up is safe to repeat and to run twice at once.** `schema.sql` is applied only when its hash differs from the one in the new table `schema_version` (the thirteenth table). Applying it takes an advisory lock on a connection of its own and gives up after 10 s of waiting for a table lock, so a start that cannot get the lock fails, instead of stalling the traffic of the task that is already serving. The seed runs under the same lock, so two tasks starting on an empty database take turns. A transaction for one shop queues in the process before it takes a pool connection (five saves for one shop used to hold the whole pool).
- **A database on another host is encrypted by default.** TLS (certificate not checked, as `sslmode=require` means in libpq) unless the URL says `sslmode` itself; `localhost` and a compose service name stay plain. Docker publishes the API on `127.0.0.1` only (`API_BIND` opens it), because the container holds the model keys.
- **The model cannot do a command on its own.** Undo, "all good" and a correction are done only when the sentence's words say so, as the rules read them; a model that returns one for another sentence is overruled. A text field that drops a "nahi" the speaker said, or is longer than the sentence, is replaced by the speaker's words.
- **"Nahi" declines any question, "Which job?" included** (design 6.4 changed): nothing is saved and nothing is undone. It used to undo the save made just before.
- **A said place is saved with a new customer**, solo and team, so two of one name can be told apart (a solo shop's next sentence finds him by it; a team shop finds people through their vehicles). The rules (no model) still cannot tell that a place is new: only a known name, or "{name} ji ke/ki/ka", is seen without a model, so on the keyless path a new place is not captured.
- **The published logins (the team's and the judge kits') have no per-number lockout.** Their OTP is public, so a lockout only helped a stranger lock a judge out. The per-address limits stay.
- **The Docker-served web app is still the mock** (the frontend has no HTTP adapter yet). That is the frontend team's first step, not a backend gap.

**Left for Wilson to decide.** None of these was changed; each is a judgment about what the product should do.
- *A charge said twice.* "Brake pad laga diye, 1500" and later, at hand-over, "gaadi de di, 1500" adds the ₹1500 twice (total 3000). Recommendation: the same amount as the newest charge, with completion words and no work text, is a restatement and adds nothing. It changes the "a charge adds" rule of design 6.1.
- *A part payment settles the job.* "500 liye, 200 baaki" marks the job paid although ₹200 is owed.
- *A solo payment line that carries an amount and names no customer the rules know is saved as a new job.* The rules cannot see an unknown name (a model names him), so "Gupta ji ne 400 diye", with no job of his, becomes a new job.
- *A count that names someone* ("Sharma ji ke kitne job?") answers with the shop's count, not his.
- *Plain English on the keyless path.* The rules read Hinglish and Devanagari best; a sentence in full English ("replaced the brake pads, fifteen hundred") is read less well.
- *Undo is per session.* A second phone of the same user cannot undo the first phone's save.
- *The sign-up OTP is given to whoever asks* (the pretend OTP of this prototype), and a second sign-up for a number replaces the first's pending OTP. Real SMS is out of scope for the hackathon.
- *The judge kits have no daily model cap* (your decision of 27 Nov), so a judge's heavy use counts against the free providers' limits.
- *Speech has one provider.* If Sarvam is down, nothing else hears the mic. Groq's Whisper would work as a second one, but `mode.speech` is `"sarvam"` or `"none"` and the frontend checks it literally, so a fallback must not add a value. Not built.
- *A wrong model amount is still dropped, not replaced*, even when the sentence holds exactly one number (the open point below).

## 28 Nov: the host is AWS, and the model has three providers (Wilson)

**Host.** Google Cloud Run became AWS: the team has an AWS account with credits and uses AWS for all its projects. The service is Amazon ECS Express Mode, because App Runner has been closed to new customers since 30 Apr 2026: one Fargate task behind a managed load balancer, HTTPS and an address included, keys in Secrets Manager, `TRUST_PROXY=true`. The deploy script and its notes are in `infra/aws/`; they are tested against a fake AWS and were not yet run against a real account.

**Model providers.** `chat()` in `backend/src/llm.ts` tries Claude, then Groq, then Gemini, each only when it has a key; `LLM_ORDER` picks and reorders them. Local runs set all three, so Claude does the work on a developer's own API credits and the others are its fallbacks. The deployed link has no Claude key and sets `LLM_ORDER=groq,gemini`.

Why: Groq's free tier throttles at about 3 sentences a minute for the whole team, so a second provider keeps judges' sentences read by a model. A provider that refuses us, is rate limited or fails is skipped for a while (10 minutes, its `Retry-After`, 15 seconds), per app, in memory.

Claude is called through the Anthropic API with the schema in the prompt and the JSON read from its text: Sonnet 5.5, Haiku 5.5 and the Opus models after 4.6 refuse a set temperature, and Opus 5.5 and Sonnet 5.5 answer a forced tool call with a 400 (Haiku 5.5, the default, takes one). One request shape that every Claude model accepts is the reason. It has only been tested against a fake.

**Rules beside the model.** Real models were run on 15 messy sentences on 28 Nov, and the rules now guard what they got wrong:
- A count, today's summary, "sab theek hai" and a Hisaab question are read by the rules alone. Both models read "Is mahine kitna kamaya?" as a count of open jobs.
- A job is opened by its words only ("naya job", "new job", "job banao", "job bana do", "job card banao"); the rules decide `new_job` against `update_job`. A real model took the Swift's brake pads for a new job.
- A fact the model left out (amount, payment, status, due day, assignee, parts cost) is filled from the rules; a text field is filled only when the model took no text at all.
- A ref the model picked is kept only when the sentence points at that one entry (the plate, or the vehicle, or a customer with one entry). A real model picked an arbitrary Sharma ji job for "Sharma ji ka pichhla kaam kya tha?".

The new-job words are an addition to Appendix B's row (system design, "New job").

**Open points found on 28 Nov, not built.** Each needs a decision or is cosmetic; none blocks the front end.
- ~~"estimate" is not an estimate word.~~ Resolved the same day (bug log row 87): `estimate`, `estimated`, `andaza`, `andaja` and the Devanagari forms are estimate words, in Appendix B and its test.
- A model amount that is not among the numbers the rules find is dropped, and the card says "Amount not understood. Say it again", even when the sentence holds exactly one number. An amount the model left empty is filled from the rules; a wrong one is not replaced (check 4.3, row 4). Seen once in about 25 real Groq calls. Replacing it when the rules find one number changes that row, so it is a decision.
- The first start seeds the sample world in one transaction, one row per statement, before the server listens. Over a 28 ms link to Supabase (a laptop) it took 109 s, which is roughly 3,900 statements at 28 ms each. Inside AWS in Mumbai it should take seconds; that is not measured. If it is slow there, batch the inserts or seed once by hand before the first deploy.
- Transactions run some reads in parallel on one client (`Promise.all` in `say/apply.ts`, `say/resolve.ts`, `routes/say.ts`, `insights/metrics.ts`). The `pg` 8 driver queues them and logs a deprecation warning; `pg` 9 will refuse them. `package-lock.json` pins 8.
- `scripts/smoke.sh` is not re-runnable after a failure part-way: the lines it saved before failing stay saved, and the next run stops at "2 earlier jobs". `docker compose down -v` resets the local database.
- Claude has only been tested against a fake: no `ANTHROPIC_API_KEY` exists yet, so local runs still use Groq then Gemini.

## 28 Nov: Gupta ji's English place stays "dukaan" (gap doc section 2, Seed)

The gap doc asks for place pairs "Shop"/"दुकान". The Hindi side is seeded (`customer.place_spoken` =
"दुकान", served as `JobDetail.job.place_hi`). The English side stays the stored `customer.place`, "dukaan".

Why: `customer.place` is also what a said place is matched against (`say/parser.ts`, `say/checks.ts`). Seeded
as "Shop", "Gupta ji dukaan wale, ..." read by the model no longer matched him, and a second Gupta ji was
made. The test "Gupta ji's place reads dukaan / दुकान ..." in `backend/src/routes/say.test.ts` guards this.

To show "Shop" on the English screens: add an English place beside the stored one (for example
`customer.place_en`, served as a new field), or match a said place against `place_spoken` as well.

## 28 Nov, night: a job is a form (line items and a money ledger)

Wilson asked that every job be stored as listed fields a form can show: where, when, a summary, each task with its price, the total, the advance, what is paid and what is pending, and that "last week's total" come back as a table or chart.

- **Line items are their own table** (`job_item`), owned by the update that said them. Why: undo, deletion and corrections already work per update, so items follow for free. The alternative, a JSON column on `job`, would need its own undo path.
- **The rules read the pairs, the model may not invent them.** Money must never be wrong. `check()` keeps a model's items only when their sum equals the amount and every price was said.
- **Paid, advance and due are derived, never typed.** `recomputeJob` writes `paid` and `advance` from the live updates, and `due_amount` is read as `total - paid`. One writer, so the job page and Hisaab cannot disagree.
- **`payment` gained `partial`.** This is Phase 1c's part-payment decision, built the small way: from the received updates, with no new update column.
- **Known limits, kept on purpose for now:** a solo job's `advance` reads 0 (its first update is already completed); editing the amount of an update that has items leaves the items as they were; `visit_time` and per-item `minutes` exist but are not read from speech.
- **Summaries.** The existing `figures | table | series | compare` results already carry what a table or chart needs, so no new result kind. Day by day gives `series`.

## 28 Nov, night: visit time is read by the rules only

`Understood.visit_time` ("HH:MM") is read from "subah 10 baje", "3:30 baje", "10 am" by the parser and carried through the model path by `withRulesFill`. The model schema was not widened: a time is a fact the rules read exactly, and a model that guesses a clock time is a wrong visit. It is saved on the job, not logged, so an undo does not clear it. A visit sentence with an unknown name and no "naya job" is still not understood: reading it as a new job made jobs with no customer.

## 28 Nov, late night: read back, then save is opt-in and preview-by-rollback

The held reply is built by running the real save inside a transaction that is rolled back, so the reply and card can never differ from what a commit saves. The app opts in with `hold=true`: the shipped frontend is unchanged until it sends it. The commit re-runs the stored understood reading (no model call). The server sweep lives in `server.ts`, not `buildApp`, so tests stay exact (`sweepHeld` is tested directly).

## 28 Nov, late night: the receipt is derived from the response

`say/receipt.ts` builds the receipt from the finished `SayResponse` (card, reply, intent), inside the same transaction so the job's items are current, and the reason code from the closed set of failure replies. No reply path can skip it: `execute`, the plain failures of the route, the spoken cancel and the held reply all pass through it. A held reply's receipt is the same facts with `commit` and `cancel` as the first next actions.

## 29 Nov: backend follows the design critique

Wilson accepted the product-designer critique (docs/product/design-critique-2026-11-28.md); the design will be redrawn later, so the backend supports it first. Added: hints, brief, today strip, bill/remind message, `heard` spans, `reply_lang`. Decisions: taps saved is an estimate (four a sentence), labelled as such; the server never sends a WhatsApp message, it returns a link for the app to open; the UPI id is server config (`UPI_ID`), not stored per shop; reply language follows the script of the sentence (Devanagari means hi, otherwise en). Already built before the critique: held read-back, receipt with next actions, line items, advance and part payment, Indian grouping, idempotent retry for offline.

## 29 Nov: phases 3 to 8, what was decided

- **Rules are the ceiling, commands are rules-only.** A model never reads a command (list, status, remove, assign), and every amount, status and name it returns is checked against what the rules saw.
- **A payment is never split or guessed.** Several unpaid jobs get the payment only when one due equals the amount; otherwise the speaker is asked "Which job?". The same payment inside two minutes is refused unless "phir se" is said.
- **Word memory lives on the customer or vehicle** (`aliases`, up to five), not in a pair table, so merges and deletes cannot leave dangling references. Details: `docs/design/designs/phase5-shop-word-memory.md`.
- **Whisper is a backup, not a second opinion.** Sarvam first; Whisper only when Sarvam is missing, off or failing. No audio is kept; `say_trace` keeps the words (30 days).
- **A bill far from the usual is a warning, not a refusal.** More than 5 times or under a fifth of the median of five or more similar jobs adds `receipt.warnings`.
- **Golden set as a ratchet.** `golden.baseline.json` lists known misses; a new miss fails the test, a fix must be removed from the baseline (`UPDATE_GOLDEN=1`).
- **Not built on purpose:** splitting a payment oldest-first, a targeted model repair call, Marathi/Bengali/Tamil before the end.
