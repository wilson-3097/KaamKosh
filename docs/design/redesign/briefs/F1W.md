# Brief F1W: the web kit (`src/components/ts/w/` and `src/components/ts/w/dark/`)

Paths used below. `REPO = <repo>`. `FE = REPO/frontend`. `SRC = FE/src` (every path that starts with `src/` means `FE/src/`). `SP = <scratch>`. `T = SP/tools`. `W = SP/tmp/F1W` (your scratch folder: every capture, every generated file and every note you write goes there, nowhere else). `REF = SP/tmp/briefs/F1W/proto/src` (a reference copy of every file this brief asks you to create, written and linted while this brief was written; section 6 prints the same code in full).

Rules that hold for the whole brief:

- You are a foundation engineer. You change only the files of section 3. You never start, stop or rebuild a server (the canvas at `http://localhost:4310` and the app at `http://localhost:5173` are already running). You never touch the backend.
- Where this brief prints code, you write that code exactly (you may only let `npx biome check --write` reformat it). Where it prints a style object, you copy it exactly: same properties, same values, same order. You never "improve" a value, never convert `"12px"` to `12`, never add a property the artboard does not draw.
- When something this brief relies on is missing or different from what section 4 says, you stop and report it in the hand-over (section 11). You do not create or change files outside section 3 to make up for it.

---

## 1. Goal

Build every part of the web kit of ARCHITECTURE.md section 2.5: the light parts in `src/components/ts/w/` (buttons, badges, page head and columns, cards, tables, filters, stats, bars, person chip, brand mark) and the always-dark assistant-card parts in `src/components/ts/w/dark/` (panel shell and header, dark buttons, mic and send buttons, composer, reply pieces), each lifted verbatim from the artboards, with a vitest file and a section of the DEV kit gallery at `/dev/kit` that draws every part with the artboards' sample words. Later steps (F2's web shell, F4's voice panel, units U6 to U11) build every web screen from these parts and are written against section 5 of this brief, word for word.

