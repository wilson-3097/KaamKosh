# KaamKosh infrastructure: picks and setup

Researched 27 Nov 2026 from each provider's official pages (sources at the end), except UptimeRobot, which was not researched. Costs marked "estimate" are worked out from listed rates; no provider states them. Wilson approved these picks on 27 Nov night, and the specs, system design and backend plan follow them. On 28 Nov two things changed: the host moved from Google Cloud Run to **AWS** (Wilson: the team already has an AWS account with credits, and uses AWS for all its projects), and **Gemini** and **Claude** joined Groq as model providers. AWS and Claude have not been tried with a real account or key yet.

## The picks

| Part | Pick | Free? | Why | Fallback |
|---|---|---|---|---|
| Speech to text | **Sarvam `saaras:v4`**, `language_code=hi-IN`, up to 50 `keyterms`; `mode` is `codemix` (Hindi words in Devanagari) or `translit` (all Latin), picked by phone test T1 | ₹100 credit (about 1,200 clips of 10 s), then ₹0.49 a minute | Built for Indian languages and code-mixing; the only one checked with a setting for Latin-letter Hinglish (the rules parser reads both scripts); takes customer and vehicle names as key terms; 60 requests a minute on the lowest plan | Typing, as designed. Optional: Deepgram Nova-3, $200 free with no card, but its Hindi script output is unconfirmed |
| AI model | **Groq, `openai/gpt-oss-20b`**, strict JSON schema, `reasoning_effort: "low"` | The free tier is enough only for a first try: at our prompt size it allows about 3 sentences a minute and 70 a day per model, for the whole team. The Developer tier (card): 1,000 requests a minute, under $2 for the whole judging window (estimate). Upgrade at sign-up if a card is at hand | The fastest option checked; OpenAI-compatible; strict JSON schema; data not kept by default | **Gemini `gemini-3.5-flash-lite`** (28 Nov) takes over when Groq fails or is rate limited; its free tier trains on data, so it stays the fallback. **Claude `claude-haiku-5-5`** goes first on a developer's own machine only (`LLM_ORDER` leaves it out of the deployed link). T5 also tries `openai/gpt-oss-120b` (same key) and Sarvam's `sarvam-105b-conversations`. The rules parser answers whenever every provider fails or is throttled |
| Host | **AWS, Amazon ECS Express Mode, Mumbai (`ap-south-1`)**, one task kept running | Paid by the team's AWS credits; about $1.5 to $2 a day (estimate from list prices, not checked) | The team already has the account. Express Mode runs our Docker image as is (Fargate behind a managed load balancer, HTTPS and an address included), keys sit in Secrets Manager, and `npm run deploy:aws -- all` does the whole deploy ([infra/aws/README.md](../../infra/aws/README.md)) | Google Cloud Run (the pick until 28 Nov), or an AWS Lightsail container |
| Database | **Supabase, Mumbai (`ap-south-1`)**, created there on 28 Nov | Free: 500 MB, always on | Same city as the app; does not sleep every 5 minutes as Neon's free plan does (Neon has no Mumbai region either). Pauses only after a week with no activity, which the uptime check should prevent | Neon free, Singapore, with a first-request wake-up delay |
| Uptime check | **UptimeRobot free** (not researched), every 5 minutes on `/api/health` | Free | Keeps Supabase active and tells us within minutes if the link is down | Any free checker |

**No new card is needed for the host**: the team's AWS credits pay for it. A card is needed only for Groq's Developer tier, and for Claude's API credits if someone runs Claude locally. Indian cards must have online and international use switched on. Everything else starts free. Expected spend to 13 Dec: Groq under $2, Sarvam a ₹1,000 top-up, AWS covered by the credits.

**Sarvam balance.** Judges' sentences are not counted toward the shared daily counter, so the balance must cover both. With ₹1,100 (the credit plus ₹1,000) and the shared counter at 300 sentences a day (about ₹25 a day, ₹400 to 13 Dec), about ₹700 is left for judges: roughly 8,000 clips of 10 s.

