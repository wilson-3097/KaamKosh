# KaamKosh — Final issue list (2026-12-10)

How verified: ran `npm run typecheck`, `npx biome check .`, and all test suites fresh today; drove Chrome 158 (desktop) against the local server on port 8091; timed live API calls; grepped/read the cited code. **All tests pass**: backend 1,596 pass / 9 skip, frontend 2,228, shared 3, infra 28 (3,864 defined / 3,855 passing). Fix recipes per item: `VOICE-FIX-PLAN.md`. Nothing in this list has been fixed yet; no code was changed for this review.

## P0 — Quality gate is red (`npm run check` = lint && typecheck && test)

1. **Typecheck fails (3 errors, `backend/src/routes/tts.test.ts`)**: L218 `sarvamOk(url)` — fake declared with zero params (L11); L221/L223 `en?.provider` / `kn?.provider` read off the `TtsResult` union without narrowing (`provider` exists only on `TtsAudio`). Runtime tests pass; the gate doesn't.
2. **Lint fails (6 errors, 3 warnings, 1 info)**: avatar SVGs missing `<title>` (`frontend/src/assets/avatars/{imran,meena,raju}.svg`); `Tap` component defined inside a function (`VoiceProvider.handsfree.test.jsx:737`); format diffs in `backend/src/stt.test.ts` and `infra/gcp/deploy.mjs`. Warnings are cosmetic (`useMathMinMax` ×3, `useTemplate` ×1).

## P1 — Voice: listening, hands-free, readback (user-reported, all reproduced/confirmed in code)

3. **Hands-free captures speech with Chrome's en-IN recognizer, never Sarvam** (`VoiceProvider.jsx` `onWake`): forces `open("recognition")` with screen language, so Hinglish gets mangled — "6500" heard as `600500`, "1200" as `200`. Tap-to-speak (mobile) uses the recorder→Sarvam path and works.
4. **No acknowledge-first flow**: wake+sentence in one breath is sent straight from recognition text. Decided: tone + spoken "Yes, go ahead" first, then listen fresh via the normal engine; drop same-breath recognition text.
5. **Readback repeats every figure ~3 times** (reply builder + cost lines in `apply.ts` + full `costCheck` appended in `pipeline.ts` ~L488): the screenshot readback states ₹6,00,500 three times. Fix: short spoken check line, full text stays as on-screen warning.
6. **Quiet window cuts long sentences**: both engines end a sentence after 3s of silence (`QUIET_MS` in `recognition.js`, `recorder.js`; own constant in `wake.js`). Decided: 2 seconds everywhere. Watch clause-pause cuts during verification.
7. **Hands-free absent on whole screens** (live-verified in Chrome today: toggle count 0 on `/hisaab`, `/ask`, `/my-work`; present on home/jobs/job/customer/pending): hands-free requires a mounted voice dock (`dockCount > 0` gate, `VoiceProvider.jsx` ~L913) and the dock is mounted per-screen, not in the shell. Fix: mount dock/panel from `WebShell`/`MobileShell`.
8. **Permission errors latch until browser reload**: permission is queried one-shot only; no `PermissionStatus.onchange` listener exists. `blocked` clears only on window focus/visibility recheck, `denied` only on next page tap (answering Chrome's prompt doesn't count), `recUnsupported` only on tab-visible. Reload works because hands-free ON persists in localStorage (`kk.handsFree`) while error state resets. Matches the report: "Allow this time" works, "Allow while using this app" doesn't until reload. Fix: subscribe to permission changes + retry poll + route first grant through the mic explainer.
9. **Mobile listening shows a timer, not your words**: `ListeningSheet.jsx` has no transcript; peek recognition partials are desktop-only (disabled on phones over Android mic contention). Streaming text needs a guarded mobile implementation.
10. **Mobile modal is a 6-step list** (`HandsFreeModal.tsx`, keys `r3.handsFreeModal.step.*`): wrong granularity for a phone. Decided mobile flow: **Streaming → Processing → Read out loud → Saved**, no steps. Desktop keeps the stepper.
11. **Hands-free dead in mobile browsers**: iOS (Safari/CriOS/FxiOS/EdgiOS) excluded or `service-not-allowed`; Android Chrome wake sessions die into the quick-end guard. Toggle must state honestly when unsupported instead of silently doing nothing.

