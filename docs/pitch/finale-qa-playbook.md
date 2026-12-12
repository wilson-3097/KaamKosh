# KaamKosh finale Q&A playbook

**Prepared:** 12 December 2026, for the finale on 13 December.
**Use with:** `stage-pitch-plan.md` (the six-minute talk) and `KaamKosh-finale-deck.pdf` (its slides; backup slides 13 to 17 answer cost, dependencies, privacy, roles and pending money). Same folder.

## How to use this

1. Questions are grouped by the **eight judging criteria**, so each answer scores points. Round 2 (jury, top 15) has four criteria at 25 points each; Round 1 (mentors) has four at 50, 20, 15 and 15.
2. Every answer has three moves: **direct answer (under 20 seconds), honest limit, next action.** A follow-up gives the deeper answer, only if asked.
3. Every answer names the **evidence to show.** If you can point at the screen, point.
4. **One owner per topic**, so two presenters never contradict each other: A owns problem, market, business, competition, ask. B owns product, accuracy, technology, privacy, risks.
5. If you do not know: "We have not measured that yet. Here is how we will." Never invent a number, a quote, a user or a revenue figure.

## The numbers you may say (and only these)

| Fact | Say it as | Source |
|---|---|---|
| About 70 lakh people in electrical, electronic and vehicle-mechanic trades | "A pool of people in the relevant trades, not a forecast of users." It includes some factory workers and leaves out plumbers and AC technicians | ILO PLFS 2025 (52 lakh), NCAER PLFS 2022-23 (18 lakh) |
| Pilot: 100 technicians, 70 in 25 service centres, 30 independents, eight weeks | "A plan, not a result" | Round 1 idea and impact answers |
| Pilot targets: 70% of jobs get a same-day spoken update from week four; 85% of read-backs saved uncorrected; managers send back under 10% of drafts; 60% of technicians log by voice on four or more days in week eight; managers' status calls halve | "Targets" | Round 1 impact answer |
| Price hypothesis: ₹99 a month solo, ₹399 a month service centre with technicians included | "Hypotheses we will test, not validated prices" | Pitch deck |
| Speech to text, a small benchmark: 12 synthetic clips, two per language plus Hinglish. Sarvam got every amount right (12 of 12); ElevenLabs 10 of 12. Median delay 0.45 s against 1.1 s | "A small benchmark on synthetic clips, not real workshop audio" | Our own test, 8 Dec |
| Tests: about 1,600 backend and 2,200 frontend tests pass (8 Dec); 72 messy money sentences pass on rules alone; 29 of 29 demo lines pass the demo check, in English and Devanagari, with no model call (12 Dec) | "Automated tests, not field accuracy." Re-run all three on the final build and quote the new numbers | Test runs |
| Rough speech cost: about ₹35 a month for 130 spoken sentences with spoken replies | "List prices and an assumed 60-character reply; not measured in production" | Deck backup slide 16 |
| Five screen languages: Hindi, English, Kannada, Bengali, Tamil | "Speech is strongest in Hindi, English and Hinglish; Kannada, Bengali and Tamil are drafts" | Product |

**Never say:** customers, users, revenue, traction, retention, "accurate in the field", "always listening", "works offline", "zero cost", "enterprise-ready". Seeded data is "sample data".

---

# Round 2: the jury (top 15, 100 points)

## 1. Problem and market opportunity (25)

**Q1. How do you know this is a real problem?** *(A)*
**A.** "The workflow is visible: the work happens away from a keyboard, and the record, the profit sum and the money chase happen later, if at all. We built around that gap. We have not yet published interviews or paid usage; the pilot is how we test it with real technicians."
**Honest limit.** No measured pain figure yet.
**Next action.** "Before the pilot we ask ten electricians how much money from last month they have not collected."
**Follow-up Q: Do you have a user quote?** "No. We would rather show a product that works than invent one."

