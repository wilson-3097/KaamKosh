# KaamKosh voice master fix report

Date: 2026-12-11  
Scope: voice-first UI, STT, TTS/read-back, hands-free, demo reliability, security and project hardening  
Deployment: GCP Cloud Run, not AWS  
Status: worked through on 12 December 2026; see section 15 for what is fixed, the evidence, and what is still open

## Current attempt — 2026-12-11 (in progress; not yet verified)

This section records the current implementation attempt before further testing. **Neither live streaming nor ElevenLabs read-aloud is marked fixed yet.** Do not treat the app as demo-ready until the end-to-end acceptance checks below pass.

### What is being changed now

- Replace stop-to-upload STT as the live path with a same-origin WebSocket proxy to Sarvam Realtime. The browser captures mono audio, converts it to 16 kHz linear PCM, and sends short frames while the user is speaking; Sarvam partial/final events drive the visible transcript. The Sarvam key stays on the server. The proxy checks the session, origin, language, frame size and total recording bounds.
- Remove Chrome's separate `SpeechRecognition` “peek” stream from this path. It could show a fragment such as “Sharma” while the actual recorder had no live transcript, then make the complete text appear only after stopping. One audio/STT source should own the turn.
- Keep ElevenLabs as the read-aloud provider, but decode and play its returned audio through a primed reusable Web Audio context, with HTML audio as a fallback. Playback rejection/timeout should remain visible and offer a retry instead of silently treating text as spoken.

These are implementation changes in the local worktree, not proof of a successful provider/browser run. In particular, the requested “Sharma ji ka pankha badla” microphone test and audible Chrome read-back have not yet passed on this attempt.

### What remains before calling this permanently fixed

1. Run focused frontend/backend tests, type/lint checks and production builds; fix any failures. Add or complete server-side WebSocket auth/validation tests and browser audio playback tests.
2. Restart the actual local BE/FE from this worktree and confirm the browser is exercising the new assets and WebSocket route—not a stale dev server or older tab.
3. In real Chrome on macOS, speak “Sharma ji ka pankha badla” at normal volume. Verify the visible transcript grows during speech (not only after silence/Stop), preserves every word once, reaches a final transcript, and produces the expected action. Repeat with a deliberate pause and a second utterance to catch session-restart and stale-event bugs.
4. Trigger an ElevenLabs read-back in that same Chrome session. Verify a successful ElevenLabs response, a browser `play`/audible result and completion; test blocked autoplay, retry, repeated reads and stopping/replacing audio. Text appearing on screen alone is not a pass.
5. Repeat on the actual supported mobile browsers (Chrome Android and Safari iPhone), since desktop Chrome success does not establish mobile microphone or autoplay behavior.
6. Re-run the separate “Stop listening” control-command test and assert the modal closes/discards with zero `/api/say` calls and zero database mutations.
7. Capture redacted test evidence and update the issue statuses only after these checks pass. Do not claim 10/10 reliability from mocked tests or a single successful utterance.

### Work-session constraint

The user clarified that the remaining **2% is the GPT monthly limit**, not Sarvam quota. It does not indicate a Sarvam API restriction, and the report must not present it as one. Keep this work focused on the highest-value fixes and verification while the GPT limit is available; perform targeted live provider checks as needed. No Sarvam quota limit has been reported.

## Immediate release blockers

The stage build must not be considered ready until these are fixed and verified on the actual demo devices:

1. Read-back must play reliably after an asynchronous TTS response in Chrome desktop, Chrome Android and Safari iPhone.
2. Saying the visible command **“Stop listening”** while the listening modal is open must close/cancel the modal and discard the turn. It must never be sent to `/api/say` as a job update.
3. Live transcript text must update continuously, preserve words across browser recognition restarts, and never dump the whole sentence only after recording stops.
4. The exact demo fixtures must pass repeatedly in Latin and Devanagari with a fixed clock and no duplicate ledger rows.
5. Ambiguous or low-confidence financial/destructive speech must not mutate data without a review or explicit confirmation.

## 1. Newly reproduced voice bugs

### V-22 — Chrome read-back is intermittently blocked

**Observed:** Read-back works sometimes, but usually requires speaking loudly or restarting Chrome. This is not an STT volume issue alone; the app can show the response while the audio playback promise has been rejected or has stalled.

**Current evidence:** `frontend/src/speech/speak.js` awaits `/api/tts`, then calls `HTMLAudioElement.play()`. `primeSpeech()` only primes audio when `isIOS()` is true. Chrome can reject the later asynchronous `play()` with `NotAllowedError` because the network response is no longer inside the original user gesture. `VoiceProvider.jsx` catches and discards the rejection.

**Required fix:**

