# Voice demo reliability addendum

Date: 2026-12-11  
Scope: Claude worktree at `/Users/wilsonpatro/hackathon/KaamKosh`  
Priority: release-blocking for the stage demo

This addendum records the newly reported issues around exact demo sentences, Chrome read-back, and live transcript streaming. It should be read with the broader voice/hands-free review and converted into the fix backlog before the demo build is frozen.

## Executive finding

The backend’s deterministic demo runner currently passes 25/28 checks. The three failures are month/date assertions (`October`/`November` versus the current seeded date in December), not proof that the live microphone path is reliable. The demo documentation still claims 28/28. That claim must be corrected and the fixture must derive expected periods from the seeded clock.

The two user-visible voice failures have identifiable causes in the current implementation:

1. Server TTS is played asynchronously through `HTMLAudioElement.play()`, but `primeSpeech()` only unlocks audio on iOS. Chrome can reject the later `play()` with `NotAllowedError` after the network request returns. The rejection is swallowed by `VoiceProvider`, so the user sees a reply but receives no read-back or useful retry state.
2. The live transcript is assembled by concatenating every result in a browser recognition session. It does not use `event.resultIndex`, does not explicitly preserve word boundaries, and the recorder path uses a second browser recognition “peek” stream only on desktop. On mobile the recorder intentionally has no live words while recording, so the UI can appear frozen and then update in one burst when server STT completes.

## Findings and required fixes

### VOICE-DEMO-01 — Demo contract is not actually 10/10

Evidence:

- `backend/scripts/demo/run.ts` currently reports 25/28 passed.
- Its fixed assertion expects `October` for “last month” and the script expects November values, while the runner’s current clock is December 2026.
- `docs/video/DEMO-SCRIPT.md` still says “28/28” and contains date-sensitive screen values.

Fix:

- Make the demo clock explicit, e.g. `DEMO_NOW=2026-11-30`, and use it consistently in seed, API, and expected output.
- Generate month labels and expected money totals from the same fixture clock instead of hardcoding calendar names in assertions.
- Make `npm run demo:check` run both Latin and Devanagari fixtures even when the first suite fails, then exit with a concise summary.
- Update `DEMO-SCRIPT.md` only from a passing run. It must never advertise 28/28 while the command reports fewer passes.

Acceptance: a clean isolated run passes every fixture in Latin and Devanagari, with zero date-dependent failures, on three consecutive runs.

### VOICE-DEMO-02 — Add a deterministic stage-demo contract

The exact sentences may be hardcoded for a controlled stage demo, but they must not replace the production parser. Create an authenticated, isolated `DEMO_MODE`/demo account fixture containing, for each line:

- exact Latin and Devanagari input;
- expected intent and structured fields;
- expected read-back text/card;
- expected database delta and idempotency key;
- allowed recovery command (`nahi`, Cancel, `undo`) and expected result.

Add a `demo:stage:check` command that runs every line ten times against a fresh database, including the complex multi-item lines, and checks that no duplicate job/payment/item is created. Keep it behind a demo-only flag and never make arbitrary production speech depend on string equality.

For the stage, retain a visible typed fallback for each fixture and a pre-recorded fallback video. The fallback is a resilience measure, not a claim that hardcoded phrases are general STT accuracy.

### VOICE-DEMO-03 — Chrome server-TTS read-back is blocked by autoplay policy

Evidence in `frontend/src/speech/speak.js`:

- `playAudio()` calls `el.play()` after awaiting `/api/tts`.
- `primeSpeech()` returns immediately unless `isIOS()` is true.
- `VoiceProvider` calls `primeSpeech()` from the mic action, but the Chrome audio element is not unlocked during that gesture.

Fix:

- Prime the single reusable audio element on the first user gesture on Chrome desktop, Chrome Android, and iOS. Use the existing silent WAV, call `play()` and immediately pause/reset it, and retain an `audioUnlocked` result rather than assuming the promise succeeded.
- Call the same unlock routine from mic, ear/hands-free enable, keyboard submit, and the explicit “Play read-back” button.
- Do not rely on an empty `speechSynthesis` utterance to unlock Chrome; use the server-audio element for server TTS and keep speech synthesis as a fallback only.
- On `NotAllowedError`, do not silently abandon the line. Keep the read-back text visible, show “Tap to hear”, and retry the exact pending line on the next gesture. Add a timeout/error status if the audio element receives `error` or never fires `ended`.
- Keep one audio element and cancel/revoke the previous object URL before starting the next line to prevent overlap and stale playback.

Acceptance matrix:

| Device/browser | Required result |
|---|---|
| Chrome desktop | Every saved/rejected demo response is read aloud after the mic action. |
| Chrome Android | Same, including hands-free reply and a language switch. |
| Safari iPhone | Same after the first ear/mic tap; no silent first reply. |
| Chrome after reload | First gesture unlocks audio and the next async server response speaks. |

