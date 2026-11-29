# CORE: the voice core and everything shared (G0b)

Read SEAM.md first. Everything below is built and tested. Paths are under `frontend/src`.

## 1. The provider (`features/voice/VoiceProvider.jsx`, `useVoice()`)

Existing fields and actions are unchanged. New fields of the value:

| field | meaning |
|---|---|
| `phase` | gains `"held"`: a sentence was read back and is NOT saved yet |
| `held` | `null`, or `{ id, line: Line, commitAfterMs, msLeft, secondsLeft, fraction (0..1 still to run), status: "waiting" \| "saving" \| "cancelling", response }` |
| `ending` | how a read-back ended, with the reply: `null`, `"cancelled"`, `"no_answer"`, `"gave_up"`, `"drifted"` |
| `waitSeconds` | with `localError: "slow_down"`: the seconds the server said (up to 60); `waitMinutes` when more |
| `speechLang`, `setSpeechLang(code)`, `speechLangRows` (`[{ code, name }]`, each in its own script), `speechLangVisible` | the "I speak in" setting (below) |
| `saveHeld()`, `cancelHeld()` | the read-back's two buttons (named so because `cancel()` already closes the mic) |

### Read-back (hold)
- A sentence is sent with `hold: true` when it was SPOKEN (`source` `voice` or `device_speech`). Typed sentences, chip taps, hint taps, "Add again" and choices are deliberate and are sent without hold. (Why: a recognised sentence may be wrong; a typed one was read by its writer.)
- A held reply: `phase: "held"`, `held` set, the line is spoken (`reply_lang`). The clock ticks every 200 ms from `held.commit_after_ms`; at 0 the provider commits by itself.
- `saveHeld()` commits now; `cancelHeld()` drops it. Both are safe to press twice. `status` becomes `saving` / `cancelling` while the call runs; Retry of a failed call (4 tries, 1.5 s apart) ends in the network card, and `retry()` sends the same commit or cancel again. It never spins for ever.
- Endings (`phase: "reply"`): `outcome saved` shows the saved reply (`ending: "no_answer"` when 20 s or more passed since the read-back: "Saved after you did not answer"), `drifted` shows the server's reply with `ending: "drifted"`, `cancelled` has `response: null` and `ending: "cancelled"`, `gave_up` has `response: null` and `ending: "gave_up"`. Saying "nahi" aloud gives a normal reply with `intent: "cancel_held"` (look id `cancelled`).
- A new sentence while one waits: the server saves the waiting one first, the app drops the card and refreshes the lists. Closing the card (`dismiss`, leaving the page) keeps the sentence (commits it quietly).
- `closeSurface` ignores a tap beside a held card; `surfaceKind` returns `"held"` for it and `"message"` for an ending with no response.

### Speech language (`speech/speechLang.js`)
- `useSpeechLang()` returns `{ speechLang, setSpeechLang, rows, visible }`; `readSpeechLang()`, `writeSpeechLang(code)`, `storedSpeechLang()` (null until chosen), `scriptOf(text)`, `SPEECH_LANGS`, `SPEECH_TAGS`. Key `kk.speechLang`; default `hi`; `visible` is false when `me.mode.speech === "none"` (draw no picker then).
- Every say with `audio` sends `lang`. Browser recognition (`device_speech`) uses the chosen language's tag; until one is chosen it follows the screen language as before.
- A recording over 800,000 bytes is not sent: `localError: "too_large"` (look id `too_large`).
- The picker's words: `gap.speechLang.title` ("I speak in"), `gap.speechLang.hi|en|kn|bn|ta` (the second line: Hindi, English, Kannada, Bengali, Tamil), `gap.speechLang.note`, `gap.speechLang.device` ("Saved on this phone."), `gap.speechLang.done`. The first line of each row is `row.name`.