- Create one reusable audio element and unlock it during the first real user gesture on every supported browser, not only iOS.
- Prime with the silent WAV, call `play()` and immediately pause/reset it, and store a real `audioUnlocked` state based on the promise result.
- Call the unlock routine from mic start, hands-free enable, keyboard submit and the explicit Play read-back button.
- Do not use an empty `speechSynthesis` utterance as Chrome’s unlock mechanism; use the audio element for server TTS and keep device speech as fallback.
- If `play()` returns `NotAllowedError`, keep the pending read-back line and show **Tap to hear**. Retry the same line on that gesture. Never silently mark the line complete.
- Handle `audio.onerror`, a missing `ended` event and the 40-second watchdog as visible `failed`/`timed_out` states.
- Stop and revoke the previous object URL before starting another line; prevent overlapping or stale audio.

**Acceptance:** ten clean reloads each on Chrome desktop, Chrome Android and Safari iPhone. After a mic tap, every saved/refused response must actually produce an audio `play` and `ended`/stop event. Displaying text alone does not count.

### V-23 — Read-back errors are hidden

**Current evidence:** `VoiceProvider.jsx` calls `voice.speak(...).done.catch(() => {})`. This avoids an unhandled rejection but gives the user no indication that Chrome refused playback.

**Required fix:** expose `readbackState = idle | playing | blocked | failed | timed_out | complete`, the pending line, and a retry callback. Show an accessible status and Play button in the response card and hands-free modal. Log a redacted reason and browser/device class, never raw speech, customer names or TTS text.

### V-24 — “Stop listening” is being submitted as a job command

**Observed:** The modal visibly presents “Stop listening”. When the user says that phrase, the recognition result follows the normal listening path and is sent as a job update. The backend then tries to interpret “stop listening” and may inspect amounts or create a response card.

**Current evidence:** `stopListening()` in `VoiceProvider.jsx` only stops the active engine when invoked by the button/keyboard path. The normal recognition result callback proceeds to `send(...)`; there is no pre-send reserved-command interception. `surface.js` also documents that closing the listening surface stops **and sends**, which is unsafe for a partial recording.

**Required fix:**

- Add a normalized, language-aware command guard before `send()` for the listening phase.
- Treat exact/near-exact variants as control commands, not business text: `stop listening`, `stop`, `cancel listening`, `band karo`, `bas`, `ruko`, `mic band`, and supported Hindi/Devanagari equivalents.
- Require the command to be short and contain no customer/job/amount terms. A sentence such as “stop listening, save 500 for Raju” must not be treated as a stop command; route it to confirmation instead.
- On a stop command: cancel the active recognition/recorder, clear partial text, clear the current turn, close the modal, do not call `/api/say`, do not commit a held action, and do not create a reply card.
- Use a dedicated `stop_listening` local action/reducer event so it cannot accidentally become a normal `say` payload.
- Change `closeSurface()` and listening scrim behavior to **stop and discard**, not stop and submit. Explicit Send/Use must be the only way to submit a recording.
- Add a visible confirmation only if needed: “Stopped. Nothing saved.” Do not read a business response aloud.

**Acceptance:** each stop phrase is tested during an empty turn, halfway through a sentence, after partial text appears, on Chrome desktop, Chrome Android and iPhone. Assert zero `/api/say` calls, zero DB mutations, modal closed, and next mic turn starts cleanly.

### V-25 — Live transcript freezes and then appears in a burst

**Current evidence:** `frontend/src/speech/recognition.js` loops from result index zero for every event, concatenates final and interim fragments without explicit word boundaries, and rebuilds `carry` at session restart. The recorder path starts a second “peek” recognition stream only on desktop; mobile deliberately avoids a second microphone stream, so mobile recording has no live words until server STT finishes.

**Required fix:**

- Process `event.resultIndex`, keeping stable final segments and one current interim segment per browser session.
- Join fragments with a whitespace/punctuation normalizer; prevent `fanbadla`, duplicated finals and repeated interim text.
- Keep committed `carry` immutable. Never copy an interim string into committed text at `onend`.
- Add a recognition session sequence number; ignore late events from old sessions.
- Emit UI partials at 50–100 ms maximum intervals, and always emit the final partial before restart and settle.
- Clear partial state at the start of a new turn and show `Transcribing…` after upload.
- On mobile, either use one verified browser recognition stream or clearly show “Recording — words appear after Stop”; do not display a live transcript area that appears stuck.
- Do not open two microphone streams on Android to make a visual peek.

**Acceptance:** a complex demo sentence is visible word-by-word, remains intact across a short pause/session restart, and final text does not jump or duplicate. Test Chrome desktop, Chrome Android and iPhone with the real microphone.

## 2. Deterministic demo reliability

### D-01 — Demo check is not green

`backend/scripts/demo/run.ts` previously reported **25/28**, and after adding the Rathi context beat its expected pending-money totals also needed updating. Three failures were date/month assertions: the fixture expected October/November while the machine clock was December 2026. `docs/video/DEMO-SCRIPT.md` also claimed 28/28.

Fix by setting an explicit default `DEMO_NOW=2026-11-30T12:00:00+05:30`, using that clock in seed/API/assertions, updating the pending totals after Rathi is fully paid, generating month labels from it, and running both Latin and Devanagari suites even when one suite fails. Update the script only after the command is genuinely green.