**Q2. Who exactly is the first customer?** *(A)*
**A.** "Small repair and service centres with an owner and a few technicians, plus independent electricians, mechanics, AC and appliance repairers. The owner wants profit and dues; the technician workflow is why the whole shop adopts."
**Follow-up: Why not large chains?** "They already have systems and long sales cycles."
**Follow-up: Solo or shop first?** "Both are in the pilot, 30 solo and 70 in shops. We keep whichever shows repeat use."

**Q3. How big is the market?** *(A)*
**A.** "A source-backed pool of about 70 lakh people in the relevant trades. It is not our forecast: it includes some factory workers and misses plumbers and AC technicians. We start with 100."
**Next action.** "The bottom-up proof is active shops, monthly price, retention and the share of jobs logged by voice."
**Follow-up: Revenue potential?** "At the hypothesis price, one shop is ₹399 a month. We will quote a number only after the pilot shows retention."

**Q4. Why now?** *(A)*
**A.** "Speech to text now handles Indian languages and mixed Hindi-English well enough to try; models can turn a sentence into structured fields; and every worker already has a phone with WhatsApp."
**Honest limit.** "Workshop noise is still the hard case, and we say so."

**Q5. What does the pain cost in rupees?** *(A)*
**A.** "We do not have a measured figure. The logic is simple: every job not chased is money not collected, and every part not recorded is profit not known. We will measure uncollected money per shop in the baseline weeks."

## 2. Competitive edge and adoption potential (25)

**Q6. Why not WhatsApp voice notes?** *(A)*
**A.** "A voice note keeps the sound, not the business meaning. It has no total, no profit, no pending list. KaamKosh uses voice as the input and returns a job, profit and dues."
**Follow-up.** "WhatsApp is also our distribution: the bill goes out on it, with the shop's name."

**Q7. Why not Khatabook, Vyapar or another ledger app?** *(A)*
**A.** "They are strong once the record is typed. Our wedge is the moment before: a worker says the job as it happens, in the language used on the floor, and it becomes structured work and money."
**Honest limit.** "We have not tested against them with users. The comparison that matters is whether the worker logs more of the real jobs."

**Q8. What stops a big player from copying you?** *(A)*
**A.** "The generic voice layer is copyable. What is harder is the local working vocabulary, the corrections that make amounts safe, the job-to-money history, role rules and the customer bill loop. We earn that through real usage."
**Follow-up: Is the model your moat?** "No. The model is replaceable; we have rules first and two speech providers."

**Q9. Why does voice win here?** *(A)* — also **User fit** and **Best use of voice**
**A.** "Hands are in wires and grease, the phone is on a shelf, and the worker thinks in a Hindi-English mix with numbers, not in form fields. One sentence carries customer, work, costs, bill and payment."
**Honest limit.** "Voice does not win everywhere: reading a list, a long edit or a noisy shop is easier on screen, so the app shows the result and keeps typing as the fallback."

**Q10. How will it spread?** *(A)*
**A.** "Through the shop: one owner conversation reaches several technicians. And through the bill: every WhatsApp bill introduces the shop's customers to the product. Nothing is sent automatically."
**Next action.** "We compare centre-led and independent adoption and keep the channel that gives repeat use."

**Q11. How will you price it?** *(A)*
**A.** "₹99 a month for a solo professional and ₹399 for a service centre with technicians included: hypotheses. The pilot tests both usage and willingness to pay."

**Q12. Unit economics?** *(B)*
**A.** "Speech to text and spoken replies cost a small amount per minute and per character, typed input costs no speech fee, and repeated spoken lines are cached. We have not measured cost per saved job in production, so we will log provider, duration and model use in the pilot rather than quote a margin."
**If pressed for a number:** "At list prices, about ₹35 a month for 130 spoken sentences with spoken replies, against a ₹99 to ₹399 plan. That assumes a 60-character reply; we will measure the real figure." (Backup slide 16.)
**Cost control.** Rules first so most sentences need no model call; a configurable provider order; per-user rate limits; repeated spoken lines cached.

## 3. Technical depth and relevance (25)

