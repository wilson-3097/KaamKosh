<div align="center">

<img src="docs/assets/logo.svg" alt="KaamKosh logo: a microphone with a rupee coin" width="96" />

# KaamKosh

### Hands busy. Just say it.

**The job and money register for India's small repair shops, by voice.**
Say one sentence in Hindi, Hinglish or English. The job, the tasks, the bill, the advance and the balance are saved.

![Node 24](https://img.shields.io/badge/Node-24-0f766e?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-0f766e?logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/API-Fastify-0b1110?logo=fastify&logoColor=white)
![Postgres](https://img.shields.io/badge/DB-Postgres%2017-0f766e?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/App-React%2019%20PWA-0b1110?logo=react&logoColor=2dd4bf)
![Tests](https://img.shields.io/badge/tests-4%2C270%2B%20passing-15803d)
![Languages](https://img.shields.io/badge/languages-5-0f766e)
![Voice](https://img.shields.io/badge/voice-Sarvam%20%2B%20Web%20Speech-0b1110)

**[Try it live: kaamkosh.cloud.run](https://kaamkosh.cloud.run)** · **[Watch the new demo video (2 min 25 s)](docs/pitch/video/kaamkosh-demo.mp4)** · [earlier demo on YouTube](https://youtu.be/kybiRj7Eo4A)

The link opens the **landing page**: scroll it to see one spoken job, Insights and Community explained in a 3D story. **Log in** or **Try the demo** at the top takes you into the app: sign up with your mobile number (a real SMS code is sent), or tap a demo login to explore all three roles with sample data.

[Judge checklist](#judge-checklist) · [Run it](#run-it-in-one-command) · [Keys](#keys-all-optional) · [Why](#why) · [Features](#what-it-does) · [Voice](#how-one-sentence-becomes-a-job) · [Architecture](#architecture) · [Use it well](#using-it-well) · [Deploy](#deploy) · [Docs](#documentation)

<sub>**Built for** Indian tradespeople who run their work from a phone and a memory, at the **Wispr Flow voice hackathon**, by team **Shard Spartans**.</sub>

<img src="docs/assets/s-hero.png" alt="KaamKosh on a phone: the jobs list with the Hands-free switch listening for Hey KaamKosh" width="240" />

</div>

---

## Judge checklist

**What it is.** KaamKosh is a job and money register for India's small repair shops and tradespeople (electricians, mechanics, AC and appliance repairers), run by voice.
You say one sentence in Hindi, Hinglish or English; it saves the customer, the tasks, the bill, the advance and the balance, then reads it back.
It also shows what each job earned and who still owes money. Team Shard Spartans, Wispr Flow voice hackathon, theme Livelihoods and small business.

| What                               | Where                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Live link** (optional bonus)     | **[https://kaamkosh.cloud.run](https://kaamkosh.cloud.run)**. Health check: [`/api/health`](https://kaamkosh.cloud.run/api/health). It opens on the landing page; **Log in** or **Try the demo** leads to the app. Sign up with your mobile number (real SMS code), or tap a demo login                                                                                                      |
| **Pitch deck (PDF)**               | [`docs/pitch/KaamKosh-pitch-deck.pdf`](docs/pitch/KaamKosh-pitch-deck.pdf), or on GitHub: [github.com/wilson-3097/KaamKosh/blob/main/docs/pitch/KaamKosh-pitch-deck.pdf](https://github.com/wilson-3097/KaamKosh/blob/main/docs/pitch/KaamKosh-pitch-deck.pdf). Its slides are labelled (a) problem and solution, (b) who it is for and how many, (c) what it depends on, (d) launch plan |
| **Demo video (3 minutes or less)** | **[New cut, 2 min 25 s: `docs/pitch/video/kaamkosh-demo.mp4`](docs/pitch/video/kaamkosh-demo.mp4)** (the problem, one spoken job, Insights, Community, why it is the worker's app; narration text beside it). Earlier demo: **[youtu.be/kybiRj7Eo4A](https://youtu.be/kybiRj7Eo4A)**                                                                                                                                                                                                                                                                                                                |
| **Code**                           | This repository, public. About 160,000 lines of our own code (tests included), see [By the numbers](#by-the-numbers)                                                                                                                                                                                                                                                                      |
| **Run it**                         | [One command](#run-it-in-one-command), no keys, no `.env` file                                                                                                                                                                                                                                                                                                                            |

### Run it in one command

You need **Docker** (Docker Desktop, or Docker Engine with the Compose plugin). Node is not needed for this path.

```bash
git clone https://github.com/wilson-3097/KaamKosh.git
cd KaamKosh
docker compose up -d --build     # starts Postgres 17, the API and the web app; the first build takes a few minutes
```

You are done when `docker compose ps` shows `db`, `api` and `web` as `healthy`. Then open **http://localhost:8080**: the KaamKosh landing page shows, and **Log in** at the top opens the app.
Check it from a terminal with `curl http://localhost:8080/api/health`: it answers `{"mode":{"speech":"none","nlu":"rules",...}}`, which says no keys are set and the rules parser is reading sentences.

- **Demo logins** (a fresh start loads sample shops, so these exist with no setup): mobile number and OTP, no SMS is sent.
  - **Imran**, works alone (solo): `9000000001` / `111111`. Own jobs, own money. The best one to start with.
  - **Meena**, manager of a garage team: `9000000002` / `222222`. Team jobs, cost requests, pending money.
  - **Raju**, technician: `9000000003` / `333333`. Own jobs only, no shop money.
  - Or sign up with any 10-digit number: the sign-up screen shows the OTP on screen.
- **Try a sentence**: type `Sharma ji ki Swift, brake pad badle, 1500, 500 advance mila` in the box and press Enter. You get a read-back, then it saves itself after 4 seconds (**Save now** or "haan" saves at once, **Cancel** or "nahi" cancels).
- **A port is taken?** Change it for one run: `WEB_PORT=8090 API_PORT=8091 DB_PORT=5543 docker compose up -d --build` and open `http://localhost:8090`.
- **Stop**: `docker compose down`. Add `-v` to also delete the local database.
- Dev mode with hot reload (Node 24): see [Run it locally](#run-it-locally).

### Keys: all optional

No key is needed to start the app or to see its main screen. A key switches on one feature; without it you see a plain message or a fallback, never an error screen.
Keys go in a `.env` file (`cp .env.example .env`; the file is optional and never committed). [`.env.example`](.env.example) lists every variable with a placeholder.

| Key (in `.env`)     | What it enables                                                                                                                   | What you see without it                                                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SARVAM_API_KEY`    | Speech to text for the mic, in Indian languages ([Sarvam](https://docs.sarvam.ai))                                                | The server answers a recording with "No microphone here. Type instead." In Chrome the mic uses the browser's own speech recognition (Web Speech); typing always works |
| `LLM_API_KEY`       | A language model reading the sentence ([Groq](https://console.groq.com/keys)); the same key also runs the speech backup (Whisper) | The rules parser reads every sentence alone                                                                                                                           |
| `GEMINI_API_KEY`    | A second model, used when the first fails or is rate limited ([Gemini](https://aistudio.google.com/apikey))                       | The same: the rules parser, or the model that has a key                                                                                                               |
| `ANTHROPIC_API_KEY` | A third model, for local runs only                                                                                                | The same                                                                                                                                                              |
| `UPI_ID`            | A UPI pay link in a bill or a reminder                                                                                            | Bills and reminders have no pay link                                                                                                                                  |

Models are tried in the order Claude, Groq, Gemini. A provider that fails or has no key is skipped; with none, the rules parser answers. Where to get each key and what it costs: [`docs/architecture/infra-setup.md`](docs/architecture/infra-setup.md).

### What works without a key

- The whole app: sign-up and login, the three roles, the jobs list, job pages, Pending money, Insights, the Work Passport, PDF and CSV export, five screen languages.
- **Typed sentences** in Hindi, Hinglish, English, Kannada, Bengali and Tamil, read by the rules parser: the customer, tasks and prices, parts cost, advance, payment, status, a fix ("nahi, 1200") and an undo ("hata do").
- **Questions** about your books ("kiska paisa baaki hai?") and the money screens, which are computed by the server, not by a model.
- **Hands-free wake phrase** ("Hey KaamKosh") and the mic, in Chrome, on the browser's own speech recognition.
- What a key adds: better hearing of Indian-language speech (Sarvam) and better reading of unusual sentences (a model). A code check still refuses any amount, name or status that is not in your words.

## Where it can go next

The sentence reader, the read-back before saving, the code-counted totals and the Ask box do not depend on repairs. Only the ledger does: customers, items and categories. The same pieces can carry a **khata book for a small shop** ("Sharma ji ke 500 baaki, 200 aaj diye"), a **simple personal finance manager** ("auto 120, chai 30, salary 40,000 aaya"), and tuition fees, rent, rickshaw or tiffin accounts. Today KaamKosh is the job register for tradespeople and small service centres; these are where it goes next (see the pitch deck's "Say it once" slide).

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

_Sources of the first three rows: ILO, NCAER, Census 2011, as cited in the [pitch deck](docs/pitch/KaamKosh-pitch-deck.pdf)._

Notebooks and WhatsApp voice notes give no totals. Ledger apps (Khatabook, OkCredit, Vyapar) ask for typing, in English. KaamKosh is the one where you say it once and get **profit and dues** back.

## What it does

### Solo owner: money first

- **Say a job, it is saved.** Customer, tasks with prices, parts cost, advance, discount, visit day.
- **Charge, cost, profit or loss** on every job card and in every list.
- **Pending money**: who owes what, a bill or a reminder ready for WhatsApp, a UPI link.
- **Bill PDF, sent from the phone**: on a job page, **Send bill PDF on WhatsApp** opens the phone's share sheet with the PDF attached. He picks WhatsApp and the customer, so the bill goes from his own number. Where a browser cannot share files, the PDF downloads instead.
- **Parts named in the sentence show on the job**: "MCB 150 ki padi, labour 100" saves the MCB as a parts line with its cost, and the profit follows.
- **Ask your books** in your own language: "kiska paisa baaki hai?", "is mahine kitna kamaya?". The page reopens on your last four questions. Early in the month, "this month" answers use the last 30 days so the answer is never an empty page.
- **Insights**: earned, spent, kept and pending, month by month; PDF and CSV export.
- **Fix or undo by voice**: "nahi, 1200" corrects the amount; "hata do" takes back what was just saved, or, said alone, removes the last update of a job.
- **One job per customer per day**: a second sentence for a customer who already has a job today is added to that job, and the read-back says so. Say "naya job" to start another.
- **Many amounts, one sentence**: "fan 1200, MCB 450, parts 700, bill 2550, 1500 mila" is read by the rules and the model together: cost per task, the bill, what was received, what is due.

### Community: his trade, his area

A marketplace is the customer's app. Community is the part of KaamKosh that belongs to the worker: no commission, no job selling, and his customers stay his. It is for shop owners and solo workers. The data shown today is sample data for one area (Andheri East).

- **Today in your area**: four figures at the top: what he overpays on parts, his biggest undercharge, open jobs near him, people free today.
- **Rates near you**: the range others in his area pay for a part, or charge for a job, beside what he paid or charged. Every saved job adds a price; no names are shown, only the range.
- **Work**: a job he cannot take is offered to technicians nearby. Whoever taps **I can take it** gets it, and the customer's name shows only then. **I am free today** tells the area he can take work.
- **Parts**: ask for a part he is short of, or say he has one to spare.
- **People**: technicians nearby with their trade, and one tap to call or message.
- **By voice too**: saying he is free or busy, asking for a part, offering one and taking a job all work by voice from the Community page.

### Manager of a service centre

- **Waiting for OK**: technicians' finished jobs, confirmed one by one or all at once.
- **Cost requests** ("needs a battery, 4,500") approved or declined without stopping the work. A technician who says a cost again for the same part amends the waiting request instead of making a second one.
- **Team today**: who has what open, what is late, what is pending.
- **Team code** so technicians join the shop at sign-up.

### Technician: no shop money, ever

- **My work**: just the technician's own jobs. No prices, totals or Hisaab; the server refuses them (403).
- **Work Passport**: a public page of jobs the employer confirmed, work types and since-when. It never shows a customer, a price or a phone number.

### Everyone

- **A landing page at `/`** for anyone who opens the link: a scroll-driven 3D walk through speaking a job, the read-back, Insights and Community. The installed app skips it and opens on Home. English only for now.
- **Five languages** in the app: हिन्दी, English, ಕನ್ನಡ, বাংলা, தமிழ். Hindi is the default.
- **Installs from the browser** on a phone, works full screen, updates itself.
- **Safe to retry**: the same sentence sent twice saves once.
- **Typing is one tap away**: the **/ type** button (or the `/` key) on the web panel opens the text box. Chrome's speech slips (a stray zero on money received, "साथ लगे" for "साठ लगे", "1.500") are corrected before the sentence is read.
- **Tooltips and help bulbs** explain each control; the read-back is a compact card that never blocks the screen.

## How one sentence becomes a job

1. **Hands-free**: say "Hey KaamKosh" and keep talking, or press the mic once.
2. **Speak the job**, in one breath. Names, amounts, how it was paid, a change of mind inside the sentence all work: _"1200, matlab 1500"_ saves 1500.
3. **Hear it read back.** The reply comes in the script you spoke, and the sentence is shown with the amounts, names and numbers it heard marked, so a wrong one is caught at a glance.
4. **It saves itself after 4 seconds.** The read-back is a compact card that does not block the screen. **Save now** or "haan" saves at once; **Cancel** or "nahi" cancels; "hata do" takes a saved update back.

The model never saves a rupee you did not say. A code check compares every amount, status and name against what the rules found in your words, and refuses what is not there. With no key at all the rules parser answers alone, so the app still works.

## See it

<table>
<tr>
<td align="center" width="33%"><img src="docs/assets/s-bill.png" width="190" alt="Solo owner: a saved job with tasks, charged, cost and profit"/><br/><b>Solo owner</b><br/><sub>the bill, profit or loss</sub></td>
<td align="center" width="33%"><img src="docs/assets/s-manager.png" width="190" alt="Manager home: jobs to approve and cost requests"/><br/><b>Manager</b><br/><sub>approve, assign, cost requests</sub></td>
<td align="center" width="33%"><img src="docs/assets/s-raju.png" width="190" alt="Technician: My work, no shop money"/><br/><b>Technician</b><br/><sub>My work, no shop money</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/assets/s-insights.png" width="190" alt="Insights: money by month"/><br/><b>Insights</b><br/><sub>ask about your money</sub></td>
<td align="center"><img src="docs/assets/s-passport.png" width="190" alt="Work Passport"/><br/><b>Work Passport</b><br/><sub>proof of work</sub></td>
<td align="center"><img src="docs/assets/hindi.png" width="190" alt="The same app in Hindi"/><br/><b>Hindi</b><br/><sub>and four more languages</sub></td>
</tr>
</table>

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
  U-->>A: nothing for 4 s (or "haan", Save now)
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

<table>
<tr>
<td width="50%"><img src="docs/assets/charts/chart-tests.svg" alt="Tests by package" width="100%"/></td>
<td width="50%"><img src="docs/assets/charts/chart-code.svg" alt="Source lines by package" width="100%"/></td>
</tr>
<tr>
<td width="50%"><img src="docs/assets/charts/chart-corpus.svg" alt="Corpus by language" width="100%"/></td>
<td width="50%"><img src="docs/assets/charts/chart-categories.svg" alt="Corpus by category" width="100%"/></td>
</tr>
</table>

All measured from this repository (`npm run check`, and counts of the files named).

| What                                         | Number                                                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tests passing in `npm test`                  | **over 4,270** (backend 1,704, frontend 2,538, shared 3, infra 29 at the last full run); 9 more backend tests need a real Postgres and run in CI |
| Languages in the app                         | **5** (hi, en, kn, bn, ta)                                                                                                                       |
| Languages the rules read                     | Hindi, Hinglish, English, Kannada, Bengali, Tamil                                                                                                |
| Say-pipeline sentence corpus                 | **1,697** labelled sentences across 6 language styles and 9 categories                                                                           |
| Number-word phrases                          | **471** (Kannada, Bengali, Tamil)                                                                                                                |
| Golden set (Hindi, Hinglish, English, Indic) | **474** sentences, held by a ratchet: a pass may never become a fail                                                                             |
| Coverage matrix                              | **70** cells: every action, by role, in each script it is said in                                                                                |
| API routes                                   | **37**                                                                                                                                           |
| Roles                                        | **3** (solo owner, manager, technician)                                                                                                          |
| Source lines                                 | **about 160,000** (frontend 98.7k, backend 59.5k, infra 2.1k, shared 1.3k), tests included                                                       |
| Tracked files                                | **890+**                                                                                                                                         |

## Using it well

### Voice tips

- **Say the whole job in one breath**: who, what, how much, and what you got. Names are matched to your own customers and vehicles, and the app learns the spelling you correct.
- **Say amounts any way**: _1500_, _pandrah sau_, _dedh hazaar_, _sava do hazaar_, _saadhe aath sau_, _2.5k_, _1.5 lakh_, _fifteen hundred_.
- **Say how it was paid** (cash, GPay, PhonePe, UPI). It is read as a payment, never filed as work.
- **Say many amounts in one go**: the rules and the model split them into cost per task, the bill, what was received and what is due.
- **A second sentence for the same customer today** goes onto today's job; say "naya job" or "alag job" for a separate one.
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

Turn on **Hands-free** (the switch next to the mic). KaamKosh then listens for **"Hey KaamKosh"**, takes the sentence that follows in the same breath, reads it back and saves it. While a read-back waits, say **"nahi"** to cancel it, or **"haan"** to save it now; it saves itself after 4 seconds. It works in Chrome on Android and on desktop, and keeps listening only while the app is open. Notes for demoing it: [`docs/demo/hands-free-demo.md`](docs/demo/hands-free-demo.md).

### Undo

- **Before it saves**: tap **Cancel** or say "nahi" during the 5-second read-back.
- **After it saves**: press **Ctrl Z** / **Cmd Z**, tap Undo on the reply, say "hata do" to remove the last update of the job, or say "nahi, 1200" to correct the amount. Every change keeps its old value in the change log.

## Try it: sign up with any number

Open the app and sign up with **any 10-digit mobile number** (or use the [demo logins](#run-it-in-one-command) on a local run). No SMS is sent: the sign-up screen **shows a pretend OTP** on the next step, and you type it back. That same code logs you in later, and the login screen shows it again for your number.

Codes are 6 digits. Outside production the codes are shown by default. `docker compose` sets `SHOW_OTP=true` explicitly; the live link sends real SMS codes (`OTP_PROVIDER=messagecentral`), and its demo logins keep their fixed codes. A production server with `SHOW_OTP` unset (or `false`) hides them: `/api/login/otp` answers 404 and sign-up answers `{ sent: true }`. The code is not logged anywhere, so a real launch needs an SMS sender first. `SIGNUP_OTP_IN_REPLY=false` hides it on the sign-up screen alone.

Real codes by SMS are off unless `OTP_PROVIDER=messagecentral` or `twilio` is set; the 17 published demo and judge numbers keep their fixed codes either way. How to switch it on is in `infra/gcp/README.md`.

A fresh account starts empty. Locally, `npm run seed:reset` wipes the database and loads the sample shops.

## Run it locally

The [one-command run](#run-it-in-one-command) above is all a judge needs. For development with hot reload you need Node 24 (`nvm use`) and Docker:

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
| `ELEVENLABS_API_KEY`                                        | Read-aloud in a natural voice (and the speech-to-text backup). Empty: Sarvam speaks, or the device's own voice                                               |
| `STT_PROVIDER_ORDER`, `TTS_PROVIDER_ORDER`                  | Optional. Which speech provider is tried first (defaults: Sarvam hears, ElevenLabs speaks)                                                                   |
| `WHISPER_MODEL`                                             | Optional. Overrides the Whisper backup model                                                                                                                 |
| `ANTHROPIC_API_KEY`, `LLM_API_KEY` (Groq), `GEMINI_API_KEY` | Models, tried in that order. None: the rules parser answers alone                                                                                            |
| `LLM_ORDER`                                                 | Optional. Narrows or reorders the providers (the live link uses `groq,gemini`)                                                                               |
| `UPI_ID`                                                    | Adds a UPI pay link to bills and reminders                                                                                                                   |
| `LIVE_URL`                                                  | Base of the Work Passport link                                                                                                                               |
| `OTP_PROVIDER`                                              | Optional. `messagecentral` or `twilio` sends a real SMS code (needs credentials, see `infra/gcp/README.md`). Unset: the pretend OTP above                    |
| `SHOW_OTP`, `SIGNUP_OTP_IN_REPLY`                           | `true` shows the pretend OTP, `false` hides it. Unset: shown unless `NODE_ENV=production` (see above)                                                        |
| `API_BIND`, `WEB_PORT`, `API_PORT`, `DB_PORT`               | Network exposure and the host ports (defaults 127.0.0.1, 8080, 8081, 5442)                                                                                   |

Where to get each key and what it costs: [`docs/architecture/infra-setup.md`](docs/architecture/infra-setup.md).

### Test

```bash
npm run check          # Biome, types, and every test (API, app, shared, infra scripts)
scripts/smoke.sh       # end-to-end against a running stack
```

Set `DATABASE_URL` to a Postgres (as CI does) to run the 9 tests that need a real one.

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
| [`docs/pitch/KaamKosh-pitch-deck.pdf`](docs/pitch/KaamKosh-pitch-deck.pdf)                   | The pitch deck (PDF; the HTML source is beside it) |

<div align="center"><sub>Hands busy. Just say it.</sub></div>