### D-02 — Add a stage fixture contract

Create a demo-only, isolated fixture containing every exact sentence, Latin/Devanagari form, expected intent, normalized fields, read-back/card, database delta, idempotency key, and recovery phrase. Add `demo:stage:check` to run every line ten times against a fresh database and verify identical output and row counts.

Hardcoding is acceptable for a controlled stage fixture, not as a production parser substitute. Keep it behind an explicit demo account/flag. Retain typed fallback and a pre-recorded fallback video.

### D-03 — Guard each demo mutation

Before mutation, require an unambiguous customer/job, semantic money marker, complete item list, valid received/total relationship, and stable transcript. Low-confidence numbers, delete/undo, future work and unclear jobs must show Heard/Edit/Retry/Cancel rather than save.

The read-back must include normalized customer, work, total, parts/items, received and balance. The save countdown must not begin until the normalized preview is complete.

### D-04 — Add the Rathi ji in-context balance-payment beat

After Rathi ji's ₹3,000 bill has ₹1,000 parts and ₹1,500 received, open the Rathi ji job and say: **“Rathi ji ne bache 1500 bhi de diye MCB ke.”** The expected result is the existing job at ₹3,000 received, zero balance, unchanged ₹300 MCB cost, and no second job/customer.

The fixture sends the active `job_id` and `screen=job`, and tests Latin and Devanagari. The parser must treat “bache/remaining” as a payment amount in the active job context; “MCB ke” must remain an item reference, not become a new cost or bill. If the customer name is omitted in a future natural version, the active job may supply the identity only when it is unambiguous; otherwise show confirmation instead of guessing.

## 3. STT, language and hands-free correctness

### V-01 — No transcript confidence/risk gate

`recognition.js` accepts one browser alternative and `VoiceProvider.jsx` sends any non-empty result. Add confidence/stability where available, intent risk classes, transcript review for financial/destructive actions, and an anonymized reason code. Non-empty is not the same as understood.

### V-02 — Hinglish and mixed-script handling is inconsistent

Separate spoken language, script and UI language. Do not use screen language as a proxy for spoken language. Add canonical bilingual vocabulary and repair/transliteration for mixed Devanagari-English. Test Hindi, English, Hinglish, mixed-script names and numbers under every UI language.

### V-03 — Hands-free privacy expectation gap

Browser recognition may send audio to the browser provider. Add first-use disclosure, persistent listening indicator, obvious off state, timeout/auto-off, and documentation matching the actual provider behavior.

### V-04 — Audio quality is not validated deeply enough

The app checks MIME and size but not decoded duration, RMS/silence, clipping, codec validity or speech presence. Add distinct `audio_quality` errors, reject silent/clipped/truncated media before provider calls, and test quiet speech, loud/clipped speech, echo and background music.

### V-05 — STT fallback can double latency/cost

Sarvam then Whisper can consume two sequential timeouts. Add a bounded request budget, provider/latency/error metrics, circuit breaker and a clear “speech service slow” state. Move cooldown state out of process memory before scaling Cloud Run.

### V-06 — Wake word needs real-device telemetry

Track aggregate started/matched/timeout/error/sentence-captured/auto-disabled counters without raw audio. Add cooldown/debounce and push-to-talk fallback. Test short wake phrases, false positives, background speech and PWA mode.

### V-07/V-11 — TTS/hands-free errors must persist and be actionable

Missing voices, `voiceschanged` delays, hung utterances, permission failures and provider failures must surface as persistent states with Retry, browser-settings guidance and Turn off hands-free. Do not clear a failure after an arbitrary three seconds or require an unrelated page tap.

### V-10 — Accessibility state is incomplete

Add live announcements for Listening, Processing, Transcribing, Read-back blocked and error; semantic progress values; focus movement to Stop/Retry; predictable focus restoration; VoiceOver and TalkBack tests.

## 4. Data integrity and UX bugs

### P-01 — Held-save race

A new sentence can overlap a held commit/cancel/read-back boundary. Make ordering server-authoritative with a sequence/transaction boundary. Test commit, edit, cancel, retry, logout/restart and a new sentence arriving at each boundary.

### P-02 — Typed draft loss

`VoiceDock.jsx` and `VoicePanel.jsx` clear text before request acceptance. Preserve the exact draft until success; restore/focus it on timeout, validation, network, session or provider failure with Retry.

### P-03 — Accidental scrim submission

The current listening overlay behavior can stop **and send** on an outside tap. Scrim tap must stop/discard or do nothing. Explicit Send/Use is required for submission. Add pointer/touch/swipe/Escape/back tests.

### P-04 — Parser/business-language gaps

Keep and fix the known cases: `5 so`/500, word-priced lists, future work with a price, pending-only amount sentences, wrong customer/job, repeated payments and unclear deletion. Maintain a golden audio → transcript → intent → ledger corpus.

### P-05 — Modal lifecycle and stale state