**Q13. What is actually built, beyond calling APIs?** *(B)* — also **Build depth (50)**
**A.** "Five layers. A rules-first parser for the common sentences, with a model only when the rules are unsure. A money guard that refuses to guess between a parts cost and a bill. A held save with read-back, undo and correction by voice. Role rules enforced by the server. And the arithmetic, profit, dues and insights, computed by code from job rows, never by the model."
**Evidence to show.** The ambiguous-amount ask card; the job card with profit and due; a technician login with no money visible.

**Q14. What happens when speech recognition gets an amount wrong?** *(B)*
**A.** "It reads back the important fields, waits a few seconds, and accepts 'nahi', 'hata do' and 'undo' by voice. Sentences where the amounts are ambiguous are held and asked about instead of saved."
**Honest limit.** "We have not measured accuracy in workshop noise. It is a pilot metric."
**Evidence.** Say a deliberately ambiguous sentence: "TV 200, fan 400, took 1000". It asks.

**Q15. How does the spoken correction work on a job that is already open?** *(B)*
**A.** "When the worker is inside a job, the app sends that job's id with every sentence, so 'nahi, 500' or 'got 800' changes that job only, without naming the customer."
**Evidence.** Open a job, say "parts cost 300", watch the card change.

**Q16. What if Sarvam, ElevenLabs, Groq or the model provider fails?** *(B)*
**A.** "Speech to text tries Sarvam first, then ElevenLabs, then a Whisper model. Spoken replies try ElevenLabs first, then Sarvam, and Sarvam alone speaks Kannada and Bengali. If the server voice fails the browser's own voice is the last fallback; typing is always there. Rules handle basic sentences with no model."
**Honest limit.** "A provider that fails is skipped for a while; we have not run a sustained outage drill."
**Why two providers.** "In our small benchmark Sarvam got every amount right and was faster; ElevenLabs gave the better spoken reply. We kept both and made the order configurable."

**Q17. Why these choices for speech?** *(B)*
**A.** "Sarvam is built for Indian languages and code-mixing; ElevenLabs is strong on natural speech. We tested both on 12 synthetic clips and chose the order from amount accuracy first, then speed."

**Q18. How is it deployed and how does it scale?** *(B)*
**A.** "A single container on Google Cloud Run in Mumbai with Postgres; secrets in a secret manager; the same container runs locally from the repository. It is deliberately one instance today. Before scaling out, rate limits and provider health must move from process memory to shared storage."

**Q19. What does the model actually do?** *(B)*
**A.** "It reads a sentence the rules were unsure about and proposes structured fields, which are then checked against what was said. It never does arithmetic that is stored, and it never writes to the database directly."

**Q20. How do you test it?** *(B)*
**A.** "Automated: about 1,600 backend tests and 2,200 frontend tests, a 72-sentence set of messy money sentences that passes on rules alone, and a demo check of 29 stage lines that passes with no model call. Manual: rehearsals in a real browser with a microphone. We have not tested with a real technician in a real workshop yet."

**Q21. Is the Work Passport real?** *(A)*
**A.** "It is a worker-owned record of completed jobs, labelled self-recorded or employer-attested. Customer-confirmed and formal verification are not built. We would not call it a credential."

**Q22. Is hands-free really hands-free?** *(B)*
**A.** "After the user switches it on and allows the microphone, they say 'Hey KaamKosh' without tapping, while the app is open in Chrome. It is not always-on background listening when the app is closed, and it is Chrome-only for now. Tap to talk and typing are the fallbacks."
**Evidence.** The listening state on screen.

## 4. Risks and challenges (25)

**Q23. What is your biggest risk?** *(B)*
**A.** "Not whether a demo sentence works. It is whether the workflow is accurate enough in a noisy shop, and valuable enough that a person returns every day. The pilot measures correction rate, repeat use and pending-money actions."

**Q24. What if the worker's habit does not stick?** *(A)*
**A.** "That is the pilot's main test. If under 60% of technicians log by voice on four or more days in week eight, we ask why and fix the workflow before adding centres."

