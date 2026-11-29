# KaamKosh frontend: design (28 Nov 2026)

The installable web app in `frontend/`. It draws the 150 artboards in `canvas/` (design system: `docs/design/kaamkosh_design_system.md`) against a mock API that lives in the browser. The live API is wired in later, in one pass.

## Decided by Biswa

- React, Vite, Tailwind, shadcn/ui. JavaScript only, no TypeScript.
- A web app that installs on a phone (PWA).
- Everything drawn is built: P0 first, then P1 (new job, correction, summary for manager and solo, cost request, My work, passport, sign-up). Hisaab and chat have no screens and are left out.
- **All mock for now.** Every call goes to the mock, in the final v2 shape. The live integration is a later pass.
- On live data, later: show text as returned (`_hi` or `{hi,en}` when present, else the plain field). No transliteration on the device.
- In mock mode the Speak button uses the browser's own speech recognition. Where the browser has none, the app behaves as "no mic" (E6).
- Branch `feat/frontend-implementation`. Commits start with `feat:`, `chore:` or `fix:`. Commit and push after each step.

## Approaches considered

1. **A mock adapter in code, behind one API module (picked).** `src/api/index.js` exports the calls; today they resolve to `src/api/mock/`. It works in the production build and in Docker, needs no second service worker next to the PWA's, and the later integration replaces one adapter.
2. Mock Service Worker. Real `fetch` calls from day one, but its worker competes with the PWA worker for the same scope and it is meant for development, not for a build that ships.
3. A mock server process (json-server or a Fastify stub). Closest to the wire, but a second thing to run and deploy, and the parser would be written twice.

## The calls I made (say so to reverse any)

- **Layout switch at 1024 px.** Below it the phone layout, at and above it the web layout (top bar, list 480, open job 560). The voice reads replies aloud only in the phone layout.
- **Routes.** `/language`, `/login`, `/login/otp`, `/signup`, `/signup/otp`, `/signup/team`, `/jobs`, `/jobs/:id`, `/summary`, `/my-work`, `/p/:token` (public). Sheets and pop-ups are state, not routes. Nothing starts with `/api`.
- **Tabs.** Summary for a solo worker (feature `money`) and a manager (feature `manager`). My work for a technician (feature `my_work`). The mock turns every feature on. With one section the header is a plain title.
- **Sign-up entry.** Not drawn. A text button "नया खाता / New account" under the login button, shown when the server lists `signup` (the mock does).
- **Dependencies are devDependencies**, so the API's runtime image does not carry React.
- **Strings live in the frontend** (`src/strings/`), taken from the canvas. `shared/strings.ts` is TypeScript and has four lines.
- **Mock data** mirrors the canvas world, dated relative to the day it is seeded, kept in `localStorage` and re-seeded on a new day. No reset button (rule 6); `window.kkMockReset()` in the console.
- **Service worker** caches the app shell only. Nothing is saved offline. `/api` is never cached.
- **Motion.** Sheet slide-up 200 ms, waveform, countdown, thinking ring, the saved tick. Nothing else moves. `prefers-reduced-motion` turns them off.
- **Not drawn, built anyway from the nearest drawn part:** the account sheet for every role, loading states (plain skeleton rows), the 429 line on OTP, web versions of P1 flows (the pop-up card), the answered state of a cost request (a mark on the card), the team code row in the account sheet.

## Structure

```
frontend/
  index.html  vite.config.js  components.json  jsconfig.json  package.json
  public/            icons, favicon
  src/
    main.jsx  App.jsx  routes.jsx  index.css (tokens as Tailwind theme)
    lib/             cn, format (money, IST dates, initials), ids, storage
    i18n/            LanguageProvider, useT(), pick(line)
    strings/         one file per area, each exports { hi: {...}, en: {...} }
    api/             index.js (the seam), types.js (JSDoc), errors.js
      mock/          db seed, store, parser, replies, handlers, tests
    session/         SessionProvider: token, me, login, logout
    speech/          capability checks, recognition engine, recorder engine, speak (TTS), useVoiceLoop
    components/ui/   shadcn primitives, re-themed
    components/kk/   Button pills, StatusMark, Avatar, Card, Field, Tile, Sheet, Popup, icons
    layouts/         PhoneShell (header tabs, bottom bar), WebShell (top bar), useIsWide
    features/
      start/         Language, Login, Otp, Signup, SignupOtp, SignupTeam
      jobs/          JobsPage, rows, day groups, empty state
      job/           JobPage, timeline, complaint, cost request, name editor
      voice/         the loop's surfaces: listening, thinking, saved, answer, question, doubt, error, mic permission
      summary/       manager and solo
      mywork/        MyWork, Passport
      account/       account sheet and menu
```

## The seam

Every screen imports from `@/api`. Each function returns a promise of the documented shape or throws `ApiError { status, code }`.

```
health()  login({mobile, otp})  me()  logout()
jobs()  job(id)  editJob(id, {field, value})
say({screen, source, text|audio, job_id, create})   undo()
summary()                      // manager or solo shape, by role
confirmAll()  confirmJob(id)   markPaid(id)
decide(updateId, {decision, reason})
myWork()  passport(token)
signup({mobile, name})  signupVerify({mobile, otp, kind, team_code})
```

`client_id` is made inside the seam, one per action, reused for that action's retries. Shapes follow `shared/types.ts` plus the v2 additions in `docs/architecture/screens-vs-api-gap.md` sections 2 and 3 (`_hi` fields, `work`, `at`, `text`, `saved.line`, `saved.note`, `saved.old_amount`, `error.doubt`, `job` on answer rows and choices). `src/api/types.js` is the written contract.

## The voice loop

One state machine (`useVoiceLoop`): `idle → permission → listening → thinking → reply | error`, and `idle → typing → thinking → …`. Its surface is a bottom sheet on the phone and a pop-up card above the text box on the web; the content components are shared. Engines: `recognition` (browser speech, sends text as `device_speech`) and `recorder` (MediaRecorder, 25 s cap, sends audio as `voice`, used when the server says `mode.speech` is `sarvam`). The mic shows when either engine can run. After `saved` or `done` the jobs list and the open job are refetched; the changed row is tinted green while the sheet is open.

## Checks

- `npm run lint`, `npm test` and `npm run build` pass from the root. `docker compose up` serves the app on 8080 and `scripts/smoke.sh` passes.
- Each screen is compared with its artboard in a browser at 390 × 844 and 1440 × 900, in both languages.
- Unit tests for the mock parser, money and date formatting, and the voice loop's transitions.

## Left out

Hisaab and chat (no screens). Hands-free. A dark theme. Offline saving. The live API (next pass).

## Live API (added 28 Nov)

The mock is no longer what runs. `src/api/live/` is the HTTP adapter (`http.js`) and the mapping from the server's shapes to the ones the screens read (`normalize.js`); the seam picks it unless the dev server was started with `VITE_API=mock`, or the tests are running. My work is shown to every role, as the server offers it. `docker compose up` starts `db`, `api` and `web`: nginx serves the built app on port 8080 and passes `/api` to the API container, so the browser has one origin. With no keys the server reads typed sentences by rules and reports `mode.speech: "none"`; the Speak button then uses the browser's own speech recognition where there is one (sent as `device_speech`), and is hidden where there is none. With a speech key it records and sends audio. An accounts question is answered in the sheet through `POST /api/ask`; Hisaab and the chat still have no screens.