After Stop, Cancel, Retry, route change, permission denial or TTS failure, ensure recorder/recognition handles, timers, partial text, held refs, object URLs and speaking state are cleared. A subsequent turn must not inherit old words or commit an old held action.

## 5. Security and GCP issues

### S-01 — Authentication limits disabled by default

`infra/gcp/deploy.mjs` defaults `LOGIN_LIMITS=off`. Enable per-number/per-IP login and signup throttling in public Cloud Run. If the hackathon needs an exception, require explicit expiring `DEMO_MODE`, edge rate limits and alerts.

### S-02 — Demo OTP/session design is not production safe

OTP is returned/stored as a demo credential and session tokens are stored directly. For production, use an SMS provider, hash OTP/session tokens, add expiry/attempt limits, never return OTP outside local/demo mode, and revoke/rotate sessions after migration.

### S-03 — Cloud Run application headers incomplete

Do not rely on nginx-only headers. Add tested CSP, frame protection, Referrer-Policy, Permissions-Policy for microphone, HSTS and authenticated-response cache rules in the Fastify/Cloud Run path.

### S-04 — In-memory security/reliability controls

Rate limits, provider cooldowns and sweeps are instance-local while Cloud Run is pinned to one instance. Move them to shared state before increasing instances; test revision rollout and restart behavior.

### S-05 — Speech abuse and cost budget

Add per-user/shop quotas, duration limits, provider-cost metrics, circuit breakers, 429 retry messaging and GCP budget alerts. Authenticated access alone is not a sufficient speech-cost control.

## 6. Performance and release hygiene

- Split route/vendor/dev-gallery/chart code; keep voice permission and mic-ready path in the initial bundle. Measure compressed size and mic-ready time on throttled 4G.
- Add cursor pagination, bounded list defaults, indexes and 10k/100k-job load tests.
- Fix lint failure and warnings, update the vulnerable `minimatch` dependency, and require typecheck/tests/build/lint/audit in CI.
- Record STT/TTS latency, provider, duration, reason code, duplicate client ID and held sequence, but never raw audio, OTPs, bearer tokens or unnecessary transcripts.

## 7. Required test matrix

### Browser/device

- Chrome desktop: async TTS after mic tap, live interim transcript, Stop listening, reload, permissions.
- Chrome Android: TTS after reload, one-stream transcript behavior, noisy/quiet speech, Stop listening, back gesture.
- Safari iPhone: first-gesture audio unlock, async TTS, hands-free permission, Stop listening, screen lock/reopen.
- Installed PWA mode where used at the event.

### Scenarios

- Exact short and complex demo sentences in Latin, Devanagari, English and Hinglish.
- Stop phrase before speech, during speech, after partial text and while TTS is playing.
- `nahi`, Cancel, Save now, Undo, duplicate wake phrase and repeated final recognition event.
- Silence, whisper, clipping, echo, background noise, STT timeout/429/5xx, TTS timeout/NotAllowedError/audio error.
- Held countdown commit/cancel/edit/new sentence/logout/restart races.
- Permission denied → browser settings → grant → retry without reload.

### Pass criteria

- Ten consecutive clean runs per critical scenario and device; zero unexplained failures.
- Stop listening produces zero `/api/say` calls and zero database changes.
- Read-back produces actual audio or a visible actionable retry; no silent success.
- Demo fixture produces identical structured output and row counts on ten fresh runs.
- Ambiguous financial/destructive speech never silently mutates data.

## 8. Implementation order

1. Fix `stop listening` interception and make listening stop/discard semantics explicit.
2. Fix cross-browser audio priming, TTS watchdog and visible retry state.
3. Fix recognition result-index/session handling and mobile recorder messaging.
4. Fix deterministic demo clock and stage fixture; require 100% Latin/Devanagari passes.
5. Add STT confidence/risk guards, held-save ordering and draft preservation.
6. Fix scrim submission, accessibility and persistent hands-free errors.
7. Restore GCP auth limits and implement production OTP/session handling.
8. Add quotas, headers, metrics, pagination, bundle splitting, parser corpus and CI hygiene.

## Definition of done

The pitch build is ready only when the critical device matrix passes, the demo runner is genuinely green, “Stop listening” cannot create a job update, read-back is observable and retryable, and every remaining security/performance exception is explicitly documented as demo-only with an owner and expiry.

## 9. Latest local fixes — 11 December 2026

### Implemented in this pass

- Hands-free command capture now uses the active server-backed recorder when Sarvam is available. The browser recognizer remains a display-only peek; its transcript is not submitted as the job command.
- The wake listener no longer sends a same-breath command directly as `device_speech` when the Sarvam recorder is available. It opens the recorder after the wake cue so the authoritative STT path is Sarvam. This costs one repeat for a same-breath command, but prevents Chrome's partial/browser transcript from mutating the ledger.
- `STT_PROVIDER_ORDER` is explicit and Sarvam-first: `sarvam,elevenlabs`.
- `TTS_PROVIDER_ORDER` is explicit and ElevenLabs-first: `elevenlabs,sarvam`. Sarvam remains the fallback for Kannada/Bengali and if ElevenLabs is unavailable.
- GCP deployment defaults now carry those provider orders instead of relying on an empty environment value.
- Chrome read-back audio is primed on the first user tap. The previous iOS-only priming left the server audio element subject to Chrome autoplay policy after an asynchronous `/api/tts` response.

