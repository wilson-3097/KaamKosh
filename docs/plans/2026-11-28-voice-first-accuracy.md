# Voice-first accuracy plan

28 Nov 2026, afternoon. Written for Wilson's go. Nothing in it is built yet.

## What Wilson asked for

KaamKosh exists so that a worker can keep a job up to date while working. That means adding a job, updating it, changing it, seeing all of it, a manager approving it, asking how the shop is doing, and money. Every one of these must work by voice alone, the way people in India actually talk; tap is the second way. Accuracy comes first, and the checks must not slow the app down.

The user is asked as little as possible. When something goes wrong, the system fixes it itself where it can and asks only when nothing else can decide. Every reply says what was created, updated and removed. For the system only, it also keeps what went right, what went wrong and what to try next. The app learns the words it got wrong and is better the next time. Insight answers are pictures (one big number, bars, a short table), not paragraphs, because many users read little. Borrow what the best voice products do, and make it something we can present.

Decided by Wilson on 28 Nov:
- A part payment leaves the job partly paid.
- The same charge said again at hand-over restates the bill and adds nothing.
- A solo payment with an amount and no known customer still makes a new job.
- Follow my recommendations where they are right.

## Where we stand

**What works, verified on the real server with real keys.**
- New job; updates (work, finding, need, amount, payment, status); "nahi" undo; "nahi, X" correction.
- A technician's need with an estimate becomes a cost request; "sab theek hai" confirms jobs.
- "Sharma ji ki Swift ka kya hua?" gives the status and the number of earlier visits, but no money.
- Questions said on the main mic are handed to the chat screen, which answers with a picture (figures, table, series or compare). "is hafte kitna kamaya?" gave ₹3,200 from 3 jobs, and "kiska paisa baaki hai?" gave a table of names.
- The मिले tap, and field edits by tap (customer, vehicle, complaint, amount).
- The words of each sentence are kept with its update and in `request_log`. A very long sentence is cut between words.

**Not yet in the hands of users.** The web app still runs on its mock adapter. Until Biswa's HTTP adapter lands, nothing below reaches a user, so every contract change in this plan is written down early for him.

**What the real server got wrong.** Each line was said on the running server (Groq, then Gemini) and checked in the database.

