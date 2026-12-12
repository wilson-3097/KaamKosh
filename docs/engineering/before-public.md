# Before everything goes public (29 Nov)

Tick each line. Status now: the link is private and being tested. Nothing below is done unless it says so.
Owner: **W** Wilson, **B** Biswa, **C** Claude can do it on request.

## 1. Stop the test shortcuts

| # | Do | Why | Owner |
|---|---|---|---|
| 1 | Set `RATE_LIMIT_FACTOR` empty or `1` in `infra/gcp/deploy.env`, then `npm run deploy:gcp -- service` | The test link runs every limit 10 times higher (sign-ups 100 an hour, 400 sentences a minute per user). Public needs 10 sign-ups an hour per address, 40 sentences a minute | W |
| 2 | **Done 29 Nov:** the OTP is no longer in the reply and never in the log (`docs/architecture/api_completion.md` section 33), so with `SHOW_OTP=false` nobody can read a sign-up code: new sign-ups need real OTP delivery (SMS), left for later by decision. Testers use the seeded logins the team keeps privately | Anyone could create an account for any number | later |
| 3 | The seeded logins (kept privately, not in the repo) are the way in for testers and judges. Before a truly public launch, remove them or change their OTPs, and add real OTP delivery | Published OTPs let anyone in | W |
| 4 | Confirm `TRUST_PROXY=true` is set on Cloud Run | Without it every visitor shares one sign-up and login limit | C |
| 5 | Set `CORS_ORIGINS` only if the web app is ever served from another origin. One container serving both needs none | An open origin list lets other sites call the API from a browser | C |

## 2. Keys and money

| # | Do | Owner |
|---|---|---|
| 6 | Scan the whole git history for keys before the repo goes public (prefixes `gsk_`, `sk-`, `AIza`, Sarvam's first characters, the Supabase password). `.env`, `infra/gcp/deploy.env` and `graphify-out/` must stay untracked (they are ignored now) | C |
| 7 | Rotate every key after the finale: Sarvam, Groq, Gemini, Supabase database password. The keys were shared across the team | W |
| 8 | Set a spend limit or prepaid balance on each provider, auto-recharge off. Groq's free tier throttles at about 3 sentences a minute, so the Developer tier is needed for judging. Check balances every morning to 13 Dec | W |
| 9 | Sarvam balance covers the judges' sentences plus yours (see `docs/architecture/infra-setup.md`) | W |
| 10 | Put a Google Cloud budget alert on the project (Billing, Budgets) | W |
| 11 | Never put a key in `deploy.env`, a commit, chat, a screenshot or a `VITE_` variable | all |

## 3. Data

| # | Do | Owner |
|---|---|---|
| 12 | **Reseed the live Supabase database once**, the last thing before submission. Test runs have left jobs and customers (Rathi, Joshi, Nair, Iyer, Kapoor, Bansal …) in the demo shop | C |
| 13 | Stop the local live-database app on port 8099 and any script pointed at the live database | C |
| 14 | Check the Supabase project is on the free plan's limits (500 MB), not paused, in Mumbai | W |
| 15 | Back up: export the seeded database once so it can be restored if a judge's test breaks it | C |

## 4. Deploy

| # | Do | Owner |
|---|---|---|
| 16 | Install `gcloud`, sign in, create the project, link billing | W |
| 17 | `cp infra/gcp/deploy.env.example infra/gcp/deploy.env`, fill `GCP_PROJECT`; `.env` holds `SUPABASE_DATABASE_URL`, `SARVAM_API_KEY`, `LLM_API_KEY`, `GEMINI_API_KEY` | W |
| 18 | `npm run deploy:gcp -- check`, then `-- all --dry-run`, then `-- all` | W (C can run it) |
| 19 | Open the address: `/api/health` is 200, log in as each of the three roles, say one sentence each, try the mic over HTTPS | W |
| 20 | Domain (optional): buy one or take a free subdomain, Cloudflare in front or a Cloud Run domain mapping. Put the address in `LIVE_URL` and run `-- service` | W |
| 21 | Uptime check on `/api/health` every 5 minutes (UptimeRobot free): it also keeps Supabase awake | W |
| 22 | Run the app on a real phone: install as a PWA, record audio in Safari (audio/mp4) and Chrome, check the Hindi, Kannada, Bengali and Tamil lines show in their fonts | B and W |
| 23 | `docker compose up` still starts with no key (the organisers' check) | C |

## 5. Frontend and design (Biswa)

| # | Do | Owner |
|---|---|---|
| 24 | Draw everything in `docs/product/design-gap-for-biswa.md`: A (every sentence: read-back, receipt, warnings), B (calls with no screen), C (money states), D, F (languages), G (the Filter sheet), H | B |
| 25 | Tell Biswa the contract changes since his last pull: jobs filters (`docs/architecture/api_completion.md` section 32), `groups` with one empty-label group under an amount sort, pending money meaning, `RATE_LIMIT_FACTOR` is server only | W |
| 26 | Merge Biswa's frontend, run `npm run check`, rebuild the image (the Dockerfile builds `frontend/dist` into the image) | C |
| 27 | Kannada, Bengali and Tamil: have a native speaker per language read every screen and reply (`docs/localisation/localisation-plan.md`); until then the three are drafts, label them beta. Merge Biswa's redesign with `docs/localisation/localisation-for-biswa.md` | W with friends, B |

## 6. Known gaps, decide ship or fix

From `docs/engineering/bug-log.md` rows 132, 137 and 138. None blocks a demo.

- A priced list said in words ("ek 600 ka ek 800 ka") is not summed.
- Refunds and cancel-with-refund are not supported.
- "Bill 3000 tha …" relies on one other number being said.
- An advance said with no bill leaves the job total equal to the advance until a bill is said.
- Discount words stay in the work text; "abhi" can stay in the work text.
- The rate limit is checked before the repeat-sentence check; a held sentence can be overtaken by a later one.
- Limits and the 20 s sweep are in memory, so Cloud Run stays at one instance (`--max-instances=1`). Scaling out needs them moved to the database first.
- Not verified with a real key: Claude as a model provider (the live link never uses it), AWS (dropped), CI on GitHub, installing the PWA.
- Kannada, Bengali and Tamil: the text is a draft; a few server sentences are still English (`docs/localisation/localisation-plan.md`, Open); a sentence spoken or typed in those scripts is not saved (names in those scripts do not match), so the mic listens in Hindi or English.
- Honorific and spelling variants of a name ("Iyer sahab", "Iyer ji") match; a very short name (one consonant) needs the same first letter.

## 7. Submission day

1. Reseed live (item 12), stop local apps (13), set `RATE_LIMIT_FACTOR` (1), redeploy (`-- service`).
2. Open the live address once as each role. Say one sentence each.
3. Put the address, the three test logins and the repo link in the submission.
4. After the finale: rotate keys (7), delete the Cloud Run service if no longer needed (`-- delete --yes`).