### Important remaining limitation

The `/api/tts` response is not streamed; the browser receives a complete ElevenLabs audio clip and then plays it. The “Heard” words shown while recording are a separate Chrome recognition preview and can lag or arrive in a burst when Chrome shares microphone resources with `MediaRecorder`. The saved job still uses the Sarvam recording, but the visual interim line is not a Sarvam live transcript. A true smooth Sarvam stream requires a streaming STT transport (WebSocket/WebRTC or chunked audio endpoint) rather than the current upload-after-stop API.

For the stage demo, use the recorder path, speak one complete sentence, wait for the silence auto-stop, and treat the final “Heard” line as the authoritative transcript. Do not claim that the interim preview is live Sarvam transcription until the streaming transport is implemented.

### Verification

- Frontend: 107 test files, 2,228 tests passed.
- Backend: 1,606 tests, 1,597 passed, 0 failed, 9 skipped.
- The deterministic demo checks remain green: 29/29 Latin and 29/29 Devanagari.

## 10. Local test environment blocker — Docker Desktop

On 11 December 2026, Docker Desktop 4.15.0 on macOS 26.6.2 / Apple Silicon starts its VM and then terminates it after about one minute. The Docker client socket remains present but the daemon is unavailable; the Docker log records `watchdog detected parent process disappeared`, followed by missing `extension-manager.sock` errors. This is a Docker Desktop compatibility/installation issue, not a KaamKosh compose or database-container failure. The installed Docker binary is from December 2022 and is far behind the host OS.

Update Docker Desktop to a current Apple Silicon release, launch it fully, and verify `docker info` succeeds before running `docker compose up -d db`. Do not delete the `kaamkosh-pg` volume while repairing Docker; it contains the local database state.

## 11. Chrome retest after reseed — 11 December 2026

The latest Chrome retest still fails in two user-visible ways:

### R-01 — Read-aloud silently fails with a stale session

Evidence from the running browser pane:

```text
POST /api/tts
status: 401
body: {"error":"no_session"}
```

The browser retained `kk.token` after the database reseed invalidated all sessions. The app continued to render cached authenticated data, but `/api/tts` rejected the stale token. Because `speak.js` treats provider/auth failure as a fallback to browser speech, Chrome then produced no audible read-back for the selected language. After any reseed or session invalidation, log out and log in again before testing. The frontend should also clear the cached session and visibly request re-authentication on `no_session`/401 instead of allowing a silent read-aloud failure.

Required fix:

- Add a single authenticated-request 401/`no_session` handler that clears the stale session and routes to login.
- Show a visible “Read aloud unavailable — sign in again” or retry state when `/api/tts` fails; do not silently swallow the error.
- Add an authenticated Chrome test for `/api/tts`, including a revoked session token.

### R-02 — Hands-free reports “on” but no wake listener is armed

The Chrome pane had microphone permission `granted`, a secure origin, `SpeechRecognition`, `MediaRecorder`, and `mediaDevices`. After enabling the hands-free switch, the UI showed “Hands-free is on”, but `window.__kkWake` remained empty for several seconds. `wake.js` writes that trace on its first `start`, `audio`, `speech`, `end`, or error event, so this proves the wake listener was not started in the current UI state. The screenshot’s modal was the recorder turn, not evidence that the hands-free wake listener was active.

Required fix:

- Expose a debug/status state for `dockCount`, `handsActive`, `handsMode`, `speaking`, `handsError`, and the wake start/error code in development builds.
- Do not display “Hands-free is on” as success until `wake.listen()` has emitted `onStart`.
- If the dock is not attached, the page is hidden, the app is speaking, or the phase blocks listening, show the actual reason instead of “on”.
- Add a Chrome test that toggles hands-free on and asserts a wake listener start event within a bounded timeout.
- Add a recovery action when Chrome ends recognition repeatedly; currently the effect can remain visually enabled while no listener is active.

### R-03 — “Heard Sharma” remains a display-only preview

The browser screenshot still freezes at `Sharma` while the recorder continues. The current architecture starts Chrome recognition only as a desktop display peek beside `MediaRecorder`; Sarvam receives the complete clip only after recording stops. Therefore the visible partial line cannot be guaranteed to match the authoritative Sarvam transcript. The existing `continuous`/`resultIndex` change reduces one freeze mode but does not create live Sarvam streaming.

Required fix:

- For a genuinely live transcript, implement Sarvam streaming STT over WebSocket/WebRTC or a chunked audio endpoint and render those events directly.
- Until then, label the line “Preview” and replace it with the final Sarvam transcript after `/api/say` returns; never imply that the Chrome preview is authoritative.
- Add a test where Chrome finalises the first word and later interim words arrive; the displayed text must not remain at the first word.