**Q25. What about privacy and customer data?** *(B)*
**A.** "The recording goes to a speech provider to be transcribed, and spoken replies are generated by a provider from text. A model sees text only when the rules are unsure. The app keeps the words, not the recording, and keys stay on the server."
**Honest limit.** "Provider regions, consent wording and retention are not yet disclosed in the product; that comes before any public rollout, especially for customer names and phone numbers."

**Q26. Can a technician see the shop's money?** *(B)*
**A.** "No. The server rejects money and ledger requests from a technician login; it does not rely on hiding a screen."
**Evidence.** Log in as the technician and show no money anywhere.

**Q27. What if an employer refuses to attest a worker's record?** *(A)*
**A.** "Those entries stay self-recorded and are labelled that way. We do not present them as verified."

**Q28. What about Indian languages beyond Hindi and English?** *(B)*
**A.** "The screens are in five languages. Speech is strongest in Hindi, English and Hinglish; Kannada, Bengali and Tamil speech paths are drafts that need native review and pilot measurement before we claim parity."

**Q29. What if the cloud key budget runs out mid-pilot?** *(B)*
**A.** "Speech has two providers and a typed fallback; rate limits cap use per person. We will add a per-day spend ceiling before any real rollout."
**Honest limit.** "Today there is a per-minute limit, not a daily ceiling."

**Q30. What would make you stop?** *(A)*
**A.** "If correction rate stays high after fixing the common mishearings, or if technicians do not return in weeks five to eight. We would narrow to the use that sticks, not add features."

---

# Round 1: the mentors (everybody, 100 points)

## 5. Build depth (50)

Mentors want to see what you built **beyond** the APIs. Lead with these, in this order, each with something to point at:

| Built beyond the APIs | Show |
|---|---|
| Rules-first parser for Hindi, Hinglish and English money sentences, with a model only as backup | Say a sentence; none of the work needs a model |
| Money guard: ambiguous amounts are held and asked, never guessed | "TV 200, fan 400, took 1000" |
| Held save with read-back, countdown, correction, cancel and undo | "Nahi, barah sau"; Cmd+Z |
| Job context: inside a job, the change goes to that job only | Open a job and say "got 800" |
| Roles enforced on the server: technician sees no money | Technician login |
| Profit, dues, monthly insights computed by code from job rows | The Insights page, the pending list |
| Two-provider speech in and out, with fallback to browser voice and typing | The `/api/tts` and speech order setting |
| Seeded, reseedable demo data and a demo check | `npm run demo:check` |
| Five-language screens | Switch language |

**Q31. How much of this is hardcoded for the demo?** *(B)*
**A.** "The demo lines are rehearsed, but they go through the same parser as any sentence; there is no string matching on the demo. Try your own sentence." Say this plainly. A hardcoded demo is the fastest way to lose 50 points.
**If a stage fixture exists** (see the addendum in `docs/engineering`), say: "Our stage account has seeded data so the numbers are stable, but the parser is the production one."

**Q32. Show me something that is not in your script.** *(B)*
**A.** Hand over the phone and use section 7A of the stage plan (safe sentences). Stand beside it.

## 6. Live reliability (20)

**Pre-flight checklist, one hour before:**

- [ ] Final build is the one you will demo, on the laptop and on the phone; version noted.
- [ ] Server reachable from the venue network; `/api/health` answers; `/api/tts` answers.
- [ ] `ELEVENLABS_API_KEY` and `SARVAM_API_KEY` present on the server that the demo uses; provider order is as intended.
- [ ] Reseeded once; one full rehearsal run; reseed again.
- [ ] Tap once anywhere after every page reload (Chrome plays no sound before a tap).
- [ ] Screen language matches the sentence: Hindi screen for Hinglish, English screen for English.
- [ ] Microphone permission granted; hands-free switch on; "Listening for Hey KaamKosh" visible.
- [ ] Speakers loud enough for the room; no Bluetooth headset (it can change the microphone mode).
- [ ] Fallback screen recording and screenshots open offline.

**If something fails live (10 seconds maximum):** "The venue is the variable; here is the same flow on this build," then the recording. Do not troubleshoot on stage.

**If a mentor's own sentence is misheard:** "Good catch; that is exactly what the pilot measures." Use undo or the typed box.

