# KaamKosh voice fix plan — listening, readback, payment update, hands-free coverage

Status: **plan only — no code changed yet.** Nothing to commit or push; implementation only on approval.
Decisions already made by Wilson:

1. **Acknowledge first:** after "Hey KaamKosh" the app must acknowledge (tone + spoken prompt) and _only then_ start listening for the sentence.
2. **Over-received = correction:** a plain "I got 3000" after money was already received is treated automatically as a **correction of the received total** (not an extra payment, not a silent clamp).
3. Quiet window: **2 seconds** (both engines) — decided by Wilson. See §5.

---

## Evidence (from the two screenshots)

**Screenshot 1 — readback card (test sentence 1)**

- Heard: _"…battery 1800 ki I total **600500** lene hain"_ — the user said **6500**; number got glued into **₹6,00,500**.
- Amount ₹6,00,500; Payment **–** (the "3000 advance mila, baki 3500" tail never reached the fields).
- Readback repeats the bill 3×: _"₹6,00,500 charged, ₹4,000 parts cost. Cost: inverter ₹2,200, battery ₹1,800… Charged ₹6,00,500, profit ₹5,96,500. Please check: bill ₹6,00,500 is far above…"_
- The cost-check safety net did fire (bill ≥ 8× cost) — good — but it speaks the wrong, huge figure at length.

**Screenshot 2 — Job 47 Sunita (test sentence 3)**

- User said: thermostat 800, element **1200**, bill 4500, discount 500, _"4000 lene hain, 2000 mil gaye, 2000 baki hai"_.
- Saved instead: element **₹200**, Bill **₹2,000**, "Payment received ₹2,000 in full". Discount/final-bill clauses lost; parser promoted "2000 mil gaye" into bill = paid.
- Then user said _"I got 3000"_ → timeline gained **"Payment received ₹3,000 in full"** (21:39) but **Billed stayed ₹2,000**, Left to pay Nil. Progress entry added; amount never updated. ← the reported payment bug.

---

## Issue 1 — Listening is very wrong on Chrome desktop (hands-free)

### Root cause

- Stepper "1 Wake word heard" ⇒ hands-free flow was used. In that flow the sentence **never goes to Sarvam**:
  - `frontend/src/features/voice/VoiceProvider.jsx`, `onWake`: wake-alone → `handsFns.current.open("recognition")` (forced browser recognition); wake+sentence in one breath → recognized `rest` sent directly as `source: "device_speech"`.
  - Recognition language = screen language (`recognitionTag`, VoiceProvider.jsx:71): English screen ⇒ **en-IN**. Chrome's English recognizer hears Hinglish: "six thousand five hundred" → `600500`, "1200" → `200`, words drop.
- Tap-to-speak (the flow that works on mobile) uses **recorder → server STT** (`capabilities.pickEngine` in `speech/capabilities.js`): recorder sends audio to `POST /api/say`, server order `sarvam,elevenlabs` (Sarvam Saaras v4 primary, ElevenLabs Scribe v2 fallback), language auto-detected.
- Contributing: 3 s quiet segmentation (see §5) can cut a long money sentence at a clause pause; the continuation then arrives as a separate sentence (feeds Issue 3).

### Fix

1. **Acknowledge-first flow (decision 1):** on wake phrase alone _or_ wake+rest, always: play wake tone → speak the prompt _"Yes, go ahead"_ (already prefetched via `prefetchSpeech` when hands-free turns on; `WAKE_PROMPT_SERVER_MS = 3000`, cut-off `WAKE_PROMPT_MAX_MS = 4500`) → only after the prompt ends (or times out) open the mic for the sentence. The mic must never be open while the prompt plays (`prompting` flag already enforces this for the wake listener; keep it for the recorder too).
2. **Sentence engine:** replace `open("recognition")` with `open()` (no forced kind) so the normal engine is used — recorder→Sarvam when server speech is on, browser recognition only as fallback. Ensure the wake listener is fully stopped before the recorder opens (mic contention check in `speech/wake.js` stop semantics).
3. **Same-breath `rest`:** do **not** send recognition text as the sentence anymore. Acknowledge, then listen fresh via the normal engine; the user repeats the sentence after the prompt. (Tradeoff accepted: one repetition, in exchange for never sending en-IN-mangled Hinglish.) Fallback: if only recognition is available, keep sending `rest` as today.
4. Keep existing number sanity nets (cost-check caught `600500`). Audit the known "Chrome adds a digit" repairs (`backend/src/say/parser.ts:2246`, `multitask.ts:777`) against the glued-digit pattern; extend only with a general, tested rule.
5. Optional if recognition-only devices remain: when screen is English but the wake phrase was heard via Hinglish variants, prefer `hi-IN` for the sentence — only if step 2/3 leave a real fallback case; do not guess otherwise.

### Tests / verification

- Frontend: `VoiceProvider.handsfree.test.jsx` — wake alone ⇒ acknowledge spoken, then normal engine opens; wake+rest ⇒ rest not sent, prompt plays, fresh listen; recognition-only fallback unchanged. `wake.test.js` if wake stop semantics change.
- Manual (desktop Chrome, local server on 8091): run the 12 test sentences hands-free; confirm stored `job_update.source = voice` and transcripts show 6500 / 1200 etc.

---

## Issue 2 — Readback is long and repetitive

### Root cause

Three layers each restate the money, then all are spoken by server TTS (ElevenLabs, ≤400 chars — `frontend/src/speech/speak.js SERVER_MAX_CHARS`):

1. `backend/src/say/reply.ts` `r1/r2` + `moneyEn` — "work done, ₹6,00,500 charged, ₹4,000 parts cost" (+ profit).
2. Cost/receipt lines appended in `backend/src/say/apply.ts` — "Cost: inverter ₹2,200, battery ₹1,800, ₹4,000 in all. Charged …, profit …".
3. `backend/src/say/pipeline.ts` (~L488) appends the **full** `costCheck` line (`backend/src/say/moneyGuard.ts:568`) onto the reply — bill, cost, profit a third time.

### Fix

1. **Pipeline (first, safest):** keep the full `costCheck` text as the on-screen receipt warning; append only a short spoken ask to the reply (new 5-language Line, e.g. en _"Please check that amount."_).
2. **Apply/reply:** when a cost check fires, drop the separate profit restatement in the appended lines (main reply already states charged + cost). Touch `apply.ts` extra-line building and `reply.ts` money composition carefully — many golden tests compare exact English (`reply.test.ts`, `pipeline.test.ts`, `apply.test.ts`).
3. Amounts stay ₹-grouped (`grouped()` in `display.ts`); with Issue 1 fixed the figures spoken will be the right ones.

