# Localisation plan: the whole app in Hindi, English, Kannada, Bengali and Tamil (29 Nov)

Goal: when the user picks a language, every label, heading, button, message, date, number and server reply follows it,
not only their data. Five languages: `hi`, `en`, `kn`, `bn`, `ta`. Hindi stays the default, English the fallback.

## What there is today (measured)

| Part | State |
|---|---|
| Frontend strings | `frontend/src/strings/*.js`: 10 files, about 222 keys, each as `{ hi, en }`. `translate(lang, key, vars)` falls back to Hindi. `useT()` reads them |
| Language state | `frontend/src/i18n/index.jsx` accepts only `"hi"` or `"en"`; the picker (`LanguagePage.jsx`, `AccountBody.jsx`) lists two |
| Server text | A `Line = { hi, en }` pair in about 276 places (`say/reply.ts`, `receipt.ts`, `replyAsk.ts`, `insights/*`, `display.ts`, routes). The app picks a side with `pickLine` |
| Names | `customer`, `customer_hi`, `name_hi`: Hindi spelling of a name beside the Latin one. Nothing for Kannada, Bengali, Tamil |
| Speech | `lang` for speaking already takes `hi en kn bn ta` (the mic). The reply voice and `reply_lang` are `hi` or `en` only |
| Formats | `lib/format.js` has Hindi and English month names. Money is Indian grouping (`₹1,42,600`) |
| Fonts | Roboto and Noto Sans Devanagari only |

So three things are missing: the **static strings** for kn, bn, ta; the **server-composed lines** for kn, bn, ta; and the
**plumbing** (language state, picker, fonts, dates, speech voice) that today assumes two languages.

## Decision: where server text gets translated

| Option | What | Trade-off |
|---|---|---|
| **A. Extend `Line` to `{ hi, en, kn?, bn?, ta? }`** and translate each template on the server | Smallest change to the contract: the app picks `line[lang] ?? line.en`. About 276 templates to translate once | Server code carries 5 texts per template; wording is fixed at build time |
| B. Send message keys plus parameters, and the app renders from its own tables | Cleanest: all text in one place (the app), easy to review by a native speaker | Large refactor of every reply and receipt; breaks the contract Biswa built on |
| C. Translate at run time with a model | No tables to write | Slow, costs money per reply, can mistranslate money; not acceptable for amounts and names |

**Recommendation: A.** It keeps the contract, needs no app refactor for server text, and the strings can be translated and
reviewed in one table. Money, dates and names are never sent to a translator: they are filled into the translated template
as parameters. The server's template engine already does that for Hindi and English.

## Phases

| # | Work | Who | Size |
|---|---|---|---|
| 1 | **Language plumbing (FE).** Allow `hi en kn bn ta` in `LanguageProvider`; the picker (start screen, account menu, mic chip) lists five rows, each in its own script; `document.documentElement.lang` set; stored in `kk.lang` as today. Fallback chain per string: chosen language, then English, then Hindi | Biswa or Claude | 0.5 day |
| 2 | **Fonts and layout (FE).** Load Noto Sans Kannada, Bengali, Tamil beside Devanagari; line height 1.5 for these scripts; check every button, tab and chip for overflow (Tamil and Kannada words run long: 30 to 50% wider than English) | Biswa | 1 day |
| 3 | **Static strings (FE).** Extend `strings/index.js` to merge `kn`, `bn`, `ta`; add them to every file (222 keys each); a test fails when any language lacks a key that English has | Claude drafts, a native speaker reviews | 1 day plus review |
| 4 | **Server lines (BE).** `Line` gains optional `kn bn ta`; translate the ~276 templates in `reply.ts`, `receipt.ts`, `replyAsk.ts`, `display.ts`, `insights/*`, `shared/strings.ts`, error texts; a test fails when a template has hi and en but lacks one of the three | Claude drafts, native review | 2 days plus review |
| 5 | **Names.** Stop relying on `customer_hi`. Send `name_by_script: { hi?, kn?, bn?, ta? }` when the shop typed or spoke it in that script; otherwise the app shows the name as stored. Never transliterate by machine silently: a wrong name on a bill is worse than Latin letters | Claude | 1 day |
| 6 | **Dates, numbers, units (FE).** Use `Intl.DateTimeFormat` and `Intl.NumberFormat` with `hi-IN`, `en-IN`, `kn-IN`, `bn-IN`, `ta-IN`; keep Latin digits for money everywhere (shop owners read them), and set `numberingSystem: "latn"` so Bengali does not switch to Bengali digits | Biswa or Claude | 0.5 day |
| 7 | **Speaking the reply.** `reply_lang` and the speech voice follow the chosen language where the browser has one (`kn-IN`, `bn-IN`, `ta-IN`); if none, show text only and say so once | Biswa | 0.5 day |
| 8 | **Review and test.** A native speaker per language reads every screen (checklist below); a snapshot test renders each screen in all 5 languages; a Playwright pass screenshots them | W with friends and family | 1 day |

Order: 1, 3 and 4 in parallel (FE and BE do not touch the same files), then 2, 5, 6, 7, then 8. Hindi and English never
regress: they keep working at every step.

## Rules for the translations

- Keep the same key everywhere; only the text differs. `{n}`, `{name}`, `{amount}` stay exactly as written.
- Money is never inside a sentence a translator can change: it is a parameter. `₹1,200`, never "twelve hundred".
- Short words that a shop owner already says in English stay in English in every language: UPI, OTP, GST, MCB, AC, bill.
  Use the word the trade uses, not the textbook one ("bill" stays "bill" in Kannada and Tamil).
- Honorifics follow the language (ji, sahab, anna, dada, ayya), never forced to Hindi.
- Buttons are verbs in the imperative, one or two words; headings are nouns.
- No machine translation shipped unreviewed. A native speaker signs off each language; until then the language is
  labelled "beta" in the picker.

## Review checklist per language (item 8)

1. Language picker shows the language in its own script. 2. Login, OTP, sign-up, team code. 3. Jobs list: tabs, counts,
group headers, filter sheet. 4. Job page: every row, status chips, payment chips, timeline, change log. 5. Voice panel:
heard line, receipt, warnings, refusals, read-back. 6. Summary and Hisaab: labels, months, bars. 7. My Work and passport.
8. Account menu, learned words. 9. Errors: wrong OTP, no network, too fast, not understood. 10. Dates and amounts look right.

## Risks

- **Quality.** The words a shop owner uses differ from textbook translations. Mitigation: native review, English words kept.
- **Width.** Tamil and Kannada overflow narrow chips. Mitigation: item 2, truncation rules, test at 360 px.
- **Contract.** `Line` gains optional keys; old clients ignore them, so nothing breaks. Backend ships first.
- **Names.** Item 5 is a decision, not just code: confirm that showing a name as stored is acceptable.
- **Time.** About 7 working days of work plus native review. For Monday, do items 1, 3 and 4 for the screens the demo
  touches (login, Jobs, job page, voice receipt) and label the other screens "English" until done.

## What can be done now, in parallel

- BE: `Line` type extension and the "no missing language" test (phase 4 scaffolding).
- FE: five-language state, picker, fonts, and the missing-key test (phases 1, 2 and 3 scaffolding).
Say which half to start and I will begin with the scaffolding and the tests that keep Hindi and English intact.