Artboards this brief reproduces (part by part, not whole screens). The app shows them in the kit gallery at `http://localhost:5173/dev/kit` (DEV only, no login needed), one frame per artboard, each frame a `<section aria-label="kit w/<frame>">`, in the language stored on the device (`--lang en|hi` of the fidelity tool). Each frame draws, inside a 1368px-wide box (the white sheet's content width at a 1440 window), the kit parts of that artboard with the artboard's own sample words, in the same columns the artboard puts them in:

| Frame (`kit w/…`) | Artboards (EN and HI) | Parts proven there |
|---|---|---|
| `jobs` | `en-web-imran-jobs.dc.html`, `hi-web-imran-jobs.dc.html` | WBrandMark 32, WPageHead (plain), WButton secondary 40 / secondary 32 / ghost 32 link, WToolbar, WPillRow, WFilterPill on/off, WSearchField, WTableFrame, WTable 720, WTHead, WTh left/right, WTd left/right/highlight, WGroupRow, WBadge success/warning/primary, WColumns, WMain, WSide, WCard 20/10, WCardHead with action, WMiniStat, PanelShell, PanelHeader voice, ReplyCardShell 12, ReplyIconChip success, FactRows, FactRow, DarkButton secondary/primary, PanelMicRow, MicButton52, DarkComposer, SendButton40, Kbd |
| `job` | `en-web-raju-job141.dc.html`, `hi-web-raju-job141.dc.html` | WPageHead (back, number, badges, actions), WBackLink, WBadge neutral, WStatGroup, WStatTile small, WStatDivider, WCard 16/14, WCard 20/4, WButton ghost 32 button, ContextChip, ReplyIconChip neutral |
| `customer` | `en-web-imran-customer.dc.html`, `hi-web-imran-customer.dc.html` | WPageHead (back, no badges), WCard 20/14, WCardHead with subtitle and badge action, WIconButton edit28 |
| `hisaab` | `en-web-imran-hisaab.dc.html`, `hi-web-imran-hisaab.dc.html` | WPageHead with WMonthSelect, WStatGroup with icon tiles, sub lines and a link tile, WCardHead with subtitle, WLegend, WTwinBarChart, WTable 420, WBarCell, PanelShell without label, PanelHeader ask, PanelMicRow with the Ask placeholder, MicButton52 (button form) |
| `home` | `en-web-meena-home.dc.html`, `hi-web-meena-home.dc.html` | WStatTile info/danger/warning/primary chips, WButton primary 40 / secondary 40 link / secondary 32 link, WCard 20/14 overflow, WCard 20/8, WCard 20/6, WPersonChip, WTable 760 |
| `rajujobs` | `en-web-raju-jobs.dc.html`, `hi-web-raju-jobs.dc.html` | WTable 900, WBadgeGroup, WBadge info/danger, WPersonChip |
| `board` | `en-web-meena-board.dc.html`, `hi-web-meena-board.dc.html` | WSegmented "view" |
| `menu` | `en-web-imran-menu.dc.html`, `hi-web-imran-menu.dc.html` | WSegmented "fill" |
| `ask` | `en-web-imran-ask.dc.html`, `hi-web-imran-ask.dc.html` | WButton ghost 40, WButton secondary 40 link, WCard narrow 18/12, WCard narrow 16/14 |
| `login` | `en-web-login.dc.html`, `hi-web-login.dc.html` | WBrandMark 36, WButton primary 44 |
| `passport` | `en-web-passport.dc.html`, `hi-web-passport.dc.html` | WBrandMark 28 with a child |
| `mywork` | `en-web-raju-mywork.dc.html`, `hi-web-raju-mywork.dc.html` | WButton primary 40 link, WStatTile with success/info chips, WPillRow with counted WFilterPills |
| `states` | `en-web-voice-states.dc.html`, `hi-web-voice-states.dc.html` | ReplyIconChip in all six dark tones, JobChoiceList, JobChoiceRow, ReplyCardShell 10 |
| `meenahisaab` | `en-web-meena-hisaab.dc.html`, `hi-web-meena-hisaab.dc.html` | SuggestionList, SuggestionChip (the `<button>` form) |
| `salim` | `en-web-salim-history.dc.html`, `hi-web-salim-history.dc.html` | DarkButton secondary as a link |
| `listening` | `en-web-listening.dc.html`, `hi-web-listening.dc.html` | PanelShell ring |

No artboard is a screen of this step: the screens are built by later units. "Done" for this step is the kit check of section 9 (every part's subtree equal to the artboard element it was lifted from, in both languages), the vitest file of section 8, and `npm run check`.

---

## 2. Before you start

### 2.1 Read, in this order

1. This whole brief once, before writing anything.
2. `SP/specs/ARCHITECTURE.md` lines 15 to 39 (section 1.1 and 1.2: inline style objects copied from the generated JSX, no CSS reset, the eight conventions every kit file follows), lines 214 to 251 (section 1.5: the `kk-` classes you put on elements and what each does), lines 255 to 299 (section 2 intro, 2.1 Icon, 2.2 tones), lines 336 to 366 (section 2.5: the parts you build, the source of truth for names) and lines 850 to 852 (section 9.3: the kit gallery). Where section 2.5 and this brief differ, this brief wins (it carries decisions made after section 2.5 was written; each is listed in section 10 "Decisions you do not revisit").
3. `SP/specs/design-web-raju.md` "Box-model traps" (search for `### Box-model traps`): which elements are content-box on purpose. You copy those strings as they are; nothing sets `box-sizing` globally.
4. `SP/tools/README.md`: how `artboard.mjs` and `fidelity.mjs` work.
5. `REF` (the reference files listed in section 3): compare them with section 6 while you work. They are identical in content.

You do NOT need to read the design specs end to end. Their "Component inventory" sections were turned into the code of section 6.

### 2.2 Commands to run first

```bash
SP=<scratch>
T=$SP/tools; W=$SP/tmp/F1W; mkdir -p $W/jsx $W/texts
cd <repo>/canvas
for b in web-imran-jobs web-raju-job141 web-imran-customer web-imran-hisaab web-meena-home web-raju-jobs web-meena-board web-imran-menu web-imran-ask web-login web-passport web-raju-mywork web-voice-states web-salim-history web-listening web-meena-hisaab web-meena-late web-meena-cost; do
  node $T/artboard.mjs jsx en-$b.dc.html > $W/jsx/en-$b.jsx
  node $T/artboard.mjs jsx hi-$b.dc.html > $W/jsx/hi-$b.jsx
  node $T/artboard.mjs texts $b > $W/texts/$b.txt
done
cd <repo> && git status --short && npm test -w frontend 2>&1 | tail -5
```

Write down the test count that last command prints (the baseline; it goes in the hand-over).

### 2.3 Confirm the earlier steps are in place

F1W runs after F1A (stylesheet, tokens, fonts, Icon, tones, shared parts, gallery shell) and F3 (API seam), at the same time as F1M (phone kit). F1W does not use anything from F3 or F1M. Check each line below; if any check fails, stop and report it (section 11) instead of creating the missing piece.

```bash
cd <repo>/frontend
grep -n "export function Icon" src/components/ts/Icon.jsx                     # Icon({ name, size, stroke, strokeWidth, fill, style })
grep -n "export const ICON_NODES" src/components/ts/iconNodes.js
grep -n "export const TONE\b\|export const TONE =" src/components/ts/tokens.js  # TONE
grep -n "export const TONE_DARK" src/components/ts/tokens.js
grep -n "export function VisuallyHidden" src/components/ts/VisuallyHidden.jsx
grep -n "export function Avatar" src/components/ts/Avatar.jsx
grep -n "kk-btn-reset\|kk-hover-primary\|kk-hover-surface\|kk-hover-dark\|kk-disabled\|kk-field\|\.dk::placeholder" src/index.css
grep -n '"brand.name"' src/strings/base.js
ls src/features/dev/kit/ && grep -rn "dev/kit" src/routes.jsx src/features/dev 2>/dev/null
for n in hash lock undo-2 circle-help plus pencil triangle-alert mic-off wifi-off shield-check history package indian-rupee wallet clock list chart-column calendar search chevron-left chevron-right check x users link volume-2 send mic message-circle rotate-ccw wrench user-check; do grep -q "\"$n\"" src/components/ts/iconNodes.js || echo "MISSING ICON $n"; done
```

What each must show:

| Check | Expected | If not |
|---|---|---|
| `Icon.jsx` | `export function Icon(` with props `name, size, stroke, strokeWidth, fill, style`; renders `<svg aria-hidden="true">` | stop, report |
| `iconNodes.js` | `export const ICON_NODES` and no `MISSING ICON` line | stop, report |
| `tokens.js` | exports `TONE` and `TONE_DARK` with the six keys `success, info, warning, danger, primary, neutral`, each `{ soft, line, text }`, values exactly as ARCHITECTURE.md lines 282 to 297 (`TONE_DARK.neutral.text` is `"#d4d4d4"`) | stop, report |
| `VisuallyHidden.jsx` | `export function VisuallyHidden({ children })` rendering a span with `position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)` | stop, report |
| `Avatar.jsx` | `export function Avatar({ name, size, as, ...rest })` that draws the 28px size as `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; flex: none; border-radius: 999px; background: var(--primary-soft); color: var(--ink); font-size: 13px; font-weight: 600` with the name's first letter | stop, report |
| `index.css` | the classes `kk-btn-reset`, `kk-hover-primary`, `kk-hover-surface`, `kk-hover-dark`, `kk-disabled`, `kk-field`, and the rule `.dk::placeholder{color:#a6a6a6}` | stop, report |
| `base.js` | a key `"brand.name"` with value `KaamKosh` in both languages | stop, report |
| gallery | a folder `src/features/dev/kit/` holding F1A's gallery shell and a placeholder for the web section, and a DEV-only route `/dev/kit` | see below |

The web gallery placeholder. This brief expects F1A to have left `src/features/dev/kit/KitSectionW.jsx` with a default export (a component with no props) that the gallery shell renders. If that file exists, it is yours: you replace its content (step 6.20). If it does not exist, run `grep -rln -i "F1W\|web" src/features/dev/kit/`: if exactly one file there is F1A's placeholder for the web section (its comment says so), that file is yours under its own name and you keep its export name and kind (default or named); write the gallery code of step 6.20 into it. If there is no such file, or more than one candidate, stop and report it.

Also run `npm run check` once from `REPO` before you change anything and note any failures (they are not yours; list them in the hand-over).

---

## 3. Files you own

| Path (`src/…`) | Action | Content |
|---|---|---|
| `components/ts/w/WButton.jsx` | create | `WButton`: light buttons primary 40 / 44, secondary 40 / 32, ghost 40 / 32, as button, router link or anchor |
| `components/ts/w/WIconButton.jsx` | create | `WIconButton`: the 28px pencil button of the customer field cards |
| `components/ts/w/WBadge.jsx` | create | `WBadge` (six tones, 24px) and `WBadgeGroup` (the 4px wrapping badge row) |
| `components/ts/w/WBackLink.jsx` | create | `WBackLink`: chevron + label link above a page title |
| `components/ts/w/WPage.jsx` | create | `WPageHead`, `WColumns`, `WMain`, `WSide` |
| `components/ts/w/WCard.jsx` | create | `WCard` (nine drawn padding/gap variants) and `WCardHead` |
| `components/ts/w/WTable.jsx` | create | `WTableFrame`, `WTable`, `WTHead`, `WTh`, `WTd`, `WGroupRow` |
| `components/ts/w/WFilters.jsx` | create | `WToolbar`, `WPillRow`, `WFilterPill`, `WSegmented`, `WSearchField`, `WMonthSelect` |
| `components/ts/w/WStats.jsx` | create | `WStatGroup`, `WStatTile`, `WStatDivider`, `WMiniStat` |
| `components/ts/w/WBars.jsx` | create | `WBarCell`, `WTwinBarChart`, `WLegend`, `twinBarHeight` |
| `components/ts/w/WPerson.jsx` | create | `WPersonChip` |
| `components/ts/w/WBrand.jsx` | create | `WBrandMark` (32 / 36 / 28) |
| `components/ts/w/index.js` | create | barrel: every export above plus everything of `./dark/index.js` |
| `components/ts/w/dark/Panel.jsx` | create | `PanelShell`, `PanelHeader`, `PanelMark`, `PanelMicRow` |
| `components/ts/w/dark/DarkButton.jsx` | create | `DarkButton`, `MicButton52`, `SendButton40` |
| `components/ts/w/dark/DarkComposer.jsx` | create | `DarkComposer` |
| `components/ts/w/dark/ReplyParts.jsx` | create | `ReplyCardShell`, `ReplyIconChip`, `FactRows`, `FactRow`, `JobChoiceList`, `JobChoiceRow`, `ContextChip`, `Kbd`, `SuggestionList`, `SuggestionChip` |
| `components/ts/w/dark/index.js` | create | barrel of the dark parts |
| `components/ts/w/kit.w.test.jsx` | create | the web kit's vitest file (section 8) |
| `components/ts/w/gallery/samples.js` | create | the gallery's sample words, EN and HI, generated (step 6.19) |
| `components/ts/w/gallery/WKitFrames.jsx` | create | the gallery frames `kit w/…` (step 6.20) |
| `features/dev/kit/KitSectionW.jsx` (or the placeholder path found in 2.3) | rewrite | F1A's placeholder becomes `export default function KitSectionW() { return <WKitFrames />; }` |

You touch no other file.

Read-only neighbours you will be tempted to edit, and must not: `src/components/ts/Icon.jsx`, `iconNodes.js`, `tokens.js`, `VisuallyHidden.jsx`, `Avatar.jsx`, `Modal.jsx`, `Popover.jsx`, `index.js` (F1A owns them, including the barrel `src/components/ts/index.js`: you do NOT add the web kit to it), everything in `src/components/ts/m/` (F1M, working at the same time as you), `src/index.css` (F1A: a missing class is reported, never added), `src/strings/*` (no web kit word lives in a strings file: the kit takes every word as a prop), `src/features/dev/kit/*` other than the one placeholder file, `src/routes.jsx`, `src/layouts/*`, the old `src/components/kk/**` and every old page (F2 deletes them later; their tests must keep passing).

---

## 4. Contracts you consume

Nothing from the API seam, the data hooks, the voice provider or the session: the kit is pure presentation. It uses only these, all written by F1A (or older and unchanged):

| Import | From | Signature / content | Used by |
|---|---|---|---|
| `Icon` | `@/components/ts/Icon.jsx` | `Icon({ name, size = 24, stroke = "currentColor", strokeWidth = 2, fill = "none", style })` renders `<svg width height viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none", ...style }}>` with the paths of `ICON_NODES[name]`. You always pass `name`, `size`, `stroke`, `strokeWidth` exactly as section 6 writes them | every part with an icon |
| `TONE` | `@/components/ts/tokens.js` | `{ success, info, warning, danger, primary, neutral }`, each `{ soft, line, text }` CSS variable strings: `success: { soft: "var(--success-soft)", line: "var(--success-line)", text: "var(--success-text)" }`, the same pattern for `info`, `warning`, `danger`, `primary` (`var(--primary-soft)`, `var(--primary-line)`, `var(--primary-text)`), and `neutral: { soft: "var(--surface-subtle)", line: "var(--line)", text: "var(--ink-muted)" }` | `WBadge`, `WStatTile` chip |
| `TONE_DARK` | `@/components/ts/tokens.js` | same keys; `success/info/warning/danger` use the `-dark` variables (`var(--success-soft-dark)` …), `primary: { soft: "var(--primary-dark-soft)", line: "var(--primary-dark-line)", text: "var(--primary-dark-text)" }`, `neutral: { soft: "var(--shell-overlay)", line: "var(--shell-line)", text: "#d4d4d4" }` | `ReplyIconChip` |
| `VisuallyHidden` | `@/components/ts/VisuallyHidden.jsx` | `VisuallyHidden({ children })` renders `<span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>` | `WSearchField`, `WMonthSelect`, `DarkComposer` |
| `Avatar` | `@/components/ts/Avatar.jsx` | `Avatar({ name, size, as, ...rest })`; `size={28}` draws the 28px disc with `initial(name)` (13px / 600, `var(--primary-soft)` fill, `var(--ink)` letter) | `WPersonChip` |
| `Link` | `react-router-dom` | router link; `to`, `state` | `WButton`, `WBackLink`, `WStatTile`, `DarkButton` |
| `useLang` | `@/i18n/index.jsx` | `useLang()` returns `{ lang: "hi" | "en", chosen, setLang }` | gallery only (`WKitFrames`) |
| `LanguageProvider` | `@/i18n/index.jsx` | `LanguageProvider({ initial, children })` | tests only |
| classes in `src/index.css` | F1A (ARCHITECTURE.md 1.5) | `kk-hover-primary` (teal hover/pressed), `kk-hover-surface` (`--surface-hover` hover/pressed), `kk-hover-dark` (`--shell-high` hover/pressed), `kk-disabled` (opacity .5, not-allowed; also matched by `button:disabled`), `kk-field` (focus ring on a label whose input has `border: 0`), `.dk::placeholder{color:#a6a6a6}` (the dark input's placeholder colour; the input carries `className="dk"`) and the global `:focus-visible` ring | buttons, pills, fields |

String keys: none. The kit takes every word, aria-label and tooltip as a prop; the callers pass `t("…")` values from their own strings files. (The gallery's sample words live in `gallery/samples.js`, which is not a strings file and is not loaded by `src/strings/index.js`.)

---

## 5. Contracts you provide

This section is the contract every later brief is written against. It is final: the exports, the props, the defaults, the variant values and the behaviour below are exactly what the code of section 6 does. Import everything from one barrel:

```js
import { WButton, WCard, PanelShell /* … */ } from "@/components/ts/w/index.js";
// the dark parts are also importable alone:
import { DarkComposer } from "@/components/ts/w/dark/index.js";
```

`src/components/ts/index.js` (F1A's barrel) does NOT re-export the web kit. No part takes a colour or a size override: `style` exists only where listed, and only for layout a parent's markup puts on the part (`flex`, `alignSelf`, `margin`).

Common rules for every part:

- Icons are icon names (strings) from `ICON_NODES`; each part decides size, stroke and stroke width.
- `data-tone` (badge, stat chip, reply chip), `data-variant` / `data-size` (buttons), `data-card` (cards), `data-bar` (bar chart) are the test hooks; tests never read styles or classes.
- A part that renders a `<button>` always sets `type` (default `"button"`).

### 5.1 `WButton.jsx`

`WButton({ variant = "secondary", size = 40, stretch = false, icon, as, to, state, href, busy = false, disabled = false, type = "button", style, onClick, children, ...rest })`

| Prop | Values | Effect |
|---|---|---|
| `variant` | `"primary"` (teal, white label, primary shadow), `"secondary"` (white, `var(--line)` border, xs shadow), `"ghost"` (transparent, transparent border, no shadow) | look |
| `size` | primary: `40`, `44` (44 = full-width block: `width: 100%; height: 44px`, the login button); secondary: `40`, `32`; ghost: `40`, `32`. Any other value draws 40 | height and padding (`40`: `0 14px`; `32`: `0 12px`) |
| `stretch` | boolean | prepends `flex: 1 1 0` (shares a row equally) |
| `icon` | icon name | 16px, stroke width 2, stroke `#ffffff` (primary) or `var(--ink)`, before the label |
| element | `to` given: router `<Link to state>`; else `href` given: `<a href>`; else `<button type>`. `as` = `"button"`, `"link"`, `"a"` forces one | an `<a>`/`<Link>` uses the artboards' link string (no `font-family`, no `cursor`); a `<button>` appends `fontFamily: "inherit", cursor: "pointer"` |
| `disabled`, `busy` | boolean | button: `disabled` attribute (`busy` also `aria-busy="true"`); link: `aria-disabled="true"`, `tabIndex=-1`, click prevented; class `kk-disabled` instead of the hover class |
| `style` | object | spread last; layout only (`marginLeft: "auto"`, `alignSelf`) |
| `...rest` | `aria-*`, `id`, `target`, `rel`, `form`, `title`, `data-*` | passed to the element |

Hover classes: primary `kk-hover-primary`; secondary and ghost `kk-hover-surface`. Marks: `data-variant`, `data-size` (the size actually drawn).

Drawn uses (for later briefs): Export / Merge customer / Previous / Next / Copy link / Type instead = secondary 40 button; Open Hisaab / All job cards = secondary 40 link; Received / OK (row) / No / OK (cost) = secondary 32; Hisaab (This month card) = ghost 32 link; Show removed = ghost 32 button; Clear = ghost 40; OK all (n) / Allow mic / Ask / Start = primary 40 button; Open page = primary 40 link (`href`, `target="_blank"`); Log in = primary 44 (`type="submit"` in a form).

### 5.2 `WIconButton.jsx`

`WIconButton({ variant = "edit28", icon = "pencil", label, disabled = false, onClick, ...rest })`: a `<button type="button" aria-label={label}>`, 28×28, radius 6, transparent, icon 14px stroke `var(--ink-muted)` width 1.75. Only variant `"edit28"` exists (the 40px send button is `SendButton40`). Class `kk-hover-surface` (`kk-disabled` when disabled).

### 5.3 `WBadge.jsx`

- `WBadge({ tone = "neutral", icon, children })`: `<span data-tone>` 24px high, radius 6, `padding: 0 8px`, 13px / 600, `white-space: nowrap`, border / fill / text from `TONE[tone]`; `icon` 14px, width 2, in the tone's text colour. Tones: `"success" | "info" | "warning" | "danger" | "primary" | "neutral"`; any other value draws `neutral`.
- `WBadgeGroup({ children })`: `<div>` `display: flex; flex-wrap: wrap; gap: 4px` (a status badge and "Late" in a table cell or on a board card).

Drawn badge words → tone / icon (for later briefs): New info `plus`; In progress primary `wrench`; Waiting for parts warning `package`; Late danger `triangle-alert`; Completed success `check`; Confirmed success `shield-check`; Employer attested success `shield-check`; Self recorded info `user-check`; Paid success `wallet`; Pending warning `clock`; Just saved primary `check`; Just made primary `plus`; Awaiting OK primary `shield-check`; Cost request warning `indian-rupee`; Repeat neutral `rotate-ccw`; Removed neutral `x`.

### 5.4 `WBackLink.jsx`

`WBackLink({ to, state, children })`: router `<Link>`, `display: inline-flex; align-items: center; gap: 4px; font-size: 14px; color: var(--ink-muted); text-decoration: none`, `chevron-left` 16px stroke `var(--ink-muted)` width 1.75 before the label.

### 5.5 `WPage.jsx`

- `WPageHead({ title, number, subtitle, back, badges, actions, titleId })`. Renders the head row (`flex-wrap: wrap; align-items: flex-end; gap: 12px 24px`) = title block (`flex: 1; min-width: 240px`, column, gap 4) + actions row (`flex-wrap: wrap; align-items: center; gap: 8px`, always drawn, empty when `actions` is absent).
  - `title`: the `<h1>` content (24/32, 600). `titleId`: the h1's `id`.
  - `number` (string or number; drawn when not null/undefined): `<span>` in `var(--ink-muted)` before the title, then one space: `<h1><span>141</span>{" Sharma ji · Swift"}</h1>`.
  - `badges` (node): when given, the h1 and the badges share a wrapping row (`gap: 10px; align-items: center`).
  - `back` (`{ to, state, label }`): draws `WBackLink` above the title in a column with gap 6.
  - `subtitle` (node; drawn when not null/undefined): 14px `var(--ink-muted)` under the title.
- `WColumns({ children })`: `display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start`.
- `WMain({ children })`: `<div>` `flex: 999 1 560px; min-width: 0`, column, gap 16.
- `WSide({ label, children })`: `<aside aria-label={label}>` `flex: 1 1 352px; min-width: 0`, column, gap 16.

Responsive behaviour (from the artboards, nothing to add): the head wraps its actions under the title when there is no room; the two columns sit side by side while the sheet's content is at least 928px wide (a window of about 1000px) and the side column stays about 352px; below that the side column drops under the main one and both take the full width. Nothing is sticky.

### 5.6 `WCard.jsx`

- `WCard({ pad = "20px", gap = "14px", narrow = false, overflowVisible = false, as = "div", style, children, ...rest })`: white card, `1px solid var(--line)`, radius 12, column, `min-width: 0`. Allowed `pad`/`gap` pairs (anything else logs `console.error` in DEV and draws 20/14): `"20px"/"14px"`, `"20px"/"10px"`, `"20px"/"8px"`, `"20px"/"6px"`, `"20px"/"4px"`, `"16px"/"14px"`; with `narrow` (adds `max-width: 760px`): `"18px"/"12px"`, `"16px"/"14px"`; `overflowVisible` (adds `overflow: visible`) only with 20/14. `as`: `"div"`, `"section"`, `"article"`. Mark `data-card="<pad>/<gap>"` (numbers, e.g. `"20/10"`).
- `WCardHead({ title, subtitle, action, titleId })`: header row (`display: flex; align-items: center; gap: 12px; flex-wrap: wrap`) = text column (`flex: 1; min-width: 160px; gap: 2px`) holding the title `<span id={titleId}>` 16/500 and an optional subtitle 14px muted, then `action` (any node) at the right.

Card pairs per drawn card (for later briefs): 20/14 Selected job, All jobs here, Month by month, Work by type, Regular customers, Jobs by technician, Awaiting your OK, Updates, Public work page, Yours not the shop's, Work by type / Recent work (passport), Ask side cards, "Finished jobs" (empty page); 20/14 overflowVisible Cost requests; 20/10 Pending money (solo), This month, Confirmed; 20/8 With you, Pending money (manager); 20/6 Team today, Earlier visits (list); 20/4 Money; 16/14 Complaint, From Sharma ji, Earlier visits · Swift (table); narrow 18/12 Ask answer card; narrow 16/14 Ask not-available card.

### 5.7 `WTable.jsx`

- `WTableFrame({ children, ...rest })`: `<div>` `overflow-x: auto; border: 1px solid var(--line); border-radius: 12px; background: var(--surface)`. The table scrolls sideways inside it; the page never does.
- `WTable({ minWidth, label, children })`: `<table aria-label={label}>` `width: 100%; min-width: <n>px; border-collapse: collapse; font-family: inherit`. `minWidth` ∈ `300` (earlier visits), `420` (Hisaab / Ask bar tables, passport work by type), `480` (passport recent work), `560` (customer jobs), `640` (my work), `720` (solo jobs), `760` (awaiting OK), `900` (team jobs, late). Any other value logs in DEV and draws 720.
- `WTHead({ children })`: `<thead style={{ background: "var(--surface-subtle)" }}><tr>{children}</tr></thead>`.
- `WTh({ align = "left", children })`: `<th scope="col">` 36px high, `padding: 0 16px`, 13/500 muted, nowrap, bottom rule. `align="right"` for money columns. An empty `<WTh />` is the drawn empty header (checkbox and action columns).
- `WTd({ align = "left", highlight = false, colSpan, children })`: `<td>` `height: 36px; padding: 6px 16px` (a 48px row: content-box on purpose), 14px ink, `vertical-align: middle`, bottom rule. `highlight` fills `var(--primary-soft)` (put it on every cell of the just-saved or selected row).
- `WGroupRow({ colSpan, children })`: `<tr><td colSpan>` grey day row (`padding: 10px 16px`, `var(--surface-subtle)`, 13/600 muted, bottom rule).
- `<tbody>` and `<tr>` are plain elements written by the page. Cell content (time span, name, amount span, plates) is page markup copied from the artboard.

### 5.8 `WFilters.jsx`

- `WToolbar({ children })`: `display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px` (pills left, search right).
- `WPillRow({ children })`: `display: flex; flex-wrap: wrap; gap: 4px`.
- `WFilterPill({ active = false, count, onClick, children, ...rest })`: `<button type="button" aria-pressed>` 36px pill; active = `var(--primary-soft)` fill, `var(--primary-line)` border, `var(--primary-text)` text, white count chip; inactive = transparent, `var(--ink-muted)`, `var(--surface-subtle)` count chip, class `kk-hover-surface`. The count chip is drawn when `count` is not null/undefined (0 is drawn). Its accessible name is label + count ("All 94").
- `WSegmented({ items, value, onChange, label, variant = "view" })`: `items = [{ value, label, icon? }]`; a `<div role="group" aria-label={label}>` tray; one `<button type="button" aria-pressed>` per item; a click calls `onChange(item.value)` (also on the pressed one). `"view"`: inline tray, 32px tabs with the 16px icon (width 1.75) and the label, 500 (Table / Board). `"fill"`: full-width tray, equal 32px text buttons, 600, icons ignored (the account menu's हिं / EN; F2 uses it).
- `WSearchField({ value, onChange, label, placeholder, inputRef, ...inputProps })`: `<label class="kk-field">` 40px (border-box), `1px solid var(--line-strong)`, radius 8, `min-width: 220px`, `search` icon 16px, the hidden `label`, `<input type="search">`; `onChange(nextText)`; `placeholder` defaults to `label`; extra props (`name`, `autoComplete`, `onKeyDown`) go to the input.
- `WMonthSelect({ value, onChange, options, label })`: `<label class="kk-field">` 40px content-box (42px outer, as drawn), `1px solid var(--line)`, xs shadow, `calendar` 16px, the hidden `label`, a native `<select>` 14/500 with `options = [{ value, label }]` (newest first); `onChange(nextValue)`.

### 5.9 `WStats.jsx`

- `WStatGroup({ children })`: bordered wrapping strip (`display: flex; flex-wrap: wrap`, radius 12, white). Put `WStatDivider` between tiles yourself, exactly where the artboard draws them (between every two tiles).
- `WStatDivider()`: `<span aria-hidden="true">` `width: 0; align-self: stretch; border-left: 1px dashed var(--line)`.
- `WStatTile({ label, value, sub, icon, tone = "primary", to, small = false })`: tile `flex: 1 1 180px; min-width: 0; padding: 18px 20px`, column, gap 6; a `<div>`, or a router `<Link>` with `to` (same look, the text keeps its colour). Label row 14px muted; with `icon`, a 28px chip (content-box, 30 outer) `data-tone={tone}` in `TONE[tone]` with the icon 16px width 2 before the label. `value`: 28/34, 600, `-0.01em`, tabular; `small` wraps the value in a 20px span (words and dates on the job page). `sub`: 13px `var(--ink-subtle)` under the value. Tones: the six of `TONE` (unknown → primary).
- `WMiniStat({ label, value })`: column gap 2: 13px muted label, 22/600 value. The row around several (`display: flex; gap: 20px`, or the customer page's 3-column grid) is page markup.

### 5.10 `WBars.jsx`

- `WBarCell({ pct, value })`: `display: flex; align-items: center; gap: 10px; min-width: 160px`: an 8px `var(--surface-subtle)` track (flex 1) with a teal fill `pct`% wide (rounded, clamped to 0 to 100; the caller computes the share of the largest value), then `value` right-aligned in a 72px slot, 600, tabular.
- `WTwinBarChart({ months })`: `months = [{ key, label, earned, spent, earnedText, spentText }]`, oldest first. One column per month (`flex: 1; min-width: 0`): a 220px bar area with the earned bar (teal, value label 12/600 above) and the spent bar (`var(--data-orange)`, value label 12px muted above), 28px wide, radius `6px 6px 2px 2px`, then the month label 13px muted. Heights: `twinBarHeight(value, maxEarned)` where `maxEarned` is the largest `earned` of `months`. Bars carry `data-bar="earned" | "spent"`.
- `twinBarHeight(value, maxEarned)`: `round(value / maxEarned * 180)`, 0 when either is not above 0, never above 180.
- `WLegend({ items })`: `items = [{ label, color: "primary" | "orange" }]`; row `display: flex; gap: 16px`; each item a 10px swatch (radius 3) and the label 13px muted.

### 5.11 `WPerson.jsx`, `WBrand.jsx`

- `WPersonChip({ name })`: `<span>` `display: inline-flex; align-items: center; gap: 8px` = `Avatar` size 28 + `name` (text size and colour come from the parent).
- `WBrandMark({ size = 32, label, children })`: row `display: flex; align-items: center; gap: 10px` = teal mark with a white `mic` + the word `label` + `children`. `32`: mark 32px radius 8, mic 18, word 15/600 white (the dark top nav: F2). `36`: mark 36px radius 10, mic 20, word 16/600 `var(--ink-display)` (auth hero: U6). `28`: mark 28px radius 8, mic 16, word 14/600 ink (passport: U6 passes `<span style={{ fontSize: "14px", color: "var(--ink-muted)" }}>· Work record</span>` as children). Callers pass `label={t("brand.name")}`.

### 5.12 `dark/Panel.jsx`

- `PanelShell({ ring = false, label, children, ...rest })`: `<section aria-label={label}>` (no `aria-label` attribute when `label` is undefined: the Ask panel), `padding: 20px; border-radius: 16px`, the dark gradient, md shadow, white text, column, gap 14. `ring` puts the 4px `#0f766e55` ring in front of the shadow (listening).
- `PanelMark({ icon = "mic" })`: 32px teal disc, `aria-hidden`, white icon 16px width 2.
- `PanelHeader({ variant = "voice", mark, title, hint, hintTitle })`: row gap 10. `"voice"`: `PanelMark` (`mark` or `"mic"`), the title (flex 1, 16/500, white), and when `hint` is given the hint span (`title={hintTitle}`, 12px `var(--on-shell-muted)`, `volume-2` 14px width 1.75). `"ask"`: `PanelMark` (`mark` or `"message-circle"`) and the title (16/500, no flex, inherits white); `hint` is ignored.
- `PanelMicRow({ children })`: `display: flex; align-items: center; gap: 10px` (holds `MicButton52` and `DarkComposer`, or the composer alone in the no-mic state).

### 5.13 `dark/DarkButton.jsx`

- `DarkButton({ variant = "primary", icon, to, state, href, busy = false, disabled = false, onClick, children, ...rest })`: 40px, radius 8, 14/500, always `flex: 1 1 0` (one fills the row; two share it). `"primary"`: teal, primary shadow, class `kk-hover-primary`. `"secondary"`: `var(--shell-overlay)` fill, `var(--shell-line)` border, white, class `kk-hover-dark`. Icon 16px white width 2. Router `<Link>` with `to`, `<a>` with `href` (link string, no font-family / cursor), else `<button type="button">`. Disabled/busy as `WButton`.
- `MicButton52({ label, disabled = false, onClick, ...rest })`: `<button type="button" aria-label={label}>` 52px teal circle, primary shadow, `mic` 24px white width 2, class `kk-hover-primary`.
- `SendButton40({ label, disabled = false, onClick, ...rest })`: `<button type="button" aria-label={label}>` 40px square, radius 8, `var(--shell-high)`, `send` 18px white width 1.75.

The action row around reply buttons (`display: flex; gap: 8px`) is the caller's markup (U7).

### 5.14 `dark/DarkComposer.jsx`

`DarkComposer({ value, onChange, onSubmit, placeholder, label, sendLabel, inputRef, busy = false })`: a `<label class="kk-field">` (flex 1, `min-width: 0`, 52px, radius 12, `var(--shell-overlay)`, `var(--shell-line)` border) holding `VisuallyHidden` `label`, `<input class="dk" type="text">` (14px white, transparent) and `SendButton40 label={sendLabel}`. Controlled: `onChange(nextText)`. `onSubmit(trimmedText)` fires on Enter (not with Shift, not while `event.nativeEvent.isComposing` or `keyCode === 229`) and on the send button, never with an empty trimmed text, never while `busy`. While `busy` the send button is disabled; the input stays editable. `inputRef` is the input's ref (F4 focuses it for `/` and "Type").

### 5.15 `dark/ReplyParts.jsx`

- `ReplyCardShell({ gap = "12px", children, ...rest })`: the black card inside the panel (`padding: 14px; border-radius: 12px; background: var(--shell); border: 1px solid var(--shell-line)`, column). `gap="10px"` for the heard card.
- `ReplyIconChip({ tone = "neutral", icon })`: 36px circle (content-box, 38 outer), `aria-hidden`, `data-tone`, fill and border from `TONE_DARK[tone]`, icon 18px width 2 in the tone's text colour. Unknown tone → neutral.
- `FactRows({ children })`: column with a top rule. `FactRow({ label, children })`: row `gap: 12px; padding: 8px 0`, bottom rule, 14px; label 92px `var(--on-shell-muted)`; value flex 1 white.
- `JobChoiceList({ children })`: column, gap 6. `JobChoiceRow({ title, subtitle, onClick, ...rest })`: `<button type="button">` min-height 48, `padding: 6px 12px`, radius 8, dark fill and border; title 14/500 white over subtitle 13px muted (subtitle optional); `chevron-right` 16px; class `kk-hover-dark`.
- `ContextChip({ label, note })`: dark chip, `hash` 14px, then `<span><span style={{ color: "#ffffff", fontWeight: "500" }}>{label}</span>{" " + note}</span>`. Pass `note` without a leading space ("· no name needed"); the part adds the one space. F4 and the pages build `label` ("Job 141 · Sharma ji · Swift", "Sharma ji · Sector 12").
- `Kbd({ children })`: `<kbd>` 22px (content-box, 24 outer), dark fill and border, white 12/500. The hints row and each hint span are F4's markup.
- `SuggestionList({ children })`: column, `align-items: flex-start`, gap 8. `SuggestionChip({ onClick, children, ...rest })`: `<button type="button">` pill, `min-height: 36px; padding: 6px 12px` (border-box by the browser's button default: 36px tall), 13px white, a 6px `var(--data-coral)` dot before the text, class `kk-hover-dark`.

### 5.16 `gallery/` and the gallery section

- `WKitFrames()` (named export of `src/components/ts/w/gallery/WKitFrames.jsx`): every frame of section 1, each `<section aria-label="kit w/<frame>">`.
- `sampleText(lang, key)` and `SAMPLES` (`src/components/ts/w/gallery/samples.js`): gallery words only. Nothing outside the gallery may import them.
- `src/features/dev/kit/KitSectionW.jsx`: `export default function KitSectionW()` returning `<WKitFrames />` (keep F1A's export name and kind if the placeholder had another).

---
## 6. Build steps

Build the files in this order. For each: create the file at the path shown (under `src/`), with exactly the code printed (it is also at `REF/<same path>`), run `npx biome check --write <file>` from `REPO`, and go on. Kit parts carry no data, so there is no data map per part; the data each later screen feeds them is listed in section 5. Undrawn states follow ARCHITECTURE.md 10.18 and are already in the code (hover / pressed classes, the global focus ring, `kk-disabled` + `aria-busy`).

### 6.1 `src/components/ts/w/WBadge.jsx`: WBadge, WBadgeGroup

Lift from: `en-web-raju-job141` (Completed, Confirmed, Repeat), `en-web-raju-jobs` (New, Waiting for parts, Late, and the status cell's `<div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>`), `en-web-imran-jobs` (Paid, Pending, Just saved). Generated line to find it: `<span style={{ display: "inline-flex", alignItems: "center", gap: "5px", height: "24px", padding: "0 8px", boxSizing: "border-box", borderRadius: "6px", border: "1px solid var(--success-line)", ...`.
- One string for all six tones, filled from `TONE` in the artboard's property order (border, background, color).
- States: none drawn beyond rest. A badge is not interactive.
- Accessibility: plain text in a span; the icon is `aria-hidden` (Icon does it).

```jsx
// The web badge, 24px high. Lifted from en-web-raju-job141 (Completed, Confirmed, Repeat),
// en-web-raju-jobs (New, In progress, Waiting for parts, Late) and en-web-imran-jobs (Paid,
// Pending, Just saved). One string for every tone; the colours come from TONE.
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

/** The badge string with the three tone colours filled in, in the artboards' order. */
function badgeStyle(tone) {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    height: "24px",
    padding: "0 8px",
    boxSizing: "border-box",
    borderRadius: "6px",
    border: `1px solid ${tone.line}`,
    background: tone.soft,
    color: tone.text,
    fontSize: "13px",
    fontWeight: "600",
    whiteSpace: "nowrap",
  };
}
const BY_TONE = Object.fromEntries(Object.entries(TONE).map(([k, v]) => [k, badgeStyle(v)]));

// en-web-raju-jobs status cell, en-web-meena-board card row 4: several badges side by side.
const GROUP = { display: "flex", flexWrap: "wrap", gap: "4px" };

/**
 * WBadge({ tone = "neutral", icon, children })
 * tone: "success" | "info" | "warning" | "danger" | "primary" | "neutral".
 * `icon` is an icon name drawn 14px, stroke width 2, in the tone's text colour.
 */
export function WBadge({ tone = "neutral", icon, children }) {
  const key = BY_TONE[tone] ? tone : "neutral";
  return (
    <span data-tone={key} style={BY_TONE[key]}>
      {icon ? <Icon name={icon} size={14} stroke={TONE[key].text} strokeWidth={2} /> : null}
      {children}
    </span>
  );
}

/** WBadgeGroup({ children }): badges that sit together (a status badge and "Late"). */
export function WBadgeGroup({ children }) {
  return <div style={GROUP}>{children}</div>;
}
```

### 6.2 `src/components/ts/w/WButton.jsx`: WButton

Lift from: `en-web-imran-jobs` (`<button>` "Export" secondary 40, `<button>` "Received" secondary 32, `<a>` "Hisaab" ghost 32), `en-web-meena-home` (`<a>` "All job cards" secondary 40, `<a>` "No" secondary 32, `<button>` "OK all (2)" primary 40), `en-web-raju-mywork` (`<a>` "Open page" primary 40), `en-web-login` (`<a>` "Log in": the primary 40 string followed by `width: "100%", height: "44px"`; the generated JSX prints `height` twice: write it as the spread of section 6 so there is one `height` key, `"44px"`), `en-web-imran-ask` (`<button>` "Clear" ghost 40), `en-web-raju-job141` (`<button>` "Show removed" ghost 32).
- The `<a>` strings end with `whiteSpace: "nowrap"`; a `<button>` appends `fontFamily: "inherit", cursor: "pointer"`. Keep both forms exactly so.
- Undrawn states (ARCHITECTURE.md 10.18): hover and pressed by the classes `kk-hover-primary` / `kk-hover-surface`; focus by the global ring; disabled and busy by `kk-disabled` (+ `aria-busy`).
- Accessibility: a real `<button type>`, a router `<Link>` or an `<a href>`; the icon is decorative; a disabled link gets `aria-disabled="true"` and leaves the tab order.

```jsx
// The web button on a light surface. Lifted from en-web-imran-jobs (Export: secondary 40;
// Received: secondary 32; Hisaab: ghost 32 as a link), en-web-meena-home (OK all: primary 40;
// All job cards: secondary 40 as a link; No: secondary 32 as a link), en-web-raju-mywork (Open page:
// primary 40 as a link), en-web-login (Log in: primary 44 block), en-web-imran-ask (Clear: ghost 40)
// and en-web-raju-job141 (Show removed: ghost 32).
// The artboards write an <a> without "font-family: inherit; cursor: pointer" and a <button> with
// them appended; each element below carries its own string.
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

// en-web-meena-home "All job cards" (an <a>).
const SECONDARY_40_A = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--surface)",
  color: "var(--ink)",
  border: "1px solid var(--line)",
  boxShadow: "var(--shadow-xs)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};
// en-web-meena-home "No" (an <a>): the 40 string with height 32px and padding 0 12px.
const SECONDARY_32_A = { ...SECONDARY_40_A, height: "32px", padding: "0 12px" };
// en-web-raju-mywork "Open page" (an <a>).
const PRIMARY_40_A = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  color: "#ffffff",
  border: "1px solid var(--primary)",
  boxShadow: "var(--shadow-primary)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};
// en-web-login "Log in": the primary 40 string followed by "width: 100%; height: 44px".
const PRIMARY_44_A = { ...PRIMARY_40_A, width: "100%", height: "44px" };
// en-web-imran-ask "Clear" (drawn as a <button>; this is its string without the two button
// declarations): transparent fill, transparent border, no shadow.
const GHOST_40_A = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "transparent",
  color: "var(--ink)",
  border: "1px solid transparent",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};
// en-web-imran-jobs "Hisaab" (an <a>): the ghost 40 string with height 32px and padding 0 12px.
const GHOST_32_A = { ...GHOST_40_A, height: "32px", padding: "0 12px" };

// A <button> appends these two declarations, as every artboard does.
const AS_BUTTON = { fontFamily: "inherit", cursor: "pointer" };

const LOOK = {
  primary: { 40: PRIMARY_40_A, 44: PRIMARY_44_A },
  secondary: { 40: SECONDARY_40_A, 32: SECONDARY_32_A },
  ghost: { 40: GHOST_40_A, 32: GHOST_32_A },
};
// The stretched form shares a row equally (flex written first, as on the dark buttons).
const STRETCH = { flex: "1 1 0" };

/**
 * WButton({ variant = "secondary", size = 40, stretch = false, icon, as, to, state, href,
 *   busy = false, disabled = false, type = "button", style, onClick, children, ...rest })
 * variant "primary" (sizes 40, 44), "secondary" (40, 32), "ghost" (40, 32).
 * Element: a router <Link> when `to` is given, an <a> when `href` is given, else a <button>.
 * `as` = "button" | "link" | "a" forces the element. `icon` is an icon name drawn 16px, stroke width 2,
 * in the label colour, before the label. `busy` and `disabled` stop the action and dim the button.
 */
export function WButton({
  variant = "secondary",
  size = 40,
  stretch = false,
  icon,
  as,
  to,
  state,
  href,
  busy = false,
  disabled = false,
  type = "button",
  style,
  onClick,
  children,
  ...rest
}) {
  const sizes = LOOK[variant] ?? LOOK.secondary;
  const key = sizes[size] ? size : 40;
  const look = sizes[key];
  const off = disabled || busy;
  const element = as ?? (to !== undefined ? "link" : href !== undefined ? "a" : "button");
  const hover = variant === "primary" ? "kk-hover-primary" : "kk-hover-surface";
  const className = off ? "kk-disabled" : hover;
  const marks = { "data-variant": variant, "data-size": String(key) };
  const inside = (
    <>
      {icon ? (
        <Icon
          name={icon}
          size={16}
          stroke={variant === "primary" ? "#ffffff" : "var(--ink)"}
          strokeWidth={2}
        />
      ) : null}
      {children}
    </>
  );

  if (element === "button") {
    return (
      <button
        {...rest}
        {...marks}
        type={type}
        className={className}
        style={{ ...(stretch ? STRETCH : null), ...look, ...AS_BUTTON, ...style }}
        disabled={off}
        aria-busy={busy ? "true" : undefined}
        onClick={onClick}
      >
        {inside}
      </button>
    );
  }
  const Tag = element === "link" ? Link : "a";
  const target = element === "link" ? { to, state } : { href };
  return (
    <Tag
      {...rest}
      {...target}
      {...marks}
      className={className}
      style={{ ...(stretch ? STRETCH : null), ...look, ...style }}
      aria-disabled={off ? "true" : undefined}
      aria-busy={busy ? "true" : undefined}
      tabIndex={off ? -1 : rest.tabIndex}
      onClick={(event) => {
        if (off) event.preventDefault();
        else onClick?.(event);
      }}
    >
      {inside}
    </Tag>
  );
}
```

### 6.3 `src/components/ts/w/WIconButton.jsx`: WIconButton

Lift from: `en-web-imran-customer`, the pencil in each field card's label row: `<button type="button" aria-label="Edit Finding" style={{ display: "inline-flex", width: "28px", height: "28px", alignItems: "center", justifyContent: "center", border: "0", borderRadius: "6px", background: "transparent", cursor: "pointer" }}>` with `<Icon name="pencil" size={14} stroke="var(--ink-muted)" strokeWidth={1.75} />`.
- Accessibility: `aria-label` is required (callers pass e.g. `t("w.customer.edit", { field })`).

```jsx
// The web icon-only button on a light surface. Lifted from en-web-imran-customer: the 28px pencil
// at the right of each field card's label row ("Edit Finding", "Edit Amount").
// The dark 40px send button is SendButton40 in ./dark/DarkButton.jsx.
import { Icon } from "@/components/ts/Icon.jsx";

// en-web-imran-customer "Edit Finding".
const EDIT_28 = {
  display: "inline-flex",
  width: "28px",
  height: "28px",
  alignItems: "center",
  justifyContent: "center",
  border: "0",
  borderRadius: "6px",
  background: "transparent",
  cursor: "pointer",
};

/**
 * WIconButton({ variant = "edit28", icon = "pencil", label, disabled = false, onClick, ...rest })
 * A <button type="button"> named by `label` (aria-label, required). Icon 14px, stroke
 * var(--ink-muted), width 1.75.
 */
export function WIconButton({
  variant = "edit28",
  icon = "pencil",
  label,
  disabled = false,
  onClick,
  ...rest
}) {
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      data-variant={variant}
      className={disabled ? "kk-disabled" : "kk-hover-surface"}
      style={EDIT_28}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} size={14} stroke="var(--ink-muted)" strokeWidth={1.75} />
    </button>
  );
}
```

### 6.4 `src/components/ts/w/WBackLink.jsx`: WBackLink

Lift from: `en-web-raju-job141` "Job cards" and `en-web-imran-customer` "Jobs": `<a href=… style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "14px", color: "var(--ink-muted)", textDecoration: "none" }}>` + `chevron-left` 16 / `var(--ink-muted)` / 1.75. The inline colour beats the global `a{color}` rule, as drawn.

```jsx
// The web back link above a page title. Lifted from en-web-raju-job141 ("Job cards") and
// en-web-imran-customer ("Jobs"): same string on both.
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

const BACK = {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  fontSize: "14px",
  color: "var(--ink-muted)",
  textDecoration: "none",
};

/** WBackLink({ to, state, children }): a router <Link> with a 16px chevron-left before the label. */
export function WBackLink({ to, state, children }) {
  return (
    <Link to={to} state={state} style={BACK}>
      <Icon name="chevron-left" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
      {children}
    </Link>
  );
}
```

### 6.5 `src/components/ts/w/WPage.jsx`: WPageHead, WColumns, WMain, WSide

Lift from: `en-web-imran-jobs` (the `<main>`'s first two children: the head `<div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "12px 24px" }}>` and the columns `<div style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "flex-start" }}>`), `en-web-imran-customer` (back link stacked over the h1 in `<div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>`) and `en-web-raju-job141` (the h1 `<span style={{ color: "var(--ink-muted)" }}>141</span>{" Sharma ji · Swift"}` beside the badges in `<div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>`).
- The actions row is always rendered (the artboards draw it empty on Jobs, My work and the history page).
- Responsive (carried by the strings, nothing to add): head `flex-wrap`, title block `min-width: 240px`; columns `flex-wrap` with main `flex: 999 1 560px` and side `flex: 1 1 352px`, both `min-width: 0`.
- Accessibility: one `<h1>` per page (this one); the side column is an `<aside>` (name it with `label` when the page has two asides; it never does today).

```jsx
// The web page frame inside the white sheet: the page head and the two wrapping columns.
// Lifted from en-web-imran-jobs (plain head with actions), en-web-imran-customer (back link over
// the title) and en-web-raju-job141 (back link, muted number, badges beside the title, actions).
import { WBackLink } from "./WBackLink.jsx";

// Wraps: the title block takes the row, the actions drop under it when there is no room.
const HEAD = { display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "12px 24px" };
const TITLE_BLOCK = {
  flex: "1",
  minWidth: "240px",
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};
// With a back link: the link and the title stack 6px apart inside the title block.
const BACK_STACK = { display: "flex", flexDirection: "column", gap: "6px" };
// With badges: the title and its badges share one wrapping row.
const TITLE_ROW = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" };
const H1 = { margin: "0", fontSize: "24px", lineHeight: "32px", fontWeight: "600" };
const NUMBER = { color: "var(--ink-muted)" };
const SUBTITLE = { fontSize: "14px", color: "var(--ink-muted)" };
const ACTIONS = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" };

// Two columns that wrap below about 1000px of window: the main column takes almost all extra width.
const COLUMNS = { display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "flex-start" };
const MAIN = {
  flex: "999 1 560px",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};
const SIDE = {
  flex: "1 1 352px",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};

/**
 * WPageHead({ title, number, subtitle, back, badges, actions, titleId })
 * title: the h1 text. number: drawn muted before the title, then one space (job page "141").
 * subtitle: the 14px muted line under the title. back: { to, state, label } draws WBackLink above
 * the title. badges: nodes drawn beside the title in a wrapping row. actions: nodes in the actions
 * row (the row is always drawn, empty when there are none, as on every artboard).
 */
export function WPageHead({ title, number, subtitle, back, badges, actions, titleId }) {
  const h1 = (
    <h1 id={titleId} style={H1}>
      {number !== undefined && number !== null ? (
        <>
          <span style={NUMBER}>{number}</span>
          {` ${title}`}
        </>
      ) : (
        title
      )}
    </h1>
  );
  const titled = badges ? (
    <div style={TITLE_ROW}>
      {h1}
      {badges}
    </div>
  ) : (
    h1
  );
  return (
    <div style={HEAD}>
      <div style={TITLE_BLOCK}>
        {back ? (
          <div style={BACK_STACK}>
            <WBackLink to={back.to} state={back.state}>
              {back.label}
            </WBackLink>
            {titled}
          </div>
        ) : (
          titled
        )}
        {subtitle !== undefined && subtitle !== null ? (
          <span style={SUBTITLE}>{subtitle}</span>
        ) : null}
      </div>
      <div style={ACTIONS}>{actions}</div>
    </div>
  );
}

/** WColumns({ children }): the wrapping two-column row (WMain then WSide). */
export function WColumns({ children }) {
  return <div style={COLUMNS}>{children}</div>;
}

/** WMain({ children }): the wide column. */
export function WMain({ children }) {
  return <div style={MAIN}>{children}</div>;
}

/** WSide({ label, children }): the side column, an <aside> (named by `label` when given). */
export function WSide({ label, children }) {
  return (
    <aside aria-label={label} style={SIDE}>
      {children}
    </aside>
  );
}
```

### 6.6 `src/components/ts/w/WCard.jsx`: WCard, WCardHead

Lift from the card `<div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px", minWidth: "0" }}>` and its variants (listed per artboard in the file comment), and the head `<div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>` > `<div style={{ flex: "1", minWidth: "160px", display: "flex", flexDirection: "column", gap: "2px" }}>`.
- The nine drawn pairs are separate constants (do not normalise the numbers). `pad` and `gap` select a constant; they never compute a style.
- Responsive: `min-width: 0` lets cards shrink in the flex columns; the head wraps its action under the title (`flex-wrap`, text `min-width: 160px`).

```jsx
// The white web card and its header row. One string with nine drawn padding / gap pairs; each pair
// is its own constant (do not normalise the numbers). Lifted from en-web-imran-jobs (20/10),
// en-web-imran-hisaab (20/14), en-web-raju-jobs (20/8), en-web-meena-home (20/6, and 20/14 with
// overflow: visible), en-web-raju-job141 (20/4, 16/14) and en-web-imran-ask (18/12 and 16/14,
// both with max-width: 760px).
const BASE_20 = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  padding: "20px",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
  minWidth: "0",
};
const CARD_20_14 = BASE_20;
const CARD_20_10 = { ...BASE_20, gap: "10px" };
const CARD_20_8 = { ...BASE_20, gap: "8px" };
const CARD_20_6 = { ...BASE_20, gap: "6px" };
const CARD_20_4 = { ...BASE_20, gap: "4px" };
const CARD_16_14 = { ...BASE_20, padding: "16px" };
// en-web-meena-home "Cost requests": the reason menu hangs out of it.
const CARD_20_14_OVERFLOW = { ...BASE_20, overflow: "visible" };
// en-web-imran-ask answer card and not-available card.
const CARD_18_12_NARROW = { ...BASE_20, padding: "18px", gap: "12px", maxWidth: "760px" };
const CARD_16_14_NARROW = { ...BASE_20, padding: "16px", maxWidth: "760px" };

const BY = {
  "20/14": CARD_20_14,
  "20/10": CARD_20_10,
  "20/8": CARD_20_8,
  "20/6": CARD_20_6,
  "20/4": CARD_20_4,
  "16/14": CARD_16_14,
};
const NARROW = { "18/12": CARD_18_12_NARROW, "16/14": CARD_16_14_NARROW };

const HEAD = { display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" };
const HEAD_TEXT = {
  flex: "1",
  minWidth: "160px",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};
const HEAD_TITLE = { fontSize: "16px", fontWeight: "500" };
const HEAD_SUBTITLE = { fontSize: "14px", color: "var(--ink-muted)" };

/**
 * WCard({ pad = "20px", gap = "14px", narrow = false, overflowVisible = false, as = "div", style,
 *   children, ...rest })
 * Drawn pairs (pad/gap): 20/14, 20/10, 20/8, 20/6, 20/4, 16/14; narrow (max-width 760px): 18/12,
 * 16/14; overflowVisible: 20/14 only. Any other pair logs an error in DEV and draws 20/14.
 * `as` = "div" | "section" | "article" (an element for meaning; the look does not change).
 */
export function WCard({
  pad = "20px",
  gap = "14px",
  narrow = false,
  overflowVisible = false,
  as: Tag = "div",
  style,
  children,
  ...rest
}) {
  const key = `${Number.parseInt(pad, 10)}/${Number.parseInt(gap, 10)}`;
  let look = narrow ? NARROW[key] : BY[key];
  if (overflowVisible) look = key === "20/14" && !narrow ? CARD_20_14_OVERFLOW : undefined;
  if (!look) {
    if (import.meta.env.DEV) console.error(`WCard: ${key} is not a drawn card`);
    look = CARD_20_14;
  }
  return (
    <Tag {...rest} data-card={key} style={{ ...look, ...style }}>
      {children}
    </Tag>
  );
}

/**
 * WCardHead({ title, subtitle, action, titleId })
 * The header row of a card: a 16px title, an optional 14px muted subtitle under it, and an
 * optional trailing node (a ghost button, a badge). Wraps when narrow.
 */
export function WCardHead({ title, subtitle, action, titleId }) {
  return (
    <div style={HEAD}>
      <div style={HEAD_TEXT}>
        <span id={titleId} style={HEAD_TITLE}>
          {title}
        </span>
        {subtitle !== undefined && subtitle !== null ? (
          <span style={HEAD_SUBTITLE}>{subtitle}</span>
        ) : null}
      </div>
      {action ?? null}
    </div>
  );
}
```

### 6.7 `src/components/ts/w/WTable.jsx`: WTableFrame, WTable, WTHead, WTh, WTd, WGroupRow

Lift from: `en-web-imran-jobs` (frame `<div style={{ overflowX: "auto", border: "1px solid var(--line)", borderRadius: "12px", background: "var(--surface)" }}>`, `<table style={{ width: "100%", minWidth: "720px", borderCollapse: "collapse", fontFamily: "inherit" }}>`, `<thead style={{ background: "var(--surface-subtle)" }}>`, left and right `<th>`, the group `<td colSpan="5">`, plain, right and highlighted `<td>`) and `en-web-raju-jobs` (900).
- Box-model trap: `<td>` is `height: 36px; padding: 6px 16px` content-box = a 48px row. Never add `box-sizing`.
- Responsive: the frame scrolls the table sideways below its `min-width`; `<th>` never wraps, `<td>` text wraps.
- Accessibility: `<th scope="col">` (added; it changes no style), an optional `aria-label` on the table. The last row keeps its bottom rule (drawn so).

```jsx
// The web data table. Lifted from en-web-imran-jobs (frame, 720px table, left and right headers,
// day group row, highlighted "just saved" row) and en-web-raju-jobs (900px table).
// content-box on purpose: a cell of height 36px with padding 6px 16px is a 48px row.
const FRAME = {
  overflowX: "auto",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  background: "var(--surface)",
};
function tableStyle(minWidth) {
  return { width: "100%", minWidth, borderCollapse: "collapse", fontFamily: "inherit" };
}
// The drawn minimum widths: 300 (earlier visits), 420 (Hisaab and Ask bar tables, passport work
// by type), 480 (passport recent work), 560 (customer jobs), 640 (my work), 720 (solo jobs),
// 760 (awaiting OK), 900 (team jobs and late jobs).
const TABLE_BY = {
  300: tableStyle("300px"),
  420: tableStyle("420px"),
  480: tableStyle("480px"),
  560: tableStyle("560px"),
  640: tableStyle("640px"),
  720: tableStyle("720px"),
  760: tableStyle("760px"),
  900: tableStyle("900px"),
};
const THEAD = { background: "var(--surface-subtle)" };
const TH = {
  height: "36px",
  padding: "0 16px",
  textAlign: "left",
  fontSize: "13px",
  fontWeight: "500",
  color: "var(--ink-muted)",
  whiteSpace: "nowrap",
  borderBottom: "1px solid var(--line)",
};
const TH_RIGHT = { ...TH, textAlign: "right" };
const TD = {
  height: "36px",
  padding: "6px 16px",
  textAlign: "left",
  fontSize: "14px",
  color: "var(--ink)",
  verticalAlign: "middle",
  borderBottom: "1px solid var(--line)",
};
const TD_RIGHT = { ...TD, textAlign: "right" };
const TD_HIGHLIGHT = { ...TD, background: "var(--primary-soft)" };
const TD_RIGHT_HIGHLIGHT = { ...TD_RIGHT, background: "var(--primary-soft)" };
const GROUP = {
  padding: "10px 16px",
  background: "var(--surface-subtle)",
  fontSize: "13px",
  fontWeight: "600",
  color: "var(--ink-muted)",
  borderBottom: "1px solid var(--line)",
};

/** WTableFrame({ children, ...rest }): the rounded frame that scrolls the table sideways. */
export function WTableFrame({ children, ...rest }) {
  return (
    <div {...rest} style={FRAME}>
      {children}
    </div>
  );
}

/**
 * WTable({ minWidth, label, children })
 * minWidth: 300 | 420 | 480 | 560 | 640 | 720 | 760 | 900 (px, as drawn). `label` names the table
 * for screen readers (aria-label) when given.
 */
export function WTable({ minWidth, label, children }) {
  let look = TABLE_BY[minWidth];
  if (!look) {
    if (import.meta.env.DEV) console.error(`WTable: min-width ${minWidth} is not drawn`);
    look = TABLE_BY[720];
  }
  return (
    <table aria-label={label} style={look}>
      {children}
    </table>
  );
}

/** WTHead({ children }): the grey <thead> with its one <tr>; children are WTh cells. */
export function WTHead({ children }) {
  return (
    <thead style={THEAD}>
      <tr>{children}</tr>
    </thead>
  );
}

/** WTh({ align = "left", children }): a column header (scope="col"); "right" for money. */
export function WTh({ align = "left", children }) {
  return (
    <th scope="col" style={align === "right" ? TH_RIGHT : TH}>
      {children}
    </th>
  );
}

/**
 * WTd({ align = "left", highlight = false, colSpan, children })
 * A body cell, 48px tall. `highlight` tints it var(--primary-soft) (every cell of the just-saved
 * or selected row gets it).
 */
export function WTd({ align = "left", highlight = false, colSpan, children }) {
  const look =
    align === "right" ? (highlight ? TD_RIGHT_HIGHLIGHT : TD_RIGHT) : highlight ? TD_HIGHLIGHT : TD;
  return (
    <td colSpan={colSpan} style={look}>
      {children}
    </td>
  );
}

/** WGroupRow({ colSpan, children }): a full-width grey day row ("Today · Sat, Nov 28"). */
export function WGroupRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} style={GROUP}>
        {children}
      </td>
    </tr>
  );
}
```

### 6.8 `src/components/ts/w/WFilters.jsx`: WToolbar, WPillRow, WFilterPill, WSegmented, WSearchField, WMonthSelect

Lift from: `en-web-imran-jobs` (toolbar `<div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>`, pill row, active and inactive pill `<button>`s with their count `<span>`s, the search `<label>`), `en-web-meena-board` (the view tray `<div style={{ display: "inline-flex", gap: "2px", padding: "4px", … }}>` with the selected `<button>` and the unselected `<a>`), `en-web-imran-menu` (the language tray `<div style={{ display: "flex", gap: "2px", padding: "4px", … }}>` and its two `<button>`s), `en-web-imran-hisaab` (the month `<label>` and `<select>`).
- The unselected view tab is drawn as an `<a>`; the kit draws a `<button>` with that string plus `fontFamily: "inherit", cursor: "pointer"` (as the selected one has).
- The month select's `<label>` has no `box-sizing`: 40px + 2px border = 42px outer, as drawn. Do not add `box-sizing`.
- `role="group"` on a `<div>` needs the `biome-ignore` comment printed in the code (a `<fieldset>` would bring a border, padding and a min-width the artboard does not draw).
- Undrawn states: inactive pills and unpressed tabs take `kk-hover-surface`; the search and month labels take `kk-field` (focus ring around the whole field, the input's own outline removed).
- Responsive: toolbar and pill row wrap; the search keeps `min-width: 220px`; pills never wrap their own text (`white-space: nowrap`).

```jsx
// Web filters and fields above a list. Lifted from en-web-imran-jobs (toolbar, filter pills with
// counts, search field), en-web-meena-board (Table / Board view switch), en-web-imran-menu
// (the language segmented control, equal-width) and en-web-imran-hisaab (month select).
import { Icon } from "@/components/ts/Icon.jsx";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";

// en-web-imran-jobs: pills left, search right; both wrap.
const TOOLBAR = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
};
const PILL_ROW = { display: "flex", flexWrap: "wrap", gap: "4px" };

const PILL_ACTIVE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "36px",
  padding: "0 14px",
  borderRadius: "999px",
  boxSizing: "border-box",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
  border: "1px solid var(--primary-line)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
  fontFamily: "inherit",
  cursor: "pointer",
};
const PILL = {
  ...PILL_ACTIVE,
  background: "transparent",
  color: "var(--ink-muted)",
  border: "1px solid transparent",
};
const COUNT_ACTIVE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "22px",
  height: "20px",
  padding: "0 6px",
  boxSizing: "border-box",
  borderRadius: "999px",
  background: "var(--surface)",
  color: "var(--ink)",
  fontSize: "12px",
  fontWeight: "600",
};
const COUNT = { ...COUNT_ACTIVE, background: "var(--surface-subtle)", color: "var(--ink-muted)" };

// en-web-meena-board: an inline tray of icon + label tabs.
const VIEW_TRAY = {
  display: "inline-flex",
  gap: "2px",
  padding: "4px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
};
const VIEW_ON = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "32px",
  padding: "0 12px",
  borderRadius: "6px",
  boxSizing: "border-box",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  color: "var(--ink)",
  border: "0",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  fontFamily: "inherit",
  cursor: "pointer",
};
// Drawn as an <a>; as a <button> it takes the two button declarations, like VIEW_ON.
const VIEW_OFF = {
  ...VIEW_ON,
  background: "transparent",
  boxShadow: "none",
  color: "var(--ink-muted)",
};
// en-web-imran-menu: a full-width tray of equal text buttons.
const FILL_TRAY = { ...VIEW_TRAY, display: "flex" };
const FILL_ON = {
  flex: "1",
  height: "32px",
  borderRadius: "6px",
  border: "0",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "600",
  cursor: "pointer",
  background: "var(--surface)",
  color: "var(--ink)",
  boxShadow: "var(--shadow-xs)",
};
const FILL_OFF = {
  ...FILL_ON,
  background: "transparent",
  color: "var(--ink-muted)",
  boxShadow: "none",
};

const SEARCH = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "40px",
  padding: "0 12px",
  boxSizing: "border-box",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  background: "var(--surface)",
  minWidth: "220px",
};
const SEARCH_INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "var(--ink)",
  background: "transparent",
};
// No box-sizing on purpose: 40px + 2px border = 42px tall, as drawn.
const MONTH = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "40px",
  padding: "0 12px",
  border: "1px solid var(--line)",
  borderRadius: "8px",
  boxShadow: "var(--shadow-xs)",
  fontSize: "14px",
  fontWeight: "500",
};
const MONTH_SELECT = {
  border: "0",
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--ink)",
};

/** WToolbar({ children }): the wrapping row above a table (pills left, search right). */
export function WToolbar({ children }) {
  return <div style={TOOLBAR}>{children}</div>;
}

/** WPillRow({ children }): the wrapping row of WFilterPills, 4px apart. */
export function WPillRow({ children }) {
  return <div style={PILL_ROW}>{children}</div>;
}

/**
 * WFilterPill({ active = false, count, onClick, children, ...rest })
 * A <button type="button" aria-pressed> with the label then a count chip (drawn when `count` is
 * not null or undefined; 0 is drawn).
 */
export function WFilterPill({ active = false, count, onClick, children, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      aria-pressed={active ? "true" : "false"}
      className={active ? undefined : "kk-hover-surface"}
      style={active ? PILL_ACTIVE : PILL}
      onClick={onClick}
    >
      {children}
      {count !== undefined && count !== null ? (
        <span style={active ? COUNT_ACTIVE : COUNT}>{count}</span>
      ) : null}
    </button>
  );
}

/**
 * WSegmented({ items, value, onChange, label, variant = "view" })
 * items: [{ value, label, icon? }]. A role="group" tray named by `label`; one <button
 * type="button" aria-pressed> per item; a tap calls onChange(item.value) (also on the pressed one).
 * variant "view": inline tray, icon 16px (stroke width 1.75) + label, 500 weight (Table / Board).
 * variant "fill": full-width tray, equal text buttons, 600 weight (the account menu's language).
 */
export function WSegmented({ items, value, onChange, label, variant = "view" }) {
  const fill = variant === "fill";
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> brings a border, padding and a min-width the artboard does not draw
    <div role="group" aria-label={label} style={fill ? FILL_TRAY : VIEW_TRAY}>
      {items.map((item) => {
        const on = item.value === value;
        const look = fill ? (on ? FILL_ON : FILL_OFF) : on ? VIEW_ON : VIEW_OFF;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={on ? "true" : "false"}
            className={on ? undefined : "kk-hover-surface"}
            style={look}
            onClick={() => onChange?.(item.value)}
          >
            {!fill && item.icon ? (
              <Icon
                name={item.icon}
                size={16}
                stroke={on ? "var(--ink)" : "var(--ink-muted)"}
                strokeWidth={1.75}
              />
            ) : null}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * WSearchField({ value, onChange, label, placeholder, inputRef, ...inputProps })
 * A <label class="kk-field"> holding the search icon, the hidden `label` and an
 * <input type="search">. onChange(nextText). placeholder defaults to `label`.
 */
export function WSearchField({ value, onChange, label, placeholder, inputRef, ...inputProps }) {
  return (
    <label className="kk-field" style={SEARCH}>
      <Icon name="search" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
      <VisuallyHidden>{label}</VisuallyHidden>
      <input
        {...inputProps}
        ref={inputRef}
        type="search"
        placeholder={placeholder ?? label}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        style={SEARCH_INPUT}
      />
    </label>
  );
}

/**
 * WMonthSelect({ value, onChange, options, label })
 * options: [{ value, label }] newest first. A <label class="kk-field"> with the calendar icon, the
 * hidden `label` and a native <select>; onChange(nextValue).
 */
export function WMonthSelect({ value, onChange, options, label }) {
  return (
    <label className="kk-field" style={MONTH}>
      <Icon name="calendar" size={16} stroke="var(--ink)" strokeWidth={1.75} />
      <VisuallyHidden>{label}</VisuallyHidden>
      <select
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        style={MONTH_SELECT}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
```

### 6.9 `src/components/ts/w/WStats.jsx`: WStatGroup, WStatDivider, WStatTile, WMiniStat

Lift from: `en-web-imran-hisaab` (group `<div style={{ display: "flex", flexWrap: "wrap", border: "1px solid var(--line)", borderRadius: "12px", background: "var(--surface)" }}>`, four tiles with 28px tone chips and 13px `var(--ink-subtle)` subs, the last tile an `<a>` with the same string, the dashed divider `<span>`s), `en-web-raju-job141` (tiles with a label only and `<span style={{ fontSize: "20px" }}>Raju</span>` inside the value), `en-web-meena-home` (info and danger chips), `en-web-imran-jobs` / `en-web-imran-customer` (the mini stat).
- Box-model trap: the chip is `28px` + 1px border, content-box = 30px outer.
- Responsive: tiles `flex: 1 1 180px; min-width: 0` wrap; the zero-width dividers stay flex items between tiles (after a wrap a divider can end a line: drawn so, nothing to fix).

```jsx
// Web figures. Lifted from en-web-imran-hisaab (stat group: four tiles with tone icon chips and a
// hint line, the last one a link), en-web-raju-job141 (tiles with a label only and text values
// drawn at 20px), en-web-meena-home (danger and info chips) and en-web-imran-jobs / en-web-imran-
// customer (the small label + 22px value pair).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

const GROUP = {
  display: "flex",
  flexWrap: "wrap",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  background: "var(--surface)",
};
// The same string on a <div> and on an <a> (a link tile keeps the text colour).
const TILE = {
  flex: "1 1 180px",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "18px 20px",
  textDecoration: "none",
  color: "inherit",
  minWidth: "0",
};
const LABEL = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  color: "var(--ink-muted)",
};
// content-box: 28px + 1px border = 30px.
function chipStyle(tone) {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "28px",
    height: "28px",
    borderRadius: "8px",
    background: tone.soft,
    border: `1px solid ${tone.line}`,
  };
}
const CHIP_BY = Object.fromEntries(Object.entries(TONE).map(([k, v]) => [k, chipStyle(v)]));
const VALUE = {
  fontSize: "28px",
  lineHeight: "34px",
  fontWeight: "600",
  letterSpacing: "-0.01em",
  color: "var(--ink)",
  fontVariantNumeric: "tabular-nums",
};
// en-web-raju-job141: words and dates sit at 20px inside the 34px value line.
const VALUE_SMALL = { fontSize: "20px" };
const SUB = { fontSize: "13px", color: "var(--ink-subtle)" };
const DIVIDER = { width: "0", alignSelf: "stretch", borderLeft: "1px dashed var(--line)" };

const MINI = { display: "flex", flexDirection: "column", gap: "2px" };
const MINI_LABEL = { fontSize: "13px", color: "var(--ink-muted)" };
const MINI_VALUE = { fontSize: "22px", fontWeight: "600" };

/** WStatGroup({ children }): the bordered wrapping strip; put a WStatDivider between tiles. */
export function WStatGroup({ children }) {
  return <div style={GROUP}>{children}</div>;
}

/** WStatDivider(): the dashed 1px rule between two tiles (a zero-width flex item). */
export function WStatDivider() {
  return <span aria-hidden="true" style={DIVIDER} />;
}

/**
 * WStatTile({ label, value, sub, icon, tone = "primary", to, small = false })
 * label: the 14px muted line, with a 28px tone chip holding `icon` (16px, width 2) before it
 * when `icon` is given. value: 28/34 tabular figure; `small` wraps it in a 20px span (words and
 * dates). sub: optional 13px hint under the value. to: the tile becomes a router <Link>.
 */
export function WStatTile({ label, value, sub, icon, tone = "primary", to, small = false }) {
  const key = CHIP_BY[tone] ? tone : "primary";
  const inside = (
    <>
      <span style={LABEL}>
        {icon ? (
          <span data-tone={key} style={CHIP_BY[key]}>
            <Icon name={icon} size={16} stroke={TONE[key].text} strokeWidth={2} />
          </span>
        ) : null}
        {label}
      </span>
      <span style={VALUE}>{small ? <span style={VALUE_SMALL}>{value}</span> : value}</span>
      {sub !== undefined && sub !== null ? <span style={SUB}>{sub}</span> : null}
    </>
  );
  if (to !== undefined) {
    return (
      <Link to={to} style={TILE}>
        {inside}
      </Link>
    );
  }
  return <div style={TILE}>{inside}</div>;
}

/** WMiniStat({ label, value }): 13px muted label over a 22px figure (This month, From Sharma ji). */
export function WMiniStat({ label, value }) {
  return (
    <div style={MINI}>
      <span style={MINI_LABEL}>{label}</span>
      <span style={MINI_VALUE}>{value}</span>
    </div>
  );
}
```

### 6.10 `src/components/ts/w/WBars.jsx`: WBarCell, WTwinBarChart, WLegend, twinBarHeight

Lift from: `en-web-imran-hisaab` ("Month by month": legend `<div style={{ display: "flex", gap: "16px" }}>`, chart `<div style={{ display: "flex", gap: "8px", borderBottom: "1px solid var(--line)", paddingBottom: "8px" }}>` with six month columns; "Work by type": the bar cell `<div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: "160px" }}>`).
- Heights as drawn: 12,400 → 128, 15,800 → 163, 13,200 → 136, 17,500 → 180, 16,900 → 174, 14,250 → 147; spent 2,900 → 30, 3,600 → 37 (both series on the earned scale).
- Responsive: month columns `flex: 1; min-width: 0`, fixed 28px bars, nowrap value labels (they may touch below about 100px per column: drawn so).

```jsx
// Web bars. Lifted from en-web-imran-hisaab ("Month by month": legend and twin bar chart; "Work by
// type": the bar cell in a table) and en-web-passport (bar cell). Pure divs, no SVG.
const CELL = { display: "flex", alignItems: "center", gap: "10px", minWidth: "160px" };
const TRACK = {
  flex: "1",
  height: "8px",
  borderRadius: "999px",
  background: "var(--surface-subtle)",
};
const FILL = { height: "8px", borderRadius: "999px", background: "var(--primary)" };
const CELL_VALUE = {
  width: "72px",
  textAlign: "right",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
};

const CHART = {
  display: "flex",
  gap: "8px",
  borderBottom: "1px solid var(--line)",
  paddingBottom: "8px",
};
const MONTH = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "8px",
};
const BARS = { height: "220px", display: "flex", alignItems: "flex-end", gap: "10px" };
const STACK = { display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" };
const EARNED_VALUE = { fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" };
const SPENT_VALUE = { fontSize: "12px", color: "var(--ink-muted)", whiteSpace: "nowrap" };
const BAR = { width: "28px", borderRadius: "6px 6px 2px 2px" };
const EARNED_COLOR = "var(--primary)";
const SPENT_COLOR = "var(--data-orange)";
const MONTH_LABEL = { fontSize: "13px", color: "var(--ink-muted)" };
// The tallest earned bar is 180px; both series share that one scale.
const TALLEST = 180;

const LEGEND = { display: "flex", gap: "16px" };
const LEGEND_ITEM = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const SWATCH = { width: "10px", height: "10px", borderRadius: "3px" };
const SWATCH_COLOR = { primary: "var(--primary)", orange: "var(--data-orange)" };

/** Bar height in px: round(value / maxEarned * 180), never below 0 or above 180. */
export function twinBarHeight(value, maxEarned) {
  if (!(maxEarned > 0) || !(value > 0)) return 0;
  return Math.min(TALLEST, Math.round((value / maxEarned) * TALLEST));
}

/**
 * WBarCell({ pct, value })
 * The money / count cell of a bar table: an 8px track with a teal fill `pct`% wide (0 to 100,
 * the caller's share of the largest value), then the value right-aligned in a 72px slot.
 */
export function WBarCell({ pct, value }) {
  const width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
  return (
    <div style={CELL}>
      <div style={TRACK}>
        <div style={{ width, ...FILL }} />
      </div>
      <span style={CELL_VALUE}>{value}</span>
    </div>
  );
}

/**
 * WTwinBarChart({ months })
 * months: [{ key, label, earned, spent, earnedText, spentText }] oldest first (6 on Hisaab).
 * earned / spent are numbers (rupees) for the heights; earnedText / spentText are the labels drawn
 * over the bars (formatted by the caller with money()).
 */
export function WTwinBarChart({ months }) {
  const maxEarned = Math.max(0, ...months.map((m) => m.earned ?? 0));
  return (
    <div style={CHART}>
      {months.map((m) => (
        <div key={m.key} style={MONTH}>
          <div style={BARS}>
            <div style={STACK}>
              <span style={EARNED_VALUE}>{m.earnedText}</span>
              <div
                data-bar="earned"
                style={{
                  ...BAR,
                  height: `${twinBarHeight(m.earned, maxEarned)}px`,
                  background: EARNED_COLOR,
                }}
              />
            </div>
            <div style={STACK}>
              <span style={SPENT_VALUE}>{m.spentText}</span>
              <div
                data-bar="spent"
                style={{
                  ...BAR,
                  height: `${twinBarHeight(m.spent, maxEarned)}px`,
                  background: SPENT_COLOR,
                }}
              />
            </div>
          </div>
          <span style={MONTH_LABEL}>{m.label}</span>
        </div>
      ))}
    </div>
  );
}

/** WLegend({ items }): items [{ label, color: "primary" | "orange" }], 10px swatches, 13px text. */
export function WLegend({ items }) {
  return (
    <div style={LEGEND}>
      {items.map((item) => (
        <span key={item.label} style={LEGEND_ITEM}>
          <span
            aria-hidden="true"
            style={{ ...SWATCH, background: SWATCH_COLOR[item.color] ?? SWATCH_COLOR.primary }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}
```

### 6.11 `src/components/ts/w/WPerson.jsx`: WPersonChip

Lift from: `en-web-raju-jobs` (With cell) and `en-web-meena-home` (Team today): `<span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>` + the 28px avatar + the name.

```jsx
// A person in a table cell, a team row or a board card: the 28px initial disc and the name.
// Lifted from en-web-meena-home (Done by, Team today) and en-web-raju-jobs (With). The text takes
// its size and colour from the parent (14px ink in a cell, 13px muted on a board card).
import { Avatar } from "@/components/ts/Avatar.jsx";

const CHIP = { display: "inline-flex", alignItems: "center", gap: "8px" };

/** WPersonChip({ name }): Avatar 28 + `name`. */
export function WPersonChip({ name }) {
  return (
    <span style={CHIP}>
      <Avatar name={name} size={28} />
      {name}
    </span>
  );
}
```

### 6.12 `src/components/ts/w/WBrand.jsx`: WBrandMark

Lift from: `en-web-imran-jobs` header brand (32), `en-web-login` hero brand (36, word `var(--ink-display)` 16px), `en-web-passport` brand row (28, word 14px ink, followed by the page's "· Work record" span).

```jsx
// The KaamKosh mark and word. Three near-duplicates, kept apart: 32 in the dark top nav
// (en-web-imran-jobs), 36 on the auth hero (en-web-login), 28 on the public work page
// (en-web-passport, followed there by the page's own "· Work record").
import { Icon } from "@/components/ts/Icon.jsx";

const ROW = { display: "flex", alignItems: "center", gap: "10px" };
const MARK_32 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  borderRadius: "8px",
  background: "var(--primary)",
};
const MARK_36 = { ...MARK_32, width: "36px", height: "36px", borderRadius: "10px" };
const MARK_28 = { ...MARK_32, width: "28px", height: "28px" };
const WORD_32 = { fontSize: "15px", fontWeight: "600", color: "#ffffff" };
const WORD_36 = { fontSize: "16px", fontWeight: "600", color: "var(--ink-display)" };
const WORD_28 = { fontSize: "14px", fontWeight: "600" };

const BY = {
  32: { mark: MARK_32, icon: 18, word: WORD_32 },
  36: { mark: MARK_36, icon: 20, word: WORD_36 },
  28: { mark: MARK_28, icon: 16, word: WORD_28 },
};

/**
 * WBrandMark({ size = 32, label, children })
 * size 32 (nav, white word), 36 (auth hero, ink-display word), 28 (passport, ink word).
 * label: the word (pass t("brand.name")). children: drawn after the word in the same row.
 */
export function WBrandMark({ size = 32, label, children }) {
  const look = BY[size] ?? BY[32];
  return (
    <div style={ROW}>
      <span style={look.mark}>
        <Icon name="mic" size={look.icon} stroke="#ffffff" strokeWidth={2} />
      </span>
      <span style={look.word}>{label}</span>
      {children}
    </div>
  );
}
```

### 6.13 `src/components/ts/w/dark/Panel.jsx`: PanelShell, PanelMark, PanelHeader, PanelMicRow

Lift from: `en-web-voice-states` (every state's `<section aria-label="Voice" style={{ padding: "20px", borderRadius: "16px", background: "linear-gradient(180deg, var(--shell-raised), var(--shell-high))", boxShadow: "var(--shadow-md)", color: "#ffffff", … }}>`, the header row, the round mark, the title, the "Silent here" span with its `title`), `en-web-listening` (the ring) and `en-web-imran-hisaab` (the Ask panel: no `aria-label`, `message-circle` mark, title `<span style={{ fontSize: "16px", fontWeight: "500" }}>Ask</span>`, no hint).
- GENERATOR BUG: for the ring the generator prints `boxShadow: "0 0 0 4px var(--primary)55, …"`, which is invalid CSS. Write the literal `"0 0 0 4px #0f766e55, 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)"` as section 6 does.
- Accessibility: the voice panel is a named region (`label` = "Voice" / "आवाज़" passed by F4); the Ask panel has no name (as drawn). The mark is `aria-hidden`.

```jsx
// The always-dark assistant card of the web side column. Lifted from en-web-voice-states (voice
// panel: header with the round mark, title and "Silent here"; the listening ring) and
// en-web-imran-hisaab (Ask panel: same shell without aria-label, message-circle mark, a title
// without flex and without its own colour, no hint).
import { Icon } from "@/components/ts/Icon.jsx";

const SHELL = {
  padding: "20px",
  borderRadius: "16px",
  background: "linear-gradient(180deg, var(--shell-raised), var(--shell-high))",
  boxShadow: "var(--shadow-md)",
  color: "#ffffff",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
};
// en-web-listening: a 4px teal ring (#0f766e at 33% alpha) in front of the md shadow. Literal hex:
// the generator prints "var(--primary)55", which is not valid CSS.
const SHELL_RING = {
  ...SHELL,
  boxShadow: "0 0 0 4px #0f766e55, 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)",
};
const HEADER = { display: "flex", alignItems: "center", gap: "10px" };
const MARK = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  borderRadius: "999px",
  background: "var(--primary)",
};
const TITLE_VOICE = { flex: "1", fontSize: "16px", fontWeight: "500", color: "#ffffff" };
const TITLE_ASK = { fontSize: "16px", fontWeight: "500" };
const HINT = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "12px",
  color: "var(--on-shell-muted)",
};
// The mic button and the composer side by side.
const MIC_ROW = { display: "flex", alignItems: "center", gap: "10px" };

/**
 * PanelShell({ ring = false, label, children, ...rest })
 * A <section> (aria-label = `label` when given; the Ask panel has none). `ring` adds the teal
 * listening ring.
 */
export function PanelShell({ ring = false, label, children, ...rest }) {
  return (
    <section {...rest} aria-label={label} style={ring ? SHELL_RING : SHELL}>
      {children}
    </section>
  );
}

/** PanelMark({ icon = "mic" }): the 32px teal disc with a 16px white icon. */
export function PanelMark({ icon = "mic" }) {
  return (
    <span aria-hidden="true" style={MARK}>
      <Icon name={icon} size={16} stroke="#ffffff" strokeWidth={2} />
    </span>
  );
}

/**
 * PanelHeader({ variant = "voice", mark, title, hint, hintTitle })
 * variant "voice": mark "mic" by default, title takes the row (flex 1, white), then the hint
 * ("Silent here" with a 14px volume-2 icon and the `hintTitle` tooltip) when `hint` is given.
 * variant "ask": mark "message-circle" by default, the title alone (no flex, inherits white).
 */
export function PanelHeader({ variant = "voice", mark, title, hint, hintTitle }) {
  const ask = variant === "ask";
  return (
    <div style={HEADER}>
      <PanelMark icon={mark ?? (ask ? "message-circle" : "mic")} />
      <span style={ask ? TITLE_ASK : TITLE_VOICE}>{title}</span>
      {!ask && hint ? (
        <span title={hintTitle} style={HINT}>
          <Icon name="volume-2" size={14} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** PanelMicRow({ children }): the row that holds MicButton52 and DarkComposer, 10px apart. */
export function PanelMicRow({ children }) {
  return <div style={MIC_ROW}>{children}</div>;
}
```

### 6.14 `src/components/ts/w/dark/DarkButton.jsx`: DarkButton, MicButton52, SendButton40

Lift from: `en-web-voice-states` (S2 "Undo" `<button style={{ flex: "1 1 0", … background: "var(--shell-overlay)", border: "1px solid var(--shell-line)", color: "#ffffff", … }}>`, "OK" `<button style={{ flex: "1 1 0", … background: "var(--primary)", border: "1px solid var(--primary)", color: "#ffffff", boxShadow: "var(--shadow-primary)", … }}>`, the `<button aria-label="Speak">` 52px mic, the `<button aria-label="Send">` 40px send), `en-web-salim-history` ("Open job 141", the dark secondary drawn as an `<a>`).
- Note the dark primary's order is `background, border, color, boxShadow` (the light primary's is `background, color, border, boxShadow`): two separate strings, kept apart.
- The mic is drawn as an `<a>` on `web-imran-jobs`, `web-imran-customer`, `web-imran-menu`, `web-mic-permission`; the kit always draws the `<button>` of `web-meena-*` and `web-voice-states` (a tap starts listening: an action, not a navigation).

```jsx
// Buttons on the dark panel. Lifted from en-web-voice-states (Undo / OK and the other reply
// buttons, both flex: 1 1 0; the 52px mic; the 40px send) and en-web-salim-history ("Open job 141",
// a dark secondary drawn as an <a>).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

// en-web-salim-history "Open job 141" (an <a>): no font-family, no cursor.
const SECONDARY_A = {
  flex: "1 1 0",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};
// en-web-voice-states "Undo" (a <button>): the <a> string with the two button declarations.
const SECONDARY = { ...SECONDARY_A, fontFamily: "inherit", cursor: "pointer" };
// en-web-voice-states "OK" (a <button>): teal, with the primary shadow.
const PRIMARY = {
  flex: "1 1 0",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  border: "1px solid var(--primary)",
  color: "#ffffff",
  boxShadow: "var(--shadow-primary)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
  fontFamily: "inherit",
  cursor: "pointer",
};
// Not drawn as a link; the PRIMARY string without the two button declarations.
const PRIMARY_A = {
  flex: "1 1 0",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  border: "1px solid var(--primary)",
  color: "#ffffff",
  boxShadow: "var(--shadow-primary)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};

const MIC_52 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "52px",
  height: "52px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--primary)",
  border: "0",
  boxShadow: "var(--shadow-primary)",
  textDecoration: "none",
  fontFamily: "inherit",
  cursor: "pointer",
};
const SEND_40 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "40px",
  height: "40px",
  borderRadius: "8px",
  border: "0",
  background: "var(--shell-high)",
  cursor: "pointer",
};

/**
 * DarkButton({ variant = "primary", icon, to, state, href, busy = false, disabled = false,
 *   onClick, children, ...rest })
 * variant "primary" (teal) | "secondary" (#222 on the dark card). Both stretch (flex: 1 1 0), so
 * two share a row and one fills it. A router <Link> with `to`, an <a> with `href`, else a
 * <button type="button">. `icon`: 16px, white, width 2, before the label.
 */
export function DarkButton({
  variant = "primary",
  icon,
  to,
  state,
  href,
  busy = false,
  disabled = false,
  onClick,
  children,
  ...rest
}) {
  const primary = variant === "primary";
  const off = disabled || busy;
  const className = off ? "kk-disabled" : primary ? "kk-hover-primary" : "kk-hover-dark";
  const inside = (
    <>
      {icon ? <Icon name={icon} size={16} stroke="#ffffff" strokeWidth={2} /> : null}
      {children}
    </>
  );
  if (to !== undefined || href !== undefined) {
    const Tag = to !== undefined ? Link : "a";
    const target = to !== undefined ? { to, state } : { href };
    return (
      <Tag
        {...rest}
        {...target}
        data-variant={variant}
        className={className}
        style={primary ? PRIMARY_A : SECONDARY_A}
        aria-disabled={off ? "true" : undefined}
        tabIndex={off ? -1 : rest.tabIndex}
        onClick={(event) => {
          if (off) event.preventDefault();
          else onClick?.(event);
        }}
      >
        {inside}
      </Tag>
    );
  }
  return (
    <button
      {...rest}
      type="button"
      data-variant={variant}
      className={className}
      style={primary ? PRIMARY : SECONDARY}
      disabled={off}
      aria-busy={busy ? "true" : undefined}
      onClick={onClick}
    >
      {inside}
    </button>
  );
}

/**
 * MicButton52({ label, disabled = false, onClick, ...rest })
 * The round teal mic of the panel: a <button type="button" aria-label={label}>, mic 24px white.
 */
export function MicButton52({ label, disabled = false, onClick, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      className={disabled ? "kk-disabled" : "kk-hover-primary"}
      style={MIC_52}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name="mic" size={24} stroke="#ffffff" strokeWidth={2} />
    </button>
  );
}

/**
 * SendButton40({ label, disabled = false, onClick, ...rest })
 * The square send button inside DarkComposer: <button type="button" aria-label={label}>,
 * send 18px white, width 1.75.
 */
export function SendButton40({ label, disabled = false, onClick, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      className={disabled ? "kk-disabled" : undefined}
      style={SEND_40}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name="send" size={18} stroke="#ffffff" strokeWidth={1.75} />
    </button>
  );
}
```

### 6.15 `src/components/ts/w/dark/DarkComposer.jsx`: DarkComposer

Lift from: `en-web-voice-states` S1: `<label style={{ flex: "1", minWidth: "0", display: "flex", alignItems: "center", gap: "6px", height: "52px", padding: "0 6px 0 14px", boxSizing: "border-box", borderRadius: "12px", background: "var(--shell-overlay)", border: "1px solid var(--shell-line)" }}>` > hidden "Sentence" > `<input className="dk" type="text" …>` > the send button.
- Behaviour (ARCHITECTURE.md 5.4 last bullet): Enter sends; Shift+Enter does nothing (one-line input); Enter during IME composition is ignored (`event.nativeEvent.isComposing` or `keyCode === 229`); an empty or blank text is never sent; nothing is sent while `busy`, and the send button is disabled then. The input stays editable while busy.
- Undrawn: the focus ring is on the label (`kk-field`).

```jsx
// The one-line composer of the dark panel. Lifted from en-web-voice-states (voice panel) and
// en-web-imran-hisaab (Ask panel): a 52px dark label holding the hidden name, the input and the
// 40px send button.
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { SendButton40 } from "./DarkButton.jsx";

const FIELD = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  height: "52px",
  padding: "0 6px 0 14px",
  boxSizing: "border-box",
  borderRadius: "12px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
};
const INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  background: "transparent",
  color: "#ffffff",
  fontFamily: "inherit",
  fontSize: "14px",
};

/**
 * DarkComposer({ value, onChange, onSubmit, placeholder, label, sendLabel, inputRef, busy = false })
 * value / onChange(nextText): controlled text. onSubmit(text): called with the trimmed text by
 * Enter (not Shift+Enter, not during IME composition) and by the send button; never with an empty
 * text and never while `busy`. label: the hidden name of the field ("Sentence"); sendLabel: the
 * send button's aria-label ("Send"). While `busy` the send button is disabled; the input stays
 * editable.
 */
export function DarkComposer({
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
  sendLabel,
  inputRef,
  busy = false,
}) {
  const send = () => {
    const text = (value ?? "").trim();
    if (!text || busy) return;
    onSubmit?.(text);
  };
  return (
    <label className="kk-field" style={FIELD}>
      <VisuallyHidden>{label}</VisuallyHidden>
      <input
        ref={inputRef}
        className="dk"
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          event.preventDefault();
          send();
        }}
        style={INPUT}
      />
      <SendButton40 label={sendLabel} disabled={busy} onClick={send} />
    </label>
  );
}
```

### 6.16 `src/components/ts/w/dark/ReplyParts.jsx`: ReplyCardShell, ReplyIconChip, FactRows, FactRow, JobChoiceList, JobChoiceRow, ContextChip, Kbd, SuggestionList, SuggestionChip

Lift from: `en-web-voice-states` (reply card `<div style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "14px", borderRadius: "12px", background: "var(--shell)", border: "1px solid var(--shell-line)" }}>`, the heard card with gap 10 (S16), the six 36px tone chips of S2 / S3 / S4 / S8 / S9 / S7, the fact rows of S2, the job choice rows of S12 / S17, the context chip of S6, the `<kbd>` of S1) and `en-web-meena-hisaab` (the suggestion chip as a `<button>`, and its column wrapper `<div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px" }}>`).
- Box-model traps: the chip is 36px + 1px border = 38px; the kbd 22px + 1px border = 24px.
- `en-web-imran-hisaab` draws the suggestion chips as `<a>` (content-box: 36 + 12 + 2 = 50px tall); the kit is the `<button>` of `en-web-meena-hisaab` (the browser's border-box: 36px). Decided; U11's capture of `web-imran-hisaab` will list this 14px height difference as expected.
- The neutral chip's icon is `#d4d4d4` (`TONE_DARK.neutral.text`), a literal with no token.

```jsx
// The pieces of a reply inside the dark panel. Lifted from en-web-voice-states (reply card, tone
// chips in six dark tones, fact rows, job choice rows, the job context chip, kbd) and
// en-web-imran-hisaab (the suggestion chip of the Ask panel).
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE_DARK } from "@/components/ts/tokens.js";

// The reply card (gap 12) and the heard card (gap 10): black inset on the gradient.
const CARD_12 = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "14px",
  borderRadius: "12px",
  background: "var(--shell)",
  border: "1px solid var(--shell-line)",
};
const CARD_10 = { ...CARD_12, gap: "10px" };

// content-box: 36px + 1px border = 38px.
function chipStyle(tone) {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "36px",
    height: "36px",
    flex: "none",
    borderRadius: "999px",
    background: tone.soft,
    border: `1px solid ${tone.line}`,
  };
}
const CHIP_BY = Object.fromEntries(Object.entries(TONE_DARK).map(([k, v]) => [k, chipStyle(v)]));

const FACTS = {
  display: "flex",
  flexDirection: "column",
  borderTop: "1px solid var(--shell-line)",
};
const FACT = {
  display: "flex",
  gap: "12px",
  padding: "8px 0",
  borderBottom: "1px solid var(--shell-line)",
  fontSize: "14px",
};
const FACT_LABEL = { flex: "none", width: "92px", color: "var(--on-shell-muted)" };
const FACT_VALUE = { flex: "1", color: "#ffffff" };

const CHOICE = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minHeight: "48px",
  padding: "6px 12px",
  borderRadius: "8px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  textDecoration: "none",
  textAlign: "left",
  fontFamily: "inherit",
  cursor: "pointer",
};
const CHOICE_TEXT = {
  flex: "1",
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
};
const CHOICE_TITLE = { fontSize: "14px", fontWeight: "500", color: "#ffffff" };
const CHOICE_SUB = { fontSize: "13px", color: "var(--on-shell-muted)" };
const CHOICE_LIST = { display: "flex", flexDirection: "column", gap: "6px" };

const CONTEXT = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "8px 12px",
  borderRadius: "8px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  fontSize: "13px",
  color: "var(--on-shell-muted)",
};
const CONTEXT_STRONG = { color: "#ffffff", fontWeight: "500" };

// content-box: 22px + 1px border = 24px.
const KBD = {
  display: "inline-flex",
  alignItems: "center",
  height: "22px",
  padding: "0 6px",
  borderRadius: "6px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
  fontFamily: "inherit",
  fontSize: "12px",
  fontWeight: "500",
};

// en-web-meena-hisaab (a <button>; en-web-imran-hisaab draws the same string on an <a>).
const SUGGESTION = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  minHeight: "36px",
  padding: "6px 12px",
  borderRadius: "999px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
  fontSize: "13px",
  textDecoration: "none",
  textAlign: "left",
  fontFamily: "inherit",
  cursor: "pointer",
};
const SUGGESTION_DOT = {
  width: "6px",
  height: "6px",
  borderRadius: "999px",
  background: "var(--data-coral)",
};
const SUGGESTION_LIST = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "8px",
};

/** ReplyCardShell({ gap = "12px", children, ...rest }): the black card; "10px" for the heard card. */
export function ReplyCardShell({ gap = "12px", children, ...rest }) {
  return (
    <div {...rest} style={gap === "10px" ? CARD_10 : CARD_12}>
      {children}
    </div>
  );
}

/**
 * ReplyIconChip({ tone = "neutral", icon })
 * The 36px round tone chip at the head of a reply: TONE_DARK fill and line, `icon` 18px, width 2,
 * in the tone's text colour (#d4d4d4 for neutral).
 */
export function ReplyIconChip({ tone = "neutral", icon }) {
  const key = CHIP_BY[tone] ? tone : "neutral";
  return (
    <span aria-hidden="true" data-tone={key} style={CHIP_BY[key]}>
      <Icon name={icon} size={18} stroke={TONE_DARK[key].text} strokeWidth={2} />
    </span>
  );
}

/** FactRows({ children }): the ruled list of FactRow under a reply line. */
export function FactRows({ children }) {
  return <div style={FACTS}>{children}</div>;
}

/** FactRow({ label, children }): a 92px muted label and the white value. */
export function FactRow({ label, children }) {
  return (
    <div style={FACT}>
      <span style={FACT_LABEL}>{label}</span>
      <span style={FACT_VALUE}>{children}</span>
    </div>
  );
}

/** JobChoiceList({ children }): the column of JobChoiceRow, 6px apart. */
export function JobChoiceList({ children }) {
  return <div style={CHOICE_LIST}>{children}</div>;
}

/**
 * JobChoiceRow({ title, subtitle, onClick, ...rest })
 * A <button type="button">: 14px white title over a 13px muted subtitle, chevron-right 16px.
 */
export function JobChoiceRow({ title, subtitle, onClick, ...rest }) {
  return (
    <button {...rest} type="button" className="kk-hover-dark" style={CHOICE} onClick={onClick}>
      <span style={CHOICE_TEXT}>
        <span style={CHOICE_TITLE}>{title}</span>
        {subtitle !== undefined && subtitle !== null ? (
          <span style={CHOICE_SUB}>{subtitle}</span>
        ) : null}
      </span>
      <Icon name="chevron-right" size={16} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
    </button>
  );
}

/**
 * ContextChip({ label, note })
 * The job the panel speaks to: hash 14px, then `label` in white 500 ("Job 141 · Sharma ji · Swift")
 * and, after one space, the muted `note` ("· no name needed").
 */
export function ContextChip({ label, note }) {
  return (
    <div style={CONTEXT}>
      <Icon name="hash" size={14} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
      <span>
        <span style={CONTEXT_STRONG}>{label}</span>
        {note ? ` ${note}` : null}
      </span>
    </div>
  );
}

/** Kbd({ children }): a <kbd> key cap ("Space", "/", "Ctrl Z"). */
export function Kbd({ children }) {
  return <kbd style={KBD}>{children}</kbd>;
}

/** SuggestionList({ children }): the column of SuggestionChip, left-aligned, 8px apart. */
export function SuggestionList({ children }) {
  return <div style={SUGGESTION_LIST}>{children}</div>;
}

/**
 * SuggestionChip({ onClick, children, ...rest })
 * A <button type="button"> pill: a 6px coral dot, then the question text (13px white).
 */
export function SuggestionChip({ onClick, children, ...rest }) {
  return (
    <button {...rest} type="button" className="kk-hover-dark" style={SUGGESTION} onClick={onClick}>
      <span aria-hidden="true" style={SUGGESTION_DOT} />
      {children}
    </button>
  );
}
```

### 6.17 `src/components/ts/w/dark/index.js`: the dark barrel

```js
// The dark assistant-card parts ("ts/w/dark"). Also re-exported by "@/components/ts/w/index.js".
export { DarkButton, MicButton52, SendButton40 } from "./DarkButton.jsx";
export { DarkComposer } from "./DarkComposer.jsx";
export { PanelHeader, PanelMark, PanelMicRow, PanelShell } from "./Panel.jsx";
export {
  ContextChip,
  FactRow,
  FactRows,
  JobChoiceList,
  JobChoiceRow,
  Kbd,
  ReplyCardShell,
  ReplyIconChip,
  SuggestionChip,
  SuggestionList,
} from "./ReplyParts.jsx";
```

### 6.18 `src/components/ts/w/index.js`: the web kit barrel

Export order is the one `biome check --write` produces (organizeImports); let it sort if it wants.

```js
// The web kit ("ts/w"), dark panel parts included. Import from "@/components/ts/w/index.js".
// Every part is lifted from the artboard named in its file; none takes a colour or a size.
export * from "./dark/index.js";
export { WBackLink } from "./WBackLink.jsx";
export { WBadge, WBadgeGroup } from "./WBadge.jsx";
export { twinBarHeight, WBarCell, WLegend, WTwinBarChart } from "./WBars.jsx";
export { WBrandMark } from "./WBrand.jsx";
export { WButton } from "./WButton.jsx";
export { WCard, WCardHead } from "./WCard.jsx";
export {
  WFilterPill,
  WMonthSelect,
  WPillRow,
  WSearchField,
  WSegmented,
  WToolbar,
} from "./WFilters.jsx";
export { WIconButton } from "./WIconButton.jsx";
export { WColumns, WMain, WPageHead, WSide } from "./WPage.jsx";
export { WPersonChip } from "./WPerson.jsx";
export { WMiniStat, WStatDivider, WStatGroup, WStatTile } from "./WStats.jsx";
export { WGroupRow, WTable, WTableFrame, WTd, WTHead, WTh } from "./WTable.jsx";
```
### 6.19 `src/components/ts/w/gallery/samples.js`: the gallery's sample words

The gallery draws every part with the artboard's own words in both languages, so the kit check (section 9) can find each part by its text. The file below was generated from the artboards' JSX by `SP/tmp/briefs/F1W/gen_samples.py` (each key names a board, the English text and which occurrence; the Hindi value is the same text slot of the `hi-` file) together with `SP/tmp/briefs/F1W/textlist.py`. Write it exactly as printed. If you want to regenerate it (only if a key is missing), run `python3 $SP/tmp/briefs/F1W/gen_samples.py $W/jsx > src/components/ts/w/gallery/samples.js` from `FE` after step 2.2, then `npx biome check --write` it; the output must equal the file below.

These are sample words, not UI strings: they are never imported outside `src/components/ts/w/gallery/`.

```js
// The web kit gallery's sample words, EN and HI, copied from the artboards. Generated from the
// artboards' JSX (artboard.mjs jsx): the same text slot of en-<board> and hi-<board>. Not UI strings.
export const SAMPLES = {
  en: {
    "panel.title": "Speak or type",
    "panel.hint": "Silent here",
    "panel.sentence": "Sentence",
    "panel.kbdSpeak": "speak / stop",
    "panel.kbdType": "type",
    "panel.kbdUndo": "undo",
    "jobs.title": "Jobs",
    "jobs.subtitle": "94 finished jobs · Sat, Nov 28",
    "jobs.all": "All",
    "jobs.pending": "Pending",
    "jobs.week": "This week",
    "jobs.search": "Search customer or work",
    "jobs.thTime": "Time",
    "jobs.thCustomer": "Customer",
    "jobs.thWork": "Work, as said",
    "jobs.thPayment": "Payment",
    "jobs.today": "Today · Sat, Nov 28",
    "jobs.yesterday": "Yesterday · Fri, Nov 27",
    "jobs.justSaved": "Just saved",
    "jobs.work1": "naya MCB lagaya",
    "jobs.paid": "Paid",
    "jobs.work2": "tubelight lagayi",
    "jobs.work3": "geyser ka thermostat badla",
    "jobs.saved": "Saved",
    "jobs.savedLine": "Sharma ji: naya MCB lagaya, ₹450 received. Saved.",
    "jobs.factCustomer": "Customer",
    "jobs.factFinding": "Finding",
    "jobs.finding": "MCB baar baar trip ho raha tha",
    "jobs.factWork": "Work",
    "jobs.factAmount": "₹450 · received",
    "jobs.undo": "Undo",
    "jobs.ok": "OK",
    "jobs.pendingMoney": "Pending money",
    "jobs.received": "Received",
    "jobs.thisMonth": "This month",
    "jobs.hisaab": "Hisaab",
    "jobs.earned": "Earned",
    "jobs.jobs": "Jobs",
    "job.back": "Job cards",
    "job.completed": "Completed",
    "job.confirmed": "Confirmed",
    "job.repeat": "Repeat",
    "job.subtitle": "DL 3C AB 1234 · 3rd visit",
    "job.previous": "Previous",
    "job.next": "Next",
    "job.with": "With",
    "job.due": "Due",
    "job.dueValue": "Sun, Nov 29",
    "job.total": "Total",
    "job.payment": "Payment",
    "job.paymentValue": "Received",
    "job.complaintMeta": "Complaint · opened by Meena, 10:05",
    "job.complaint": "Brake se awaaz aa rahi hai",
    "job.updates": "Updates",
    "job.updatesSub": "Every update, as said, with who and when",
    "job.showRemoved": "Show removed",
    "job.money": "Money",
    "job.noName": "· no name needed",
    "job.closed": "Job closed",
    "customer.back": "Jobs",
    "customer.since": "Customer since Aug 2026",
    "customer.merge": "Merge customer",
    "customer.when": "Sat, Nov 28 · 11:40",
    "customer.selected": "Selected job",
    "customer.completed": "Completed",
    "customer.justSaved": "Just saved",
    "customer.finding": "Finding",
    "customer.from": "From Sharma ji",
    "customer.jobs": "Jobs",
    "customer.earned": "Earned",
    "customer.pending": "Pending",
    "hisaab.title": "Hisaab",
    "hisaab.subtitle": "Nov 1 – 28, 2026 · counted from saved jobs",
    "hisaab.month": "Month",
    "hisaab.nov": "November 2026",
    "hisaab.oct": "October 2026",
    "hisaab.earnedTitle": "Earned this month",
    "hisaab.earnedSub": "21 jobs · ₹679 per job · Oct ₹16,900",
    "hisaab.spentTitle": "Spent on parts",
    "hisaab.spentSub": "said with parts words",
    "hisaab.keptTitle": "Kept",
    "hisaab.keptSub": "earned minus spent",
    "hisaab.pendingTitle": "Pending money",
    "hisaab.pendingSub": "2 jobs, any month",
    "hisaab.monthly": "Month by month",
    "hisaab.monthlySub": "Last 6 months · earned and spent",
    "hisaab.legendEarned": "Earned",
    "hisaab.legendSpent": "Spent on parts",
    "hisaab.m.jun": "Jun",
    "hisaab.m.jul": "Jul",
    "hisaab.m.aug": "Aug",
    "hisaab.m.sep": "Sep",
    "hisaab.m.oct": "Oct",
    "hisaab.m.nov": "Nov",
    "hisaab.byType": "Work by type",
    "hisaab.byTypeSub": "This month · largest first",
    "hisaab.thType": "Type",
    "hisaab.thJobs": "Jobs",
    "hisaab.thMoney": "Money",
    "hisaab.wiring": "Wiring",
    "hisaab.wiringJobs": "6 jobs",
    "hisaab.ask": "Ask",
    "hisaab.askIntro":
      "Ask anything about your own work and money. I count from saved jobs, name the period, and never change anything.",
    "hisaab.chip1": "Pichhle mahine kitna kamaya?",
    "hisaab.chip2": "Kis kaam se sabse zyada kamaai hui?",
    "hisaab.chip3": "Kiska paisa baaki hai?",
    "home.title": "Home",
    "home.subtitle": "Meena Service Centre · Sat, Nov 28",
    "home.allJobs": "All job cards",
    "home.open": "Open",
    "home.openSub": "not completed",
    "home.late": "Late",
    "home.lateSub": "due day passed",
    "home.parts": "Waiting for parts",
    "home.partsSub": "said “parts ka wait”",
    "home.awaiting": "Awaiting OK",
    "home.awaitingSub": "completed, not confirmed",
    "home.awaitingTitle": "Awaiting your OK",
    "home.awaitingTitleSub": "Nothing waits for this. After the OK only you can change the job.",
    "home.okAll": "OK all (2)",
    "home.thNo": "No.",
    "home.thCustomer": "Customer · vehicle",
    "home.costTitle": "Cost requests",
    "home.costSub": "Work never waits for your answer",
    "home.costBadge": "Cost request",
    "home.no": "No",
    "home.pendingTitle": "Pending money",
    "home.team": "Team today",
    "raju.thNo": "No.",
    "raju.thWith": "With",
    "raju.thStatus": "Status",
    "raju.parts": "Waiting for parts",
    "raju.late": "Late",
    "raju.withYou": "With you",
    "raju.new": "New",
    "board.table": "Table",
    "board.board": "Board",
    "board.search": "Search name, plate or number",
    "menu.language": "Language",
    "ask.clear": "Clear",
    "ask.answer": "October: ₹16,900 earned from 26 jobs. ₹3,800 spent on parts, ₹13,100 kept.",
    "ask.notAvailable": "This is not available yet. Ask like this: pichhle mahine kitna kamaya?",
    "ask.openHisaab": "Open Hisaab",
    "login.submit": "Log in",
    "passport.record": "· Work record",
    "mywork.done": "Jobs completed",
    "mywork.doneSub": "since Jun 2026",
    "mywork.employer": "Employer attested",
    "mywork.employerSub": "Meena gave the OK",
    "mywork.self": "Self recorded",
    "mywork.selfSub": "waiting for the OK",
    "mywork.all": "All",
    "mywork.open": "Open page",
    "states.saved": "Saved",
    "states.newJob": "New job?",
    "states.changed": "Amount changed",
    "states.open": "Already open",
    "states.notUnderstood": "Didn’t understand",
    "states.removed": "Removed",
    "states.found": "2 jobs found",
    "states.foundLine": "2 jobs found. Open the job and speak.",
    "states.choice1Sub": "AC thanda nahi kar raha",
    "states.heard": "Heard",
    "states.heardQuote":
      "“Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.”",
    "states.saving": "Saving…",
    "meena.chip1": "Is mahine kisne kitne job kiye?",
    "meena.chip2": "Kiska paisa baaki hai?",
    "meena.chip3": "Pichhle mahine kitna kamaya?",
    "salim.openJob": "Open job 141",
    "panel.label": "Voice",
    "panel.speak": "Speak",
    "panel.send": "Send",
    "panel.hintTitle": "Replies are shown, not spoken, on a wide screen",
    "panel.placeholder": "Say or type: whose job, what you did, how much",
    "hisaab.askPlaceholder": "Ask about your money",
    "customer.editFinding": "Edit Finding",
    "board.view": "View",
  },
  hi: {
    "panel.title": "बोलिए या लिखिए",
    "panel.hint": "यहाँ आवाज़ बंद",
    "panel.sentence": "वाक्य",
    "panel.kbdSpeak": "बोलें / रोकें",
    "panel.kbdType": "लिखें",
    "panel.kbdUndo": "हटाएँ",
    "jobs.title": "काम",
    "jobs.subtitle": "94 पूरे job · शनि, 28 नवंबर",
    "jobs.all": "सब",
    "jobs.pending": "बाक़ी",
    "jobs.week": "इस हफ़्ते",
    "jobs.search": "ग्राहक या काम खोजें",
    "jobs.thTime": "समय",
    "jobs.thCustomer": "ग्राहक",
    "jobs.thWork": "काम, जैसा बोला",
    "jobs.thPayment": "पेमेंट",
    "jobs.today": "आज · शनि, 28 नवंबर",
    "jobs.yesterday": "कल · शुक्र, 27 नवंबर",
    "jobs.justSaved": "अभी save हुआ",
    "jobs.work1": "नया MCB लगाया",
    "jobs.paid": "मिले",
    "jobs.work2": "tubelight लगायी",
    "jobs.work3": "geyser का thermostat बदला",
    "jobs.saved": "Save हो गया",
    "jobs.savedLine": "Sharma ji: नया MCB लगाया, 450 रुपये मिले। Save हो गया।",
    "jobs.factCustomer": "ग्राहक",
    "jobs.factFinding": "क्या मिला",
    "jobs.finding": "MCB बार बार trip हो रहा था",
    "jobs.factWork": "काम",
    "jobs.factAmount": "₹450 · मिले",
    "jobs.undo": "हटाएँ",
    "jobs.ok": "OK",
    "jobs.pendingMoney": "पैसा बाक़ी",
    "jobs.received": "मिल गए",
    "jobs.thisMonth": "इस महीने",
    "jobs.hisaab": "हिसाब",
    "jobs.earned": "कमाई",
    "jobs.jobs": "Job",
    "job.back": "Job card",
    "job.completed": "Complete",
    "job.confirmed": "Confirm",
    "job.repeat": "दोबारा",
    "job.subtitle": "DL 3C AB 1234 · तीसरी visit",
    "job.previous": "पिछला",
    "job.next": "अगला",
    "job.with": "किसके पास",
    "job.due": "कब तक",
    "job.dueValue": "रवि, 29 नवं",
    "job.total": "कुल",
    "job.payment": "पेमेंट",
    "job.paymentValue": "मिले",
    "job.complaintMeta": "शिकायत · Meena ने खोला, 10:05",
    "job.complaint": "Brake से आवाज़ आ रही है",
    "job.updates": "Updates",
    "job.updatesSub": "हर update, जैसा बोला, किसने और कब",
    "job.showRemoved": "हटाए हुए दिखाएँ",
    "job.money": "पैसा",
    "job.noName": "· नाम ज़रूरी नहीं",
    "job.closed": "Job बंद",
    "customer.back": "काम",
    "customer.since": "Aug 2026 से ग्राहक",
    "customer.merge": "ग्राहक जोड़ें",
    "customer.when": "शनि, 28 नवंबर · 11:40",
    "customer.selected": "चुना हुआ job",
    "customer.completed": "Complete",
    "customer.justSaved": "अभी save हुआ",
    "customer.finding": "क्या मिला",
    "customer.from": "Sharma ji से",
    "customer.jobs": "Job",
    "customer.earned": "कमाई",
    "customer.pending": "बाक़ी",
    "hisaab.title": "हिसाब",
    "hisaab.subtitle": "1 – 28 नवंबर 2026 · save किए job से गिना",
    "hisaab.month": "महीना",
    "hisaab.nov": "नवंबर 2026",
    "hisaab.oct": "अक्टूबर 2026",
    "hisaab.earnedTitle": "इस महीने की कमाई",
    "hisaab.earnedSub": "21 job · ₹679 प्रति job · अक्टू ₹16,900",
    "hisaab.spentTitle": "सामान पर खर्च",
    "hisaab.spentSub": "सामान वाले शब्दों से",
    "hisaab.keptTitle": "बचे",
    "hisaab.keptSub": "कमाई घटा खर्च",
    "hisaab.pendingTitle": "पैसा बाक़ी",
    "hisaab.pendingSub": "2 job, कोई भी महीना",
    "hisaab.monthly": "महीने दर महीने",
    "hisaab.monthlySub": "पिछले 6 महीने · कमाई और खर्च",
    "hisaab.legendEarned": "कमाई",
    "hisaab.legendSpent": "सामान पर खर्च",
    "hisaab.m.jun": "जून",
    "hisaab.m.jul": "जुलाई",
    "hisaab.m.aug": "अगस्त",
    "hisaab.m.sep": "सितं",
    "hisaab.m.oct": "अक्टू",
    "hisaab.m.nov": "नवं",
    "hisaab.byType": "काम के हिसाब से",
    "hisaab.byTypeSub": "इस महीने · बड़ा पहले",
    "hisaab.thType": "प्रकार",
    "hisaab.thJobs": "Job",
    "hisaab.thMoney": "पैसा",
    "hisaab.wiring": "Wiring",
    "hisaab.wiringJobs": "6 job",
    "hisaab.ask": "पूछिए",
    "hisaab.askIntro":
      "अपने काम और पैसे के बारे में कुछ भी पूछिए। मैं save किए job से गिनता हूँ, समय बताता हूँ, और कुछ नहीं बदलता।",
    "hisaab.chip1": "पिछले महीने कितना कमाया?",
    "hisaab.chip2": "किस काम से सबसे ज़्यादा कमाई हुई?",
    "hisaab.chip3": "किसका पैसा बाक़ी है?",
    "home.title": "Home",
    "home.subtitle": "Meena Service Centre · शनि, 28 नवंबर",
    "home.allJobs": "सारे job card",
    "home.open": "खुले",
    "home.openSub": "complete नहीं",
    "home.late": "Late",
    "home.lateSub": "तारीख़ निकल गई",
    "home.parts": "Parts का wait",
    "home.partsSub": "“parts का wait” बोला",
    "home.awaiting": "OK बाक़ी",
    "home.awaitingSub": "complete, confirm नहीं",
    "home.awaitingTitle": "आपका OK बाक़ी",
    "home.awaitingTitleSub": "काम इसका इंतज़ार नहीं करता। OK के बाद job सिर्फ़ आप बदल सकती हैं।",
    "home.okAll": "सब OK (2)",
    "home.thNo": "No.",
    "home.thCustomer": "ग्राहक · गाड़ी",
    "home.costTitle": "खर्चे की मंज़ूरी",
    "home.costSub": "काम आपके जवाब का इंतज़ार नहीं करता",
    "home.costBadge": "खर्चे की मंज़ूरी",
    "home.no": "नहीं",
    "home.pendingTitle": "पैसा बाक़ी",
    "home.team": "आज की team",
    "raju.thNo": "No.",
    "raju.thWith": "किसके पास",
    "raju.thStatus": "Status",
    "raju.parts": "Parts का wait",
    "raju.late": "Late",
    "raju.withYou": "आपके पास",
    "raju.new": "नया",
    "board.table": "Table",
    "board.board": "Board",
    "board.search": "नाम, plate या नंबर खोजें",
    "menu.language": "भाषा",
    "ask.clear": "साफ़ करें",
    "ask.answer": "अक्टूबर में ₹16,900 की कमाई, 26 job। सामान पर ₹3,800 खर्च, ₹13,100 बचे।",
    "ask.notAvailable": "यह जानकारी अभी अनुपलब्ध है। ऐसे पूछिए: पिछले महीने कितना कमाया?",
    "ask.openHisaab": "हिसाब खोलें",
    "login.submit": "Login करें",
    "passport.record": "· काम का रिकॉर्ड",
    "mywork.done": "Complete job",
    "mywork.doneSub": "जून 2026 से",
    "mywork.employer": "मालिक की पुष्टि",
    "mywork.employerSub": "Meena ने OK दिया",
    "mywork.self": "खुद दर्ज",
    "mywork.selfSub": "OK का इंतज़ार",
    "mywork.all": "सब",
    "mywork.open": "Page खोलें",
    "states.saved": "Save हो गया",
    "states.newJob": "नया job?",
    "states.changed": "Amount बदला",
    "states.open": "पहले से खुला",
    "states.notUnderstood": "समझ नहीं आया",
    "states.removed": "हटा दिया",
    "states.found": "2 job मिले",
    "states.foundLine": "2 job मिले। Job खोलकर बोलिए।",
    "states.choice1Sub": "AC ठंडा नहीं कर रहा",
    "states.heard": "सुना",
    "states.heardQuote":
      "“Sharma ji की Swift, आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।”",
    "states.saving": "Save हो रहा है…",
    "meena.chip1": "इस महीने किसने कितने job किए?",
    "meena.chip2": "किसका पैसा बाक़ी है?",
    "meena.chip3": "पिछले महीने कितना कमाया?",
    "salim.openJob": "Job 141 खोलें",
    "panel.label": "आवाज़",
    "panel.speak": "बोलिए",
    "panel.send": "भेजें",
    "panel.hintTitle": "बड़ी screen पर जवाब दिखते हैं, बोले नहीं जाते",
    "panel.placeholder": "बोलिए या लिखिए: किसका काम, क्या किया, कितने पैसे",
    "hisaab.askPlaceholder": "पैसे के बारे में पूछिए",
    "customer.editFinding": "बदलें क्या मिला",
    "board.view": "View",
  },
};

/** sampleText(lang, key): the sample word for this language (English when the key has no Hindi). */
export function sampleText(lang, key) {
  return SAMPLES[lang]?.[key] ?? SAMPLES.en[key] ?? key;
}
```

### 6.20 `src/components/ts/w/gallery/WKitFrames.jsx` and `src/features/dev/kit/KitSectionW.jsx`: the gallery section

`WKitFrames` draws the frames of section 1. Each frame is a 1368px white sheet (the sheet content width at a 1440px window) so that every part gets the same width as in its artboard: main-column parts inside `WMain`, side-column parts inside `WSide`, reply parts inside a `PanelShell` (358px on the states board, 352.4px in a page side column). Markup that is not a kit part (a reply's head row, the hints row, a cell's time span) is copied from the artboards inside this file only. A few parts sit in `ROW` (`display: flex; gap: 8px`) because a column would stretch them; the login card is a flex column because the artboard's is (its 44px button stretches as a flex item); the language block is 292px wide as in `en-web-imran-menu`.

The frames use `noop` handlers: nothing in the gallery does anything. Links point at `/dev/kit`.

```jsx
// The web kit gallery (DEV only, shown at /dev/kit under the phone section). Each frame draws
// kit parts with one artboard's sample words, in a 1368px box (the white sheet's content width
// at a 1440px window) and in the column the artboard puts them in, so the kit check can compare
// every part with the artboard element it was lifted from. Markup that is not a kit part (a
// reply's head row, a hint row) is copied from the artboard here only to hold the parts.
import { useLang } from "@/i18n/index.jsx";
import {
  ContextChip,
  DarkButton,
  DarkComposer,
  FactRow,
  FactRows,
  JobChoiceList,
  JobChoiceRow,
  Kbd,
  MicButton52,
  PanelHeader,
  PanelMicRow,
  PanelShell,
  ReplyCardShell,
  ReplyIconChip,
  SuggestionChip,
  SuggestionList,
  WBadge,
  WBadgeGroup,
  WBarCell,
  WBrandMark,
  WButton,
  WCard,
  WCardHead,
  WColumns,
  WFilterPill,
  WGroupRow,
  WIconButton,
  WLegend,
  WMain,
  WMiniStat,
  WMonthSelect,
  WPageHead,
  WPersonChip,
  WPillRow,
  WSearchField,
  WSegmented,
  WSide,
  WStatDivider,
  WStatGroup,
  WStatTile,
  WTable,
  WTableFrame,
  WTd,
  WTHead,
  WTh,
  WToolbar,
  WTwinBarChart,
} from "../index.js";
import { sampleText } from "./samples.js";

const FONT = "Inter, 'Noto Sans Devanagari', system-ui, sans-serif";
// The white sheet of every web artboard: 24px padding around a 1368px content box.
const FRAME = {
  width: "1368px",
  padding: "24px",
  background: "var(--surface)",
  borderRadius: "16px",
  fontFamily: FONT,
  color: "var(--ink)",
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};
// Holds parts at their own width side by side (a column would stretch them).
const ROW = { display: "flex", gap: "8px" };
const CAPTION = { fontSize: "12px", color: "var(--ink-subtle)" };
// The dark top bar the nav brand sits on (en-web-imran-jobs header).
const DARK_BAR = { background: "var(--shell)", padding: "8px 20px" };
// Copied from the artboards, not kit parts.
const REPLY_HEAD = { display: "flex", alignItems: "center", gap: "10px" };
const REPLY_TITLE = { fontSize: "16px", fontWeight: "600", color: "#ffffff" };
const REPLY_LINE = { margin: "0", fontSize: "15px", lineHeight: "1.5", color: "#ffffff" };
const REPLY_ACTIONS = { display: "flex", gap: "8px" };
const HINTS = {
  display: "flex",
  flexWrap: "wrap",
  gap: "12px",
  fontSize: "12px",
  color: "var(--on-shell-muted)",
};
const HINT = { display: "inline-flex", alignItems: "center", gap: "6px" };
const MINI_ROW = { display: "flex", gap: "20px" };
const MINI_GRID = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "12px",
};
const BADGE_PAIR = { display: "flex", gap: "6px" };
const FIELD_LABEL = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const TIME = { color: "var(--ink-muted)" };
const NAME = { fontWeight: "500" };
const NAME_LINK = { color: "var(--ink)", fontWeight: "500", textDecoration: "none" };
const AMOUNT = { fontWeight: "600", fontVariantNumeric: "tabular-nums" };
const MUTED = { color: "var(--ink-muted)" };
const ASK_INTRO = {
  margin: "0",
  fontSize: "14px",
  lineHeight: "1.55",
  color: "var(--on-shell-muted)",
};
const COMPLAINT_ROW = { display: "flex", gap: "10px", alignItems: "flex-start" };
const COMPLAINT_COL = { display: "flex", flexDirection: "column", gap: "2px" };
const COMPLAINT_META = { fontSize: "13px", color: "var(--ink-muted)" };
const COMPLAINT_TEXT = { fontSize: "15px", fontWeight: "500" };
const ANSWER_P = { margin: "0", fontSize: "15px", lineHeight: "1.55" };
const NA_ROW = { display: "flex", gap: "10px", alignItems: "flex-start" };
const NA_TEXT = { fontSize: "15px", lineHeight: "1.5" };
const HERO = { background: "var(--primary-tint)", padding: "48px", borderRadius: "24px" };
// en-web-login: the card is a column, so the 44px block button stretches as a flex item.
const AUTH_CARD = {
  width: "480px",
  display: "flex",
  flexDirection: "column",
  background: "var(--surface)",
  borderRadius: "16px",
  padding: "32px",
  boxSizing: "border-box",
};
const PASSPORT_WORD = { fontSize: "14px", color: "var(--ink-muted)" };
// en-web-imran-menu: the language block is 292px wide inside the 300px menu.
const MENU_BOX = { width: "292px" };
// en-web-voice-states: four 358px columns, each state a panel.
const STATES = { display: "grid", gridTemplateColumns: "repeat(4, 358px)", gap: "24px" };
const HEARD_LABEL = { fontSize: "13px", color: "var(--on-shell-muted)" };
const HEARD_QUOTE = { fontSize: "15px", lineHeight: "1.5" };
const SAVING = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  color: "var(--primary-dark-text)",
};
const DOT_1 = { width: "8px", height: "8px", borderRadius: "999px", background: "var(--primary)" };
const DOT_2 = { ...DOT_1, background: "var(--primary-mid)" };
const DOT_3 = { ...DOT_1, background: "var(--primary-light)" };

function noop() {}

/** One frame: a captioned 1368px sheet named "kit w/<name>". */
function Frame({ name, children }) {
  return (
    <section aria-label={`kit w/${name}`} style={FRAME}>
      <span style={CAPTION}>{`kit w/${name}`}</span>
      {children}
    </section>
  );
}

/** The voice panel at rest under a reply (header, mic row, hints), as on en-web-imran-jobs. */
function VoicePanelFrame({ s, children, ring = false }) {
  return (
    <PanelShell label={s("panel.label")} ring={ring}>
      <PanelHeader
        title={s("panel.title")}
        hint={s("panel.hint")}
        hintTitle={s("panel.hintTitle")}
      />
      {children}
      <PanelMicRow>
        <MicButton52 label={s("panel.speak")} onClick={noop} />
        <DarkComposer
          value=""
          onChange={noop}
          onSubmit={noop}
          placeholder={s("panel.placeholder")}
          label={s("panel.sentence")}
          sendLabel={s("panel.send")}
        />
      </PanelMicRow>
      <div style={HINTS}>
        <span style={HINT}>
          <Kbd>Space</Kbd>
          {s("panel.kbdSpeak")}
        </span>
        <span style={HINT}>
          <Kbd>/</Kbd>
          {s("panel.kbdType")}
        </span>
        <span style={HINT}>
          <Kbd>Ctrl Z</Kbd>
          {s("panel.kbdUndo")}
        </span>
      </div>
    </PanelShell>
  );
}

function JobsFrame({ s }) {
  return (
    <Frame name="jobs">
      <div style={DARK_BAR}>
        <WBrandMark size={32} label="KaamKosh" />
      </div>
      <WPageHead
        title={s("jobs.title")}
        subtitle={s("jobs.subtitle")}
        actions={
          <WButton variant="secondary" size={40} icon="list">
            Export
          </WButton>
        }
      />
      <WColumns>
        <WMain>
          <WToolbar>
            <WPillRow>
              <WFilterPill active count={94}>
                {s("jobs.all")}
              </WFilterPill>
              <WFilterPill count={2}>{s("jobs.pending")}</WFilterPill>
              <WFilterPill count={9}>{s("jobs.week")}</WFilterPill>
            </WPillRow>
            <WSearchField value="" onChange={noop} label={s("jobs.search")} />
          </WToolbar>
          <WTableFrame>
            <WTable minWidth={720}>
              <WTHead>
                <WTh>{s("jobs.thTime")}</WTh>
                <WTh>{s("jobs.thCustomer")}</WTh>
                <WTh>{s("jobs.thWork")}</WTh>
                <WTh align="right">Amount</WTh>
                <WTh>{s("jobs.thPayment")}</WTh>
              </WTHead>
              <tbody>
                <WGroupRow colSpan={5}>{s("jobs.today")}</WGroupRow>
                <tr>
                  <WTd highlight>
                    <span style={TIME}>11:40</span>
                  </WTd>
                  <WTd highlight>
                    <a href="#kit" style={NAME_LINK}>
                      Sharma ji · Sector 12
                    </a>{" "}
                    <WBadge tone="primary" icon="check">
                      {s("jobs.justSaved")}
                    </WBadge>
                  </WTd>
                  <WTd highlight>{s("jobs.work1")}</WTd>
                  <WTd align="right" highlight>
                    <span style={AMOUNT}>₹450</span>
                  </WTd>
                  <WTd highlight>
                    <WBadge tone="success" icon="wallet">
                      {s("jobs.paid")}
                    </WBadge>
                  </WTd>
                </tr>
                <tr>
                  <WTd>
                    <span style={TIME}>09:15</span>
                  </WTd>
                  <WTd>
                    <span style={NAME}>Gupta ji</span>
                  </WTd>
                  <WTd>{s("jobs.work2")}</WTd>
                  <WTd align="right">
                    <span style={AMOUNT}>₹400</span>
                  </WTd>
                  <WTd>
                    <WBadge tone="success" icon="wallet">
                      {s("jobs.paid")}
                    </WBadge>
                  </WTd>
                </tr>
                <WGroupRow colSpan={5}>{s("jobs.yesterday")}</WGroupRow>
                <tr>
                  <WTd>
                    <span style={TIME}>17:30</span>
                  </WTd>
                  <WTd>
                    <span style={NAME}>Khanna ji</span>
                  </WTd>
                  <WTd>{s("jobs.work3")}</WTd>
                  <WTd align="right">
                    <span style={AMOUNT}>₹650</span>
                  </WTd>
                  <WTd>
                    <WBadge tone="warning" icon="clock">
                      {s("jobs.pending")}
                    </WBadge>
                  </WTd>
                </tr>
              </tbody>
            </WTable>
          </WTableFrame>
        </WMain>
        <WSide>
          <VoicePanelFrame s={s}>
            <ReplyCardShell>
              <div style={REPLY_HEAD}>
                <ReplyIconChip tone="success" icon="check" />
                <span style={REPLY_TITLE}>{s("jobs.saved")}</span>
              </div>
              <p style={REPLY_LINE}>{s("jobs.savedLine")}</p>
              <FactRows>
                <FactRow label={s("jobs.factCustomer")}>Sharma ji · Sector 12</FactRow>
                <FactRow label={s("jobs.factFinding")}>{s("jobs.finding")}</FactRow>
                <FactRow label={s("jobs.factWork")}>{s("jobs.work1")}</FactRow>
                <FactRow label="Amount">{s("jobs.factAmount")}</FactRow>
              </FactRows>
              <div style={REPLY_ACTIONS}>
                <DarkButton variant="secondary" icon="undo-2">
                  {s("jobs.undo")}
                </DarkButton>
                <DarkButton variant="primary" icon="check">
                  {s("jobs.ok")}
                </DarkButton>
              </div>
            </ReplyCardShell>
          </VoicePanelFrame>
          <WCard pad="20px" gap="10px">
            <WCardHead title={s("jobs.pendingMoney")} />
            <div style={ROW}>
              <WButton variant="secondary" size={32} icon="check">
                {s("jobs.received")}
              </WButton>
            </div>
          </WCard>
          <WCard pad="20px" gap="10px">
            <WCardHead
              title={s("jobs.thisMonth")}
              action={
                <WButton variant="ghost" size={32} icon="chart-column" to="/dev/kit">
                  {s("jobs.hisaab")}
                </WButton>
              }
            />
            <div style={MINI_ROW}>
              <WMiniStat label={s("jobs.earned")} value="₹14,250" />
              <WMiniStat label={s("jobs.jobs")} value="21" />
            </div>
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function JobFrame({ s }) {
  return (
    <Frame name="job">
      <WPageHead
        back={{ to: "/dev/kit", label: s("job.back") }}
        number="141"
        title="Sharma ji · Swift"
        badges={
          <>
            <WBadge tone="success" icon="check">
              {s("job.completed")}
            </WBadge>
            <WBadge tone="success" icon="shield-check">
              {s("job.confirmed")}
            </WBadge>
            <WBadge tone="neutral" icon="rotate-ccw">
              {s("job.repeat")}
            </WBadge>
          </>
        }
        subtitle={s("job.subtitle")}
        actions={
          <>
            <WButton variant="secondary" icon="chevron-left">
              {s("job.previous")}
            </WButton>
            <WButton variant="secondary" icon="chevron-right">
              {s("job.next")}
            </WButton>
          </>
        }
      />
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile label={s("job.with")} value="Raju" small />
            <WStatDivider />
            <WStatTile label={s("job.due")} value={s("job.dueValue")} small />
            <WStatDivider />
            <WStatTile label={s("job.total")} value="₹1,200" />
            <WStatDivider />
            <WStatTile label={s("job.payment")} value={s("job.paymentValue")} small />
          </WStatGroup>
          <WCard pad="16px" gap="14px">
            <div style={COMPLAINT_ROW}>
              <span style={COMPLAINT_COL}>
                <span style={COMPLAINT_META}>{s("job.complaintMeta")}</span>
                <span style={COMPLAINT_TEXT}>{s("job.complaint")}</span>
              </span>
            </div>
          </WCard>
          <WCard pad="20px" gap="14px">
            <WCardHead
              title={s("job.updates")}
              subtitle={s("job.updatesSub")}
              action={
                <WButton variant="ghost" size={32} icon="list">
                  {s("job.showRemoved")}
                </WButton>
              }
            />
          </WCard>
        </WMain>
        <WSide>
          <WCard pad="20px" gap="4px">
            <WCardHead title={s("job.money")} />
          </WCard>
          <PanelShell label={s("panel.label")}>
            <PanelHeader
              title={s("panel.title")}
              hint={s("panel.hint")}
              hintTitle={s("panel.hintTitle")}
            />
            <ContextChip label="Job 141 · Sharma ji · Swift" note={s("job.noName")} />
            <ReplyCardShell>
              <div style={REPLY_HEAD}>
                <ReplyIconChip tone="neutral" icon="lock" />
                <span style={REPLY_TITLE}>{s("job.closed")}</span>
              </div>
            </ReplyCardShell>
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function CustomerFrame({ s }) {
  return (
    <Frame name="customer">
      <WPageHead
        back={{ to: "/dev/kit", label: s("customer.back") }}
        title="Sharma ji · Sector 12"
        subtitle={s("customer.since")}
        actions={
          <WButton variant="secondary" icon="users">
            {s("customer.merge")}
          </WButton>
        }
      />
      <WColumns>
        <WMain>
          <WCard>
            <WCardHead
              title={s("customer.when")}
              subtitle={s("customer.selected")}
              action={
                <div style={BADGE_PAIR}>
                  <WBadge tone="success" icon="check">
                    {s("customer.completed")}
                  </WBadge>
                  <WBadge tone="primary" icon="check">
                    {s("customer.justSaved")}
                  </WBadge>
                </div>
              }
            />
            <span style={FIELD_LABEL}>
              {s("customer.finding")}
              <WIconButton label={s("customer.editFinding")} />
            </span>
          </WCard>
        </WMain>
        <WSide>
          <WCard pad="16px" gap="14px">
            <WCardHead title={s("customer.from")} />
            <div style={MINI_GRID}>
              <WMiniStat label={s("customer.jobs")} value="3" />
              <WMiniStat label={s("customer.earned")} value="₹1,050" />
              <WMiniStat label={s("customer.pending")} value="₹0" />
            </div>
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

const MONTHS = [
  { key: "06", m: "jun", earned: 12400, spent: 2900, earnedText: "₹12,400", spentText: "₹2,900" },
  { key: "07", m: "jul", earned: 15800, spent: 3600, earnedText: "₹15,800", spentText: "₹3,600" },
  { key: "08", m: "aug", earned: 13200, spent: 3100, earnedText: "₹13,200", spentText: "₹3,100" },
  { key: "09", m: "sep", earned: 17500, spent: 4200, earnedText: "₹17,500", spentText: "₹4,200" },
  { key: "10", m: "oct", earned: 16900, spent: 3800, earnedText: "₹16,900", spentText: "₹3,800" },
  { key: "11", m: "nov", earned: 14250, spent: 3150, earnedText: "₹14,250", spentText: "₹3,150" },
];

function HisaabFrame({ s }) {
  return (
    <Frame name="hisaab">
      <WPageHead
        title={s("hisaab.title")}
        subtitle={s("hisaab.subtitle")}
        actions={
          <WMonthSelect
            value="2026-11"
            onChange={noop}
            label={s("hisaab.month")}
            options={[
              { value: "2026-11", label: s("hisaab.nov") },
              { value: "2026-10", label: s("hisaab.oct") },
            ]}
          />
        }
      />
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile
              label={s("hisaab.earnedTitle")}
              value="₹14,250"
              sub={s("hisaab.earnedSub")}
              icon="indian-rupee"
              tone="primary"
            />
            <WStatDivider />
            <WStatTile
              label={s("hisaab.spentTitle")}
              value="₹3,150"
              sub={s("hisaab.spentSub")}
              icon="package"
              tone="warning"
            />
            <WStatDivider />
            <WStatTile
              label={s("hisaab.keptTitle")}
              value="₹11,100"
              sub={s("hisaab.keptSub")}
              icon="wallet"
              tone="success"
            />
            <WStatDivider />
            <WStatTile
              label={s("hisaab.pendingTitle")}
              value="₹1,450"
              sub={s("hisaab.pendingSub")}
              icon="clock"
              tone="warning"
              to="/dev/kit"
            />
          </WStatGroup>
          <WCard>
            <WCardHead title={s("hisaab.monthly")} subtitle={s("hisaab.monthlySub")} />
            <WLegend
              items={[
                { label: s("hisaab.legendEarned"), color: "primary" },
                { label: s("hisaab.legendSpent"), color: "orange" },
              ]}
            />
            <WTwinBarChart months={MONTHS.map((m) => ({ ...m, label: s(`hisaab.m.${m.m}`) }))} />
          </WCard>
          <WCard>
            <WCardHead title={s("hisaab.byType")} subtitle={s("hisaab.byTypeSub")} />
            <WTableFrame>
              <WTable minWidth={420}>
                <WTHead>
                  <WTh>{s("hisaab.thType")}</WTh>
                  <WTh>{s("hisaab.thJobs")}</WTh>
                  <WTh>{s("hisaab.thMoney")}</WTh>
                </WTHead>
                <tbody>
                  <tr>
                    <WTd>
                      <span style={NAME}>{s("hisaab.wiring")}</span>
                    </WTd>
                    <WTd>
                      <span style={MUTED}>{s("hisaab.wiringJobs")}</span>
                    </WTd>
                    <WTd>
                      <WBarCell pct={100} value="₹4,800" />
                    </WTd>
                  </tr>
                </tbody>
              </WTable>
            </WTableFrame>
          </WCard>
        </WMain>
        <WSide>
          <PanelShell>
            <PanelHeader variant="ask" title={s("hisaab.ask")} />
            <p style={ASK_INTRO}>{s("hisaab.askIntro")}</p>
            <SuggestionList>
              <SuggestionChip onClick={noop}>{s("hisaab.chip1")}</SuggestionChip>
              <SuggestionChip onClick={noop}>{s("hisaab.chip2")}</SuggestionChip>
              <SuggestionChip onClick={noop}>{s("hisaab.chip3")}</SuggestionChip>
            </SuggestionList>
            <PanelMicRow>
              <MicButton52 label={s("panel.speak")} onClick={noop} />
              <DarkComposer
                value=""
                onChange={noop}
                onSubmit={noop}
                placeholder={s("hisaab.askPlaceholder")}
                label={s("panel.sentence")}
                sendLabel={s("panel.send")}
              />
            </PanelMicRow>
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function HomeFrame({ s }) {
  return (
    <Frame name="home">
      <WPageHead
        title={s("home.title")}
        subtitle={s("home.subtitle")}
        actions={
          <WButton variant="secondary" size={40} icon="list" to="/dev/kit">
            {s("home.allJobs")}
          </WButton>
        }
      />
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile
              label={s("home.open")}
              value="7"
              sub={s("home.openSub")}
              icon="list"
              tone="info"
              to="/dev/kit"
            />
            <WStatDivider />
            <WStatTile
              label={s("home.late")}
              value="2"
              sub={s("home.lateSub")}
              icon="triangle-alert"
              tone="danger"
              to="/dev/kit"
            />
            <WStatDivider />
            <WStatTile
              label={s("home.parts")}
              value="3"
              sub={s("home.partsSub")}
              icon="package"
              tone="warning"
              to="/dev/kit"
            />
            <WStatDivider />
            <WStatTile
              label={s("home.awaiting")}
              value="2"
              sub={s("home.awaitingSub")}
              icon="shield-check"
              tone="primary"
            />
          </WStatGroup>
          <WCard>
            <WCardHead
              title={s("home.awaitingTitle")}
              subtitle={s("home.awaitingTitleSub")}
              action={
                <WButton variant="primary" icon="check">
                  {s("home.okAll")}
                </WButton>
              }
            />
            <WTableFrame>
              <WTable minWidth={760}>
                <WTHead>
                  <WTh />
                  <WTh>{s("home.thNo")}</WTh>
                  <WTh>{s("home.thCustomer")}</WTh>
                </WTHead>
                <tbody>
                  <tr>
                    <WTd>
                      <WPersonChip name="Raju" />
                    </WTd>
                    <WTd>{s("home.thNo")}</WTd>
                    <WTd>{s("home.thCustomer")}</WTd>
                  </tr>
                </tbody>
              </WTable>
            </WTableFrame>
          </WCard>
          <WCard overflowVisible>
            <WCardHead title={s("home.costTitle")} subtitle={s("home.costSub")} />
            <WBadgeGroup>
              <WBadge tone="warning" icon="indian-rupee">
                {s("home.costBadge")}
              </WBadge>
            </WBadgeGroup>
            <div style={ROW}>
              <WButton variant="secondary" size={32} icon="x" to="/dev/kit">
                {s("home.no")}
              </WButton>
            </div>
          </WCard>
        </WMain>
        <WSide>
          <WCard pad="20px" gap="8px">
            <WCardHead title={s("home.pendingTitle")} />
          </WCard>
          <WCard pad="20px" gap="6px">
            <WCardHead title={s("home.team")} />
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function RajuJobsFrame({ s }) {
  return (
    <Frame name="rajujobs">
      <WColumns>
        <WMain>
          <WTableFrame>
            <WTable minWidth={900}>
              <WTHead>
                <WTh>{s("raju.thNo")}</WTh>
                <WTh>{s("raju.thWith")}</WTh>
                <WTh>{s("raju.thStatus")}</WTh>
              </WTHead>
              <tbody>
                <tr>
                  <WTd>139</WTd>
                  <WTd>
                    <WPersonChip name="Deepak" />
                  </WTd>
                  <WTd>
                    <WBadgeGroup>
                      <WBadge tone="warning" icon="package">
                        {s("raju.parts")}
                      </WBadge>
                      <WBadge tone="danger" icon="triangle-alert">
                        {s("raju.late")}
                      </WBadge>
                    </WBadgeGroup>
                  </WTd>
                </tr>
              </tbody>
            </WTable>
          </WTableFrame>
        </WMain>
        <WSide>
          <WCard pad="20px" gap="8px">
            <WCardHead title={s("raju.withYou")} />
            <div style={ROW}>
              <WBadge tone="info" icon="plus">
                {s("raju.new")}
              </WBadge>
            </div>
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function BoardFrame({ s }) {
  return (
    <Frame name="board">
      <div style={ROW}>
        <WSegmented
          label={s("board.view")}
          value="board"
          onChange={noop}
          items={[
            { value: "table", label: s("board.table"), icon: "list" },
            { value: "board", label: s("board.board"), icon: "chart-column" },
          ]}
        />
        <WSearchField value="" onChange={noop} label={s("board.search")} />
      </div>
    </Frame>
  );
}

function MenuFrame({ s, lang }) {
  return (
    <Frame name="menu">
      <div style={MENU_BOX}>
        <WSegmented
          variant="fill"
          label={s("menu.language")}
          value={lang}
          onChange={noop}
          items={[
            { value: "hi", label: "हिं" },
            { value: "en", label: "EN" },
          ]}
        />
      </div>
    </Frame>
  );
}

function AskFrame({ s }) {
  return (
    <Frame name="ask">
      <div style={ROW}>
        <WButton variant="ghost" size={40} icon="x">
          {s("ask.clear")}
        </WButton>
      </div>
      <WColumns>
        <WMain>
          <WCard pad="18px" gap="12px" narrow>
            <p style={ANSWER_P}>{s("ask.answer")}</p>
          </WCard>
          <WCard pad="16px" gap="14px" narrow>
            <div style={NA_ROW}>
              <span style={NA_TEXT}>{s("ask.notAvailable")}</span>
            </div>
          </WCard>
        </WMain>
        <WSide>
          <WCard>
            <WButton variant="secondary" size={40} icon="chart-column" to="/dev/kit">
              {s("ask.openHisaab")}
            </WButton>
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function StartFrame({ s }) {
  return (
    <>
      <Frame name="login">
        <div style={HERO}>
          <WBrandMark size={36} label="KaamKosh" />
        </div>
        <div style={AUTH_CARD}>
          <WButton variant="primary" size={44} to="/dev/kit">
            {s("login.submit")}
          </WButton>
        </div>
      </Frame>
      <Frame name="passport">
        <WBrandMark size={28} label="KaamKosh">
          <span style={PASSPORT_WORD}>{s("passport.record")}</span>
        </WBrandMark>
      </Frame>
    </>
  );
}

function MyWorkFrame({ s }) {
  return (
    <Frame name="mywork">
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile
              label={s("mywork.done")}
              value="38"
              sub={s("mywork.doneSub")}
              icon="check"
              tone="success"
            />
            <WStatDivider />
            <WStatTile
              label={s("mywork.employer")}
              value="31"
              sub={s("mywork.employerSub")}
              icon="shield-check"
              tone="success"
            />
            <WStatDivider />
            <WStatTile
              label={s("mywork.self")}
              value="7"
              sub={s("mywork.selfSub")}
              icon="user-check"
              tone="info"
            />
          </WStatGroup>
          <WPillRow>
            <WFilterPill active count={38}>
              {s("mywork.all")}
            </WFilterPill>
            <WFilterPill count={31}>{s("mywork.employer")}</WFilterPill>
            <WFilterPill count={7}>{s("mywork.self")}</WFilterPill>
          </WPillRow>
        </WMain>
        <WSide>
          <div style={ROW}>
            <WButton variant="primary" size={40} icon="chevron-right" to="/dev/kit">
              {s("mywork.open")}
            </WButton>
          </div>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function StatesFrame({ s }) {
  const head = (tone, icon, key) => (
    <div style={REPLY_HEAD}>
      <ReplyIconChip tone={tone} icon={icon} />
      <span style={REPLY_TITLE}>{s(key)}</span>
    </div>
  );
  return (
    <Frame name="states">
      <div style={STATES}>
        <PanelShell>
          <ReplyCardShell>{head("success", "check", "states.saved")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("info", "plus", "states.newJob")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("primary", "pencil", "states.changed")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("warning", "triangle-alert", "states.open")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("danger", "circle-help", "states.notUnderstood")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("neutral", "undo-2", "states.removed")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>
            {head("info", "circle-help", "states.found")}
            <p style={REPLY_LINE}>{s("states.foundLine")}</p>
            <JobChoiceList>
              <JobChoiceRow
                title="140 Sharma ji · WagonR"
                subtitle={s("states.choice1Sub")}
                onClick={noop}
              />
            </JobChoiceList>
          </ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell gap="10px">
            <span style={HEARD_LABEL}>{s("states.heard")}</span>
            <span style={HEARD_QUOTE}>{s("states.heardQuote")}</span>
            <span style={SAVING}>
              <span style={DOT_1} />
              <span style={DOT_2} />
              <span style={DOT_3} />
              {s("states.saving")}
            </span>
          </ReplyCardShell>
        </PanelShell>
      </div>
    </Frame>
  );
}

function MeenaHisaabFrame({ s }) {
  return (
    <Frame name="meenahisaab">
      <WColumns>
        <WMain />
        <WSide>
          <PanelShell>
            <SuggestionList>
              <SuggestionChip onClick={noop}>{s("meena.chip1")}</SuggestionChip>
              <SuggestionChip onClick={noop}>{s("meena.chip2")}</SuggestionChip>
              <SuggestionChip onClick={noop}>{s("meena.chip3")}</SuggestionChip>
            </SuggestionList>
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function SalimFrame({ s }) {
  return (
    <Frame name="salim">
      <WColumns>
        <WMain />
        <WSide>
          <PanelShell label={s("panel.label")}>
            <ReplyCardShell>
              <div style={REPLY_ACTIONS}>
                <DarkButton variant="secondary" icon="chevron-right" to="/dev/kit">
                  {s("salim.openJob")}
                </DarkButton>
                <DarkButton variant="primary" icon="check">
                  {s("jobs.ok")}
                </DarkButton>
              </div>
            </ReplyCardShell>
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function ListeningFrame({ s }) {
  return (
    <Frame name="listening">
      <WColumns>
        <WMain />
        <WSide>
          <PanelShell label={s("panel.label")} ring>
            <PanelHeader
              title={s("panel.title")}
              hint={s("panel.hint")}
              hintTitle={s("panel.hintTitle")}
            />
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

/** WKitFrames(): every web kit frame, in the language of the device. */
export function WKitFrames() {
  const { lang } = useLang();
  const s = (key) => sampleText(lang, key);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
      <JobsFrame s={s} />
      <JobFrame s={s} />
      <CustomerFrame s={s} />
      <HisaabFrame s={s} />
      <HomeFrame s={s} />
      <RajuJobsFrame s={s} />
      <BoardFrame s={s} />
      <MenuFrame s={s} lang={lang} />
      <AskFrame s={s} />
      <StartFrame s={s} />
      <MyWorkFrame s={s} />
      <StatesFrame s={s} />
      <MeenaHisaabFrame s={s} />
      <SalimFrame s={s} />
      <ListeningFrame s={s} />
    </div>
  );
}
```

Then replace the content of F1A's placeholder (the path found in 2.3; normally `src/features/dev/kit/KitSectionW.jsx`). If F1A's placeholder exports a different name or a named export, keep that export name and kind, and only change the body to `return <WKitFrames />;`.

```jsx
// The web section of the kit gallery at /dev/kit (DEV only). F1A left this file as a placeholder.
import { WKitFrames } from "@/components/ts/w/gallery/WKitFrames.jsx";

export default function KitSectionW() {
  return <WKitFrames />;
}
```

### 6.21 `src/components/ts/w/kit.w.test.jsx`

Printed in full in section 8. Write it, run it (section 9.3), and fix the kit (never the test) until it passes.

### 6.22 Lint the whole folder

```bash
cd <repo> && npx biome check --write frontend/src/components/ts/w frontend/src/features/dev/kit/KitSectionW.jsx && npx biome check frontend/src/components/ts/w frontend/src/features/dev/kit/KitSectionW.jsx
```

The second command must print no error. The only `biome-ignore` in your files is the one in `WFilters.jsx` (printed above, with its reason). If biome reports a rule this brief did not foresee, fix it without changing any style value or element; if that is impossible, add a `biome-ignore` with a one-line reason and list it in the hand-over.

---
## 7. Strings

This brief owns NO strings file and adds no key anywhere. ARCHITECTURE.md 8.2 (F1): "the kit takes its words as props". Every visible word, `aria-label`, hidden label and tooltip of a web kit part arrives as a prop from the caller, who looks it up with `t()` (mechanism of ARCHITECTURE.md 7.1: `useT()` from `@/i18n/index.jsx`, `{name}` holes, flat dotted keys in `{ hi, en }` files; no plural engine, `jobsCount(lang, n)` in `lib/format.js`).

The words the callers will pass, so later briefs know which prop takes which drawn text (EN / HI exactly as `artboard.mjs texts` prints them):

| Part, prop | EN | HI | Caller's strings file |
|---|---|---|---|
| `PanelShell` `label` (voice panel) | Voice | आवाज़ | `voice.js` (F4) |
| `PanelHeader` `title` | Speak or type | बोलिए या लिखिए | `voice.js` |
| `PanelHeader` `hint` | Silent here | यहाँ आवाज़ बंद | `voice.js` |
| `PanelHeader` `hintTitle` | Replies are shown, not spoken, on a wide screen | बड़ी screen पर जवाब दिखते हैं, बोले नहीं जाते | `voice.js` |
| `MicButton52` `label` | Speak | बोलिए | `voice.js` |
| `DarkComposer` `label` | Sentence | वाक्य | `voice.js` |
| `DarkComposer` `sendLabel` / `SendButton40` `label` | Send | भेजें | `voice.js` |
| `DarkComposer` `placeholder` (voice) | Say or type: whose job, what you did, how much | बोलिए या लिखिए: किसका काम, क्या किया, कितने पैसे | `voice.js` |
| `ContextChip` `note` | · no name needed | · नाम ज़रूरी नहीं | `voice.js` |
| `Kbd` children | Space, /, Ctrl Z | the same | literal in F4 |
| `PanelHeader variant="ask"` `title` | Ask | पूछिए | `moneyWeb.js` (U11) |
| `DarkComposer` `placeholder` (Ask panel) | Ask about your money | पैसे के बारे में पूछिए | `moneyWeb.js` |
| `WBrandMark` `label` | KaamKosh | KaamKosh | `base.js` `brand.name` |
| `WSearchField` `label` (solo jobs) | Search customer or work | ग्राहक या काम खोजें | `soloWeb.js` (U8) |
| `WSearchField` `label` (team jobs) | Search name, plate or number | नाम, plate या नंबर खोजें | `shopWeb.js` (U9) |
| `WMonthSelect` `label` | Month | महीना | `moneyWeb.js` |
| `WIconButton` `label` | Edit Finding | बदलें क्या मिला | `soloWeb.js` (pattern "Edit {field}" / "बदलें {field}") |
| `WSegmented variant="fill"` items | हिं, EN | हिं, EN | `shell.js` (F2) |
| `WSegmented` view items | Table, Board | Table, Board | `shopWeb.js` |

The gallery's words are not strings: they are `src/components/ts/w/gallery/samples.js` (step 6.19), read only by the gallery.

---

## 8. Tests

File: `src/components/ts/w/kit.w.test.jsx` (vitest + Testing Library, jsdom; `vite.config.js` already includes `src/**/*.test.{js,jsx}`). Render helper: `draw(node, { lang })` = `LanguageProvider initial={lang}` > `MemoryRouter` > node. Tests assert role, name, element, attributes, `data-*` marks and behaviour; they never assert a style or a class (ARCHITECTURE.md 1.2 rule 8).

Cases (40):

1. WButton: a `<button type="button">` by default, `data-variant="secondary"`, `data-size="40"`, one icon, click fires.
2. WButton: `type="submit"` is passed through.
3. WButton: `to` gives a router link with that href; `href` gives an `<a>` keeping `target`.
4. WButton: a size the variant does not draw (ghost 44) draws 40.
5. WButton: `disabled` and `busy` stop the click; busy says `aria-busy`; a busy link has `aria-disabled="true"` and its click is prevented.
6. WIconButton: named by `label`, `type="button"`, one icon, click fires.
7. WBadge / WBadgeGroup: `data-tone` per tone, one icon when given, none otherwise, an unknown tone is neutral.
8. WPageHead plain: h1, subtitle, action button.
9. WPageHead full: back link (href, one icon), h1 text "141 Sharma ji · Swift", `titleId`, badges.
10. WBackLink: href with a query string.
11. WColumns / WSide: the aside is a complementary landmark named by `label`.
12. WCard: `data-card` for drawn pairs, narrow, overflowVisible; one `console.error` for an undrawn pair; `as="section"` + `aria-label` is a region.
13. WCardHead: title, subtitle, action.
14. WTable: named table, column headers with `scope="col"`, the group row's `colspan`, three cells, no console error.
15. WTable: an undrawn `minWidth` logs once.
16. WFilterPill: `aria-pressed` true/false, count 0 drawn, no count when absent, accessible name "All 94", click fires.
17. WSegmented view: named group, pressed state follows `onChange`, icons drawn.
18. WSegmented fill: no icons, `onChange("hi")`.
19. WSearchField: a searchbox named by `label`, placeholder defaults to it, `onChange` gets the text.
20. WMonthSelect: a combobox named by `label`, options in order, `onChange` gets the value.
21. WStatGroup / WStatTile / WStatDivider / WMiniStat: sub line, link tile with href and its chip's tone, default primary tone, no chip without icon, small value in a span, hidden dividers, mini label.
22. twinBarHeight: 12400/17500 → 128, 17500 → 180, 2900 → 30, 0 → 0, max 0 → 0, above max → 180.
23. WTwinBarChart: two bars per month, first earned bar 128px (the one style the code computes, read from `element.style.height` as the drawn data), labels.
24. WBarCell / WLegend: the fill share is clamped (140 → 100%, -3 → 0%), value and legend labels drawn.
25. WPersonChip: initial and name.
26. WBrandMark: word, children, one icon.
27. PanelShell / PanelHeader: a region named "Voice" with the hint tooltip; without `label` no `aria-label`; the ask header ignores `hint` and draws one icon.
28. PanelMark: `aria-hidden`, one icon.
29. DarkButton: button click fires, disabled stops it, `to` gives a link.
30. MicButton52 / SendButton40: named buttons, click fires, `type="button"`.
31. DarkComposer: sends the trimmed text on Enter and on Send, never empty; placeholder; `class="dk"`.
32. DarkComposer: Shift+Enter, `isComposing` and `keyCode 229` do not send.
33. DarkComposer: nothing is sent while busy; Send is disabled.
34. ReplyIconChip: `data-tone` danger, unknown → neutral, `aria-hidden`, one icon.
35. FactRows / FactRow: the value follows its label.
36. JobChoiceRow: a button named by its title, one icon, click fires.
37. ContextChip: text "Job 141 · Sharma ji · Swift · no name needed" (exactly one space), one icon.
38. Kbd / SuggestionChip: a `<kbd>`; a named button that fires.
39–40. Gallery: `WKitFrames` draws all sixteen frames (`kit w/jobs` … `kit w/listening`) in `en` and in `hi`.

The code (write it exactly):

```jsx
// @vitest-environment jsdom
// The web kit: what each part is (role, name, element), which icon and tone it carries, and how it
// behaves. Looks are checked against the artboards by the kit gallery, never here.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { WKitFrames } from "./gallery/WKitFrames.jsx";
import {
  ContextChip,
  DarkButton,
  DarkComposer,
  FactRow,
  FactRows,
  JobChoiceList,
  JobChoiceRow,
  Kbd,
  MicButton52,
  PanelHeader,
  PanelMark,
  PanelMicRow,
  PanelShell,
  ReplyCardShell,
  ReplyIconChip,
  SendButton40,
  SuggestionChip,
  SuggestionList,
  twinBarHeight,
  WBackLink,
  WBadge,
  WBadgeGroup,
  WBarCell,
  WBrandMark,
  WButton,
  WCard,
  WCardHead,
  WColumns,
  WFilterPill,
  WGroupRow,
  WIconButton,
  WLegend,
  WMain,
  WMiniStat,
  WMonthSelect,
  WPageHead,
  WPersonChip,
  WPillRow,
  WSearchField,
  WSegmented,
  WSide,
  WStatDivider,
  WStatGroup,
  WStatTile,
  WTable,
  WTableFrame,
  WTd,
  WTHead,
  WTh,
  WToolbar,
  WTwinBarChart,
} from "./index.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Draw `node` inside a router and a language, as every screen does. */
function draw(node, { lang = "en" } = {}) {
  return render(
    <LanguageProvider initial={lang}>
      <MemoryRouter>{node}</MemoryRouter>
    </LanguageProvider>,
  );
}

const svgCount = (el) => el.querySelectorAll("svg").length;

describe("WButton", () => {
  it("is a <button type=button> by default, with its icon before the label", () => {
    const onClick = vi.fn();
    draw(
      <WButton icon="list" onClick={onClick}>
        Export
      </WButton>,
    );
    const button = screen.getByRole("button", { name: "Export" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.dataset.variant).toBe("secondary");
    expect(button.dataset.size).toBe("40");
    expect(svgCount(button)).toBe(1);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("takes type=submit for a form", () => {
    draw(
      <WButton variant="primary" size={44} type="submit">
        Log in
      </WButton>,
    );
    expect(screen.getByRole("button", { name: "Log in" }).getAttribute("type")).toBe("submit");
  });

  it("is a router link with `to` and a plain anchor with `href`", () => {
    draw(
      <>
        <WButton variant="ghost" size={32} icon="chart-column" to="/hisaab">
          Hisaab
        </WButton>
        <WButton variant="primary" href="/p/abc" target="_blank">
          Open page
        </WButton>
      </>,
    );
    expect(screen.getByRole("link", { name: "Hisaab" }).getAttribute("href")).toBe("/hisaab");
    const open = screen.getByRole("link", { name: "Open page" });
    expect(open.getAttribute("href")).toBe("/p/abc");
    expect(open.getAttribute("target")).toBe("_blank");
  });

  it("falls back to size 40 for a size the variant does not draw", () => {
    draw(
      <WButton variant="ghost" size={44}>
        Clear
      </WButton>,
    );
    expect(screen.getByRole("button", { name: "Clear" }).dataset.size).toBe("40");
  });

  it("stops the tap when disabled or busy, and says busy", () => {
    const onClick = vi.fn();
    draw(
      <>
        <WButton disabled onClick={onClick}>
          OK
        </WButton>
        <WButton busy onClick={onClick}>
          Received
        </WButton>
        <WButton busy to="/jobs" onClick={onClick}>
          All job cards
        </WButton>
      </>,
    );
    const ok = screen.getByRole("button", { name: "OK" });
    const received = screen.getByRole("button", { name: "Received" });
    expect(ok.disabled).toBe(true);
    expect(received.disabled).toBe(true);
    expect(received.getAttribute("aria-busy")).toBe("true");
    const link = screen.getByRole("link", { name: "All job cards" });
    expect(link.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(ok);
    fireEvent.click(link);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("WIconButton", () => {
  it("is a named icon-only button with the pencil", () => {
    const onClick = vi.fn();
    draw(<WIconButton label="Edit Amount" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Edit Amount" });
    expect(button.getAttribute("type")).toBe("button");
    expect(svgCount(button)).toBe(1);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("WBadge and WBadgeGroup", () => {
  it("carries its tone and its icon; an unknown tone is neutral", () => {
    draw(
      <WBadgeGroup>
        <WBadge tone="warning" icon="package">
          Waiting for parts
        </WBadge>
        <WBadge tone="danger" icon="triangle-alert">
          Late
        </WBadge>
        <WBadge tone="purple">Odd</WBadge>
      </WBadgeGroup>,
    );
    const parts = screen.getByText("Waiting for parts");
    expect(parts.dataset.tone).toBe("warning");
    expect(svgCount(parts)).toBe(1);
    expect(screen.getByText("Late").dataset.tone).toBe("danger");
    expect(screen.getByText("Odd").dataset.tone).toBe("neutral");
    expect(svgCount(screen.getByText("Odd"))).toBe(0);
  });
});

describe("WBackLink and WPageHead", () => {
  it("draws a plain head: h1, subtitle, actions", () => {
    draw(
      <WPageHead
        title="Jobs"
        subtitle="94 finished jobs · Sat, Nov 28"
        actions={<WButton icon="list">Export</WButton>}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Jobs" })).toBeTruthy();
    expect(screen.getByText("94 finished jobs · Sat, Nov 28")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export" })).toBeTruthy();
  });

  it("draws the back link, the muted number, the badges and the id", () => {
    draw(
      <WPageHead
        titleId="job-title"
        back={{ to: "/jobs", label: "Job cards" }}
        number="141"
        title="Sharma ji · Swift"
        badges={<WBadge tone="success">Completed</WBadge>}
      />,
    );
    const back = screen.getByRole("link", { name: "Job cards" });
    expect(back.getAttribute("href")).toBe("/jobs");
    expect(svgCount(back)).toBe(1);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toBe("141 Sharma ji · Swift");
    expect(h1.id).toBe("job-title");
    expect(screen.getByText("Completed")).toBeTruthy();
  });

  it("WBackLink is a router link", () => {
    draw(<WBackLink to="/jobs?filter=pending">Jobs</WBackLink>);
    expect(screen.getByRole("link", { name: "Jobs" }).getAttribute("href")).toBe(
      "/jobs?filter=pending",
    );
  });
});

describe("WColumns, WMain, WSide", () => {
  it("puts the side column in a named <aside>", () => {
    draw(
      <WColumns>
        <WMain>main</WMain>
        <WSide label="Voice and money">side</WSide>
      </WColumns>,
    );
    expect(screen.getByRole("complementary", { name: "Voice and money" }).textContent).toBe("side");
  });
});

describe("WCard and WCardHead", () => {
  it("draws only the drawn pad/gap pairs", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    draw(
      <>
        <WCard pad="20px" gap="10px" data-testid="a" />
        <WCard pad="18px" gap="12px" narrow data-testid="b" />
        <WCard overflowVisible data-testid="c" />
        <WCard pad="12px" gap="3px" data-testid="d" />
        <WCard as="section" aria-label="Cost requests" data-testid="e" />
      </>,
    );
    expect(screen.getByTestId("a").dataset.card).toBe("20/10");
    expect(screen.getByTestId("b").dataset.card).toBe("18/12");
    expect(screen.getByTestId("c").dataset.card).toBe("20/14");
    expect(screen.getByTestId("d").dataset.card).toBe("12/3");
    expect(error).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("region", { name: "Cost requests" })).toBeTruthy();
  });

  it("WCardHead draws title, subtitle and action", () => {
    draw(
      <WCardHead
        title="This month"
        subtitle="Nov 1 – 28"
        action={
          <WButton variant="ghost" size={32} to="/hisaab">
            Hisaab
          </WButton>
        }
      />,
    );
    expect(screen.getByText("This month")).toBeTruthy();
    expect(screen.getByText("Nov 1 – 28")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Hisaab" })).toBeTruthy();
  });
});

describe("WTable", () => {
  it("builds a named table with column headers, cells and a group row", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    draw(
      <WTableFrame>
        <WTable minWidth={720} label="Finished jobs">
          <WTHead>
            <WTh>Time</WTh>
            <WTh align="right">Amount</WTh>
          </WTHead>
          <tbody>
            <WGroupRow colSpan={2}>Today · Sat, Nov 28</WGroupRow>
            <tr>
              <WTd highlight>11:40</WTd>
              <WTd align="right" highlight>
                ₹450
              </WTd>
            </tr>
          </tbody>
        </WTable>
      </WTableFrame>,
    );
    const table = screen.getByRole("table", { name: "Finished jobs" });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(["Time", "Amount"]);
    expect(headers[0].getAttribute("scope")).toBe("col");
    expect(screen.getByText("Today · Sat, Nov 28").getAttribute("colspan")).toBe("2");
    expect(within(table).getAllByRole("cell")).toHaveLength(3);
    expect(error).not.toHaveBeenCalled();
  });

  it("complains in DEV about a width the artboards do not draw", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    draw(
      <WTable minWidth={333}>
        <tbody />
      </WTable>,
    );
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe("filters", () => {
  it("WFilterPill says pressed and draws its count, 0 included", () => {
    const onClick = vi.fn();
    draw(
      <WToolbar>
        <WPillRow>
          <WFilterPill active count={94} onClick={onClick}>
            All
          </WFilterPill>
          <WFilterPill count={0}>Pending</WFilterPill>
          <WFilterPill>This week</WFilterPill>
        </WPillRow>
      </WToolbar>,
    );
    const all = screen.getByRole("button", { name: "All 94" });
    expect(all.getAttribute("aria-pressed")).toBe("true");
    expect(all.getAttribute("type")).toBe("button");
    expect(screen.getByRole("button", { name: "Pending 0" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(screen.getByRole("button", { name: "This week" })).toBeTruthy();
    fireEvent.click(all);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("WSegmented is a named group of pressed buttons and reports the value", () => {
    function View() {
      const [value, setValue] = useState("board");
      return (
        <WSegmented
          label="View"
          value={value}
          onChange={setValue}
          items={[
            { value: "table", label: "Table", icon: "list" },
            { value: "board", label: "Board", icon: "chart-column" },
          ]}
        />
      );
    }
    draw(<View />);
    const group = screen.getByRole("group", { name: "View" });
    const table = within(group).getByRole("button", { name: "Table" });
    expect(table.getAttribute("aria-pressed")).toBe("false");
    expect(svgCount(table)).toBe(1);
    fireEvent.click(table);
    expect(table.getAttribute("aria-pressed")).toBe("true");
    expect(within(group).getByRole("button", { name: "Board" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("WSegmented fill draws text only", () => {
    const onChange = vi.fn();
    draw(
      <WSegmented
        variant="fill"
        label="Language"
        value="en"
        onChange={onChange}
        items={[
          { value: "hi", label: "हिं", icon: "list" },
          { value: "en", label: "EN" },
        ]}
      />,
    );
    const hi = screen.getByRole("button", { name: "हिं" });
    expect(svgCount(hi)).toBe(0);
    fireEvent.click(hi);
    expect(onChange).toHaveBeenCalledWith("hi");
  });

  it("WSearchField is a named search box that reports its text", () => {
    const onChange = vi.fn();
    draw(<WSearchField value="" onChange={onChange} label="Search customer or work" />);
    const box = screen.getByRole("searchbox", { name: "Search customer or work" });
    expect(box.getAttribute("placeholder")).toBe("Search customer or work");
    fireEvent.change(box, { target: { value: "Sharma" } });
    expect(onChange).toHaveBeenCalledWith("Sharma");
  });

  it("WMonthSelect is a named select that reports the month", () => {
    const onChange = vi.fn();
    draw(
      <WMonthSelect
        value="2026-11"
        onChange={onChange}
        label="Month"
        options={[
          { value: "2026-11", label: "November 2026" },
          { value: "2026-10", label: "October 2026" },
        ]}
      />,
    );
    const select = screen.getByRole("combobox", { name: "Month" });
    expect(
      within(select)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["November 2026", "October 2026"]);
    fireEvent.change(select, { target: { value: "2026-10" } });
    expect(onChange).toHaveBeenCalledWith("2026-10");
  });
});

describe("stats", () => {
  it("draws tiles, a link tile, dividers and a mini stat", () => {
    const { container } = draw(
      <WStatGroup>
        <WStatTile label="Earned this month" value="₹14,250" sub="21 jobs" icon="indian-rupee" />
        <WStatDivider />
        <WStatTile label="Pending money" value="₹1,450" icon="clock" tone="warning" to="/pending" />
        <WStatDivider />
        <WStatTile label="Due" value="Sun, Nov 29" small />
        <WMiniStat label="Jobs" value="21" />
      </WStatGroup>,
    );
    expect(screen.getByText("21 jobs")).toBeTruthy();
    const link = screen.getByRole("link", { name: /Pending money/ });
    expect(link.getAttribute("href")).toBe("/pending");
    expect(link.querySelector("[data-tone]").dataset.tone).toBe("warning");
    expect(screen.getByText("Earned this month").querySelector("[data-tone]").dataset.tone).toBe(
      "primary",
    );
    expect(svgCount(screen.getByText("Due"))).toBe(0);
    expect(screen.getByText("Sun, Nov 29").tagName).toBe("SPAN");
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Jobs")).toBeTruthy();
  });
});

describe("bars", () => {
  it("twinBarHeight scales to the tallest earned month (180px)", () => {
    expect(twinBarHeight(12400, 17500)).toBe(128);
    expect(twinBarHeight(17500, 17500)).toBe(180);
    expect(twinBarHeight(2900, 17500)).toBe(30);
    expect(twinBarHeight(0, 17500)).toBe(0);
    expect(twinBarHeight(500, 0)).toBe(0);
    expect(twinBarHeight(20000, 17500)).toBe(180);
  });

  it("WTwinBarChart draws two bars and a label per month", () => {
    const { container } = draw(
      <WTwinBarChart
        months={[
          {
            key: "06",
            label: "Jun",
            earned: 12400,
            spent: 2900,
            earnedText: "₹12,400",
            spentText: "₹2,900",
          },
          {
            key: "09",
            label: "Sep",
            earned: 17500,
            spent: 4200,
            earnedText: "₹17,500",
            spentText: "₹4,200",
          },
        ]}
      />,
    );
    expect(container.querySelectorAll('[data-bar="earned"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-bar="spent"]')).toHaveLength(2);
    expect(container.querySelector('[data-bar="earned"]').style.height).toBe("128px");
    expect(screen.getByText("Sep")).toBeTruthy();
    expect(screen.getByText("₹4,200")).toBeTruthy();
  });

  it("WBarCell clamps its share and shows the value; WLegend names its series", () => {
    const { container } = draw(
      <>
        <WBarCell pct={140} value="₹4,800" />
        <WBarCell pct={-3} value="₹0" />
        <WLegend
          items={[
            { label: "Earned", color: "primary" },
            { label: "Spent on parts", color: "orange" },
          ]}
        />
      </>,
    );
    const fills = [...container.querySelectorAll("div > div > div")].filter((d) => d.style.width);
    expect(fills.map((d) => d.style.width)).toEqual(["100%", "0%"]);
    expect(screen.getByText("₹4,800")).toBeTruthy();
    expect(screen.getByText("Spent on parts")).toBeTruthy();
  });
});

describe("person and brand", () => {
  it("WPersonChip shows the initial and the name", () => {
    draw(<WPersonChip name="deepak" />);
    expect(screen.getByText("D")).toBeTruthy();
    expect(screen.getByText("deepak")).toBeTruthy();
  });

  it("WBrandMark shows the word and what follows it", () => {
    const { container } = draw(
      <WBrandMark size={28} label="KaamKosh">
        <span>· Work record</span>
      </WBrandMark>,
    );
    expect(screen.getByText("KaamKosh")).toBeTruthy();
    expect(screen.getByText("· Work record")).toBeTruthy();
    expect(svgCount(container)).toBe(1);
  });
});

describe("dark panel", () => {
  it("PanelShell is a named region only when given a label", () => {
    draw(
      <>
        <PanelShell label="Voice" ring>
          <PanelHeader
            title="Speak or type"
            hint="Silent here"
            hintTitle="Replies are shown, not spoken, on a wide screen"
          />
        </PanelShell>
        <PanelShell data-testid="ask">
          <PanelHeader variant="ask" title="Ask" hint="never drawn" />
        </PanelShell>
      </>,
    );
    const voice = screen.getByRole("region", { name: "Voice" });
    expect(within(voice).getByText("Silent here").getAttribute("title")).toBe(
      "Replies are shown, not spoken, on a wide screen",
    );
    const ask = screen.getByTestId("ask");
    expect(ask.hasAttribute("aria-label")).toBe(false);
    expect(within(ask).queryByText("never drawn")).toBeNull();
    expect(svgCount(ask)).toBe(1);
  });

  it("PanelMark draws one icon, hidden from screen readers", () => {
    const { container } = draw(<PanelMark icon="message-circle" />);
    expect(container.firstChild.getAttribute("aria-hidden")).toBe("true");
    expect(svgCount(container)).toBe(1);
  });

  it("DarkButton is a button, a link with `to`, and stops when disabled", () => {
    const onClick = vi.fn();
    draw(
      <div>
        <DarkButton variant="secondary" icon="undo-2" onClick={onClick}>
          Undo
        </DarkButton>
        <DarkButton icon="check" disabled onClick={onClick}>
          OK
        </DarkButton>
        <DarkButton variant="secondary" icon="chevron-right" to="/jobs/37">
          Open job 141
        </DarkButton>
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "OK" }).disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Open job 141" }).getAttribute("href")).toBe(
      "/jobs/37",
    );
  });

  it("MicButton52 and SendButton40 are named icon buttons", () => {
    const speak = vi.fn();
    draw(
      <PanelMicRow>
        <MicButton52 label="Speak" onClick={speak} />
        <SendButton40 label="Send" />
      </PanelMicRow>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Send" }).getAttribute("type")).toBe("button");
  });
});

describe("DarkComposer", () => {
  function Composer({ onSubmit, busy = false }) {
    const [value, setValue] = useState("");
    return (
      <DarkComposer
        value={value}
        onChange={setValue}
        onSubmit={onSubmit}
        placeholder="Say or type: whose job, what you did, how much"
        label="Sentence"
        sendLabel="Send"
        busy={busy}
      />
    );
  }

  it("sends the trimmed text on Enter and on Send, never empty", () => {
    const onSubmit = vi.fn();
    draw(<Composer onSubmit={onSubmit} />);
    const input = screen.getByRole("textbox", { name: "Sentence" });
    expect(input.getAttribute("placeholder")).toBe(
      "Say or type: whose job, what you did, how much",
    );
    expect(input.className).toBe("dk");
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "  Sharma ji 300 liye  " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenLastCalledWith("Sharma ji 300 liye");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it("ignores Shift+Enter and Enter during IME composition", () => {
    const onSubmit = vi.fn();
    draw(<Composer onSubmit={onSubmit} />);
    const input = screen.getByRole("textbox", { name: "Sentence" });
    fireEvent.change(input, { target: { value: "naya job" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not send while busy, and the send button says so", () => {
    const onSubmit = vi.fn();
    draw(<Composer onSubmit={onSubmit} busy />);
    const input = screen.getByRole("textbox", { name: "Sentence" });
    fireEvent.change(input, { target: { value: "OK sab" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send" }).disabled).toBe(true);
  });
});

describe("reply parts", () => {
  it("ReplyIconChip carries its dark tone; an unknown tone is neutral", () => {
    const { container } = draw(
      <ReplyCardShell>
        <ReplyIconChip tone="danger" icon="wifi-off" />
        <ReplyIconChip tone="nope" icon="lock" />
      </ReplyCardShell>,
    );
    const chips = container.querySelectorAll("[data-tone]");
    expect([...chips].map((c) => c.dataset.tone)).toEqual(["danger", "neutral"]);
    expect(chips[0].getAttribute("aria-hidden")).toBe("true");
    expect(svgCount(chips[0])).toBe(1);
  });

  it("FactRows draw label and value pairs", () => {
    draw(
      <FactRows>
        <FactRow label="Job">141 · Sharma ji · Swift</FactRow>
        <FactRow label="Estimate">₹1,500 · not added</FactRow>
      </FactRows>,
    );
    expect(screen.getByText("Estimate").nextSibling.textContent).toBe("₹1,500 · not added");
  });

  it("JobChoiceRow is a button named by its lines", () => {
    const onClick = vi.fn();
    draw(
      <JobChoiceList>
        <JobChoiceRow
          title="140 Sharma ji · WagonR"
          subtitle="AC thanda nahi kar raha"
          onClick={onClick}
        />
      </JobChoiceList>,
    );
    const row = screen.getByRole("button", { name: /140 Sharma ji · WagonR/ });
    expect(row.getAttribute("type")).toBe("button");
    expect(svgCount(row)).toBe(1);
    fireEvent.click(row);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("ContextChip writes the job, one space, then the note", () => {
    const { container } = draw(
      <ContextChip label="Job 141 · Sharma ji · Swift" note="· no name needed" />,
    );
    expect(container.textContent).toBe("Job 141 · Sharma ji · Swift · no name needed");
    expect(svgCount(container)).toBe(1);
  });

  it("Kbd is a <kbd> and SuggestionChip a button", () => {
    const onClick = vi.fn();
    draw(
      <>
        <Kbd>Ctrl Z</Kbd>
        <SuggestionList>
          <SuggestionChip onClick={onClick}>Kiska paisa baaki hai?</SuggestionChip>
        </SuggestionList>
      </>,
    );
    expect(screen.getByText("Ctrl Z").tagName).toBe("KBD");
    fireEvent.click(screen.getByRole("button", { name: "Kiska paisa baaki hai?" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("gallery", () => {
  it.each(["en", "hi"])("draws every frame in %s", (lang) => {
    draw(<WKitFrames />, { lang });
    const names = screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    for (const frame of [
      "jobs",
      "job",
      "customer",
      "hisaab",
      "home",
      "rajujobs",
      "board",
      "menu",
      "ask",
      "login",
      "passport",
      "mywork",
      "states",
      "meenahisaab",
      "salim",
      "listening",
    ]) {
      expect(names).toContain(`kit w/${frame}`);
    }
  });
});
```

Existing tests: every test that passes before you start must still pass (the old `components/kk/parts.test.jsx`, the page tests, the 14 logic files, F1A's and F3's tests). You delete or rewrite no test. F1M is adding `src/components/ts/m/kit.m.test.jsx` at the same time; its result is not yours.

---
## 9. Verification

Set these once per shell:

```bash
SP=<scratch>
T=$SP/tools; W=$SP/tmp/F1W; FE=<repo>/frontend
BOARDS="web-imran-jobs web-raju-job141 web-imran-customer web-imran-hisaab web-meena-home web-raju-jobs web-meena-board web-imran-menu web-imran-ask web-login web-passport web-raju-mywork web-voice-states web-meena-hisaab web-salim-history web-listening"
```

### 9.1 Behaviour and lint

```bash
cd $FE && npx vitest run src/components/ts/w        # 1 file, 40 tests, all pass
cd <repo> && npx biome check frontend/src/components/ts/w frontend/src/features/dev/kit/KitSectionW.jsx   # no error
```

### 9.2 The kit check (the fidelity proof of this step)

`fidelity.mjs compare` compares whole pages; the kit gallery is not a page of any artboard, so the proof is the kit check script written with this brief, `SP/tmp/briefs/F1W/kitcheck/kitcheck-w.mjs`. For each of its 95 checks it finds a part in the artboard and in the gallery frame by its text, climbs to the part's root and compares the two subtrees element by element: every computed style the dumps hold (font family, size, weight, line height, letter spacing, colours, borders, radii, padding, margins, gaps, shadows, flex values, white-space, overflow, opacity, decoration, numeric variant, SVG stroke and stroke width), the width and height of every element (the root's size only where the check says so, because a root's width depends on where the page puts it), the text and the icon paths. Positions are never compared. It was run against the reference copy (`REF`, built standalone with the artboards' Google fonts) and gave `95 checks, 0 failed` in `en` and in `hi`.

1. Capture the artboards (once):
   ```bash
   cd $T && for l in en hi; do for b in $BOARDS; do node fidelity.mjs artboard --file $l-$b.dc.html --full --out $W/boards/$l-$b; done; done
   ```
2. Capture the gallery (the dev server is already running; no login is needed for `/dev/kit`):
   ```bash
   cd $T && for l in en hi; do node fidelity.mjs app --url http://localhost:5173/dev/kit --w 1500 --h 900 --full --lang $l --do "eval:document.documentElement.dataset.still=1" --out $W/app-$l/main; done
   ```
3. Run the check in both languages:
   ```bash
   cp $SP/tmp/briefs/F1W/kitcheck/kitcheck-w.mjs $W/ && for l in en hi; do node $W/kitcheck-w.mjs --lang $l --boards $W/boards --app $W/app-$l --samples $FE/src/components/ts/w/gallery/samples.js | tee $W/kitcheck-$l.txt | tail -1; done
   ```
4. Read `$W/app-en/main/app.png` and `$W/app-hi/main/app.png` with the Read tool and look at every frame against the artboard PNGs in `$W/boards/*/artboard.png` (same parts, same look; the gallery shows fewer rows than the artboards on purpose).

What "done" means for each frame and language (ARCHITECTURE.md 9.1 restated for kit parts):

1. Every UI text of every checked part matches its artboard element with zero style differences (font family, size, weight, line height, colour, letter spacing) and zero box differences (width, height) wherever the check compares the size: `kitcheck` prints `ok` for it.
2. Every icon matches by name, size, stroke and stroke width (the script compares the SVG paths and the computed stroke values).
3. Container boxes (cards, rows, pills, buttons, chips, cells, the panel, the columns) have the artboard's size, padding, border, radius, background and shadow (all in the compared styles).
4. Texts are the artboards' sample words in both languages (they come from `samples.js`): there is no "only in the app" text except the frame captions `kit w/<frame>`.
5. The Hindi run shows no clipped or overlapping text that the hi artboard does not show (look at `$W/app-hi/main/app.png`).

The result line must be `95 checks, 0 failed, 0 expected differences` for `en` and for `hi`.

If a check fails:
- `MISSING … no gallery frame`: the gallery is not on `/dev/kit` (check that F1A's shell renders `KitSectionW`; if it does not, that is F1A's: report it, do not edit the shell).
- `MISSING … anchor not found`: a sample word differs from the artboard: compare `samples.js` with step 6.19.
- A style or size difference: compare your file with section 6 character by character (`diff` against `REF/<path>`). If your file equals the reference and the check still fails, the difference comes from a foundation file (fonts in `index.css`, `Icon.jsx`, `Avatar.jsx`, a token value): report it in the hand-over under "Foundation issues" with the check line, and do not change the kit to hide it. A font difference (text widths off by fractions of a pixel in every check) is F1A's (D2: fonts from npm packages, which F1A proves).

### 9.3 Whole repository

```bash
cd <repo> && npm run check
```

Expected: lint, typecheck and every test pass. Acceptable at this point, and only these: failures inside `frontend/src/components/ts/m/**` or `frontend/src/features/dev/kit/KitSectionM.jsx` (F1M is working there at the same time) and failures that were already there before you started (step 2.3). List each with its first error line in the hand-over. Any other failure is yours to fix inside your files.

`npm test -w frontend`: the count must be the baseline of step 2.2 plus your 40 (plus whatever F1M added); no previously passing test may fail.

---

## 10. Pitfalls

1. **No CSS reset.** Elements take browser defaults for everything a style string does not set (a `<button>` is border-box with `padding: 1px 6px`, `font-size: 13.333px`, `text-align: center`; an `<a>` is content-box and inherits). The artboards were drawn on the same defaults, which is why the code never adds `box-sizing`, `kk-btn-reset`, `font: inherit` or `line-height` to a kit element. Do not "fix" a button by adding them: the kit check measures against the defaults.
2. **Content-box on purpose**: `WTd` (36 + 12 = 48px rows), the stat chip (30px), the reply chip (38px), `Kbd` (24px), the month select (42px). Copy as printed.
3. **The ring of the listening panel**: the generator prints `"0 0 0 4px var(--primary)55, …"` (invalid CSS). The code writes the literal `#0f766e55` (step 6.13).
4. **Duplicate `height` in the login button**: the generated JSX has `height: "40px"` and later `height: "44px"`; an object literal cannot hold both (biome `noDuplicateObjectKeys`). `PRIMARY_44_A = { ...PRIMARY_40_A, width: "100%", height: "44px" }` is the faithful form.
5. **`<a>` vs `<button>` in the artboards.** The same part is sometimes drawn as `<a>` and sometimes as `<button>`. The kit has one element per behaviour: navigation = router `<Link>` with the `<a>` string, action = `<button>` with the button string. Two known consequences for later units, already decided: the panel mic is drawn as `<a>` on `web-imran-jobs`, `web-imran-customer`, `web-imran-menu`, `web-mic-permission` and the kit's `<button>` differs there only in invisible browser defaults (font-size, padding inside a fixed 52px box); the Ask panel's suggestion chips are `<a>` on `web-imran-hisaab` (50px tall, content-box) and `<button>` on `web-meena-hisaab` (36px): the kit follows `web-meena-hisaab`.
6. **Near-duplicates stay apart**: light primary vs dark primary (property order differs), `BrandMark` 32 vs `PanelMark` 32 (radius 8 vs 999, icon 18 vs 16), `WSegmented` "view" vs "fill", `WSearchField` vs `WMonthSelect` (border colour, box-sizing, background, min-width), `WCard` pairs, `ReplyCardShell` 12 vs 10, the voice `PanelHeader` title (flex 1, white) vs the Ask title (no flex, inherited).
7. **`role="group"` on a `<div>`** needs the printed `biome-ignore` (lint/a11y/useSemanticElements) with its reason; nothing else in your files needs one.
8. **Tests never assert a style or a class.** The single exception is the computed bar height (`element.style.height`) in case 23, which is data.
9. **Do not touch F1A's or F1M's files**, not even the shared barrel `src/components/ts/index.js` or `src/index.css`. A missing class or a wrong token is reported (section 11), never added.
10. **Hindi**: the 92px fact label and the 220px search field wrap or clip Hindi exactly as the hi artboards do; do not widen anything.
11. **The gallery file repeats inline styles from the artboards** (reply head row, hints row, cell spans). That is intended: those are page markup, owned later by F4 and the units; do not move them into the kit.
12. **`import.meta.env.DEV`** guards the two `console.error` calls (WCard, WTable). Vitest runs with DEV true; the tests rely on it.

### 10.1 Decisions you do not revisit (made in this brief, binding for later briefs)

- Element rule: `to` → router `<Link>`, `href` → `<a>`, else `<button type>`; `as` forces one (`WButton`), and `DarkButton` follows the same rule.
- `WButton` sizes: primary 40 / 44, secondary 40 / 32, ghost 40 / 32; anything else draws 40.
- `WCard` takes `pad`, `gap`, `narrow`, `overflowVisible`, `as`; nine drawn variants only.
- `WTable` takes `minWidth` from the eight drawn values; `WTHead` (new name) wraps the grey `<thead><tr>`; `WTh` adds `scope="col"`.
- New kit exports not named in ARCHITECTURE.md 2.5: `WBadgeGroup`, `WToolbar`, `WPillRow`, `WTHead`, `twinBarHeight`, `PanelMicRow`, `JobChoiceList`, `SuggestionList`, `WKitFrames`, `sampleText`, `SAMPLES`.
- `WSegmented` has two variants: `"view"` (Table / Board) and `"fill"` (the account menu's language control, used by F2).
- `WStatGroup` does not insert dividers; pages place `WStatDivider` between tiles.
- `PanelHeader` has `variant: "voice" | "ask"`; `hintTitle` carries the tooltip.
- `ContextChip({ label, note })` adds the one space before `note`.
- `DarkComposer` takes `sendLabel` (the send button's name) in addition to ARCHITECTURE.md's props; Shift+Enter does nothing.
- `SuggestionChip` is a `<button>` (36px) as on `web-meena-hisaab`.
- `MicButton52` is always a `<button>`.
- No web kit word lives in a strings file; the gallery's words are in `gallery/samples.js`.
- The web gallery section is `src/features/dev/kit/KitSectionW.jsx` rendering `WKitFrames`; each frame is `<section aria-label="kit w/<frame>">`.

---

## 11. Hand-over

Return exactly this report (fill every line; write "none" where there is nothing):

```
F1W hand-over

Files changed (path: created / rewritten):
- frontend/src/components/ts/w/WButton.jsx: created
- … (every file of section 3, and the gallery placeholder path actually used)

Baseline before starting: npm test -w frontend = <N> tests; npm run check = <pass / failures listed>

Kit check (section 9.2):
- en: <the last line of kitcheck-en.txt>, failing checks: <none | list with their DIFF lines>
- hi: <the last line of kitcheck-hi.txt>, failing checks: <none | list>
- Looked at app.png en / hi against the artboard PNGs: <ok | what differs>

Per artboard (from the kit check):
- web-imran-jobs: <matched | differences left and why>
- web-raju-job141: …
- web-imran-customer: …
- web-imran-hisaab: …
- web-meena-home: …
- web-raju-jobs: …
- web-meena-board: …
- web-imran-menu: …
- web-imran-ask: …
- web-login: …
- web-passport: …
- web-raju-mywork: …
- web-voice-states: …
- web-meena-hisaab: …
- web-salim-history: …
- web-listening: …

Tests: src/components/ts/w/kit.w.test.jsx: <40 passed | failures>; npm test -w frontend = <M> tests, <all pass | failures>
Lint: biome on my files: <clean | issues>; any biome-ignore added beyond the one in WFilters.jsx: <none | file:line + reason>
npm run check: <pass | failures, each marked "F1M (parallel)", "pre-existing" or "mine (fixed)">

Foundation issues found (file, artboard, proof):
- <none | e.g. src/components/ts/Avatar.jsx, en-web-raju-jobs, kitcheck line "<span> "D": fontSize: artboard 13px | app 12px">

Deviations from this brief: <none | what and why>
Not done: <none | what>
```