Run each case ten times from a clean reload. A test passes only when the audio promise resolves and `ended`/stop state is observed; displaying text is not enough.

### VOICE-DEMO-04 — Read-back failures are hidden from the UI

Evidence in `frontend/src/features/voice/VoiceProvider.jsx`: `voice.speak(...).done.catch(() => {})` intentionally discards the error. This prevents an unhandled rejection but makes a Chrome playback failure indistinguishable from a successful read-back.

Fix:

- Track `readbackState`: `idle`, `playing`, `blocked`, `failed`, `complete`.
- Expose the pending line and a retry callback to the response card and hands-free modal.
- Announce a short visual status such as “Read-back blocked — tap to play” and provide a keyboard-accessible Play button.
- Log only a redacted event (`browser`, `audio error`, `line id`, duration), never raw customer speech or TTS text.

### VOICE-DEMO-05 — Chrome live transcript concatenation can jump or duplicate

Evidence in `frontend/src/speech/recognition.js`:

- `onresult` loops from index zero for every event and concatenates final/interim text.
- It does not use `event.resultIndex` or a stable per-result array.
- `finals` and `interim` are concatenated without adding a boundary, so browser fragments can become joined words.
- On `onend`, the current text is copied into `carry` and a new session begins, which can produce a visible bulk update at the session boundary.

Fix:

- Maintain stable final segments plus one interim segment per recognition session; process only changed results from `event.resultIndex`.
- Join segments with a whitespace normalizer that preserves punctuation and never creates `fanbadla`/duplicate words.
- Emit partial text at most every 50–100 ms, but always emit the final text before restart and before settle.
- Keep `carry` as immutable committed text; do not rebuild it from a potentially interim `joined()` value.
- Add a session sequence number so a late `onresult` from an old recognition object cannot overwrite the new session.
- Add tests for repeated interim events, final replacement of interim text, short-pause restart, late old-session events, and a long complex demo sentence.

### VOICE-DEMO-06 — Mobile recorder has no true live words while recording

Evidence in `VoiceProvider.jsx`: when the selected engine is `recorder`, desktop starts a second recognition stream for visual “peek” text, while mobile deliberately avoids it because a second microphone stream breaks Android recognition. The recorder itself sends audio to the server and therefore cannot display server STT words until the recording ends.

Fix/options:

- Prefer one browser recognition stream for mobile Chrome where capability testing confirms it works, and use its final transcript as the server payload only after stopping; do not open two microphone streams.
- Where one-stream recognition is unsafe, be explicit: show “Recording — transcript appears after you stop” with an audio-level meter and elapsed time, rather than a live transcript area that looks stuck.
- Never let a stale `partial` value remain on screen after a new session starts; clear it on start and show a determinate “Transcribing…” state after upload.
- Add a capability matrix for Chrome Android versions used at the event and test the exact phone, microphone, and permission state.

### VOICE-DEMO-07 — Demo sentences need STT guardrails

For every fixture, validate before mutation:

- customer/job identity is present and unambiguous;
- money fields have a semantic marker (`parts`, `lage`, `bill`, `mile`, `lunga`);
- multiple item/cost segments are all parsed and displayed before save;
- received amount cannot exceed total without an explicit confirmation path;
- low-confidence or missing-number results become an editable confirmation card, never an automatic save;
- duplicate wake phrase, repeated final transcript, and network retry are idempotent.

The read-back must quote the normalized customer, total, item count/cost, received amount, and balance. The save button/countdown must remain disabled until the normalized preview is complete.

## Test plan before freezing the pitch build

1. Run `npm run demo:check` with an explicit fixed demo clock; require 100% Latin and Devanagari passes.
2. Run the stage fixture suite ten times from a fresh database and verify identical structured output and row counts.
3. On Chrome desktop, Chrome Android, and Safari iPhone, perform ten clean-reload read-back runs; record whether audio actually played.
4. Perform ten complex-sentence runs and inspect the transcript while speaking, at a short pause, after recognition restart, and after final submit.
5. Test denial, network delay, TTS timeout, TTS `NotAllowedError`, repeated tap, `nahi`, Cancel, and Undo. Every failure must leave the user with either a retry action or a safe uncommitted draft.
6. Freeze the exact browser/device versions, demo account, seed timestamp, and fixture order in the pitch playbook. Do not update expected money values manually after the fact.

## Recommended implementation order

1. Fix the deterministic clock and make the demo check genuinely green.
2. Implement cross-browser audio priming plus visible read-back retry state.
3. Fix recognition result assembly and add session-boundary tests.
4. Decide and document the mobile live-transcript behavior; do not imply live words where the recorder cannot provide them.
5. Add the ten-run stage fixture/idempotency suite and execute the physical-device matrix.
6. Only then update the pitch script’s “screen shows” values and record the demo.
