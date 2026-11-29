<div align="center">

# 🎙️ KaamKosh

### _Manage Work. Remember Work. Prove Work._

**A voice-first job register for Indian trade shops.**
Say one sentence in Hindi, Hinglish or English. The job, the priced tasks, the bill, the advance and the balance are saved.

![Node](https://img.shields.io/badge/Node-24-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/API-Fastify-000000?logo=fastify&logoColor=white)
![Postgres](https://img.shields.io/badge/DB-Postgres-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/App-React%20%2B%20Vite-61DAFB?logo=react&logoColor=black)
![Voice](https://img.shields.io/badge/Voice-Sarvam%20STT-7d52f4)
![Tests](https://img.shields.io/badge/backend%20tests-659%20passing-brightgreen)
![Languages](https://img.shields.io/badge/हिं%20%7C%20EN-both%20scripts-orange)

[The idea](#-the-idea) · [Try it](#-try-it-in-2-minutes) · [How it works](#-how-it-works) · [Features](#-what-it-does) · [API](#-api-at-a-glance) · [Run it](#-run-it) · [Docs](#-documentation) · [Roadmap](#-status-and-roadmap)

</div>

---

## 💡 The idea

A mechanic, an electrician or an AC repairer finishes a job with oily hands. They will not fill a form. They _will_ say:

> **"Sharma ji ki Swift, brake pad badle, 1500, 500 advance mila."**

KaamKosh turns that sentence into a job record: the customer, the vehicle, the work, the bill, the advance and the **₹1,000 still due**. It then reads the facts back, saves them, and tells the user what to do next. The result is a register that remembers every job, shows who still owes money, and gives each technician a **Work Passport** they can show to the next employer.

| Before (notebook, memory, WhatsApp)            | With KaamKosh                                      |
| ---------------------------------------------- | -------------------------------------------------- |
| Jobs forgotten, money lost                     | Every sentence becomes a record                    |
| "Kitna baaki hai?" means digging through pages | Ask the mic and hear the answer                    |
| A technician's skill cannot be proved          | A shareable Work Passport, stamped by the employer |
| Typing in English on a small screen            | Speak in your own language                         |

## 🚀 Try it in 2 minutes

```bash
cp .env.example .env          # keys are optional: with none, typing and the rules parser still work
docker compose up -d --build  # db + api + web
open http://localhost:8080
```

Seeded logins (mobile / OTP):

| Who           | Role                                    | Mobile                     | OTP            |
| ------------- | --------------------------------------- | -------------------------- | -------------- |
| **Imran**     | Solo owner (money first)                | `9000000001`               | `1111`         |
| **Meena**     | Shop manager (approvals, cost requests) | `9000000002`               | `2222`         |
| **Raju**      | Technician (My work, Work Passport)     | `9000000003`               | `3333`         |
| Salim, Deepak | Team technicians                        | `9000000004`, `9000000005` | `4444`, `5555` |

**New sign-ups.** No SMS is wired, so a new person's code goes to the server log (`sign-up OTP issued`). For a demo build where people sign up themselves, start the server with `SIGNUP_OTP_IN_REPLY=true`: the code then shows on the sign-up screen. Never set it on a public link.

**A 30-second demo** (type it or say it, as Imran):

1. `Michael ke ghar TV repair 1000, fan 500, advance 300` → three tasks, a total of ₹1,500, ₹300 advance, ₹1,200 due, chip _Part paid_.
2. `Michael ne 500 aur diye` → ₹800 received, ₹700 due.
3. `kiska paisa baaki hai?` → who still owes, with the total; each row has a ready WhatsApp reminder from `GET /api/jobs/:id/bill?kind=remind`.
4. `nahi, 1200` → the amount is corrected and the old value is kept in the change log. **Undo** is one tap.

## 🧠 How it works

```mermaid
flowchart LR
  A[🎙️ Voice or text] --> B[Speech to text<br/>Sarvam, Whisper backup]
  B --> C{Fast rule?}
  C -- yes --> F
  C -- no --> D[Rules parser<br/>the ceiling]
  D --> E[Model reads it<br/>Claude → Groq → Gemini]
  E --> G[Checks by code<br/>no invented rupees]
  D --> G
  G --> F[Resolve the job<br/>customer, vehicle, plate]
  F --> H[(Postgres<br/>one transaction,<br/>shop lock)]
  H --> I[Receipt + reply<br/>both scripts]
  I --> J[📱 App draws it]
```

**Rules are the ceiling.** The model may help read a sentence, but a **code check** compares every amount, status and name against what the rules saw in the words. A model can never save a rupee the speaker did not say. With no key at all, the rules parser answers alone.

**Read back, then save.** With `hold=true` the server previews the save by running it in a transaction and rolling it back, replies with the read-back, and waits: "haan" or a tap saves at once, "nahi" cancels, the app commits after 4 seconds of silence (the server saves it after 20 s if the app never calls).

**One reply that answers everything.** Every response carries a `receipt`: _what happened, what changed (before → after), success or failure and why, and the next actions_. The user never has to ask "did that work?".

**The server prepares everything the screens show.** Indian money grouping (`₹12,34,567`), dates and times in both scripts, status and payment labels, ready sentences. The frontend only draws.

```mermaid
sequenceDiagram
  participant App
  participant API as POST /api/say
  participant DB as Postgres
  App->>API: audio or text + client_id + hold=true
  API->>API: claim client_id (once only)
  API->>API: STT → rules → model → checks
  API->>DB: preview (BEGIN … ROLLBACK)
  API-->>App: held + receipt + heard spans
  App->>API: POST /api/held/:id/commit (or "haan")
  API->>DB: save (one tx, advisory lock)
  API-->>App: saved card + receipt + Undo
```

## ✨ What it does

<table>
<tr><td width="50%" valign="top">

### 🎙️ Voice-first

- Hindi, Hinglish and English, in Devanagari or Latin script
- Indian numbers: _dedh hazaar_, _sava do hazaar_, _saadhe aath sau_, `₹1,500/-`, `2.5k`, `1.5 lakh`, _fifteen hundred_
- A change of mind inside a sentence: _"1200, matlab 1500"_ → 1500
- Places and landmarks: _Sector 12_, _Block C Rohini_, _mandir ke paas_
- How it was paid (GPay, PhonePe, UPI, cash) is read, never filed as work
- Spoken _haan / nahi_ answers a read-back; a question on the mic is answered by the mic
- The reply comes back in the script the speaker used (`reply_lang`)

</td><td width="50%" valign="top">

### 💰 Money that adds up

- Priced tasks as line items with a total and per-task minutes
- Advance, part payment, discount, restatement and **due**, always derived
- `Paid`, `Part paid`, `Pending` chips with icon and colour
- A visit day and time (`kal subah 10 baje`)
- Hisaab: earned, spent, kept, pending, average, by month
- Customer page with totals; merge a duplicate customer
- Export to CSV

</td></tr>
<tr><td valign="top">

### 🧾 A reply that says what happened

- `receipt`: status, changes (before → after), reason, warnings, next actions
- `heard`: the sentence with amounts, phone numbers and names marked, so a wrong one is caught at a glance
- Undo, Commit, Cancel, Choose, Open job, Retry, Ask the manager, as ready chips
- Safe offline retry: the same `client_id` saves once

</td><td valign="top">

### 🤝 Around the mic

- **Hints**: "try saying" sentences by screen and role
- **Morning brief**: _2 jobs due today, ₹1,450 pending_
- **Today strip**: sentences, jobs and money noted, taps saved
- **Bill and reminder**: a ready message, a `wa.me` link and a UPI link
- First-run sentences for a new user

</td></tr>
<tr><td valign="top">

### 👥 Three roles

- **Solo owner**: jobs, money, Hisaab, Ask
- **Manager**: approvals ("OK"), cost requests, late jobs, team view
- **Technician**: _My work_ and the public **Work Passport** (no customer, price or phone ever shown)

</td><td valign="top">

### 🛡️ Built to be trusted

- One transaction per sentence under a per-shop advisory lock
- Every query scoped by shop; a technician gets 403 on money
- Rate limits on login and passport probes
- Keys only in `.env`; never in a commit, a log or the client
- 659 backend tests, plus a frontend suite and a smoke script

</td></tr>
</table>

## 🔌 API at a glance

Full reference with every field: [`docs/api_completion.md`](docs/api_completion.md). Types: [`shared/types.ts`](shared/types.ts).

| Area               | Endpoints                                                                                                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Session**        | `POST /api/login` · `POST /api/signup` · `POST /api/signup/verify` · `GET /api/me` · `POST /api/logout` · `GET /api/health`                                                         |
| **The mic**        | `POST /api/say` (audio or text, `hold`, `client_id`) · `POST /api/undo` · `POST /api/held/:id/commit` · `POST /api/held/:id/cancel`                                                 |
| **Jobs**           | `GET /api/jobs` · `GET /api/jobs/:id` · `PATCH /api/jobs/:id` · `POST /api/jobs/:id/payment` · `POST /api/jobs/:id/confirm` · `POST /api/jobs/confirm` · `GET /api/jobs/export.csv` |
| **Customers**      | `GET /api/customers/:id` · `POST /api/customers/:id/merge`                                                                                                                          |
| **Learned words**  | `GET /api/words` · `DELETE /api/words?entity=&id=&alias=` (manager or solo)                                                                                                         |
| **Manager**        | `GET /api/summary` · `POST /api/updates/:id/decision` (cost requests)                                                                                                               |
| **Money**          | `GET /api/hisaab?month=` · `POST /api/ask` · `GET/DELETE /api/ask` (chat)                                                                                                           |
| **Around the mic** | `GET /api/hints?screen=` · `GET /api/brief` · `GET /api/today` · `GET /api/jobs/:id/bill?kind=bill\|remind`                                                                         |
| **Work Passport**  | `GET /api/me/work` · `GET /api/passport/:token` (public)                                                                                                                            |

Every `/api/say` reply has this shape:

```jsonc
{
  "mode": { "speech": "sarvam", "nlu": "model", "limited": false },
  "transcript": "Michael ke ghar TV repair 1000, fan 500, advance 300",
  "reply": { "hi": "…", "en": "Saved. ₹1,500, ₹300 received, ₹1,200 due." },
  "card": { "kind": "saved", "job": { "labels": { "total": "₹1,500", "due_amount": "₹1,200" } } },
  "receipt": {
    "status": "saved",
    "ok": true,
    "changes": [
      /* before → after */
    ],
    "next": [
      /* chips */
    ]
  },
  "heard": { "text": "…", "spans": [{ "kind": "money", "value": 1000 }] },
  "reply_lang": "en"
}
```

## 🗂️ Repository layout

| Folder                  | What it holds                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [`backend/`](backend)   | The API (Fastify, Postgres/PGlite). `say/` is the understanding pipeline, `routes/` the HTTP surface, `insights/` Hisaab and Ask |
| [`frontend/`](frontend) | The installable web app (React, Vite, PWA). Draws what the API sends                                                             |
| [`shared/`](shared)     | Types, labels and sample sentences used by every app                                                                             |
| [`canvas/`](canvas)     | The screen designs (one HTML file per screen, mobile and web, हिं and EN)                                                         |
| [`docs/`](docs)         | Specs, system design, API reference, decisions, bug log, plans                                                                   |
| [`infra/`](infra)       | Dockerfiles, nginx, the AWS and Google Cloud deploys                                                                             |
| [`scripts/`](scripts)   | `smoke.sh`, the end-to-end check run by CI and before a release                                                                  |
| `mobile/`               | React Native app (not started)                                                                                                   |

## ⚙️ Run it

Node 24 (`nvm use`) and Docker Desktop (not Podman).

```bash
cp .env.example .env
docker compose up -d db
npm install
npm run dev:backend          # API on http://localhost:8080 (compose: 8081)
npm run dev:frontend         # app on http://localhost:5173
```

The whole app as judges run it: `docker compose up`, then http://localhost:8080 (`web`, with `/api` passed to `api`; one origin, no CORS). The API alone is on http://localhost:8081.

| Variable (in `.env`, never committed)                       | What it does                                                                                                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                              | Postgres. Local: `docker compose up -d db` (port 5442)                                                                    |
| `SARVAM_API_KEY`                                            | Speech to text. Empty: Groq's Whisper hears (needs `LLM_API_KEY`); none of the two: the mic is hidden, typing still works |
| `WHISPER_MODEL`                                             | Optional. Overrides the Whisper backup model                                                                              |
| `ANTHROPIC_API_KEY`, `LLM_API_KEY` (Groq), `GEMINI_API_KEY` | Models, tried in that order. None: the rules parser answers alone                                                         |
| `UPI_ID`                                                    | Adds a UPI pay link to bills and reminders                                                                                |
| `LIVE_URL`                                                  | Base of the Work Passport link                                                                                            |
| `API_BIND`, `WEB_PORT`, `API_PORT`                          | Network exposure and ports                                                                                                |

Frontend with no backend: `VITE_API=mock npm run dev:frontend`.

### Test

```bash
DATABASE_URL=postgres://kaamkosh:kaamkosh@localhost:5442/kaamkosh_test npm run check   # lint + types + all tests
scripts/smoke.sh                                                                          # end-to-end against a running stack
```

## 🚢 Deploy changes

The live app is one container on **Google Cloud Run**: the API and the built web app together, from [`infra/Dockerfile`](infra/Dockerfile). Pushing a branch whose name starts with `release-` builds that image and puts it live ([`infra/gcp/cloudbuild.yaml`](infra/gcp/cloudbuild.yaml)). The one-time setup (project, keys, first deploy, the trigger) is in [`infra/gcp/README.md`](infra/gcp/README.md).

**1. Get the change onto `main`** and wait for CI to pass. The release build does not run the tests and does not wait for CI.

**2. Cut a release branch and push it.** The push is the deploy.

```bash
git checkout main && git pull
git checkout -b release-v1.0.2
git push -u origin release-v1.0.2
```

A fix for a release that is already out: commit it on that release branch and push. Every push to a `release-*` branch deploys.

**3. Watch the build** in the Google Cloud console under Cloud Build, History. It takes a few minutes: check, build, push, deploy. The new version takes the traffic only once it has started, so a build that fails leaves the old version serving.

**4. Check the live app.**

```bash
curl https://<your-address>/api/health          # 200, with the mode and the features
scripts/smoke.sh https://<your-address>         # optional: saves a few lines and undoes each one
```

Then open the app, log in and say one sentence. An installed app picks the new version up by itself the next time it is opened.

**5. Roll back** if something is wrong: in the console open Cloud Run, the `kaamkosh` service, Revisions, and send all traffic to the previous revision. Or:

```bash
gcloud run revisions list --service=kaamkosh --region=asia-south1
gcloud run services update-traffic kaamkosh --region=asia-south1 --to-revisions=<revision>=100
```

Traffic then stays on that revision, also after later deploys, until you send it back to the newest one with `gcloud run services update-traffic kaamkosh --region=asia-south1 --to-latest`.

| What changed                                                  | What to do                                                            |
| ------------------------------------------------------------- | --------------------------------------------------------------------- |
| Code, in `frontend/`, `backend/` or `shared/`                 | Push a `release-*` branch                                             |
| The database schema (`backend/src/schema.sql`)                | Nothing extra: the server applies it when it starts                   |
| A key in `.env`                                               | `npm run deploy:gcp -- secrets`, then `npm run deploy:gcp -- service` |
| A setting in `infra/gcp/deploy.env` (`LIVE_URL`, `LLM_ORDER`) | `npm run deploy:gcp -- service`                                       |
| Anything, without Cloud Build                                 | `npm run deploy:gcp -- all` builds on this machine and deploys        |

Try the exact image on this machine before a risky release: [`infra/gcp/README.md`](infra/gcp/README.md#try-the-image-on-this-machine-first).

## 📲 Install it on a phone

KaamKosh is a web app that installs from the browser, with no app store. Open the live address (the `https://...run.app` one, or your own domain) on the phone and follow the steps for it. The address must be the HTTPS one: the mic and the install both need it.

**Android (Chrome)**

1. Open the live address in Chrome.
2. Tap the **⋮** menu at the top right.
3. Tap **Add to Home screen**, then **Install**. Some versions of Chrome show **Install app** in the menu instead, or offer the install in a bar at the bottom of the page.
4. KaamKosh is now on the home screen and in the app list. Open it from there: it runs full screen, without the browser's bars.

Samsung Internet, Edge and Firefox have the same thing in their own menus, usually as **Add to Home screen** or **Install**.

**iPhone and iPad (Safari)**

1. Open the live address in Safari.
2. Tap the **Share** button (the square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open KaamKosh from the home screen.

iOS never offers the install by itself; it is always through Share. On iOS 16.4 and later the same Share step works from Chrome and Edge too.

**After installing**

- **Allow the microphone** the first time the app asks, or the mic button cannot hear. If it was refused on Android: long-press the icon, App info, Permissions. On iPhone the app asks again the next time the mic is used; if it does not, remove the app and add it again.
- **Log in once.** The app stays logged in on that phone until it has gone unused for 30 days.
- **Updates need nothing from you.** After a deploy the app fetches the new version the next time it is opened with a connection.
- **With no connection** the app still opens, but it cannot save or load work until the phone is back online.
- **To remove it**, long-press the icon and choose Uninstall (Android) or Remove App (iPhone). The work stays on the server.

## 📚 Documentation

| Doc                                                                                                                      | What it is                                                                            |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| [`docs/frontend-handoff.md`](docs/frontend-handoff.md)                                                                   | **Frontend team: start here.** What changed, what to read                             |
| [`docs/api_completion.md`](docs/api_completion.md)                                                                       | **The API reference**, with a typical client flow                                     |
| [`docs/kaamkosh-system-design.md`](docs/kaamkosh-system-design.md)                                                       | System design: pipeline, rules, state, data model                                     |
| [`docs/kaamkosh-specs.md`](docs/kaamkosh-specs.md)                                                                       | Product specs per screen                                                              |
| [`docs/frontend-integration-notes.md`](docs/frontend-integration-notes.md)                                               | How the app maps the server's shapes                                                  |
| [`docs/design-decisions.md`](docs/design-decisions.md) · [`docs/bug-log.md`](docs/bug-log.md)                            | Why things are the way they are; every bug found                                      |
| [`docs/design-critique-2026-11-28.md`](docs/design-critique-2026-11-28.md)                                               | Product-design critique that shaped the backend                                       |
| [`docs/design-vs-api-audit-2026-11-28.md`](docs/design-vs-api-audit-2026-11-28.md)                                       | Screen-by-screen audit of the API against the designs                                 |
| [`docs/superpowers/plans/2026-11-28-voice-first-accuracy.md`](docs/superpowers/plans/2026-11-28-voice-first-accuracy.md) | The phased plan for voice accuracy                                                    |
| [`docs/coverage-matrix.md`](docs/coverage-matrix.md) · [`docs/golden-set.md`](docs/golden-set.md)                        | What can be said by role and situation; the sentence set the models are measured with |
| [`docs/designs/phase5-shop-word-memory.md`](docs/designs/phase5-shop-word-memory.md)                                     | Design of the per-shop word memory                                                    |
| [`docs/infra-setup.md`](docs/infra-setup.md)                                                                             | Keys, providers, hosting                                                              |

## 🧭 Status and roadmap

| Phase          | What                                                              | Status                            |
| -------------- | ----------------------------------------------------------------- | --------------------------------- |
| 1              | Read-back, receipt, money model, display-ready data               | ✅ done                           |
| Around the mic | Hints, brief, today strip, bill/remind, `heard`, `reply_lang`     | ✅ done                           |
| 2              | **Reading India**: numbers, places, payment words, change of mind | ✅ done                           |
| 3              | One mic for every action (questions answered in the same reply)   | ✅ done                           |
| 4              | Receipt, quiet repair ("nahi, doosra wala"), sentence trace       | ✅ done                           |
| 5              | A memory of each shop's words (`/api/words`)                      | ✅ done                           |
| 6              | Hearing: Whisper backup, exact words kept                         | ✅ done                           |
| 7              | Coverage matrix and the review fixes                              | ✅ done (reviews go on)           |
| 8              | Golden set that measures the models                               | ✅ done; a real-model run is left |
| Deploy         | AWS deploy, final reseed, smoke run on the live link              | ⏳ Monday afternoon               |

The hackathon build is due **Mon 30 Nov 2026**.

## 🙌 Built for

Indian tradespeople who run their work from a phone and a memory. Built for the **Wispr Flow voice hackathon** by team **Shard Spartans**.

<div align="center"><sub>Say it once. KaamKosh remembers.</sub></div>
