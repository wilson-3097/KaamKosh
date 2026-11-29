# KaamKosh frontend map (as of commit ed608ab, read 28 Nov 2026)

Scope: everything under `<repo>/frontend` (138 tracked files, about 20,600 lines, 22 test files, about 440 test cases), plus root `package.json`, `biome.json`, `.github/workflows/ci.yml`, `docs/superpowers/specs/2026-11-28-frontend-design.md`, `docs/kaamkosh_design_system.md`, `docs/design-decisions.md` (and `docs/frontend-integration-notes.md`, which the live adapter cites).

Verdict legend: **KEEP** = pure logic, do not touch. **KEEP+ADAPT** = logic stays, signature or a few lines change. **REPLACE** = visual, rebuild on the new design, but carry over the behaviour listed.

Stack: React 19.3, Vite 8, Tailwind 4.3 (`@tailwindcss/vite`), `@tanstack/react-query` 5, `react-router-dom` 7, `radix-ui` 1.8 (only `Dialog`), `lucide-react` 1.82, `clsx` + `tailwind-merge`, `tw-animate-css`, `vite-plugin-pwa` 2, vitest 5 + jsdom 31 + `@testing-library/react` 16. All are `devDependencies` (deliberate: the API image must not carry React). Plain JS + JSDoc, no TypeScript, no `components/ui` folder (shadcn was configured in `components.json` but no shadcn primitive was ever generated). `class-variance-authority` is installed and unused.

---

## 1. Architecture

### 1.1 Entry and providers

`frontend/index.html` -> `/src/main.jsx` -> `<StrictMode><App/></StrictMode>`. `main.jsx` also calls `reloadOnAppUpdate()` (session/appUpdate.js) before rendering and imports `@/index.css`.

`src/App.jsx`, outermost first:

```
QueryClientProvider (client = useState(createQueryClient))      session/queryClient.js
  LanguageProvider                                              i18n/index.jsx
    SessionProvider                                             session/index.jsx  (needs QueryClient)
      BrowserRouter
        AppRoutes wrap={VoiceProvider}                          routes.jsx
```

`VoiceProvider` is NOT global: `AppRoutes` receives it as `wrap` and `SignedIn` puts it around the signed-in `<Outlet/>` only. So `useVoice()` throws on start pages and on `/p/:token`. `VoiceProvider` needs `useSession`, `useLang`, `useQueryClient`. `AnswerView` uses `useNavigate`, so the voice surfaces must sit inside the router.

### 1.2 Routes and guards (`src/routes.jsx`)

| Path | Element | Guard |
|---|---|---|
| `/p/:token` | `PassportPage` | none (public, no shell, own react-query key `["passport", token]`) |
| `/language` | `LanguagePage` | `StartOnly` |
| `/login`, `/login/otp`, `/signup`, `/signup/otp`, `/signup/team` | Login, Otp, Signup, SignupOtp, SignupTeam | `StartOnly needsLang` |
| `/jobs/:id?` | `JobRoute` | `SignedIn` |
| `/summary` | `SummaryPage` | `SignedIn` + `<Section name="summary">` |
| `/my-work` | `MyWorkPage` | `SignedIn` + `<Section name="mywork">` |
| `*` | `Home` | |

Guard logic (all read `useSession().status` and `useLang().chosen`):

- `Quiet`: `<div aria-busy="true" class="h-dvh bg-paper"/>` while `status === "loading"`.
- `Unreachable`: while `status === "unreachable"`: `role="alert"` line `shell.unreachable` with WifiOff, and a Retry button (`onClick={retry}`, `disabled={checking}`, `aria-busy`). The session keeps retrying by itself too.
- `Home` ("/" and unknown): loading -> Quiet; unreachable -> Unreachable; no language -> `/language`; else `/jobs` when in, `/login` when out.
- `StartOnly`: when `status === "in" && chosen` -> `Navigate to={afterLogin(location.state)}` (the remembered `from`, else `/jobs`). `needsLang && !chosen` -> `/language`.
- `SignedIn`: no language -> `/language`; not in -> `Navigate to="/login" replace state={{ from: location.pathname }}`; else `<Wrap><Outlet/></Wrap>`.
- `Section`: `useSections()` must contain `name`, else `Navigate to="/jobs"`.
- `JobRoute`: `wide || id === undefined ? <JobsPage/> : <JobPage/>`. ONE route holds `/jobs` and `/jobs/:id` so that on the web the list stays mounted (scroll and typed text survive) when a job opens. `routes.test.jsx` asserts this (JobsPage mount count stays 1).
- `routes.jsx` re-exports `sectionsFor`, `useSections`.

Sheets and pop-ups are state, never routes. Nothing in the app starts with `/api` (nginx and the service worker both route `/api/` away).

### 1.3 Roles, shop kind, feature flags

`me` (from `api.me`/`login`/`signupVerify`, token stripped by `meOf`) is `{ user: {id, name, name_hi, role, shop_name}, shop: {id, name, kind, team_code}, mode: {speech, nlu, limited}, features: [...] }`.

Three independent switches are in use; a rewrite must keep each tied to the same source:

| Decision | Source | Where |
|---|---|---|
| Which sections/tabs exist | `sectionsFor(me)` in `session/sections.js`: always `jobs`; `summary` when `(role === "solo" && features has "money") || (role === "manager" && features has "manager")`; `mywork` when features has `"my_work"` (every role). Items are `{ key, to, label }` with label keys `tab.jobs`, `tab.summary`, `tab.mywork` | PhoneShell, WebShell, `Section` guard |
| Solo vs shop drawing (job numbers, vehicles, assignee, status marks vs amount + paid mark) | `me.shop.kind === "solo"` / `"team"` | `JobsPage` (`solo`), `JobPanel` (`SoloJob` vs `ShopJob`), `features/voice/shared.js useIsTeam()`, live adapter module variable `team` (saved-card heading) |
| Manager-only controls | `me.user.role === "manager"` | `JobPanel` -> `canDecide` (No/OK on a cost request), `AccountControls` (team code row) |
| Which summary body | `summary.kind` of the answer (`"solo"` / `"manager"`), not the role | `SummaryPage` (role only picks the skeleton shape) |
| 5 s polling | `features` has `"refresh"` | `JobsPage` (`["jobs"]`), `JobPanel` (`["job", id]`): `refetchInterval: 5000` |
| Mic engine | `me.mode.speech` + browser capability: `pickEngine(mode)` | `VoiceProvider` |

Feature names known to the types: `new_job, correct, manager, refresh, money, cost_request, hands_free, my_work, signup, hisaab, chat`. Only `money`, `manager`, `my_work`, `refresh` are read by screens today. `signup` is NOT read (the "New account" link on Login is always drawn; `api.health` is never called by any screen). `hisaab` and `chat` are not read (no screens).

### 1.4 Phone vs web: `useIsWide` and everything that depends on it

`src/layouts/useIsWide.js`: `useSyncExternalStore` over `window.matchMedia("(min-width: 1024px)")`; false when `matchMedia` is missing (jsdom) and on the server snapshot. Width only: a landscape tablet at 1024 px or more gets the web layout today. **The new brief (mobile design for phones AND tablets, web for desktop only) cannot be met by this query as it stands**; whatever rule replaces it must stay in this one module.

Re-exports of the same hook: `layouts/index.jsx` (`useIsWide`), `components/kk/useWide.js` (`useWide`), `components/kk/index.js` (`useWide`).

A SECOND, duplicate implementation: `features/voice/VoiceProvider.jsx` `isWide()` (plain function, its own `window.matchMedia?.("(min-width: 1024px)").matches`). It gates speech synthesis (`say()` returns early when wide: "a wide screen is silent"). Change both together, or make `isWide()` import the shared query.

Every consumer:

| File | What changes with wide |
|---|---|
| `routes.jsx` `JobRoute` | wide: `/jobs/:id` renders `JobsPage` (job beside list); phone: `JobPage` |
| `layouts/index.jsx` `AppShell` | `WebShell` (footer NOT drawn) vs `PhoneShell` (footer pinned) |
| `features/jobs/JobsPage.jsx` | two-column layout, auto-select first job, follow `highlightJobId` by `navigate(replace)`, `popupHost` portal target |
| `features/jobs/JobList.jsx` | prop `wide`: first heading `mt-0` |
| `features/job/JobPanel.jsx` | `h2` vs `h1`; own white card; `gone` -> on phone `Navigate to="/jobs"`, on web renders nothing; `SoloJob` layout |
| `features/job/NameEditor.jsx` | web: `Popup` portalled to `popupHost`; phone: Radix Dialog sheet raised by keyboard inset |
| `features/job/Overlay.jsx` | web + host: `createPortal(children, host)` |
| `features/voice/VoiceDock.jsx` | web: TextBar (with Speak pill) replaced by a 96 px spacer while a surface is open, autofocus back afterwards; phone: BottomBar pills or TextBar |
| `features/voice/ReplySurface.jsx` | extra class on web |
| `features/voice/shared.js` `useHeadVoice` | no speaker button on web |
| `features/voice/VoiceProvider.jsx` `isWide()` | no TTS on web |
| `components/kk/Bars.jsx` `TextBar` | bare row vs pinned bar |
| `components/kk/Sheet.jsx` `Surface`, `SheetHead` | `Popup` (non-modal, no scrim) vs `Sheet` (modal Radix dialog); speaker only on phone |
| `features/summary/*` | tile columns, two columns, bar height 96 vs 80, VoiceDock placement |
| `features/mywork/MyWorkPage.jsx` | centred 640 column + 56 px Share vs pinned footer 64 px Share; `WorkList beside` |
| `features/start/parts.jsx` `StartFrame`, `LanguagePage.jsx` | centred column, no back button vs phone frame with back row and pinned footer |
| `layouts/WebShell.jsx` / `PhoneShell.jsx` | `AccountMenu` (320 card) vs `AccountSheet` |

Tests mock the hook by module path: `vi.mock("@/layouts/useIsWide.js", ...)` (routes, views, job, jobs, start tests) and `vi.mock("@/layouts/index.jsx", ...)` (mywork, summary tests). Keep both module paths and export names or update those tests.

Import paths in use today (three spellings of one hook): `@/layouts/useIsWide.js` (routes.jsx, start/parts.jsx, LanguagePage.jsx, kk/useWide.js), `@/layouts/index.jsx` (JobsPage, JobPanel, NameEditor, Overlay, SummaryPage, MyWorkPage), `useWide` from `@/components/kk` (VoiceDock, ReplySurface, voice/shared.js, kk/Bars.jsx, kk/Sheet.jsx). A mock of `@/layouts/useIsWide.js` reaches all three because the other two only re-export it.

What "wide" means beyond layout today (each is a behaviour switch a new phone/tablet/desktop rule must decide on purpose, not by accident):

1. **Speech synthesis**: replies are read aloud only when NOT wide (`VoiceProvider.isWide()`), and the speaker button exists only when not wide. If tablets get the mobile design they should also get the voice (they will, as long as both checks use the same new rule).
2. **Modal vs non-modal reply**: phone = modal Radix sheet with scrim and focus trap; web = non-modal card, page stays live, own focus rules (`Popup`).
3. **Job as a route vs a panel**: phone pushes `/jobs/:id` (`JobPage`, back button, dock with `screen="job"` and the `jobId`); web keeps `JobsPage` and shows `JobPanel` beside the list. **On the web the dock is the list's dock: every sentence goes out as `screen: "jobs"`, `job_id: null`, even with a job open beside it** (`JobsPage` renders `<VoiceDock screen="jobs" />`). Only the phone job page sends `screen: "job"` + `job_id`.
4. **A gone job** (404/403): phone redirects to `/jobs`, web draws an empty panel.
5. **First job auto-selected** and **saved job auto-opened**: web only.
6. **Text entry**: phone starts with the Type/Speak pills and swaps to the text box on Type (collapsing back on an empty blur); web always shows the text row with a compact Speak pill.
7. **Start pages**: no back button on web (browser back is the way), back row on phone.

---

## 2. Module by module

### 2.1 `src/lib/`

| File | Exports | Verdict |
|---|---|---|
| `storage.js` | `readStored(key, fallback=null)`, `writeStored(key, value)` (null/undefined removes). JSON, never throws | KEEP |
| `ids.js` | `newId()` (`crypto.randomUUID()` or a time+random fallback) | KEEP |
| `utils.js` | `cn(...inputs)` = `extendTailwindMerge` + `clsx`. The merge is taught the theme's own names: font-size `figure,title,heading,strong,body,small`; rounded `mark,card,sheet`; shadow `sheet,popup` | KEEP+ADAPT: when the theme tokens are renamed for Tessera, update these three class groups or `text-<size>` gets dropped when a `text-<colour>` follows |
| `format.js` | see section 4.4 | KEEP+ADAPT (additive: the new canvas writes dates differently, e.g. "Today · Sat, Nov 28") |

### 2.2 `src/i18n/index.jsx` and `src/strings/*` : KEEP (see section 4). String VALUES and many keys will change with the new canvas words; the mechanism stays.

### 2.3 `src/session/`