**If no one has a card.** Everything below works without one, with more risk:

| Part | No-card choice | Risk |
|---|---|---|
| Host and database | Railway's Full Trial (GitHub-verified account): the app and Railway's Postgres in one project, Singapore | $5 of credit, 30 days from sign-up; about $2 to $4 used by 13 Dec (estimate, unconfirmed); Singapore, not Mumbai. A Limited Trial blocks outbound calls, so the account must be verified |
| AI model | Sarvam's `sarvam-105b-conversations` on the Sarvam key (₹10 in, ₹25 out per million tokens; 60 a minute), or Groq's free tier | Sarvam's model speed is unmeasured. On Groq free, sentences past about 3 a minute go to the rules parser: saves still work, understanding is by rules |
| Speech | Sarvam, topped up by QR | None beyond the main path |

Dropped, and why:
- **Gemini as the first model:** free-tier data is used for training, thinking cannot be switched off on current models, and the paid tier needs a $5 prepayment through a Cloud billing account. Since 28 Nov it is wired as the second provider, used only when Groq fails or is rate limited.
- **OpenAI:** no free tier.
- **OpenRouter free and Groq free:** both throttle at judging peaks.
- **App Runner:** closed to new customers since 30 Apr 2026.
- **Render and Koyeb free:** both sleep, and waking takes about a minute.

## Keys and the submission

