# KaamKosh infrastructure: picks and setup

Researched 27 Nov 2026 from each provider's official pages (sources at the end), except UptimeRobot, which was not researched. Costs marked "estimate" are worked out from listed rates; no provider states them. Wilson approved these picks on 27 Nov night, and the specs, system design and backend plan follow them. Nothing here has been tried with a real key yet.

## The picks

| Part | Pick | Free? | Why | Fallback |
|---|---|---|---|---|
| Speech to text | **Sarvam `saaras:v4`**, `language_code=hi-IN`, up to 50 `keyterms`; `mode` is `codemix` (Hindi words in Devanagari) or `translit` (all Latin), picked by phone test T1 | ₹100 credit (about 1,200 clips of 10 s), then ₹0.49 a minute | Built for Indian languages and code-mixing; the only one checked with a setting for Latin-letter Hinglish (the rules parser reads both scripts); takes customer and vehicle names as key terms; 60 requests a minute on the lowest plan | Typing, as designed. Optional: Deepgram Nova-3, $200 free with no card, but its Hindi script output is unconfirmed |
| AI model | **Groq, `openai/gpt-oss-20b`**, strict JSON schema, `reasoning_effort: "low"` | The free tier is enough only for a first try: at our prompt size it allows about 3 sentences a minute and 70 a day per model, for the whole team. The Developer tier (card): 1,000 requests a minute, under $2 for the whole judging window (estimate). Upgrade at sign-up if a card is at hand | The fastest option checked; OpenAI-compatible; strict JSON schema; data not kept by default | T5 also tries `openai/gpt-oss-120b` (same key) and Sarvam's `sarvam-105b-conversations` (the Sarvam key, a different model family). The rules parser answers whenever the model fails or is throttled |
| Host | **Google Cloud Run, Mumbai (`asia-south1`)**, one instance kept warm | Paid by the $300 free-trial credit (90 days, no automatic charges); about $5 to $7 to 13 Dec (estimate) | Runs our Docker image as is, HTTPS included, secrets in Secret Manager, deploy is one command, region in India | A friend's AWS: Lightsail container, Micro, Mumbai, about $5 to 13 Dec; keys sit as plain settings the friend can see |
| Database | **Supabase free, Mumbai (`ap-south-1`)**, if new free projects can pick Mumbai (unconfirmed); else Singapore, and Cloud Run moves to Singapore with it | Free: 500 MB, always on | Same city as the app; does not sleep every 5 minutes as Neon's free plan does (Neon has no Mumbai region either). Pauses only after a week with no activity, which the uptime check should prevent | Neon free, Singapore, with a first-request wake-up delay |
| Uptime check | **UptimeRobot free** (not researched), every 5 minutes on `/api/health` | Free | Keeps Supabase active and tells us within minutes if the link is down | Any free checker |

**One card is needed**, from any team member: for the Google Cloud trial and Groq's Developer tier. Indian cards must have online and international use switched on. Everything else starts free. Expected spend to 13 Dec: Groq under $2, Sarvam a ₹1,000 top-up, Google covered by the trial credit.

**Sarvam balance.** Judges' sentences are not counted toward the shared daily counter, so the balance must cover both. With ₹1,100 (the credit plus ₹1,000) and the shared counter at 300 sentences a day (about ₹25 a day, ₹400 to 13 Dec), about ₹700 is left for judges: roughly 8,000 clips of 10 s.

**If no one has a card.** Everything below works without one, with more risk:

| Part | No-card choice | Risk |
|---|---|---|
| Host and database | Railway's Full Trial (GitHub-verified account): the app and Railway's Postgres in one project, Singapore | $5 of credit, 30 days from sign-up; about $2 to $4 used by 13 Dec (estimate, unconfirmed); Singapore, not Mumbai. A Limited Trial blocks outbound calls, so the account must be verified |
| AI model | Sarvam's `sarvam-105b-conversations` on the Sarvam key (₹10 in, ₹25 out per million tokens; 60 a minute), or Groq's free tier | Sarvam's model speed is unmeasured. On Groq free, sentences past about 3 a minute go to the rules parser: saves still work, understanding is by rules |
| Speech | Sarvam, topped up by QR | None beyond the main path |

Dropped, and why:
- **Gemini:** free-tier data is used for training, thinking cannot be switched off on current models, and the paid tier needs a $5 prepayment through a Cloud billing account.
- **OpenAI:** no free tier.
- **OpenRouter free and Groq free:** both throttle at judging peaks.
- **App Runner:** closed to new customers since 30 Apr 2026.
- **Render and Koyeb free:** both sleep, and waking takes about a minute.

## Keys and the submission