## P1 — Money correctness

12. **"I got 3000" after already-received money_clamps silently**: payment note inserts a row, `recompute.ts deriveJob` clamps `paid = min(total, Σreceived)`, total never changes (`apply.ts` payment-note design), timeline even labels it "₹3,000 in full". Billed/Paid figures don't move — the reported bug. Decided fix: plain amounts auto-correct the **received total** (delta row up / newest note reduced down); "aur/phir se" = additional payment; over-bill corrections stated plainly in the reply.
13. **Bulk-delete contract**: `BULK_MAX = 200` (`routes/bulkDelete.ts:12`) — "select all" over >200 jobs fails with 400; id > `MAX_ID` answers 400 here but 404 on path routes (`jobs.ts:62`). Unify.
14. **"Chrome adds a digit" repairs are fragile** (`parser.ts:2246`, `multitask.ts:777`): received > bill by one zero gets rewritten. Keep, but corpus-test both directions so a genuine round amount can't be misrewritten.

## P2 — Security (demo tradeoffs that become launch blockers)

15. **Session tokens stored in plaintext in DB** (`auth.ts` `openSession` — code comment admits the shortcut). DB leak = live sessions. Fix: store SHA-256 hash. Do before real customer data.
16. **OTP-by-phone account takeover (demo design)**: `showOtp` defaults on outside production (`config.ts:51-52`); `/api/login/otp` returns the stored code for any known number and auto-creates an account for any unseen 10-digit number (verified live). Anyone who knows a number owns the account. Launch needs SMS + `SHOW_OTP=false` + `NODE_ENV=production`.
17. **Work Passport tokens never expire or rotate** (`work.ts:101`, `coalesce` keeps first token forever; no revoke endpoint). 144-bit token + miss-only rate limit are good; a leaked link is forever. Add rotate/revoke/expiry.
18. **Session token in `localStorage`** (`kk.token`) → any XSS = session theft (CSP is strict, `script-src 'self'`, `app.ts:24`). Sessions also expire by idle only (30 days, `db.ts:207`) — no absolute lifetime.
19. **Small auth nits**: OTP compared with `!==` not constant-time (`auth.ts` login); published demo phones skip the per-number limiter (`auth.ts:341`); OTP-hint endpoint enumerates name/role at 600/hr/IP with no per-number dimension (`auth.ts:266`).
20. **Technician money redaction is heuristic** (`noMoney.ts` regex/number-words; routes verified 403/zeroed live). Residual leak risk on unseen phrasings — keep feeding the corpus.
21. **All limits are in-memory, single-instance** (login tries, provider daily caps, abuse limits; deploy forces `--max-instances=1`, `infra/gcp/deploy.mjs:425`). A second instance silently doubles every limit. Related: `TRUST_PROXY=true` is correct for Cloud Run (deploy sets it) but would make per-IP limits spoofable if ever exposed without a proxy; `/api/health` is unauthenticated and limiter-exempt (cheap DB ping per hit).
22. **RLS enabled with no policies**, app role owns tables so it never filters. A future non-owner DB role would silently see zero rows — note in runbook.

## P2 — Performance / optimizations (correctness-preserving, with measurements)

