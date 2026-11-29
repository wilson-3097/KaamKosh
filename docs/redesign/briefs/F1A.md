# F1A: stylesheet, tokens, fonts, Icon, both-platform kit parts, lib helpers, formatters, base strings, kit gallery shell

Paths used everywhere below (write them out in full in every command):

- `REPO` = `<repo>`
- `FE` = `<repo>/frontend`
- `SRC` = `<repo>/frontend/src`
- `SP` = `<scratch>`
- `T` = `$SP/tools`
- Your scratch folder: `$SP/tmp/F1A/` (create it; put every capture, script and note there and nowhere else).

The canvas is served at `http://localhost:4310`, the app's Vite dev server (live API behind `/api`) at `http://localhost:5173`. Both are already running. Never start, stop or restart a server. The dev server reloads by itself when you save a file.

Another engineer (step F3) works at the same time as you on `src/api/**` and `src/data/**`. Never open, edit, format or revert those files, and never run a command that rewrites files you do not own (no `biome check --write .`, no `git checkout .`, no `git stash`).

---

## 1. Goal

Lay the foundation every later screen is built on: the one stylesheet `src/index.css` (Tessera tokens, the `kk-` state classes, no CSS reset), the three self-hosted fonts under the exact family names the artboards write, the `Icon` component with the canvas's 40 icons, the tone tables, the five parts both platforms share (`VisuallyHidden`, `Avatar`, `Modal`, `Popover`, `useKeyboardInset`), the new formatters of `src/lib/format.js`, two small lib helpers, the shared strings file `src/strings/base.js`, the brand-mark app icons, and the DEV-only kit gallery at `/dev/kit` with empty sections that steps F1M and F1W fill. The old UI must still build and every old test must still pass when you finish (the old look is deleted only in step F2).

This step reproduces no app screen. It proves its work on these artboards, all opened through the kit gallery (no login is needed for any of them; the gallery is a public DEV-only address):

| Artboard (en and hi) | Address in the app | State | Login |
|---|---|---|---|
| `en-login.dc.html`, `hi-login.dc.html` | `http://localhost:5173/dev/kit?proof=en-login`, `...?proof=hi-login` | the artboard's generated JSX rendered alone (font proof) | none |
| `en-empty-jobs.dc.html`, `hi-empty-jobs.dc.html` | `...?proof=en-empty-jobs`, `...?proof=hi-empty-jobs` | same (proves Instrument Serif 32/36, Devanagari, icons) | none |
| `en-web-login.dc.html`, `hi-web-login.dc.html` | `...?proof=en-web-login`, `...?proof=hi-web-login` | same (proves Instrument Serif 64/62 with italic, web 13 to 17px text) | none |
| Avatar sizes of `en-imran-jobs`, `en-imran-menu`, `en-web-imran-menu`, `en-web-imran-jobs`, `en-web-raju-job141`, `en-web-meena-home` | `http://localhost:5173/dev/kit?only=shared` | gallery specimens with `title="spec:avatar-*"` | none |

---

## 2. Before you start

### 2.1 Read these, in this order (and nothing else unless a step below sends you there)

1. `$T/README.md` (whole file, 40 lines): how `artboard.mjs` and `fidelity.mjs` are used.
2. `$SP/specs/ARCHITECTURE.md` section 1 (lines 15 to 252): the styling rules. Section 1.4 about fonts is OVERRIDDEN by this brief (fonts come from npm packages; see step 3). Everything else there is what this brief implements.
3. `$SP/specs/ARCHITECTURE.md` section 2 intro, 2.1, 2.2, 2.3 (lines 255 to 309): the kit rules and the both-platform parts.
4. `$SP/specs/ARCHITECTURE.md` section 7 (lines 712 to 769): strings mechanism and the formatter table you implement.
5. `$SP/specs/frontend-map.md` section 4 (lines 420 to 452: the i18n mechanism you must not change) and section 6 (lines 479 to 528: what `npm run check` runs and which tests exist).
6. These files of the current app, read in full, because you port logic from them or must not break them: `SRC/main.jsx`, `SRC/index.css`, `SRC/routes.jsx`, `SRC/lib/format.js`, `SRC/lib/format.test.js`, `SRC/lib/storage.js`, `SRC/lib/utils.js`, `SRC/i18n/index.jsx`, `SRC/strings/index.js`, `SRC/components/kk/Sheet.jsx` (the `Sheet` and `Popup` logic that `Modal` and `Popover` carry over), `SRC/features/job/NameEditor.jsx` lines 12 to 29 (`useKeyboardInset`), `FE/package.json`, `FE/index.html`, `FE/vite.config.js`.

### 2.2 Confirm the starting state (stop if any check fails)

Run each command; the expected result is given. If a result differs, STOP: do not create, reset or repair anything; report the command and its output in the hand-over (section 11) under "Not done".

```bash
cd <repo>
git rev-parse --short HEAD
# expected: ed608ab  (a later commit is fine only if `git log --oneline ed608ab..HEAD -- frontend/src/components frontend/src/index.css frontend/src/lib frontend/src/strings frontend/src/main.jsx frontend/src/routes.jsx frontend/package.json frontend/index.html frontend/vite.config.js frontend/public` prints nothing)

git status --porcelain -- frontend/package.json frontend/index.html frontend/vite.config.js frontend/public frontend/src/index.css frontend/src/main.jsx frontend/src/routes.jsx frontend/src/lib frontend/src/strings frontend/src/components/ts frontend/src/features/dev
# expected: no output at all. Any line means an earlier attempt at this step left changes in files
# you own: STOP and report the full output. Do not revert them yourself.

ls <repo>/frontend/src/components
# expected: kk     (no "ts" folder yet)

ls <scratch>/tools/out
# expected: icon-registry.json  iconNodes.js  tokens.css

curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4310/en-login.dc.html
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5173/
# expected: 200 and 200
```

### 2.3 Commands to run first

```bash
mkdir -p <scratch>/tmp/F1A
cd <scratch>/tmp/F1A
T=<scratch>/tools
for b in en-login hi-login en-empty-jobs hi-empty-jobs en-web-login hi-web-login en-imran-jobs en-imran-menu en-imran-chat en-web-imran-menu en-web-imran-jobs en-web-raju-job141 en-web-meena-home; do
  node $T/artboard.mjs jsx $b.dc.html > $b.jsx
done
for n in login empty-jobs web-login imran-jobs raju-jobs web-raju-jobs meena-job137 imran-hisaab network; do
  node $T/artboard.mjs texts $n > texts-$n.txt
done

# Baseline of the frontend tests BEFORE you change anything. Write both numbers in the hand-over.
cd <repo>
npm test -w frontend 2>&1 | tail -6 | tee <scratch>/tmp/F1A/baseline.txt
# At commit ed608ab this is "Test Files 22 passed (22)" and "Tests 526 passed (526)". F3 may add
# files while you work; what matters is that every test file listed in section 8.3 passes at the end.
```

### 2.4 What this step relies on (all exist at ed608ab; confirm with the command)

| Needed | Where | Check |
|---|---|---|
| `initial(name)` | `SRC/lib/format.js` | `grep -n "export function initial" SRC/lib/format.js` |
| `money(amount)`, `istDay`, `dayDiff`, private `istParts`, `WEEKDAYS`, `MONTHS`, `WORDS` | `SRC/lib/format.js` | `grep -n "^const WEEKDAYS\|^const MONTHS\|^const WORDS\|^function istParts\|export function money\|export function dayDiff" SRC/lib/format.js` (6 lines) |
| `readStored`, `writeStored` | `SRC/lib/storage.js` | `grep -c "export function" SRC/lib/storage.js` gives 2 |
| `useLang()` | `SRC/i18n/index.jsx` | `grep -n "export function useLang" SRC/i18n/index.jsx` |
| Radix Dialog | package `radix-ui` | `grep '"radix-ui"' FE/package.json` |
| `useSearchParams` | package `react-router-dom` 7 | `grep '"react-router-dom"' FE/package.json` |
| `clsx` | package `clsx` | `grep '"clsx"' FE/package.json` |
| Generated icon data | `$T/out/iconNodes.js` (40 names) | `grep -c '^  "' $T/out/iconNodes.js` gives 40 |
| Generated tokens | `$T/out/tokens.css` | first line starts with `/* Tessera tokens` |

If any check fails, stop and report (section 11).

---

## 3. Files you own

| Path | Action | Content |
|---|---|---|
| `FE/package.json` | edit (only through the npm commands of step 1) | adds `@fontsource-variable/inter`, `@fontsource/noto-sans-devanagari`, `@fontsource/instrument-serif`; removes `class-variance-authority`, `tw-animate-css`, `tailwind-merge` |
| `REPO/package-lock.json` | rewritten by npm in step 1 | never edit by hand |
| `FE/index.html` | edit one line | `<meta name="theme-color" content="#101010" />` |
| `FE/vite.config.js` | edit two values | manifest `background_color` and `theme_color` `#101010` |
| `FE/public/favicon.svg` | rewrite | the brand mark (teal rounded square, white mic) |
| `FE/public/favicon-48.png`, `FE/public/icon-192.png`, `FE/public/icon-512.png`, `FE/public/apple-touch-icon.png` | regenerate | PNGs of the brand mark drawn by the script of step 12 |
| `SRC/index.css` | rewrite | the whole file of step 2 |
| `SRC/main.jsx` | edit | imports the Noto Sans Devanagari and Instrument Serif stylesheets (step 3) |
| `SRC/routes.jsx` | edit (two places only) | the DEV-only `/dev/kit` route (step 10) |
| `SRC/lib/utils.js` | rewrite | `cn()` becomes plain `clsx` |
| `SRC/lib/format.js` | append (existing code untouched) | 17 new formatters (step 7) |
| `SRC/lib/format.test.js` | append (existing cases untouched) | one new `describe` block (step 7) |
| `SRC/lib/device.js` | create | `rememberMobile`, `forgetMobile`, `rememberedMobile` |
| `SRC/lib/device.test.js` | create | its tests |
| `SRC/lib/download.js` | create | `saveBlob` |
| `SRC/lib/download.test.js` | create | its test |
| `SRC/lib/labels.js` | create | `WORK_TYPE_IDS`, `workTypeKey` (tested in `SRC/strings/base.test.js`) |
| `SRC/strings/base.js` | create | the shared words (section 7) |
| `SRC/strings/base.test.js` | create | its tests |
| `SRC/components/ts/iconNodes.js` | create (copy) | byte-for-byte copy of `$T/out/iconNodes.js` |
| `SRC/components/ts/Icon.jsx` | create | `Icon`, `ICON_NAMES` |
| `SRC/components/ts/tokens.js` | create | `FONT`, `SERIF`, `SCRIM`, `SCRIM_WEB`, `PANEL_GRADIENT`, `TONE`, `TONE_DARK`, `TONES` |
| `SRC/components/ts/VisuallyHidden.jsx` | create | `VisuallyHidden` |
| `SRC/components/ts/Avatar.jsx` | create | `Avatar` |
| `SRC/components/ts/Modal.jsx` | create | `Modal` |
| `SRC/components/ts/Popover.jsx` | create | `Popover` |
| `SRC/components/ts/useKeyboardInset.js` | create | `useKeyboardInset` |
| `SRC/components/ts/index.js` | create | barrel of the both-platform kit |
| `SRC/components/ts/kit.test.jsx` | create | tests of everything in `components/ts/` that this step creates |
| `SRC/features/dev/kit/KitGallery.jsx` | create | the gallery page (default export) |
| `SRC/features/dev/kit/frame.jsx` | create | `KitSection`, `SpecimenRow`, `Specimen` |
| `SRC/features/dev/kit/SharedSection.jsx` | create | specimens of this step |
| `SRC/features/dev/kit/MobileSection.jsx` | create (placeholder) | replaced by step F1M |
| `SRC/features/dev/kit/WebSection.jsx` | create (placeholder) | replaced by step F1W |
| `SRC/features/dev/kit/proof/index.js` and the six `Proof*.jsx` files | generate (step 9 script) | the font-proof boards |
| `$SP/tmp/F1A/make-proofs.mjs`, `$SP/tmp/F1A/brand-icons.mjs` | create (scratch, not in the repo) | the two scripts given in steps 9 and 12 |

You touch no other file.

Read-only neighbours you will be tempted to edit, and must not: `SRC/strings/common.js` and every other old strings file (an old key with the same name as a `base.js` key keeps winning until F2 deletes the old file: that is expected), `SRC/components/kk/**` (old parts, deleted in F2), `SRC/layouts/**` (F2), `SRC/i18n/index.jsx`, `SRC/strings/index.js`, `SRC/lib/storage.js`, `SRC/lib/ids.js`, `SRC/api/**` and `SRC/data/**` (F3, being edited right now), `REPO/biome.json`, `REPO/package.json`, `$T/**` (generated tools output: copy from it, never edit it), the `lucide-react` dependency (the old UI still imports it; F2 removes it).

---

## 4. Contracts you consume

