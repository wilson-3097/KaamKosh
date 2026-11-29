# Localisation: the whole app in Hindi, English, Kannada, Bengali and Tamil (29 Nov)

Goal: when the user picks a language, every label, heading, button, message, date, number and server reply follows it,
not only their data. Five languages: `hi`, `en`, `kn`, `bn`, `ta`. Hindi stays the default, English the fallback.

**All Kannada, Bengali and Tamil text is a draft written by Claude. No native speaker has read it.** Hindi and English
are byte for byte what they were.

## Status (29 Nov)

| Part | State |
|---|---|
| Language state, picker, fonts named, dates | Done on the current screens. `LANGS` and `LANG_NAMES` in `frontend/src/i18n/index.jsx` are the one list; the start page and the account menu draw five buttons |
| Static strings | Done for the current screens (114 keys) and ready for the redesign (185 more, unused until it lands; the report lists them as "not in English"), in `frontend/src/strings/locales/{kn,bn,ta}.js`. Hindi and English files are untouched. `npm run i18n:report` lists what a language lacks |
| Server lines | `Line` is `{ hi, en, kn?, bn?, ta? }`. 66% of the lines in a 1,150-answer test run carry all three; the rest are job text people typed or said, and a few interface sentences (below) |
| Speaking a reply | The voice reads a text in the language the text is in. A line with no Kannada falls back to English and is read as English |
| Listening | Stays Hindi or English on every screen (see Decisions) |
| New screens (Biswa's redesign, `redesign/tessera-frontend`) | Not on main yet. Adapted and tested in a scratch merge (branch `integration/localisation-on-redesign`); its 191 new keys are translated and in `strings/locales/*`; steps in `docs/localisation/localisation-for-biswa.md` |
| Native review | Not done |

## How it works

**Frontend.** `translate(lang, key, vars)` answers from the language's own text, else English, else Hindi, else the key.
Hindi and English live in `strings/*.js` as `{ hi, en }` (Biswa's files). Kannada, Bengali and Tamil live apart, one flat
table per language in `strings/locales/<code>.js`, so a new key in Biswa's files never collides with them. A key a
language lacks shows English. A Kannada, Bengali or Tamil text that fills other `{placeholders}` than the English text
(the English sentence was edited after it was translated) is skipped for English, so "{n}" never reaches a screen.
Server lines: `pickLine(lang, line)` gives `line[lang] ?? line.en ?? line.hi`. Dates: `Intl` with `kn-IN`, `bn-IN`,
`ta-IN` and `numberingSystem: "latn"`; money keeps Latin digits everywhere.

**Backend.** Every composed line carries `kn`, `bn` and `ta` next to `hi` and `en`. The words per script live in
`backend/src/say/lang3.ts` (status, months, weekdays) and beside each template in `reply.ts`, `replyAsk.ts`,
`receipt.ts`, `display.ts`, `insights/*`, `shared/strings.ts`, `shared/trades.ts`, `shared/workTypes.ts`. Names, amounts and
dates are placed into the template as parameters and are never translated.

## Decisions taken

- **Option A** (below): extend `Line`, translate each template on the server. No change to how the app asks.
- **Names stay as stored.** `customer_hi` is used on a Hindi screen only; Kannada, Bengali and Tamil screens show the
  name as it was typed. A machine transliteration of a name is never shown silently: a wrong name on a bill is worse than
  Latin letters.
- **Listening is Hindi or English on every screen.** Tested on 29 Nov against the current backend with the real models: a
  Hinglish or Devanagari sentence is saved; the same sentence in Kannada, Bengali or Tamil script is not (the customer
  name in that script does not match "Sharma ji", the reply is "1 job matches. Open one and say it again."). A Latin
  transliteration is saved. Listening in `kn-IN` would break voice for exactly these users, so the mic stays on `hi-IN`
  or `en-IN` until the server can match names in those scripts (see Open).
- **The voice reads the language of the text**, not of the screen, so English text is never read with a Kannada voice.
  A device with no voice for a language stays silent and the text is on screen.
- **Fallback is English.** Anything not translated yet shows English, never a key or a placeholder.

## Open

1. **Server sentences with no kn/bn/ta (second pass, 29 Nov: done for the interface).** The day's open jobs, "job removed",
   "job is back", a job's status read, the payment-tap, advance and parts-cost rows of the job page, and the "why" line
   of every hint now carry all five. What stays hi/en on purpose: the sentence a hint tells the user to *say* (the mic
   listens in Hindi or English), text a person said (work done, complaint, names), the seeded demo texts in
   `seed.ts` and `seedHistory.ts`, and the empty group label of a money-sorted list. Rows saved before this pass keep
   hi/en only and show English.
2. **Names and speech in these scripts.** Match a Kannada, Bengali or Tamil name to a customer (transliterate to Latin
   for matching only), then let the mic listen in `kn-IN`, `bn-IN`, `ta-IN`. `POST /api/say` already takes `lang` for
   audio (section 31 of `api_completion.md`); the app does not send it yet.
3. **The new screens.** Done in a trial merge (pickers, voice, formats, fonts, the 191 keys); lands when his branch does. See
   `docs/localisation/localisation-for-biswa.md`. His jobs, login and language pages are placeholders, so Tamil and Kannada widths there are unchecked.
4. **Native review** of every Kannada, Bengali and Tamil text, in this order: words a shop owner sees every day (status,
   payment, buttons), then replies, then the rest. Until then label the three languages "beta" in the picker.
5. **Size.** Responses carry three more texts per line: job lists are about 23% larger, say replies about 40%.
6. **Fonts.** The three scripts are named in the font stack and drawn with the device's own fonts, as Devanagari is
   today. Biswa's build bundles fonts (`@fontsource`); add Noto Sans Kannada, Bengali and Tamil there.
7. **Width.** Tamil words run long. At 360 px the current screens fit; the tab bar in Tamil is within 2 px of the
   edge. Re-check every chip, tab and button of the new screens in Tamil and Kannada.

## Option A in full (the decision about server text)

| Option | What | Trade-off |
|---|---|---|
| **A. Extend `Line` to `{ hi, en, kn?, bn?, ta? }`** and translate each template on the server | Smallest change to the contract: the app picks `line[lang] ?? line.en`. About 276 templates translated once | Server code carries 5 texts per template; wording is fixed at build time |
| B. Send message keys plus parameters, and the app renders from its own tables | All text in one place, easy to review by a native speaker | Large refactor of every reply and receipt; breaks the contract Biswa built on |
| C. Translate at run time with a model | No tables to write | Slow, costs money per reply, can mistranslate money; not acceptable for amounts and names |

## Rules for the translations

- Keep the same key everywhere; only the text differs. `{n}`, `{name}`, `{amount}` stay exactly as written.
- Money is never inside a sentence a translator can change: it is a parameter. `₹1,200`, never "twelve hundred".
- Short words that a shop owner already says in English stay in English in every language: UPI, OTP, GST, MCB, AC, bill.
  Use the word the trade uses, not the textbook one ("bill" stays "bill" in Kannada and Tamil).
- Honorifics follow the language (ji, sahab, anna, dada, ayya), never forced to Hindi.
- Buttons are verbs in the imperative, one or two words; headings are nouns. Tamil and Kannada run 30 to 50% wider than
  English: prefer the shortest natural word for a tab, a chip or a button.
- No machine translation shipped unreviewed. A native speaker signs off each language.

## Review checklist per language

1. Language picker shows the language in its own script. 2. Login, OTP, sign-up, team code. 3. Jobs list: tabs, counts,
group headers, filter sheet. 4. Job page: every row, status chips, payment chips, timeline, change log. 5. Voice panel:
heard line, receipt, warnings, refusals, read-back. 6. Summary and Hisaab: labels, months, bars. 7. My Work and passport.
8. Account menu, learned words. 9. Errors: wrong OTP, no network, too fast, not understood. 10. Dates and amounts look right.

## Tools

- `npm run i18n:report` lists, per language, the English keys it lacks, texts whose `{placeholders}` differ, and keys English
  no longer has. It never fails a test; `-- --strict` exits 1 for a release check.
- `frontend/src/strings/strings.test.js` checks only the three locale files (not empty, own script, Latin digits), so it
  cannot be turned red by new Hindi or English text.
- `backend/src/say/localise.test.ts` checks every reply function: all three languages present, in their own script, with the
  same numbers as the English line.
