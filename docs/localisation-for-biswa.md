# Localisation: what the new screens need (for Biswa, 29 Nov)

The app now speaks five languages: `hi`, `en`, `kn`, `bn`, `ta` (plan and status: `docs/localisation-plan.md`). It is on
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

A trial merge of your branch with the localisation (29 Nov) conflicted only where both of us edit one file; nothing in
`strings/` conflicts any more. The files to resolve to your side, then apply rules 1, 5 and 7 to:

| File | Why |
|---|---|
| `features/start/LanguagePage.jsx` (switch), `features/start/mobile/MobileLanguage.jsx`, `web/WebLanguage.jsx` | main draws five buttons; yours are placeholders |
| `features/account/AccountBody.jsx` (you deleted it), `AccountControls.test.jsx` | main's five-way switch and its test; yours are the three menus above. Delete the test with the file |
| `features/voice/VoiceProvider.jsx` and its test | main speaks each text in its own language (`lineLang`, `keyLang`) |
| `index.css` | main names the three font families and sets a taller line height for them |
| `lib/format.test.js` | both of us added tests at the end |
| `features/start/SignupOtpPage.jsx`, `start.test.jsx` | not localisation: the sign-up OTP no longer arrives in the reply |

The exact edits are prepared in a follow-up so the merge is mechanical.