This step calls no API, no seam call and no hook of `src/data/` (those are step F3's). It uses only:

| What | Import | Signature and behaviour |
|---|---|---|
| `initial` | `import { initial } from "@/lib/format.js";` | `initial(name: string \| null) => string`: the first Devanagari syllable (`"राजू"` -> `"रा"`, `"मीना"` -> `"मी"`) or the first Latin letter upper-cased (`"raju"` -> `"R"`); `""` for an empty or null name |
| `money` | same module (you call it inside `moneyJobs`) | `money(amount: number) => string`: `"₹1,450"`, western thousands commas (`money(125000)` is `"₹125,000"`, pinned by the old test: never change it) |
| `istParts` (private, same file) | used by the code you append to `format.js` | `istParts(value: string \| Date) => Date` whose UTC fields read as India time; a `"YYYY-MM-DD"` string is that day at 00:00 |
| `dayDiff` | same file | `dayDiff(value, now = new Date()) => number`: whole India calendar days from `now` to `value` (yesterday -1, tomorrow 1) |
| `WEEKDAYS`, `MONTHS`, `WORDS` (private consts, same file) | same file | `WEEKDAYS.en` `["Sun","Mon",…,"Sat"]`, `WEEKDAYS.hi` `["रवि","सोम","मंगल","बुध","गुरु","शुक्र","शनि"]`; `MONTHS.en` `["Jan",…,"Dec"]` (short), `MONTHS.hi` `["जनवरी",…,"दिसंबर"]` (long); `WORDS.en` `{ today: "Today", yesterday: "Yesterday", tomorrow: "Tomorrow" }`, `WORDS.hi` `{ today: "आज", yesterday: "कल", tomorrow: "कल" }` |
| `readStored`, `writeStored` | `import { readStored, writeStored } from "./storage.js";` (inside `src/lib/`) | `readStored(key, fallback = null)` parses JSON from localStorage, never throws; `writeStored(key, value)` stores JSON, `null`/`undefined` removes the key |
| `useLang` | `import { useLang } from "@/i18n/index.jsx";` | `useLang() => { lang: "hi" \| "en", chosen: boolean, setLang(code) }`; `setLang` writes `localStorage["kk.lang"]` and re-renders every `t()` |
| i18n glob | `SRC/strings/index.js` (read-only) | every `SRC/strings/*.js` except `index.js` and `*.test.js` is merged into `STRINGS` in file-name order (a later file wins a key). Adding `base.js` is enough to register it |
| `translate` lookup rule | `SRC/i18n/index.jsx` (read-only) | `t(key, vars)` = `STRINGS[lang][key] ?? STRINGS.hi[key] ?? key`, then each `{name}` is replaced from `vars`. There is no plural engine |
| Radix Dialog | `import { Dialog } from "radix-ui";` | `Dialog.Root({ open, onOpenChange })`, `Dialog.Portal({ container })`, `Dialog.Overlay` (the scrim; rendered only for a modal dialog), `Dialog.Content({ onPointerDownOutside, "aria-describedby", ...})` (focus trap, Escape and outside press call `onOpenChange(false)` unless the handler calls `event.preventDefault()`), `Dialog.Title({ asChild })` |
| `useSearchParams` | `import { useSearchParams } from "react-router-dom";` | `[params] = useSearchParams()`; `params.get("only")` |
| `clsx` | `import { clsx } from "clsx";` | joins class names |
| Generated JSX | `node $T/artboard.mjs jsx <file>` | prints an artboard as React JSX: verbatim style objects, `var(--token)` colours, `<Icon name size stroke strokeWidth />` for every SVG |
| Generated data | `$T/out/iconNodes.js`, `$T/out/tokens.css` | the 40 icons as `export const ICON_NODES = { name: [[tag, attrs], …] }`; the token stylesheet |

---

## 5. Contracts you provide

Later briefs (F1M, F1W, F2, F4 and the eleven units) are written against this section word for word. Implement it exactly: same file, same export name, same prop names, same defaults, same values.

### 5.1 `src/index.css` (global; nothing imports it except `src/main.jsx`)

- No reset: Tailwind is loaded as `tailwindcss/theme.css` + `tailwindcss/utilities.css` only (no preflight). Every element keeps the browser's default box model and default `line-height: normal`.
- Every token of `$T/out/tokens.css` is a CSS custom property on `:root` (complete list in step 2): `--surface-page`, `--surface`, `--surface-subtle`, `--surface-hover`, `--shell`, `--shell-raised`, `--shell-overlay`, `--shell-high`, `--shell-line`, `--line`, `--line-strong`, `--ink`, `--ink-muted`, `--ink-subtle`, `--ink-display`, `--on-shell`, `--on-shell-muted`, `--primary`, `--primary-hover`, `--primary-pressed`, `--on-primary`, `--primary-soft`, `--primary-text`, `--focus`, the `--data-*`, `--heat-*`, `--success-*`, `--warning-*`, `--info-*`, `--danger-*`, `--trend-*`, `--fill-rest`, `--tint-*` families, `--primary-line`, `--primary-mid`, `--primary-light`, `--primary-pale`, `--primary-tint`, `--primary-mist`, `--primary-dark-soft`, `--primary-dark-line`, `--primary-dark-text`, `--link`, `--link-hover`, every `*-dark` value, `--space-*`, `--radius-*`, `--control-sm`, `--control-md`, `--table-head`, `--table-row`, `--nav-height`, `--icon-sm`, `--icon-md`, `--shadow-xs`, `--shadow-sm`, `--shadow-md`, `--shadow-primary`, `--font-sans`, `--font-display`, `--text-*`.
- Font families available: `"Inter"` (weights 100 to 900, variable; the artboards use 400, 500, 600), `"Noto Sans Devanagari"` (400, 500, 600), `"Instrument Serif"` (400 normal and 400 italic).
- Element rules: `body { margin: 0; background: var(--shell); font-family: var(--font-sans); color: var(--ink); overscroll-behavior-y: none }`; `a { color: #0c615a }`, `a:hover { color: #0a4f49 }`; `textarea::placeholder, input::placeholder { color: #707070 }`; `.dk::placeholder { color: #a6a6a6 }`; global `:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px }`; `button, a, [role="button"] { touch-action: manipulation }`; `html` text-size-adjust 100% and no tap highlight.
- The complete list of classes (no unit adds another; a missing one is reported per ARCHITECTURE.md 8.4):

| Class | What it does | Who puts it where |
|---|---|---|
| `dk` | dark-input placeholder colour `#a6a6a6` (the artboards' own class) | on an `<input>` on the dark panel (as drawn: `className="dk"`) |
| `kk-btn-reset` | `appearance: none; background: none; border: 0; padding: 0; margin: 0; font: inherit; color: inherit; text-align: inherit; cursor: pointer` | on a `<button>` that replaces a drawn `<a>` or `<div>`; the inline style still wins for every property it sets |
| `kk-field` | focus ring around a label-shell (`:focus-within`), none on the inner input | on a `<label>` shell whose input has `border: 0` |
| `kk-hover-primary` | hover (only on a hover-capable pointer) and `:active`: background and border colour `var(--primary-hover)` / `var(--primary-pressed)` | primary buttons, mic, stop |
| `kk-hover-surface` | hover and `:active`: background `var(--surface-hover)` | secondary and ghost buttons, light rows, pills on white |
| `kk-hover-dark` | hover and `:active`: background `var(--shell-high)` | dark panel buttons, dark rows, nav pills, dark chips |
| `kk-disabled` | `opacity: 0.5; cursor: not-allowed` (also applied to every `button:disabled` and to `[aria-disabled="true"].kk-can-disable`); the three hover classes never react on a disabled control | a disabled or busy control that is not a real disabled `<button>` |
| `kk-can-disable` | lets `aria-disabled="true"` dim the element | links (`<a>`/`Link`) that can be disabled |
| `kk-scroll` | `overflow-y: auto` (beats an inline `overflow: hidden`), touch scrolling, contained overscroll, hidden scrollbar, direct children `flex-shrink: 0` | the phone sheet body, a tall bottom sheet |
| `kk-safe-top` | `padding-top: calc(var(--pt) + env(safe-area-inset-top))` | phone headers; the element sets `--pt` inline to its drawn top padding: `style={{ ...STYLE, "--pt": "14px" }}` |
| `kk-safe-bottom` | `padding-bottom: max(var(--pb), env(safe-area-inset-bottom))` | dock, bottom sheet, chat composer; the element sets `--pb` inline (`"20px"`, `"24px"`, `"28px"`) |
| `kk-sheet-up` | slides in from below, 200 ms ease-out | bottom sheet |
| `kk-fade-in` | fades in, 200 ms ease-out | scrim, web dialog, popovers (`Modal`'s scrim and `Popover` carry it already) |
| `kk-dot`, `kk-dot-2`, `kk-dot-3` | opacity 1 -> 0.35 -> 1 over 1.2 s, forever; `-2` and `-3` start 0.2 s and 0.4 s later | the three "Saving" dots: `className="kk-dot"`, `"kk-dot kk-dot-2"`, `"kk-dot kk-dot-3"` |
| `kk-rec` | blinks opacity 1 / 0.35 once a second | the recording dot |
| `kk-bar` | `transition: height 70ms linear` | web level bars |
| `kk-progress` | `transition: width 1s linear` | the listening progress fill |
| `html[data-still]` (attribute, not a class) and `prefers-reduced-motion: reduce` | every animation and transition off | set by the fidelity captures (`--do "eval:document.documentElement.dataset.still=1"`) |

### 5.2 `src/components/ts/tokens.js`

```js
export const FONT = "Inter, 'Noto Sans Devanagari', system-ui, sans-serif";       // every artboard root
export const SERIF = "'Instrument Serif', 'Iowan Old Style', Georgia, serif";      // empty states, auth hero, passport name
export const SCRIM = "rgba(16,16,16,0.5)";                                         // phone scrim
export const SCRIM_WEB = "rgba(16,16,16,0.55)";                                    // web scrim
export const PANEL_GRADIENT = "linear-gradient(180deg, var(--shell-raised), var(--shell-high))";
export const TONE = { success, info, warning, danger, primary, neutral };          // each { soft, line, text }, light values
export const TONE_DARK = { success, info, warning, danger, primary, neutral };     // each { soft, line, text }, dark values
export const TONES = ["success", "info", "warning", "danger", "primary", "neutral"];
```

`TONE` values: success `var(--success-soft)` / `var(--success-line)` / `var(--success-text)`; info `--info-*`; warning `--warning-*`; danger `--danger-*`; primary `var(--primary-soft)` / `var(--primary-line)` / `var(--primary-text)`; neutral `var(--surface-subtle)` / `var(--line)` / `var(--ink-muted)`. `TONE_DARK` values: success `var(--success-soft-dark)` / `var(--success-line-dark)` / `var(--success-text-dark)`; info, warning, danger the same pattern; primary `var(--primary-dark-soft)` / `var(--primary-dark-line)` / `var(--primary-dark-text)`; neutral `var(--shell-overlay)` / `var(--shell-line)` / `#d4d4d4`. A part that takes `tone` writes `data-tone={tone}` on its root.

### 5.3 `src/components/ts/Icon.jsx` and `iconNodes.js`

```js
import { ICON_NAMES, Icon } from "@/components/ts/Icon.jsx";
import { ICON_NODES } from "@/components/ts/iconNodes.js";
```

- `ICON_NODES`: `{ [name]: [[tag, attrs], …] }`, a byte-for-byte copy of `$T/out/iconNodes.js`.
- `ICON_NAMES`: `string[]`, the 40 names in the file's order: `calendar, car, chart-column, check, chevron-left, chevron-right, circle-help, clock, hash, history, indian-rupee, keyboard, languages, link, list, lock, log-out, message-circle, mic, mic-off, package, pencil, plus, rotate-ccw, search, send, shield-check, square, store, triangle-alert, undo-2, user, user-check, users, volume-2, wallet, wifi-off, wrench, x, zap`.
- `Icon({ name, size = 24, stroke = "currentColor", strokeWidth = 2, fill = "none", style })` renders `<svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-icon={name} style={{ flex: "none", ...style }}>` with the name's paths. `size` and `strokeWidth` are numbers exactly as `artboard.mjs jsx` prints them (`size={18} strokeWidth={1.75}`); `stroke` is the printed string (`"var(--ink-muted)"`, `"#ffffff"`). An unknown `name` renders `null` and calls `console.error` in DEV. Never wrap it to add a title: an icon-only control gets `aria-label` on the control.

### 5.4 `src/components/ts/VisuallyHidden.jsx`

`VisuallyHidden({ as = "span", children, ...rest })`: renders `<as style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }} {...rest}>` (the artboards' one hidden-text string). `rest` carries `id`, `ref` and the like. Use it for every hidden label the artboards draw ("Question", "Search customer or work", "Sentence", "Month").

### 5.5 `src/components/ts/Avatar.jsx`

`Avatar({ name, size = 48, as = "span", ...rest })`. The letter is `initial(name)`.

| Call | Element | Verbatim style (from) |
|---|---|---|
| `<Avatar name size={48} />` | `<span aria-hidden="true" data-size="48">` | `display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background: var(--primary-soft); font-size: 18px; font-weight: 600` (en-imran-menu identity row; no colour: it inherits) |
| `<Avatar name size={40} />` | span, `data-size="40"` | `… width: 40px; height: 40px; flex: none; border-radius: 999px; background: var(--primary-soft); color: var(--ink); font-size: 19px; font-weight: 600` (en-web-imran-menu) |
| `<Avatar name size={36} />` | span, `data-size="36"` | as 40 with `36px`, `font-size: 17px` (web account pill, web timeline) |
| `<Avatar name size={32} />` | span, `data-size="32"` | as 40 with `32px`, `font-size: 15px` (web Confirmed card) |
| `<Avatar name size={28} />` | span, `data-size="28"` | as 40 with `28px`, `font-size: 13px` (web tables, board cards, team rows) |
| `<Avatar name as="button" aria-label={t("shell.accountMenu")} onClick={…} />` | `<button type="button" className="kk-btn-reset" data-size="48">` (not aria-hidden; `size` is ignored) | `display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background: var(--primary-soft); color: var(--ink); border: 0; font-family: inherit; font-size: 18px; font-weight: 600; text-decoration: none; cursor: pointer` (phone header account button, every phone shell artboard) |

Any other prop (`title`, `aria-expanded`, `aria-haspopup`, `ref`) goes on the element. An unknown `size` draws the 48 span.

### 5.6 `src/components/ts/Modal.jsx`

```jsx
<Modal
  open={bool}                 // required
  onClose={() => {}}          // required: Escape always calls it; a scrim press calls it when scrimTap is "close"
  host={element | null}       // default null: portal into document.body; the phone shell passes its column element
  label="Sheet name"          // required: the dialog's accessible name (a hidden Dialog.Title)
  labelledBy="heading-id"     // optional: aria-labelledby on the layer instead (the hidden title stays)
  scrim={styleObject}         // optional: the scrim element's style; no scrim element without it
  scrimTap="close"            // "close" (default) | "none"
  style={styleObject}         // the layer itself: the sheet or the dialog box, verbatim from its artboard
  className="kk-sheet-up …"   // classes of the layer
  {...rest}                   // any other prop goes on the layer (data-*, onOpenAutoFocus, onEscapeKeyDown)
>
  {children}
</Modal>
```

Behaviour: a Radix modal Dialog. Focus moves into the layer on open (first focusable element; pass Radix's `onOpenAutoFocus` through `rest` to change that), stays trapped inside, and returns to the element that had it when the dialog closes. The scrim is a `Dialog.Overlay` with `data-part="scrim"` and `className="kk-fade-in"`. The layer has `role="dialog"`. Nothing renders while `open` is false. It has no look of its own: `MBottomSheet` (F1M) and the web dialogs supply `scrim` and `style`.

### 5.7 `src/components/ts/Popover.jsx`

```jsx
<Popover
  open={bool}              // required; renders nothing while false
  onClose={() => {}}       // required: Escape, or a pointer press outside both the layer and the anchor
  anchorRef={ref}          // required: the button that opens it (a press on it does NOT call onClose; the button toggles)
  focusKey={anything}      // optional: when it changes while open, focus moves in again
  style={styleObject}      // the layer's box, e.g. { position: "absolute", top: "60px", right: "20px", … }
  {...rest}                // role="menu", aria-label, id: go on the layer
>
  {children}
</Popover>
```

Renders `<div tabIndex={-1} data-part="popover" className="kk-fade-in" style={style} {...rest}>`. Focus rules: on open (and on a new `focusKey`) focus goes to the first element inside matching `[role^="menuitem"]` that is not disabled, else to the last enabled `<button>` inside, else to the layer; it does not move if focus is already inside or if an `input`, `textarea`, `select` or `contenteditable` outside has it. When the layer closes, focus goes to `anchorRef.current` if it would otherwise fall to `<body>`. No scrim, no portal, no positioning of its own.

### 5.8 `src/components/ts/useKeyboardInset.js`

`useKeyboardInset() => number`: pixels of the layout viewport covered by the on-screen keyboard, `max(0, round(innerHeight - visualViewport.height - visualViewport.offsetTop))`, updated on `visualViewport` resize and scroll; `0` when `visualViewport` is missing.

### 5.9 `src/components/ts/index.js` (barrel)

```js
import { Avatar, FONT, ICON_NAMES, ICON_NODES, Icon, Modal, PANEL_GRADIENT, Popover, SCRIM, SCRIM_WEB, SERIF, TONE, TONE_DARK, TONES, VisuallyHidden, useKeyboardInset } from "@/components/ts";
```

Kit files import each other by file path (`./Icon.jsx`, `../Icon.jsx`, `../tokens.js`), never through a barrel. Pages may import either way. `src/components/ts/m/index.js` and `src/components/ts/w/index.js` are created by F1M and F1W; this barrel does not re-export them.

### 5.10 `src/lib/format.js` additions (all India time; existing exports unchanged)

Every `lang` is `"hi"` or `"en"`. `value`, `from`, `to`, `due` accept an ISO timestamp, a `"YYYY-MM-DD"` day or a `Date`; `monthYear` and `chartMonth` also accept `"YYYY-MM"`. `now` defaults to `new Date()`.

| Function | English | Hindi |
|---|---|---|
| `clock24(value)` | `"11:40"`, `"09:15"`, `"18:05"` (24 h, two-digit hour) | same |
| `weekdayDate(lang, value)` | `"Sat, Nov 28"` | `"शनि, 28 नवंबर"` |
| `dayHeader(lang, value, now)` | `"Today · Sat, Nov 28"`, `"Yesterday · Fri, Nov 27"`, else `"Wed, Nov 25"` | `"आज · शनि, 28 नवंबर"`, `"कल · शुक्र, 27 नवंबर"`, else `"बुध, 25 नवंबर"` |
| `monthDay(lang, value, { short = false } = {})` | `"Nov 27"` (short: same) | `"27 नवंबर"`; short `"27 नवं"`, `"12 अग"`, `"3 मार्च"` |
| `dateTime(lang, value, { comma = false } = {})` | `"Sat, Nov 28 · 11:40"`; comma `"Sat, Nov 28, 11:40"` (solo job page) | `"शनि, 28 नवंबर · 11:40"`; comma `"शनि, 28 नवंबर, 11:40"` |
| `whenShort(lang, value, now)` | today `"10:05"`; within 6 days `"Sat 18:05"`; else `"Nov 20 16:05"` | `"शनि 18:05"`; else `"20 नवंबर 16:05"` |
| `monthYear(lang, value, { long = false, short = false } = {})` | `"Aug 2026"`; long `"November 2026"` | `"जून 2026"`; short `"नवं 2026"` (long: same as plain) |
| `rangeLabel(lang, from, to, { year = true } = {})` | `"Nov 1 – 28, 2026"`; `"Jun 1 – Nov 28, 2026"`; across years `"Dec 20, 2025 – Jan 5, 2026"` (always with years); one day `"Nov 28, 2026"`; `year: false` `"Oct 1 – 31"`, `"Jun 1 – Nov 28"` | `"1 – 28 नवंबर 2026"`; `"1 जून – 28 नवंबर 2026"`; `"20 दिसंबर 2025 – 5 जनवरी 2026"`; `year: false` `"1 जून – 28 नवंबर"`. The dash is `" – "` (U+2013 with spaces) |
| `chartMonth(lang, "YYYY-MM", width = "long")` | `"Jun"` (both widths) | `"long"`: `"जून"`, `"सितंबर"`; `"short"`: `जन, फ़र, मार्च, अप्रैल, मई, जून, जुलाई, अगस्त, सितं, अक्टू, नवं, दिसं` |
| `dueText(lang, due, now, { phrase = false, short = false } = {})` | today `"Today"`, tomorrow `"Tomorrow"`, 2 to 6 days ahead the weekday `"Mon"`, anything else (past days too) `"Nov 26"`; `phrase: true` `"Due today"`, `"Due tomorrow"`, `"Due Mon"`, `"Due Nov 26"`; `phrase: "lower"` `"due today"`, `"due Nov 26"`; no `due` gives `""` | `"आज"`, `"कल"`, `"सोम"`, `"26 नवंबर"` (`short`: `"26 नवं"`); phrase (true or "lower") `"आज तक"`, `"कल तक"`, `"सोम तक"`, `"26 नवंबर तक"` (`short`: `"26 नवं तक"`) |
| `ago(lang, value, now)` | under a minute `"just now"`; `"2 min ago"`; `"1 hr ago"`, `"3 hr ago"`; `"1 day ago"`, `"2 days ago"` | `"अभी"`; `"2 मिनट पहले"`; `"1 घंटा पहले"`, `"3 घंटे पहले"`; `"2 दिन पहले"` |
| `jobsCount(lang, n)` | `"1 job"`, `"2 jobs"` | `"2 job"` (always `"{n} job"`) |
| `moneyJobs(lang, amount, n)` | `"₹1,450 · 2 jobs"` | `"₹1,450 · 2 job"` |
| `visitOrdinal(lang, n)` | `"1st visit"`, `"2nd visit"`, `"3rd visit"`, `"11th visit"`, `"22nd visit"` | `"पहली visit"`, `"दूसरी visit"`, `"तीसरी visit"`, `"चौथी visit"`, then `"5वीं visit"` |
| `groupMobile(digits)` | `"90000 00001"` (first five, a space, the rest; five or fewer digits unchanged) | same |
| `phoneLabel(mobile)` | `"+91 90000 00001"` from `"9000000001"` or `"+919000000001"`; `""` for null or empty | same |
| `plateLabel(last4)` | `"···· 1234"` (four U+00B7 and a space); `""` for null | same |

Unchanged and still exported: `money`, `istDay`, `dayDiff`, `dateLabel`, `shortDate`, `monthLabel` (`"November"` / `"नवंबर"`, use it for a month's name alone), `dayLabel`, `dueLabel`, `timeLabel`, `countdown`, `initial`. Lakh grouping (`₹1,00,000`) is NOT implemented: `money()` stays as it is (see "unresolved" in the hand-over).

### 5.11 `src/lib/device.js`

- `rememberMobile(mobile)`: keeps the last ten digits of `mobile` in `localStorage["kk.mobile"]` (JSON string); anything that does not give ten digits removes the key. Call it after a successful login or sign-up.
- `forgetMobile()`: removes the key. Call it at log out.
- `rememberedMobile() => string | null`: the ten digits, or `null`.

### 5.12 `src/lib/download.js`

`saveBlob(filename: string, blob: Blob) => void`: makes an object URL, clicks a hidden `<a download={filename}>` appended to `<body>`, removes the link, revokes the URL on the next tick.

### 5.13 `src/lib/utils.js`

`cn(...inputs) => string` is now plain `clsx(inputs)` (no tailwind-merge). New code does not use it.

### 5.14 `src/strings/base.js`

The complete key list and values are in section 7. Namespaces: `brand.*`, `action.*`, `status.*`, `pay.*`, `stamp.*`, `reason.*`, `worktype.*`, `trade.*`, `unit.*`, `date.*`, `err.*`. Dynamic lookups other steps may write: `t(\`status.${status}\`)` for `new | in_progress | waiting_parts | completed`, plus `status.late`, `status.repeat`, `status.confirmed`, `status.removed`; `t(\`pay.${payment}\`)` for `paid | pending | partial`; `t(\`stamp.${stamp}\`)` for `self | employer`; `t(\`reason.${code}\`)` for `customer_refused | wrong_amount | not_needed`; `t(workTypeKey(id))` for a work type id the API sends (`workTypeKey` of section 5.17 turns an unknown id into `"worktype.other"`; never write `` t(`worktype.${id}`) `` directly); `t(\`trade.${trade}\`)` for `vehicle | electrician | general`. Until step F2 deletes `SRC/strings/common.js`, the old values of the keys `action.ok`, `action.undo`, `action.retry`, `action.yes`, `action.no`, `action.back`, `action.send`, `action.type`, `action.speak`, `status.new`, `status.in_progress`, `status.waiting_parts`, `status.completed`, `status.late`, `status.confirmed`, `status.removed` win over `base.js` (old file names sort after `base.js`). Nothing built in F1A, F1M or F1W reads a string key (kit parts take their words as props), so this changes nothing until F2.

### 5.15 Kit gallery (DEV only)

- Address: `/dev/kit` (registered in `src/routes.jsx` only when `import.meta.env.DEV`; outside every guard, so no login and no language choice are needed). F2 must keep this route when it rewrites `routes.jsx`; F4 may move it into `features/dev/DevRoutes.jsx`.
- Query: `?only=shared|mobile|web` shows one section; `?proof=<board>` renders one proof board alone at the page's top-left (boards: `en-login`, `hi-login`, `en-empty-jobs`, `hi-empty-jobs`, `en-web-login`, `hi-web-login`).
- Language: the gallery header has two buttons (`हिं`, `EN`) calling `useLang().setLang`; `fidelity.mjs --lang hi|en` also works. Sections read `useLang().lang` to pick sample words.
- `src/features/dev/kit/frame.jsx` exports, for F1M and F1W:
  - `KitSection({ id, title, children })`: `<section id={"kit-" + id} aria-label={title}>` with an `h2` title. F1M uses `id="mobile"`, F1W `id="web"`.
  - `SpecimenRow({ children })`: a wrapping row, 24px gaps.
  - `Specimen({ label, surface = "light", width, children })`: a monospace caption over a dashed stage; `surface` `"light"` (white), `"page"` (`var(--surface-page)`) or `"dark"` (`var(--shell)`); `width` (a string such as `"390px"`) fixes the stage's content width for parts that fill their parent. Its root carries `data-specimen={label}`.
- `src/features/dev/kit/MobileSection.jsx` and `src/features/dev/kit/WebSection.jsx`: default exports with no props, each returning one `KitSection` (`id="mobile"`, title "Phone kit (ts/m)"; `id="web"`, title "Web kit (ts/w, ts/w/dark)"). F1M owns `MobileSection.jsx` afterwards and F1W owns `WebSection.jsx`; each may add files under `src/features/dev/kit/` named `mobile*.jsx` / `web*.jsx`. `KitGallery.jsx`, `frame.jsx`, `SharedSection.jsx` and `proof/**` stay F1A's (read-only for them).

### 5.16 Brand assets

`FE/public/favicon.svg` is the brand mark (512 square, `rx="128"`, fill `#0f766e`, the `mic` icon in white at 22/40 of the side, stroke 2); `favicon-48.png`, `icon-192.png`, `icon-512.png` are it in PNG; `apple-touch-icon.png` (180) is the same mark full-bleed (square corners). Theme colour and manifest colours are `#101010`.

### 5.17 `src/lib/labels.js`

- `WORK_TYPE_IDS`: `["wiring", "mcb_fuse", "fan", "appliance", "switch_socket", "inverter_battery", "lights", "brakes", "clutch_gears", "battery_electrical", "chain_tyres", "engine_oil", "body", "other"]` (the ids of `shared/workTypes.ts`; the frontend does not import `shared/`).
- `workTypeKey(id) => string`: `"worktype.<id>"` for a known id, `"worktype.other"` otherwise. Usage: `t(workTypeKey(row.type))`.

---

## 6. Build steps

Do the steps in this order. After each step that creates or edits source files, run Biome on exactly those files and fix what it reports (it never reports errors on the code below as given):

```bash
cd <repo> && npx biome check --write <the files you just wrote>
```

`--write` only formats and sorts imports. Warnings `lint/complexity/noImportantStyles` on `index.css` are expected (the old file had three too) and do not fail the check; any line marked `×` is an error and must be fixed.

### Step 1. Dependencies

```bash
cd <repo>
npm install -D -w frontend @fontsource-variable/inter@5.3.0 @fontsource/noto-sans-devanagari@5.3.0 @fontsource/instrument-serif@5.3.0
npm uninstall -w frontend class-variance-authority tw-animate-css tailwind-merge
```

Then confirm:

```bash
grep -E '"@fontsource|"class-variance|"tw-animate|"tailwind-merge|"lucide-react' frontend/package.json
# expected exactly three @fontsource lines (in devDependencies) and the lucide-react line; nothing else
grep -n "font-family: 'Inter Variable'" node_modules/@fontsource-variable/inter/wght.css | head -2
grep -c "font-family: 'Noto Sans Devanagari'" node_modules/@fontsource/noto-sans-devanagari/400.css
grep -c "font-family: 'Instrument Serif'" node_modules/@fontsource/instrument-serif/400-italic.css
ls node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2 node_modules/@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2
```

The packages register `"Noto Sans Devanagari"` and `"Instrument Serif"` under the artboards' names, and Inter under `"Inter Variable"`; step 2 adds the `"Inter"` name. Keep `lucide-react`: the old UI imports it until F2. If npm cannot reach the registry, stop and report (do not download font files by hand).

### Step 2. `SRC/index.css` (replace the whole file with this)

This is the file of ARCHITECTURE.md 1.5 with three settled details: (a) block 2 holds the two `@font-face` rules that give the Inter variable font the family name `"Inter"` (owner decision D2); (b) block 4 (document rules) comes before block 5 (the artboards' helmet rules) and the helmet's `body{margin:0}` is folded into the one `body` rule, which avoids Biome's `noDescendingSpecificity` warning and changes nothing on screen; (c) the token block is `$T/out/tokens.css` exactly as Biome formats it (spaces after commas, `400 72px / 68px`): values identical.

Before pasting, compare the two Inter `unicode-range` values below with the rules commented `/* inter-latin-ext-wght-normal */` and `/* inter-latin-wght-normal */` in `node_modules/@fontsource-variable/inter/wght.css`. They are identical for version 5.3.0. If the installed file differs, copy the package's `unicode-range` and file names into the two rules (keep `font-family: "Inter"` and the `url("@fontsource-variable/inter/files/…")` form) and say so in the hand-over.

```css
/* KaamKosh: the one stylesheet (ARCHITECTURE.md 1.5). The screens are inline-styled like the
   artboards; this file holds only what an inline style cannot say. No reset: Tailwind's preflight
   is not loaded, so every element keeps the browser defaults the artboards were drawn on. */

/* 1. Tailwind: theme variables and utilities only (no preflight). */
@layer theme, utilities;
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/utilities.css" layer(utilities);

/* 2. Inter under the family name the artboards write ("Inter"). The package registers
   "Inter Variable"; these two rules point the name "Inter" at the same files. Noto Sans
   Devanagari and Instrument Serif keep their own names and are imported in main.jsx. */
/* inter-latin-ext-wght-normal */
@font-face {
  font-family: "Inter";
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url("@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2")
    format("woff2-variations");
  unicode-range:
    U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329,
    U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F,
    U+A720-A7FF;
}
/* inter-latin-wght-normal */
@font-face {
  font-family: "Inter";
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")
    format("woff2-variations");
  unicode-range:
    U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329,
    U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}

/* 3. Tokens: $T/out/tokens.css pasted as generated (ARCHITECTURE.md 1.3), then Biome's formatting. */
/* Tessera tokens (canvas/ds/tessera/tokens.json), light theme. Generated: do not edit by hand. */
/* The primary family is the artboards' teal (#0f766e) and the values their script derives from it, not Tessera's violet. */
:root {
  --surface-page: #f5f5fc;
  --surface: #ffffff;
  --surface-subtle: #f7f7f7;
  --surface-hover: #f0f0f0;
  --shell: #101010;
  --shell-raised: #181818;
  --shell-overlay: #222222;
  --shell-high: #303030;
  --shell-line: #2a2a2a;
  --line: #ebebeb;
  --line-strong: #8f8f8f;
  --ink: #141414;
  --ink-muted: #5c5c5c;
  --ink-subtle: #707070;
  --ink-display: #1d1a39;
  --on-shell: #ffffff;
  --on-shell-muted: #a6a6a6;
  --primary: #0f766e;
  --primary-hover: #0e6a63;
  --primary-pressed: #0c5e58;
  --on-primary: #ffffff;
  --primary-soft: #ecf4f3;
  --primary-text: #0c615a;
  --focus: #0f766e;
  --data-violet: #8b71f5;
  --data-blue: #68cdff;
  --data-yellow: #f6b51e;
  --data-orange: #f97316;
  --data-coral: #ff6779;
  --data-blue-strong: #36b7eb;
  --data-blue-soft: #ebf9ff;
  --on-data: #101010;
  --heat-0: #f7f7f7;
  --heat-1: #cbc0ff;
  --heat-2: #a998ff;
  --heat-3: #8a73f3;
  --heat-4: #7d52f4;
  --success-soft: #edfac5;
  --success-line: #d5e5a3;
  --success-text: #3b5b00;
  --warning-soft: #fdf1ca;
  --warning-line: #ebd9a0;
  --warning-text: #8f5200;
  --info-soft: #e8e8fb;
  --info-line: #d2d6f5;
  --info-text: #1f149e;
  --danger-soft: #fff1f0;
  --danger-line: #f9d0d0;
  --danger-text: #c22f48;
  --danger-solid: #d4354f;
  --on-danger: #ffffff;
  --trend-up: #137a54;
  --trend-up-soft: #e2fff7;
  --trend-down: var(--danger-text);
  --trend-down-soft: var(--danger-soft);
  --fill-rest: #dbdbdb;
  --tint-lavender: #d4ccfe;
  --tint-cream: #f8f8dc;
  --tint-mist: #f3f3ff;

  /* Derived from the primary by the artboards' own mix(): towards white, black or the dark surface. */
  --primary-line: #c3dddb;
  --primary-mid: #3f918b;
  --primary-light: #6fada8;
  --primary-pale: #9fc8c5;
  --primary-tint: #cfe4e2;
  --primary-mist: #f3f8f8;
  --primary-dark-soft: #142b29;
  --primary-dark-line: #13413e;
  --primary-dark-text: #87bbb7;
  --link: #0c615a;
  --link-hover: #0a4f49;

  /* Dark-theme values, used as drawn on the always-dark shell (the web voice panel). */
  --surface-page-dark: #0a0a0a;
  --surface-dark: #161616;
  --surface-subtle-dark: #1f1f1f;
  --surface-hover-dark: #272727;
  --line-dark: #2b2b2b;
  --line-strong-dark: #7a7a7a;
  --ink-dark: #f5f5f5;
  --ink-muted-dark: #a8a8a8;
  --ink-subtle-dark: #8c8c8c;
  --ink-display-dark: #ece9ff;
  --data-blue-soft-dark: #10303f;
  --heat-0-dark: #232323;
  --heat-1-dark: #3b2f7a;
  --heat-2-dark: #5642b5;
  --heat-3-dark: #7357e6;
  --success-soft-dark: #26330f;
  --success-line-dark: #3f5318;
  --success-text-dark: #c6e77e;
  --warning-soft-dark: #3a2e0e;
  --warning-line-dark: #5c4a1a;
  --warning-text-dark: #f5cc6b;
  --info-soft-dark: #1e1d4a;
  --info-line-dark: #33317a;
  --info-text-dark: #b9b7ff;
  --danger-soft-dark: #3a1620;
  --danger-line-dark: #5e2433;
  --danger-text-dark: #ff9aa8;
  --trend-up-dark: #5ad6a6;
  --trend-up-soft-dark: #0f2e24;
  --fill-rest-dark: #4a4a4a;
  --tint-lavender-dark: #2a2456;
  --tint-cream-dark: #34341a;
  --tint-mist-dark: #1b1a2b;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;
  --radius-xs: 4px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-2xl: 24px;
  --radius-full: 999px;
  --control-sm: 32px;
  --control-md: 40px;
  --table-head: 36px;
  --table-row: 48px;
  --nav-height: 64px;
  --icon-sm: 16px;
  --icon-md: 20px;

  --shadow-xs: 0 1px 2px rgba(16, 16, 16, 0.05);
  --shadow-sm: 0 1px 2px rgba(16, 16, 16, 0.06), 0 2px 6px rgba(16, 16, 16, 0.04);
  --shadow-md: 0 4px 12px rgba(16, 16, 16, 0.06), 0 16px 32px rgba(16, 16, 16, 0.08);
  --shadow-primary:
    inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 1px 2px rgba(15, 118, 110, 0.36),
    0 4px 10px rgba(15, 118, 110, 0.22);

  --font-sans: "Inter", "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-display: "Instrument Serif", "Iowan Old Style", Georgia, serif;
  --text-display-xl: 400 72px / 68px var(--font-display);
  --text-display-lg: 400 48px / 48px var(--font-display);
  --text-display-md: 400 32px / 36px var(--font-display);
  --text-display-sm: 400 24px / 28px var(--font-display);
  --text-title-lg: 600 24px / 32px var(--font-sans);
  --text-title-md: 600 18px / 24px var(--font-sans);
  --text-title-sm: 500 16px / 24px var(--font-sans);
  --text-body-md: 400 14px / 20px var(--font-sans);
  --text-body-md-strong: 500 14px / 20px var(--font-sans);
  --text-body-sm: 400 12px / 16px var(--font-sans);
  --text-body-sm-strong: 600 12px / 16px var(--font-sans);
  --text-metric-lg: 600 36px / 40px var(--font-sans);
  --text-metric-md: 600 24px / 32px var(--font-sans);
}

/* 3b. The few Tailwind theme names a test stand-in may use. */
@theme inline {
  --color-ink: var(--ink);
  --color-ink-muted: var(--ink-muted);
  --color-primary: var(--primary);
  --color-surface: var(--surface);
  --color-line: var(--line);
  --color-shell: var(--shell);
  --color-danger-text: var(--danger-text);
  --font-sans: var(--font-sans);
}

/* 4. Document rules that draw nothing an artboard draws. The helmet's body{margin:0} is here. */
html {
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
  -webkit-tap-highlight-color: transparent;
}
body {
  margin: 0;
  background: var(--shell);
  font-family: var(--font-sans);
  color: var(--ink);
  overscroll-behavior-y: none;
}
button,
a,
[role="button"] {
  touch-action: manipulation;
}

/* 5. The artboards' own page rules (their <helmet>), verbatim (body{margin:0} is in 4). */
a {
  color: #0c615a;
}
a:hover {
  color: #0a4f49;
}
textarea::placeholder,
input::placeholder {
  color: #707070;
}
.dk::placeholder {
  color: #a6a6a6;
}

/* 6. Named classes (the complete list; ARCHITECTURE.md 1.5). A class never changes a resting value
   that an artboard draws: it adds states, motion, scrolling and safe-area room. */

/* A drawn <a> or <div> that must be a <button>: drop the browser's button look. */
.kk-btn-reset {
  appearance: none;
  background: none;
  border: 0;
  padding: 0;
  margin: 0;
  font: inherit;
  color: inherit;
  text-align: inherit;
  cursor: pointer;
}

/* The one focus ring the canvas draws (web-meena-cost: 2px solid teal, offset 2px). */
:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

/* A label-shell whose input has no border of its own: the ring goes round the shell. */
.kk-field:focus-within {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}
.kk-field :is(input, select, textarea):focus-visible {
  outline: none;
}

/* Hover and pressed. Never on a disabled or busy control. */
@media (hover: hover) {
  .kk-hover-primary:not(:disabled, .kk-disabled, [aria-disabled="true"]):hover {
    background-color: var(--primary-hover) !important;
    border-color: var(--primary-hover) !important;
  }
  .kk-hover-surface:not(:disabled, .kk-disabled, [aria-disabled="true"]):hover {
    background-color: var(--surface-hover) !important;
  }
  .kk-hover-dark:not(:disabled, .kk-disabled, [aria-disabled="true"]):hover {
    background-color: var(--shell-high) !important;
  }
}
.kk-hover-primary:not(:disabled, .kk-disabled, [aria-disabled="true"]):active {
  background-color: var(--primary-pressed) !important;
  border-color: var(--primary-pressed) !important;
}
.kk-hover-surface:not(:disabled, .kk-disabled, [aria-disabled="true"]):active {
  background-color: var(--surface-hover) !important;
}
.kk-hover-dark:not(:disabled, .kk-disabled, [aria-disabled="true"]):active {
  background-color: var(--shell-high) !important;
}

/* Disabled or busy. */
.kk-disabled,
[aria-disabled="true"].kk-can-disable,
button:disabled {
  opacity: 0.5 !important;
  cursor: not-allowed !important;
}

/* A region that scrolls where the artboard draws a still frame (the phone sheet body, a tall sheet). */
.kk-scroll {
  overflow-y: auto !important;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  scrollbar-width: none;
}
.kk-scroll::-webkit-scrollbar {
  display: none;
}
.kk-scroll > * {
  flex-shrink: 0;
}

/* Room for the notch and the home bar. The element sets --pt / --pb inline to its drawn padding. */
.kk-safe-top {
  padding-top: calc(var(--pt) + env(safe-area-inset-top)) !important;
}
.kk-safe-bottom {
  padding-bottom: max(var(--pb), env(safe-area-inset-bottom)) !important;
}

/* Motion. Every animation ends on (or rests at) the drawn frame. */
.kk-sheet-up {
  animation: kk-sheet-up 200ms ease-out;
}
.kk-fade-in {
  animation: kk-fade-in 200ms ease-out;
}
.kk-dot {
  animation: kk-dot 1.2s ease-in-out infinite;
}
.kk-dot-2 {
  animation-delay: 0.2s;
}
.kk-dot-3 {
  animation-delay: 0.4s;
}
.kk-rec {
  animation: kk-rec 1s steps(2, jump-none) infinite;
}
.kk-bar {
  transition: height 70ms linear;
}
.kk-progress {
  transition: width 1s linear;
}

/* No motion: reduced-motion users, and the fidelity captures (they set html[data-still]). */
html[data-still] *,
html[data-still] *::before,
html[data-still] *::after {
  animation: none !important;
  transition: none !important;
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation: none !important;
    transition: none !important;
  }
}

@keyframes kk-sheet-up {
  from {
    transform: translateY(100%);
  }
  to {
    transform: none;
  }
}
@keyframes kk-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes kk-dot {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
@keyframes kk-rec {
  from {
    opacity: 1;
  }
  to {
    opacity: 0.35;
  }
}
```

The `url("@fontsource-variable/inter/files/…")` paths are bare package paths: Vite resolves them (in dev and in `vite build`) to the installed files and copies the two `.woff2` files into the build. Do not change them to relative `node_modules` paths.

### Step 3. Fonts in `SRC/main.jsx` (replace the whole file with this)

```jsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/App.jsx";
// The artboards' fonts, self-hosted (owner decision D2). Inter is named "Inter" in index.css.
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/500.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@/index.css";
import { reloadOnAppUpdate } from "@/session/appUpdate.js";

reloadOnAppUpdate();

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
```

Then check, in the browser or with `curl`, that the dev server serves the Inter files:

```bash
curl -s http://localhost:5173/src/index.css | grep -o '/[^"( ]*@fontsource-variable/inter/files/inter-latin[a-z-]*-wght-normal\.woff2' | head -2
# expected: two paths starting with "/" (Vite rewrote the bare package paths to served files), one
# for inter-latin-ext and one for inter-latin. Nothing printed means the url() did not resolve:
# stop and report.
```

`index.html` gets one change now (the meta theme colour; the old value is `#FAF7F0`):

```html
    <meta name="theme-color" content="#101010" />
```

and `FE/vite.config.js` two (inside `manifest`): `background_color: "#101010",` and `theme_color: "#101010",`. Change nothing else in either file.

### Step 4. Tokens, icons, hidden text: `SRC/components/ts/`

```bash
mkdir -p <repo>/frontend/src/components/ts
cp <scratch>/tools/out/iconNodes.js <repo>/frontend/src/components/ts/iconNodes.js
```

`iconNodes.js` is generated: never edit it (Biome leaves it unchanged; if `biome check --write` changes it, keep Biome's formatting, the data stays the same).

`SRC/components/ts/tokens.js`:

```js
// Values more than one kit file needs (ARCHITECTURE.md 1.2 rule 7 and 2.2). Read-only after F1A.

/** The font stack every artboard root writes. */
export const FONT = "Inter, 'Noto Sans Devanagari', system-ui, sans-serif";
/** The display serif (empty states, auth hero, passport name). */
export const SERIF = "'Instrument Serif', 'Iowan Old Style', Georgia, serif";
/** The phone scrim (sheets, account menu). */
export const SCRIM = "rgba(16,16,16,0.5)";
/** The web scrim (mic dialog, merge dialog). */
export const SCRIM_WEB = "rgba(16,16,16,0.55)";
/** The always-dark panel's background (web voice panel, Ask panel, phone chat intro). */
export const PANEL_GRADIENT = "linear-gradient(180deg, var(--shell-raised), var(--shell-high))";

/** Light tones: phone badges, reply heads, web badges, stat icon chips. */
export const TONE = {
  success: {
    soft: "var(--success-soft)",
    line: "var(--success-line)",
    text: "var(--success-text)",
  },
  info: { soft: "var(--info-soft)", line: "var(--info-line)", text: "var(--info-text)" },
  warning: {
    soft: "var(--warning-soft)",
    line: "var(--warning-line)",
    text: "var(--warning-text)",
  },
  danger: { soft: "var(--danger-soft)", line: "var(--danger-line)", text: "var(--danger-text)" },
  primary: {
    soft: "var(--primary-soft)",
    line: "var(--primary-line)",
    text: "var(--primary-text)",
  },
  neutral: { soft: "var(--surface-subtle)", line: "var(--line)", text: "var(--ink-muted)" },
};

/** Dark tones: the web voice panel's reply chips (dark values on the shell). */
export const TONE_DARK = {
  success: {
    soft: "var(--success-soft-dark)",
    line: "var(--success-line-dark)",
    text: "var(--success-text-dark)",
  },
  info: {
    soft: "var(--info-soft-dark)",
    line: "var(--info-line-dark)",
    text: "var(--info-text-dark)",
  },
  warning: {
    soft: "var(--warning-soft-dark)",
    line: "var(--warning-line-dark)",
    text: "var(--warning-text-dark)",
  },
  danger: {
    soft: "var(--danger-soft-dark)",
    line: "var(--danger-line-dark)",
    text: "var(--danger-text-dark)",
  },
  primary: {
    soft: "var(--primary-dark-soft)",
    line: "var(--primary-dark-line)",
    text: "var(--primary-dark-text)",
  },
  neutral: { soft: "var(--shell-overlay)", line: "var(--shell-line)", text: "#d4d4d4" },
};

/** The tone names, in the order the gallery shows them. */
export const TONES = ["success", "info", "warning", "danger", "primary", "neutral"];
```

`SRC/components/ts/Icon.jsx` (the `data-icon` attribute is the test hook; the fidelity tool ignores it):

```jsx
import { ICON_NODES } from "./iconNodes.js";

/** Every icon name the artboards draw (40). */
export const ICON_NAMES = Object.keys(ICON_NODES);

/**
 * One of the canvas's 40 icons, drawn with the exact paths the artboards inline. Always decorative
 * (`aria-hidden`): a control that is only an icon gets its name from `aria-label`. Pass the size,
 * stroke and stroke width that `artboard.mjs jsx` printed for that use. An unknown name draws
 * nothing (and says so in the console while developing).
 */
export function Icon({
  name,
  size = 24,
  stroke = "currentColor",
  strokeWidth = 2,
  fill = "none",
  style,
}) {
  const nodes = ICON_NODES[name];
  if (!nodes) {
    if (import.meta.env.DEV) console.error(`Icon: unknown name "${name}"`);
    return null;
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon={name}
      style={{ flex: "none", ...style }}
    >
      {nodes.map(([Tag, attrs], i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of paths that never reorders
        <Tag key={i} {...attrs} />
      ))}
    </svg>
  );
}
```

`SRC/components/ts/VisuallyHidden.jsx` (the style is the artboards' string, identical in all 86 uses: `position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)`, first in `en-imran-chat` "Question"):

```jsx
// The artboards' own hidden-label string (en-imran-chat "Question", every web search label).
const HIDDEN = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
};

/** Text for screen readers only. `as` picks the element (default `span`); other props go on it. */
export function VisuallyHidden({ as: Tag = "span", children, ...rest }) {
  return (
    <Tag style={HIDDEN} {...rest}>
      {children}
    </Tag>
  );
}
```

### Step 5. `Avatar`

Lifted from these generated lines (each is the whole style of one size; check them in your `$SP/tmp/F1A/*.jsx` files):

| Size | Artboard and element | Generated style |
|---|---|---|
| 48 button | `en-imran-chat.jsx`: `<button type="button" aria-label="Account menu" …>I</button>` in the header | `{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "48px", height: "48px", borderRadius: "999px", background: "var(--primary-soft)", color: "var(--ink)", border: "0", fontFamily: "inherit", fontSize: "18px", fontWeight: "600", textDecoration: "none", cursor: "pointer" }` |
| 48 | `en-imran-menu.jsx`: the `<span …>I</span>` in the menu panel's identity row | `{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "48px", height: "48px", borderRadius: "999px", background: "var(--primary-soft)", fontSize: "18px", fontWeight: "600" }` |
| 40 | `en-web-imran-menu.jsx`: `<span …>I</span>` in the menu | `{ …, width: "40px", height: "40px", flex: "none", borderRadius: "999px", background: "var(--primary-soft)", color: "var(--ink)", fontSize: "19px", fontWeight: "600" }` |
| 36 | `en-web-imran-jobs.jsx`: `<span …>I</span>` in the account pill | same keys, `36px`, `fontSize: "17px"` |
| 32 | `en-web-raju-job141.jsx`: `<span …>M</span>` in the Confirmed card | same keys, `32px`, `fontSize: "15px"` |
| 28 | `en-web-meena-home.jsx`: `<span …>R</span>` in a table cell | same keys, `28px`, `fontSize: "13px"` |

The header avatar is drawn as `<a>` on six phone artboards and as `<button>` on `imran-hisaab` and `imran-chat`; the app always uses a `<button>` with `kk-btn-reset` (ARCHITECTURE.md 1.2 rule 5), so it renders like the drawn `<a>` and the drawn button alike.

`SRC/components/ts/Avatar.jsx`:

```jsx
import { initial } from "@/lib/format.js";

// Each size is the artboard's own string; they differ in more than the size, so none is derived.
// 48 button: the phone header's account button (en-imran-jobs, every phone shell artboard).
const AVATAR_48_BUTTON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "48px",
  height: "48px",
  borderRadius: "999px",
  background: "var(--primary-soft)",
  color: "var(--ink)",
  border: "0",
  fontFamily: "inherit",
  fontSize: "18px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
};
// 48: the phone account menu's identity row (en-imran-menu). No colour of its own: it inherits.
const AVATAR_48 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "48px",
  height: "48px",
  borderRadius: "999px",
  background: "var(--primary-soft)",
  fontSize: "18px",
  fontWeight: "600",
};
// 40: the web account menu (en-web-imran-menu).
const AVATAR_40 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "40px",
  height: "40px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--primary-soft)",
  color: "var(--ink)",
  fontSize: "19px",
  fontWeight: "600",
};
// 36: the web account pill and the web timeline (en-web-imran-jobs, en-web-raju-job141).
const AVATAR_36 = { ...AVATAR_40, width: "36px", height: "36px", fontSize: "17px" };
// 32: the web Confirmed card (en-web-raju-job141).
const AVATAR_32 = { ...AVATAR_40, width: "32px", height: "32px", fontSize: "15px" };
// 28: web table cells, board cards, team rows (en-web-meena-home, en-web-raju-jobs).
const AVATAR_28 = { ...AVATAR_40, width: "28px", height: "28px", fontSize: "13px" };

const BY_SIZE = { 48: AVATAR_48, 40: AVATAR_40, 36: AVATAR_36, 32: AVATAR_32, 28: AVATAR_28 };

/**
 * A round mark with the first letter of a name (a whole Devanagari syllable for a Hindi name).
 * `size` 48 | 40 | 36 | 32 | 28 draws a decorative `<span aria-hidden>`. `as="button"` draws the
 * phone header's 48px account button (whatever `size` says); give it `aria-label` and `onClick`.
 * Other props go on the element.
 */
export function Avatar({ name, size = 48, as = "span", ...rest }) {
  const letter = initial(name);
  if (as === "button") {
    return (
      <button
        type="button"
        className="kk-btn-reset"
        style={AVATAR_48_BUTTON}
        data-size="48"
        {...rest}
      >
        {letter}
      </button>
    );
  }
  return (
    <span aria-hidden="true" style={BY_SIZE[size] ?? AVATAR_48} data-size={String(size)} {...rest}>
      {letter}
    </span>
  );
}
```

### Step 6. `Modal`, `Popover`, `useKeyboardInset`, barrel

Carried over from `SRC/components/kk/Sheet.jsx`: `Sheet` (Radix modal, focus trap, Escape and scrim call `onClose`, hidden `Dialog.Title`, `aria-describedby={undefined}`) becomes `Modal` without any look; `Popup` (non-modal, focus to the last enabled button unless focus is inside or the person is typing elsewhere, focus back when it closes, Escape) becomes `Popover`, which also closes on a press outside and prefers a menu item for the first focus. `useKeyboardInset` is `NameEditor.jsx` lines 12 to 29, unchanged.

`SRC/components/ts/Modal.jsx`:

```jsx
import { Dialog } from "radix-ui";
import { VisuallyHidden } from "./VisuallyHidden.jsx";

/**
 * A modal layer with no look of its own (behaviour of the old components/kk/Sheet.jsx): a Radix
 * Dialog portalled into `host` (the phone column, or document.body when `host` is null), focus
 * trapped inside, focus given back on close. Escape always calls `onClose`; a press on the scrim
 * calls it when `scrimTap` is "close" and does nothing when it is "none".
 * `scrim` is the style object of the scrim element (none is drawn without it); `style` and
 * `className` go on the layer itself (the sheet, the dialog box). `label` names the layer for
 * screen readers (a hidden title); `labelledBy` points the name at a visible heading instead.
 * Other props go on the layer.
 */
export function Modal({
  open,
  onClose,
  host = null,
  label,
  labelledBy,
  scrim,
  scrimTap = "close",
  style,
  className,
  children,
  ...rest
}) {
  return (
    <Dialog.Root
      open={Boolean(open)}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
    >
      <Dialog.Portal container={host ?? undefined}>
        {scrim ? <Dialog.Overlay data-part="scrim" className="kk-fade-in" style={scrim} /> : null}
        <Dialog.Content
          aria-describedby={undefined}
          {...(labelledBy ? { "aria-labelledby": labelledBy } : {})}
          onPointerDownOutside={scrimTap === "none" ? (event) => event.preventDefault() : undefined}
          style={style}
          className={className}
          {...rest}
        >
          <Dialog.Title asChild>
            <VisuallyHidden>{label}</VisuallyHidden>
          </Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
```

`SRC/components/ts/Popover.jsx`:

```jsx
import { useEffect, useRef } from "react";

const TYPING = "input, textarea, select, [contenteditable='true']";
const ITEMS = '[role^="menuitem"]:not([disabled]):not([aria-disabled="true"])';

/**
 * A non-modal layer beside its anchor (the web account menu, the reason menu): no scrim, the page
 * stays live. Rules of the old components/kk/Sheet.jsx Popup:
 * - on open, and whenever `focusKey` changes, focus moves to the first menu item inside (else the
 *   last enabled button, else the layer itself), unless focus is already inside or the person is
 *   typing in a box elsewhere;
 * - Escape, and a pointer press outside both the layer and `anchorRef`, call `onClose`;
 * - when it closes, focus goes back to the anchor if it would otherwise fall to the page.
 * `style` places it (the caller's `position: absolute` box); other props (`role`, `aria-label`,
 * `id`) go on the layer.
 */
export function Popover({ open, onClose, anchorRef, focusKey, style, children, ...rest }) {
  const layer = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new focusKey means a new inside
  useEffect(() => {
    const node = layer.current;
    if (!open || !node) return;
    const active = document.activeElement;
    if (active && node.contains(active)) return;
    if (active?.matches?.(TYPING)) return;
    const buttons = node.querySelectorAll("button:not([disabled])");
    const target = node.querySelector(ITEMS) ?? buttons[buttons.length - 1] ?? node;
    target.focus({ preventScroll: true });
  }, [open, focusKey]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") close.current?.();
    };
    const onDown = (event) => {
      const node = layer.current;
      const anchor = anchorRef?.current;
      if (node?.contains(event.target)) return;
      if (anchor?.contains(event.target)) return;
      close.current?.();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
      const now = document.activeElement;
      if (!now || now === document.body || layer.current?.contains(now)) {
        anchorRef?.current?.focus?.({ preventScroll: true });
      }
    };
  }, [open, anchorRef]);

  if (!open) return null;
  return (
    <div
      ref={layer}
      tabIndex={-1}
      data-part="popover"
      className="kk-fade-in"
      style={style}
      {...rest}
    >
      {children}
    </div>
  );
}
```

`SRC/components/ts/useKeyboardInset.js`:

```js
import { useEffect, useState } from "react";

/**
 * How much of the screen's foot the on-screen keyboard covers, in px (0 without a keyboard or
 * without visualViewport), so a sheet that holds an input can sit above it. Kept from the old
 * features/job/NameEditor.jsx.
 */
export function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const measure = () =>
      setInset(Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    measure();
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  }, []);
  return inset;
}
```

`SRC/components/ts/index.js`:

```js
// The both-platform kit (ARCHITECTURE.md 2.1 to 2.3). Phone parts: ./m/index.js. Web parts: ./w/index.js.
export { Avatar } from "./Avatar.jsx";
export { ICON_NAMES, Icon } from "./Icon.jsx";
export { ICON_NODES } from "./iconNodes.js";
export { Modal } from "./Modal.jsx";
export { Popover } from "./Popover.jsx";
export { FONT, PANEL_GRADIENT, SCRIM, SCRIM_WEB, SERIF, TONE, TONE_DARK, TONES } from "./tokens.js";
export { useKeyboardInset } from "./useKeyboardInset.js";
export { VisuallyHidden } from "./VisuallyHidden.jsx";
```

### Step 7. Formatters: append to `SRC/lib/format.js`

Do not change one character of the existing file; add this block at its end (after `initial`). It uses the file's private `istParts`, `WEEKDAYS`, `MONTHS`, `WORDS`, and `dayDiff`, `money`. Where each format is drawn: ARCHITECTURE.md 7.3; the Hindi forms below were read from the hi artboards (`26 नवं`, `12 अग`, `3 मार्च` on web tables and earlier visits; `जून … नवंबर` on phone bars; `जून, जुलाई, अगस्त, सितं, अक्टू, नवं` on the web chart; `आज तक`, `सोम तक`, `26 नवंबर तक` on phone job cards; `जून 2026`, `नवंबर 2026`, `नवं 2026` on the passports; `1 – 28 नवंबर 2026` on Hisaab).

```js
// ---- Added in the redesign (foundation F1A). Formats the new canvas draws; all India time. ----

const MONTHS_LONG_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
// Hindi short months as drawn in web tables ("26 नवं", "12 अग", "3 मार्च").
const MONTHS_SHORT_HI = [
  "जन",
  "फ़र",
  "मार्च",
  "अप्रै",
  "मई",
  "जून",
  "जुला",
  "अग",
  "सितं",
  "अक्टू",
  "नवं",
  "दिसं",
];
// Hindi month labels of the web month chart ("जून, जुलाई, अगस्त, सितं, अक्टू, नवं").
const CHART_SHORT_HI = [
  "जन",
  "फ़र",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितं",
  "अक्टू",
  "नवं",
  "दिसं",
];
const HI_ORDINALS = ["", "पहली", "दूसरी", "तीसरी", "चौथी"];
const DASH = " – ";

/** A Date whose UTC fields read as India time; also takes a "YYYY-MM" month (its first day). */
function istMonthParts(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}$/.test(value)) {
    return new Date(`${value}-01T00:00:00Z`);
  }
  return istParts(value);
}

/** "11:40", "09:15", "18:05": the India clock, 24 hours, two-digit hours. */
export function clock24(value) {
  const d = istParts(value);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** "Sat, Nov 28" or "शनि, 28 नवंबर". */
export function weekdayDate(lang, value) {
  const d = istParts(value);
  const day = WEEKDAYS[lang][d.getUTCDay()];
  if (lang === "hi") return `${day}, ${d.getUTCDate()} ${MONTHS.hi[d.getUTCMonth()]}`;
  return `${day}, ${MONTHS.en[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Today · Sat, Nov 28", "Yesterday · Fri, Nov 27", else "Wed, Nov 25" (Hindi: "आज · शनि, 28 नवंबर"). */
export function dayHeader(lang, value, now = new Date()) {
  const diff = dayDiff(value, now);
  if (diff === 0) return `${WORDS[lang].today} · ${weekdayDate(lang, value)}`;
  if (diff === -1) return `${WORDS[lang].yesterday} · ${weekdayDate(lang, value)}`;
  return weekdayDate(lang, value);
}

/** "Nov 27" or "27 नवंबर"; with `short` the Hindi month is short: "27 नवं". */
export function monthDay(lang, value, { short = false } = {}) {
  const d = istParts(value);
  if (lang === "hi") {
    const month = short ? MONTHS_SHORT_HI[d.getUTCMonth()] : MONTHS.hi[d.getUTCMonth()];
    return `${d.getUTCDate()} ${month}`;
  }
  return `${MONTHS.en[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Sat, Nov 28 · 11:40" ("शनि, 28 नवंबर · 11:40"); `comma`: "Sat, Nov 28, 11:40" (solo job page). */
export function dateTime(lang, value, { comma = false } = {}) {
  return `${weekdayDate(lang, value)}${comma ? ", " : " · "}${clock24(value)}`;
}

/** When something happened: "11:40" today, "Sat 18:05" within six days, else "Nov 20 16:05". */
export function whenShort(lang, value, now = new Date()) {
  const diff = dayDiff(value, now);
  if (diff === 0) return clock24(value);
  if (Math.abs(diff) <= 6)
    return `${WEEKDAYS[lang][istParts(value).getUTCDay()]} ${clock24(value)}`;
  return `${monthDay(lang, value)} ${clock24(value)}`;
}

/**
 * "Nov 2026" / "नवंबर 2026". `long`: "November 2026" (Hindi unchanged). `short`: Hindi "नवं 2026"
 * (English unchanged). Takes a moment, a day or a "YYYY-MM" month.
 */
export function monthYear(lang, value, { long = false, short = false } = {}) {
  const d = istMonthParts(value);
  const m = d.getUTCMonth();
  const y = d.getUTCFullYear();
  if (lang === "hi") return `${short ? MONTHS_SHORT_HI[m] : MONTHS.hi[m]} ${y}`;
  return `${long ? MONTHS_LONG_EN[m] : MONTHS.en[m]} ${y}`;
}

/**
 * A span of days: "Nov 1 – 28, 2026" / "1 – 28 नवंबर 2026"; across months "Jun 1 – Nov 28, 2026" /
 * "1 जून – 28 नवंबर 2026"; across years both years are always written. `year: false` drops the
 * year within one year ("Nov 1 – 28" / "1 – 28 नवंबर").
 */
export function rangeLabel(lang, from, to, { year = true } = {}) {
  const a = istParts(from);
  const b = istParts(to);
  const [ad, am, ay] = [a.getUTCDate(), a.getUTCMonth(), a.getUTCFullYear()];
  const [bd, bm, by] = [b.getUTCDate(), b.getUTCMonth(), b.getUTCFullYear()];
  if (lang === "hi") {
    const M = MONTHS.hi;
    if (ay !== by) return `${ad} ${M[am]} ${ay}${DASH}${bd} ${M[bm]} ${by}`;
    const tail = year ? ` ${by}` : "";
    if (am === bm && ad === bd) return `${bd} ${M[bm]}${tail}`;
    if (am === bm) return `${ad}${DASH}${bd} ${M[bm]}${tail}`;
    return `${ad} ${M[am]}${DASH}${bd} ${M[bm]}${tail}`;
  }
  const M = MONTHS.en;
  if (ay !== by) return `${M[am]} ${ad}, ${ay}${DASH}${M[bm]} ${bd}, ${by}`;
  const tail = year ? `, ${by}` : "";
  if (am === bm && ad === bd) return `${M[bm]} ${bd}${tail}`;
  if (am === bm) return `${M[am]} ${ad}${DASH}${bd}${tail}`;
  return `${M[am]} ${ad}${DASH}${M[bm]} ${bd}${tail}`;
}

/**
 * A month label of the month charts, from "YYYY-MM". English "Jun" at both widths; Hindi
 * `"long"` "जून … नवंबर" (phone bars), `"short"` "जून, जुलाई, अगस्त, सितं, अक्टू, नवं" (web chart).
 */
export function chartMonth(lang, month, width = "long") {
  const m = istMonthParts(month).getUTCMonth();
  if (lang === "hi") return width === "short" ? CHART_SHORT_HI[m] : MONTHS.hi[m];
  return MONTHS.en[m];
}

/**
 * A due day. Plain: "Today", "Tomorrow", a weekday ("Mon") two to six days ahead, else "Nov 26"
 * (Hindi "आज", "कल", "सोम", "26 नवंबर"; `short` gives "26 नवं"). `phrase: true`: "Due today",
 * "Due tomorrow", "Due Mon", "Due Nov 26" / "आज तक", "कल तक", "सोम तक", "26 नवंबर तक".
 * `phrase: "lower"`: "due today" … (Hindi as `true`). A past day is a date ("Nov 26"): the caller
 * colours an overdue one. No day gives "".
 */
export function dueText(lang, due, now = new Date(), { phrase = false, short = false } = {}) {
  if (!due) return "";
  const diff = dayDiff(due, now);
  let word;
  if (diff === 0) word = WORDS[lang].today;
  else if (diff === 1) word = WORDS[lang].tomorrow;
  else if (diff >= 2 && diff <= 6) word = WEEKDAYS[lang][istParts(due).getUTCDay()];
  else word = monthDay(lang, due, { short });
  if (!phrase) return word;
  if (lang === "hi") return `${word} तक`;
  const lead = phrase === "lower" ? "due" : "Due";
  const rest = diff === 0 || diff === 1 ? word.toLowerCase() : word;
  return `${lead} ${rest}`;
}

/**
 * How long ago: "just now" / "अभी" under a minute, "2 min ago" / "2 मिनट पहले", "1 hr ago" /
 * "1 घंटा पहले" ("3 घंटे पहले"), then days: "1 day ago", "2 days ago" / "2 दिन पहले".
 */
export function ago(lang, value, now = new Date()) {
  const ms = new Date(now).getTime() - new Date(value).getTime();
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return lang === "hi" ? "अभी" : "just now";
  if (minutes < 60) return lang === "hi" ? `${minutes} मिनट पहले` : `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    if (lang === "hi") return `${hours} ${hours === 1 ? "घंटा" : "घंटे"} पहले`;
    return `${hours} hr ago`;
  }
  const days = Math.floor(hours / 24);
  if (lang === "hi") return `${days} दिन पहले`;
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

/** "1 job", "2 jobs"; Hindi is always "{n} job" (as drawn). */
export function jobsCount(lang, n) {
  if (lang === "hi") return `${n} job`;
  return n === 1 ? "1 job" : `${n} jobs`;
}

/** "₹1,450 · 2 jobs" / "₹1,450 · 2 job" (pending banners). */
export function moneyJobs(lang, amount, n) {
  return `${money(amount)} · ${jobsCount(lang, n)}`;
}

/** "3rd visit" / "तीसरी visit" (web job subline). */
export function visitOrdinal(lang, n) {
  if (lang === "hi") return `${HI_ORDINALS[n] ?? `${n}वीं`} visit`;
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th");
  return `${n}${suffix} visit`;
}

/** "90000 00001": ten digits as 5 + 5 (fewer digits: first five, a space, the rest). */
export function groupMobile(digits) {
  const d = String(digits ?? "").replace(/\D/g, "");
  return d.length <= 5 ? d : `${d.slice(0, 5)} ${d.slice(5)}`;
}

/** "+91 90000 00001" from a stored mobile ("9000000001", "+919000000001"); nothing gives "". */
export function phoneLabel(mobile) {
  let d = String(mobile ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  return d ? `+91 ${groupMobile(d)}` : "";
}

/** "···· 1234": the plate as far as the API knows it (its last four); none gives "". */
export function plateLabel(last4) {
  return last4 ? `···· ${last4}` : "";
}
```

### Step 8. Lib helpers and labels

`SRC/lib/utils.js` (replace the whole file; it no longer imports `tailwind-merge`, which step 1 removed):

```js
import { clsx } from "clsx";

/** Join class names. Only the old parts use it; the new UI is inline-styled (ARCHITECTURE.md 1.1). */
export function cn(...inputs) {
  return clsx(inputs);
}
```

The old parts call `cn()` with Tailwind classes; without the merge, a later class no longer removes an earlier one of the same kind. The old tests only check that a class is present (`toContain`), so they keep passing; if one fails after this change, stop and report it (do not bring `tailwind-merge` back).

`SRC/lib/device.js`:

```js
// What this device remembers about the person beyond the session (ARCHITECTURE.md 6.4).
import { readStored, writeStored } from "./storage.js";

const MOBILE = "kk.mobile";

/** Keep the ten-digit mobile used to log in or sign up (the account menu shows it). */
export function rememberMobile(mobile) {
  const digits = String(mobile ?? "")
    .replace(/\D/g, "")
    .slice(-10);
  writeStored(MOBILE, digits.length === 10 ? digits : null);
}

/** Forget it (log out). */
export function forgetMobile() {
  writeStored(MOBILE, null);
}

/** The remembered ten digits, or null when this device does not know them. */
export function rememberedMobile() {
  const value = readStored(MOBILE);
  return typeof value === "string" && /^\d{10}$/.test(value) ? value : null;
}
```

`SRC/lib/download.js`:

```js
/** Hand a file to the browser's download (the jobs CSV): a temporary link, revoked afterwards. */
export function saveBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
```

`SRC/lib/labels.js`:

```js
// The codes the API sends that the screens label from strings/base.js (ARCHITECTURE.md 6.4).

/** Every work type id the API can send (shared/workTypes.ts), "other" last. */
export const WORK_TYPE_IDS = [
  "wiring",
  "mcb_fuse",
  "fan",
  "appliance",
  "switch_socket",
  "inverter_battery",
  "lights",
  "brakes",
  "clutch_gears",
  "battery_electrical",
  "chain_tyres",
  "engine_oil",
  "body",
  "other",
];

/** The strings key of a work type id: "worktype.<id>", or "worktype.other" for an id it does not know. */
export function workTypeKey(id) {
  return WORK_TYPE_IDS.includes(id) ? `worktype.${id}` : "worktype.other";
}
```

Then write `SRC/strings/base.js` exactly as section 7 gives it.

### Step 9. Font-proof boards (generated)

Save this script as `$SP/tmp/F1A/make-proofs.mjs` and run it. It turns the six artboards into components with their generated JSX unchanged, so the app renders each board exactly as the canvas does.

```js
// Writes the six font-proof boards of the kit gallery from the artboards' generated JSX.
// Usage: node make-proofs.mjs <tools dir> <frontend src dir>
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [tools, src] = process.argv.slice(2);
const BOARDS = ["en-login", "hi-login", "en-empty-jobs", "hi-empty-jobs", "en-web-login", "hi-web-login"];
const out = join(src, "features/dev/kit/proof");
mkdirSync(out, { recursive: true });

const pascal = (name) =>
  name
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join("");

const lines = [];
for (const board of BOARDS) {
  const jsx = execFileSync("node", [join(tools, "artboard.mjs"), "jsx", `${board}.dc.html`], {
    encoding: "utf8",
  });
  // Keep the markup only: drop the leading comment line and the trailing "artboard props" comment.
  const body = jsx
    .split("\n")
    .filter((line) => !line.startsWith("//"))
    .join("\n")
    .trim();
  const name = `Proof${pascal(board)}`;
  const file = `// biome-ignore-all lint: verbatim artboard markup (${board}.dc.html), DEV only, proves fonts and index.css
import { Icon } from "@/components/ts/Icon.jsx";

/** ${board}.dc.html exactly as artboard.mjs jsx prints it: the font and stylesheet proof (F1A). */
export default function ${name}() {
  return (
${body}
  );
}
`;
  writeFileSync(join(out, `${name}.jsx`), file);
  lines.push([board, name]);
}

const index = `// The font-proof boards of the kit gallery (/dev/kit?proof=<name>). Generated by the F1A brief's script.
${lines.map(([, name]) => `import ${name} from "./${name}.jsx";`).join("\n")}

export const PROOFS = {
${lines.map(([board, name]) => `  "${board}": ${name},`).join("\n")}
};
`;
writeFileSync(join(out, "index.js"), index);
console.log(`wrote ${lines.length} proof boards to ${out}`);
```

```bash
T=<scratch>/tools
node <scratch>/tmp/F1A/make-proofs.mjs $T <repo>/frontend/src
cd <repo> && npx biome check --write frontend/src/features/dev/kit/proof
```

Expected: "wrote 6 proof boards", then Biome formats 7 files and reports no error (the first line of each board, `// biome-ignore-all lint: …`, switches the linter off for that verbatim markup; never remove it and never hand-edit a board; to change one, rerun the script).

### Step 10. Kit gallery and its route

`SRC/features/dev/kit/frame.jsx`:

```jsx
// The frame of the DEV-only kit gallery (/dev/kit): a section per kit, a captioned stage per
// specimen. Gallery chrome only; nothing here is a kit part or ships in a production build.

const SECTION = {
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  padding: "24px 0",
  borderTop: "1px solid var(--line)",
};
const SECTION_TITLE = { margin: "0", fontSize: "18px", fontWeight: "600", color: "var(--ink)" };
const ROW = { display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" };
const SPECIMEN = { display: "flex", flexDirection: "column", gap: "8px", alignItems: "flex-start" };
const CAPTION = {
  fontSize: "12px",
  color: "var(--ink-muted)",
  fontFamily: "ui-monospace, monospace",
};
const STAGE = {
  light: { background: "var(--surface)", padding: "16px", border: "1px dashed var(--line)" },
  page: { background: "var(--surface-page)", padding: "16px", border: "1px dashed var(--line)" },
  dark: { background: "var(--shell)", padding: "16px", border: "1px dashed var(--shell-line)" },
};

/** One kit's part of the gallery. `id` is "shared", "mobile" or "web". */
export function KitSection({ id, title, children }) {
  return (
    <section id={`kit-${id}`} aria-label={title} style={SECTION}>
      <h2 style={SECTION_TITLE}>{title}</h2>
      {children}
    </section>
  );
}

/** Specimens side by side, wrapping. */
export function SpecimenRow({ children }) {
  return <div style={ROW}>{children}</div>;
}

/**
 * One part in one variant: a caption ("MButton primary 56") over a stage. `surface` "light"
 * (white), "page" (#f5f5fc) or "dark" (the shell); `width` gives the stage a fixed width such as
 * "390px" when the part fills its parent.
 */
export function Specimen({ label, surface = "light", width, children }) {
  return (
    <div style={SPECIMEN} data-specimen={label}>
      <span style={CAPTION}>{label}</span>
      <div style={width ? { ...STAGE[surface], width, boxSizing: "content-box" } : STAGE[surface]}>
        {children}
      </div>
    </div>
  );
}
```

`SRC/features/dev/kit/MobileSection.jsx` (placeholder; F1M replaces it):

```jsx
import { KitSection } from "./frame.jsx";

/** Phone kit specimens (src/components/ts/m/). Placeholder: foundation step F1M replaces this file. */
export default function MobileSection() {
  return (
    <KitSection id="mobile" title="Phone kit (ts/m)">
      <p style={{ margin: "0", fontSize: "14px", color: "var(--ink-muted)" }}>Built in F1M.</p>
    </KitSection>
  );
}
```

`SRC/features/dev/kit/WebSection.jsx` (placeholder; F1W replaces it):

```jsx
import { KitSection } from "./frame.jsx";

/** Web kit specimens (src/components/ts/w/ and w/dark/). Placeholder: foundation step F1W replaces this file. */
export default function WebSection() {
  return (
    <KitSection id="web" title="Web kit (ts/w, ts/w/dark)">
      <p style={{ margin: "0", fontSize: "14px", color: "var(--ink-muted)" }}>Built in F1W.</p>
    </KitSection>
  );
}
```

`SRC/features/dev/kit/SharedSection.jsx` (the specimens of this step; the button styles are copies of drawn buttons used only to show the state classes; captions are DEV-only English):

```jsx
import { useRef, useState } from "react";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { ICON_NAMES, Icon } from "@/components/ts/Icon.jsx";
import { Modal } from "@/components/ts/Modal.jsx";
import { Popover } from "@/components/ts/Popover.jsx";
import { SCRIM, TONE, TONE_DARK, TONES } from "@/components/ts/tokens.js";
import { useKeyboardInset } from "@/components/ts/useKeyboardInset.js";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { KitSection, Specimen, SpecimenRow } from "./frame.jsx";
import { PROOFS } from "./proof/index.js";

// Gallery chrome (not kit styles).
const ICON_CELL = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "6px",
  width: "88px",
  fontSize: "11px",
  color: "var(--ink-muted)",
};
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  height: "28px",
  padding: "0 10px",
  borderRadius: "6px",
  fontSize: "13px",
  fontWeight: "600",
};
const DEMO_BUTTON = {
  height: "40px",
  padding: "0 14px",
  borderRadius: "8px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
  cursor: "pointer",
};
// The state classes on copies of drawn buttons: "Get OTP" (en-login) and a white secondary.
const PRIMARY_56 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "56px",
  padding: "0 18px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  color: "#ffffff",
  border: "1px solid var(--primary)",
  boxShadow: "var(--shadow-primary)",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};
const SECONDARY_56 = {
  ...PRIMARY_56,
  background: "var(--surface)",
  color: "var(--ink)",
  border: "1px solid var(--line)",
  boxShadow: "var(--shadow-xs)",
};
const DARK_40 = {
  ...DEMO_BUTTON,
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
};
const DOT = { width: "8px", height: "8px", borderRadius: "999px", background: "var(--primary)" };
const SHEET = {
  position: "fixed",
  left: "0",
  right: "0",
  bottom: "0",
  background: "var(--surface)",
  borderRadius: "16px 16px 0 0",
  padding: "10px 20px 24px",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};
const MENU = {
  position: "absolute",
  top: "48px",
  left: "0",
  width: "240px",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  boxShadow: "var(--shadow-md)",
  padding: "12px",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};

/** The both-platform kit (src/components/ts/), the tones, the state classes and the font proofs. */
export default function SharedSection() {
  const [modalOpen, setModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const anchor = useRef(null);
  const inset = useKeyboardInset();

  return (
    <KitSection id="shared" title="Both platforms (ts)">
      <Specimen label="Icon: the 40 names at 24 / 2">
        <SpecimenRow>
          {ICON_NAMES.map((name) => (
            <span key={name} style={ICON_CELL}>
              <Icon name={name} size={24} stroke="var(--ink)" strokeWidth={2} />
              {name}
            </span>
          ))}
        </SpecimenRow>
      </Specimen>

      <SpecimenRow>
        <Specimen label="Avatar 48 button (phone header)" surface="dark">
          <Avatar
            name="Imran"
            as="button"
            aria-label="Account menu"
            title="spec:avatar-48-button"
          />
        </Specimen>
        <Specimen label="Avatar 48 (phone menu)">
          <Avatar name="Imran" size={48} title="spec:avatar-48" />
        </Specimen>
        <Specimen label="Avatar 40 (web menu)">
          <Avatar name="Imran" size={40} title="spec:avatar-40" />
        </Specimen>
        <Specimen label="Avatar 36 (web pill, timeline)">
          <Avatar name="Raju" size={36} title="spec:avatar-36" />
        </Specimen>
        <Specimen label="Avatar 32 (web Confirmed card)">
          <Avatar name="Meena" size={32} title="spec:avatar-32" />
        </Specimen>
        <Specimen label="Avatar 28 (web tables, board, team)">
          <Avatar name="Salim" size={28} title="spec:avatar-28" />
        </Specimen>
        <Specimen label="Avatar 36, Hindi name">
          <Avatar name="राजू" size={36} title="spec:avatar-36-hi" />
        </Specimen>
      </SpecimenRow>

      <SpecimenRow>
        <Specimen label="TONE (light)">
          <SpecimenRow>
            {TONES.map((tone) => (
              <span
                key={tone}
                data-tone={tone}
                style={{
                  ...CHIP,
                  background: TONE[tone].soft,
                  border: `1px solid ${TONE[tone].line}`,
                  color: TONE[tone].text,
                }}
              >
                {tone}
              </span>
            ))}
          </SpecimenRow>
        </Specimen>
        <Specimen label="TONE_DARK" surface="dark">
          <SpecimenRow>
            {TONES.map((tone) => (
              <span
                key={tone}
                data-tone={tone}
                style={{
                  ...CHIP,
                  background: TONE_DARK[tone].soft,
                  border: `1px solid ${TONE_DARK[tone].line}`,
                  color: TONE_DARK[tone].text,
                }}
              >
                {tone}
              </span>
            ))}
          </SpecimenRow>
        </Specimen>
      </SpecimenRow>

      <SpecimenRow>
        <Specimen label="kk-hover-primary / kk-disabled">
          <SpecimenRow>
            <button type="button" className="kk-hover-primary" style={PRIMARY_56}>
              Get OTP
            </button>
            <button type="button" className="kk-hover-primary" style={PRIMARY_56} disabled>
              Get OTP
            </button>
          </SpecimenRow>
        </Specimen>
        <Specimen label="kk-hover-surface">
          <button type="button" className="kk-hover-surface" style={SECONDARY_56}>
            Type
          </button>
        </Specimen>
        <Specimen label="kk-hover-dark" surface="dark">
          <button type="button" className="kk-hover-dark" style={DARK_40}>
            Type
          </button>
        </Specimen>
        <Specimen label="kk-dot kk-dot-2 kk-dot-3 / kk-rec">
          <SpecimenRow>
            <span className="kk-dot" style={DOT} />
            <span className="kk-dot kk-dot-2" style={DOT} />
            <span className="kk-dot kk-dot-3" style={DOT} />
            <span className="kk-rec" style={{ ...DOT, background: "var(--data-coral)" }} />
          </SpecimenRow>
        </Specimen>
        <Specimen label="kk-field (focus the input)">
          <label
            className="kk-field"
            style={{
              display: "inline-flex",
              height: "40px",
              padding: "0 12px",
              border: "1px solid var(--line-strong)",
              borderRadius: "8px",
              alignItems: "center",
            }}
          >
            <VisuallyHidden>Search</VisuallyHidden>
            <input
              type="search"
              placeholder="Search"
              style={{
                border: "0",
                fontFamily: "inherit",
                fontSize: "14px",
                background: "transparent",
              }}
            />
          </label>
        </Specimen>
      </SpecimenRow>

      <SpecimenRow>
        <Specimen label="VisuallyHidden (a label with hidden text)">
          <label style={{ display: "flex" }}>
            <VisuallyHidden>Question</VisuallyHidden>
            <input type="text" placeholder="Ask about your money" />
          </label>
        </Specimen>
        <Specimen label="Modal (portalled, scrim closes)">
          <button type="button" style={DEMO_BUTTON} onClick={() => setModalOpen(true)}>
            Open modal
          </button>
          <Modal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            label="Sample sheet"
            scrim={{ position: "fixed", inset: "0", background: SCRIM }}
            style={SHEET}
            className="kk-sheet-up"
          >
            <p style={{ margin: "0", fontSize: "16px" }}>A Modal with the phone scrim.</p>
            <button type="button" style={DEMO_BUTTON} onClick={() => setModalOpen(false)}>
              Close
            </button>
          </Modal>
        </Specimen>
        <Specimen label="Popover (Escape, outside press)">
          <div style={{ position: "relative" }}>
            <button
              type="button"
              ref={anchor}
              style={DEMO_BUTTON}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              Open popover
            </button>
            <Popover
              open={menuOpen}
              onClose={() => setMenuOpen(false)}
              anchorRef={anchor}
              role="menu"
              aria-label="Sample menu"
              style={MENU}
            >
              <button type="button" role="menuitem" style={DEMO_BUTTON}>
                My work
              </button>
              <button type="button" role="menuitem" style={DEMO_BUTTON}>
                Log out
              </button>
            </Popover>
          </div>
        </Specimen>
        <Specimen label="useKeyboardInset()">
          <span style={{ fontSize: "14px" }}>{`${inset}px`}</span>
        </Specimen>
      </SpecimenRow>

      <Specimen label="Font proofs (open one; compare with fidelity.mjs)">
        <SpecimenRow>
          {Object.keys(PROOFS).map((name) => (
            <a key={name} href={`/dev/kit?proof=${name}`} style={{ fontSize: "14px" }}>
              {name}
            </a>
          ))}
        </SpecimenRow>
      </Specimen>
    </KitSection>
  );
}
```

`SRC/features/dev/kit/KitGallery.jsx`:

```jsx
import { useSearchParams } from "react-router-dom";
import { FONT } from "@/components/ts/tokens.js";
import { useLang } from "@/i18n/index.jsx";
import { KitSection } from "./frame.jsx";
import MobileSection from "./MobileSection.jsx";
import { PROOFS } from "./proof/index.js";
import SharedSection from "./SharedSection.jsx";
import WebSection from "./WebSection.jsx";

const SECTIONS = [
  ["shared", SharedSection],
  ["mobile", MobileSection],
  ["web", WebSection],
];

const ROOT = {
  minHeight: "100vh",
  boxSizing: "border-box",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: FONT,
  padding: "24px",
};
const HEAD = { display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" };
const TITLE = { margin: "0", fontSize: "22px", fontWeight: "600", flex: "1" };
const LANG = {
  height: "32px",
  padding: "0 12px",
  borderRadius: "6px",
  border: "1px solid var(--line)",
  fontFamily: "inherit",
  fontSize: "14px",
  cursor: "pointer",
};

/**
 * The kit gallery, DEV only (/dev/kit; ARCHITECTURE.md 9.3). `?only=shared|mobile|web` shows one
 * section; `?proof=<board>` shows one font-proof board alone, at the page's top left, for
 * fidelity.mjs. The language buttons switch the sample words of parts that take strings.
 */
export default function KitGallery() {
  const [params] = useSearchParams();
  const { lang, setLang } = useLang();
  const proof = params.get("proof");
  if (proof) {
    const Proof = PROOFS[proof];
    return Proof ? <Proof /> : <p role="alert">{`Unknown proof "${proof}"`}</p>;
  }
  const only = params.get("only");
  const shown = SECTIONS.filter(([id]) => !only || id === only);
  return (
    <div style={ROOT} data-kit-lang={lang}>
      <div style={HEAD}>
        <h1 style={TITLE}>KaamKosh kit</h1>
        {["hi", "en"].map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={lang === code}
            onClick={() => setLang(code)}
            style={{
              ...LANG,
              background: lang === code ? "var(--primary-soft)" : "var(--surface)",
            }}
          >
            {code === "hi" ? "हिं" : "EN"}
          </button>
        ))}
      </div>
      {shown.length ? (
        shown.map(([id, Section]) => <Section key={id} />)
      ) : (
        <KitSection id="none" title={`No section "${only}"`} />
      )}
    </div>
  );
}
```

`SRC/routes.jsx`: exactly two edits, nothing else in the file changes.

Edit 1, the React import (line 2) becomes:

```jsx
import { Fragment, lazy, Suspense } from "react";
```

and right after the line `export { sectionsFor, useSections };` add:

```jsx

// The kit gallery (ARCHITECTURE.md 9.3), only while developing: never in a production build.
const KitGallery = import.meta.env.DEV
  ? lazy(() => import("@/features/dev/kit/KitGallery.jsx"))
  : null;
```

Edit 2, inside `AppRoutes`, immediately before `<Route path="*" element={<Home />} />`:

```jsx
      {KitGallery ? (
        <Route
          path="/dev/kit"
          element={
            <Suspense fallback={null}>
              <KitGallery />
            </Suspense>
          }
        />
      ) : null}
```

Open `http://localhost:5173/dev/kit` in the fidelity tool (step 11) or a browser: the page shows "KaamKosh kit", two language buttons, the "Both platforms (ts)" section, and the two placeholder sections.

### Step 11. Prove the fonts and the stylesheet (owner decision D2: stop if this fails)

Run the six comparisons of section 9.1 now. Each must meet the "done" rule of 9.1. If any matched text has a `size:` difference, or `fontFamily` differs, the fonts do not match the artboards: STOP here, do not try other font files or weights, and report the six `report.txt` files (section 11). A difference only in `position:` of matched text with no `size:` difference is also a failure (it means a box above it differs): stop and report it the same way.

Then run the Avatar check of section 9.2.

### Step 12. Brand icons

Write `FE/public/favicon.svg` (replace the whole file):

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <title>KaamKosh</title>
  <rect width="512" height="512" rx="128" fill="#0f766e"/>
  <g transform="translate(115.2 115.2) scale(11.7333)" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
    <path d="M12 19v3"/>
  </g>
</svg>
```

(`rx="128"` is 10/40 of 512, the radius of `BrandMark40` in `en-login`; the mic is 22/40 of the side, scale 281.6/24 = 11.7333, offset (512 - 281.6) / 2 = 115.2, stroke 2 in icon units, as drawn.)

Save this script as `$SP/tmp/F1A/brand-icons.mjs` and run it; it overwrites the four PNGs in `FE/public/`:

```js
// Draws the PNG app icons from public/favicon.svg (the brand mark) in headless Chrome.
// Usage: node brand-icons.mjs <tools dir> <frontend public dir>
import { readFileSync } from "node:fs";
import { join } from "node:path";

const [tools, pub] = process.argv.slice(2);
const { chromium } = await import(join(tools, "node_modules/playwright-core/index.mjs"));
const mark = readFileSync(join(pub, "favicon.svg"), "utf8");
// The Apple icon is full bleed: iOS rounds the corners itself.
const square = mark.replace('rx="128"', 'rx="0"');
const ICONS = [
  ["favicon-48.png", 48, mark],
  ["icon-192.png", 192, mark],
  ["icon-512.png", 512, mark],
  ["apple-touch-icon.png", 180, square],
];

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [file, size, svg] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  const sized = svg.replace('width="512" height="512"', `width="${size}" height="${size}"`);
  await page.setContent(
    `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block}</style>${sized}`,
  );
  await page.screenshot({
    path: join(pub, file),
    omitBackground: true,
    clip: { x: 0, y: 0, width: size, height: size },
  });
  console.log(`wrote ${file} (${size}x${size})`);
}
await browser.close();
```

```bash
node <scratch>/tmp/F1A/brand-icons.mjs <scratch>/tools <repo>/frontend/public
file <repo>/frontend/public/*.png
```

Expected: `apple-touch-icon.png` 180 x 180, `favicon-48.png` 48 x 48, `icon-192.png` 192 x 192, `icon-512.png` 512 x 512. Open `icon-192.png` with the Read tool: a teal rounded square with a white microphone in the middle.

### Step 13. Tests, then the full checks

Write the tests of section 8, run section 9.3 and 9.4, then fill in the hand-over.

### States, interactions and accessibility of this step's parts

There is no screen here; the parts' states are part of their contracts (section 5). In short: `Icon` and span `Avatar` are `aria-hidden`; the button `Avatar` takes its name from `aria-label`; `Modal` is `role="dialog"` named by `label` or `labelledBy`, traps focus, Escape closes; `Popover` carries the caller's `role` (`"menu"`) and `aria-label`, Escape and an outside press close it, focus goes in on open and back to the anchor on close; `VisuallyHidden` text is read by screen readers and invisible. Disabled and busy controls everywhere use `disabled` or `kk-disabled` + `aria-busy` (ARCHITECTURE.md 10.18). There is no loading, empty or error state in this step.

Behaviour carried over from the old app, and where it now lives: the avatar letter rule (`lib/format.js initial`, unchanged); modal sheet rules (`components/kk/Sheet.jsx Sheet` -> `Modal`); pop-up focus rules (`components/kk/Sheet.jsx Popup` -> `Popover`); keyboard inset (`features/job/NameEditor.jsx` -> `useKeyboardInset`); the 2px focus ring on every control (old `index.css :focus-visible`, now `var(--focus)`); reduced motion (old `index.css` media query, now also `html[data-still]`); `pb-safe`/`pt-safe` (now `kk-safe-bottom`/`kk-safe-top`).

---

## 7. Strings

You own one strings file, `SRC/strings/base.js`. The mechanism (frontend-map.md 4.2 and 4.3) is unchanged: a file exports `{ hi: {...}, en: {...} }` with flat dotted keys; `src/strings/index.js` picks it up by itself; `t(key, vars)` replaces `{name}` holes from `vars`. There is no plural engine: English counts use `unit.job.one` / `unit.job.many` through `jobsCount()` (Hindi is always `{n} job`). Values are the artboards' words exactly as `node $T/artboard.mjs texts <name>` prints them, including the mixed script of the Hindi set ("Parts का wait", "Customer ने मना किया") and English words the hi artboards keep ("Late", "Complete", "Confirm", "Wiring", "Brakes"). Copy the file below as it is (the Devanagari was checked code point by code point against the artboards: `ग़` is U+0917 U+093C, `क़` in `बाक़ी` likewise with its nukta).

Where each value comes from (artboard: hi line of `texts`): brand: `login` ("KaamKosh", "काम संभालें, काम याद रखें, काम साबित करें"); action: `imran-history` (OK / ठीक है), `imran-saved` (Undo / हटाएँ), `replies` (Yes / हाँ), `meena-home` (No / नहीं), `empty-jobs` (Type / लिखें, Speak / बोलिए), `network` (Retry / फिर भेजें), `no-mic` (Send / भेजें), `signup-kind` (Back / पीछे), `meena-job137` (Cancel / रहने दें), `imran-menu` aria-label (Close / बंद करें); status: `raju-jobs` and `raju-job141` (New / नया, In progress / काम चालू, Waiting for parts / Parts का wait, Late / Late, Completed / Complete, Confirmed / Confirm, Repeat / दोबारा, Removed / हटाया); pay: `imran-jobs` (Paid / मिले, Pending / बाक़ी), `web-imran-hisaab` button (Received / मिल गए); stamp: `raju-mera-kaam` (Self recorded / खुद दर्ज, Employer attested / मालिक की पुष्टि); reason: `meena-job137` (Customer said no / Customer ने मना किया, Amount is wrong / Amount ग़लत है, Not needed / ज़रूरत नहीं); worktype: `imran-hisaab` (Wiring, MCB and fuse / MCB और fuse, Fan / पंखा, Geyser, Other work / दूसरे काम) and `meena-hisaab` (Service, Brakes, Clutch, Battery); trade: `imran-jobs` header (Electrician / इलेक्ट्रीशियन), `raju-passport` (Vehicle technician / गाड़ी mechanic); unit: `imran-hisaab` ("21 jobs · ₹679 per job" / "21 job · ₹679 प्रति job"); date: `imran-jobs` (Today / आज, Yesterday / कल); err.network: `network` (No network / Network नहीं है). Not drawn, decided here: `action.tryAgain`, `pay.partial`, the work types `switch_socket`, `inverter_battery`, `lights`, `chain_tyres`, `body` (wording of `shared/workTypes.ts`), `trade.general` (wording of `shared/trades.ts`), `date.tomorrow`, `err.tryAgain`, `err.notLoaded`.

```js
// Words two or more owners use (ARCHITECTURE.md 7.2, foundation F1A). Values are the artboards' own
// words ("artboard.mjs texts <name>"); "not drawn" marks a value decided in the F1A brief.
// Until F2 deletes the old strings files, an old key of the same name (action.ok, action.undo...)
// still wins in the glob order; nothing new reads these keys before F2.
export default {
  hi: {
    "brand.name": "KaamKosh",
    "brand.tagline": "काम संभालें, काम याद रखें, काम साबित करें",

    "action.ok": "ठीक है",
    "action.undo": "हटाएँ",
    "action.yes": "हाँ",
    "action.no": "नहीं",
    "action.type": "लिखें",
    "action.speak": "बोलिए",
    "action.retry": "फिर भेजें",
    "action.tryAgain": "फिर कोशिश करें",
    "action.send": "भेजें",
    "action.back": "पीछे",
    "action.cancel": "रहने दें",
    "action.close": "बंद करें",

    "status.new": "नया",
    "status.in_progress": "काम चालू",
    "status.waiting_parts": "Parts का wait",
    "status.completed": "Complete",
    "status.late": "Late",
    "status.repeat": "दोबारा",
    "status.confirmed": "Confirm",
    "status.removed": "हटाया",

    "pay.paid": "मिले",
    "pay.pending": "बाक़ी",
    "pay.partial": "कुछ मिले",
    "pay.received": "मिल गए",

    "stamp.self": "खुद दर्ज",
    "stamp.employer": "मालिक की पुष्टि",

    "reason.customer_refused": "Customer ने मना किया",
    "reason.wrong_amount": "Amount ग़लत है",
    "reason.not_needed": "ज़रूरत नहीं",

    "worktype.wiring": "Wiring",
    "worktype.mcb_fuse": "MCB और fuse",
    "worktype.fan": "पंखा",
    "worktype.appliance": "Geyser",
    "worktype.switch_socket": "Switch और socket",
    "worktype.inverter_battery": "Inverter और battery",
    "worktype.lights": "बत्ती",
    "worktype.brakes": "Brakes",
    "worktype.clutch_gears": "Clutch",
    "worktype.battery_electrical": "Battery",
    "worktype.chain_tyres": "Chain और tyre",
    "worktype.engine_oil": "Service",
    "worktype.body": "Body",
    "worktype.other": "दूसरे काम",

    "trade.vehicle": "गाड़ी mechanic",
    "trade.electrician": "इलेक्ट्रीशियन",
    "trade.general": "दूसरा काम",

    "unit.job.one": "1 job",
    "unit.job.many": "{n} job",
    "unit.perJob": "{amount} प्रति job",

    "date.today": "आज",
    "date.yesterday": "कल",
    "date.tomorrow": "कल",

    "err.network": "Network नहीं है",
    "err.tryAgain": "कुछ गड़बड़ हुई। फिर कोशिश करें।",
    "err.notLoaded": "यह खुल नहीं पाया।",
  },
  en: {
    "brand.name": "KaamKosh",
    "brand.tagline": "Manage work, remember work, prove work",

    "action.ok": "OK",
    "action.undo": "Undo",
    "action.yes": "Yes",
    "action.no": "No",
    "action.type": "Type",
    "action.speak": "Speak",
    "action.retry": "Retry",
    "action.tryAgain": "Try again",
    "action.send": "Send",
    "action.back": "Back",
    "action.cancel": "Cancel",
    "action.close": "Close",

    "status.new": "New",
    "status.in_progress": "In progress",
    "status.waiting_parts": "Waiting for parts",
    "status.completed": "Completed",
    "status.late": "Late",
    "status.repeat": "Repeat",
    "status.confirmed": "Confirmed",
    "status.removed": "Removed",

    "pay.paid": "Paid",
    "pay.pending": "Pending",
    "pay.partial": "Part paid",
    "pay.received": "Received",

    "stamp.self": "Self recorded",
    "stamp.employer": "Employer attested",

    "reason.customer_refused": "Customer said no",
    "reason.wrong_amount": "Amount is wrong",
    "reason.not_needed": "Not needed",

    "worktype.wiring": "Wiring",
    "worktype.mcb_fuse": "MCB and fuse",
    "worktype.fan": "Fan",
    "worktype.appliance": "Geyser",
    "worktype.switch_socket": "Switch and socket",
    "worktype.inverter_battery": "Inverter and battery",
    "worktype.lights": "Lights",
    "worktype.brakes": "Brakes",
    "worktype.clutch_gears": "Clutch",
    "worktype.battery_electrical": "Battery",
    "worktype.chain_tyres": "Chain and tyres",
    "worktype.engine_oil": "Service",
    "worktype.body": "Body",
    "worktype.other": "Other work",

    "trade.vehicle": "Vehicle technician",
    "trade.electrician": "Electrician",
    "trade.general": "Other work",

    "unit.job.one": "1 job",
    "unit.job.many": "{n} jobs",
    "unit.perJob": "{amount} per job",

    "date.today": "Today",
    "date.yesterday": "Yesterday",
    "date.tomorrow": "Tomorrow",

    "err.network": "No network",
    "err.tryAgain": "Something went wrong. Try again.",
    "err.notLoaded": "Couldn’t load this.",
  },
};
```

Usage notes for later steps (they are part of the contract): `t("unit.perJob", { amount: money(679) })` gives "₹679 per job" / "₹679 प्रति job". Use `jobsCount()` / `moneyJobs()` instead of `unit.job.*` wherever a formatter fits. `action.retry` ("फिर भेजें", resend) is only for resending a voice action; a failed page load uses `action.tryAgain`.

---

## 8. Tests

### 8.1 How to render

No shared helper. Kit tests import the component file directly and use `render`, `renderHook`, `screen`, `fireEvent`, `act`, `cleanup` from `@testing-library/react` and `describe`, `it`, `expect`, `vi`, `afterEach` from `vitest`. Call `cleanup()` in `afterEach` (this project's Vitest has no globals, so Testing Library does not clean up by itself). Assert roles, names, text and `data-*` attributes; never assert a style or a class name. jsdom has no layout: nothing about sizes is tested here (fidelity does that).

Two jsdom facts the tests below already handle: Radix registers its outside-press listener on the next tick after opening (await one `setTimeout(0)` inside `act`), and in jsdom it sees a press outside only as a `pointerdown` followed by a `click` on the scrim.

### 8.2 Files to write (complete content)

`SRC/components/ts/kit.test.jsx` (23 cases: Icon 4, VisuallyHidden 2, Avatar 3, Modal 7, Popover 4, useKeyboardInset 2, tones 1):

```jsx
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Avatar } from "./Avatar.jsx";
import { ICON_NAMES, Icon } from "./Icon.jsx";
import { ICON_NODES } from "./iconNodes.js";
import { Modal } from "./Modal.jsx";
import { Popover } from "./Popover.jsx";
import { TONE, TONE_DARK, TONES } from "./tokens.js";
import { useKeyboardInset } from "./useKeyboardInset.js";
import { VisuallyHidden } from "./VisuallyHidden.jsx";

// Radix registers its outside-press listener on the next tick after opening.
const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

// In jsdom Radix sees a press outside only as a pointerdown followed by a click.
function pressScrim() {
  const scrim = document.querySelector('[data-part="scrim"]');
  fireEvent.pointerDown(scrim);
  fireEvent.click(scrim);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function ModalHarness({ scrimTap, onClose, host = null, labelledBy }) {
  return (
    <Modal
      open
      onClose={onClose}
      host={host}
      label="Account"
      labelledBy={labelledBy}
      scrim={{ position: "fixed", inset: "0" }}
      scrimTap={scrimTap}
    >
      {labelledBy ? <h2 id={labelledBy}>Saved</h2> : null}
      <button type="button">OK</button>
    </Modal>
  );
}

function PopoverHarness({ onClose: spy = () => {} }) {
  const anchor = useRef(null);
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" ref={anchor} onClick={() => setOpen((v) => !v)}>
        Menu
      </button>
      <input aria-label="Elsewhere" />
      <Popover
        open={open}
        anchorRef={anchor}
        onClose={() => {
          spy();
          setOpen(false);
        }}
        role="menu"
        aria-label="Account"
      >
        <button type="button">हिं</button>
        <button type="button" role="menuitem">
          My work
        </button>
      </Popover>
    </div>
  );
}

describe("Icon", () => {
  it("knows the 40 icons the artboards draw", () => {
    expect(ICON_NAMES).toHaveLength(40);
    expect(ICON_NAMES).toContain("mic");
    expect(ICON_NAMES).toContain("user-check");
  });

  it("draws an icon's own paths, hidden from screen readers", () => {
    const { container } = render(<Icon name="car" size={18} stroke="#5c5c5c" strokeWidth={1.75} />);
    const svg = container.querySelector("svg");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("data-icon")).toBe("car");
    expect(svg.getAttribute("width")).toBe("18");
    expect(svg.getAttribute("stroke")).toBe("#5c5c5c");
    expect(svg.getAttribute("stroke-width")).toBe("1.75");
    expect(svg.children).toHaveLength(ICON_NODES.car.length);
  });

  it("draws every name", () => {
    for (const name of ICON_NAMES) {
      const { container, unmount } = render(<Icon name={name} />);
      expect(container.querySelector("svg").children).toHaveLength(ICON_NODES[name].length);
      unmount();
    }
  });

  it("draws nothing for an unknown name and says so", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(<Icon name="no-such-icon" />);
    expect(container.querySelector("svg")).toBeNull();
    expect(spy).toHaveBeenCalled();
  });
});

describe("VisuallyHidden", () => {
  it("keeps the text for screen readers in a span", () => {
    render(<VisuallyHidden>Question</VisuallyHidden>);
    expect(screen.getByText("Question").tagName).toBe("SPAN");
  });

  it("takes another element and its props", () => {
    render(
      <VisuallyHidden as="h2" id="t">
        Title
      </VisuallyHidden>,
    );
    expect(screen.getByRole("heading", { name: "Title" }).id).toBe("t");
  });
});

describe("Avatar", () => {
  it("shows the first letter, hidden from screen readers", () => {
    const { container } = render(<Avatar name="Raju" size={28} />);
    const mark = container.querySelector("span");
    expect(mark.textContent).toBe("R");
    expect(mark.getAttribute("aria-hidden")).toBe("true");
    expect(mark.getAttribute("data-size")).toBe("28");
  });

  it("takes a whole Devanagari syllable", () => {
    const { container } = render(<Avatar name="राजू" size={36} />);
    expect(container.querySelector("span").textContent).toBe("रा");
  });

  it("is the header's account button when asked", () => {
    const onClick = vi.fn();
    render(<Avatar name="Imran" as="button" aria-label="Account menu" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Account menu" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.textContent).toBe("I");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("Modal", () => {
  it("is a dialog named by its label", () => {
    render(<ModalHarness onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Account" })).toBeTruthy();
  });

  it("can be named by a visible heading", () => {
    render(<ModalHarness onClose={() => {}} labelledBy="head" />);
    expect(screen.getByRole("dialog").getAttribute("aria-labelledby")).toBe("head");
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(<ModalHarness onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on a scrim press when scrimTap is close", async () => {
    const onClose = vi.fn();
    render(<ModalHarness onClose={onClose} scrimTap="close" />);
    await tick();
    pressScrim();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ignores a scrim press when scrimTap is none", async () => {
    const onClose = vi.fn();
    render(<ModalHarness onClose={onClose} scrimTap="none" />);
    await tick();
    pressScrim();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("draws inside its host", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    render(<ModalHarness onClose={() => {}} host={host} />);
    expect(host.querySelector('[role="dialog"]')).toBeTruthy();
    host.remove();
  });

  it("draws nothing while closed", () => {
    render(
      <Modal open={false} onClose={() => {}} label="Account">
        <p>inside</p>
      </Modal>,
    );
    expect(screen.queryByText("inside")).toBeNull();
  });
});

describe("Popover", () => {
  it("opens with focus on its first menu item", () => {
    render(<PopoverHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("menu", { name: "Account" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "My work" }));
  });

  it("does not pull focus out of a box being typed in", () => {
    render(<PopoverHarness />);
    const box = screen.getByRole("textbox", { name: "Elsewhere" });
    box.focus();
    act(() => {
      screen.getByRole("button", { name: "Menu" }).click();
    });
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(document.activeElement).toBe(box);
  });

  it("closes on Escape and gives focus back to the anchor", () => {
    const onClose = vi.fn();
    render(<PopoverHarness onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Menu" }));
  });

  it("closes on a press outside, not on a press inside or on the anchor", () => {
    const onClose = vi.fn();
    render(<PopoverHarness onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.pointerDown(screen.getByRole("menuitem", { name: "My work" }));
    fireEvent.pointerDown(screen.getByRole("button", { name: "Menu" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("useKeyboardInset", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is 0 without visualViewport", () => {
    vi.stubGlobal("visualViewport", undefined);
    const { result } = renderHook(() => useKeyboardInset());
    expect(result.current).toBe(0);
  });

  it("measures what the keyboard covers and follows it", () => {
    const listeners = {};
    const view = {
      height: 500,
      offsetTop: 0,
      addEventListener: (type, fn) => {
        listeners[type] = fn;
      },
      removeEventListener: () => {},
    };
    vi.stubGlobal("visualViewport", view);
    vi.stubGlobal("innerHeight", 800);
    const { result } = renderHook(() => useKeyboardInset());
    expect(result.current).toBe(300);
    view.height = 800;
    act(() => listeners.resize());
    expect(result.current).toBe(0);
  });
});

describe("tones", () => {
  it("has the same six tones light and dark, each with soft, line and text", () => {
    expect(Object.keys(TONE)).toEqual(TONES);
    expect(Object.keys(TONE_DARK)).toEqual(TONES);
    for (const name of TONES) {
      expect(Object.keys(TONE[name])).toEqual(["soft", "line", "text"]);
      expect(Object.keys(TONE_DARK[name])).toEqual(["soft", "line", "text"]);
    }
  });
});
```

Append to `SRC/lib/format.test.js`: add the new names to its import list (the full list after your edit, sorted as Biome sorts it: `ago, chartMonth, clock24, countdown, dateLabel, dateTime, dayHeader, dayLabel, dueLabel, dueText, groupMobile, initial, istDay, jobsCount, money, moneyJobs, monthDay, monthYear, phoneLabel, plateLabel, rangeLabel, timeLabel, visitOrdinal, weekdayDate, whenShort`), keep the existing `describe("format", …)` block exactly as it is, and add this block at the end of the file (13 cases):

```js
// ---- Added in F1A: the formats of the new canvas (now = Sat 28 Nov 2026, 11:30 India). ----
describe("format (canvas)", () => {
  const now = new Date("2026-11-28T06:00:00.000Z");

  it("writes the 24-hour clock", () => {
    expect(clock24("2026-11-28T06:10:00.000Z")).toBe("11:40");
    expect(clock24("2026-11-28T03:45:00.000Z")).toBe("09:15");
    expect(clock24("2026-11-28T12:35:00.000Z")).toBe("18:05");
  });

  it("writes weekday dates and day headers", () => {
    expect(weekdayDate("en", "2026-11-28T06:00:00.000Z")).toBe("Sat, Nov 28");
    expect(weekdayDate("hi", "2026-11-28")).toBe("शनि, 28 नवंबर");
    expect(dayHeader("en", "2026-11-28T03:00:00.000Z", now)).toBe("Today · Sat, Nov 28");
    expect(dayHeader("en", "2026-11-27T03:00:00.000Z", now)).toBe("Yesterday · Fri, Nov 27");
    expect(dayHeader("en", "2026-11-25", now)).toBe("Wed, Nov 25");
    expect(dayHeader("hi", "2026-11-28T03:00:00.000Z", now)).toBe("आज · शनि, 28 नवंबर");
    expect(dayHeader("hi", "2026-11-27", now)).toBe("कल · शुक्र, 27 नवंबर");
  });

  it("writes month and day, long and short", () => {
    expect(monthDay("en", "2026-11-27")).toBe("Nov 27");
    expect(monthDay("hi", "2026-11-27")).toBe("27 नवंबर");
    expect(monthDay("hi", "2026-11-26", { short: true })).toBe("26 नवं");
    expect(monthDay("hi", "2026-08-12", { short: true })).toBe("12 अग");
    expect(monthDay("hi", "2026-03-03", { short: true })).toBe("3 मार्च");
  });

  it("writes a date with its time", () => {
    expect(dateTime("en", "2026-11-28T06:10:00.000Z")).toBe("Sat, Nov 28 · 11:40");
    expect(dateTime("hi", "2026-11-28T06:10:00.000Z")).toBe("शनि, 28 नवंबर · 11:40");
    expect(dateTime("en", "2026-11-28T06:10:00.000Z", { comma: true })).toBe("Sat, Nov 28, 11:40");
  });

  it("writes when something happened", () => {
    const thu = new Date("2026-11-26T06:00:00.000Z");
    expect(whenShort("en", "2026-11-28T04:35:00.000Z", now)).toBe("10:05");
    expect(whenShort("en", "2026-11-21T12:35:00.000Z", thu)).toBe("Sat 18:05");
    expect(whenShort("hi", "2026-11-21T12:35:00.000Z", thu)).toBe("शनि 18:05");
    expect(whenShort("en", "2026-11-20T10:35:00.000Z", now)).toBe("Nov 20 16:05");
  });

  it("writes months with their year", () => {
    expect(monthYear("en", "2026-08-03T06:00:00.000Z")).toBe("Aug 2026");
    expect(monthYear("en", "2026-11", { long: true })).toBe("November 2026");
    expect(monthYear("hi", "2026-06")).toBe("जून 2026");
    expect(monthYear("hi", "2026-11", { short: true })).toBe("नवं 2026");
  });

  it("writes spans of days", () => {
    expect(rangeLabel("en", "2026-11-01", "2026-11-28")).toBe("Nov 1 – 28, 2026");
    expect(rangeLabel("hi", "2026-11-01", "2026-11-28")).toBe("1 – 28 नवंबर 2026");
    expect(rangeLabel("en", "2026-10-01", "2026-10-31", { year: false })).toBe("Oct 1 – 31");
    expect(rangeLabel("en", "2026-06-01", "2026-11-28", { year: false })).toBe("Jun 1 – Nov 28");
    expect(rangeLabel("hi", "2026-06-01", "2026-11-28", { year: false })).toBe("1 जून – 28 नवंबर");
    expect(rangeLabel("en", "2025-12-20", "2026-01-05")).toBe("Dec 20, 2025 – Jan 5, 2026");
    expect(rangeLabel("hi", "2025-12-20", "2026-01-05")).toBe("20 दिसंबर 2025 – 5 जनवरी 2026");
    expect(rangeLabel("en", "2026-11-28", "2026-11-28")).toBe("Nov 28, 2026");
  });

  it("labels chart months", () => {
    const months = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
    expect(chartMonth("en", "2026-06")).toBe("Jun");
    expect(chartMonth("hi", "2026-09", "long")).toBe("सितंबर");
    expect(months.map((m) => chartMonth("hi", m, "short")).join(", ")).toBe(
      "जून, जुलाई, अगस्त, सितं, अक्टू, नवं",
    );
  });

  it("writes due days, plain and as a phrase", () => {
    expect(dueText("en", "2026-11-28", now)).toBe("Today");
    expect(dueText("en", "2026-11-29", now)).toBe("Tomorrow");
    expect(dueText("en", "2026-11-30", now)).toBe("Mon");
    expect(dueText("en", "2026-11-26", now)).toBe("Nov 26");
    expect(dueText("en", "2026-12-05", now)).toBe("Dec 5");
    expect(dueText("hi", "2026-11-29", now)).toBe("कल");
    expect(dueText("hi", "2026-11-26", now, { short: true })).toBe("26 नवं");
    expect(dueText("en", "2026-11-28", now, { phrase: true })).toBe("Due today");
    expect(dueText("en", "2026-11-29", now, { phrase: true })).toBe("Due tomorrow");
    expect(dueText("en", "2026-11-30", now, { phrase: true })).toBe("Due Mon");
    expect(dueText("en", "2026-11-26", now, { phrase: true })).toBe("Due Nov 26");
    expect(dueText("hi", "2026-11-28", now, { phrase: true })).toBe("आज तक");
    expect(dueText("hi", "2026-11-30", now, { phrase: true })).toBe("सोम तक");
    expect(dueText("hi", "2026-11-26", now, { phrase: true })).toBe("26 नवंबर तक");
    expect(dueText("en", "2026-11-26", now, { phrase: "lower" })).toBe("due Nov 26");
    expect(dueText("hi", "2026-11-27", now, { phrase: "lower", short: true })).toBe("27 नवं तक");
    expect(dueText("en", null, now)).toBe("");
  });

  it("writes how long ago", () => {
    expect(ago("en", "2026-11-28T05:59:40.000Z", now)).toBe("just now");
    expect(ago("en", "2026-11-28T05:58:00.000Z", now)).toBe("2 min ago");
    expect(ago("en", "2026-11-28T05:00:00.000Z", now)).toBe("1 hr ago");
    expect(ago("en", "2026-11-26T05:00:00.000Z", now)).toBe("2 days ago");
    expect(ago("hi", "2026-11-28T05:58:00.000Z", now)).toBe("2 मिनट पहले");
    expect(ago("hi", "2026-11-28T05:00:00.000Z", now)).toBe("1 घंटा पहले");
    expect(ago("hi", "2026-11-28T03:00:00.000Z", now)).toBe("3 घंटे पहले");
  });

  it("counts jobs and money", () => {
    expect(jobsCount("en", 1)).toBe("1 job");
    expect(jobsCount("en", 2)).toBe("2 jobs");
    expect(jobsCount("hi", 2)).toBe("2 job");
    expect(moneyJobs("en", 1450, 2)).toBe("₹1,450 · 2 jobs");
    expect(moneyJobs("hi", 1450, 2)).toBe("₹1,450 · 2 job");
  });

  it("writes visit ordinals", () => {
    expect(visitOrdinal("en", 3)).toBe("3rd visit");
    expect(visitOrdinal("en", 11)).toBe("11th visit");
    expect(visitOrdinal("en", 22)).toBe("22nd visit");
    expect(visitOrdinal("hi", 3)).toBe("तीसरी visit");
    expect(visitOrdinal("hi", 5)).toBe("5वीं visit");
  });

  it("writes mobiles and plates", () => {
    expect(groupMobile("9000000001")).toBe("90000 00001");
    expect(groupMobile("900")).toBe("900");
    expect(phoneLabel("9000000001")).toBe("+91 90000 00001");
    expect(phoneLabel("+919000000001")).toBe("+91 90000 00001");
    expect(phoneLabel(null)).toBe("");
    expect(plateLabel("1234")).toBe("···· 1234");
    expect(plateLabel(null)).toBe("");
  });
});
```

`SRC/lib/device.test.js` (4 cases):

```js
import { afterEach, describe, expect, it } from "vitest";
import { forgetMobile, rememberedMobile, rememberMobile } from "./device.js";

afterEach(() => localStorage.clear());

describe("device", () => {
  it("remembers the ten digits of a mobile", () => {
    rememberMobile("9000000001");
    expect(rememberedMobile()).toBe("9000000001");
    expect(localStorage.getItem("kk.mobile")).toBe('"9000000001"');
  });

  it("keeps the last ten digits of a +91 number", () => {
    rememberMobile("+91 90000 00002");
    expect(rememberedMobile()).toBe("9000000002");
  });

  it("forgets on log out, and knows nothing at first", () => {
    expect(rememberedMobile()).toBeNull();
    rememberMobile("9000000001");
    forgetMobile();
    expect(rememberedMobile()).toBeNull();
  });

  it("does not keep a number that is not ten digits", () => {
    rememberMobile("12345");
    expect(rememberedMobile()).toBeNull();
  });
});
```

`SRC/lib/download.test.js` (1 case):

```js
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveBlob } from "./download.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("saveBlob", () => {
  it("clicks a temporary download link and revokes its address", () => {
    vi.useFakeTimers();
    URL.createObjectURL = vi.fn(() => "blob:kk/1");
    URL.revokeObjectURL = vi.fn();
    const clicked = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click() {
      clicked.push({ href: this.getAttribute("href"), download: this.download });
    });
    saveBlob("kaamkosh-jobs.csv", new Blob(["a,b"], { type: "text/csv" }));
    expect(clicked).toEqual([{ href: "blob:kk/1", download: "kaamkosh-jobs.csv" }]);
    expect(document.querySelector("a[download]")).toBeNull();
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:kk/1");
  });
});
```

`SRC/strings/base.test.js` (4 cases; also covers `labels.js`):

```js
import { describe, expect, it } from "vitest";
import { jobsCount } from "@/lib/format.js";
import { WORK_TYPE_IDS, workTypeKey } from "@/lib/labels.js";
import base from "./base.js";

describe("strings/base.js", () => {
  it("has every key in both languages, none empty", () => {
    expect(Object.keys(base.hi).sort()).toEqual(Object.keys(base.en).sort());
    for (const lang of ["hi", "en"]) {
      for (const [key, value] of Object.entries(base[lang])) {
        expect(value, `${lang} ${key}`).toBeTruthy();
      }
    }
  });

  it("counts jobs the way jobsCount() does", () => {
    for (const lang of ["hi", "en"]) {
      expect(base[lang]["unit.job.one"]).toBe(jobsCount(lang, 1));
      expect(base[lang]["unit.job.many"].replace("{n}", "4")).toBe(jobsCount(lang, 4));
    }
  });

  it("labels every work type, trade and reason the API sends", () => {
    for (const id of WORK_TYPE_IDS) expect(base.en[workTypeKey(id)], id).toBeTruthy();
    for (const id of ["vehicle", "electrician", "general"]) {
      expect(base.en[`trade.${id}`]).toBeTruthy();
    }
    for (const id of ["customer_refused", "wrong_amount", "not_needed"]) {
      expect(base.en[`reason.${id}`]).toBeTruthy();
    }
  });

  it("reads an unknown work type as other work", () => {
    expect(workTypeKey("wiring")).toBe("worktype.wiring");
    expect(workTypeKey("rocket_repair")).toBe("worktype.other");
    expect(workTypeKey(undefined)).toBe("worktype.other");
  });
});
```

### 8.3 Existing tests that must keep passing (you change none of them)

All 22 test files present at commit ed608ab: `src/routes.test.jsx`, `src/session/session.test.jsx`, `src/session/appUpdate.test.js`, `src/api/index.test.js`, `src/api/live/http.test.js`, `src/api/live/index.test.js`, `src/api/live/normalize.test.js`, `src/api/mock/flows.test.js`, `src/api/mock/handlers.test.js`, `src/api/mock/parser.test.js`, `src/lib/format.test.js` (old cases), `src/speech/capabilities.test.js`, `src/features/voice/voiceReducer.test.js`, `src/features/voice/VoiceProvider.test.jsx`, `src/features/voice/views.test.jsx`, `src/components/kk/parts.test.jsx`, `src/layouts/shell.test.jsx`, `src/features/job/job.test.jsx`, `src/features/jobs/jobs.test.jsx`, `src/features/mywork/mywork.test.jsx`, `src/features/start/start.test.jsx`, `src/features/summary/SummaryPage.test.jsx`. (Run `find <repo>/frontend/src -name "*.test.*" | sort` to list what exists now; F3 may have added `src/data/derive.test.js` and new cases in `src/api/**`: those are F3's.) This step deletes and rewrites no test.

Expected numbers when only your files changed (verified on a copy of ed608ab): 26 test files and 571 tests, all passing (526 old + 23 kit + 13 format + 4 device + 1 download + 4 base). F3's work running beside you adds to both numbers; report what you see.

---

## 9. Verification

Shell variables for every command below:

```bash
SP=<scratch>
T=$SP/tools
```

### 9.1 Font and stylesheet proofs (six artboards, one command each)

```bash
node $T/fidelity.mjs compare --file en-login.dc.html      --url "http://localhost:5173/dev/kit?proof=en-login"      --lang en --out $SP/tmp/F1A/proof-en-login
node $T/fidelity.mjs compare --file hi-login.dc.html      --url "http://localhost:5173/dev/kit?proof=hi-login"      --lang hi --out $SP/tmp/F1A/proof-hi-login
node $T/fidelity.mjs compare --file en-empty-jobs.dc.html --url "http://localhost:5173/dev/kit?proof=en-empty-jobs" --lang en --out $SP/tmp/F1A/proof-en-empty-jobs
node $T/fidelity.mjs compare --file hi-empty-jobs.dc.html --url "http://localhost:5173/dev/kit?proof=hi-empty-jobs" --lang hi --out $SP/tmp/F1A/proof-hi-empty-jobs
node $T/fidelity.mjs compare --file en-web-login.dc.html  --url "http://localhost:5173/dev/kit?proof=en-web-login"  --lang en --out $SP/tmp/F1A/proof-en-web-login
node $T/fidelity.mjs compare --file hi-web-login.dc.html  --url "http://localhost:5173/dev/kit?proof=hi-web-login"  --lang hi --out $SP/tmp/F1A/proof-hi-web-login
```

No `--login` (the gallery needs none), no `--touch`, no `--w/--h` (the tool uses each artboard's frame: 390 x 844 for the phone boards, 1440 x 900 for the web boards), no `--full`. For each one, open `artboard.png` and `app.png` with the Read tool and look at them side by side, then read `report.txt`. A proof is done when all of these hold (they are ARCHITECTURE.md 9.1's five points for a page whose markup is the artboard's own):

1. Every text is matched: "Text only in the ARTBOARD (0)" and "Text only in the APP (0)".
2. "Matched text whose style/box/ancestor boxes differ": no entry has a line other than `ancestor …` lines, and every `ancestor` line is between `<x-dc> vs <div>` (the artboard's `x-dc` element against the app's `#root`) or `<body> vs <body>` (the app's body is `var(--shell)`, the artboard's is white). Any `size:`, `position:`, `fontFamily`, `fontSize`, `fontWeight`, `lineHeight`, `letterSpacing` or `color` line is a failure.
3. Icons: the line `== Icons: artboard N, app N ==` has equal numbers and no line under it.
4. The pixel diff line says under 0.5% and `diff.png` shows no shape (antialiasing specks only).
5. No "APP CONSOLE ERRORS" block. (The Hindi boards show no clipped text the hi artboard does not show: that is point 2 again.)

A failure stops the step (step 11 of section 6). Expected result, measured while writing this brief: Inter 400/500/600 and Instrument Serif 400 render to the same 0.01px in both, Noto Sans Devanagari within 0.01px (the tool tolerates 1px).

### 9.2 Kit gallery checks

Avatar boxes and the state classes:

```bash
node $T/fidelity.mjs app --url "http://localhost:5173/dev/kit?only=shared" --w 1440 --h 900 --full --out $SP/tmp/F1A/gallery-shared
node -e 'const d=require(process.argv[1]); for (const e of d.elements) if (e.attrs && e.attrs.title && e.attrs.title.startsWith("spec:")) console.log(e.attrs.title, e.rect.w+"x"+e.rect.h, e.styles.fontSize, e.styles.fontWeight, e.styles.backgroundColor, e.styles.color)' $SP/tmp/F1A/gallery-shared/app.json
```

Expected, line for line:

```
spec:avatar-48-button 48x48 18px 600 rgb(236, 244, 243) rgb(20, 20, 20)
spec:avatar-48 48x48 18px 600 rgb(236, 244, 243) rgb(20, 20, 20)
spec:avatar-40 40x40 19px 600 rgb(236, 244, 243) rgb(20, 20, 20)
spec:avatar-36 36x36 17px 600 rgb(236, 244, 243) rgb(20, 20, 20)
spec:avatar-32 32x32 15px 600 rgb(236, 244, 243) rgb(20, 20, 20)
spec:avatar-28 28x28 13px 600 rgb(236, 244, 243) rgb(20, 20, 20)
spec:avatar-36-hi 36x36 17px 600 rgb(236, 244, 243) rgb(20, 20, 20)
```

Hover and disabled:

```bash
node $T/fidelity.mjs app --url "http://localhost:5173/dev/kit?only=shared" --w 1440 --h 900 --full \
  --do "hover:[data-specimen='kk-hover-primary / kk-disabled'] button >> nth=0" --out $SP/tmp/F1A/gallery-hover
node -e 'const d=require(process.argv[1]); for (const e of d.elements) if (e.text==="Get OTP") console.log(e.styles.backgroundColor, e.styles.opacity)' $SP/tmp/F1A/gallery-hover/app.json
```

Expected: `rgb(14, 106, 99) 1` (the hovered button: `--primary-hover`) then `rgb(15, 118, 110) 0.5` (the disabled one: no hover, dimmed).

Then open `$SP/tmp/F1A/gallery-shared/app.png` with the Read tool and check by eye: 40 icons with their names, seven avatars, six light and six dark tone chips, the class specimens, the hidden-label input, the Modal and Popover buttons, the six proof links. Open the Modal and the Popover once in a browser (or with `--do "click:text=Open modal"` and `--do "click:text=Open popover"` captures) and check that the scrim covers the page, the sheet slides up, and the menu shows two items.

### 9.3 Tests and lint, scoped to this step

```bash
cd <repo>/frontend
npx vitest run src/components/ts src/lib src/strings
# expected: 5 files (kit.test.jsx, format.test.js, device.test.js, download.test.js, base.test.js), 51 tests, all passing

cd <repo>
npx biome check frontend/index.html frontend/vite.config.js frontend/src/index.css frontend/src/main.jsx frontend/src/routes.jsx frontend/src/lib frontend/src/strings/base.js frontend/src/strings/base.test.js frontend/src/components/ts frontend/src/features/dev
# expected: no error (warnings lint/complexity/noImportantStyles on index.css only)
```

### 9.4 Whole frontend, build, and `npm run check`

```bash
cd <repo>
npm test -w frontend
npm run build -w frontend
ls frontend/dist/assets | grep -c '\.woff2$'          # expected: 15
grep -l "KitGallery\|ProofEnLogin" frontend/dist/assets/*.js   # expected: no output (the gallery is not in a production build)
grep -o '"theme_color":"#101010"' frontend/dist/manifest.webmanifest   # expected: one line
npm run check
```

Expected: every frontend test passes; the build passes and its output lists the three font families' `.woff2` files (2 Inter, 9 Noto Sans Devanagari, 4 Instrument Serif); `npm run check` passes. Failures that are NOT yours and that you report without fixing: anything under `backend/`, `shared/` or `infra/` (for example backend tests that need a Postgres `DATABASE_URL`), and anything in `frontend/src/api/**` or `frontend/src/data/**` (step F3, running beside you). Every failure in a file you own, and every failure in the 22 old test files of section 8.3, is yours: fix it within your files, or stop and report it if it cannot be fixed there.

The old screens look wrong in a browser after this step (no preflight, no old theme colours): that is expected and is not checked (ARCHITECTURE.md 8.2 F1). Their tests still pass because jsdom does not lay out.

---

## 10. Pitfalls

1. **Do not add a reset.** No `@import "tailwindcss"` (it loads preflight), no `* { box-sizing: border-box }`, no `line-height`, `font-size` or border colour on `html`/`body`/`*`. The artboards render on browser defaults; a 36px circle with a 1px border is 38px, and that is right.
2. **Fonts.** Do not import `@fontsource-variable/inter` (its CSS registers "Inter Variable", which nothing asks for); the two `@font-face` rules in `index.css` are the only Inter rules. Never write `font-weight: 700` anywhere: only 400, 500 and 600 exist in the artboards. Do not download font files by hand or link Google Fonts.
3. **Old strings win for now.** `t("action.ok")` still returns the old "ठीक है"/"OK" of `common.js` and `t("status.completed")` the old "पूरा"/"Done" until F2 deletes the old files. Do not edit `common.js` to "fix" that, and do not rename `base.js` keys to dodge it.
4. **`money()` is pinned.** `money(125000)` must stay `"₹125,000"` (old test). Do not add lakh grouping.
5. **`format.js` is append-only.** Existing functions (`dateLabel` writes "Tue, 24 Nov", `timeLabel` is 12-hour) are used by the old UI and the mock; the new ones sit beside them with new names.
6. **`iconNodes.js` and the proof boards are generated.** Copy and run the scripts; never edit them by hand. A proof board that fails Biome means the script was not used: rerun it.
7. **Radix in jsdom.** A scrim press is `pointerDown` then `click`, after one tick (section 8.1). Do not "fix" `Modal` to make a different event sequence work in tests.
8. **Biome a11y.** Every `<button>` needs `type="button"`; every `biome-ignore` needs a reason after the colon; components defined inside `describe` fail `noComponentHookFactories` (the test harnesses are top-level for that reason). Run Biome on exactly your files; never `biome check --write .` (it would rewrite F3's files).
9. **`kk-btn-reset` on the avatar button.** It is there because six phone artboards draw the avatar as an `<a>`; without it the button's default padding and font leak in. Do not remove it.
10. **Things that look shared but are not.** The 48 span avatar has no `color` and no `flex: none`; the 40/36/32/28 ones have both. The phone scrim is `0.5`, the web scrim `0.55`. Keep them apart exactly as given.
11. **Live data and sample data**: not relevant to this step (the proofs render the artboards' own sample text). Do not compare kit specimens with live screens.
12. **Concurrency.** F3 edits `src/api/**` and `src/data/**` and may run `npm test` at the same time. A failing F3 test is not yours (section 9.4). Never revert, stash or format their files, and never run `git checkout`, `git stash`, `git reset` or `npm ci`.
13. **`lucide-react` stays installed** until F2 (30 old files import it). Removing it breaks the build.

---

## 11. Hand-over

Return exactly this report (fill every line; write "none" where nothing applies):

```
F1A hand-over

Starting state (section 2.2): <ok | stopped: command and output>
Baseline before changes: Test Files <n> passed, Tests <n> passed

Files changed:
  <path>  <created | edited | regenerated>      (one line per file of section 3)

Dependencies: added @fontsource-variable/inter@<v>, @fontsource/noto-sans-devanagari@<v>, @fontsource/instrument-serif@<v>; removed class-variance-authority, tw-animate-css, tailwind-merge
Inter unicode-range copied from the package unchanged: <yes | no: what differed>

Font and stylesheet proofs (9.1):
  en-login        <matched | differences: list from report.txt>   pixel diff <x%>
  hi-login        <…>
  en-empty-jobs   <…>
  hi-empty-jobs   <…>
  en-web-login    <…>
  hi-web-login    <…>
Avatar boxes (9.2): <all 7 lines as expected | lines that differ>
Hover / disabled (9.2): <as expected | what was printed>
Gallery screenshot checked by eye: <yes, with notes>

Tests (8, 9.3, 9.4):
  scoped run: <files> files, <n> tests, <all passed | failures>
  npm test -w frontend: Test Files <n>, Tests <n>, <all passed | failures with file names>
  npm run build -w frontend: <ok | error>; woff2 files: <n>; gallery in dist: <no | yes>
  npm run check: <passed | failed: each failure, and whose it is (F1A / F3 / backend / other)>
  biome on F1A files: <no errors | errors>

Foundation issues found (file, artboard, proof): <none | list>
Not done: <none | list with the reason>
```