## 12. Real Chrome verification and permission hardening — 11 December 2026

The latest local frontend was opened in the real Chrome profile and logged in with the Imran demo role. The first hands-free attempt reproduced a browser-level blocker: Chrome displayed `127.0.0.1:5173 wants to: Use your microphones` while the app remained at `Starting…`. After microphone access was allowed, the same page reached `Listening for “Hey KaamKosh”`, confirming that the wake listener arms in real Chrome on this Mac.

The server read-aloud path was also exercised with a valid demo session. `POST /api/tts` returned HTTP 200, `content-type: audio/mpeg`, a 16,970-byte MP3, and `x-tts-provider: elevenlabs`. ElevenLabs is configured and reachable locally; remaining playback failures should be debugged in the browser audio/session path rather than by changing the provider order.

### Fix applied

`frontend/src/speech/capabilities.js` now exposes `requestMicPermission()`. The hands-free toggle calls it directly from the switch click, releases the probe stream, and reports a blocked permission instead of silently leaving the user at `Starting…`. Focused tests passed: 52/52 in the capabilities and hands-free test files.

## 13. User retest outcome — still unresolved

The user retested the application after the above changes and reports that hands-free and read-aloud are still not
working. Therefore the implementation must not be considered fixed or demo-ready.

The previous real-Chrome session proved only these lower-level facts:

- Chrome can reach the wake-listening state after microphone permission is manually granted.
- The backend can return a valid ElevenLabs MP3 for an authenticated request.
- These checks do not prove that the user’s actual browser session submits a spoken command, receives the expected
  response, creates an audible browser playback element, or keeps the hands-free state alive across a full turn.

The permission warm-up was an attempted mitigation, not a confirmed resolution. The remaining issue requires a fresh
interactive retest in the user’s exact Chrome tab with browser console errors, network responses, the active session
token, `Audio.play()`/`onerror` state, microphone permission state, wake-listener lifecycle, Sarvam recorder events,
and the complete read-back state machine captured together. Until that evidence is collected, mark hands-free and
read-aloud as **open P0 demo blockers**.

### Full attempted-fix record

- Changed STT provider order to Sarvam-first with ElevenLabs as STT fallback.
- Changed TTS provider order to ElevenLabs-first with Sarvam as TTS fallback.
- Added Chrome audio priming and browser speech fallback handling.
- Added recognition result-index/carry handling to reduce transcript freezes.
- Changed hands-free Sarvam recorder capture so browser recognition preview is not submitted as authoritative job text.
- Added exact `stop_listening` handling so the stop phrase closes the listening flow instead of becoming a job update.
- Added click-time microphone permission warm-up and tests.
- Reseeded local/Supabase databases and restarted the current backend/frontend.
- Verified backend health, ElevenLabs MP3 response, focused tests, and frontend production build.
- Installed and used Cua Driver with macOS Accessibility and Screen Recording permissions.
- Inspected real Chrome accessibility state and manually granted the localhost microphone prompt.

### Still required before calling this fixed

- Capture and fix the exact user-tab `Audio.play()` rejection or missing playback event.
- Add a visible read-aloud error/retry state; no silent fallback on auth, provider, blob, or autoplay failure.
- Verify the current browser token with `/api/me` and `/api/tts` after every reseed/restart.
- Capture a complete hands-free trace from wake start through Sarvam recording, `/api/say`, response, read-back, and
  re-arm; fix whichever transition stalls.
- Verify the exact demo sentences, including `Rathi ji ne bache 1500 bhi de diye MCB ke` and the Sharma fan sentence,
  repeatedly in the same Chrome tab.

### Streaming remains unresolved

The user also confirms that live streaming is still not working properly. The observed failure is that the transcript
does not update smoothly while speaking: it can stop after a partial word such as `Sharma`, remain stuck during the
rest of the sentence, and then insert the remaining text in one burst into the details area. This is not acceptable
for the voice-first demo.

Current architecture explains part of the behavior: the authoritative Sarvam STT path receives a completed recording
after capture stops, while Chrome recognition is only a display preview. The preview therefore cannot guarantee smooth
or authoritative incremental text. The remaining fix must either implement real Sarvam streaming events and render
those events, or deliberately present a stable recording state and only render the final transcript after Sarvam
returns. Do not present the current bursty preview as live streaming.

Streaming is therefore still a **P0 open issue**, along with hands-free and read-aloud, and the archive below must be
treated as a latest-worktree snapshot containing unresolved fixes and the complete attempted-fix record.

### Retest environment note

Docker Desktop 4.102.0, Engine 29.10.1, Docker Postgres on `127.0.0.1:5442`, latest local backend on `8080`, and Vite frontend on `5173` were healthy during this retest. Local and Supabase databases had just been reseeded, which is the direct cause of R-01’s revoked browser session.

## 14. Final implementation pass — 11 December 2026