| Said | As | What happened |
| --- | --- | --- |
| "yeh job Raju ko do" (on the job's page) | manager | saved "yeh job" as work done |
| "Verma ji ki jagah Sector 9 hai" | manager | saved "jagah Sector 9 hai" as work done |
| "Verma ji ka job galti se bana, hata do" | manager | saved the sentence as work done |
| "Khan sahab ka 3000 manzoor hai, kar do" | manager | added a ₹3000 charge; the cost request is still waiting |
| "Verma ji ka phone number 9876543210 hai" | manager | server error 500: the number was read as rupees, too large to store |
| "Verma ji ki Activa Raju ko de do" | manager | not understood |
| "Verma ji ki Activa kal shaam tak deni hai" | manager | not understood |
| "Verma ji ki Activa ka number DL 3C AB 1234 hai" | manager | not understood |
| "aaj kitna aaya?" | solo | answered with job counts, not money |
| "Mehta ji ka kitna baaki hai?" | solo | "2 jobs unpaid, ₹3800 in all", the whole shop; Mehta ji owes ₹2400 |
| "is mahine kitna kamaya?" | technician | "No answer for that yet", with no reason given |

The first five save wrong data or crash, so they are fixed before anything new is built. The path without a model files the same sentences as work done: the rules harness saved "yeh job", and "manzoor hai, kar do" with a ₹3000 charge. So the fix goes where both paths meet. The chat answers "Sharma ji ke kitne job hain?" and "Raju ne kitne job kiye?" with a filtered count, but the reply does not name the person, so a user cannot tell whom it counted.

**The free model quota ran out today.** Groq's free tier stopped at its daily cap of 200,000 tokens during these checks. A sentence costs about 3,100 tokens, so that is about 60 sentences a day. After Groq the app uses Gemini, and after Gemini the rules alone, which is the path with the most wrong saves. Judges trying the app could use it all up.

**The one structural limit.** The model can read a sentence right and still lose it. The check keeps an amount, a payment or a status only when the rules parser also finds it in the sentence, so the rules are the ceiling on both paths. That is on purpose: a model must never invent money. But every phrase the rules cannot read is thrown away, even when the model read it correctly. The cure is to grow the reading layer that both sides share, not to trust the model more.

**What a probe of the rules found.** Each of these loses or corrupts data today:
- "500 liye, 200 baaki" marks the job paid, and the ₹200 owed is lost.
- "gaadi de di, 1500" after "brake pad lagaye, 1500" makes the bill ₹3000.
- English numbers ("fifteen hundred", "four fifty") are not read.
- "advance liya" and "PhonePe kar diya" save no payment. "GPay se" ends up in the work text.
- "50 kam kiye" (a discount) is saved as a ₹50 charge.
- "labour 300, parts 700" becomes a ₹300 charge and a ₹700 parts cost. The bill should be ₹1000.
- Place, honorific, number plate and colour words end up in the work text.
- English "paid" and "Sharma's" are not read.
- A wrong model amount is dropped even when the sentence holds one number. Groq read "dhaai sau" as 1500; the rules read 250.

**Languages.** Hindi in Devanagari, Hinglish in Latin letters, and English. Speech goes to Sarvam as `hi-IN` codemix, and replies come in हिं and EN. Full English is the weakest on the path without a model. Regional languages (Marathi, Tamil, Telugu, Bengali and the rest) are not handled.

## Rules for every phase

1. **Money is never guessed.** A dropped amount is better than a wrong one. The golden set counts wrong rupees saved, and that count must stay at zero.
2. **A sentence that cannot be saved right is not saved.** The reply says what was not done. "The words are never lost" means they are kept in the trace, not filed as work done.
3. **Code makes the small model smart.** One reading layer for Indian speech, used by both the rules and the model check; a memory of each shop's words; a repair ladder. No bigger model.
4. **Ask only when the evidence cannot decide.** Then ask one short question with choices, learn the answer, and never ask the same thing twice.
5. **Checks run inside the process,** in milliseconds. The happy path adds no model call. A repair call runs only after a failure, and only inside the time budget.
6. **The words are kept as said.** Corrections and learned spellings sit beside them, never over them.
7. **Each phase ends the same way.** Tests that fail first, the golden set, the real server with real keys, a reviewer who did not write the code, then the push. `docs/architecture/api_completion.md` changes in the same push as any contract change.

## Phases

### Phase 1a. Stop the wrong saves (pushed first)

This is a fix for what is on main now, so it ships on its own, before any migration can hold it back.

- **Phone numbers are not money.** A number of 10 or more digits, or one shaped like a mobile number, is never read as rupees. An amount too large to store is refused with a reply, never a crash.
- **A command is not work.** Assign ("Raju ko do"), due date ("kal tak"), remove ("galti se bana, hata do"), approve ("manzoor") and "change the place, plate or phone" are recognized before any work text is taken, on both paths. Their words never become work done. Until Phase 3 makes each of them work, nothing is saved and the reply says so.
- **Approve and send back by voice.** A manager's "manzoor", "theek hai, kar do" or "approve" on a job with a waiting cost request approves it, never adds a charge. "nahi" with a reason ("customer ne mana kiya", "amount galat hai", "zaroorat nahi") sends it back. The code for both already runs behind the tap.
- **What "nahi" means, in order.** A question on screen: "nahi" declines it. A cost request on screen and a reason said: it is sent back. "nahi, X": X corrects the last save. "nahi" alone, inside the window: the last save is undone. A spoken decision gets the same "nahi" window as a save, because a voice can be misheard; a tapped decision stays final, as now.
- **The contract, written once for Biswa.** Every contract change of this plan is described in `docs/architecture/api_completion.md` in this push, each marked with the phase that fills it (see "Contract notes" at the end).

**Done when** the five wrong saves above, said again on the real server and on the rules path, save nothing wrong.

### Phase 1b. Read back, then save (Wilson, 28 Nov)

**Status, 28 Nov late night:** the backend is built (`hold=true`, `held_save`, commit and cancel routes, "haan" and "nahi" by voice, the 20 second server sweep). Differences from the text below: the preview is a transaction rolled back, the app opts in with `hold=true` (so nothing changes until the frontend sends it), and a cancelled read-back answers `cancel_held`. The frontend part (reading aloud, the countdown, calling commit) is not built.

A misheard sentence must not be saved and then fixed. It is read back first, and saved only after that.

- **Held, not saved.** A sentence that would change something is understood, checked and matched to its job as today. The save then runs once in a transaction that is rolled back, which builds the reply and the card without keeping anything. The understood result waits in a new table, `held_save`, and the reply carries `held: { id, commit_after_ms }`.
- **The app reads the line aloud,** then listens for 4 seconds.
  - "haan", "theek hai", "save karo" or a tap: `POST /api/held/:id/commit` saves it at once.
  - "nahi" or a tap on cancel: `POST /api/held/:id/cancel`, and nothing is saved.
  - "nahi, 1200" or "nahi, Verma ji": the held save is replaced by the corrected one, which is read back again.
  - Silence: the app commits when the 4 seconds end.
- **The server saves it anyway** if the app never calls back (the phone dropped, the app closed). A held save older than 20 seconds is committed by a sweep that runs every second; `FOR UPDATE SKIP LOCKED` keeps two tasks from saving one twice. A user's next sentence first commits their own held saves, so the order is kept.
- **The commit is the save of today,** run for real under the shop lock, so a held save and a direct save can never differ. The held row keeps the sentence and the model's checked reading, so the commit never calls the model again.
- **A new sentence while one is held.** "nahi" alone cancels it; "haan" alone commits it; anything else commits it first and then runs, so "nahi, 1200" corrects the record just saved and is itself held and read back.
- **The read-back states the facts** ("शर्मा जी, स्विफ्ट: ब्रेक पैड बदले, 1500 रुपये मिले।") without "सेव हो गया", because nothing is saved yet; the app shows the countdown and a cancel button.
- **After the window,** "nahi" undoes the last save, as now. Questions and reads are never held.
- Commit and cancel are safe to repeat: a second call answers the same.

**Done when** on the real server a held sentence is not visible before its commit, "nahi" leaves nothing behind, silence saves it, and a held save whose app went quiet is saved by the server.

### Phase 1c. The money decisions

**Status, 28 Nov late night:** "500 liye, 200 baaki" (bill 700, paid 500) is built. **Earlier:** the ledger part is built and pushed (`7f971b4`): `job.paid`, `job.advance`, `payment: "partial"`, `due_amount`, and priced line items (`job_item`). Still open here: discount, split-bill wording, restatement, "500 liye, 200 baaki" in one sentence, the model-amount replacement, named counts, and the मिले tap paying the due. Not as written below: `job_update` has no `paid` column, because `paid` is derived from the received updates.

The sentences of each fix become tests. They are gathered into the golden set that Phase 8 measures the models with.

**Part payments as a ledger.** ServiceTitan keeps a balance from payments in the same way.
- `job_update` gets `paid`: the rupees received in that sentence. `amount` keeps the one bill figure, and `amount_kind` gains `discount` and `due` (a balance that was said). Old rows of kind `payment` are read as paid.
- `job` gets `paid`. `due` is the bill minus what was paid, never below zero, worked out when read. `payment` can be `"partial"`.
- "500 liye, 200 baaki" on a job with no bill sets the bill to ₹700. If a bill exists, the bill stays and the receipt shows the due the sentence gave.
- "1500 ka kaam, 500 diye" is a ₹1500 bill with ₹500 paid. "advance" and "bayana" are payments made before the work.
- Hisaab's pending money becomes the sum of what is due. The मिले tap pays what is due.
- `schema.sql` adds the columns with `ADD COLUMN IF NOT EXISTS` and swaps the two CHECKs (drop if present, then add). The start-up applies it once through `schema_version`. It is tried on the local database with data, on a fresh test database, and on the empty live database.

**Restatement.** At hand-over, the same amount as the bill, with completion words and no work, restates the bill.

**Discount and split bills.** "50 kam kiye" and "50 chhod diye" lower the bill. "labour 300, parts 700" bills ₹1000.

**A wrong model amount is replaced** when the sentence holds exactly one amount, and the trace notes it.

**Named counts.** A question on the main mic that names a person goes to the insight reader, which already filters by customer and technician. The reply names the person: "Mehta ji: ₹2400 baaki". "aaj kitna aaya?" answers with money.

**Done when** the money sentences of the golden set pass, wrong rupees stay at zero, and Hisaab and the job page agree on the same job.

### Phase 2. Reading India

One reading layer (`say/numbers.ts`, `say/lexicon.ts`) serves the rules and the model check. The model's correct reading is then kept, and the path without a model gets better too.

Found on the real server while verifying Phase 1a, and first in this phase:
- **Mixed script loses the work text.** Sarvam writes "Sharma जी के घर MCB बार-बार trip हो रहा था…". The model's text did not match those words, so the check dropped it and the whole sentence, rupees and all, was saved as the work note. The check must compare words across scripts.
- **Work read as a finding.** The model filed "brake pad badle" (replaced) as a finding. Work verbs (badla, badle, lagaya, laga diye, theek kiya, saaf kiya, bhara) mark work done.

- **Numbers.** English ("fifteen hundred", "one fifty", "two thousand five hundred", "2.5k", "1.5 lakh"). Hindi fractions (sava, dedh, dhaai, saadhe, paune). Devanagari digits. "₹1,500/-" and "Rs. 1500". Short words that are also ordinary words ("do", "so", "one", "ek", "saath") count as money only beside a money word.
- **Money words.** UPI, GPay, PhonePe, Paytm, online, cash, nakad, udhaar, khata, baaki, baad mein, advance, bayana, discount, round off, wapas.
- **Status words.** tayyar, ready, de di, le gaye, deliver, part ka wait, mangaya, order kiya.
- **A change of mind inside one sentence.** In "1200, nahi nahi, 1500", "matlab 1500" or "sorry, 1500" the last value wins. Wispr Flow handles a change of mind this way.
- **People and places stay out of the work text.**
  - Honorifics: ji, sahab, bhaiya, didi, aunty, uncle, seth, garu, anna, akka, dada, tai, saar, madam.
  - "X wale" and possessives (ka, ki, ke, 's).
  - Places: Sector, Block, Phase, Gali, Nagar, Colony, Vihar, Enclave, Layout, Peth, Wadi, chowk, and "mandir / school / petrol pump ke paas".
  - Number plates (DL 3C AB 1234, the last four said digit by digit) and colours ("kaali Activa").
  - Common vehicles: Activa, Splendor, Pulsar, Shine, Jupiter, Bullet, Alto, Swift, WagonR, Bolero, Tata Ace.
- **"kal" by tense.** "kal aayenge" is tomorrow; "kal diye the" is yesterday.
- **Trade word packs.** Mechanic, electrician, carpenter, plumber, AC, appliance and mobile repair. Each pack feeds the speech hints (Sarvam keyterms) and the reading.

**Status 29 Nov (slice 1 done):** English number words beside a unit ("fifteen hundred", "two thousand five hundred"); a change of mind inside one sentence ("1200, matlab 1500", "nahi nahi", "sorry"), last value wins and the wrong number stays out of the work text; payment modes (GPay, PhonePe, Paytm, UPI, online, cash, nakad) dropped from the work text and "bheje/transfer kiye/de gaye" read as received; places said aloud (Sector 12, Block C Rohini, Laxmi Nagar, "mandir ke paas") become the place and leave the work text; "part ka wait" is waiting parts. Still open: mixed-script work text from the model's check, work verbs as work not finding, "kal" by tense, plates and colours out of the work text, honorific-led new customers ("Seth ji"), trade word packs.

**Done when** every probe failure above is fixed, the golden set rises, and wrong rupees stay at zero.

### Phase 3. One mic for every action

**Status, 29 Nov:** built and reviewed (`docs/architecture/api_completion.md` sections 25 and 28).

Everything a worker or a manager does can be said as a sentence.

- **Questions answered in the same reply.** A question said on the main mic is answered by the insight reader inside the say reply, with the same chart-ready `result` the chat screen gets. That saves the second round trip of the hand-over to the chat, so the `open_chat` card goes. The question and its answer are also written to the chat history.
- **The technician's limit stays.** `/api/ask` refuses a technician, and so does the main mic: a technician who asks about the shop's money hears that Hisaab is the manager's, and "mera aaj ka kaam" answers with their own work.
- **A job's state by voice.** "Sharma ji ki gaadi ka kya hua?" reads back the status, the work, the bill, what was paid and what is due, and opens the job.
- **Assign, due date, remove.** "yeh job Raju ko do". "kal shaam tak dena hai". "yeh job galti se bana, hata do", which is a soft delete that can be undone.
- **Change any field by voice, at any time.** "Sharma ji ka number 98…" (saved as the customer's phone), "gaadi DL 3C 1234 hai", "jagah Sector 9".
- **Tap stays for the same actions,** and place, plate and phone join the fields that can be edited by tap.
- **For Biswa.** How to draw the insight answers for people who read little: one big number with an icon, bars with ₹ written on them, green for money got and red for money due, five rows at most, and a one-line spoken answer.

**Done when** a coverage matrix passes on the real server. It crosses each action with voice and tap, with Hindi, Hinglish and English, and with the solo, manager and technician roles. Every cell either works or says why not.

### Phase 4. The receipt, the bank and quiet repair

**Status, 29 Nov:** built and reviewed (sections 26 and 28).

**The receipt.** Every say reply carries a `receipt`:
- what was created, updated (before and after) and removed;
- a one-line "what I did";
- what went right, and what went wrong or was skipped;
- what was fixed without asking, such as "dhaai sau → ₹250".

The app shows the created, updated and removed parts as a small card and reads the "what I did" line aloud. The lines come from templates, not from the model, following Wilson's guardrail of 27 Nov.

**The internal trace.** One per sentence, never sent to the phone, in a table of its own (`say_trace`). `request_log` is deleted with its session at logout, so it cannot hold anything the system learns from. The trace holds:
- the exact words heard or typed;
- the model's raw answer and its notes (its doubts, and other candidates for each field);
- every check that changed something, and every repair tried;
- a bank of next choices: the second job that matched, the other number in the sentence, the other spelling.

**The repair ladder, cheapest first.**
1. Fix it in code: one number in the sentence, the last value wins, a restatement.
2. Ask the next model provider after a bad answer (this exists today).
3. Make one targeted repair call that tells the model exactly what was wrong, only when time allows.
4. Save what is certain, skip what is not, and say so on the receipt.
5. Ask a question only when the job itself is in doubt, with choices taken from the bank.

**Quiet self-correction.** A "nahi, doosra wala" or "nahi, Verma ji" right after a save takes the next choice from the bank, with no question.

**Done when** the golden set asks the user less often than at the baseline, and no reply says only that something went wrong.

### Phase 5. A memory of each shop's words

**Status, 29 Nov:** built as aliases on the customer or vehicle (`docs/design/designs/phase5-shop-word-memory.md`, section 27).

A per-shop dictionary of what was heard and what was meant. It borrows from Wispr Flow's personal dictionary, AWS Transcribe's "sounds like / display as", and the phrase hints of Google, Deepgram and Sarvam.

- **It learns from** a field fixed by tap or by "nahi, X", a job picked from "Which job?", and the names and vehicles a shop says again and again. A pair is learned only when the two spellings sound alike, so changing Sharma to Gupta is never learned as a mishearing. Numbers are never learned.
- **It is used on every sentence.** The top words go to Sarvam as keyterms, a short list goes into the model prompt, and names are matched through it. The words as heard stay untouched.
- **It is fresh on every write,** with no batch job. A pair is dropped if the user corrects it back.
- **A shared India word list seeds every shop.** The misses in `say_trace` (dropped amounts, sentences not understood) become new golden sentences and new words, by review rather than on their own.

**Done when** a name misheard and fixed once comes out right the next time, on the real server.

### Phase 6. Hearing: a backup and the exact words

**Status, 29 Nov:** built (section 29). The Whisper model name is not yet checked with a real key.

- **Speech backup.** Groq's Whisper hears the audio when Sarvam fails, times out or is rate-limited. `mode.speech` keeps its two values. Whisper invents words on silence (a common one is "Thank you for watching"), so very short or silent audio is refused and the known phantom lines are dropped.
- **Exact words.** The full text heard and the exact text typed are kept in `say_trace`, never cut. No audio is kept (Wilson, 28 Nov).

**Done when** voice still saves a job through Whisper with the Sarvam key removed.

### Phase 7. The review, and every case

**Status, 29 Nov:** coverage matrix test (70 cells) and `docs/architecture/coverage-matrix.md` done; fresh-reviewer passes done for phases 3 to 6 and the coverage review; more review is welcome.

A principal-engineer and product-lead review, by reviewers who did not write the code. It covers data, money, the path from sentence to record, voice coverage, speed and security. The output is the coverage matrix with every cell working or explained, then the fixes, then the push.

### Phase 8. Measuring the models, inside

**Status, 29 Nov:** golden set and ratchet built (`docs/engineering/golden-set.md`); the run with real models is left.

Only once the backend works, is fast, and handles every case (Wilson, 28 Nov).

- **The golden set.** About 200 sentences that a mechanic, an electrician, a carpenter, a plumber and an AC, appliance or mobile repairer would say: the tests of every phase, plus new ones. Each comes in Devanagari Hindi, Hinglish and English where that is natural, with the expected outcome.
- **An internal report,** never shown to shop users. It runs the set through each model (Groq, Gemini, Claude when there is a key) and through the rules alone. It gives accuracy per field, by language and by trade; wrong rupees saved, which must be zero; how often the user was asked; and the time per sentence at the median and at p95.
- **The rules path runs the set in every `npm run check`** as a ratchet. A baseline file marks each sentence as passing or as a known miss. The check fails when a passing sentence breaks, and when a known miss starts passing without the baseline being updated. Known misses do not block a push.
- One picture of the pipeline for the pitch: heard, read, checked, read back, saved, learned.

## Speed budget

Measured from `request_log` (`ms_stt`, `ms_nlu`, `ms_total`) before and after each phase.
- No phase adds more than about 50 ms to a sentence that goes right.
- The repair call runs only after a failure, and only while the sentence is still under about 2.5 s.
- The word memory is one indexed query, cached per shop and refreshed on write.
- The model prompt is about 3,100 tokens because it lists every open job. In Phase 2 it lists only the jobs that could match: the ones whose name, vehicle or plate the sentence says, the job on screen, and the newest few. That is faster and stretches the free quota.
- The real-model golden run uses free-tier quota, so phases run a 40-sentence sample. The full set runs at the baseline and at the end.

## Contract changes for Biswa

Done 28 Nov night: `JobDetail.items`, `paid`, `advance`, `due_amount`, `visit_time` and `payment: "partial"` (see api_completion.md).

All are written down in Phase 1a's push.
- Job: `paid` and `due`; `payment` can be `"partial"`.
- Timeline item: `paid`; `amount_kind` can be `discount` or `due`.
- Insights: rows grouped by payment can say `partial`, and the payment filter takes it.
- Say reply: `held` (Phase 1b), `receipt`, and `result` for an insight answer. The `open_chat` card goes.
- New: `POST /api/held/:id/commit` and `POST /api/held/:id/cancel`.
- Edit fields: place, plate and phone.
- The new voice actions return today's reply and card shapes.

## Defaults I chose

Say so to change any of them. Wilson decided the first two on 28 Nov.
- **Read back, then save.** The line is read aloud; "haan" or a tap saves at once, "nahi" cancels, and silence saves after 4 seconds (Phase 1b). This replaces the 27 Nov "save at once, nahi undoes".
- **The exact words are kept, not the audio.** Recordings can come after the hackathon.
- **The 4 seconds start when the read-back ends.** The app knows when that is; the server's 20-second backstop only covers an app that went quiet.
- **A paid model key for judging day.** The free tiers allow about 60 sentences a day on Groq before Gemini takes over. I recommend a paid key (Groq's paid tier, or a Claude key) from Monday, so a judge never lands on the rules alone.
- **The trace is kept 30 days,** then deleted. It holds people's words, so it is not kept longer than the learning needs.
- **A technician can assign a job only to themselves.** Assigning to others is the manager's.
- **Regional languages are out of this build,** because the screens are हिं and EN only. The reading layer is per language, so adding one later is mostly one word file.
- **The trades stay vehicle, electrician and other.** Carpenter, plumber, AC, appliance and mobile get word packs under "other".
- **No WhatsApp reminders in this build.** OkCredit's reminder with a UPI link is a good next step.
- **Undo stays per session, the sign-up OTP stays pretend, and the judge kits stay uncapped.**

## Order and time

It is Saturday afternoon; the build is due Monday at 11:59 pm. Each phase is pushed when it is done, so whatever is finished is usable, and Biswa gets the contract first. A target, not a promise:
- Saturday to night: Phase 1a, pushed as soon as it passes, then Phases 1b and 1c.
- Sunday: Phases 2, 3 and 4.
- Monday morning: Phases 5 and 6, then the Phase 7 review and its fixes.
- Monday afternoon, a fixed slot: the first AWS deploy (never run yet; it needs your AWS account), the live database seeded with current dates, and a smoke run on the live link. Phase 8 alongside.
- Monday 9 pm: freeze. Only fixes after that.

If time runs short, the later phases are cut first. Phases 1 to 4 and the deploy slot are the must-haves.

## Contract notes written in Phase 1a

`docs/architecture/api_completion.md` gets a section "Coming next, by phase" with every shape above. `shared/types.ts` changes only in the push that fills a field, so the types never promise what the server does not send yet.