**`queryClient.js`: KEEP.** `createQueryClient()`: `staleTime: 2000`, `refetchOnWindowFocus: true`, queries retry once except any 4xx (no retry), mutations never retry; `QueryCache` and `MutationCache` `onError` both call `reportIfSessionLost(error)`. `onSessionLost(fn)` registers a listener (returns unsubscribe). `reportIfSessionLost(error)` returns true and fires the listeners when `error.code === "no_session"`. Calls made outside react-query (AnswerView's Paid) call it by hand.

**`index.jsx` `SessionProvider` / `useSession()`: KEEP.** Value: `{ status: "loading"|"in"|"out"|"unreachable", me, checking, retry, login(mobile, otp), adopt(loginResponse), logout(), setMode(mode) }`. Logic that must survive:

- Token in `localStorage["kk.token"]` (JSON string). On mount with a token: `setToken(token)`, status `loading`, `api.me({ timeoutMs: 10000 })`.
- Only a refusal (`error.status === 401 || error.code === "no_session"`) signs out (`drop`). Any other failure -> `unreachable`, token kept, retry with backoff `retryDelay(tries)` = 2 s, 4 s, 8 s, then 10 s max; the timer skips while `document.visibilityState === "hidden"`; while unreachable, `window "online"` and `document "visibilitychange"` (visible) trigger a check at once. One check in flight at a time (`inFlight` ref). A late answer after the status settled elsewhere is ignored (`waiting()`).
- `drop()`: `setToken(null)`, remove stored token, `queryClient.removeQueries({ predicate: key[0] !== "passport" })` (the public page's query is kept), `getMutationCache().clear()`, status `out`.
- `adopt(response)`: `setToken`, store token, `queryClient.clear()`, status `in`, returns `me`.
- `logout()`: `api.logout()` (failure ignored), then `drop()`.
- `setMode(mode)`: patches `me.mode` (every say response carries the server's current mode; VoiceProvider calls this, which can flip the mic engine live).
- `useEffect(() => onSessionLost(drop), [drop])`: any 401 from any query/mutation signs out.
- Also exports `retryDelay`, and re-exports `createQueryClient, onSessionLost, reportIfSessionLost`.

**`sections.js`: KEEP+ADAPT** (`sectionsFor(me)`, `useSections()`). The new design has more destinations (Hisaab, Ask/chat, manager home, customer page...). Extend this pure function rather than scattering role checks; `routes.test.jsx` "sectionsFor gives each role its tabs" and `shell.test.jsx` pin its current output.

**`appUpdate.js`: KEEP.** `reloadOnAppUpdate(workers = navigator.serviceWorker, reload = location.reload)`: on `controllerchange`, reload once, but not for the first install (no controller before). Returns the unsubscribe.

### 2.4 `src/api/` : KEEP (extend). Full detail in section 3.

### 2.5 `src/speech/` : KEEP all (no UI in here)

- **`capabilities.js`**: `recognitionCtor()`, `hasRecognition()`, `canRecord()` (MediaRecorder + getUserMedia + secure context), `micPermission()` -> `"granted"|"prompt"|"denied"|"unknown"` via `navigator.permissions.query({name:"microphone"})` (never prompts), `pickEngine(mode)` -> `"recorder"` when `mode.speech === "sarvam" && canRecord()`, else `"recognition"` when the browser has SpeechRecognition, else `null` (no mic path: show the text box).
- **`errors.js`**: `SpeechError(code)` (`denied | not_heard | network | failed | cancelled`), `deferred()`.
- **`recognition.js`** `start({ lang: "hi-IN"|"en-IN", onStart, onLevel, onPartial })` -> `{ result: Promise<{text}>, stop(), cancel() }`. `continuous = false`, `interimResults = true`. Fake levels on an 80 ms interval (does NOT open a second mic stream: that breaks Android recognition). 2 s grace timer after `stop()` because some browsers never fire `end`. Error map: `not-allowed`/`service-not-allowed` -> `denied`, `no-speech` -> `not_heard`, `network` -> `network`, else `failed`; `aborted` ignored.
- **`recorder.js`** `start({ onStart, onLevel })` -> `{ result: Promise<{blob, filename, type}>, stop(), cancel() }`. `getUserMedia({audio:{channelCount:1, echoCancellation, noiseSuppression}})`, 24 kbps, mime `audio/webm;codecs=opus` or `audio/mp4`; real levels from an `AnalyserNode` per animation frame (RMS x 4, capped at 1); always releases tracks and the AudioContext. `NotAllowedError`/`SecurityError` -> `denied`; an empty clip -> `failed`; `stop()` before the stream arrived -> `failed`; `cancel()` before the stream arrived releases it as soon as the browser hands it over. Also `clipFile(mime)` -> `{filename: "speech.m4a"|"speech.wav"|"speech.webm", type: "audio/mp4"|"audio/wav"|"audio/webm"}`. (The multipart file name actually sent is chosen again by `api/live/index.js clipName(blob)` from the blob's type: `speech.mp4|wav|webm`.)
- **`speak.js`**: `canSpeak()`, `speak(text, lang)` -> `{ done, stop }` (cancels whatever is being said; picks a voice by exact tag, then language prefix; **stays silent when voices are listed and none speaks the language**; `undefined` voice list -> lets the browser pick by tag), `stopSpeaking()`, `isSpeaking()`, `onSpeakingChange(listener)`.
- **`voiceReducer.js`**: the pure state machine. Constants `LISTEN_SECONDS = 25`, `LEVEL_BARS = 38`. Exports `initialVoiceState`, `voiceReducer`, `savedJobId(response)`, `changesData(response)`, `inputModeOf(state, micAvailable)`.

  State: `{ phase: "idle"|"permission"|"listening"|"thinking"|"reply", typing, micBlocked, secondsLeft, levels[38], heard, response, localError: null|"network"|"not_heard"|"slow_down"|"too_large"|"not_saved"|"mic_blocked", waitMinutes, highlightJobId, context: {screen, jobId} }`.

  Events (action `type`):

  | Event | Effect |
  |---|---|
  | `context {screen, jobId}` | sets context; same value returns the same state object |
  | `permission` | rest + phase `permission` (the app's own "why the mic" screen) |
  | `listen` | rest + phase `listening`, `micBlocked: false` |
  | `tick` | `secondsLeft - 1` while listening, stops at 0 |
  | `level {value}` | while listening: shift in a clamped 0..1 value, newest last |
  | `think {heard?}` | phase `thinking`; `heard` kept when undefined (Retry keeps the sentence on screen), clears response/error/highlight/levels |
  | `reply {response}` | phase `reply`, `highlightJobId = savedJobId(response)` |
  | `fail {error, waitMinutes?}` | phase `reply`, `response: null`, `localError` = the error if one of network/not_heard/slow_down/too_large/not_saved, else `network`; `waitMinutes` only with `slow_down` |
  | `blocked` | rest with `micBlocked: true, typing: true` (text box + banner, no sheet); `localError: "mic_blocked"` |
  | `unblocked` | clears `micBlocked`, `typing`, and the `mic_blocked` error |
  | `cancel` | rest (a blocked mic keeps its banner) |
  | `dismiss` | rest with `typing = micBlocked` (the pills come back unless blocked) |
  | `typing {open}` | toggles `typing` |
  | `reset` | initial state, context kept (signed out) |

  `changesData(response)`: card kind `saved` or `done`, or intent in `undo, confirm_jobs, mark_paid, decide`. `inputModeOf`: `"text"` when no mic, mic blocked or `typing`; else `"voice"`.

  Caution for the rewrite: `mark_paid` and `decide` are the MOCK's intent names (`api/mock/handlers.js`). The real API calls a payment tap `update_job` and a decision `cost_decision` (see `SayResponse.intent` in `api/types.js`); those refresh the lists only because they arrive with a `saved` card. Any new action whose answer is neither a `saved`/`done` card nor one of these four intents (for example a customer merge, a held sentence that is committed, a cleared chat) will NOT invalidate anything unless `changesData` is extended (the server's `response.receipt.saved` boolean is the cleanest signal; it already reaches the screen because the normalizers spread unknown fields through) or the caller invalidates by hand.

  `rest(state)` (used by permission, listen, blocked, cancel, dismiss) resets phase, countdown, levels, heard, response, highlight and wait minutes but KEEPS `typing`, `micBlocked` and `context`.

### 2.6 `src/features/voice/`

**`VoiceProvider.jsx`: KEEP (it renders only a context provider).** Props for tests: `engines`, `capabilities`, `speech` (all default to the real ones). Also exports `isFinalFailure(error)`, `slowDownWords(retryAfter)`, `useVoice()`, and re-exports the reducer's exports.

`useVoice()` value: `phase, inputMode, micAvailable, micBlocked, secondsLeft, levels, heard, response, localError, waitMinutes, speaking, highlightJobId, context, attachDock(), setContext({screen, jobId}), startListening(), stopListening(), cancel(), allowMic(), openTyping(), closeTyping(), submitText(text), choose(choice), undo(), retry(), present(response, {show}), dismiss(), stopSpeaking()`.

Logic that must survive untouched:

- Constants: `ASKED_KEY = "kk.micAsked"`; `SAY_TIMEOUT_MS = 30000`; `BUSY_WAIT_MS = 1000`, `BUSY_TRIES = 10` (while the server answers `in_progress`, ask again); `LEVEL_EVERY_MS = 70` (level dispatch throttle); `CHANGED_KEYS = [["jobs"],["job"],["summary"],["mywork"]]`; `GONE_KEYS = [["jobs"],["job"]]`. **New screens with their own queries (hisaab, customer, chat history...) must be added to `CHANGED_KEYS` or they go stale after a save.**
- `run` counter ref: every new action bumps it; a result of an older run is never shown, but `take(response, false)` still applies its mode and invalidations (a save that answered after the 30 s give-up still refreshes lists via `withTimeout`'s `onLate`).
- `lastAction` ref = what Retry resends: the SAME payload with the SAME `client_id` (made once per action in `send()` with `newId()`), so the server replays instead of saving twice. Cleared on success, on cancel/dismiss/present, on `too_large`, on final failures, on recognition `network` errors. Kept when the server's card is `{kind:"error", retry:true}`.
- `take(response, show)`: `setMode(response.mode)`; invalidate `CHANGED_KEYS` when `changesData`; when `show`: dispatch `reply` and speak `pickLine(lang, response.reply)`.
- Speech rules: speak the reply line (or the local error line) only when NOT wide; `stopSpeaking()` before every new action (send, open mic, undo, retry, permission screen, dismiss, sign-out, unmount); while `speaking`, a capture-phase `pointerdown` listener on `document` stops the voice ("any tap stops the voice").
- Failure mapping in `perform`: `no_session` -> cancel + `logout()`; `too_large` -> `fail too_large` (no retry); `slow_down` -> `fail slow_down` with `error.retryAfter` (`slowDownWords`: more than 60 s -> `voice.slowDownMinutes {n: ceil(s/60)}`); `isFinalFailure` (bad_request, not_found, not_allowed, other 4xx except 409/429) -> `fail not_saved`, and on `not_found` invalidate `GONE_KEYS`; anything else -> `fail network`.
- Mic permission flow (`startListening`): ignore when already listening/thinking or an engine session is open; `micPermission()`; `denied` -> `blockMic()`; not `granted` and `kk.micAsked` not stored -> phase `permission` (the app's own screen first); else `open()`. `allowMic()` stores `kk.micAsked = true` then `open()`.
- `open()`: starts the engine with `lang === "en" ? "en-IN" : "hi-IN"`; `onStart` -> `listen`; throttled `onLevel`; on result: recorder -> `send({source:"voice", audio: File|Blob}, null)`; recognition -> trimmed text -> `send({source:"device_speech", text}, text)` or `fail not_heard`. On error: `cancelled` -> cancel; `denied` -> block; `network` -> fail network (no retry action); else `not_heard`.
- `stopListening()`: before the mic really opened (`!current.started`) it is a cancel; else `think {heard:null}` + `handle.stop()`.
- Countdown: a 1 s interval dispatches `tick` while listening; at `secondsLeft === 0` -> `stopListening()` (hard stop at 25 s).
- `submitText(raw)`: trimmed, ignored while thinking, cancels an open mic, `send({source:"typed", text}, text)`.
- `choose(choice)`: `send({source:"choice", text: choice.text, job_id: choice.job_id ?? null, create: choice.create}, undefined)` (heard kept).
- `undo()`: `think` then `perform({kind:"undo"})` -> `api.undo()`.
- `retry()`: no kept action -> `dismiss` + `startListening()`; else `think` (sentence stays) + `perform(action)`.
- `present(response, {show=true})`: the door for taps made outside the loop (Paid, All good, cost decision, name edit). Closes an open mic, bumps `run`, clears `lastAction`, then `take(response, true)`. With `show:false` only refreshes.
- `dismiss()`: cancel engine, bump run, stop voice, dispatch `dismiss`.
- `attachDock()`: reference-counts mounted `VoiceDock`s. When the last one unmounts and the phase is not idle, `dismiss()` runs one tick later (a 0 ms timer, so page-to-page navigation between two docks changes nothing).
- Blocked mic recovery: while `micBlocked`, on `window focus` and `document visibilitychange` re-query the permission; `granted` or `prompt` -> `unblocked`.
- Signed out (`me` null) -> cancel engine, `reset`. Unmount -> cancel engine, stop voice.
- Payload of every say: `{ screen: context.screen, job_id: context.jobId, client_id, ...fields }`.

**`shared.js`: KEEP.** `TITLE_ID = "voice-surface-title"`, `useIsTeam()`, `useHeadVoice()` (returns `{ onStopVoice, speaking: true }` only on the phone while speaking), `moneyMark({amount_kind, payment})` -> `estimate|paid|pending|null`, `jobNames(pick, job, team)`.

**`ReplySurface.jsx`: KEEP+ADAPT.** `surfaceKind({phase, response, localError})` is pure and tested: `permission|listening|thinking` by phase; in `reply`: a local error other than `mic_blocked` -> `message`; card kind `saved|answer|question` -> that; anything else with a response -> `message`; else `null`. `ReplySurface` renders one `Surface` that stays open across the whole loop with only its inside swapped; `close()` (scrim tap / Escape): listening -> `stopListening()` (stop AND send), thinking -> nothing (wait), else `dismiss()`. Passes `focusKey={kind}` so the web pop-up refocuses its main button when the inside changes.

**`VoiceDock.jsx`: REPLACE visual, keep logic.** Props `{ screen = "jobs", jobId = null }`. Effects to keep: `setContext({screen, jobId})` (jobId coerced to a finite number or null); `attachDock()` on mount; local `text` state cleared on send; phone: `inputMode === "text"` shows the text box (autofocus only when a mic exists, i.e. the user tapped Type), and blur of the EMPTY box (focus leaving the wrapper, checked with `relatedTarget`) calls `closeTyping()` so the pills come back; `note = micBlocked ? t("reply.noMic")`; `busy = phase === "thinking"`; web: text row hidden (96 px spacer) while a surface is open, then re-mounted with `autoFocus` only if a surface had been open (`wasOpen` ref); Speak pill only when `micAvailable && !micBlocked`.

Where a dock is mounted today (this decides `context`, and so what `/api/say` is told): `JobsPage` -> `screen="jobs"`, no job (phone footer; web foot of the list column, also while a job is open beside it); `JobPage` (phone only) -> `screen="job"`, `jobId`; `SummaryPage` -> `screen="jobs"` (not `"summary"`, although the API accepts `summary`, `mywork` and `home`). `MyWorkPage`, `PassportPage` and every start page have NO dock, so arriving there ends an open loop (see `attachDock`). The dock's typed text is local state of the dock: it survives opening a job on the web (same `JobsPage` instance) and is lost when the page unmounts.

**Reply card kinds and how each is rendered** (all views put the id `TITLE_ID` on their heading; the saved, answer, question and message views spread `useHeadVoice()` into `SheetHead` so the speaker button shows while the reply is read out; the permission, listening and thinking views have no speaker button):

| Surface | View file | Trigger | Rendering and controls |
|---|---|---|---|
| permission | `MicPermissionView.jsx` | phase `permission` | badge `mic`, line `voice.micWhy`, one voice button `action.allowMic` -> `allowMic()` |
| listening | `ListeningView.jsx` | phase `listening` | red dot, `voice.listening`, `role="timer"` with `countdown(secondsLeft)`, `Waveform levels`, `HintMarks` (who/what/how much), full-width voice pill `action.stop` with `StopSquare` -> `stopListening()` |
| thinking | `ThinkingView.jsx` | phase `thinking` | `role="status"`: `ThinkingRing`, `voice.thinking`, then the heard sentence (ink-2) when there is one. No buttons; cannot be dismissed |
| saved | `SavedView.jsx` | `card.kind === "saved"` | badge `saved`; title `pick.line(card.title)`; optional head line = `card.note`, or the API reply when the box is "silent"; Inset box: job number (team only) + `jobNames`, `card.line`, parts cost line (`job.partsCost`, `data-parts-cost`), then one of: decision mark (`decisionOf(card)` from `changes`: Approved / the reason / No, `data-decision`), new-job meta (team, `is_new`, no amount: assignee · due + status mark), status mark (team only: `card.status ?? job.status`); right side: amount at figure size, struck `old_amount`, money mark (`moneyMark` with `card.payment ?? (solo && hasAmount ? job.payment : null)`). Actions: Undo (outline, only when `card.can_undo`) -> `undo()`; OK -> `dismiss()`. Exported helper `decisionOf(card)` |
| answer: history | `AnswerView.jsx` | `card.about.kind === "history"` and list not empty | badge `history`; title `"<vehicle (team) or customer> · " + reply.pastWork`; rows: `dueLabel(row.at) · author (team only)`, `pick.line(row.text)`, amount, mark (`estimate` > team `row.status` > paid/pending); a row with `amount_kind === "cost"` is one quiet line `when · Parts cost ₹x`; OK |
| answer: pending | `AnswerView.jsx` | `card.about.kind === "pending"` and list not empty | badge `pending`; title `reply.moneyPending · money(about.total)`; per row: customer, day, amount, small outline Paid button -> `api.markPaid(id)` (direct call, not react-query): `busyId` disables all buttons, `aria-busy` on the tapped one; success -> `present(done, { show: shown.current })` (if the surface was closed meanwhile only refresh); failure -> `reportIfSessionLost` else a `role="alert"` Note `reply.network`; OK |
| answer: matches | `AnswerView.jsx` | `card.about.kind === "matches"` | badge `doubt`; title `card.title || reply`; line `card.line`; `JobChoiceRow` per row with a job; a tap = `dismiss()` + `navigate("/jobs/<id>")`; OK is outline |
| answer: plain | `AnswerView.jsx` | other answers (a count, an empty history/pending) | badge `info` (or `pending`); line = reply; job rows when rows carry `job` (tap opens the job); OK |
| question: yes_no | `QuestionView.jsx` | `card.form === "yes_no"` | badge `doubt`; the reply as a sentence; No (outline) -> `dismiss()`; Yes -> `choose(choices[0])` |
| question: jobs | `QuestionView.jsx` | `card.form === "jobs"` | badge `doubt`; the reply as the TITLE; `OptionList` of `JobChoiceRow` (choice with `job`) or a plain 56 px row with `choice.title_t ?? choice.title` ("New job"); a tap -> `choose(choice)`; NO buttons |
| message | `MessageView.jsx` | local errors, `done`, `error`, card `null`, `intent === "undo"` | `messageLook(response, localError)` -> `{badge, second}`: network or `card.retry` -> `network` + `retry`; `slow_down` -> `error` + `retry`; `not_saved` -> `error`, OK only; `not_heard`/`too_large` -> `error` + `speak`; `intent === "undo"` -> `undo`, OK only; `done` -> `saved` + `undo` when `can_undo`; `error` card -> `doubt` (when `card.doubt`) or `error`, + `speak`; else `info`, OK only. Line: the app's own line for a local error (`voice.slowDownMinutes {n}` when `waitMinutes > 1`), else the API reply. `speak` is dropped when there is no mic or it is blocked. Button order: Undo (outline) · OK (ink, or outline when a second non-undo button exists) · Speak (voice) / Retry (ink) |

`JobChoiceRow.jsx` ({job, onClick, disabled}): the job as a tappable row inside a sheet; solo: names + work + total + paid/pending mark; team: number + "customer · vehicle", "assignee · due" (due hidden when overdue), Late mark then status mark. REPLACE visual.

`fixtures.js`: canvas-data SayResponses used by `views.test.jsx` only. KEEP+ADAPT with the tests.

### 2.7 `src/components/kk/` (the app's own parts; barrel `index.js`) : all REPLACE, with the behaviour below carried over

| Part | Props | Logic worth keeping |
|---|---|---|
| `Avatar` | `name, size 48|40|36|32, tone ink|sunken` | letter from `initial(name)` (Devanagari syllable aware); `aria-hidden` |
| `BackButton` | `to | onClick, label`, rest props (e.g. `state`) go to the Link | aria-label `parts.back` |
| `BarFrame`, `BottomBar({onType,onSpeak})` | | `pb-safe` |
| `TextBar` | `value, onChange(text), onSubmit(text), autoFocus, note, withSpeak, onSpeak, busy, placeholder` | auto-grow textarea: 56 px one line, +26 px per line to 3 lines then scrolls (`useLayoutEffect` measuring `scrollHeight + 3`); **Enter sends, Shift+Enter is a new line, and Enter is ignored during IME composition (`event.nativeEvent.isComposing`)**, which matters for Hindi keyboards; submit trims, never empty, never while `busy`; `enterKeyHint="send"`; send button `aria-label parts.send`, `aria-busy`; `note` banner (mic-off icon) |
| `Button` | `variant ink|outline|voice|ok, size main(56)|small(48)|pill(64), icon, iconSize, iconAfter, full, as` | `type="button"` only when it is a `<button>`; polymorphic `as` (router `Link`) |
| `Card, CardRow({as, selected, saved}), DayLabel({as}), Inset({rows}), OptionList, OptionRow, Note({icon})` | | `CardRow` `selected` (sunken) vs `saved` (ok tint) |
| `Field({label, labelId, hint, big})`, `FieldLabel` | | `useId` label wiring |
| `PhoneField({value, onChange(digits)})` | | shows 5+5 grouping; `mobileDigits(text)`: strips non-digits, drops a `91` prefix of a 12-digit paste or a leading `0` of 11 digits, max 10; `type="tel" inputMode="numeric" autoComplete="tel-national"` |
| `OtpBoxes({value, onChange, onComplete, length=4, error, autoFocus, label})` | | 4 `type="password"` boxes; `latest` ref so fast typing outruns re-render; `onComplete` fires once when the last digit lands; paste fills; Backspace on an empty box steps back and deletes; arrows move; focusing a box past the end jumps to the first empty; **after an error with 4 digits, the next digit starts a NEW entry**; first box `autoComplete="one-time-code"`; `aria-label "<name> <n>"`, `aria-invalid`; error text in `role="alert"` |
| `Sheet({open,onClose,labelledBy,title})` | | Radix `Dialog` modal: focus trap, Escape and scrim call `onClose`, sr-only `Dialog.Title`, `aria-describedby={undefined}`; `data-part="scrim"` |
| `Popup({open,onClose,labelledBy,focusKey})` | | non-modal `role="dialog" aria-modal="false"`, `data-part="popup"`, absolutely positioned in the nearest positioned parent; focus rules: on open or new `focusKey` focus the LAST enabled button unless focus is already inside or the user is typing in an input/textarea/select/contenteditable elsewhere; on close return focus to the previously focused element only if focus fell to `body`; Escape -> `onClose` (document keydown) |
| `Surface` | | `Popup` on web, `Sheet` on phone |
| `Badge({kind})`, `SheetHead({badge,title,line,onStopVoice,speaking,id})`, `SheetBody`, `SheetActions` | | badge kinds `saved|undo|info|history|mic|doubt|pending|error|network` (`data-badge`); title -> `h2#id`, else line -> `p#id`; speaker button `aria-label action.stopVoice`, `aria-pressed` |
| `Skeleton`, `ListSkeleton({rows})` | | `role="status" aria-busy`; the blocks are STILL on purpose (the motion rule: nothing moves but the sheet, waveform, countdown, ring and tick): `jobs.test.jsx` asserts there is no `.animate-pulse`. The barrel's JSDoc still says "pulsing", which is stale |
| `Mark({tone, icon})`, `StatusMark({kind, label})` | | kinds `paid, pending, new, in_progress, waiting_parts, completed, late, estimate, confirmed, self, employer` -> word `status.<kind>`; unknown kind renders nothing; `data-kind` |
| `Tile({count,label,icon,tone,wide,as})`, `TileGrid` | | button when `onClick` |
| `Waveform({levels})`, `HintMarks`, `WAVE_HEIGHTS` | | 38 bars; height `6 + level * 50`; **with `prefers-reduced-motion: reduce` the bars stay at the canvas's still heights**; `data-part="waveform"` |
| `icons.jsx`: `PaidCheck, DoubtCircle, SavedTick, StopSquare, ThinkingRing, AppMark({size})` | | `SavedTick` draws itself (`animate-tick`), `ThinkingRing` spins (`animate-ring`) |
| `cn.js`, `useWide.js` | re-exports | |

### 2.8 `src/layouts/` : REPLACE (keep `useIsWide.js` module path)

- `AppShell({ section, footer, children })`: Web -> `WebShell` (footer dropped: web pages place their own text box); phone -> `PhoneShell` with footer pinned.
- `PhoneShell`: header = section tabs (`<nav aria-label=shell.sections>` of `Link`s, `aria-current="page"` on the open one) or a plain `h1` when there is only one section; avatar button (`aria-label` = the name, `aria-haspopup="dialog"`) opens `AccountSheet`; `main` scrolls; `pt-safe`.
- `WebShell`: 64 px top bar (AppMark + name, tabs, account trigger with `aria-expanded`), `AccountMenu`; closing the menu returns focus to the trigger.

### 2.9 `src/features/account/` : REPLACE visual

- `AccountBody.jsx`: `AccountIdentity({titleId})` (avatar + name), `AccountControls({onDone})`: team code row only when `me.user.role === "manager"` and `me.shop.team_code`; language switch (`role="group"`, two buttons with `lang` attr and `aria-pressed`, `setLang(code)`: switches instantly and persists); Log out: `await logout(); onDone(); navigate("/login", {replace:true})`.
- `AccountSheet({open,onClose})` (phone, Sheet), `AccountMenu({open,onClose})` (web: transparent full-page click-catcher button `aria-label shell.close`, 320 card, focus on open, Escape closes).

### 2.10 `src/features/start/` : REPLACE visual, keep the flow

`parts.jsx` (KEEP the pure helpers): `fullNumber(mobile)` ("+91 90000 00001"), `afterLogin(state)` (only a same-origin path: starts with `/`, not `//`; else `/jobs`), `errorKey(error)` (bad_login -> `start.wrongOtp`; slow_down -> `start.slowDown`; mobile_taken -> `start.taken`; bad_team_code -> `start.wrongTeamCode`; bad_request -> `start.badNumber`; network -> `reply.network`; else `start.tryAgain`), `errorWords(error)` (adds `start.slowDownMinutes {n}` when `retryAfter > 60`), `normaliseTeamCode(raw)` (strip spaces and hyphens, upper case, mirrors the backend), plus visual `StartFrame`, `ErrorLine`, `TakenLine`, `ExpiredLine`, `OtpEntry`.

- `StartFrame`: a `<form noValidate>`; Enter and the main button both submit; phone: back button row (`BackButton to state`), scrolling content, pinned footer clear of the home bar; web: centred column, NO back button.
- `LanguagePage`: two buttons each with its own `lang` attribute; `setLang(code)` then `navigate("/login")`.
- `LoginPage`: mobile prefilled from `location.state.mobile`; Next enabled at 10 digits -> `navigate("/login/otp", { state: { mobile, from } })`; "New account" link to `/signup` (always shown).
- `OtpPage`: redirects to `/login` without a 10-digit `state.mobile`; 4th digit (`onComplete`) or Start submits; `inFlight` ref blocks double submits; `login(mobile, digits)` then `navigate(afterLogin(state), {replace:true})`; error words under the boxes; typing clears the error; back keeps `{mobile, from}`.
- `SignupPage`: name (`maxLength 40`, the server refuses longer) + mobile; `api.signup` -> `navigate("/signup/otp", { state: { name, mobile, otp } })` (the API returns the test OTP); `mobile_taken` -> `TakenLine` with a link to `/login` carrying `{mobile}`.
- `SignupOtpPage`: shows the test OTP in an amber box; compares typed digits with it locally (the server checks at step 3); needs `{name, mobile, otp}` state else `/signup`.
- `SignupTeamPage`: `kind` solo|team; team code field (upper-cased on input, `maxLength 12`); `needsTrade = normalised code === ""` (solo, or a new team) -> trade picker `vehicle|electrician|general`, required; `api.signupVerify({mobile, otp, kind, team_code, trade})` -> `adopt` -> `/jobs`. On `bad_login`: try `api.login({mobile, otp})` (the account may already exist because an earlier answer was lost); success -> adopt + `/jobs`; passing failures (`network, server_error, slow_down, in_progress`) show their own words; otherwise `start.otpExpired` with an `ExpiredLine` link back to `/signup` carrying `{name, mobile}`.

### 2.11 `src/features/jobs/` : REPLACE visual, keep logic

- `JobsPage.jsx`: `useQuery(["jobs"], api.jobs, refetchInterval 5 s when features has "refresh")`. States: pending -> `ListSkeleton`; error with no data -> `Failed` (network line + Retry -> `refetch()`); empty -> `Empty` (`jobs.emptyTitle`, `jobs.emptyLine`); else `JobList`. A failed refetch keeps the old list on screen. Web-only selection logic: `selected = job in the address ?? pinned ?? first`; `pinned` state remembers the open job so a re-sorted 5 s refresh never swaps it; `followed` ref: only a NEW `highlightJobId` (a save made after this page mounted) navigates (`replace`) to that job. `popupHost` state = a div at the foot of the list column (`data-part="popup-host"`) passed to `JobPanel` so the job's pop-ups (name editor, cost reasons) open over the list column's text box. Renders `VoiceDock screen="jobs"`. Implementation notes: `pinned` is set DURING render (`if (selected && selected.id !== pinned) setPinned(selected.id)`, the React "derive state while rendering" pattern, not an effect); `JobPanel` is keyed by the job id so its `editing` state and query reset per job; web columns are `flex-[0_1_480px]` (list, `relative`, so the pop-up anchors to it) and `flex-[0_1_560px]` (job), gap 24, centred.
- `JobList.jsx`: `byDay(jobs)` (exported, tested): copy-sort by `at` desc then `id` desc, group by `istDay(at)`. Solo: one group per day with `dayLabel`. Shop: "Open jobs · n" card (status !== completed; heading shown even when empty, no card) then "Finished" card. Props `jobs, solo, wide, selectedId, savedId`.
- `rows.jsx`: `SoloRow`, `ShopRow`, both `memo` (the list is refetched every 5 s; unchanged jobs keep identity via react-query structural sharing). Each row is a `Link to="/jobs/<id>"` with `data-job`, `aria-current="true"` when selected; `saved` wins over `selected`. Solo row: `customer || work || "Job n"`; work as second line only when there is a name; amount when `total > 0 || mark`.

### 2.12 `src/features/job/` : REPLACE visual, keep logic

- `meta.js` (KEEP, pure): `whoWhen(pick, lang, job)` (assignee · due; a late job shows who only), `customerVehicle(pick, job)`, `whenLabel(lang, at)` (time today, "day · time" otherwise), `stamp(pick, lang, record, field, at)`, `amountMark(item)` (estimate > completed > paid > pending), `isPartsCost(item)` (`amount_kind === "cost"`).
- `JobPage.jsx` (phone): invalid id -> `/jobs`; back button to `/jobs`; `JobPanel key={jobId}`; `VoiceDock screen="job" jobId`.
- `JobPanel.jsx` ({jobId, popupHost}): `useQuery(["job", jobId], api.job, 5 s poll with "refresh")`; `not_found` and `not_allowed` both mean gone (phone: redirect to `/jobs`; web: empty panel); loading skeleton; `Failed` with Retry; `editing` state opens `NameEditor`. `SoloJob`: name (tap to edit only when there IS a customer name; fallback `work` then "Job n"), "place · day", the live (not deleted) sentences: a parts-cost row is a quiet line `job.partsCost` with what was said under it (`item.said`, `data-said`), rows with no text (Paid tap) add nothing; money row = total + struck old amount (first live non-cost item with `old_amount`) + paid/pending mark. `ShopJob`: "Job n" mark, name (tap to edit), "vehicle · plate_last4", status + Late + "assignee · due", complaint note (`complaint_t` pair, else `complaint`), Confirmed mark + "who · when" when `job.confirmed`, cost requests (`kind === "cost_request"` and not deleted) as `CostRequest` cards, then `Timeline` of the rest (deleted cost requests fall into the timeline). `data-job-panel`.
- `Timeline.jsx`: newest first as the API sends. `Entry`: avatar, "author · when", sentence (`text` then `work`), amount row (corrected: new amount, struck old, "Changed by X"; else amount + `amountMark`), bare mark for a row with no text and no amount; a removed row stays, struck through, with a red "Removed". `PartsCost`: package icon, quiet line, said words, status mark when the cost-only sentence set one, "author · when" or Removed. `data-update`, `data-parts-cost`.
- `CostRequest.jsx` ({item, canDecide, popupHost}): title `work` then `text`, amount, Estimate mark; manager + undecided: No (opens a `Surface` "Why not?" with 3 `OptionRow`s: `customer_refused, wrong_amount, not_needed`) and OK; `useMutation(api.decide(item.id, {decision:"yes"} | {decision:"no", reason}))`, buttons disabled while pending, `onSuccess: present(response)`; failure -> red `reply.network` line; once decided: Approved mark or the reason mark + "decided_by · when". `data-cost-request`, `data-decision`.
- `NameEditor.jsx` ({job, onClose, popupHost}): mounted only while open; field starts from the current name; submit: empty or unchanged -> just close; else `useMutation(api.editJob(job.id, {field:"customer", value}))`, `onSuccess: onClose(); present(response)` (the reply surface shows Saved with Undo); `maxLength 80`, `enterKeyHint="done"`, autofocus; failure line. Phone: Radix Dialog pinned at `bottom: inset` where `useKeyboardInset()` = `innerHeight - visualViewport.height - visualViewport.offsetTop` (listens to visualViewport resize/scroll) so the field sits above the on-screen keyboard. Web: `Popup` portalled into `popupHost`.
- `Overlay.jsx` ({host, children}): portal on web when a host exists.

### 2.13 `src/features/summary/` : REPLACE visual, keep the calls

- `SummaryPage.jsx`: `useQuery(["summary"], api.summary)` (no polling); body by `summary.kind`; `NotLoaded` (Retry disabled while fetching) only when there is no data; skeleton shape by role; `VoiceDock screen="jobs"` (the summary speaks as the Jobs screen).
- `ManagerSummary.jsx`: 4 tiles (open -> a Link to `/jobs`; overdue; waiting_parts; to_confirm); "To confirm" list of Links to the job (row tinted when `job.id === highlightJobId`) + one green "All good" button -> `useMutation(api.confirmAll)` -> `present(response)`; failure line; empty -> `summary.nothingToConfirm`; "By technician": avatar, name, bar `open / max`, count.
- `SoloSummary.jsx`: month label `monthLabel(lang, summary.month + "-01")`; 3 tiles (received, pending, jobs count); "Money pending": per job a Link (customer || work || "Job n", `dueLabel(completed_at ?? at)`, total) + small Paid button -> `useMutation(api.markPaid(id))` (all Paid buttons disabled while one is pending) -> `present(response)`; empty -> `summary.nothingPending`; weekly bars: `weeks[]` `{from,to,earned}`, height `earned/max * 80|96`, min 2 px, last week in ink, label `weekRange` "d–d".
- `parts.jsx`: `SectionLabel, Tiles, Columns, Column, QuietLine, FailedLine, NotLoaded, SummarySkeleton`.

### 2.14 `src/features/mywork/` : REPLACE visual, keep logic

- `useShareLink.js` (KEEP): `passportAddress(token)` = `${location.origin}/p/${token}`; `useShareLink(token, title)` -> `{ share(), copied }`: `navigator.share({title, url})` when present (an `AbortError` = the user closed the sheet, stop); else clipboard (`navigator.clipboard.writeText`, then the `execCommand("copy")` fallback); when neither works `location.assign(url)`; `copied` true for 2000 ms.
- `MyWorkPage.jsx`: `useQuery(["mywork"], api.myWork)`; Share button disabled without a token, shows a check + `mywork.copied` in an `aria-live="polite"` span; states: skeleton, network line + Retry (only when no data), `mywork.empty`.
- `PassportPage.jsx`: `useQuery(["passport", token], api.passport(token))`; `not_found` -> `passport.notFound`; other errors (no data) -> network + Retry; name, trade pair, count + `passport.finished`, rows. Never a customer, vehicle or price.
- `WorkList.jsx` ({rows, open, beside}): `open` = public page (date via `shortDate`, no customer/vehicle, the work line is the bold one); else `dueLabel` and "customer · vehicle" bold with the work quiet; stamp mark `self|employer`; `role="list"`/`listitem`.

---

## 3. The API seam

### 3.1 `src/api/index.js` (KEEP; extend with new calls)

- Adapter choice, once at load: `API_KIND = "mock"` when `import.meta.env.MODE === "test"`, or when `VITE_API === "mock"` and (`DEV` or `VITE_ALLOW_MOCK_BUILD === "true"`); else `"live"`. Written inline on `import.meta.env` so the bundler tree-shakes the mock out of a live build. `apiKindOf(env)` is the same rule as a testable function; `announceMock(kind, env)` logs once outside tests. With the mock, `installMockReset()` puts `window.kkMockReset()` in place.
- `setToken(token)`, `setAdapter(fn | null)` (tests swap in the live adapter or a fake: `(name, { token, args, clientId, timeoutMs }) => Promise`).
- `call(name, args, once, givenId, options)`: `once` calls carry a `client_id`. Rules (tested in `api/index.test.js`):
  - a caller-given id (`say`'s `client_id`) is used as is;
  - otherwise the id is kept per `actionKey = JSON.stringify([token, name, args])` (Blobs keyed by size and type) in `pendingIds`;
  - an id is reused only when the previous try failed with a retryable code (`network, in_progress, server_error, slow_down`) less than `RETRY_WINDOW_MS = 2 min` ago (the window starts at the failure, not the start), or while the call is still in flight;
  - any successful `once` call clears ALL kept ids (a later identical call is a new action);
  - every rejection is an `ApiError` (`toApiError`).
- `given(fields)` drops undefined/null/"" (a blank team code is not sent).
- `api` object:

| Seam call | `once` | Live HTTP (`api/live/index.js`) | Normalizer | Returns (types.js) |
|---|---|---|---|---|
| `health()` | no | `GET /api/health` (no token) | `normalizeHealth` | `Health {mode, version, features[]}` |
| `login({mobile, otp})` | no | `POST /api/login` JSON `{mobile, otp}` (no token) | `session` = `normalizeMe` + remembers `team` | `LoginResponse = Me & {token}` |
| `me({timeoutMs}?)` | no | `GET /api/me` (Bearer; optional shorter timeout) | `session` | `Me` |
| `logout()` | no | `POST /api/logout` (204) | | `null` |
| `jobs()` | no | `GET /api/jobs` | `normalizeJobs` | `{ jobs: JobSummary[] }` |
| `job(id)` | no | `GET /api/jobs/:id` | `normalizeJobDetail` | `JobDetail {job, timeline[], changes[]}` |
| `editJob(id, {field, value})` | yes | `PATCH /api/jobs/:id` JSON `{client_id, field, value}` | `normalizeSay` | `SayResponse` |
| `say({screen, source, text, audio, job_id, create, client_id})` | yes (caller's id) | `POST /api/say` multipart: `client_id, screen, source`, then `audio` (file name by type: `speech.mp4|wav|webm`) OR `text`; `job_id` only when not null (as a string); `create` only when true (`"true"`). A response whose card is `open_chat` is answered by `answerFromChat` | `normalizeSay` | `SayResponse` |
| `undo()` | yes | `POST /api/undo` JSON `{client_id}` | `normalizeSay` | `SayResponse` |
| `summary()` | no | `GET /api/summary` | `normalizeSummary` | `ManagerSummary | SoloSummary` |
| `confirmAll()` | yes | `POST /api/jobs/confirm` `{client_id}` | `normalizeSay` | `SayResponse` |
| `confirmJob(id)` | yes | `POST /api/jobs/:id/confirm` `{client_id}` | `normalizeSay` | `SayResponse` (no screen calls it today) |
| `markPaid(id)` | yes | `POST /api/jobs/:id/payment` `{client_id}` | `normalizeSay` | `SayResponse` |
| `decide(updateId, {decision, reason})` | yes | `POST /api/updates/:id/decision` `{client_id, ...decisionBody}` (`yes` -> `approved`; `no` -> `sent_back` + reason) | `normalizeSay` | `SayResponse` |
| `myWork()` | no | `GET /api/me/work` | `normalizeMyWork` | `MyWork` |
| `passport(token)` | no | `GET /api/passport/:token` (no token) | `normalizePassport` | `Passport` |
| `signup({mobile, name})` | no | `POST /api/signup` JSON `{name, mobile}` | none | `{ otp }` |
| `signupVerify({mobile, otp, kind, team_code, trade})` | no | `POST /api/signup/verify` JSON, blank `team_code`/`trade` left out | `session` | `LoginResponse` |

**Backend routes that exist and the seam does NOT call yet** (needed by the new canvas: Hisaab, Ask/chat, customer page, export): `GET /api/hisaab` (optional `?month=YYYY-MM`, any month up to this one, else 400), `GET /api/ask` (chat history: `{ messages: ChatMessage[] }`, last 50, oldest first), `POST /api/ask` (used only internally for `open_chat`; multipart like say, or JSON `{client_id, text}`; technician -> 403 `not_allowed`), `DELETE /api/ask` (clear chat), `GET /api/jobs/export.csv` (`text/csv`, `content-disposition: attachment; filename="kaamkosh-jobs.csv"`, needs the Bearer token so it cannot be a plain `<a href>`), `GET /api/customers/:id` (`CustomerPage {customer, jobs, stats, latest}`), `POST /api/customers/:id/merge` (JSON `{ into: <customer id> }`, not for a technician), `POST /api/held/:id/commit` and `/cancel` (`HeldResult`). `shared/types.ts` already has `Hisaab`, `AskResponse`, `ChatMessage`, `CustomerPage`, `InsightResult`, `Receipt`, `NextAction`, `HeldResult`. The say response also carries a `receipt` and supports the form field `hold=true` (read back, then save; the answer then has `held: { id, commit_after_ms }`): the frontend ignores both today (normalizers spread unknown fields through, so `response.receipt` is already reachable).

What adding those calls needs in the seam (all additive):

- `api/live/http.js` `request()` only knows `GET | POST | PATCH` in its JSDoc (the code passes any method through, so `DELETE` works) and always parses JSON: a 2xx that is not JSON throws `ApiError(502, "server_error")`. The CSV export needs a second small helper (same headers, timeout and error mapping, but `response.blob()`), then an object URL + a programmatic download.
- Every new name must be added in three places or it fails: `api` in `api/index.js` (with `once = true` for anything that saves, so it gets a `client_id` and the retry rules), `CALLS` in `api/live/index.js` (unknown name -> `not_found`), and a handler in `api/mock/handlers.js` (plus `ONCE` there for once-only calls, and `PUBLIC` for calls without a session), because every component test that does not `vi.mock("@/api")` runs against the mock.
- A new normalizer per shape in `api/live/normalize.js` + its typedef in `api/types.js` (pattern: `isObject` guard, spread, default the `_hi` fields and the lists).
- New react-query keys must be added to `CHANGED_KEYS` in `VoiceProvider.jsx` (see 2.6).

Fields the backend ALREADY sends that no screen reads and `api/types.js` does not list (they pass through the normalizers untouched, so a new screen can read them at once): `JobSummary.customer_id, paid, advance, due_amount, visit_time` and `payment: "partial"`; `JobDetail.neighbors {prev_id, next_id}`, `items[] {id, description, amount, minutes}`, `earlier[]` (up to five other jobs of the customer), `job.visit_number`; summary `tiles.{open, overdue, waiting_parts, awaiting_ok}` (the job lists behind each count) and `today {open, waiting_parts, completed_today, line}`; `by_technician[].done_today`; `MyWork.counts {employer, self, since}`; question card `expires_at` and `timeout_reply` (hands-free); `SayResponse.receipt` (`status, ok, saved, what, changes[], created[], updated[], removed[], reason, warnings[], next[] (NextAction), job, items[], money`) and `held`. **`payment: "partial"` is not handled anywhere today**: `PAYMENT_MARK` (rows.jsx, JobPanel.jsx) and `moneyMark` (voice/shared.js) map only `received` and `pending`, so a partly paid job shows no mark; `StatusMark` has no `partial` kind and there is no `status.partial` string.

### 3.2 `src/api/errors.js` (KEEP)

`STATUS_OF` code -> status map (`bad_request 400, no_session 401, bad_login 401, not_allowed 403, not_found 404, bad_team_code 404, in_progress 409, mobile_taken 409, too_large 413, slow_down 429, server_error 500, network 0`); `class ApiError(status, code, {retryAfter})`; `apiError(code, extra)`; `toApiError(anything)` (non-ApiError -> `server_error`).

### 3.3 `src/api/live/http.js` (KEEP)

`request(method, path, { token, json, form, timeoutMs })`: `Accept: application/json`; `Authorization: Bearer`; JSON body with content type, or FormData with none (the browser writes the boundary); AbortController timeout 60 s default (`timeoutMs` overrides); fetch rejection or timeout -> `ApiError(0, "network")`; 204/304 -> `null`; non-OK -> `ApiError(response.status, body.error if it is a known code and not "network", else "server_error", { retryAfter })` (`Retry-After` as seconds or an HTTP date); a 2xx that is not JSON -> `ApiError(502, "server_error")`. Paths are same-origin relative (`/api/...`): nginx in Docker, Vite's proxy (`/api` -> `http://localhost:8080`) in dev.

### 3.4 `src/api/live/index.js` (KEEP)

`liveAdapter(name, { token, args, clientId, timeoutMs })`; unknown name -> `not_found`. Module state `team` (set by `login`/`me`/`signupVerify`) feeds `normalizeSay(answer, { team })` for the saved-card heading. `answerFromChat`: for an `open_chat` card, `POST /api/ask` JSON `{ client_id: askId(clientId), text: card.text }` where `askId = first 60 chars + "-ask"` (a client_id belongs to one route); the result becomes `{ ...response, card: null, reply: answer.reply, mode: answer.mode ?? response.mode }`; failures in `PASSED_ON` (`network, server_error, in_progress, slow_down, no_session`) are rethrown (Retry is safe); any other failure or an empty reply shows the exported `NO_ANSWER_HERE` line (`{ hi: "यह सवाल अभी यहाँ नहीं देखा जा सकता।", en: "This question cannot be answered here yet." }`). **With a real Ask/chat screen in the new design this branch should become a navigation to that screen instead; `types.js` currently says the `open_chat` card never reaches a screen.**

### 3.5 `src/api/live/normalize.js` (KEEP; all pure, copy-on-write, each tested)

| Function | Produces |
|---|---|
| `SAVED_TITLE` | `{ saved: {hi:"सेव हो गया", en:"Saved"}, newJob: {hi:"नया जॉब बन गया", en:"New job created"} }` |
| `normalizeHealth(h)` | `features` always an array |
| `normalizeMe(me)` | `user.name_hi ?? name`; `shop.team_code ?? null`; `features` array |
| `normalizeJob(job)` | `customer_hi, vehicle_hi, assignee_hi, confirmed_by_hi` fall back to the plain field; `work ?? null`. Unknown fields pass through |
| `normalizeJobs(answer)` | `{ ...answer, jobs: [] }` always |
| `normalizeTimelineItem(item)` | `kind` (`cost_request` when a decision is present, else `update`); `decision`: `pending -> null`, `approved -> "yes"`, `sent_back -> "no"`; `text`: `null` for a Paid tap (`isPaidTap`: empty transcript and (`amount_kind === "payment"` or bare `payment === "received"`)), else `text ?? transcript_t ?? both(transcript)`; `said`: only for `amount_kind === "cost"` rows whose words are not the API's own `^Parts cost [\d,]+ rupees$` line; `work, author_hi, reason, old_amount, changed_by(_hi), decided_by(_hi), decided_at, deleted_at` defaulted |
| `normalizeJobDetail(detail)` | job as above + `complaint, complaint_t, place, place_hi` defaulted; `timeline` mapped; `changes` array |
| `decisionBody(answer)` | `{decision:"approved"}` or `{decision:"sent_back", reason}` |
| `normalizeSavedCard(card, {team})` | `title` (`newJob` only when `is_new && team`), `is_new` boolean, `job` normalized, `line, note` defaulted, `amount, amount_kind, payment, status` read from `changes[]` by `field`, `old_amount`, `changes`, `can_undo` boolean; `parts_cost` passes through |
| `normalizeAnswerCard(card, replyParts)` | rows: `job` normalized; pending rows get `at = job.completed_at ?? job.at`; history rows get `text = both(title)` when missing. With `reply_parts` -> `about = { kind:"matches", count, ...nulls }`, `title`, `line`. Else `about` with `_hi`, `place`, `total` defaulted, or `null` |
| `normalizeQuestionCard(card)` | choices' jobs normalized; `form = choices.length === 1 && !choices[0].job ? "yes_no" : "jobs"` |
| `normalizeDoneCard(card)` | `can_undo` boolean; `jobs` normalized |
| `normalizeErrorCard(card)` | `retry`, `doubt` booleans |
| `normalizeCard(card, {team, replyParts})` | dispatch by kind; unknown kinds (e.g. `open_chat`) pass through; non-object -> `null` |
| `normalizeSay(response, {team})` | `transcript ?? null`, `reply ?? null`, `card` normalized with `response.reply_parts` |
| `normalizeSummary(summary)` | `counts` from `tiles.{open,overdue,waiting_parts}` list lengths and the awaiting list, overridden by `summary.counts` when sent; solo: `month, received, pending, jobs, pending_jobs[], weeks[]` defaulted; manager: `kind:"manager"`, `to_confirm` (= `to_confirm ?? tiles.awaiting_ok`), `by_technician` with `name_hi` |
| `normalizeMyWork(work)` | rows with `_hi` fallbacks and `work`; `count`; `passport_url`; `passport_token` (or the last segment of the url) |
| `normalizePassport(page)` | `name_hi`, `trade ?? null`, `count`, rows |

Screen-side shapes are the JSDoc typedefs of `src/api/types.js` (types only, `export {}`): `Line {hi,en}`, `ErrorCode`, `Mode`, `Feature`, `Health`, `JobStatus`, `Role`, `Me`, `LoginRequest/Response`, `JobSummary` (`id, number, customer(_hi), vehicle(_hi), plate_last4, status, total, payment "received"|"pending"|null, due, is_repeat, assignee(_hi), overdue, confirmed, confirmed_by(_hi), confirmed_at, completed_at, work: Line|null, at`), `TimelineItem`, `ChangeItem`, `JobDetail`, `JobEdit`, `SavedCard`, `AnswerRow`, `AnswerCard`, `Choice`, `QuestionCard`, `DoneCard`, `ErrorCard`, `Card`, `SayRequest`, `SayResponse`, `ManagerSummary`, `SoloSummary`, `MyWork`, `Passport`, `SignupRequest`, `SignupVerifyRequest`. Note: the backend's `payment` can now also be `"partial"` and jobs carry `items, advance, paid, due_amount, visit_time` (docs/frontend-integration-notes.md section 8); `types.js` does not list them yet.

### 3.6 `src/api/mock/` (KEEP; extend when new seam calls are added, or tests of new screens cannot run)

- `index.js`: `mockAdapter(name, request)` (0 delay in tests, 350 to 800 ms otherwise; `setMockDelay`; throws `network` when `navigator.onLine === false`; returns a JSON deep copy), `installMockReset()`, re-exports `resetMock`, `setMockNow`.
- `store.js`: the world in `localStorage["kk.mock.v1"]`, re-read on every request (two tabs share it), re-seeded when the stored seed day is not today (sign-up accounts and their work are carried over; sessions of living users survive); `memory.tries` (login throttling) and `memory.replays` (once-only answers by `token|clientId`); `now()` / `setMockNow()`; `getDb()`, `commit()`, `resetMock({keepSessions})`.
- `db.js`: `seed(now)`: the canvas world dated relative to today: users Imran (solo, 9000000001/1111), Meena (manager, …02/2222), Raju, Salim, Deepak (technicians, …03/3333, …04/4444, …05/5555); shops "Imran Electricals" (solo) and "Meena Service Centre" (team, code `MEENA2`, next number 142); `DB_VERSION`, `MEENA_TEAM_CODE`, `dayPlus`, `istAt`, `blankUpdate`, `blankJob`.
- `handlers.js`: `handle(name, {token, args, clientId})`: session check (public: `health, login, passport, signup, signupVerify`), once-only replay for `say, undo, editJob, confirmAll, confirmJob, markPaid, decide` (needs a 1..64 char clientId), then the handler. Mirrors the backend: login throttling (5 tries / 60 s -> `slow_down` with retryAfter), `MAX_TEXT = 300` -> `too_large`, a recording gets the "no mic here" error card (the mock has no speech service), undo rules, corrections, cost decisions, roles. **The mock's `FEATURES` list is `new_job, correct, manager, refresh, money, cost_request, my_work, signup`: no `hisaab`, `chat`, `hands_free`.** It returns cards already in the screen shape (it does not go through `normalize.js`).
- `parser.js` (`parse(raw, world, opts)`, `parseAmount`), `lexicon.js`, `replies.js` (bilingual reply lines), `views.js` (`summarize`, `timelineItem`, `listJobs`, `managerSummary`, `soloSummary`, `workRows`, `lastFourWeeks`).
- `testkit.js`: `PEOPLE`, `CANVAS_NOW = 2026-11-26T10:30:00Z` (Thu 26 Nov 2026, 4 pm IST: "today" of the old drawings), `freshWorld(at)`, `loginAs(who)`, `type(text, extra)`, `failure(promise)`.

How tests use it: because `MODE === "test"`, any test that imports `@/api` without mocking it talks to the mock world end to end (job, jobs, mywork, start, summary page tests and the three mock test files). They call `freshWorld()` + `setMockDelay(0)` in `beforeEach`, `loginAs("raju")` to get a real `me`, and fake the clock with `vi.useFakeTimers({ now: CANVAS_NOW })`. Other tests replace `@/api` with `vi.mock` (routes, session, VoiceProvider, views). `api/live/*.test.js` use `live/testkit.js` (`stubFetch`, `answer`, `fieldsOf`, real-shaped samples `JOB, LOGIN_RAJU, LOGIN_SONU, TIMELINE_ITEM, SAVED, OPEN_CHAT, ASK`) and `setAdapter(liveAdapter)`.

---

## 4. i18n

### 4.1 Language choice and storage

`LanguageProvider({ children, initial })`: `lang` is `"hi" | "en" | null`; read from `localStorage["kk.lang"]` (or the `initial` prop, used by every test); `setLang(next)` writes storage and state; an effect sets `document.documentElement.lang = lang ?? "hi"`. `useLang()` -> `{ lang (falls back to "hi" for drawing), chosen (lang !== null), setLang }`. The language is a DEVICE setting chosen before login (`/language` is forced by the guards while `chosen` is false); it is never sent to the server and not stored on the account. The account sheet/menu switch changes it live.

### 4.2 Strings

`src/strings/index.js`: `import.meta.glob(["./*.js", "!./index.js", "!./*.test.js"], { eager: true })`, merging every file's default export `{ hi: {...}, en: {...} }` into `STRINGS`. Adding a file is enough. Flat dotted keys, namespaced by area; one file per area:

- `common.js`: `app.name, app.tagline, lang.hi, lang.en, tab.jobs|summary|mywork, action.type|speak|stop|ok|undo|retry|yes|no|next|start|back|send|logout|share|allowMic|stopVoice, field.typeHere, status.paid|pending|new|in_progress|waiting_parts|completed|late|estimate|confirmed|removed|self|employer, reply.network, reply.noMic`
- `job.js`: `job.number {n}, job.changedBy {name}, job.customer, job.whyNot, job.reason.customer_refused|wrong_amount|not_needed, job.approved, job.partsCost {amount}`
- `jobs.js`: `jobs.open {n}, jobs.finished, jobs.emptyTitle, jobs.emptyLine`
- `mywork.js`: `mywork.copied, mywork.empty, passport.finished, passport.notFound`
- `parts.js`: `parts.send|back|close|otp|hintWho|hintWhat|hintHowMuch`
- `reply.js`: `reply.pastWork, reply.moneyPending`
- `shell.js`: `shell.sections|account|close|language|teamCode|unreachable`
- `start.js`: `start.mobile, sentTo {number}, wrongOtp, slowDown, tryAgain, newAccount, name, anyDigits, badNumber, testOtp, alone, team, teamCode, wrongTeamCode, slowDownMinutes {n}, taken, login, trade, trade.vehicle|electrician|general, otpExpired, startAgain`
- `summary.js`: `summary.open|late|waitingParts|toConfirm|allGood|nothingToConfirm|byTechnician|paid|pending|jobs|moneyPending|nothingPending|earnedEachWeek|notLoaded`
- `voice.js`: `voice.listening|thinking|hint|notHeard|micWhy|tooLong|slowDown|slowDownMinutes {n}|notSaved`

Each file's header comment says which artboard the words came from and which are "not drawn". Dynamic keys in code: `status.${kind}`, `lang.${code}`, `job.reason.${reason}`, `start.trade.${value}`, and section `label`s.

### 4.3 Lookup

- `translate(lang, key, vars)`: `STRINGS[lang][key] ?? STRINGS.hi[key] ?? key`; `{name}` placeholders replaced from `vars` (unknown placeholders left as written).
- `useT()` -> `t(key, vars)` bound to the current language (stable per language).
- **No plural handling**: strings are worded to avoid it ("Open jobs · {n}", "{n} मिनट…"); the one English plural ("Wait {n} minutes") is only used when n > 1, with a separate singular key (`voice.slowDown` / `start.slowDown` "Wait a minute"). Plural sentences such as "2 jobs confirmed" come from the API, already worded in both languages.
- API bilingual data: `pickLine(lang, line)`: `null -> ""`, a string as is, a `{hi,en}` pair -> `line[lang] ?? line.en ?? line.hi ?? ""`. `pickField(lang, record, field)`: on Hindi `record[field + "_hi"] ?? record[field]`, on English `record[field]`. `usePick()` -> `{ line(pair), field(record, "customer") }`. Rule: every sentence the app "says" comes from the API reply (`response.reply`), only labels and the app's own failure lines come from strings.

### 4.4 `src/lib/format.js` (all India time: fixed +5:30, no Intl)

`money(amount)` "₹1,500" (whole rupees, western thousands comma `\B(?=(\d{3})+(?!\d))`, digits 0-9 in both languages, sign before ₹); `istDay(value)` "YYYY-MM-DD"; `dayDiff(value, now)`; `dateLabel(lang, value)` "Tue, 24 Nov" / "मंगल, 24 नवंबर"; `shortDate(lang, value)` "24 Nov"; `monthLabel(lang, value)` "November" / "नवंबर"; `dayLabel(lang, value, now)` Today / Yesterday / dateLabel (past days in lists); `dueLabel(lang, value, now)` Today / Tomorrow / Yesterday / shortDate (Hindi "कल" serves both ways); `timeLabel(value)` "11:40" twelve-hour, no am/pm; `countdown(seconds)` "0:18"; `initial(name)` first Devanagari syllable (consonant + matras) or first Latin capital. Accepts ISO timestamps, `YYYY-MM-DD` days, or Dates. Pinned by `lib/format.test.js`. The new canvas uses formats this file does not have (for example "Today · Sat, Nov 28", "₹1,450 · 2 jobs"): add new functions, do not change these (tests and the mock import them).

---

## 5. Styling

- **Tailwind 4** through `@tailwindcss/vite`; no `tailwind.config`, no PostCSS config. `src/index.css` starts with `@import "tailwindcss"; @import "tw-animate-css";`.
- **Theme (`@theme` in index.css)**, mirroring `docs/kaamkosh_design_system.md`:
  - colours: `paper #faf7f0, surface #ffffff, sunken #f1ede3, line #e8e2d5, line-strong #8c8576, ink #1b1b18, ink-2 #55524a, voice #2b3fb5, voice-tint #e7eaf9, rec #ff6b5e, ok #176b3d, ok-tint #e1f1e6, wait #8a4b00, wait-tint #fdedc8, late #b3261e, late-tint #fae6e3, scrim rgba(27,27,24,0.28)`
  - font: `--font-sans: "Roboto", "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", sans-serif` (system fonts, NOTHING is downloaded; no `<link>` to a font host, no `@font-face`)
  - text sizes as theme tokens with line heights (and weights): `figure 32/38 600, title 28/34 600, heading 22/28, strong 18/24 600, body 18/26, small 16/22`
  - radii `mark 8, card 14, sheet 24`; shadows `sheet 0 -8px 32px rgba(27,27,24,.12)`, `popup 0 12px 40px rgba(27,27,24,.16)`
  - animations `--animate-sheet-up: sheet-up 200ms ease-out` (translateY 100% -> 0), `--animate-fade-in: fade-in 200ms ease-out`, `--animate-ring: ring-spin 1s linear infinite`, `--animate-tick: tick-draw 320ms ease-out 80ms both` (stroke-dashoffset 24 -> 0), keyframes declared inside `@theme`
  - `tw-animate-css` is imported but none of its classes is used by the app's own parts (it came with the shadcn setup)
- shadcn variable block (`:root` + `@theme inline`): `--background, --foreground, --card, --popover, --primary (= ink), --secondary, --muted, --accent, --destructive, --border, --input, --ring, --radius: 14px` mapped to the tokens. Nothing consumes them today (no `components/ui`).
- `@layer base`: every border colour defaults to `line`; `html` text-size-adjust and no tap highlight; `body` margin 0, paper background, 18/26, `overscroll-behavior-y: none`; `button, a, [role=button]` pointer cursor + `touch-action: manipulation`; `:focus-visible` 2 px ink outline, offset 2; placeholder colour ink-2.
- Utilities: `tabular` (`font-variant-numeric: tabular-nums`), `pb-safe` (`padding-bottom: max(16px, env(safe-area-inset-bottom))`), `pt-safe` (`padding-top: env(safe-area-inset-top)`). Many screens also write `pb-[max(24px,env(safe-area-inset-bottom))]` inline.
- `@media (prefers-reduced-motion: reduce)`: all animations and transitions cut to 0.01 ms.
- Class style in components: Tailwind utilities with bracketed px values copied from the canvas (`gap-[12px]`, `h-[56px]`, `rounded-[28px]`) mixed with scale classes (`gap-3`, `px-4`); `cn()` everywhere; inline `style` only for computed values (bar heights, keyboard inset, AppMark size).
- **Radix**: only `Dialog` from `radix-ui`, in `components/kk/Sheet.jsx` and `features/job/NameEditor.jsx`.
- **Icons**: `lucide-react` components (ArrowLeft, ArrowRight, Car, Check, ChevronDown, CirclePlus, Clock, History, IndianRupee, Keyboard, List, Lock, LogOut, MessageCircle, Mic, MicOff, Package, RefreshCw, RotateCcw, RotateCw, Share2, TriangleAlert, Undo2, User, Users, Volume2, WifiOff, Wrench, X, Zap) plus hand-drawn SVGs in `components/kk/icons.jsx`. lucide draws at stroke-width 2; the new canvas inlines its own SVG paths at stroke-width 1.75, so icons must be re-made as inline SVG components (keep `aria-hidden="true"` or biome's `a11y/noSvgWithoutTitle` fails).
- **PWA** (`vite.config.js`, `VitePWA`): `registerType: "autoUpdate"`, `injectRegister: "auto"`, manifest `name/short_name "KaamKosh"`, `lang "hi"`, `start_url "/"`, `scope "/"`, `display "standalone"`, `orientation "portrait"`, `background_color "#FAF7F0"`, `theme_color "#FAF7F0"`, icons `/icon-192.png`, `/icon-512.png` (any + maskable); workbox precaches `**/*.{js,css,html,svg,png,ico,woff2}`, `navigateFallback "/index.html"`, denylist `/^\/api\//`, `cleanupOutdatedCaches`. `index.html`: `<html lang="hi">`, viewport with `viewport-fit=cover`, `<meta name="theme-color" content="#FAF7F0">`, favicon.svg + favicon-48.png + apple-touch-icon.png. `public/favicon.svg` is a `#2B3FB5` rounded square with a white mic. All of these colours and icons belong to the OLD look.
- `vite.config.js` also: alias `@` -> `./src`; dev server port 5173, proxy `/api` -> `http://localhost:8080`; vitest `environment: "jsdom"`, `include: ["src/**/*.test.{js,jsx}"]`.
- Production serving: `infra/nginx.conf` serves the built app, `/p/` and `/` fall back to `/index.html`, `/assets/` immutable; no Content-Security-Policy header (a Google Fonts `<link>` would not be blocked, but it would be a third-party request and would not work offline; prefer bundling woff2, which workbox already precaches).

---

## 6. Tests and checks

### 6.1 What `npm run check` runs (root `package.json`)

`npm run lint && npm run typecheck && npm test`.

- **lint** = `biome check .` (Biome 2.6.9; formatter + linter + import sorting). Config `biome.json`: ignores `**/dist`, `package-lock.json`, `docs`, `canvas`, `**/dev-dist` (so `frontend/src` IS checked; the canvas export is not). Formatter: 2 spaces, line width 100, double quotes. Linter: `recommended` preset plus errors for `correctness/noUnusedImports`, `correctness/noUnusedVariables`, `suspicious/noExplicitAny`, `style/useImportType`, `style/noNonNullAssertion`. CSS parser has `tailwindDirectives: true`. Rules from `recommended` that the current code had to answer (each with a `// biome-ignore <rule>: <reason>` line): `correctness/useExhaustiveDependencies`, `a11y/noAutofocus`, `a11y/noStaticElementInteractions`, `a11y/useSemanticElements`, `suspicious/noArrayIndexKey`. Also expect `a11y/useButtonType` (every `<button>` needs `type`), `a11y/noSvgWithoutTitle` (inline SVG needs `aria-hidden` or `<title>`), `a11y/useKeyWithClickEvents`, `a11y/useValidAnchor` (no `<a>` without a real href: the canvas uses `<a href="x.dc.html">` for navigation, which must become router `Link`s or buttons). Import order is enforced (sorted, `@/` paths before relative ones as in the existing files).
- **typecheck** = `npm run typecheck --workspaces --if-present`: only `shared` and `backend` have a `typecheck` script (`tsc --noEmit`). **The frontend is not typechecked**; `jsconfig.json` is for editors only and JSDoc types are documentation.
- **test** = `npm test --workspaces --if-present && npm run test:infra`: shared and backend run `node --test` (some backend tests need Postgres via `DATABASE_URL`); frontend runs `vitest run`.
- **CI** (`.github/workflows/ci.yml`): Node from `.nvmrc` (24), Postgres 17 service on 5442, then `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (so `vite build` with the PWA plugin must pass). A second job runs `docker compose up -d --build --wait` and `scripts/smoke.sh http://localhost:8080`: for the frontend it only checks that `GET /` is 200 HTML and that the first `<script src>` in it loads.

### 6.2 How tests render

No shared render helper file. Each test file builds its own tree: `QueryClientProvider` (a fresh `QueryClient` with `retry: false`, or `createQueryClient()`) > `LanguageProvider initial={lang}` > (`SessionProvider`) > `MemoryRouter initialEntries` > routes. Neighbouring modules are replaced with `vi.mock` by module path and steered through `vi.hoisted` objects: `@/layouts/useIsWide.js` (`{ useIsWide: () => flag }`), `@/layouts/index.jsx` (`AppShell`, `useIsWide`), `@/session/index.jsx` (`useSession`), `@/features/voice/VoiceProvider.jsx` (`useVoice`), `@/features/voice/VoiceDock.jsx` (a `data-testid="dock"` box with `data-screen`, `data-job`), `@/features/account/AccountSheet.jsx`, `@/features/account/AccountMenu.jsx`, `@/api`, and in `routes.test.jsx` every page module (each replaced by a component that renders its own name). Time: `vi.useFakeTimers({ now: CANVAS_NOW, shouldAdvanceTime: true })` or `{ toFake: ["Date"] }` + `vi.setSystemTime`. Queries are by role and visible text (`getByRole("button", { name })`, `getByText`), a few by attributes (`a[data-job="141"]`, `input[type="password"]`, `[data-update]`, `[data-parts-cost]`, `[data-cost-request]`, `[data-decision]`, `[data-said]`, `[data-kind]`, `[data-badge]`, `[data-part="scrim"|"popup"|"waveform"]`, `[data-job-panel]`) and about 45 assertions on Tailwind class names.

### 6.3 Every test file

Size of each (plain `it(`/`test(` calls; 47 more cases come from `.each` tables): routes 16, session 10, appUpdate 3, api/index 12, live/http 14, live/index 34, live/normalize 43, mock/flows 35, mock/handlers 35, mock/parser 19, format 6, capabilities 10, voiceReducer 20, VoiceProvider 15, views 21, parts 14, shell 5, job 24, jobs 16, mywork 11, start 25, SummaryPage 4. Total 392 + tables, 22 files. A baseline run before the rewrite (`npm test -w frontend`) gives the number to hold: the 14 logic files below are about 270 of them.

**Logic tests: must keep passing unchanged (do not touch the code they cover except additively)**

| File | Covers |
|---|---|
| `api/index.test.js` | client_id rules of the seam (own id, fresh id, kept for a retry, 2-minute window, in-flight, cleared by a later success), `apiKindOf`, `announceMock`, `api.me({timeoutMs})` |
| `api/live/http.test.js` | `request`: headers, JSON vs form, 204/304, error from body code + status, Retry-After seconds/date, proxy 502/503/504, non-JSON success, fetch rejection, 60 s timeout |
| `api/live/index.test.js` | every live call's method/path/body, the say form fields, the audio file name by type, saved heading by shop kind, `open_chat` -> `/api/ask` (ids, refusals, retry), failures, seam + live adapter together |
| `api/live/normalize.test.js` | every normalizer (sessions, jobs, timeline incl. Paid tap and parts cost, decide body, saved card, answer card, question card, done/error, summary, my work, passport) |
| `api/mock/flows.test.js` | the canvas stories end to end against the mock (Imran, Raju, Meena, once-only, review fixes) |
| `api/mock/handlers.test.js` | sessions, jobs, say limits, storage/re-seed, summary, tap actions, my work/passport, sign-up |
| `api/mock/parser.test.js` | numbers in words, names, intents |
| `lib/format.test.js` | money, IST day, labels in both languages, clock, countdown, initials |
| `session/session.test.jsx` | refused token (drop, passport query kept), unreachable flow (retry, online, visibility, backoff 2/4/8/10 s, one check at a time), a 401 from a query / mutation / outside call signs out |
| `session/appUpdate.test.js` | reload once on worker update, not on first install |
| `speech/capabilities.test.js` | `pickEngine`, `canRecord`, `hasRecognition`, `micPermission`, `clipFile` |
| `features/voice/voiceReducer.test.js` | every transition of the reducer, `savedJobId`, `changesData`, `inputModeOf` |
| `features/voice/VoiceProvider.test.jsx` | hook-level (`renderHook`, no DOM): a sentence end to end, permission then block, retry with the same payload, server `retry: true`, dock attach/detach ends the loop, late replies, `present`, sign-out on `no_session`, API refusals, `isFinalFailure`, wait minutes, blocked mic recovery, a reply after the 30 s wait still refreshes |
| `routes.test.jsx` | every guard, role access to `/summary` and `/my-work`, refused token, unreachable screen, public passport, phone job page vs web keeping JobsPage mounted, remembered `from`, `sectionsFor`. Survives a visual rewrite IF the page module paths, `@/layouts/useIsWide.js` and the route table stay; must be extended for new routes |

**Mixed: logic assertions worth keeping, but they render the visual components and assert the OLD canvas words, roles, classes; they will break and must be rewritten against the new markup**

| File | Covers | What breaks |
|---|---|---|
| `components/kk/parts.test.jsx` | Button variants/sizes, StatusMark words, OtpBoxes typing/backspace/paste/error, BottomBar, TextBar Enter/Shift+Enter/empty, Waveform 38 bars, HintMarks, Sheet dialog + Escape | class assertions (`h-[56px]`, `bg-voice`, `bg-ok-tint`, `text-late`, `border-late`), component API |
| `layouts/shell.test.jsx` | tabs per role in both languages, `aria-current`, phone header gap 16/20 px, single-section heading | the whole tab model if the new header is not tabs; class assertions (`gap-[16px]`, `overflow-x-auto`, `flex-none`, `whitespace-nowrap`) |
| `features/voice/views.test.jsx` (799 lines) | `surfaceKind`, `messageLook` (pure: keep), every view in both languages on phone and web, Paid inside the pending answer (late close, network line, sign-out), Escape/focus rules of the web pop-up, reduced motion, VoiceDock modes | about 25 class assertions (`bg-ink`, `border-ink`, `bg-voice`, `text-figure`, `line-through`, `h-[48px]`...), old words |
| `features/job/job.test.jsx` | shop job seeded (C7), removed update, corrected amount, confirmed stamp, cost request for technician/manager (OK, No + 3 reasons), name edit (save, unchanged closes), solo job, gone job redirects, real-API rows (parts cost, Paid tap, 403) | words, `text-small`/`text-ink-2` class checks, `data-*` hooks (keep them) |
| `features/jobs/jobs.test.jsx` | solo day groups, saved-row tint, empty state, `byDay` (pure: keep), shop lists, web selection rules (first job, address, pinned across re-sort, old highlight ignored), skeleton | `bg-ok-tint`, `bg-sunken` class checks, `a[data-job]`, words |
| `features/mywork/mywork.test.jsx` | list + stamps + Share, copy for 2 s, share sheet, today's entry, stale list kept on a failed refetch, empty; passport page states | `h-[64px]`, `h-[56px]`, words |
| `features/start/start.test.jsx` (526 lines) | language, login (10 digits, +91 paste), OTP (wrong, clear, 4th digit logs in, `from`, 429, network), sign-up 3 steps incl. team code, trade, refusals, lost-answer recovery, expired OTP | words; two class checks on the pinned footer (`pb-[max(...)]`); `input[type="password"]` selector |
| `features/summary/SummaryPage.test.jsx` | manager H1/W14 + All good, solo H4/W15 + Paid | words and structure |

---

## 7. Behaviours the current app has (rewrite checklist)

Session and shell
1. Kept session checked on start with a 10 s timeout; blank paper screen while loading (`session/index.jsx`, `routes.jsx Quiet`).
2. Server unreachable: token kept, "Cannot reach the server." + Retry, auto-retry with 2/4/8/10 s backoff, on `online`, on tab visible (`session/index.jsx`, `routes.jsx Unreachable`).
3. Any 401 `no_session` from any query, mutation, voice action or direct call signs out everywhere and lands on `/login` (`session/queryClient.js`, `VoiceProvider.perform`, `AnswerView.markPaid`).
4. Sign-out clears all cached data except the public passport query; sign-in clears the whole cache (`session/index.jsx`).
5. Language forced before login, stored per device, switchable live from the account sheet/menu; `<html lang>` follows (`i18n/index.jsx`, `routes.jsx`, `account/AccountBody.jsx`).
6. Deep link kept through login: a signed-out visit to `/jobs/141` ends at `/jobs/141` after the OTP; only same-origin paths accepted (`routes.jsx SignedIn`, `start/parts.jsx afterLogin`, `LoginPage`, `OtpPage`).
7. Sections by role and feature flag; a section someone does not have redirects to `/jobs` (`session/sections.js`, `routes.jsx Section`).
8. Account: name, team code for a team's manager, language switch, Log out (`account/*`).
9. PWA: installable, app shell offline, `/api` never cached, the open page reloads once when a new service worker takes over (`vite.config.js`, `session/appUpdate.js`).
10. Web keeps the Jobs list mounted while jobs are opened (`routes.jsx JobRoute`).

Start
11. Phone number field: +91 prefix, 5+5 grouping, pasted `+91…`/`0…` numbers reduced to 10 digits (`components/kk/Field.jsx`).
12. OTP: 4 masked boxes, auto-advance, backspace, arrows, paste, auto-submit on the 4th digit, red state + line on a wrong code, next digit after an error starts fresh, double-submit guard (`Field.jsx OtpBoxes`, `OtpPage.jsx`).
13. Error wording: wrong OTP, wait a minute / wait N minutes (from `Retry-After`), bad number, taken number (with a link to login carrying the number), wrong team code, no network, try again (`start/parts.jsx`).
14. Sign-up in 3 steps with router state between them; back buttons keep what was typed; test OTP shown; alone / team; team code normalised; trade picker for solo and new team; lost-answer recovery through login; expired OTP path (`start/Signup*.jsx`).
15. Enter submits every start form (`StartFrame` is a form).

Jobs and job
16. Jobs list polled every 5 s (feature `refresh`), refetched on window focus, memoised rows (`JobsPage.jsx`, `rows.jsx`).
17. Solo: grouped by India day, newest first; shop: open jobs (with count) then finished (`JobList.jsx`).
18. Loading skeleton, empty state, network failure with Retry; a failed background refresh keeps the list (`JobsPage.jsx`).
19. The row of the job just saved is tinted while the reply is open; on the web the saved job opens beside the list; the open job never changes on a refresh (`JobsPage.jsx`, `voiceReducer highlightJobId`).
20. Job detail polled every 5 s; gone or foreign job (404/403) returns to the list on the phone (`JobPanel.jsx`).
21. Solo job: sentences, parts cost as a quiet line with the said words, total with struck old amount, Paid/Pending (`JobPanel.jsx SoloJob`).
22. Shop job: number, customer, vehicle + plate, status, Late, assignee · due, complaint, Confirmed by · when, cost requests, timeline with removed rows struck through and corrections ("Changed by") (`JobPanel.jsx ShopJob`, `Timeline.jsx`).
23. Tap the customer name to edit it; unchanged or empty just closes; the field rides above the on-screen keyboard; the result is shown by the shared reply surface with Undo (`NameEditor.jsx`).
24. Cost request: manager sees No / OK; No asks one of three reasons; technician sees the card only; answered state shown; network failure line (`CostRequest.jsx`).

Voice loop
25. Type and Speak controls on Jobs, Job and Summary; the dock tells the loop which screen/job it speaks about (`VoiceDock.jsx`).
26. Engine choice: server speech (record audio, send as `voice`) vs browser recognition (send text as `device_speech`) vs none (text box only) (`speech/capabilities.js`, `VoiceProvider`).
27. Own "why the mic" screen before the browser prompt, once per device (`kk.micAsked`); denied -> text box with a banner; comes back by itself when the permission changes (`VoiceProvider`, `MicPermissionView`, `VoiceDock`).
28. Listening: live waveform (38 bars), 25 s countdown with a hard stop, Stop sends, closing the sheet also stops and sends (`ListeningView`, `ReplySurface`, `VoiceProvider`).
29. Thinking: ring + the heard sentence; cannot be closed; 30 s give-up shown as no network; `in_progress` polled up to 10 times (`ThinkingView`, `VoiceProvider`).
30. Saved / answer (history, pending with Paid, matches, plain) / question (yes-no, which job, new job) / message (undo done, nothing to undo, OK given with Undo, doubt, error, no network + Retry, wait, too long, not saved) surfaces (`features/voice/*View.jsx`).
31. Undo from the saved sheet and from the done message (`VoiceProvider.undo`).
32. Retry resends the identical action with the same `client_id`; no double saves (`VoiceProvider`, `api/index.js`).
33. Replies are read aloud on the phone layout only, in the screen's language; speaker button shown while speaking; any tap stops the voice; new action stops it (`VoiceProvider`, `speech/speak.js`, `shared.js useHeadVoice`).
34. Typing: Enter sends, Shift+Enter newline, IME-safe, grows to 3 lines; on the phone the empty box collapses back to the pills on blur (`Bars.jsx`, `VoiceDock.jsx`).
35. Lists refresh after any save, done, undo, confirm, paid, decision; server mode changes are applied to the session (`VoiceProvider.take`).
36. Leaving every page that has a dock ends the loop and closes the mic; signing out resets it (`VoiceProvider.attachDock`).
37. An accounts question on the Jobs mic is answered in the sheet through `/api/ask` (`api/live/index.js answerFromChat`).
38. Web pop-up focus management and Escape (`components/kk/Sheet.jsx Popup`).
39. Reduced motion: still waveform, no animations (`Voice.jsx`, `index.css`).

Summary, My work, Passport
40. Manager summary: 4 counts, jobs to confirm (links), "All good" confirms all and shows the answer with Undo, load by technician (`ManagerSummary.jsx`).
41. Solo summary: month figures, money pending with one-tap Paid (answer shown with Undo), four weekly bars (`SoloSummary.jsx`).
42. My work: finished work with Self recorded / Employer attested stamps; Share via share sheet, clipboard ("Link copied" for 2 s) or opening the page (`MyWorkPage.jsx`, `useShareLink.js`).
43. Public passport page at `/p/:token` with no login, no shell, no customer/vehicle/price; Not found state (`PassportPage.jsx`).

Easy to lose (small rules that no artboard draws)
44. Unknown addresses and `/` resolve through `Home` (language -> login -> jobs); a signed-in visit to any start page bounces to `/jobs` (or the remembered `from`), so the language can only be changed from the account sheet/menu once signed in (`routes.jsx`).
45. `/jobs/abc`, `/jobs/0`, `/jobs/-1` on the phone redirect to `/jobs` (`JobPage.jsx`); on the web an id that is not in the list falls back to the pinned or first job (`JobsPage.jsx`).
46. On the web a sentence is always about the list (`screen: "jobs"`, no `job_id`), on the phone job page it is about that job (`VoiceDock` props). The Summary page speaks as `jobs` too.
47. A choice tap (`choose`) sends `source: "choice"` with the choice's own `text`, `job_id` and `create`; the sentence heard before stays on the thinking surface (`VoiceProvider.choose`).
48. Double-submit guards: `inFlight` refs on OTP, sign-up step 1 and step 3; mutation buttons disabled while pending (Paid, All good, No/OK, name OK); `submitText`, `choose` and `undo` ignored while thinking; `startListening` ignored while listening/thinking or while an engine is open.
49. Paid inside the pending-answer sheet keeps working if the sheet is closed mid-call: the lists refresh but no new sheet opens (`AnswerView.markPaid`, `present(done, { show: false })`).
50. The typed draft survives a job being opened beside the list on the web, and survives a failed send only as the "heard" sentence (the box itself is cleared on send) (`VoiceDock.jsx`).
51. Names are shown in the screen's language from `_hi` twins with a plain-field fallback, work lines from `{hi, en}` pairs; the avatar letter is a whole Devanagari syllable (`i18n/index.jsx`, `lib/format.js initial`).
52. Dates and clocks are India time whatever the device's zone; "कल" is both yesterday and tomorrow (`lib/format.js`).
53. A late job shows the Late mark instead of its due day (`job/meta.js whoWhen`, `JobChoiceRow`).
54. A solo job's name is tappable only when the job HAS a customer name; a shop job's name is drawn (and tappable) only when there is one (`JobPanel.jsx`).
55. The team code is shown only to a team's manager (the server sends it only then) (`AccountBody.jsx`).
56. Log out calls the server, ignores its failure, clears local state and lands on `/login` with `replace` (`session/index.jsx`, `AccountBody.jsx`).
57. The mock world for `VITE_API=mock` dev runs: re-seeded each new day, `window.kkMockReset()` from the console, 350 to 800 ms answer delay, `navigator.onLine === false` -> network error (`api/mock/*`).
58. Every focusable control has a visible 2 px ink focus ring (`index.css :focus-visible`); every icon-only button has an `aria-label` from strings.

---

## 8. Conventions

- **Language**: plain JavaScript, `.jsx` for anything with JSX, `.js` otherwise. No TypeScript, no PropTypes. Types are JSDoc typedefs in `api/types.js`, referenced as `/** @returns {Promise<import("./types.js").JobDetail>} */`.
- **Files**: components `PascalCase.jsx`, one page per file with a `default` export (`JobsPage.jsx`, `AccountSheet.jsx`); shared parts and views use named exports (`components/kk/*`, `features/voice/*View.jsx`); helper modules are lower-case (`meta.js`, `shared.js`, `parts.jsx`, `rows.jsx`, `useShareLink.js`, `useIsWide.js`). Tests sit beside the code as `<area>.test.jsx` / `.test.js`, one per feature folder.
- **Folders**: `features/<area>/` (pages and their parts), `components/kk/` (shared visual parts behind a barrel `index.js` whose JSDoc lists every part's props), `layouts/`, `session/`, `speech/`, `i18n/`, `strings/`, `lib/`, `api/{live,mock}`.
- **Imports**: alias `@/` = `frontend/src` (vite alias + jsconfig). Always with the file extension (`@/i18n/index.jsx`, `./JobPanel.jsx`), except the barrels `@/components/kk` and `@/api`. Sorted by Biome. Screens import the API only from `@/api` ("Every screen imports from here and nothing else of the API"); tests may import `@/api/mock/testkit.js`, `@/api/live/normalize.js`.
- **Comments**: plain, short English sentences; a `/** ... */` block above every export saying what it draws or does, naming the canvas artboard ids in brackets ("(canvas B7, C3)"); `//` lines explain WHY at the tricky spot ("Only a refusal signs out…"). Module header comments in two or three lines. Every `biome-ignore` carries a reason after the colon. No em dashes; colons and full stops.
- **Components**: function components and hooks only; context + `useX()` hook that throws outside its provider (`useSession`, `useLang`, `useVoice`); "latest values" kept in a `live` ref so callbacks stay stable; server data only through react-query (`useQuery` keys `["jobs"]`, `["job", id]`, `["summary"]`, `["mywork"]`, `["passport", token]`); taps that save use `useMutation` and hand the `SayResponse` to `voice.present(response)`; no global store.
- **Text**: no literal UI words in components: everything through `t("key")`; data through `pick.field` / `pick.line`; numbers and dates through `lib/format.js`. One script per screen (Hindi screens Devanagari only, digits always 0-9).
- **Styling**: Tailwind classes via `cn()`; canvas px values in brackets; theme token names for colours and text sizes; `tabular` on amounts; test hooks as `data-*` attributes (`data-job`, `data-update`, `data-part`…), not test ids (only test stand-ins use `data-testid`).
- **Accessibility habits**: real `<button type="button">` / router `Link`; `aria-label` from strings on icon-only buttons; `aria-current` on the open tab/row; `aria-pressed` on toggles; `role="alert"` on failure lines; `role="status" aria-busy` on skeletons; `aria-hidden` on decorative icons; sheets named by `aria-labelledby`; tap targets 48 px or more.
- **localStorage keys**: `kk.token`, `kk.lang`, `kk.micAsked`, `kk.mock.v1` (mock only).
- **Git**: the design spec asks for `feat:` / `fix:` / `chore:` prefixes; the latest commits on `main` are plain sentences ("Hisaab takes a month (the web month picker)"). Dependencies go in `devDependencies`.

---

## 9. What the three docs say, and what of it still binds a rewrite

**`docs/superpowers/specs/2026-11-28-frontend-design.md`** (the plan the current frontend was built to):

- Decided by the owner, still in force: React + Vite + Tailwind + shadcn/ui, JavaScript only (no TypeScript), an installable PWA, dependencies as `devDependencies`, strings in `frontend/src/strings/` taken from the canvas, sheets and pop-ups are state and not routes, nothing in the app starts with `/api`, the service worker caches the shell only.
- Listed as "calls I made (say so to reverse any)", so open to change by the new canvas: the 1024 px layout switch and "voice reads replies aloud only in the phone layout"; the route list; the tab rule; motion ("sheet slide-up 200 ms, waveform, countdown, thinking ring, the saved tick. Nothing else moves").
- It planned a `components/ui/` folder of re-themed shadcn primitives and a `useVoiceLoop` hook in `speech/`. Neither exists: the parts are hand-made in `components/kk/` and the loop is `features/voice/VoiceProvider.jsx` + `speech/voiceReducer.js`.
- It says the "New account" link is shown "when the server lists `signup`". The code always shows it (`LoginPage.jsx`), and `api.health()` is never called. A rewrite can honour the doc by asking `api.health()` once on the login screen.
- "Left out: Hisaab and chat (no screens). Hands-free. A dark theme. Offline saving." The new canvas now draws Hisaab, Ask and more, so this list is what the rewrite ADDS.
- Its "Checks" still describe done: lint, test and build pass from the root, `docker compose up` + `scripts/smoke.sh` pass, each screen compared with its artboard at 390 x 844 and 1440 x 900 in both languages.

**`docs/kaamkosh_design_system.md`** (v2, 27 Nov): the OLD look. Its tokens are exactly the `@theme` block of `index.css` (paper/ink/voice-blue, system Roboto + Noto Sans Devanagari, lucide at 2 px stroke, radii 8/14/24) and its part descriptions are what `components/kk/*` draw. All of that is replaced by the canvas + Tessera tokens. Its seven rules are product rules rather than a look, and the current code and tests lean on them: voice first with a word AND an icon for every meaning; one language and one script per screen (the only exception is the two language names); flat colour, one soft shadow on sheets and pop-ups; sizes 32/28/22/18/16 and nothing smaller, regular and semibold only; tap targets 48 or more (main buttons 56, Type/Speak pills 64); no demo label, sample chips or user switch; a header tab appears only when its section exists (one section = a plain title). Where the new canvas contradicts one of these (smaller text, a third weight), the canvas wins by the brief; where it is silent, these are the house rules.

**`docs/design-decisions.md`** (backend-side decisions, newest first). The parts that touch the frontend:

- "Read back, then save" is opt-in: the app must send `hold=true` on `/api/say`; the answer then carries `held { id, commit_after_ms }` and nothing is saved until `POST /api/held/:id/commit` (or a spoken "haan", or the wait running out; "nahi" or `/cancel` drops it). "The shipped frontend is unchanged until it sends it."
- Every say answer has a `receipt` derived from the response (status, what changed, why not, `next` actions such as undo, commit, cancel, say, choose, open_job, open_chat, retry, type, ask_manager, ok). The current views do not read it; the new canvas ("every reply carries a receipt") should be drawn from it.
- `payment` gained `"partial"`, and jobs carry `paid`, `advance`, `due_amount`, line `items` and `visit_time` (see 3.1 for what the current screens do with them: nothing).
- "Nahi" declines any question and no longer undoes the last save; a spoken answer to a cost request is final; a technician can give a job only to themselves; `mode.speech` stays `"sarvam" | "none"` because "the frontend checks it literally" (`speech/capabilities.js pickEngine`): do not add a third value on either side.
- The line "The Docker-served web app is still the mock (the frontend has no HTTP adapter yet)" is out of date: `api/live/` is that adapter and is the default outside tests.

`docs/frontend-integration-notes.md` (95 lines, cited by `api/live/index.js` and `normalize.js`) is the field-by-field list of where the real API and the screen shapes differ; section 1 is the method/path table that `CALLS` implements.