### Hints (`features/voice/shared.js`)
`useVoiceHints(screen?)` returns `{ hints: [{ key, say, send, why }], isLoading }`. `screen` is a voice context screen (`jobs`, `home`, `job`, `hisaab`, `ask`; mapped to the API's names, `home` is `jobs`) or `"first_run"` (pass it when the list is empty: "No jobs yet"); left out it is the screen the voice loop is on. `say` is for drawing, `send` is the sentence: tap = `voice.submitText(hint.send)` (a typed sentence). `hintScreenFor(screen)` is exported.

## 2. replyLook (`features/voice/replyLook.js`)

`replyLook({ response, localError, waitMinutes, waitSeconds, ending, speechLang, lang, team, micUsable, platform, screen, keptRecording, meName, now, numberOf })` (`useReplyLook(platform)` in shared.js fills all of it from the voice value). All earlier fields stay (`id, tone, icon, title, subtitle, line, lineSize, heard, facts, chips, note, visits, rows, actions, job, choice`). New fields (null or empty when the server sent nothing):

| field | what |
|---|---|
| `heardSpans`, `heardLabel` | `{ text, spans }` as sent, and "Heard" / "Heard · ಕನ್ನಡ" (speech language kn, bn, ta) / "Heard · set to தமிழ்" (wrong language). Draw with the kit's `HeardText`. When set, use it instead of `heard` |
| `replyNote` | "Reply is in English because you spoke Kannada." |
| `wrongLang` | `{ current, currentName, heardLang }` on a "didn't understand" whose words were in another script than the setting: draw "Wrong language? Change it here" (`t("gap.wrongLang")`) with a chip showing `currentName`; the chip opens the picker |
| `changes`, `changesTitle` | "What changed": `[{ key, field, label, before, after }]` (text, money formatted, due as weekday) and "What changed" |
| `quietNote` | the `amount_unusual` text, the server's words, beside Undo |
| `warnings` | `[{ code, text }]` of every warning with text |
| `nextChips` | `[{ key, action, label, text, jobId, create }]`, actions `say choose open_job open_chat ask_manager` (undo, commit, cancel, retry, type, ok have buttons of their own). Tap: `onChip(chip)` of `useReplyActions` (`runNextChip`): `say` sends `text` as typed, `choose` answers with it, `open_job` goes to `/jobs/:id`, `open_chat` goes to `/ask` with `state.text` |
| `again` | `{ text }` on the repeat-payment guard; the action `add_again` sends it (`voice.submitText`) |
| `insight` | `{ range }` ("Oct 1 – 31 · same numbers as Hisaab") under the title of an insight reply; the title is the period's name, the line the insight's own reply |
| `lateSave` | true when `ending === "no_answer"`; the line already begins "Saved after you did not answer." |
| `payBadge` | `{ tone, icon, label }` ("Part paid") beside the title of a save |
| `itemRows`, `moneyRows` | the bill's lines (`receipt.items`) and Total / Received / Still due (`receipt.money`), `{ key, label, value }`; only when items exist |

New reply ids (look.id), each with tone, icon, title, buttons (the last button is primary). `reply.title.<id>` strings are in `strings/gapShared.js`:

`cancelled` neutral x [ok] · `gave_up` danger triangle-alert [type, speak] · `drifted` warning triangle-alert [speak] · `nothing_saved` neutral circle-help [ok] · `not_allowed` neutral lock [ok] (a refusal whose intent is not `ask_hisaab`; `manager_only` stays for `ask_hisaab` and for old answers with no `refused`) · `discount` success indian-rupee [undo, ok] · `edit_field` primary pencil, title "Phone changed" / "Place changed" [undo, ok] · `schedule` primary calendar [undo, ok] · `decided` success check, "Approved by voice" / "Declined by voice" [undo, ok] · `job_removed` neutral x [undo, ok] · `moved` primary undo-2 [undo, ok] · `status_answer` info car, title "WagonR · 140" (vehicle · number; the customer in a solo shop) [open_job, ok] (`look.job` is set; Open job sits on the phone too) · `mine_answer` info user [ok] · `payment_noted` success wallet (a payment on a confirmed job) · `advance` success wallet (a payment on a job with total 0) · `repeat_payment` warning wallet [add_again, ok] · `speech_down` danger mic-off [type] (`refused.code` `no_network` with `card.retry`, or `no_mic`; the line is the app's "Could not hear, type instead.") · `insight` info chart-column [open_hisaab, ok]. A correction with a receipt is titled "Changed".

Changed: `too_large` is warning clock (the line `gap.tooLong`); `slow_down` says the seconds ("Too fast, try again in 12 s."); every refusal card's line is `refused.text` (the server's reason) when the server sent it; `no_open_job`, `job_unclear`, `name_missing`, `nothing_to_change`, `nothing_to_decide`, `already_answered`, `reason_needed`, `timed_out` and any other refusal with `refused` give `nothing_saved`. A payment `which_job` question subtitles each row "₹2,000 due".

`heldLook({ held, lang, speechLang })` (`useHeldLook()` in shared.js) is the read-back card: `{ id: "held", title: "Saving in 4 s" | "Saving…" | "Cancelling…", busy, secondsLeft, fraction, ringLabel, hint ("Say “haan” to save now, “nahi” to cancel"), line, heardSpans, heardLabel, actions: [cancel_held, save_held (primary)] }`. `runReplyAction` handles `save_held`, `cancel_held`, `add_again`, `open_hisaab` besides the old ids.

`useReplyActions(look)` now returns `{ onAction, onRow, onChip }`.

## 3. Fixtures and DEV previews (`?voice=<name>`)

`features/voice/fixtures.js`: `FIXTURES` (the earlier set, unchanged but `done`, now a `mark_paid` done) and `GAP_FIXTURES` (new; kept apart so the galleries' tests keep their set). `dev/previews.js` merges both. Names, with the artboard and card (phone en-gap-states / web en-gap-web-states unless stated):

| name | reproduces |
|---|---|
| `held` | en-gap-held, en-gap-web-held; states "1 · Read-back, waiting 4 s" (phase held, 4 of 5 s, heard spans) |
| `held-saving`, `held-cancelling` | the busy states of that card |
| `held-gave_up` | "D · Held sentence given up after 2 min" |
| `held-cancelled` | "1 · Cancelled with the button" (response null, ending) |
| `held-cancelled-voice` | "nahi" said aloud (`cancel_held`, server text) |
| `held-no_answer` | "1 · No answer in 20 s: the server saved it" |
| `held-drifted` | "4 · Commit-time drift" |
| `nothing_saved` | "H · Only filler" |
| `discount` | "H · Discount by voice" |
| `edit_place` | "17 · edit_field" (solo) |
| `ask_status` | "16 · ask_status" |
| `edit_locked` | "28 · Edit refused on a locked job" |
| `repeat_payment` | "5 · Repeat-payment guard" |
| `payment_noted` | "C · Payment on a closed job" |
| `correction_solo` | "H · Correction in a solo shop" |
| `receipt_correction` | en-gap-receipt, en-gap-web-receipt, states "2 · Correction, before to after" (changes, chips, quiet note, heard transcript) |
| `schedule` | "18 · schedule" |
| `ask_mine` | "16 · ask_mine" |
| `speech_down` | "D · Both speech services failed" |
| `slow_down-seconds` | "6 · Too fast: 12 s" |
| `which_job-payment` | "C · Which job? for a payment" |
| `remove_job` | "20 · Remove a job" |
| `decide` | "19 · decide" |
| `not_allowed` | "9, 29 · Technician refusal" |
| `hisaab_not_yours` | "9 · Technician asks about money" |
| `amount_unusual` | "3 · amount_unusual" (solo) |
| `advance` | "D, H · Advance with no bill yet" |
| `other_one` | "21 · other_one" |
| `insight` | "15 · insight inside the voice reply" |
| `heard_spans` | en-gap-heard-spans (name and money spans, lines, part paid) |
| `lang_heard` | en-gap-lang-heard, en-gap-web-lang-heard (Kannada said, English reply, speechLang kn) |
| `lang_wrong` | en-gap-lang-wrong, "F · Didn't understand, wrong language" (speechLang ta, Bengali heard) |
| `lang_kn` | the dock with the speech language set to Kannada (en-gap-lang-sheet, en-gap-lang-heard chip, en-gap-web-lang-popover; open the picker yourself) |
| `hints` | en-gap-hints, en-gap-web-hints (`voice._hints`, read by `useVoiceHints`) |
| existing `too_large` | "D · audio_too_big" (now "Too long", warning clock) |

The preview adds `ending`, `speechLang`, `waitSeconds`, `held`, `_hints` to the voice value; a surface that reads only the `useVoice` fields draws them with no server. `StaticVoice name=` works the same in galleries and tests. `GAP_FIXTURES` entries are `{ response, localError, waitMinutes, waitSeconds, ending, speechLang, team, meName }`.

## 4. Kit and assets
- Icons added to `components/ts/iconNodes.js`: `chevron-down` (the language chip's arrow, size 12, stroke 2.5) and `sparkle` (the brief's line icon, web-home). Every other icon of the 36 gap artboards was already there. `UNKNOWN` in the artboard JSX is the countdown ring (below).
- New kit primitives (`@/components/ts`): `CountdownRing({ size, stroke, fraction, track, label })` (phone 64/6, 52/6 in the states board; web 56/5, 48/5 with `track="var(--shell-line)"`; the number is drawn beside it) and `HeardText({ heard, dark, style })` with `heardPieces`, `SPAN_COLOR` (name blue `#2563eb`, money amber `#b45309`; on the shell `--primary-light` and `--data-yellow`; phone numbers are muted).
- Fonts: `main.jsx` imports Noto Sans Kannada, Bengali and Tamil at 400, 500, 600; `--font-sans` (index.css) and the kit's `FONT` name them; `:lang(kn|bn|ta)` gets line-height 1.5 (it was already in index.css).

## 5. Stubs with fixed contracts
- `features/bill/mobile/BillSheet.jsx`: `BillSheet({ open, onClose, jobId, kind = "bill" })` (renders null). `features/bill/web/BillDialog.jsx`: `BillDialog({ open, onClose, jobId, kind = "bill" })`.
- `features/words/WordsPage.jsx` (full switch file, lazy, wide is web), leaves `features/words/mobile/MobileWords.jsx`, `features/words/web/WebWords.jsx` (placeholders drawing `gap.words.title`). Route `/words` (routes.jsx, `OwnerOnly`: manager or solo; a technician goes to `/jobs`; signed out goes to `/login`). Account menu entry and the page are the account unit's.
- `features/customer/mobile/MobileCustomer.jsx` placeholder (draws `gap.customer.title`). `CustomerPage.jsx` is not touched: the customer unit switches it over.

## 6. Strings
All files are `{ hi, en }`; kn, bn, ta fall back to English. Created empty, prefix per unit: `gapVoiceMobile.js` (`gap.vm.`), `gapVoiceWeb.js` (`gap.vw.`), `gapJobsMobile.js` (`gap.jm.`), `gapJobsWeb.js` (`gap.jw.`), `gapJobMobile.js` (`gap.pm.`), `gapJobWeb.js` (`gap.pw.`), `gapHome.js` (`gap.home.`), `gapCustomer.js` (`gap.cust.`), `gapAccount.js` (`gap.acct.`). Prefixes are a convention: keys must not collide across files.

`gapShared.js` (mine) holds, for everyone: `gap.speechLang.*`, `gap.heard`, `gap.heard.in`, `gap.heard.setTo`, `gap.legend.job|customer|money` (the legend under a heard sentence), `gap.replyEnglish`, `gap.wrongLang`, `gap.hold.*` (title, hint, cancel, saveNow, saving, cancelling), `gap.held.*`, `gap.tooLong`, `gap.speechDown`, `gap.slowDownSeconds`, `gap.hints.try` ("Try saying"), `gap.changes`, `gap.money.total|paid|due`, `gap.dueAmount`, `gap.insight.*`, `reply.title.<new id>`, `reply.action.add_again`, `reply.action.open_hisaab`, `gap.words.title`, `gap.customer.title` (placeholders the owners may override by defining their own keys). The five language names are `LANG_NAMES` (`@/i18n`).

## 7. What a surface must do itself
- Draw `phase === "held"` with `useHeldLook()`: ring (`CountdownRing`, `fraction`), number `secondsLeft`, title, hint, the line, the heard block (`HeardText` + legend), "Speaking · tap to stop" from `voice.speaking`, and the two buttons (`onAction("cancel_held" | "save_held")`; disable while `busy`). Do not close it with a scrim tap.
- Phone and web "Heard": draw `heardSpans` only for spoken sentences if the design shows it only there (`voice.inputMode` does not say; a typed sentence still has `response.heard`).
- Draw `look.quietNote` beside Undo, `look.nextChips` under the card, `look.changes` before the buttons, `look.replyNote` under the line, `look.wrongLang` as the language link.
- The picker (sheet on the phone, popover on the web): rows from `speechLangRows`, selected = `speechLang`, `setSpeechLang(code)`; hide it entirely when `speechLangVisible` is false. Where it opens from (the dock's chip, the account menu) is each unit's.
- `useVoiceHints()` for the empty-panel examples; pass `"first_run"` for an empty jobs list.
- The toast "Too fast, try again in N s" is the `slow_down` card (`look.line`); the seam keeps `client_id`, so Retry is the same action.
- The old surfaces still compile and draw as before. Until the voice-mobile and voice-web units draw the held card, `phase: "held"` shows nothing on them.