This last local pass made three targeted changes:

- `frontend/src/speech/recognition.js` now rebuilds the visible Chrome transcript from the complete active
  `SpeechRecognitionResultList` on every event. It no longer appends only from `resultIndex`, which could leave the
  display frozen at an early final result such as `Sharma` while later interim words were present.
- `frontend/src/speech/speak.js` explicitly calls `load()` on the reused `Audio` element after assigning each new
  ElevenLabs Blob URL. This avoids Chrome retaining the previous Blob’s ready state across consecutive read-backs.
- Enabling hands-free now primes the audio element inside the switch’s user gesture, before the later asynchronous
  ElevenLabs response arrives, to satisfy Chrome’s autoplay policy.

Validation completed:

- Frontend speech tests: 16/16 passed, including the finalized-first-word/interim-tail case and ElevenLabs playback
  behavior.
- Frontend production build: passed.
- Backend test suite: passed.
- ElevenLabs provider order remains first for supported languages, and the authenticated backend endpoint previously
  returned a valid MP3 with `x-tts-provider: elevenlabs`.

Important limitation: this improves Chrome’s display preview; it does not turn the completed MediaRecorder upload into
true Sarvam live STT streaming. Sarvam still receives the authoritative audio after capture stops. A real streaming
implementation requires a Sarvam streaming transport and backend session protocol. Hands-free and read-aloud should be
retested in the current Chrome tab after restarting the dev servers; if audible playback still fails, the next required
evidence is the browser console plus the `/api/tts` response and `Audio.play()` rejection from that exact tab.

## 15. Fix pass — 12 December 2026 (statuses from code, tests and real-Chrome runs)

This section replaces the "in progress" notes above. Sections 9, 12 and 14 described several fixes that were not in the worktree this pass started from (the Sarvam streaming proxy, the `load()` call, priming from the hands-free switch); they are in the code now.

### What was measured before changing anything

Real Chrome (the installed Google Chrome, driven headless) against the local app, with a recorded Hindi sentence as the microphone and the real speech services:

- Tap-to-speak read-back played to the end once anything on the page had been clicked. Chrome desktop keeps a page's sound permission after the first click, so the "play() is outside the gesture" theory of V-22 does not explain a desktop tab where the mic was tapped.
- With no click since the page loaded (hands-free remembered across a browser restart) Chrome refused playback with `NotAllowedError`, and the app showed nothing. This, a refused session (R-01) and a slow provider falling to a silent device voice were the real silent paths.
- No words at all appeared while recording: Chrome's preview recogniser returned nothing for the Hindi sentence; the text arrived only with the `/api/say` answer.

### What changed