### Tests / verification

- `pipeline.test.ts`: check ⇒ short ask appended, full warning still on receipt. `reply.test.ts`/`apply.test.ts` updated expectations for trimmed lines.
- Manual: trigger a cost-check sentence; readback states each figure once + short ask; total spoken length noticeably shorter.

---

## Issue 3 — "3000 received" added a progress entry but amount didn't update

### Root cause chain

1. _"I got 3000"_ parses as a **payment note** (amount + received, no work/finding — `apply.ts:78-94 isPaymentNote`), routed to the old job (`apply.ts:592-621`).
2. By design a payment note **never changes the total** (`apply.ts:1053`); the ₹3,000 payment row is inserted anyway (~L980).
3. `backend/src/recompute.ts deriveJob` (L92-97) clamps `paid = min(total, Σreceived)` = min(2000, 2000+3000) = **2000**; due = `GREATEST(total−paid,0)` = 0 (`shopdb.ts:389`).
4. Timeline labels the new row **"₹3,000 in full"** (paid ≥ total after clamp) — looks recorded, figures never move. Overpayment is silently swallowed. The same-amount-twice guard (`apply.ts:783`) only catches _equal_ amounts within 2 minutes.

### Fix (decision 2: auto-treat as correction of received total)

Semantics to implement:

- Words **"aur / phir se / dobara / again"** (`AGAIN` regex, `apply.ts:344`) ⇒ _additional_ payment, current behavior (add a payment row).
- A plain amount with a received-word and no "aur/phir se" ⇒ **corrected received total**: money received on the job becomes exactly that amount.
  - Amount > already received: insert one payment row for the delta (amount − paid_so_far) so Σreceived = amount; reply line: received corrected to ₹X (and bill/due restated from the job's real figures).
  - Amount < already received: reduce the newest received note(s) by the delta (reuse the exact-received logic already used by the PATCH-received path, `jobVoiceApply.ts` ~L2103 `setField` on the note) so Σreceived = amount; never below 0.
  - Amount > bill total: received total is corrected as said, `paid` stays clamped at the bill in `recompute.ts`, but the reply must say so plainly (e.g. _"Received corrected to ₹3,000. Bill is ₹2,000."_) instead of the misleading "in full" timeline label. Do **not** auto-raise the bill.
- Keep the `deriveJob` clamp as a safety net for imported/legacy data only.
- Readback for these sentences happens _before_ save (held flow), so the correction wording will be heard and confirmable/cancellable as usual today.

### Tests / verification

- `apply.test.ts`: paid-in-full job + "I got 3000" ⇒ received total becomes 3000 (one delta row ₹1,000), bill unchanged, reply states correction; partial job (due 1000) + "1500 got" ⇒ received corrected to 1500, due 0, no fake "in full" overpay row; "aur 3000 de diye" ⇒ additional ₹3,000 row (old behavior); downward correction reduces newest note; no-bill-yet job unchanged (bill follows money, `noBillYet` L922).
- Manual: reproduce Job 47 scenario via API/typed sentences; check timeline shows one correction entry, Billed/Paid/Due consistent.

---

## Issue 4 — Hands-free only works on Home, not inside Jobs

### Suspected root cause (to confirm in implementation step 1)

- Hands-free is gated on a **voice dock being mounted**: `VoiceProvider.jsx` `handsActive` (~L913) requires `dockCount > 0`; `attachDock()` (L829) is called by `VoiceDock` (mobile) / `VoicePanel` (web) on mount.
- The dock/panel is mounted **per screen**, not in the layout shell. Mounted today: Home (`MobileHome.jsx:103`, `WebHome.jsx:177`), Jobs list solo (`MobileSoloJobs.jsx:94`, `WebSoloJobs.jsx:84`), Job detail (`MobileShopJob.jsx:359`, `WebShopJob.jsx:99`). Screens without it (e.g. Ask, Summary/Insights, My work, customer/team screens — enumerate all routes in `frontend/src/routes.jsx`) ⇒ `dockCount = 0` ⇒ wake listener never arms, toggle may be hidden (`VoicePanel.jsx:325` hides it when quiet/mic-unusable).
- Secondary gates to verify per screen: phase must be idle/reply/held for the wake arm (`LISTENING_PHASES`, VoiceProvider wake effect ~L1015); `pageVisible`; signed-in state. Provider itself wraps all signed-in routes once (`routes.jsx:57 SignedIn`), so state should persist across navigation.

### Fix

1. **Diagnose first:** enumerate route → dock/panel mount matrix; in the running app log `handsActive/handsMode/dockCount/phase` per screen to confirm which gate blocks Jobs/job-detail.
2. **Preferred:** mount the dock/panel from the layout shells (`layouts/WebShell.jsx`, `MobileShell.jsx`) for all signed-in screens, with each screen still setting voice context via `setContext` (already the pattern). One mount, no per-screen gaps, navigation-safe (attach/detach already handles dock→dock transitions, L837 comment).
3. **Fallback:** add `attachDock` mounting to every missing screen (Ask, Summary, My work, Customer, Team…).
4. Ensure the Hands-free toggle/status is visible and truthful on every screen (no silent disappearance); when hands-free is on but a screen has no dock, that must be impossible after the fix.

### Tests / verification

- Frontend: shell/dock mount tests (`layouts/shell.test.jsx`, dock attach/detach), `VoiceProvider.handsfree.test.jsx` navigation case (Home → Jobs → Job: wake still arms).
- Manual: enable hands-free on Home, navigate Jobs list → open a job → Ask → Insights; say "Hey KaamKosh" on each; acknowledgment + listening must work on all.

---

## §5 — What is the "quiet window"? (decided: 2 seconds)

When you stop talking, the app does not send the sentence instantly. It waits for a stretch of **silence** to decide "the sentence is over":

- **Recognition** (`frontend/src/speech/recognition.js:9`, `QUIET_MS = 3000` today): after the last word, 3 s with no new word ⇒ sentence finished and sent. (Also `NOTHING_YET_MS = 8000`: max wait for the _first_ word.)
- **Recorder** (`frontend/src/speech/recorder.js:9`, `QUIET_MS = 3000` today): after speech was heard, 3 s below `QUIET_LEVEL` ⇒ clip stops and is sent to Sarvam.
- **Wake listener** (`frontend/src/speech/wake.js`) has its own quiet constant for taking the sentence after a wake — audit and align.

Effects:

- Pause **longer than the window mid-sentence** (e.g. between money clauses) ⇒ sentence is cut there; the rest becomes a new sentence (this likely contributed to the split "…2000 mil gaye" / "I got 3000" events).
- Shorter window = snappier replies, more risk of cuts at natural pauses. Longer = fuller sentences, slower feel, room noise can leak in.

**Decision (Wilson): quiet window = 2 seconds.** Change `QUIET_MS` to `2000` in `recognition.js` and `recorder.js` (and align `wake.js`), then verify with the 12 test sentences spoken at natural pace. If a clause pause over 2 s cuts a sentence, that is a deliberate tradeoff (faster replies win). Separate from the tap-listen countdown (`LISTEN_SECONDS`) and the readback hold timers — different clocks, untouched.

---

## Issue 5 — Hands-free sometimes only works after a browser reload; permission choice matters

### Reported behaviour

- Hands-free intermittently doesn't start; **reloading the browser fixes it**.
- At the microphone permission prompt: choosing **"Allow this time"** works; choosing **"Allow while using this app"** (persistent) does **not** — until reload.

### Root cause (in code today)

Permission state is only ever **queried one-shot** (`capabilities.js:34 micPermission()`); nothing listens for permission _changes_ (no `PermissionStatus.onchange` anywhere in `frontend/src`). Failures latch into sticky states that only a reload clears:

1. Wake recognition dies with `not-allowed`/`service-not-allowed` before/without a grant (`wake.js:223 FATAL` → `"denied"`, or `"unsupported"` via `serviceNotAllowedCode`).
2. `VoiceProvider` `onError` handler queries permission once: state `"denied"` ⇒ `handsError = "blocked"`; otherwise `"denied"`. Either sets `handsActive = false` — the wake listener never re-arms.
3. Recovery today is partial and event-dependent:
   - `"denied"` clears only on the next **page** `pointerdown` (once) — answering the browser's own permission prompt is not a page pointerdown, so nothing retries.
   - `"blocked"` clears only on window `focus`/`visibilitychange` recheck — granting through Chrome's prompt/site-settings UI may fire neither, so it stays latched.
   - `"unsupported"` (`recUnsupported = true`) clears only when the tab becomes visible again.
4. Reload resets all error state (`useState` initials) while the hands-free ON choice persists in localStorage (`kk.handsFree`, VoiceProvider.jsx:221) — so after reload it simply starts clean and works. That matches the symptom exactly.
5. Why "this time" works but persistent doesn't (hypothesis to confirm in step 1): the one-time choice resolves the _pending_ mic request inside the same gesture chain (tap path), so no error latches; the persistent choice is often made after the attempt already died, and with no permission-change listener the latched error is never re-examined.

### Fix

1. **Subscribe to permission changes:** while hands-free is on (or the voice loop is mounted), `navigator.permissions.query({ name: "microphone" })` and listen to `status.onchange`: on `granted`/`prompt` → clear `handsError`, clear `recUnsupported`, re-arm the wake listener. This is the missing hook for "user just allowed in browser UI".
2. **Retry poll as backstop:** while `handsOn && handsError`, re-query permission every ~3 s (same pattern as the existing `"failed"` auto-retry) and clear when allowed — covers browsers with flaky `onchange`.
3. **First-ever grant through the explainer path:** if permission state is `"prompt"` when hands-free is switched on, route through the existing mic explainer (`allowMic` → `open()`), which triggers Chrome's prompt from a real user gesture via `getUserMedia`, instead of letting SpeechRecognition fail noisily first. Start wake only after the grant resolves.
4. **Unstick the toggle:** clicking the Hands-free toggle/status while it's ON but in error state should _retry_ (clear error + re-arm), not silently turn off (today `setHandsFree(true)` does clear the error, but the toggle's click handler flips `!on` first when already on).
5. Keep `blocked` copy honest: when permission is truly denied in browser settings, the status line keeps pointing there (existing strings) — but it must recover automatically the moment the user allows, without reload.