| Rule | Why |
|---|---|
| Keys go only in `.env` (git ignores it) and in Google Secret Manager. Never in chat, a commit, the deck, the video or a `VITE_` variable | `VITE_` variables are built into the public web app |
| `docker compose up` needs no key: the organisers add none, and compose starts its own Postgres | The pass-or-fail check |
| Before the repo goes public, scan all history for keys (prefixes `gsk_`, `sk-`, `AIza`, and every key's first characters) | One leaked key costs money until it is revoked |
| Each provider: a spend limit or a prepaid balance with auto-recharge off, set above expected use. Check balances every morning to 13 Dec | An empty balance stops every request (Sarvam answers 402, Groq 400) |
| Rotate every key after the finale | The keys were shared across the team |
| For the deck's "dependencies": Sarvam down → typing still saves; Groq down → the rules parser answers; Supabase down → the link is down until it returns, and the repo still runs locally | Asked by the submission form |

## Setup, in order

Keys go into `.env` or Secret Manager straight from each console. Tell Claude "done"; it checks only whether each key is set, never its value.

1. **Sarvam** (no card for the credit)
   1. Open the quickstart, https://docs.sarvam.ai/api-reference-docs/getting-started/quickstart, and sign up from it.
   2. Create an API key under **API Keys**.
   3. Paste it into `.env` as `SARVAM_API_KEY`.
   4. Check the credit under Settings → Billing.
   5. Top up ₹1,000 by QR or card before 30 Nov, with auto-recharge off.
2. **Groq** (no card to start)
   1. Sign up at https://console.groq.com and create a key at https://console.groq.com/keys.
   2. Paste it into `.env` as `LLM_API_KEY`.
   3. Before the link goes to judges:
      - Upgrade at https://console.groq.com/settings/billing/plans. With an Indian address the card is charged at $1, $10, then every $100.
      - Add a $10 limit at https://console.groq.com/settings/billing/limits.
3. **Supabase** (no card)
   1. Sign up at https://supabase.com and create a project.
   2. Choose region **South Asia (Mumbai)** and a strong database password, kept in a password manager.
   3. Open **Connect** and copy the **Session pooler** URI. It is the IPv4 one, on port 5432; the direct host is IPv6 only. This is the live `DATABASE_URL`.
   4. Nothing to switch off: the schema turns on row-level security for every table, so Supabase's web API sees no data. Turning off the **Data API** in the project's settings as well is optional.
   5. Keep it out of `.env`, which points at the local database. It goes in Secret Manager in step 4, and in a shell only when reseeding the live link.
4. **Google Cloud** (card)
   1. Start the free trial at https://console.cloud.google.com.
   2. Create a project `kaamkosh` and add a $10 budget alert.
   3. In **Secret Manager**, add `SARVAM_API_KEY`, `LLM_API_KEY` and `DATABASE_URL`.
   4. Install the gcloud CLI and run `gcloud auth login` yourself.
   5. Claude runs the deploy only on your go-ahead. It turns on Cloud Run, Cloud Build, Artifact Registry and Secret Manager, gives the service access to the three secrets, and runs `gcloud run deploy kaamkosh --source . --region asia-south1 --min-instances 1 --max-instances 1 --allow-unauthenticated --set-env-vars TRUST_PROXY=true` with the three secrets attached.
5. **UptimeRobot**: add a 5-minute HTTP check on `https://<the Cloud Run address>/api/health` once the link exists.
6. **Deepgram** (optional, no card): sign up at https://console.deepgram.com. Only if Sarvam fails phone test T1.

## What changed in the design

| Change | Where |
|---|---|
| Database on Supabase Mumbai, not Neon; Cloud Run in Mumbai | Specs and system design §12, plan decisions 18 and 21 |
| `/api/health` runs `SELECT 1`, so the uptime check keeps Supabase active; Cloud Run stays warm with one instance | System design §12 "Uptime" and "Cold start" |
| The model adapter sends `response_format` (strict JSON schema) and `reasoning_effort: "low"`; the default model is `openai/gpt-oss-20b`; T5 compares it with `openai/gpt-oss-120b` and Sarvam's model | Plan decision 11 and Task D2 |
| T1 also compares Sarvam's `codemix` and `translit` modes | System design §15 |
| Every table has row-level security on, with no policies | System design §12, plan decision 23 |
| Local runs use Docker Desktop, not Podman | README |
| The shared Sarvam counter defaults to 300 a day | Plan open question 2 |
| Clips stop before 30 s (Sarvam's limit for short audio); ours stop at 25 s | Already true |

## Not checked

- Real round-trip times from Mumbai for Sarvam and Groq: phone tests T1 and T5 measure them.
- Hinglish accuracy on our own sentences: T5.
- Whether new free Supabase projects can pick Mumbai.
- Whether Supabase gives Postgres 17 (the schema needs nothing newer than 15).
- The TLS settings the live `DATABASE_URL` needs with node-postgres: checked at the first connection.
- Whether the uptime check counts as activity for Supabase, and UptimeRobot's free plan itself.
- Whether an Indian card passes Google's sign-up check.
- Sarvam's top-up methods beyond "QR or card", and its data policy.
- Whether Cloud Run's free tier offsets the kept-warm charge (the credit covers it either way).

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
  - https://ai.google.dev/gemini-api/docs/pricing
  - https://ai.google.dev/gemini-api/docs/thinking
  - https://ai.google.dev/gemini-api/terms
- Cloud Run:
  - https://cloud.google.com/run/pricing
  - https://docs.cloud.google.com/free/docs/free-cloud-features
  - https://docs.cloud.google.com/run/docs/configuring/min-instances
  - https://docs.cloud.google.com/run/docs/configuring/services/secrets
- AWS:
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