## 7. Voice-first flow (15)

**Q33. How much of the core task runs on voice?** *(B)*
**A.** "All of it: wake, log the job, hear it read back, correct it, undo it, ask who owes money and hear the answer. Typing is a resilience fallback, not an equal mode."
**Evidence.** Run the flow with no keyboard.

**Q34. Show me an error recovery by voice.** *(B)*
**A.** Say a sentence, then "nahi, barah sau" (or the tested correction from `docs/video/DEMO-SCRIPT.md`).

## 8. User fit for voice (15)

**Q35. Who is the user and why does voice beat typing for them?** *(A)*
**A.** "An electrician on a ladder, a mechanic under a car. Hands in wire or grease, a phone on a shelf, speaking in Hindi, Hinglish or their language. A sentence takes seconds; typing it takes a stop."
**Honest limit.** "We have not shadowed a technician all day yet; that is the first thing we do."

**Q36. What does the user say, exactly?** *(B)*
**A.** "'Hey KaamKosh, Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile.' Customer, two jobs, costs, bill and payment in one breath."

---

# The special awards

| Award | One-line case | Proof to show | Do not oversell |
|---|---|---|---|
| **Best use of voice** | Voice at every step: wake, input, read-back, correction, question, spoken answer, in Indian languages | The full flow with no typing | Do not say "always listening" or claim equal accuracy in every language |
| **Best UX** | One screen per job with profit and dues, a clear listening state, undo everywhere, five languages | The job card; the listening modal; switch language | Do not claim tested usability with real users |
| **Moonshot** | A voice-first money record for any small trade that runs on conversation: repair, tuition, rent, tiffin | One sentence on the expansion, then back to the pilot | Do not describe future markets as built |

---

# Curveballs and hostile questions

**"Isn't this a wrapper around someone else's AI?"** *(B)* "The model is one component, and replaceable. The product is the job and money workflow around it: the guard that will not guess an amount, the read-back and undo, roles, arithmetic by code, and the history. We built those; the APIs only hear and speak."

**"Your demo data is fake."** *(A)* "It is sample data, labelled as such. We make no usage claim. The pilot is where real data starts."

**"Where is your traction?"** *(A)* "We have none, and we would rather say so. We have a product that works end to end and a measured pilot plan."

**"Why should we believe 70 lakh?"** *(A)* "It is a pool from two published labour surveys, not a forecast. It includes some factory workers and excludes plumbers and AC technicians. Our plan starts with 100 people."

**"You pasted API keys into a chat."** *(B, only if asked)* "A key was shared during development, and we are rotating it. Keys are in server secrets, not in the repository or the app."

**"What happens if two technicians speak at once?"** *(B)* "We have not tested overlapping speech; the wake phrase starts one sentence at a time. It is a pilot case."

**"Does it work offline?"** *(B)* "No. Speech and spoken replies need the network. Typing and the saved screens still show what is cached, but we make no offline claim."

**"What did you cut?"** *(A)* "Background always-on listening, a customer-confirmed Work Passport, a daily spend ceiling, and native review of Kannada, Bengali and Tamil speech."

---

# Open items before the finale

| Item | Owner | Done? |
|---|---|---|
| Confirm slot length and Q&A length with the organisers | A | |
| Presenter names and one credibility line each | A, B | |
| Capital ask: amount, runway, milestone, or "no capital ask" | A | |
| Re-run tests, the 72-sentence set and the demo check on the final build; update the numbers above | B | |
| Decide: run the demo on Cloud Run or locally; if Cloud Run, add `ELEVENLABS_API_KEY` there and redeploy (not done yet) | B | |
| Rotate the ElevenLabs key that was pasted into a chat | B | |
| Record the fallback video on the final build | B | |
| Deck: done (`KaamKosh-finale-deck.pdf`). Add the team line and the capital ask; refresh screenshots on the final build | A | |
| Confirm the Chrome version and speakers on the venue laptop | B | |
| Native check of the Kannada, Bengali, Tamil strings (after the finale is fine; do not claim parity) | B | |