### Tests / verification

- Frontend tests: mock `PermissionStatus` — grant arriving via `onchange` clears `blocked`/`denied`/`recUnsupported` and re-arms wake; poll retry clears a latched error; toggle-on with permission `"prompt"` goes through the explainer.
- Manual matrix (fresh Chrome profile each row): (a) hands-free first, choose "Allow this time" → works, still works after navigating Home→Jobs→Job; (b) hands-free first, choose "Allow while using this app" → works **without reload**; (c) block mic in site settings, turn hands-free on (blocked shown), then allow in site settings while staying on the page → recovers by itself; (d) reload the page mid-error → hands-free resumes (existing behaviour preserved); (e) tap-to-speak first-time prompt unchanged.

---

## Issue 6 — Mobile design looks AI-made and cluttered; speak panel too big; modal needs a phone-native flow

### What's wrong today (from the code)

- **Bottom tab bar** (`layouts/MobileShell.jsx:68` `TABBAR`): a floating pill card (`borderRadius: 999px`, border, shadow, margin on all sides) with text-only pills, active pill in solid `--neem`. Reads as a generic template bar; text-only tabs wrap awkwardly in long languages (see the `clamp()` font hack at L85).
- **Speak dock** (`features/voice/mobile/VoiceDock.jsx`): resting dock stacks a hint/status line, the speak bar, a language chip and the hands-free toggle — plus an optional **"Try saying" hints strip** above it. Total footprint is tall and busy; the page content pays for it on every screen.
- **Listening sheet** (`features/voice/mobile/ListeningSheet.jsx`): big 36px countdown timer, progress track, 96px stop button, caption, hint — and **no transcript at all**. While speaking you see a timer, not your words.
- **Thinking sheet** (`ThinkingSheet.jsx`): the heard sentence only appears _after_ listening ends ("Heard: …" box). No streaming.
- **Hands-free modal** (`features/voice/HandsFreeModal.tsx`, CSS in `HandsFreeModal.css`, string keys `r3.handsFreeModal.step.*` / `t1..t5`): a 6-step vertical stepper (Waiting → Wake word heard → Hearing the job → Reading the fields → Read back → Saved) with a headline + subtext per step. Fine on desktop; on a phone it is a tall, noisy list that pushes the actual content (what you said, the reply) down.
- Why no live text on mobile today: the recorder path has no partials until Sarvam answers; the on-device "peek" recognition that feeds partials on desktop is explicitly **disabled on phones** (`VoiceProvider.jsx` ~L583: _"shortcut: not on a phone, where a second listener breaks recognition on Android"_, gated by `isDeskNow()`).