- **Live words (R-03, V-25).** `GET /api/stt/stream` (WebSocket, `backend/src/routes/sttStream.ts`, `backend/src/sttStream.ts`) relays 16 kHz PCM from the recorder's own microphone stream (`frontend/src/speech/liveText.js`, `pcmWorklet.js`) to Sarvam's realtime speech to text and sends back the growing text. The session token goes in the first message, never in the URL; the route checks origin, session, language, speech mode, a per-user limiter, frame size, 35 s and 1.2 MB per turn, and one stream per session. The saved sentence still comes from the recorded clip posted to `/api/say`. Chrome's preview recogniser is used only when the socket is unavailable, and is labelled a preview.
- **Read-back (V-22, V-23, R-01, V-07).** `speak()` reports an outcome; the provider exposes `readback.state` (preparing, playing, blocked, failed, timed out, complete) and every place that shows a read-back has a status line and a Play / retry button. A refused session signs out. The save countdown waits while the read-back is fetched, spoken or waiting for a tap (bounded: 13 s in all, so the save still comes before the server's 20 s sweep). Lines over 400 characters are spoken in pieces by the server voice. Unlock runs in every gesture, on pointer-up, key and click.
- **Stop listening (V-24).** One matcher on each side (`frontend/src/speech/stopCommand.js`, `backend/src/say/stopListening.ts`, same phrases). In the browser a stop phrase of two or more words in the live words discards the turn with no upload; on the server every source is checked before anything else, nothing is written and a waiting read-back is cancelled. One word ("bas", "ruko", "stop") is never judged from live words, because it also opens ordinary sentences: the clip is uploaded and the server decides. A sentence that starts with a stop phrase and continues is asked again, never saved.
- **Discard by default (P-03, P-05).** Scrim, X, Escape and Back while listening throw the recording away; Done sends it. A typed draft stays in the box until the server accepts it (P-02).
- **Hands-free (R-02, V-11, plan issues 1, 4, 5, 7).** One state (`handsFree.state`), "listening" only after the recogniser's own start event; permission changes are watched; the one-shot wake listener re-arms; three bounded retries then a persistent error with Retry and Turn off; acknowledge first, then the Sarvam recorder (same-breath words are never sent as the sentence); the shells attach it, so it works on every signed-in screen; Ask's own recording holds it aside; a first-use line says the browser's speech service listens for the wake phrase.
- **Unconfirmed saves.** A held sentence that needs a check (a removal, an unusual amount, received over the bill, repaired numbers) is never saved by the countdown, by closing the card, by the next sentence or by the server's sweep. A cancel that failed on the network is remembered and retried instead of being overtaken by a save. A turn thrown away while a read-back waited brings the read-back back instead of saving it.
- **Recorder.** Ends two seconds after speech, measured against the room's own noise floor (a normal-volume voice counts), gives up after seven seconds of nothing, and never uploads a clip in which nothing was heard.
- **Server.** Read-back says each figure once; the in-context balance payment (D-04) is guarded against a wrong name and an amount over the due; text to speech hedges its backup inside 4.5 s and is metered with daily ceilings; speech to text has one 8 s budget; sessions are stored hashed with a 90-day lifetime; OTP compare is constant time; one never-lifted per-address ceiling on login and sign-up; `Permissions-Policy` and API cache headers (S-03).
- **Demo checks (D-01, D-02).** `npm run demo:check -w backend` runs Latin and Devanagari on a fixed clock (`DEMO_NOW`, default 30 Nov 2026) and always both; `npm run demo:stage:check -w backend` runs each script ten times with hold, commit and replay and compares output and row counts.

### Evidence

Full check on 12 Dec 2026: lint clean, typecheck clean, backend 1,704 passed / 9 skipped (need a real Postgres), frontend 2,538 passed, shared 3, infra 29, demo check 33/33 and 33/33, stage check 10/10 identical for both scripts, shipped-dependency audit 0. Tests added after that run were run by file.

Real Chrome, recorded clips as the microphone, real Sarvam and ElevenLabs, scratch database with row counts read before and after:

| Scenario | Result |
|---|---|
| Tap, "Sharma ji ka pankha badla, 500 rupaye mile" | Words grow on screen during speech; final text 0.4 s after speech; read-back plays to the end; countdown waits for it; saved |
| "Stop listening" clip, English voice and Hindi voice | Turn discarded from the live words; zero `/api/say` calls; job, update, held and request counts unchanged; "Stopped. Nothing saved." |
| Escape while listening | Discarded; counts unchanged |
| Done in mid-sentence | Clip so far is sent; Heard line shows the server's text |
| Hands-free turn (scripted wake recogniser, real recording) | Wake, spoken prompt, recorder opens after the prompt ends, live words, read-back, spoken "haan" saves at once, listener re-arms; "Hey KaamKosh, stop listening" shows the stopped note and re-arms; a second turn works |
| Fresh browser start, hands-free remembered, no click | Chrome refuses playback; the card shows "Tap to hear" with Play; a tap plays it; then it saves |
| Session ended on the server | The socket is refused, the next call answers 401, the app returns to login |
| Phone-size layout | Same turn; live words and Done in the phone card |

### Limits of that evidence

- The wake phrase itself was delivered by a scripted recogniser: Chrome's own recogniser returned no text for synthetic audio in this rig. The wake recogniser in real Chrome with a human voice is not shown here.
- The clips are macOS synthetic voices, not people. Sarvam's streaming guess (the live words) is rough and sometimes wrong until the final arrives about 0.4 s after a pause; the server now steadies it (no replays, no stutter, never shrinks), but a wrong preview word can still show briefly. The saved text is not affected.
- Nothing here was run on Chrome Android or Safari on an iPhone, nor as an installed PWA. Section 7's device matrix and its "ten clean runs per device" criterion remain open and need people with the devices.

### Still open

| Item | State |
|---|---|
| Section 7 device matrix; VoiceOver and TalkBack passes | Needs people and devices |
| V-01 speech confidence | Review reasons exist (removal, unusual amount, over the bill, repaired numbers); no provider confidence value (Sarvam returns none) |
| V-04 server-side audio quality | Only the browser's "nothing heard" and "too short" checks |
| V-05 | Budget and cooling are in; no "speech service slow" wording; cooldowns are in memory |
| V-03 | First-use disclosure is in; no idle auto-off |
| P-01 | No explicit sequence number across held saves; the paths found by review are closed and tested |
| D-01 | The demo runner uses the fixed clock; the running app and `seed --reset` use the real date, so month names on screen follow today's date |
| D-03 | The read-back is not checked field by field before the countdown starts |
| S-01, S-02, S-04 | Demo-only exceptions, unchanged on purpose: `SHOW_OTP=true` and `LOGIN_LIMITS=off` on the public link (no SMS exists), OTP stored as shown, limits in memory on one instance. No owner or expiry is recorded yet, which the Definition of done asks for |
| S-05 | Live-words streams are limited per minute but not counted in the daily speech ceilings (each spoken turn is now a stream plus a clip) |
| Section 6 | No pagination or load tests; bundle size not reworked; a dev-only `minimatch` advisory remains in the PWA build tools (nothing shipped) |
| Phone hands-free card (plan issue 6) | The phone still shows the stepper card; live words and Done are in it |