23. **`/api/say` latency is ~98% model**: typed sentence 2.0–2.9s wall, `ms.nlu ≈ 1970` of `ms.total ≈ 1998`. Biggest safe win: widen deterministic fast-rule coverage for shapes rules+checks already fully decide → ~50ms, byte-identical replies, gated on accuracy corpus staying perfect.
24. **Do not race LLM providers** for first answer — different model can return a different parse. Keep ordered fallback (`llm.ts:342-347` shared deadline); order providers by measured p50 per deployment.
25. **TTS worst case = 3s + 3s = 6s**, exactly the frontend wait (`SERVER_WAIT_MS`); a hanging first provider degrades to device voice. Measure p95, then trim per-provider timeout inside the same envelope. (Repeat lines already ~0.23s via cache.)
26. **`entries()` loads the entire shop per sentence** (`shopdb.ts:743`, correlated subqueries; indexes exist). Linear growth only — do not SQL-filter by name (breaks alias/typo resolution). Options when it hurts: per-shop cache with `change_log` invalidation.
27. **Main bundle ~981 kB** (`dist/assets/index-BfFmo5qD.js`): lazy-import hands-free modal/sheets on first mic use; verify mock API code is fully excluded from live builds; lazy-load script fonts by UI language (measure first — unicode-range already limits font downloads).
28. **Frontend render churn**: 80ms recognition levels + per-interim partials re-render through the 1,382-line `VoiceProvider`. Memoize sheet/dock leaves; verify with Profiler under CPU throttle, identical DOM.
29. **`triesLimiter` prunes the full map on every take** (`auth.ts` ~L157): O(n) per login attempt, size-capped. Prune incrementally (insertion-order expiry already exploited).
30. Already fast — leave alone: `/api/jobs` 12ms/70KB, `recompute` scans only the job's updates, TTS HTTP cache (`private, max-age=86400`) + in-memory audio cache.

## P3 — Maintainability & docs

31. **Giant files**: `say/apply.ts` 2,911 lines, `say/parser.ts` 2,456, `api/mock/handlers.js` 2,344, `say/pipeline.ts` 1,744, `shopdb.ts` 1,419, `VoiceProvider.jsx` 1,382. Split opportunistically when touched; no big-bang refactor.
32. **Mock mirrors backend parser** (`api/mock/parser.js` 1,089 lines) — drift risk vs `say/parser.ts`; keep contract/corpus coverage pointed at both.
33. **58 suppression comments** (`biome-ignore` / `@ts-expect-error`): audit once, drop stale ones.
34. **Draft translations**: 27 files marked "kn, bn, ta: draft, needs native review"; kn/bn/ta locale files ~1,575–1,587 lines each. Native review before claiming support.
35. **README drift**: test count claims 3,377 (`README.md:251`) vs actual 3,864 defined today; "~125,000 lines" (`README.md:44`) vs ~143,399 measured; top live link (`README.md:21`) returned 503 when checked while the judge-table URL (`README.md:41`) runs an older build (`/api/tts` 404 there). One canonical link, redeploy, refresh numbers.
36. **Backend suite takes ~66s** — shard in CI if it starts hurting (process nit, low priority).

## Repo state

37. **Large uncommitted changeset**: 308 modified + 105 untracked + 8 deleted files (incl. this list and `VOICE-FIX-PLAN.md`). Nothing committed/pushed per instruction — flagging as the biggest loss risk in the repo. Commit when ready (Wilson's call).

## Verified clean — no action

- All 3,855 runnable tests pass; zero `TODO/FIXME/HACK` markers; no keys logged in STT/TTS paths; `.env` untracked (only `.env.example` tracked).
- No SQL injection: dynamic SQL is allow-listed constants (`shopdb.ts` `EDITABLE` guard throws otherwise); everything else parameterised.
- No XSS sinks: single `dangerouslySetInnerHTML` is a static icon map (`Ico.tsx:37`); no `eval`/`innerHTML`. CSP + security headers set (`app.ts:106-114`); CORS is a fixed allow-list.
- CSV export escapes formula-leading cells; export filenames are static (no header injection); audio uploads type-allowlisted and size-limited.
- Authorization verified live (earlier pass): unauthenticated 401; technician 403 on hisaab/export/ask/bulk-delete with money zeroed in lists; bad OTP 401; malformed ids/NUL bytes 400; unknown routes/tokens 404. All 43 routes behind `authHook` except intentional public ones.
- Token entropy is sound: sessions 256-bit, passport 144-bit, OTPs via `randomInt`; `TRUST_PROXY` correctly wired for Cloud Run.