### Design direction (premium = restraint, not decoration)

Constraints for the redesign pass:

- One accent (existing `--primary`/`--neem` family), hairline borders (`--rule`), no gradients, no shadows except the sheet's own; generous whitespace; tabular numerals; motion limited to soft fades/pulse. No emoji-as-markers, no purple/indigo AI look (per Wilson's standing design rule).
- Touch targets ≥44px, `env(safe-area-inset-bottom)` respected, keyboard inset behaviour of the type dock preserved.

### Fix

1. **Bottom navigation** (`MobileShell.jsx` `TABBAR`/`TAB`/`TAB_ON`): replace the floating pill card with a flat bar — hairline top border, no card/shadow/margin, icon + label per tab (icons from the existing `Icon` set), active state = accent icon/label (no filled pill), inactive = muted. Labels single-line with ellipsis (drop the two-line wrap hack when icons carry meaning). Verify all 5 UI languages fit; safe-area padding stays.
2. **Speak dock slimming** (`VoiceDock.jsx`): single compact row (~56–64px): mic/speak button, type affordance, hands-free ear toggle, language chip only if it fits without wrapping. Remove the always-visible hint/status line (status moves into the toggle's dot/title and the sheet); collapse the "Try saying" hints strip to opt-in (first-run only per screen, dismissible, not stored tall space). Target: dock ≤ ~1/3 current height on Home.
3. **Mobile modal = 4 simple states, no step list** (phone widths only; desktop `HandsFreeModal` keeps its stepper):
   - **Streaming** — live partial transcript (see 4), small pulsing mic dot, elapsed/remaining as a thin progress hairline, stop button. Replaces `ListeningSheet`'s timer-first layout.
   - **Processing** — the final heard sentence in large type, one calm status line ("Understanding…"), subtle shimmer; no "Heard:" label box.
   - **Read out loud** — the reply as the hero text (this is also the confirm/correct screen — keep ✕/✓ affordances), stop-speaking control.
   - **Saved** — one-line confirmation, auto-dismiss (existing note timing).
     Implement as a phone variant inside `VoiceOverlay.jsx`/`HandsFreeModal.tsx` keyed off `isWebNow()`/width, reusing existing sheets' actions (`stopListening`, `stopSpeaking`, confirm/cancel). Delete nothing desktop-side.
4. **Streaming text while speaking (mobile):** render `voice.partial` live inside the Streaming state. Sources, in order:
   - Engine = recognition: partials already flow (`recognition.js onPartial` → `showPartial`).
   - Engine = recorder (Sarvam): enable the peek recognition on mobile **for display only**, guarded: start it after the recorder is running, cancel it with the recorder, and if it errors (Android mic contention — the reason it was disabled), fail silently to today's behaviour (no partials) rather than breaking the recording. Validate on a real Android Chrome device before shipping; if contention kills the _recording_, keep peek desktop-only and show an animated "listening" waveform instead — decide from device evidence, not preference.
5. **Audit pass** over mobile voice surfaces for the same clutter: `VoiceNote`, `ReplySheet`, `PermissionSheet`, `ThinkingSheet` — one primary action per sheet, copy shortened (reuse existing string keys where possible; new keys only for the 4 state labels, all 5 languages, kn/bn/ta marked draft).

### Tests / verification

- Frontend: `VoiceDock`/`ListeningSheet`/`overlay.test.jsx` updated (streaming text renders from `partial`; no step list at phone width; dock height/content assertions), `shell.test.jsx` tab bar (icons, aria-current unchanged).
- Visual/manual: Android Chrome + iOS Safari screenshots at 360px and 412px widths for Home/Jobs/Job — dock slim, tab bar flat, modal states in order Streaming→Processing→Read out loud→Saved, partial text visible while speaking, keyboard-open type dock still usable. Desktop web unchanged (stepper modal intact).

---

## Issue 7 — Hands-free does not work in mobile browsers

### Diagnosis to run first (matrix before code)

Hands-free wake listening needs `SpeechRecognition` (`capabilities.js hasRecognition`, `wake.js`). Per mobile browser this differs:

- **iOS Safari / CriOS / FxiOS / EdgiOS:** excluded or `service-not-allowed` — wake can never arm; today this surfaces as a dead/disabled toggle or silent failure.
- **Android Chrome:** constructor exists, but recognition is server-backed (needs network + Google services), sessions end quickly; `wake.js` quick-end guard (`MAX_QUICK` → `"failed"`) can latch `handsError="failed"` (auto-retries every 3 s) and look dead. A second mic consumer (recorder peek, Issue 6.4) can also starve it.
- **In-app WebViews** (the app's own PWA installed scope should be fine; third-party webview browsers often lack recognition entirely).

### Fix

1. **Honest capability state:** when wake recognition is unavailable on this browser, the toggle says why (`voice.hf.unsupported` copy exists) and hands-free shows disabled — never an on-looking toggle that silently does nothing. Point iOS users to tap-to-speak as the primary path (no fake hands-free).
2. **Android Chrome:** instrument why the wake session ends (quick-end counter, error names) with the existing `trace()` in `wake.js`; fix the top cause (likely: recognition session killed while recorder/peek holds the mic, or restart backoff storm). Ensure wake and recorder never hold the mic simultaneously (existing `session.current` guard + `prompting` flag; audit the peek path from Issue 6.4 against this).
3. **Permission interplay:** Issue 5's `PermissionStatus.onchange` recovery applies on mobile too — include Android Chrome in that test matrix (grant after deny must recover hands-free without reload).
4. **No wake word without recognition:** do not promise hands-free where the platform cannot hear a wake phrase; tap-to-speak remains the fallback everywhere (already the design). Revisit only if an on-device wake-word engine is ever adopted — out of scope here.

### Tests / verification

- Frontend: capability matrix tests in `capabilities.test.js`/`wake.test.js` (iOS UA strings, no-constructor, quick-end storm → honest unsupported state).
- Manual device matrix: Android Chrome (hands-free on → wake → acknowledge → sentence), iOS Safari (toggle disabled with reason, tap-speak works), desktop Chrome unchanged. Record which browsers pass before/after.

---

## Implementation order

1. **Issue 3 (backend payment correction)** — self-contained, API-testable today with typed sentences.
2. **Issue 2 (readback shortening), pipeline part first** — backend-only; update golden expectations deliberately.
3. **Issue 4 diagnosis + shell dock (hands-free everywhere)** — frontend; needed before manual hands-free testing inside Jobs.
4. **Issue 1 (acknowledge-first + recorder engine + drop same-breath rest)** — frontend mic-handoff risk; after 3, tested on Home + Jobs + Job screens.
5. **Quiet window = 2 s (§5)** — `QUIET_MS` 3000 → 2000 in `recognition.js` + `recorder.js` (align `wake.js`), then the 12-sentence test pass.
6. **Issue 5 (permission-change recovery)** — `PermissionStatus.onchange` subscription + retry poll + explainer-first grant; can bundle with step 4 (same files).
7. **Issue 6 (mobile design: tab bar, slim dock, 4-state modal + streaming)** — design pass first (mock the 4 states), then components; needs a real Android device check for the peek-streaming decision (6.4).
8. **Issue 7 (hands-free on mobile browsers)** — diagnosis matrix first; honest unsupported states + Android wake fix; can bundle with step 4/6 where files overlap.

After each step: `npm test` (backend/frontend/infra) and typecheck. Note: `npm run typecheck` currently fails on 3 pre-existing errors in `backend/src/routes/tts.test.ts` (found in the earlier review) — fix separately or bundle if desired.

## Manual verification script (after fixes)

Local server on 8091, desktop Chrome:

1. Hands-free on Home: "Hey KaamKosh" → tone + _"Yes, go ahead"_ → then sentence 1 → transcript reads 6500 / 3000 / 3500; source `voice`.
2. Same inside Jobs list and inside a Job detail (Issue 4).
3. Cost-check sentence ("…600500…"-style or huge bill vs small cost): readback states figures once + short "Please check that amount"; receipt warning still full.
4. Job 47 scenario: pay ₹2,000 in full, then say "I got 3000" ⇒ received total corrected to ₹3,000 (one delta entry), bill still ₹2,000, reply says so; then "aur 500 de diye" ⇒ additional ₹500 received.
5. Permission matrix (Issue 5): fresh profile, hands-free first with "Allow this time" and with "Allow while using this app" — both work with **no reload**; deny in site settings, then allow while staying on the page — hands-free recovers by itself.
6. Regression: tap-to-speak on mobile layout unchanged; typed sentences unchanged; undo still works after corrections.
7. Mobile design (360px + 412px, Android Chrome & iOS Safari): flat tab bar, slim dock, modal shows Streaming (live partial text) → Processing → Read out loud → Saved with no step list; desktop modal unchanged.
8. Mobile hands-free matrix: Android Chrome wake works end-to-end; iOS shows honest unsupported state and tap-to-speak works.

## Risks / rollback

- Mic handoff (wake recognition → recorder): worst case a missed first word — mitigated by opening the recorder only after the prompt ends and keeping the fallback to recognition.
- Dropping same-breath `rest` changes a measured feature (see `wake.js` tests) — tests updated deliberately; feature flag not available, revert is one commit-sized change (but nothing will be committed without instruction).
- Received-total correction rewrites note amounts: undo stack must capture it (existing `setField` change records); verify undo after a downward correction in tests.
- Shell-level dock: check screens that manage their own footer height (Ask composer, job edit sheets) for overlap; dock already designed as overlay/footer per layout mode.

---

# Appendix — Thorough review: issues, bugs, improvements (measured 2026-12-09)

Scope: whole repo (backend, frontend, shared, infra, docs, build). Method: ran the repo's own gates fresh today — `npm run typecheck`, `npx biome check .`, full test suites per workspace — plus targeted greps/reads. **All tests pass today**: backend 1,596 pass / 9 skip / 0 fail (66 s), frontend 2,228 pass, shared 3 pass, infra 28 pass. Everything below is _in addition to_ Issues 1–7 above (cross-referenced, not repeated).

## A. The repo's own quality gate is red (blocks `npm run check` = lint && typecheck && test, `package.json:21`)

**A1. Typecheck fails — 3 errors, all `backend/src/routes/tts.test.ts`.**

- L218: `sarvamOk(url)` called with an argument; declared with zero parameters (L11).
- L221/L223: `en?.provider` / `kn?.provider` on `TtsResult` union — `provider` exists only on `TtsAudio`; test never narrows on `"error" in r`.
- Runtime tests pass, so this is test-type drift, but `npm run check` can never go green. Fix: correct the fake's signature + narrow the union in assertions.

**A2. Lint fails — 7 errors, 3 warnings, 1 info** (`biome check .`):

- `lint/a11y/noSvgWithoutTitle`: `frontend/src/assets/avatars/{imran,meena,raju}.svg:1`. They're used via `<img>` with alt text, so effectively a false positive — add `<title>` (or `aria-hidden`) and move on.
- `lint/correctness/noComponentHookFactories`: `frontend/src/features/voice/VoiceProvider.handsfree.test.jsx:737` — test component `Tap` defined inside a function; move to module scope.
- `format`: `backend/src/stt.test.ts`, `infra/gcp/deploy.mjs`, and this plan file (`VOICE-FIX-PLAN.md`, formatted at the end of this review pass).
- Warnings/info (cosmetic, fixable): `useMathMinMax` ×3 (`insights/metrics.ts:338-339`, `routes/hisaab.ts:41`), `useTemplate` (`backend/scripts/corpus-e2e.ts:78`).

## B. Correctness bugs & edge cases

**B1. Payment over-receipt silently clamped** — Issue 3 above (the "3000 received" bug). Highest user-visible backend bug.

**B2. Hands-free sentence capture uses the wrong engine/language** — Issue 1 above. Same root family: desktop tap-flow "peek" partials also use screen-lang recognition (display-only, but shows wrong-language interim text while speaking Hinglish).

**B3. Permission/error latching needs reload** — Issue 5 above. Same family: `recUnsupported` sticky until tab re-visible.

**B4. Bulk-delete contract inconsistencies** (`backend/src/routes/bulkDelete.ts`):

- `BULK_MAX = 200` (L12): a "select all" over a customer with >200 jobs gets a 400 instead of a paged delete. Decide: raise cap + chunk server-side, or paginate the UI selection.
- Id > `MAX_ID` (2,147,483,647, `config.ts:18`) answers **400** here (`jobIdsOf`, L19) but **404** on path routes (`jobs.ts:62 pathId`). Cosmetic but inconsistent API contract; unify.

**B5. `triesLimiter` prunes the whole map on every take** (`backend/src/routes/auth.ts`, `triesLimiter`, ~L157): O(n) scan per login/OTP attempt. Size is capped (`MAX_TRACKED_TRIES`), so memory is safe, but under attack load this is quadratic-feeling CPU. Prune opportunistically (e.g. only when size > threshold, or track expiry order via insertion order — entries already expire first-in-first-out per the comment).

**B6. "Chrome adds a digit" repairs are fragile heuristics** (`backend/src/say/parser.ts:2246`, `multitask.ts:777`): received > bill by exactly one zero gets rewritten. Correct for the observed case, brittle in general. If Issue 1's recorder-everywhere change lands, these become rare fallbacks — keep them, but add corpus cases so they can't silently misfire on a genuine round amount (e.g. bill ₹15,000, received ₹1,500 misread the other way).

**B7. Sentence segmentation vs pauses** — §5 above (quiet window now decided at 2 s; watch for clause-pause cuts in long money sentences during verification).

## C. Security & privacy (documented tradeoffs that become launch blockers)

**C1. OTP is returned by the API and login auto-creates accounts.** `showOtp` (`backend/src/config.ts:51-52`) is on everywhere except `NODE_ENV=production` unless `SHOW_OTP=false`. Verified live earlier: `/api/login/otp` returns the stored code for any known mobile, and **creates an account (200) for any unseen 10-digit number**. Anyone who knows a phone number owns that account. Fine for a demo with no SMS; a real launch needs an SMS sender, `SHOW_OTP=false`, and `NODE_ENV=production` enforced. (The code comments at `config.ts:49-50` say exactly this — make sure ops can't miss it.)

**C2. Work Passport tokens never expire or rotate.** `backend/src/routes/work.ts:101` mints with `coalesce(passport_token, $2)` — first token wins forever; no revoke/rotate endpoint exists. `workRows` excludes customer/vehicle/complaint text, but confirmed (and job) work descriptions are free text and can contain customer names. Add rotate/revoke + optional expiry before sharing passport links beyond a demo.

**C3. Session token in `localStorage`** (`kk.token`; see `frontend/src/session/session.test.jsx`). Any XSS = session theft. Mitigations already present: strict CSP (`backend/src/app.ts:114`), no `innerHTML`/`eval` sinks (§F). Consider httpOnly cookie migration as a later hardening step; sessions also have **idle-only expiry** (30 days, `backend/src/db.ts:207 SESSION_IDLE_DAYS`, swept L222) with no absolute lifetime — a stolen token that stays "active" never dies.

**C4. Technician money redaction is heuristic.** `backend/src/noMoney.ts` strips money by regex/number-words. Verified live: technician gets 403 on hisaab/export/ask/bulk-delete and zeroed money in job lists. Residual risk is a phrasing outside the lexicon leaking a figure in free text. Keep expanding the corpus (`technicianMoney.api.test.ts`) with every leak found.

**C5. Limits are in-memory, single-instance.** Login tries, provider daily caps, abuse limits and mode switches live in process memory; deploy enforces `--max-instances=1` (`infra/gcp/deploy.mjs:425`). Correct today; a second instance would silently double every limit. If scaling is ever needed, move counters to Postgres/Redis first.

**C6. RLS is enabled with no policies** (schema), and the app's DB role owns the tables, so RLS never filters anything for the app. Fine by design, but a future switch to a non-owner app role would silently return zero rows everywhere. Note it in the ops runbook; add a startup assert on the DB role if that ever changes.

## D. Performance & scale

**D1. Main bundle ~981 kB** (`frontend/dist/assets/index-BfFmo5qD.js`, Vite >500 kB warning). Voice panel etc. already split into lazy chunks; further splitting (heavy editor bits, PDF) would help first paint on cheap phones. Measure before/after; don't guess.

**D2. Test suite wall-clock**: backend ~66 s alone. Acceptable now; shard/parallelise if CI time becomes painful. (Improvement, low priority.)

## E. Maintainability

**E1. Very large files** (lines): `backend/src/say/apply.ts` 2,911 · `backend/src/say/parser.ts` 2,456 · `frontend/src/api/mock/handlers.js` 2,344 · `backend/src/say/pipeline.ts` 1,744 · `backend/src/shopdb.ts` 1,419 · `frontend/src/features/voice/VoiceProvider.jsx` 1,382. Split opportunistically when touched (e.g. apply.ts payment/cost sections, VoiceProvider hands-free section — Issues 1/5 touch it anyway). No big-bang refactor.

**E2. Mock mirrors backend logic** (`frontend/src/api/mock/parser.js` 1,089 lines vs backend `say/parser.ts`). Drift risk is managed by docs (`docs/design/redesign/gap/SEAM.md`) but every parser change should be mirrored or contract-tested against the corpus; add a corpus subset run against the mock in CI if not already covered.

**E3. 58 suppression comments** (`biome-ignore` / `@ts-expect-error` / etc. across src). Audit once: remove stale ones, keep the justified ones with reasons.

**E4. Draft translations shipped**. 27 files carry "kn, bn, ta: draft, needs native review" headers; kn/bn/ta locale files are ~1,575–1,587 lines each. Fine for a demo; get native review before claiming those languages as supported, and keep the draft header until then.

## F. Verified clean (no action)

- **Tests**: all green today (counts above). No `TODO/FIXME/HACK` markers in source. Only 21 non-test `console.*` calls (seed/server startup logs); STT/TTS paths never log keys.
- **SQL injection**: dynamic SQL is allow-listed constants only — `shopdb.ts` `EDITABLE` field/table guard throws on anything else (L1111), `setField` interpolation at L579/L591 uses those allow-lists; everything else is parameterised.
- **XSS**: the only `dangerouslySetInnerHTML` is the static icon map (`features/job/details/Ico.tsx:37`); no `eval`, no `innerHTML` assignment. CSP header set (`app.ts:114`), CORS echoes a single configured origin with `Authorization` allowed (`app.ts:125-130`).
- **CSV export** escapes formula-leading cells (`= + - @`, tab, CR) — verified earlier.
- **Role boundaries** verified live earlier: unauthenticated 401; technician 403 on hisaab/export/ask/bulk-delete with money zeroed in lists; bad OTP 401; malformed ids/NUL bytes 400; unknown routes/passport tokens 404.
- **Secrets hygiene**: `.env` untracked (only `.env.example` tracked); keys read from env at call time in STT/TTS.
- **Deleted files**: the 8 deleted tracked files have no dangling imports (build + tests pass without them).

## G. Docs & deployment drift

**G1. README test count stale**: claims **3,377** (`README.md:251`, backend 1,336 / frontend 2,010). Measured today: **3,864 defined / 3,855 passing** (backend 1,605 def. incl. 9 skipped, frontend 2,228, shared 3, infra 28). Update or drop the precise number.

**G2. Two different live URLs, one dead**: top-of-README `kaamkosh-f3bpj54bcq-el.a.run.app` (`README.md:21`) returned **503** when checked; the judge-table URL `kaamkosh-964655597470.asia-south1.run.app` (`README.md:41`) is healthy but runs an **older build** (`/api/tts` → 404 there; asset hash differs from local `index-BfFmo5qD.js`). Risk: judges/users test the wrong deployment. Keep exactly one canonical link, redeploy from current main, and delete the dead one.

**G3. Source-size claim**: "~125,000 lines" (`README.md:44`) vs ~143,399 lines measured across `backend/src + frontend/src + shared` today (tests included). Refresh or soften.

## H. Repo state (process)

**H1. Large uncommitted changeset**: 308 modified + 105 untracked + 8 deleted files in this worktree (includes this plan file). Per Wilson's instruction nothing here will be committed by the agent — but flagging because uncommitted work of this size is the biggest loss risk in the repo right now. Recommend committing soon (Wilson's call, his timing).

**H2. `npm run check` is red at steps 1–2** (A1/A2) while tests are green — anyone trusting "tests pass" ≠ "gate green". Fix A1/A2 first; they're small.

## Suggested order for this appendix

1. A1 + A2 (gate green) — small, unblocks everything.
2. B1 (= Issue 3), B4 (bulk-delete contract) — user-visible correctness.
3. G1/G2 (README counts + single live link, redeploy) — cheap, judge-facing.
4. C1/C2 decisions (launch blockers, not demo bugs) — schedule with launch planning.
5. E1/E3/E4, D1 — opportunistic, when touching those files.

---

# Appendix 2 — Second review (2026-12-10): hands-free live check, security deep-dive, optimizations

Fresh measurements today (no code changed since Appendix 1; same dirty tree: 308 M / 105 ?? / 8 D, HEAD `d0023a8`). Gates unchanged: typecheck still 3 errors in `tts.test.ts`; lint 6 errors (3 SVG titles, 1 component factory, 2 format). Targeted suites today: wake + hands-free + toggle + capabilities **105/105 pass**; auth + hardening + abuseLimits + app **61/61 pass**.

## Hands-free: live verification (Chrome 158, local server on 8091)

Drove the real Chrome profile over CDP and inspected every signed-in screen for the hands-free toggle (`[data-hands-free]`):

| Screen                       | Toggle present        | State                                                  |
| ---------------------------- | --------------------- | ------------------------------------------------------ |
| `/home`                      | yes                   | "Hands-free is on" (persisted ON from earlier session) |
| `/jobs`                      | yes                   | on                                                     |
| `/jobs/47` (→ customer page) | yes                   | on                                                     |
| `/hisaab`                    | **no (0)**            | —                                                      |
| `/ask`                       | **no (0)**            | —                                                      |
| `/my-work`                   | **no (0)**            | —                                                      |
| `/summary`, `/team`          | redirect to home/jobs | on                                                     |

Findings:

- **Issue 4 is broader than reported**: hands-free is completely absent on Hisaab, Ask and My Work (and by the same mount-grep: Profile, Team, Language settings) because those screens mount no `VoiceDock`/`VoicePanel` → `dockCount = 0` → `handsActive = false` (`VoiceProvider.jsx` ~L913). Mounted today: home, jobs, job, customer, pending.
- Where the dock exists, the toggle correctly persisted ON across navigation and reloading in this profile; SpeechRecognition constructor present on desktop Chrome. (A real wake-word utterance can't be proven headlessly — logic is covered by the 105 passing fake-engine tests; do one human mic pass on a real device per Appendix 1's script.)
- Everything else from Appendix 1 still reproduces by code reading: en-IN recognition capture (Issue 1), permission latching (Issue 5), readback repetition (Issue 2), payment clamp (Issue 3). No regressions — also no fixes landed yet.

## Security deep-dive (new items beyond Appendix 1 §C)

Good foundations first, verified in code: session tokens are 256-bit `randomBytes(32)` (`auth.ts:131`), passport tokens 144-bit (`work.ts:103`), OTPs via `randomInt`; CORS is a fixed allow-list, never `*` (`app.ts:119-130`), `trustProxy` only when `TRUST_PROXY=true` (hop < 1) and deploy sets it correctly for Cloud Run (`infra/gcp/deploy.mjs:66`, asserted in `deploy.test.mjs:29`); CSP is strict on scripts (`script-src 'self'`, `app.ts:24-30`); global per-address API limiter excludes only login/signup/health (which have their own); audio uploads are type-allowlisted (`say.ts:150 AUDIO_TYPES`) and size-limited (413); export filenames are static strings (no header injection, `jobs.ts:240/272`); error handler returns generic codes, no stack leaks (`app.ts` setErrorHandler). All 43 route registrations sit behind `authHook` except the intentionally public ones (login, otp hint, signup, passport by token, health). Shop scoping is pervasive (`shopdb.ts` has 88 `shop_id` references; summaries filter by shop) — no IDOR found in spot checks.

New/remaining items, by severity:

**S1 (medium) Session tokens stored in plaintext in the DB.** `openSession` inserts the raw token (`auth.ts:131-137`) — the code comment admits it: _"shortcut: the token is stored as it is … hash it before real customer data."_ A DB leak = live sessions for everyone. Fix: store SHA-256(token), look up by hash. Small, safe, do before real data.

**S2 (low) OTP compared with `!==`** (`auth.ts` login, `user.otp !== body.otp.trim()`): timing side-channel is negligible over a network with limiters, but `crypto.timingSafeEqual` on equal-length buffers is free hygiene.

**S3 (low, demo-only) Published demo numbers skip the per-number login limiter** when the OTP hint is hidden (`auth.ts:341`, `PUBLISHED_PHONES`): distributed guessing against e.g. 9000000001 is bounded only by per-address/pair limiters. Those codes (111111…) are published in the README anyway; just don't carry the exemption into a real launch.

**S4 (low) `/api/login/otp` hint endpoint allows enumeration** at 600 tries/hour/IP (`takeHint`, `auth.ts:266`): returns name+role for any known number and auto-creates accounts for new ones (also Appendix 1 §C1). Behind `SHOW_OTP` only; note the per-number dimension is missing here (IP-only), so distributed enumeration is possible in demo mode.

**S5 (info) `TRUST_PROXY=true` safety depends on deployment topology.** With hop<1 trust, if the app were ever exposed directly (no proxy in front) while the flag is on, `X-Forwarded-For` spoofing defeats every per-IP limiter. Deploy scripts set it only for Cloud Run/typical one-hop setups (documented in `infra/gcp/README.md:12`) — keep that coupling explicit.

**S6 (info) `/api/health` is unauthenticated and limiter-exempt**, doing a `SELECT 1` with a 3 s race per hit. Cheap, but a flooded health endpoint is a free DB ping; either rate-limit it loosely or accept it (LBs need it unfiltered — current choice is defensible).

**S7 (info) Provider-cost abuse is bounded but in-memory**: an authenticated user can burn STT/TTS/LLM quota until per-user (100/day voice, `config.ts:56`) and global daily caps (`PROVIDER_DAILY_CAP`, `config.ts:60`) trip — all in-process counters (`mode.ts:49-60`), see Appendix 1 §C5. Fine at one instance.

Unchanged from Appendix 1: C1 OTP-by-phone demo design, C2 passport no-revoke, C3 localStorage token + idle-only session expiry, C4 heuristic technician redaction, C6 inert RLS.

## Optimizations (faster without changing output or correctness)

Measured baselines today: typed `/api/say` ≈ 2.0–2.9 s wall, of which `ms.nlu ≈ 1,970` of `ms.total ≈ 1,998` — **the model call is ~98% of latency**; first-call TTS (new text) ≈ 1.44 s, repeat lines ~0.23 s (provider + HTTP cache); `/api/jobs` 12 ms / 70 KB.

**O1. Skip the model when the rules already decide.** The pipeline already has deterministic fast rules + checks; widen their coverage only for sentence shapes where rules+checks are _provably_ complete (same corpus the accuracy suite grades). Output identical by construction (rules are the fallback authority today); expected saving: most money sentences drop 2 s → ~50 ms. Gate: `say/accuracy.test.ts` + corpus baselines must stay at current scores, byte-identical replies on the golden set.

**O2. Do NOT race LLM providers.** Racing Groq/Claude/Gemini for first-answer could return a _different_ parse than today's ordered fallback (different model, same prompt ≠ same output). Correctness-preserving alternative: keep sequential order, order providers by measured p50 in each deployment (already config), and keep the shared-deadline logic (`llm.ts:342-347`).

**O3. TTS timeout budget.** Worst case today: ElevenLabs 3 s timeout → Sarvam 3 s = 6 s, exactly the frontend's `SERVER_WAIT_MS`; a slow first provider turns into device-voice fallback (quality drop, and on Chrome possibly silence). Measure provider p95 first; if p95 ≪ 3 s, trim per-provider timeout to ~2–2.5 s inside the same 6 s envelope. Output unchanged for all currently-succeeding requests. Also: keep readbacks ≤400 chars (Issue 2 shortening helps here too — server voice vs device voice).

**O4. `entries()` loads the whole shop per sentence** (`shopdb.ts:743`): every machine + customer with two correlated `max(created_at)` subqueries each (indexes exist: `job_machine`, `job_update_job_created`, `machine_shop` — schema.sql:185-199). Fine at demo scale, linear forever. _Correctness-safe_ options only: (a) leave it until a shop-size fixture (seedHistory) shows pain; (b) cache per shop with write-invalidation via `change_log`. Do **not** LIMIT/filter by name in SQL — `resolve.ts` needs aliases/typos over the full set; filtering risks wrong-job saves.

**O5. Frontend bundle (981 kB main chunk).** Safe splits that cannot change behaviour: dynamic-import `HandsFreeModal` + voice sheets on first mic use (they're already separate chunks partially); verify the mock API (`api/mock/handlers.js`, 2,344 lines) is fully tree-shaken out of live builds (`API_KIND` gate in `main.jsx`) — if any mock code ships, excluding it is pure win; lazy-load the non-Latin font CSS by UI language instead of importing all script fonts in `main.jsx` (unicode-range already prevents downloads for unused glyphs, so measure first — this may be a parse-cost save, not bytes). Target measured with a build analyzer; no visual change.

**O6. Frontend render churn.** Recognition levels fire every 80 ms and partials on every interim result into the 1,382-line `VoiceProvider`; the modal/dock subtree re-renders with them. Memoise the sheet/dock components (`React.memo` on props that don't change per-level) and throttle level state to the ListeningSheet only. Verify with React Profiler under 4× CPU throttle; guard: identical DOM output, striping tests stay green.

**O7. Already fast — leave alone:** jobs list 12 ms; `recompute` scans only the job's own updates; TTS cache headers (`private, max-age=86400`) + 30-entry in-memory audio cache in `speak.js`; DB indexes on hot paths listed in O4. Backend test suite 66 s — shard in CI only if it starts hurting (O7 is process, not product).

## Updated priority order

1. **A1/A2 gate fixes** (Appendix 1) — still red today.
2. **Issue 3 / B1 payment correction** + **S1 hash session tokens at rest** — small, high value.
3. **Issues 4+5+7 hands-free availability & recovery** (shell dock, permission `onchange`, mobile honesty) — one frontend pass.
4. **Issues 1+2 voice capture/readback** (acknowledge-first recorder flow, short check line) — the core UX fix.
5. **O1 rules fast-path** — biggest latency win, corpus-gated.
6. **Issue 6 mobile design**, **O5/O6 frontend perf**, **C1/C2 launch decisions**, **G1/G2 docs/redeploy** — scheduled as before.
