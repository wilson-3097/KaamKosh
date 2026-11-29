# Localisation: what the new screens need (for Biswa, 29 Nov)

The app now speaks five languages: `hi`, `en`, `kn`, `bn`, `ta` (plan and status: `docs/localisation/localisation-plan.md`). It is on
`main` for the current screens. Your redesign (`redesign/tessera-frontend`) is not on `main` yet, so these rules are what
keeps your new screens working in all five from the first commit. Hindi and English stay exactly as you write them.

## Rules while you build

1. **Never write a list of two languages.** `import { LANGS, LANG_NAMES } from "@/i18n/index.jsx"`. Your three switches
   (`MobileAccountMenu.jsx`, `WebAccountMenu.jsx`, `WebShell.jsx`) each have `const LANGS = ["hi", "en"]`; replace it with the
   import. `LANG_NAMES` is each language in its own script ("हिंदी", "English", "ಕನ್ನಡ", "বাংলা", "தமிழ்"). The two
   `/language` pages (U1, U6) draw `LANGS` too.
2. **Never write `lang === "hi" ? a : b` for words.** Three more languages fall into the `b` side. Use `t(key)`, `pickLine`,
   `pickField`, or a table keyed by language with all five (see `WORDS` in `lib/format.js`).
3. **New words:** add them to your `strings/*.js` as `{ hi, en }`, as now. Kannada, Bengali and Tamil show English until
   someone adds the key to `strings/locales/kn.js`, `bn.js`, `ta.js` (one flat table each). Do not write those three
   yourself unless you read the language; `npm run i18n:report` lists what is missing. No test of ours reads the words of your screens (they use made-up keys), so adding or rewording Hindi and English cannot turn one red.
4. **Keep labels short.** Tamil and Kannada run 30 to 50% wider than English. A tab, chip or button that fits "My work"
   must also fit "என் பணி" and "ನನ್ನ ಕೆಲಸ" at 360 px. Test at 360 px in Tamil before you call a screen done.
5. **Speech.** The mic listens in Hindi or English on every screen (`lang: now === "en" ? "en-IN" : "hi-IN"`): a sentence in
   Kannada, Bengali or Tamil script is not saved yet, because the server cannot match names written in those scripts.
   Say a reply with `speak(text, lineLang(lang, line))` so English text is never read with a Kannada voice (see
   `VoiceProvider.jsx`).
6. **Dates and money.** Money keeps Latin digits in every language. For dates use the helpers in `lib/format.js`; if you add a
   formatter, handle `kn`, `bn`, `ta` (they use `Intl` with `numberingSystem: "latn"`).
7. **Fonts.** Your build bundles fonts with `@fontsource`. Add Noto Sans Kannada, Bengali and Tamil next to Noto Sans
   Devanagari, or the three scripts are drawn with whatever the phone has.
8. **Server lines** arrive as `{ hi, en, kn?, bn?, ta? }`; `pickLine` already picks `line[lang] ?? line.en ?? line.hi`.

## When your branch lands

Nothing here needs a decision from you. On 29 Nov the redesign (tip `ca52cf8`) was merged with `main` in a scratch clone and
adapted; its whole frontend suite passes (28 files, 1,012 tests) and the build works. The result is the branch
`integration/localisation-on-redesign`: take it, or apply the same edits by hand. What it changes in your files:

| File | Edit |
|---|---|
| `features/account/MobileAccountMenu.jsx`, `WebAccountMenu.jsx`, `layouts/WebShell.jsx` | delete `const LANGS = ["hi", "en"]`, import `LANGS` from `@/i18n/index.jsx` (one word added to the existing import) |
| `features/voice/VoiceProvider.jsx` | `say(line, spokenIn)` speaks with `spokenIn ?? now`; `failWith` passes `keyLang(now, key)`, the reply passes `lineLang(now, response.reply)`. The mic line stays `now === "en" ? "en-IN" : "hi-IN"` |
| `speech/speak.js` | `LANG_TAGS` gains `kn-IN`, `bn-IN`, `ta-IN` |
| `lib/format.js` | `WEEKDAYS` and `MONTHS` get kn/bn/ta from `Intl` (Latin digits); dates are day first for every language but English; `Due`, `ago`, jobs and visit phrases have kn/bn/ta wording, so no function throws and none falls to English words, except `monthYear`, which stays Latin ("Nov 2026") in every language but English, as you drew it for Hindi. Before this, `WEEKDAYS[lang][...]` threw on the first kn/bn/ta date. Names are read in UTC, so the device's time zone cannot shift a weekday |
| `index.css` | `--font-sans` names Noto Sans Kannada, Bengali and Tamil; `:lang(kn),:lang(bn),:lang(ta){line-height:1.5}` |
| `i18n/index.jsx`, `strings/index.js`, `strings/locales/*`, `strings/languages.js`, `api/live/*` | the localisation itself (already on `main`) plus the 191 keys of your branch translated into kn/bn/ta |
| Tests | `VoiceProvider.test.jsx` (kn/bn/ta listen in `hi-IN`; speech follows the text's language), `format.test.js` (every format in every language: no throw, no `undefined`, Latin digits) |

Conflicts when you merge `main` yourself resolve to your side except: `features/start/LanguagePage.jsx`, `MobileLanguage.jsx`,
`WebLanguage.jsx` (main draws five buttons; yours are placeholders: draw `LANGS` with `LANG_NAMES`),
`features/account/AccountBody.jsx` and `AccountControls.test.jsx` (you deleted the file; delete the test too),
`VoiceProvider.jsx` and its test (above), `index.css` (above), `lib/format.test.js` (both of us added tests at the end),
`features/start/SignupOtpPage.jsx` and `start.test.jsx` (not localisation: the sign-up OTP no longer arrives in the reply).

Checked in the browser at 360 px with the mock API: the mobile shell, the mic dock and the account menu in Tamil and Kannada,
the typing panel in Bengali; the five-way language switch fits and changes language live. **Not seen:** the reply cards, the web
shell and web menu. Your jobs, login and language pages are
still placeholders, so they were not drawn. **Still to check when they exist:** every chip, tab and button in Tamil and Kannada
at 360 px.

**Fonts.** The three families are named, not bundled: a phone without them draws the script with its own font, as Devanagari
was before you bundled it. Bundling `@fontsource/noto-sans-kannada|bengali|tamil` (400/500/600) adds roughly 150 to 300 KiB to
the PWA precache (now 959 KiB); that is your call.
