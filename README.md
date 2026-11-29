<div align="center">

# KaamKosh

### Hands busy. Just say it.

**The job and money register for India's small repair shops, by voice.**
Say one sentence in Hindi, Hinglish or English. The job, the tasks, the bill, the advance and the balance are saved.

![Node 24](https://img.shields.io/badge/Node-24-0f766e?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-0f766e?logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/API-Fastify-0b1110?logo=fastify&logoColor=white)
![Postgres](https://img.shields.io/badge/DB-Postgres%2017-0f766e?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/App-React%2019%20PWA-0b1110?logo=react&logoColor=2dd4bf)
![Tests](https://img.shields.io/badge/tests-2%2C784%20passing-15803d)
![Languages](https://img.shields.io/badge/languages-5-0f766e)
![Voice](https://img.shields.io/badge/voice-Sarvam%20%2B%20Web%20Speech-0b1110)

[Why](#why) · [Features](#what-it-does) · [Voice](#how-one-sentence-becomes-a-job) · [Architecture](#architecture) · [Use it well](#using-it-well) · [Run it](#run-it-locally) · [Deploy](#deploy) · [Docs](#documentation)

<sub>**Built for** Indian tradespeople who run their work from a phone and a memory, at the **Wispr Flow voice hackathon**, by team **Shard Spartans**.</sub>

<img src="docs/assets/s-hero.png" alt="KaamKosh on a phone: the jobs list with the Hands-free switch listening for Hey KaamKosh" width="240" />

</div>

---

## Why

A mechanic, an electrician or an AC repairer finishes a job with oily hands. They will not fill a form. They will say:

> **"Sharma ji ki Swift, brake pad badle, 1500, 500 advance mila."**

KaamKosh turns that sentence into a record: the customer, the vehicle, the work, the bill, the advance and the **₹1,000 still due**. It reads the facts back, saves them, and keeps a register that shows who still owes money, what each job really earned, and a **Work Passport** a technician can show to the next employer.

| The need                                                   | The number                       |
| ---------------------------------------------------------- | -------------------------------- |
| People in electrical, electronic and vehicle-repair trades | **70 lakh** (52 lakh + 18 lakh+) |
| Indians who do not speak English                           | **89 in 100**                    |
| Scheduled languages                                        | **22**                           |
| Where the books live today                                 | A notebook, a voice note, memory |

_Sources of the first three rows: ILO, NCAER, Census 2011, as cited in the [pitch deck](docs/pitch/KaamKosh-pitch-deck.html)._

Notebooks and WhatsApp voice notes give no totals. Ledger apps (Khatabook, OkCredit, Vyapar) ask for typing, in English. KaamKosh is the one where you say it once and get **profit and dues** back.

<div align="center">
<img src="docs/assets/s-bill.png" alt="A saved job card with tasks, charged, parts and profit" width="200" />
<img src="docs/assets/s-manager.png" alt="Manager home: waiting for OK, cost requests" width="200" />
<img src="docs/assets/s-insights.png" alt="Insights: money by month" width="200" />
<img src="docs/assets/hindi.png" alt="The same app in Hindi" width="200" />
</div>

## What it does

### Solo owner: money first

- **Say a job, it is saved.** Customer, tasks with prices, parts cost, advance, discount, visit day.
- **Charge, cost, profit or loss** on every job card and in every list.
- **Pending money**: who owes what, a bill or a reminder ready for WhatsApp, a UPI link.
- **Ask your books** in your own language: "kiska paisa baaki hai?", "is mahine kitna kamaya?".
- **Insights**: earned, spent, kept and pending, month by month; PDF and CSV export.
- **Fix or undo by voice**: "nahi, 1200", "hata do".

### Manager of a service centre

- **Waiting for OK**: technicians' finished jobs, confirmed one by one or all at once.
- **Cost requests** ("needs a battery, 4,500") approved or declined without stopping the work.
- **Team today**: who has what open, what is late, what is pending.
- **Team code** so technicians join the shop at sign-up.

### Technician: no shop money, ever

- **My work**: just the technician's own jobs. No prices, totals or Hisaab; the server refuses them (403).
- **Work Passport**: a public page of jobs the employer confirmed, work types and since-when. It never shows a customer, a price or a phone number.

### Everyone

- **Five languages** in the app: हिन्दी, English, ಕನ್ನಡ, বাংলা, தமிழ். Hindi is the default.
- **Installs from the browser** on a phone, works full screen, updates itself.
- **Safe to retry**: the same sentence sent twice saves once.

## How one sentence becomes a job

1. **Hands-free**: say "Hey KaamKosh" and keep talking, or press the mic once.
2. **Speak the job**, in one breath. Names, amounts, how it was paid, a change of mind inside the sentence all work: _"1200, matlab 1500"_ saves 1500.
3. **Hear it read back.** The reply comes in the script you spoke, and the sentence is shown with the amounts, names and numbers it heard marked, so a wrong one is caught at a glance.
4. **It saves itself** after 4 seconds of silence. Say "haan" to save now, "nahi" to cancel, "hata do" to take it back.

The model never saves a rupee you did not say. A code check compares every amount, status and name against what the rules found in your words, and refuses what is not there. With no key at all the rules parser answers alone, so the app still works.

## See it

<table>
<tr>
<td align="center"><img src="docs/assets/s-hero.png" width="200" alt="Jobs list with the Hands-free switch"/><br/><sub><b>Hands-free</b><br/>say "Hey KaamKosh"</sub></td>
<td align="center"><img src="docs/assets/s-bill.png" width="200" alt="A job's bill: tasks, charged, cost, profit"/><br/><sub><b>The bill</b><br/>tasks, cost, profit</sub></td>
<td align="center"><img src="docs/assets/s-insights.png" width="200" alt="Insights"/><br/><sub><b>Insights</b><br/>ask about your money</sub></td>
<td align="center"><img src="docs/assets/s-raju.png" width="200" alt="Technician: My work"/><br/><sub><b>Technician</b><br/>no shop money, ever</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/assets/s-manager.png" width="200" alt="Manager"/><br/><sub><b>Manager</b><br/>approvals, assign</sub></td>
<td align="center"><img src="docs/assets/s-passport.png" width="200" alt="Work Passport"/><br/><sub><b>Work Passport</b><br/>proof of work</sub></td>
<td align="center"><img src="docs/assets/hindi.png" width="200" alt="Hindi"/><br/><sub><b>Hindi</b></sub></td>
<td align="center"><img src="docs/assets/kannada.png" width="200" alt="Kannada"/><br/><sub><b>Kannada</b></sub></td>
</tr>
</table>

<p align="center"><img src="docs/assets/s-web-home.png" width="92%" alt="The web app: home for a service centre"/></p>

## Architecture

<p align="center"><img src="docs/assets/charts/architecture.svg" alt="KaamKosh architecture: the phone or laptop app, the Cloud Run container with the API, speech to text, say pipeline and model readers, and Supabase Postgres" width="100%"/></p>

The API and the built web app ship in **one container** from [`infra/Dockerfile`](infra/Dockerfile): the API serves the app, so there is one origin and no CORS. Locally, `docker compose` runs Postgres 17, the API and an nginx front; tests run on PGlite, so no database is needed to run them.

### One spoken sentence, end to end

<p align="center"><img src="docs/assets/charts/sentence-flow.svg" alt="One spoken sentence: speak, hear, read, check, read back, save" width="100%"/></p>

<details><summary>The full request sequence</summary>

```mermaid
sequenceDiagram
  autonumber
  participant U as Shop owner
  participant A as App (PWA)
  participant S as API: POST /api/say
  participant T as Speech to text
  participant M as Model reader
  participant D as Postgres

  U->>A: "Hey KaamKosh, Michael ke ghar TV repair 1000, fan 500, advance 300"
  A->>S: audio or text, client_id, hold=true
  S->>S: claim client_id (a retry replays, never saves twice)
  opt audio
    S->>T: Sarvam saaras (Whisper if it fails)
    T-->>S: transcript
  end
  S->>S: fast rules, then the rules parser (the ceiling)
  S->>M: Groq, then Gemini, only if the rules need help
  M-->>S: a reading of the sentence
  S->>S: checks by code: no invented rupees, names or statuses
  S->>S: resolve customer, vehicle, job
  S->>D: preview inside BEGIN ... ROLLBACK
  S-->>A: held: read-back, heard spans, receipt
  A-->>U: reads it back aloud
  U-->>A: silence for 4 s (or "haan")
  A->>S: commit the held save
  S->>D: save: one transaction under the shop's advisory lock
  S-->>A: saved card, receipt, Undo
```

</details>

**The server prepares everything the screens show**: Indian money grouping (`₹12,34,567`), dates in both scripts, status and payment labels, ready sentences. The frontend only draws.

## Tech stack

| Layer         | Choice                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------- |
| App           | React 19, Vite 8, Tailwind 4, React Router 7, TanStack Query, installable PWA                   |
| API           | Node 24, Fastify, TypeScript (strict), one workspace shared with the app (`shared/`)            |
| Database      | Postgres 17 (Supabase in production, a container locally, PGlite in tests)                      |
| Speech        | Browser Web Speech for the wake word and a keyless fallback; Sarvam saaras; Groq Whisper backup |
| Understanding | Rules parser first; Groq then Gemini (Claude too on a developer machine); checks by code        |
| Hosting       | Google Cloud Run in Mumbai; an AWS ECS Express Mode deploy script is also in the repo           |
| Quality       | Biome, `tsc`, `node:test` for the API, Vitest for the app, a shell smoke test, GitHub Actions   |

## By the numbers

<p align="center"><img src="docs/assets/charts/chart-tests.svg" alt="Tests by package" width="100%"/></p>
<p align="center"><img src="docs/assets/charts/chart-corpus.svg" alt="Corpus by language" width="100%"/></p>
<p align="center"><img src="docs/assets/charts/chart-categories.svg" alt="Corpus by category" width="100%"/></p>
<p align="center"><img src="docs/assets/charts/chart-code.svg" alt="Source lines by package" width="60%"/></p>

All measured from this repository (`npm run check`, and counts of the files named).

| What                                         | Number                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Tests passing in `npm run check`             | **2,784** (backend 963, frontend 1,790, shared 3, infra 28); 5 more backend tests need a real Postgres and run in CI |
| Languages in the app                         | **5** (hi, en, kn, bn, ta)                                                                                           |
| Languages the rules read                     | Hindi, Hinglish, English, Kannada, Bengali, Tamil                                                                    |
| Say-pipeline sentence corpus                 | **1,697** labelled sentences across 6 language styles and 9 categories                                               |
| Number-word phrases                          | **471** (Kannada, Bengali, Tamil)                                                                                    |
| Golden set (Hindi, Hinglish, English, Indic) | **474** sentences, held by a ratchet: a pass may never become a fail                                                 |
| Coverage matrix                              | **70** cells: every action, by role, in each script it is said in                                                    |
| API routes                                   | **36**                                                                                                               |
| Roles                                        | **3** (solo owner, manager, technician)                                                                              |
| Source lines                                 | **about 115,000** (frontend 71.9k, backend 40.2k, infra 1.9k, shared 1.2k), tests included                           |
| Tracked files                                | **840+**                                                                                                             |

## Using it well

### Voice tips

- **Say the whole job in one breath**: who, what, how much, and what you got. Names are matched to your own customers and vehicles, and the app learns the spelling you correct.
- **Say amounts any way**: _1500_, _pandrah sau_, _dedh hazaar_, _sava do hazaar_, _saadhe aath sau_, _2.5k_, _1.5 lakh_, _fifteen hundred_.
- **Say how it was paid** (cash, GPay, PhonePe, UPI). It is read as a payment, never filed as work.
- **Change your mind mid-sentence**: "1200, matlab 1500" keeps 1500.
- **A question on the mic is answered on the mic**: "kiska paisa baaki hai?" is a question, not a job.
- A wrong guess is never lost: the old value stays in the job's change log.

### Sentences that really work

These are from the project's golden set and sample lines, all read correctly by the rules.

| You say                                                        | What you get                                        |
| -------------------------------------------------------------- | --------------------------------------------------- |
| `Michael ke ghar TV repair 1000, fan 500, advance 300`         | Three tasks, ₹1,500 total, ₹300 advance, ₹1,200 due |
| `Michael ne 500 aur diye`                                      | A payment of ₹500 on the same job                   |
| `Sharma ji ki Swift, brake pad badle, pandrah sau rupaye`      | A ₹1,500 charge on Sharma ji's Swift                |
| `Sharma ji ki WagonR ka kaam ho gaya, 1800 ka bill, 1000 mile` | Job done, ₹1,800 billed, ₹1,000 received, ₹800 due  |
| `Iyer ji ki i20 ka AC compressor kharab hai, 8000 lagega`      | An estimate of ₹8,000 on the job                    |
| `Khan sahab ki Splendor ke 800 cash mil gaye`                  | ₹800 received in cash                               |
| `Mehta ji ke ghar MCB badli ₹350`                              | A job at Mehta ji's home                            |
| `kiska paisa baaki hai?`                                       | Who owes you, with the total                        |
| `kitne job late hain?` (manager)                               | A count, answered in the same reply                 |
| `mera aaj ka kaam` (technician)                                | Today's own jobs                                    |
| `nahi, 1200`                                                   | Corrects the amount of the job just saved           |

The app also shows a "Try saying" line for the screen you are on.

### Shortcuts

| On the web app         | Does                                    |
| ---------------------- | --------------------------------------- |
| **Space**              | Start talking; press again to stop      |
| **/**                  | Jump to the text box to type a sentence |
| **Ctrl Z** (**Cmd Z**) | Undo the save just shown                |
| **Esc**                | Close the reply                         |

### Hands-free

Turn on **Hands-free** (the switch next to the mic). KaamKosh then listens for **"Hey KaamKosh"**, takes the sentence that follows in the same breath, reads it back and saves it. While a read-back waits, say **"hata do"** to cancel. It works in Chrome on Android and on desktop, and keeps listening only while the app is open. Notes for demoing it: [`docs/demo/hands-free-demo.md`](docs/demo/hands-free-demo.md).

### Undo

- **Before it saves**: say "nahi" or "hata do" during the read-back.
- **After it saves**: press **Ctrl Z** / **Cmd Z**, tap Undo on the reply, or say "nahi, 1200" to correct the amount. Every change keeps its old value in the change log.

## Try it: sign up with any number

There are no shared logins. Open the app and sign up with **any 10-digit mobile number**. No SMS is sent: the sign-up screen **shows a pretend OTP** on the next step, and you type it back. That same code logs you in later, and the login screen shows it again for your number.

This is the default build. To hide the codes (a real launch, once SMS is wired), start the server with `SHOW_OTP=false`: the code then goes only to the server log. `SIGNUP_OTP_IN_REPLY=false` hides it on the sign-up screen alone.

A fresh account starts empty. Locally, `npm run seed:reset` wipes the database and loads the sample shops.

## Run it locally

Node 24 (`nvm use`) and Docker Desktop.

```bash
cp .env.example .env          # every key is optional: with none, typing and the rules parser still work
docker compose up -d --build  # db + api + web
open http://localhost:8080    # the app, with /api passed to the API: one origin
```

Or run the pieces for development:

```bash
docker compose up -d db
npm install
npm run dev:backend           # API on http://localhost:8080
npm run dev:frontend          # app on http://localhost:5173
VITE_API=mock npm run dev:frontend   # the app alone, answered by an in-browser mock
```

| Variable (in `.env`, never committed)                       | What it does                                                                                                                                                 |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                                              | Postgres. Local: `docker compose up -d db` (port 5442)                                                                                                       |
| `SARVAM_API_KEY`                                            | Speech to text. Empty: Groq's Whisper hears (needs `LLM_API_KEY`); neither: the mic falls back to the browser's own speech, or hides, and typing still works |
| `WHISPER_MODEL`                                             | Optional. Overrides the Whisper backup model                                                                                                                 |
| `ANTHROPIC_API_KEY`, `LLM_API_KEY` (Groq), `GEMINI_API_KEY` | Models, tried in that order. None: the rules parser answers alone                                                                                            |
| `LLM_ORDER`                                                 | Optional. Narrows or reorders the providers (the live link uses `groq,gemini`)                                                                               |
| `UPI_ID`                                                    | Adds a UPI pay link to bills and reminders                                                                                                                   |
| `LIVE_URL`                                                  | Base of the Work Passport link                                                                                                                               |
| `SHOW_OTP`, `SIGNUP_OTP_IN_REPLY`                           | `false` hides the pretend OTP (see above). Default: shown                                                                                                    |
| `API_BIND`, `WEB_PORT`, `API_PORT`                          | Network exposure and ports                                                                                                                                   |

Where to get each key and what it costs: [`docs/architecture/infra-setup.md`](docs/architecture/infra-setup.md).

### Test

```bash
npm run check          # Biome, types, and every test (API, app, shared, infra scripts)
scripts/smoke.sh       # end-to-end against a running stack
```

Set `DATABASE_URL` to a Postgres (as CI does) to run the 5 tests that need a real one.

## Deploy

The live app is one container on **Google Cloud Run** (Mumbai): the API and the built web app together. Pushing a branch whose name starts with `release-` builds the image and puts it live ([`infra/gcp/cloudbuild.yaml`](infra/gcp/cloudbuild.yaml)). The release build does not run the tests: get the change onto `main` and wait for CI first.

```bash
git checkout main && git pull
git checkout -b release-v1.0.2
git push -u origin release-v1.0.2          # the push is the deploy
curl https://<your-address>/api/health      # 200, with the mode and the features
scripts/smoke.sh https://<your-address>     # optional: saves a few lines and undoes each one
```

Roll back by sending all traffic to the previous revision in the Cloud Run console, or:

```bash
gcloud run revisions list --service=kaamkosh --region=asia-south1
gcloud run services update-traffic kaamkosh --region=asia-south1 --to-revisions=<revision>=100
```

| What changed                                                  | What to do                                                            |
| ------------------------------------------------------------- | --------------------------------------------------------------------- |
| Code in `frontend/`, `backend/` or `shared/`                  | Push a `release-*` branch                                             |
| The database schema (`backend/src/schema.sql`)                | Nothing extra: the server applies it when it starts                   |
| A key in `.env`                                               | `npm run deploy:gcp -- secrets`, then `npm run deploy:gcp -- service` |
| A setting in `infra/gcp/deploy.env` (`LIVE_URL`, `LLM_ORDER`) | `npm run deploy:gcp -- service`                                       |
| Anything, without Cloud Build                                 | `npm run deploy:gcp -- all` builds on this machine and deploys        |

Details and a local image test: [`infra/gcp/README.md`](infra/gcp/README.md). The same app can go to AWS (ECS Express Mode) with `npm run deploy:aws -- all`: see [`infra/aws/README.md`](infra/aws/README.md).

### Install it on a phone

KaamKosh installs from the browser, with no app store. Use the HTTPS address: the mic and the install both need it.

- **Android (Chrome)**: open the address, tap the **⋮** menu, then **Add to Home screen** or **Install app**.
- **iPhone and iPad (Safari)**: tap **Share**, then **Add to Home Screen**, then **Add**.
- **Allow the microphone** when asked, or the mic cannot hear. It stays logged in for 30 days of use.
- Updates arrive by themselves the next time the app opens online. With no connection it opens but cannot save.

## Repository layout

| Folder                  | What it holds                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [`backend/`](backend)   | The API (Fastify, Postgres/PGlite). `src/say/` is the understanding pipeline, `routes/` the HTTP surface, `insights/` Hisaab and Ask |
| [`frontend/`](frontend) | The installable web app (React, Vite, PWA). It draws what the API sends                                                              |
| [`shared/`](shared)     | Types, labels, trades and sample sentences used by every app                                                                         |
| [`canvas/`](canvas)     | The screen designs, one HTML file per screen, mobile and web, Hindi and English                                                      |
| [`docs/`](docs)         | Product, architecture, design, engineering, localisation and demo documents ([index](docs/README.md))                                |
| [`infra/`](infra)       | Dockerfiles, nginx, the Google Cloud and AWS deploys                                                                                 |
| [`scripts/`](scripts)   | `smoke.sh`, the end-to-end check run by CI and before a release                                                                      |

## Documentation

Everything is indexed in [`docs/README.md`](docs/README.md). The ones to open first:

| Doc                                                                                          | What it is                                         |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| [`docs/architecture/api_completion.md`](docs/architecture/api_completion.md)                 | **The API reference**, with a typical client flow  |
| [`docs/architecture/kaamkosh-system-design.md`](docs/architecture/kaamkosh-system-design.md) | System design: pipeline, rules, state, data model  |
| [`docs/product/kaamkosh-specs.md`](docs/product/kaamkosh-specs.md)                           | Product specs per screen                           |
| [`docs/engineering/frontend-handoff.md`](docs/engineering/frontend-handoff.md)               | What changed in the backend, for the frontend team |
| [`docs/engineering/bug-log.md`](docs/engineering/bug-log.md)                                 | Every bug found, and the rule it left              |
| [`docs/engineering/golden-set.md`](docs/engineering/golden-set.md)                           | The sentence set the models are measured with      |
| [`docs/architecture/coverage-matrix.md`](docs/architecture/coverage-matrix.md)               | What can be said, by role and situation            |
| [`docs/localisation/localisation-plan.md`](docs/localisation/localisation-plan.md)           | The five languages and what is still a draft       |
| [`docs/pitch/KaamKosh-pitch-deck.html`](docs/pitch/KaamKosh-pitch-deck.html)                 | The pitch deck                                     |

<div align="center"><sub>Hands busy. Just say it.</sub></div>