| Rule | Why |
|---|---|
| Keys go only in `.env` (git ignores it) and in AWS Secrets Manager, where `npm run deploy:aws -- secrets` copies them from `.env`. Never in chat, a commit, the deck, the video or a `VITE_` variable | `VITE_` variables are built into the public web app |
| `docker compose up` needs no key: the organisers add none, and compose starts its own Postgres | The pass-or-fail check |
| Before the repo goes public, scan all history for keys (prefixes `gsk_`, `sk-`, `AIza`, and every key's first characters) | One leaked key costs money until it is revoked |
| Each provider: a spend limit or a prepaid balance with auto-recharge off, set above expected use. Check balances every morning to 13 Dec | An empty balance stops every request to that provider (Sarvam answers 402, Groq 400, Claude 400 with "credit balance"); the app switches the provider off for ten minutes and the next one answers |
| Rotate every key after the finale | The keys were shared across the team |
| For the deck's "dependencies": Sarvam down → typing still saves; Groq down → Gemini answers, and with both down the rules parser; Supabase down → the link is down until it returns, and the repo still runs locally | Asked by the submission form |

## Setup, in order

Keys go into `.env` straight from each console; the deploy script then copies the live ones into AWS Secrets Manager. Tell Claude "done"; it checks only whether each key is set, never its value.

1. **Sarvam** (no card for the credit)
   1. Open the quickstart, https://docs.sarvam.ai/api-reference-docs/getting-started/quickstart, and sign up from it.
   2. Create an API key under **API Keys**.
   3. Paste it into `.env` as `SARVAM_API_KEY`.
   4. Check the credit under Settings → Billing.
   5. Top up ₹1,000 by QR or card before 30 Nov, with auto-recharge off.
2. **Groq** (no card to start)
   1. Sign up at https://console.groq.com and create a key at https://console.groq.com/keys.
   2. Paste it into `.env` as `LLM_API_KEY`.
   3. The same key also runs the speech backup (Groq Whisper) when Sarvam is out of credit or failing. `WHISPER_MODEL` overrides the model; unchecked with a real key so far.
   4. Before the link goes to judges:
      - Upgrade at https://console.groq.com/settings/billing/plans. With an Indian address the card is charged at $1, $10, then every $100.
      - Add a $10 limit at https://console.groq.com/settings/billing/limits.
3. **Supabase** (no card)
   1. Sign up at https://supabase.com and create a project.
   2. Choose region **South Asia (Mumbai)** and a strong database password, kept in a password manager.
   3. Open **Connect** and copy the **Session pooler** URI. It is the IPv4 one, on port 5432; the direct host is IPv6 only. This is the live `DATABASE_URL`.
   4. Nothing to switch off: the schema turns on row-level security for every table, so Supabase's web API sees no data. Turning off the **Data API** in the project's settings as well is optional.
   5. Put it in `.env` as `SUPABASE_DATABASE_URL`, not as `DATABASE_URL`, which points at the local database. The deploy script copies it into Secrets Manager as `DATABASE_URL` in step 4. Seeding scripts read `DATABASE_URL` only, so they cannot reach the live database by accident.
4. **AWS** (the team's account, with credits)
   1. Install the current AWS CLI v2 (`aws --version`; the Express Mode commands are missing from old ones) and sign in: `aws configure sso`, then `export AWS_PROFILE=<profile>`.
   2. Add a budget alert in AWS Budgets, at an amount you choose.
   3. Make sure `.env` holds the live keys: `SUPABASE_DATABASE_URL`, `SARVAM_API_KEY`, `LLM_API_KEY` and `GEMINI_API_KEY`. The Claude key never goes to AWS.
   4. Run `npm run deploy:aws -- check`, then `all --dry-run` to read what it would do. Claude runs the real `all` only on your go-ahead. It makes two IAM roles, one secret per key, an ECR repository and the Express Mode service, with one task and `TRUST_PROXY=true`.
   5. The first deploy takes 5 to 10 minutes. `status` prints the address, `https://<name>.ecs.ap-south-1.on.aws`. Make `infra/aws/deploy.env` (`cp infra/aws/deploy.env.example infra/aws/deploy.env`; git ignores it, and it does not exist until you do), put the address in it as `LIVE_URL` and run `service` again.
   Everything about it, and what is still unverified: [infra/aws/README.md](../../infra/aws/README.md).
5. **UptimeRobot**: add a 5-minute HTTP check on `https://<the AWS address>/api/health` once the link exists.
6. **Deepgram** (optional, no card): sign up at https://console.deepgram.com. Only if Sarvam fails phone test T1.
7. **Gemini** (no card): create a key at https://aistudio.google.com/apikey and paste it into `.env` as `GEMINI_API_KEY`. It answers when Groq fails or is rate limited, and the deployed link uses it.
8. **Claude** (optional, local runs only): create an API key at https://console.anthropic.com/settings/keys, add credits there (an API key is paid from those credits, not from a Claude app plan), and paste it into `.env` as `ANTHROPIC_API_KEY`. With a key set Claude goes first, and Groq and Gemini are its fallbacks. At about $0.10 per million input tokens a sentence costs a fraction of a cent. Claude has only been tested against a fake so far: a real key is needed to confirm it.

## What changed in the design

| Change | Where |
|---|---|
| Database on Supabase Mumbai, not Neon; the host on AWS (ECS Express Mode) in Mumbai, not Google Cloud Run (28 Nov) | Specs and system design §12, plan decisions 18 and 21, `docs/product/design-decisions.md` |
| `/api/health` runs `SELECT 1`, so the uptime check keeps Supabase active; one ECS task stays running | System design §12 "Uptime" and "Cold start" |
| The model adapter sends `response_format` (strict JSON schema) and `reasoning_effort: "low"`; the default model is `openai/gpt-oss-20b`; T5 compares it with `openai/gpt-oss-120b` and Sarvam's model | Plan decision 11 and Task D2 |
| T1 also compares Sarvam's `codemix` and `translit` modes | System design §15 |
| Every table has row-level security on, with no policies | System design §12, plan decision 23 |
| Local runs use Docker Desktop, not Podman | README |
| The shared Sarvam counter defaults to 300 a day | Plan open question 2 |
| Clips stop before 30 s (Sarvam's limit for short audio); ours stop at 25 s | Already true |

## Not checked

- Real round-trip times from Mumbai for Sarvam and Groq: phone tests T1 and T5 measure them.
- Hinglish accuracy on our own sentences: T5.
- Whether Supabase gives Postgres 17 (the schema needs nothing newer than 15).
- The TLS settings the live `DATABASE_URL` needs with node-postgres: checked at the first connection.
- Whether the uptime check counts as activity for Supabase, and UptimeRobot's free plan itself.
- Sarvam's top-up methods beyond "QR or card", and its data policy.
- That ECS Express Mode runs in `ap-south-1`, that AWS accepts the deploy script's calls, and the real daily cost: [infra/aws/README.md](../../infra/aws/README.md), "Not yet verified".
- Claude against its real API: the request shape follows Anthropic's documentation and is tested against a fake only.

## Sources

- Sarvam:
  - https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe
  - https://docs.sarvam.ai/api/pricing
  - https://docs.sarvam.ai/api-reference-docs/ratelimits
  - https://docs.sarvam.ai/api-reference-docs/getting-started/models/saaras
  - https://docs.sarvam.ai/api/platform/billing
  - https://docs.sarvam.ai/api/platform/faq
- Groq:
  - https://console.groq.com/docs/rate-limits
  - https://console.groq.com/docs/models
  - https://console.groq.com/docs/structured-outputs
  - https://console.groq.com/docs/deprecations
  - https://console.groq.com/docs/billing-faqs
  - https://console.groq.com/docs/spend-limits
  - https://console.groq.com/docs/your-data
- Gemini:
  - https://aistudio.google.com/apikey
  - https://ai.google.dev/gemini-api/docs/pricing
  - https://ai.google.dev/gemini-api/docs/thinking
  - https://ai.google.dev/gemini-api/terms
- Cloud Run (the host until 28 Nov, now the fallback):
  - https://cloud.google.com/run/pricing
  - https://docs.cloud.google.com/free/docs/free-cloud-features
  - https://docs.cloud.google.com/run/docs/configuring/min-instances
  - https://docs.cloud.google.com/run/docs/configuring/services/secrets
- AWS:
  - https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-getting-started.html
  - https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-work.html
  - https://docs.aws.amazon.com/cli/latest/reference/ecs/create-express-gateway-service.html
  - https://docs.aws.amazon.com/cli/latest/reference/ecs/update-express-gateway-service.html
  - https://docs.aws.amazon.com/AmazonECS/latest/developerguide/specifying-sensitive-data-secrets.html
  - https://aws.amazon.com/lightsail/pricing/
  - https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html
- Supabase:
  - https://supabase.com/pricing
  - https://supabase.com/docs/guides/platform/regions
  - https://supabase.com/docs/guides/database/connecting-to-postgres
- Neon:
  - https://neon.com/pricing
  - https://neon.com/docs/introduction/regions
  - https://neon.com/docs/introduction/scale-to-zero
- Other hosts:
  - https://railway.com/pricing
  - https://render.com/docs/free
- Deepgram:
  - https://deepgram.com/pricing
  - https://developers.deepgram.com/docs/pre-recorded-audio

## Before the demo: what the checks do not prove

- `GET /api/health` and `scripts/smoke.sh` use typed text, so the rules parser answers; a wrong Groq, Gemini or Sarvam key, or an empty balance, still shows green. Before judges arrive, say one sentence by voice and read the `engine` in the sent reply, and check the Sarvam and Groq balances.
- Run `scripts/smoke.sh` only against a freshly seeded database and not with a login someone is using: it taps Undo on the last change of the user it logs in as.
- One user may send 40 sentences a minute (`LIMITS.sayPerUser`); more answers 429 with `Retry-After`. The provider daily caps are in `config.ts`.
- Do not deploy during judging: the login limits and provider switches live in memory and reset with the task.

