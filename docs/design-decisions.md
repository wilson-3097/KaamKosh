# Design decisions

Deviations from the agreed docs, with the reason. Newest first.

## 28 Nov: the host is AWS, and the model has three providers (Wilson)

**Host.** Google Cloud Run became AWS: the team has an AWS account with credits and uses AWS for all its projects. The service is Amazon ECS Express Mode, because App Runner has been closed to new customers since 30 Apr 2026: one Fargate task behind a managed load balancer, HTTPS and an address included, keys in Secrets Manager, `TRUST_PROXY=true`. The deploy script and its notes are in `infra/aws/`; they are tested against a fake AWS and were not yet run against a real account.

**Model providers.** `chat()` in `backend/src/llm.ts` tries Claude, then Groq, then Gemini, each only when it has a key; `LLM_ORDER` picks and reorders them. Local runs set all three, so Claude does the work on a developer's own API credits and the others are its fallbacks. The deployed link has no Claude key and sets `LLM_ORDER=groq,gemini`.

Why: Groq's free tier throttles at about 3 sentences a minute for the whole team, so a second provider keeps judges' sentences read by a model. A provider that refuses us, is rate limited or fails is skipped for a while (10 minutes, its `Retry-After`, 15 seconds), per app, in memory.

Claude is called through the Anthropic API with the schema in the prompt and the JSON read from its text, because the Claude 5 models refuse a set temperature and a forced tool call. It has only been tested against a fake.

**Rules beside the model.** Real models were run on 15 messy sentences on 28 Nov, and the rules now guard what they got wrong:
- A count, today's summary, "sab theek hai" and a Hisaab question are read by the rules alone. Both models read "Is mahine kitna kamaya?" as a count of open jobs.
- A job is opened by its words only ("naya job", "new job", "job banao", "job bana do", "job card banao"); the rules decide `new_job` against `update_job`. A real model took the Swift's brake pads for a new job.
- A fact the model left out (amount, payment, status, due day, assignee, parts cost) is filled from the rules; a text field is filled only when the model took no text at all.
- A ref the model picked is kept only when the sentence points at that one entry (the plate, or the vehicle, or a customer with one entry). A real model picked an arbitrary Sharma ji job for "Sharma ji ka pichhla kaam kya tha?".

The new-job words are an addition to Appendix B's row (system design, "New job").

**Open points found on 28 Nov, not built.** Each needs a decision or is cosmetic; none blocks the front end.
- "estimate" is not an estimate word. Appendix B's estimate words are the need words and "kharcha, kharch", so "estimate ₹1500", said in English, saves as ₹1500 charged. Adding "estimate" (and a Hindi word such as "andaza") changes Appendix B, its lexicon test and its table.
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
