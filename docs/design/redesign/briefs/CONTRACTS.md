# KaamKosh frontend: CONTRACTS (what the foundation provides, read from the code on disk)

Branch `redesign/tessera-frontend`, frontend `<repo>/frontend` (plain JS + JSDoc, vitest, biome). Every import line below is copy-paste ready: `@/` is `frontend/src/`, and the file extension is always written (`.jsx` for components and hooks that hold JSX or context, `.js` for plain modules). This file was written from the code, not from the briefs: where the briefs guessed a name wrongly, the code wins (the real names are here). Rules that override ARCHITECTURE.md are in DECISIONS.md D1 to D9.

How to use this file: find your area in the table of contents, copy the import line and the props, and read the lines that start with `NOTE:` first: they are the places where the code is surprising.

Contents: 0 Conventions · 1 Styles · 2 Icons · 3 Kit (both platforms) · 4 Phone kit · 5 Web kit · 6 Layout · 7 Routing · 8 Session and i18n · 9 Data · 10 Formatters and helpers · 11 Voice · 12 Tests · 13 Verification recipes.

---

## 0. Conventions (all areas)

- Plain JS + JSDoc. One page per file with a default export (a page default-exports its component; kit parts are named exports). `@/` imports with the file extension. Biome must pass (`npm run check` at the repo root).
- Style is inline style objects copied from the artboard JSX (`node $T/artboard.mjs jsx <file>`), colours as `var(--token)`. Do not write a colour as hex when a token owns it. Kit parts take no colour and no size from you; they take a variant name.
- Real elements: `<button type="button">`, `<Link>`, `aria-label` from strings on icon-only controls, `aria-hidden` on icons (the `Icon` already does it), `role="alert"` on failure lines, `role="status" aria-busy="true"` on loading blocks.
- Foundation files are read-only for units (ARCHITECTURE 8.4): a wrong value or a missing variant is worked around inside your own files with a comment `// FOUNDATION: <what is wrong>` and reported in the hand-over.
- NOTE: the kit takes sizes in two different ways. Phone kit variants are STRINGS (`MButton size="56"`, `MCard pad="16" gap="12"`, `MBottomSheet gap="14px"`, `MPendingBanner pad="14px 16px"`). Web kit variants are mostly NUMBERS (`WButton size={40}`, `WBrandMark size={32}`, `WTable minWidth={720}`, `Avatar size={36}`) but `WCard pad="20px" gap="14px"` is a string. Each component's signature below says which. A value that is not drawn falls back to a default (and `console.error`s in DEV for the cards, tables and icons).

---

## 1. Styles: `frontend/src/index.css`

Imported once by `main.jsx` (`import "@/index.css"`). Never import it again. Tailwind is wired as `@layer theme, utilities;` with `tailwindcss/theme.css` and `tailwindcss/utilities.css` only.

### 1.1 NO CSS preflight (read this)

NOTE: there is no reset. `tailwindcss/preflight.css` is NOT imported. Everything that is not a kit part takes the browser's default style:

- `<button>`: default grey face, border, padding, `font: 13.333px Arial` (it does NOT inherit the font), centred text, `box-sizing: border-box` by the UA, `cursor: default`. A drawn "button" that is a `<div>` or `<a>` in the artboard must become `<button type="button" className="kk-btn-reset" style={...}>`; `kk-btn-reset` strips appearance, background, border, padding, margin, inherits `font` and `color` and `text-align`, and sets `cursor: pointer`. Because `.kk-btn-reset` says `text-align: inherit`, a drawn button that was centred in the artboard needs `textAlign: "center"` in your style (MButton does this).
- `<a>`: coloured `#0c615a` (hover `#0a4f49`) and underlined, by the one global `a` rule. A link that must look like text or a button needs `textDecoration: "none"` and its own `color` (the kit's link variants do).
- `<h1>`..`<h6>`: UA bold, UA font size (h1 2em) and UA vertical margins. Always set `margin: 0`, `fontSize`, `fontWeight`, `lineHeight` (the kit titles `PageTitle24` etc. and `WPageHead` do).
- `<p>`, `<ul>`, `<ol>`, `<figure>`, `<table>`: UA margins, padding, `border-spacing`. `<table>` needs `borderCollapse` (WTable sets it). `<img>`/`<svg>` are inline. `<input>`, `<select>`, `<textarea>` keep UA borders, padding and font; set `fontFamily: "inherit"`, `fontSize`, border, padding as drawn.
- `box-sizing` is `content-box` unless you set it. The artboards draw some boxes content-box on purpose (and the kit keeps that). Copy `boxSizing` exactly as the generated JSX prints it.
- Only these document rules exist: `body { margin: 0; background: var(--shell); font-family: var(--font-sans); color: var(--ink); overscroll-behavior-y: none }`, `html { text-size-adjust: 100%; -webkit-tap-highlight-color: transparent }`, `button, a, [role="button"] { touch-action: manipulation }`, `textarea::placeholder, input::placeholder { color: #707070 }`, `a { color: #0c615a }`, `a:hover { color: #0a4f49 }`, `:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px }`, `button:disabled { opacity: .5; cursor: not-allowed }`.
- NOTE: the page background behind everything is the dark `--shell`, not white. A page that renders outside a shell (the passport, a gallery) must paint its own background.
- Tailwind utility classes exist (`@theme inline` registers colours `ink`, `ink-muted`, `primary`, `surface`, `line`, `shell`, `danger-text` and the font `sans`), but the redesign is inline styles plus the `kk-` classes below. Do not use utilities for the drawn look.

### 1.2 Every class

| Class | What it does | When to use |
|---|---|---|
| `kk-btn-reset` | `appearance: none; background: none; border: 0; padding: 0; margin: 0; font: inherit; color: inherit; text-align: inherit; cursor: pointer` | On a `<button>` that is drawn as a plain `div`/`a`/text (icon buttons, rows, pills). Kit buttons already add it. |
| `kk-hover-primary` | On hover (only on devices with `(hover: hover)`) `background-color` and `border-color` become `var(--primary-hover)`; while pressed `var(--primary-pressed)`. `!important`. Not applied when the element is `.kk-disabled` or `:disabled`. | A teal button. |
| `kk-hover-surface` | Hover and pressed: `background-color: var(--surface-hover)` (`!important`). Same disabled exclusion. | A white/transparent button, link, row or card that gets the light hover. |
| `kk-hover-dark` | Hover and pressed: `background-color: var(--shell-high)` (`!important`). | A control on the dark shell (nav pills, dark buttons). |
| `kk-disabled` | `opacity: .5; cursor: not-allowed` (also what `button:disabled` and `[aria-disabled="true"].kk-can-disable` get). | A link or div that is disabled/busy (a `<button disabled>` needs no class). Kit buttons add it when `disabled` or `busy`. |
| `kk-can-disable` | Marker: with `aria-disabled="true"` the element gets the disabled look. | Rarely; a custom control that sets `aria-disabled`. |
| `kk-field` | `:focus-within` draws the focus ring (2px `var(--focus)`, offset 2) on the wrapper, and the inner `input/select/textarea` draw no ring of their own. | A bordered label that wraps an input (WSearchField, WMonthSelect, DarkComposer). |
| `kk-scroll` | `overflow-y: auto !important`, momentum scroll, `overscroll-behavior: contain`, hidden scrollbar; every direct child gets `flex-shrink: 0`. | A flex column that scrolls (MobileShell's body and the bottom sheet have it). |
| `kk-safe-top` | `padding-top: calc(var(--pt) + env(safe-area-inset-top)) !important`. You must set the custom property `--pt` (the drawn top padding) on the same element (`style={{ "--pt": "14px" }}`). | A header that must clear the notch. |
| `kk-safe-bottom` | `padding-bottom: max(var(--pb), env(safe-area-inset-bottom)) !important`. Set `--pb` (the drawn bottom padding). | A footer or sheet that must clear the home bar. |
| `kk-sheet-up` | 200ms slide up from the bottom (`translateY(100%)` to none). | The bottom sheet (MBottomSheet adds it). |
| `kk-fade-in` | 200ms fade in. | Scrims, popovers (Modal and Popover add it). |
| `kk-dot`, `kk-dot-2`, `kk-dot-3` | Thinking dots: opacity pulse 1.2s infinite; `-2` and `-3` delay 0.2s and 0.4s. | The three dots of the thinking state. |
| `kk-rec` | Recording blink: opacity 1 to .35, 1s, `steps(2, jump-none)`. | The red recording dot. |
| `kk-bar` | `transition: height 70ms linear`. | The listening level bars. |
| `kk-progress` | `transition: width 1s linear`. | The listening countdown track. |
| `dk` | Placeholder colour `#a6a6a6` for the input on the dark panel. | An `<input>` on `--shell*` surfaces (DarkComposer has it). |
| `html[data-still]` | Not a class: with the attribute on `<html>` every animation and transition is off. Set by the fidelity tool for screenshots. `prefers-reduced-motion: reduce` does the same. | Never set it yourself. |

Hover rules apply only when `(hover: hover)` for hover; the pressed (`:active`) rule applies on touch too.

### 1.3 Token variables (all on `:root`; light theme; generated from `canvas/ds/tessera/tokens.json`)

NOTE: the primary family is the artboards' TEAL `#0f766e` and what their script derives from it, not Tessera's violet. Use only these names; never retype a hex.


**Page and card surfaces**

`--surface-page: #f5f5fc` · `--surface: #ffffff` · `--surface-subtle: #f7f7f7` · `--surface-hover: #f0f0f0`

**The dark shell (phone column, web page, voice panel)**

`--shell: #101010` · `--shell-raised: #181818` · `--shell-overlay: #222222` · `--shell-high: #303030` · `--shell-line: #2a2a2a` · `--on-shell: #ffffff` · `--on-shell-muted: #a6a6a6`

**Lines and ink (text)**

`--line: #ebebeb` · `--line-strong: #8f8f8f` · `--ink: #141414` · `--ink-muted: #5c5c5c` · `--ink-subtle: #707070` · `--ink-display: #1d1a39`

**Primary (teal) family, focus, link**

`--primary: #0f766e` · `--primary-hover: #0e6a63` · `--primary-pressed: #0c5e58` · `--on-primary: #ffffff` · `--primary-soft: #ecf4f3` · `--primary-text: #0c615a` · `--focus: #0f766e` · `--primary-line: #c3dddb` · `--primary-mid: #3f918b` · `--primary-light: #6fada8` · `--primary-pale: #9fc8c5` · `--primary-tint: #cfe4e2` · `--primary-mist: #f3f8f8` · `--primary-dark-soft: #142b29` · `--primary-dark-line: #13413e` · `--primary-dark-text: #87bbb7` · `--link: #0c615a` · `--link-hover: #0a4f49`

**Data colours and heat scale**

`--data-violet: #8b71f5` · `--data-blue: #68cdff` · `--data-yellow: #f6b51e` · `--data-orange: #f97316` · `--data-coral: #ff6779` · `--data-blue-strong: #36b7eb` · `--data-blue-soft: #ebf9ff` · `--on-data: #101010` · `--heat-0: #f7f7f7` · `--heat-1: #cbc0ff` · `--heat-2: #a998ff` · `--heat-3: #8a73f3` · `--heat-4: #7d52f4`

**Status tones: success, warning, info, danger, trend (light)**

`--success-soft: #edfac5` · `--success-line: #d5e5a3` · `--success-text: #3b5b00` · `--warning-soft: #fdf1ca` · `--warning-line: #ebd9a0` · `--warning-text: #8f5200` · `--info-soft: #e8e8fb` · `--info-line: #d2d6f5` · `--info-text: #1f149e` · `--danger-soft: #fff1f0` · `--danger-line: #f9d0d0` · `--danger-text: #c22f48` · `--danger-solid: #d4354f` · `--on-danger: #ffffff` · `--trend-up: #137a54` · `--trend-up-soft: #e2fff7` · `--trend-down: var(--danger-text)` · `--trend-down-soft: var(--danger-soft)`

**Fills and tints (light)**

`--fill-rest: #dbdbdb` · `--tint-lavender: #d4ccfe` · `--tint-cream: #f8f8dc` · `--tint-mist: #f3f3ff`

**Dark-theme values (always-dark web voice panel), every name ends -dark**

`--surface-page-dark: #0a0a0a` · `--surface-dark: #161616` · `--surface-subtle-dark: #1f1f1f` · `--surface-hover-dark: #272727` · `--line-dark: #2b2b2b` · `--line-strong-dark: #7a7a7a` · `--ink-dark: #f5f5f5` · `--ink-muted-dark: #a8a8a8` · `--ink-subtle-dark: #8c8c8c` · `--ink-display-dark: #ece9ff` · `--data-blue-soft-dark: #10303f` · `--heat-0-dark: #232323` · `--heat-1-dark: #3b2f7a` · `--heat-2-dark: #5642b5` · `--heat-3-dark: #7357e6` · `--success-soft-dark: #26330f` · `--success-line-dark: #3f5318` · `--success-text-dark: #c6e77e` · `--warning-soft-dark: #3a2e0e` · `--warning-line-dark: #5c4a1a` · `--warning-text-dark: #f5cc6b` · `--info-soft-dark: #1e1d4a` · `--info-line-dark: #33317a` · `--info-text-dark: #b9b7ff` · `--danger-soft-dark: #3a1620` · `--danger-line-dark: #5e2433` · `--danger-text-dark: #ff9aa8` · `--trend-up-dark: #5ad6a6` · `--trend-up-soft-dark: #0f2e24` · `--fill-rest-dark: #4a4a4a` · `--tint-lavender-dark: #2a2456` · `--tint-cream-dark: #34341a` · `--tint-mist-dark: #1b1a2b`

**Spacing**

`--space-1: 4px` · `--space-2: 8px` · `--space-3: 12px` · `--space-4: 16px` · `--space-5: 20px` · `--space-6: 24px` · `--space-8: 32px` · `--space-10: 40px` · `--space-12: 48px` · `--space-16: 64px`

**Radius**

`--radius-xs: 4px` · `--radius-sm: 6px` · `--radius-md: 8px` · `--radius-lg: 12px` · `--radius-xl: 16px` · `--radius-2xl: 24px` · `--radius-full: 999px`

**Control and table sizes, icon sizes**

`--control-sm: 32px` · `--control-md: 40px` · `--table-head: 36px` · `--table-row: 48px` · `--nav-height: 64px` · `--icon-sm: 16px` · `--icon-md: 20px`

**Shadows**

`--shadow-xs: 0 1px 2px rgba(16, 16, 16, 0.05)` · `--shadow-sm: 0 1px 2px rgba(16, 16, 16, 0.06), 0 2px 6px rgba(16, 16, 16, 0.04)` · `--shadow-md: 0 4px 12px rgba(16, 16, 16, 0.06), 0 16px 32px rgba(16, 16, 16, 0.08)` · `--shadow-primary: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 1px 2px rgba(15, 118, 110, 0.36), 0 4px 10px rgba(15, 118, 110, 0.22)`

**Fonts and text styles (use as `font: var(--text-body-md)`)**

`--font-sans: "Inter", "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", sans-serif` · `--font-display: "Instrument Serif", "Iowan Old Style", Georgia, serif` · `--text-display-xl: 400 72px / 68px var(--font-display)` · `--text-display-lg: 400 48px / 48px var(--font-display)` · `--text-display-md: 400 32px / 36px var(--font-display)` · `--text-display-sm: 400 24px / 28px var(--font-display)` · `--text-title-lg: 600 24px / 32px var(--font-sans)` · `--text-title-md: 600 18px / 24px var(--font-sans)` · `--text-title-sm: 500 16px / 24px var(--font-sans)` · `--text-body-md: 400 14px / 20px var(--font-sans)` · `--text-body-md-strong: 500 14px / 20px var(--font-sans)` · `--text-body-sm: 400 12px / 16px var(--font-sans)` · `--text-body-sm-strong: 600 12px / 16px var(--font-sans)` · `--text-metric-lg: 600 36px / 40px var(--font-sans)`



### 1.4 Font stacks

- `--font-sans`: `"Inter", "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", sans-serif` (body font; Inter variable 100 to 900 self-hosted; Noto Sans Devanagari 400/500/600 and Instrument Serif 400 + 400 italic are registered in `main.jsx`).
- `--font-display`: `"Instrument Serif", "Iowan Old Style", Georgia, serif`.
- Text style shorthands (use as `font: var(--text-body-md)`): `--text-display-xl/lg/md/sm`, `--text-title-lg/md/sm`, `--text-body-md`, `--text-body-md-strong`, `--text-body-sm`, `--text-body-sm-strong`, `--text-metric-lg`, `--text-metric-md` (values above).
- JS constants (same fonts, slightly different string): `FONT = "Inter, 'Noto Sans Devanagari', system-ui, sans-serif"` and `SERIF = "'Instrument Serif', 'Iowan Old Style', Georgia, serif"` from `@/components/ts/tokens.js`. Shells set `fontFamily: FONT` on their root. NOTE: `--font-sans` and `FONT` are two spellings of one stack; a kit part inside a shell inherits it, a free-standing page (passport, gallery) must set `fontFamily: FONT` itself.

---

## 2. Icons

```js
import { Icon } from "@/components/ts/Icon.jsx";
```

`Icon({ name, size = 24, stroke = "currentColor", strokeWidth = 2, fill = "none", style })` renders a 24x24 viewBox `<svg>` with `width=height=size`, `stroke`, `strokeWidth`, round caps and joins, `aria-hidden="true"`, `style={{ flex: "none", ...style }}`. Pass the size, stroke and strokeWidth the artboard's generated JSX prints: they differ per use (phone icons are 1.75 mostly, 2 inside badges). An unknown `name` renders nothing and `console.error`s in DEV.

```jsx
<Icon name="calendar" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
```

The 40 names (the exact paths the artboards draw; the data is `ICON_NODES` in `@/components/ts/iconNodes.js`, re-exported by `@/components/ts/index.js`):

`calendar` `car` `chart-column` `check` `chevron-left` `chevron-right` `circle-help` `clock` `hash` `history` `indian-rupee` `keyboard` `languages` `link` `list` `lock` `log-out` `message-circle` `mic` `mic-off` `package` `pencil` `plus` `rotate-ccw` `search` `send` `shield-check` `square` `store` `triangle-alert` `undo-2` `user` `user-check` `users` `volume-2` `wallet` `wifi-off` `wrench` `x` `zap`

NOTE: that is 40 names. Names the briefs sometimes use that DO NOT exist: `x-circle`, `info`, `home`, `upload`, `download`, `settings`, `phone`, `eye`, `trash`, `arrow-*`, `chevron-down`, `chevron-up`, `more-*`, `filter`, `copy`, `share`. Use only the list above.

---

## 3. Kit, both platforms: `frontend/src/components/ts/`

`@/components/ts/index.js` re-exports ONLY: `Avatar`, `Icon`, `ICON_NODES`, `Modal`, `Popover`, `FONT`, `PANEL_GRADIENT`, `SCRIM`, `SCRIM_WEB`, `SERIF`, `TONE`, `TONE_DARK`, `useKeyboardInset`, `VisuallyHidden`. NOTE: its header comment says the m/ and w/ barrels are re-exported there; they are not. Import the phone kit from `@/components/ts/m/index.js` and the web kit from `@/components/ts/w/index.js`, or from the single file (`@/components/ts/m/MButton.jsx`), as the shells and tests do. Both ways exist and are equal: pick the barrel for several parts, the file for one.

### 3.1 Avatar

```js
import { Avatar } from "@/components/ts/Avatar.jsx";
```

`Avatar({ name, size = 36, as = "span", style, ...rest })`. `size` is a NUMBER: only 48, 40, 36, 32, 28 are drawn (another number draws 36). Renders the round primary-soft disc with `initial(name)` (first Latin capital, or first Devanagari syllable). `as`: `"span"` (default), `"button"` (adds `type="button"` and `kk-btn-reset`) or a component such as router `Link` (`to` goes in `rest`). `rest` lands on the element (`aria-label`, `onClick`, `to`). Marked `data-part="avatar"`. 48: phone header (no `flex: none`, as drawn), 40: web account menu, 36: web account pill and timeline, 32: web Confirmed card, 28: table cells, board cards, team rows.

```jsx
<Avatar name={job.assignee} size={28} />
<Avatar as={Link} to="/my-work" name={me.name} size={48} aria-label={t("shell.accountMenu")} />
```

### 3.2 Modal

```js
import { Modal } from "@/components/ts/Modal.jsx";
```

`Modal({ open, onClose, host, label, labelledBy, scrim, scrimTap = "close", children })`: behaviour only (Radix Dialog portalled into `host`, focus trap, Escape calls `onClose`, scrim, focus returns to the opener on close; initial focus is on the dialog box itself, no ring). `host`: the element to portal into (use `useColumnHost()`; null falls back to `<body>`). `scrim`: a colour string (`SCRIM`, `SCRIM_WEB`; drawn as `position: absolute; inset: 0`) or a style object. `scrimTap`: `"close"` or `"none"`. Name it with `labelledBy` (id of your heading) or `label` (a hidden `Dialog.Title` is drawn). The `children` draw the sheet or dialog themselves (position them absolute inside the host). NOTE: the content is a zero-height block, so a child needs `position: absolute` to show; `MBottomSheet` does it for the phone. On the web, use `host={useColumnHost()}` too (WebShell provides its root element; the root is `position: relative`).

### 3.3 Popover

```js
import { Popover } from "@/components/ts/Popover.jsx";
```

`Popover({ open, onClose, anchorRef, focusKey, children, ...divProps })`: a NON-modal layer (the web account menu, the reason menu). No scrim, no look: `divProps` (`style`, `role`, `aria-label`, `id`) land on its `<div role="dialog" aria-modal="false" tabIndex={-1} data-part="popover" class="kk-fade-in">`. Escape and a press outside close it (a press on `anchorRef` does not); opening, or a new `focusKey`, moves the keyboard to its LAST enabled button (the main button) unless focus is already inside or a text field elsewhere is focused; closing returns focus to `anchorRef.current`. Returns null when closed. Override `role="menu"` via divProps when it is a menu.

### 3.4 VisuallyHidden, useKeyboardInset

```js
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { useKeyboardInset } from "@/components/ts/useKeyboardInset.js";
```

`VisuallyHidden({ children })`: a `<span>` clipped to 1px (screen-reader-only text; no other props). `useKeyboardInset()` returns the pixels of the screen the on-screen keyboard covers (0 without one; reads `window.visualViewport`); the dock and `MBottomSheet keyboardInset` use it.

### 3.5 Tones and constants

```js
import { FONT, SERIF, SCRIM, SCRIM_WEB, PANEL_GRADIENT, TONE, TONE_DARK } from "@/components/ts/tokens.js";
```

- `SCRIM = "rgba(16,16,16,0.5)"` (phone), `SCRIM_WEB = "rgba(16,16,16,0.55)"`, `PANEL_GRADIENT = "linear-gradient(180deg, var(--shell-raised), var(--shell-high))"`.
- `TONE[tone] = { soft, line, text }` (CSS `var(...)` strings) for tones `success`, `info`, `warning`, `danger`, `primary`, `neutral`: success uses `--success-soft/line/text`, info `--info-*`, warning `--warning-*`, danger `--danger-*`, primary `--primary-soft`, `--primary-line`, `--primary-text`; neutral `--surface-subtle`, `--line`, `--ink-muted`.
- `TONE_DARK[tone]`: the same six keys on the dark panel: `--success-soft-dark/line-dark/text-dark`, ... primary `--primary-dark-soft/-line/-text`, neutral `--shell-overlay`, `--shell-line`, `#d4d4d4`.

Every tone prop of every kit part takes exactly these six strings: `"success" | "info" | "warning" | "danger" | "primary" | "neutral"` (an unknown tone draws neutral; `MNote` and `MBadge` and `WBadge` fall back to neutral, `ReplyIconChip` to neutral, `WStatTile` to primary).

---

## 4. Phone kit: `@/components/ts/m/index.js` (or the single files)

Every part is lifted from the artboard named in its file; none takes a colour or a size. Import line for everything in this section: `import { X } from "@/components/ts/m/index.js";` (equally `from "@/components/ts/m/<File>.jsx"`).

### 4.1 Buttons and links

**MButton** (`m/MButton.jsx`): `MButton({ variant = "primary", size = "56", flex = false, align = "center", icon, to, state, as, busy = false, disabled = false, type = "button", style, onClick, children, ...rest })`.
- `variant`: `"primary"` (teal, white label, primary shadow) | `"secondary"` (white, hairline, xs shadow) | `"ghost"` (transparent, transparent border, no shadow).
- `size` (STRING): `"56"` | `"48"`. NOTE: ghost is drawn at 48 only: `size` is ignored for ghost and `data-size="48"`. An unknown size draws 56.
- `flex`: adds `flex: "1 1 0"` (two buttons of a row share the width). `align`: `"center"` | `"start"` (adds `justifyContent: "flex-start"`, the left-aligned reasons list).
- `icon`: an icon name, drawn 20px, stroke width 2, white on primary else `var(--ink)`, before the label.
- Element: a `<button type={type}>` by default; with `to` a router `Link` (`state` forwarded); with `as` that element/component (`as="a" href="..."`). Links get `aria-disabled` and swallow the click when off; a `<button>` gets `disabled`.
- `busy` and `disabled` both stop the tap and dim it (class `kk-disabled`); `busy` also sets `aria-busy="true"`.
- `style` is merged last (wins). `rest` goes to the element. Marked `data-variant`, `data-size`.
- Hover class: primary `kk-hover-primary`, others `kk-hover-surface`.

```jsx
<MButton variant="primary" size="56" icon="send" busy={saving} onClick={save}>{t("action.send")}</MButton>
<MButton variant="secondary" size="48" to="/jobs">{t("action.back")}</MButton>
```

**MIconButton** (`m/MIconButton.jsx`): `MIconButton({ variant = "ghost40", icon, label, to, state, style, ...rest })`.
- `variant`: `"ghost40"` (40px transparent button with margin `-8px -8px -8px 0`, default icon `pencil` 18px muted; the pencil beside a field value) | `"square56"` (56px bordered white square, content-box so 58px outside, default icon `mic` 24px; "Speak instead" beside Send).
- `label` is the `aria-label` (REQUIRED, from strings). `icon` overrides the default. `<button type="button">` or a `Link` with `to`.

**MBackLink** (`m/MBackLink.jsx`): `MBackLink({ to, state, children, ...rest })`: a router `Link`, 48px high, 22px chevron-left, 16px/500 label, margin `-8px 0 -4px -6px`, `alignSelf: "flex-start"`.

### 4.2 Titles (all in `m/MTitles.jsx`)

- `PageTitle24({ children, ...rest })` `<h1>` 24px/1.3/600, `margin: 0`: every pushed page and every start page. `...rest` takes `id`.
- `PageTitle22({ children, ...rest })` `<h1>` 22px/1.3/600: root pages (solo Jobs, manager Home).
- `ListTitle22({ count, children, ...rest })` `<h1>` 22px/600 no line-height, "Open jobs · 7": `count` is a NUMBER; `null`/`undefined` leaves the grey part out.
- `SheetTitle22({ center = false, children, ...rest })` `<h2>` 22px/600 of a bottom sheet; `center` for the mic sheet.
- `SectionTitle17({ top = "4", children, ...rest })` a `<div>` 17px/600 with `marginTop`: `top` `"4"` ("Earlier here · 2") or `"6"` ("Updates").
- `CardTitle17({ children })` `<span>` 17/600; `CardSubtitle16({ children })` `<span>` 16 muted; `CardHead({ title, subtitle })` stacks them (gap 2px; subtitle left out when falsy).

NOTE: the 22px and 24px titles differ on purpose (line-height and colour); pick by page kind, not by taste.

### 4.3 Cards, rows, badges, notes

- `MCard({ pad = "16", gap = "12", as = "div", style, children, ...rest })`: white bordered 12px-radius flex column. `pad` `"16"|"20"|"14"` and `gap` strings (`"2"|"4"|"6"|"8"|"10"|"12"|"14"`) must form a DRAWN pair: `16/4`, `16/12`, `16/10`, `20/8`, `20/14`, `20/6`, `14/2`. Another pair draws 16/12 and `console.error`s in DEV. `data-card="<pad>/<gap>"`.
- `MBadge({ tone = "neutral", icon, style, children, ...rest })`: 32px-high `<span>` badge (6px radius, 16px/500, `TONE[tone]` border/fill/text); `icon` 16px stroke 2 in the tone text colour. Statuses are drawn as: new = `info` + `plus`; in_progress = `primary` + `wrench`; waiting_parts = `warning` + `package`; completed = `success` + `check`; late = `danger` + `triangle-alert`.
- `MNote({ tone = "neutral", icon, children, ...rest })`: inline note inside a timeline entry or reply (10px 12px padding, 8px radius). Drawn tones: success (check), neutral (pencil), primary (wrench); the others exist undrawn. `icon` 18px stroke 1.75.
- `MRowList({ pad = "4", style, children, ...rest })` bordered 12px box: `pad` `"4"` (padding `4px 16px`, holds `MFieldRow`) or `"2"` (`2px 16px`, holds `MVisitRow` or your rows). NOTE: `"4"` wraps its children in an inner flex column, `"2"` does not.
- `MFieldRow({ label, first = false, children, ...rest })`: a 104px muted label and its value; every row but the first has the top rule, so pass `first` on the first.
- `MVisitRow({ date, work, amount, first = false, ...rest })`: ready-made text (`date` from `monthDay()`, `amount` from `money()`); an empty `amount` (null, undefined, "") leaves the cell out; 76px date column.
- `MJobCard({ job, to, state, now, ...rest })`: a shop job as a router `Link` card (default `to` = `/jobs/<job.id>`). `job` is a `JobSummary`. Draws number, `customer · vehicle` (Latin names in both languages), the work line in the screen language, assignee and due-day meta, the status badge, and a Late badge when `job.overdue`. The due day shows for every non-completed job that has `due` (phrase form "Due Mon"). `now` (Date) is for tests. Marked `data-job`, `data-status`, `data-late`.
- `MetricLg({ tabular = false, children })` `<span>` 36/40/600; `tabular` on Hisaab, not on Pending. `MetricMd({ children })` 24/32/600 tabular.
- `MPendingBanner({ to, state, label, amount, jobs, pad = "12px 16px" })`: the amber link above a list, "₹1,450 · 2 jobs" (uses `moneyJobs`). `pad` `"12px 16px"` or `"14px 16px"` (manager Home). `label` is the page's word; `amount` rupees (number); `jobs` a count. `MPendingRow({ to, state, label, amount, jobs })`: the white link card on Hisaab (amber disc, 24px figure, `jobsCount`); no `pad`.
- Bars (`m/MBars.jsx`): `MRankBarRow({ label, count, amount, pct })` (name, grey count text, 84px right amount cell, teal bar `pct` per cent wide; both texts ready-made); `MMonthBarRow({ label, labelWidth = "56", earned, spent, earnedPct, spentPct })` (`labelWidth` `"56"` solo Hisaab or `"80"` shop; `earned`/`spent` ready-made text; pct 0 to 100 rounded and clamped); `MLegend({ earned, spent })` the two swatches with the page's words. Get the pct from `barPct(value, max)` (section 9.4).
- NOTE: `width()` rounds and clamps a pct, so `pct` may be any number.

### 4.4 Forms (all in `m/MField.jsx`)

- `MField({ label, helper, error, gap = "8", children })`: a `<label>` around the label words and ONE control. `helper` is a grey line under the box. `error` turns the box red; when `error` is a non-empty STRING it is also written in an `MErrorLine` right after the label as a SIBLING (not inside the label; the page's `gap` spaces it; the fragment returns two nodes). `gap`: `"8"` or `"6"` (label over the text box of the type dock).
- `MTextInput({ invalid, ...inputProps })`: the 56px bordered box with one `<input type="text">`; `value`, `onChange` (native event), `placeholder`, `ref` go to the input. `MInputShell({ invalid, children })`: the box alone, for a page's own input. `invalid` defaults to the enclosing `MField`'s error state.
- `MPhoneField({ value = "", onChange, invalid, ...inputProps })`: "+91" prefix, hairline, ten digits displayed 5+5. NOTE: `value` is the BARE digits and `onChange(digits)` gets the digits string (not an event, at most 10, already stripped of `+91` and a leading 0).
- `MTextArea({ invalid, ...textareaProps })`: the 3-row text box; `onChange` gets the native event (the VoiceDock reads either an event or text).
- `MErrorLine({ icon = "triangle-alert", children })`: red 16/500 line, `role="alert"`; `icon="wifi-off"` for no network.
- `mobileDigits(text)`: the ten digits of typed/pasted text (a 12-digit `91…` or an 11-digit `0…` loses its prefix; result max 10 digits).

```jsx
<MField label={t("m.start.mobile")} error={error}>
  <MPhoneField value={digits} onChange={setDigits} />
</MField>
```

### 4.5 Brand, bottom sheet, reply parts

- `BrandHeader()` (`m/MBrand.jsx`): the dark header of the signed-out pages (mark, `t("brand.name")`, `t("brand.tagline")`; `kk-safe-top`, `--pt: 40px`). MobileShell draws it for `header="brand"`; you rarely import it. `BrandMark40()`: the teal 40px square with the white mic.
- `MBottomSheet({ open, onClose, scrimTap = "close", gap = "16px", label, labelledBy, host, keyboardInset = 0, children })` (`m/MSheet.jsx`): a modal bottom sheet INSIDE the phone column (`host` defaults to `useColumnHost()`; without a shell it lands in `<body>`). `gap`: `"16px"` (reply-saved) or `"14px"` (history, reasons). It draws the grabber itself (children start under it), the top corners rounded 16, padding `10px 20px 24px`, scroll (`kk-scroll`, max height `calc(100% - 48px)`), clears the home bar (`--pb: 24px`). `keyboardInset` (px, from `useKeyboardInset()`) lifts it above the keyboard. Name it with `labelledBy` (the id of its title, e.g. `ReplyHead56 id`) or `label`. Also exports `MGrabber()`, `ColumnHostContext`, `useColumnHost()`.
- `ReplyHead56({ tone = "info", icon, title, subtitle, id })` (`m/MReply.jsx`): the 56px tone circle (28px icon) and the 22px title; `subtitle` puts a grey 16px line under it; `id` lands on the title.
- `ReplyLine({ size = "19", children })` a `<p>` (`"19"` or `"18"` for errors); `SpeakingRow({ onStop, children })` a button "Speaking · tap to stop"; `HeardLine({ children })` the heard sentence with the mic (it adds the curly quotes itself: pass the bare text); `PickList({ children })` the 8px column; `PickRow({ title, subtitle, onClick, ...rest })` one tappable job.

---

## 5. Web kit: `@/components/ts/w/index.js` (and `@/components/ts/w/dark/index.js`)

`@/components/ts/w/index.js` re-exports the dark parts too (`export * from "./dark/index.js"`). Import line: `import { WButton, WCard, DarkButton } from "@/components/ts/w/index.js";` or from the single files (`@/components/ts/w/WButton.jsx`, `@/components/ts/w/dark/Panel.jsx`).

### 5.1 Buttons, links, icon button, back link, person

- `WButton({ variant = "secondary", size = 40, stretch = false, icon, as, to, state, href, busy = false, disabled = false, type = "button", style, onClick, children, ...rest })`. `variant`/`size` (NUMBER): `primary` 40 | 44; `secondary` 40 | 32; `ghost` 40 | 32. NOTE: primary 44 is the login button: it is `width: 100%` and 44 high. An undrawn size draws 40. Element: `<button>` by default; a router `Link` when `to` is given; an `<a href>` when `href` is given; `as` = `"button" | "link" | "a"` forces it. `stretch` adds `flex: 1 1 0`. `icon` 16px stroke 2 (white on primary, else ink). `busy`/`disabled` stop the action and dim it (`aria-busy` for busy). `style` merges last.

```jsx
<WButton variant="primary" size={40} icon="check" to="/jobs/141">{t("w.job.open")}</WButton>
<WButton variant="ghost" size={32} onClick={toggle}>{t("w.job.showRemoved")}</WButton>
```

- `WIconButton({ variant = "edit28", icon = "pencil", label, disabled = false, onClick, ...rest })`: the 28px pencil on a light surface; `label` REQUIRED (`aria-label`). Icon 14px.
- `WBackLink({ to, state, children })`: router `Link`, 14px muted, 16px chevron-left.
- `WPersonChip({ name })`: `Avatar` 28 + the name (text takes size/colour from the parent: 14px ink in a cell, 13px muted on a board card).
- `WBrandMark({ size = 32, label, children })`: the teal mic square and the word. `size` NUMBER: 32 (dark top nav, white word), 36 (auth hero, `--ink-display` word), 28 (passport, ink word). `label` the word (pass `t("brand.name")`); `children` drawn after the word in the same row.

### 5.2 Page frame (all in `w/WPage.jsx`)

- `WPageHead({ title, number, subtitle, back, badges, actions, titleId })`: the `<h1>` (24/32/600, margin 0). `number` is drawn muted before the title then a space ("141 Sharma ji"). `subtitle` the 14px muted line. `back = { to, state, label }` draws `WBackLink` above the title. `badges`: nodes beside the title in a wrapping row. `actions`: nodes in the actions row (the row is ALWAYS drawn, empty when none, as on every artboard).
- `WColumns({ children })` the wrapping two-column flex row (gap 16, wraps below about 1000px); `WMain({ children })` the wide column (`flex: 999 1 560px`, gap 16); `WSide({ label, children })` the side `<aside>` (`flex: 1 1 352px`, `aria-label` = `label`). Put the voice panel FIRST in `WSide`.

### 5.3 Cards and stats

- `WCard({ pad = "20px", gap = "14px", narrow = false, overflowVisible = false, as = "div", style, children, ...rest })`: white bordered card. Drawn pairs (pad/gap): `20/14`, `20/10`, `20/8`, `20/6`, `20/4`, `16/14`; `narrow` (max-width 760px): `18/12`, `16/14`; `overflowVisible` only with `20/14` and not narrow. The numbers are parsed from the strings (`"20px"` or `"20"` both work). Another pair `console.error`s in DEV and draws 20/14. `as`: `"div" | "section" | "article"`. `data-card="<pad>/<gap>"`.
- `WCardHead({ title, subtitle, action, titleId })`: 16px title, optional 14px muted subtitle, optional trailing node (`action`); wraps when narrow.
- `WStatGroup({ children })` bordered wrapping strip; `WStatDivider()` the dashed rule between tiles (put one between each two tiles); `WStatTile({ label, value, sub, icon, tone = "primary", to, small = false })` (14px muted label with a 28px tone chip holding `icon`; value 28/34 tabular; `small` draws the value in a 20px span for words and dates; `sub` the 13px hint; `to` makes the tile a router `Link`); `WMiniStat({ label, value })` 13px label over a 22px figure.
- `WBadge({ tone = "neutral", icon, children })`: 24px badge, 13/600, icon 14px; `WBadgeGroup({ children })` badges side by side (gap 4, wraps).

### 5.4 Tables (all in `w/WTable.jsx`)

`WTableFrame({ children, ...rest })` the rounded frame that scrolls sideways; inside it `WTable({ minWidth, label, children })` with `minWidth` a NUMBER from `300 | 420 | 480 | 560 | 640 | 720 | 760 | 900` (others `console.error` and draw 720); `label` is the table's `aria-label`. `WTHead({ children })` the grey `<thead>` with its one `<tr>`, children are `WTh({ align = "left", children })` cells (`scope="col"`, `"right"` for money). Body: your own `<tbody>` and `<tr>`, cells `WTd({ align = "left", highlight = false, colSpan, children })` (36px plus 6px padding, so rows are 49px with the rule; `highlight` tints it `--primary-soft`: pass it on every cell of the saved or selected row). `WGroupRow({ colSpan, children })`: a full-width grey day row ("Today · Sat, Nov 28") inside your `<tbody>`. NOTE: `WTable` renders `<table>` only: you write `<tbody>`/`<tr>` yourself, and a clickable row is a `<tr>` with a link inside a cell.

### 5.5 Filters and fields (all in `w/WFilters.jsx`)

- `WToolbar({ children })` the wrapping row above a table (pills left, search right); `WPillRow({ children })` the 4px-gap pill row.
- `WFilterPill({ active = false, count, onClick, children, ...rest })`: a `<button aria-pressed>` with an optional count chip (drawn when `count` is not null/undefined; `0` is drawn).
- `WSegmented({ items, value, onChange, label, variant = "view" })`: `items = [{ value, label, icon? }]`; a `role="group"` tray named by `label`; `onChange(item.value)` also fires on the pressed one. `variant`: `"view"` (inline tray, icon 16px, 500 weight: Table / Board) | `"fill"` (full-width equal text buttons, 600 weight: the language switch).
- `WSearchField({ value, onChange, label, placeholder, inputRef, ...inputProps })`: `<label class="kk-field">` with the search icon, a hidden `label` and `<input type="search">`; NOTE: `onChange(nextText)` gets the TEXT, not an event. `placeholder` defaults to `label`.
- `WMonthSelect({ value, onChange, options, label })`: `options = [{ value, label }]` newest first (NOTE: `Hisaab.months` is OLDEST first; reverse it); native `<select>`; `onChange(nextValue)` the value string.

### 5.6 Bars (`w/WBars.jsx`)

`WBarCell({ pct, value })`: an 8px teal track `pct` per cent wide (0 to 100, rounded, clamped) and `value` (ready-made text) in a 72px right slot. `WTwinBarChart({ months })`: `months = [{ key, label, earned, spent, earnedText, spentText }]` oldest first (6 on Hisaab); `earned`/`spent` are NUMBERS (rupees) for heights, `*Text` the labels over the bars (caller formats with `money()`); bar height = `twinBarHeight(value, maxEarned)`, both bars scaled by the biggest EARNED. `WLegend({ items })` `items = [{ label, color: "primary" | "orange" }]`. `twinBarHeight(value, maxEarned)` exported: `round(value / maxEarned * 180)` clamped 0 to 180 (NOTE: `derive.barHeight(value, max, full = 180)` is a second spelling of the same maths; either works).

### 5.7 Dark panel parts (`@/components/ts/w/dark/*`)

All on the always-dark card of the voice panel and the Ask panel.

- `PanelShell({ ring = false, label, children, ...rest })` a `<section aria-label={label}>` on `PANEL_GRADIENT` (padding 20, radius 16, gap 14); `ring` adds the 4px teal listening ring. `PanelHeader({ variant = "voice", mark, title, hint, hintTitle })`: `variant` `"voice"` (mark `mic`, title takes the row, hint "Silent here" with a `volume-2`) | `"ask"` (mark `message-circle`, title alone, no hint). `PanelMark({ icon = "mic" })`. `PanelMicRow({ children })` the row holding `MicButton52` and `DarkComposer`.
- `DarkButton({ variant = "primary", icon, to, state, href, busy = false, disabled = false, onClick, children, ...rest })`: `variant` `"primary"` (teal) | `"secondary"` (`--shell-overlay`). Both are `flex: 1 1 0` (two share a row, one fills it). `<Link>` with `to`, `<a>` with `href`, else `<button type="button">`. `icon` 16px white.
- `MicButton52({ label, disabled = false, onClick, ...rest })` the 52px teal mic (`label` = aria-label); `SendButton40({ label, disabled = false, onClick, ...rest })` the 40px send square.
- `DarkComposer({ value, onChange, onSubmit, placeholder, label, sendLabel, inputRef, busy = false })`: a controlled one-line composer. `onChange(nextText)` gets TEXT; `onSubmit(trimmedText)` on Enter (not Shift+Enter, not during IME composition) and on the send button, never with an empty text and never while `busy`; `label` the hidden field name, `sendLabel` the send button's aria-label; `busy` disables send but not typing.
- `ReplyCardShell({ gap = "12px", children, ...rest })` the black inset card (`"10px"` for the heard card); `ReplyIconChip({ tone = "neutral", icon })` the 36px round chip (`TONE_DARK`); `FactRows({ children })` + `FactRow({ label, children })` (92px muted label, white value); `JobChoiceList({ children })` + `JobChoiceRow({ title, subtitle, onClick, ...rest })` (a button with a chevron); `ContextChip({ label, note })` (`hash` + strong `label` + muted `note`); `Kbd({ children })` a `<kbd>`; `SuggestionList({ children })` + `SuggestionChip({ onClick, children, ...rest })` (coral dot pill, the Ask suggestions).


---

## 6. Layout: `frontend/src/layouts/`

### 6.1 Layout mode

```js
import { useIsWide, isWebNow, isDeskNow, WEB_QUERY, DESK_QUERY } from "@/layouts/useIsWide.js";
import { useLayoutMode } from "@/layouts/useLayoutMode.js";
```

- `WEB_QUERY = "(min-width: 1025px) and (hover: hover) and (pointer: fine)"`; `DESK_QUERY = "(hover: hover) and (pointer: fine)"`.
- `useIsWide()` returns true while the web design applies (desktop-class pointer AND a window wider than 1024px; follows resizes live via `useSyncExternalStore`). Tablets, phones and narrow desktop windows get the phone-width design. `useLayoutMode()` returns `"web"` or `"mobile"`.
- `isWebNow()` and `isDeskNow()` read the media right now (not hooks). `isDeskNow()` is "a desktop-class pointer at any width": replies are never spoken there (D3).
- NOTE: where `window.matchMedia` is missing (jsdom) everything is false: mode `"mobile"`, `isDeskNow()` false.
- NOTE: leaf pages do NOT call `useIsWide` to pick a design: the switch files in `features/<area>/` already did (section 7). A leaf is either a phone page (uses `MobileShell`) or a web page (uses `WebShell`).

### 6.2 MobileFrame

```js
import MobileFrame, { MOBILE_COLUMN, MOBILE_COLUMN_MAX, useFillsViewport } from "@/layouts/MobileFrame.jsx";
```

`MobileFrame({ bare = false, children })`: a 390px column (`MOBILE_COLUMN = 390`, `maxWidth: 100%`, 1px ring `0 0 0 1px var(--line)`) centred on `var(--surface-page)`, or the whole width when the viewport is `MOBILE_COLUMN_MAX = 480`px wide or narrower (D1: no ring, no backdrop colour; `data-frame="fill"` vs `"column"`). `bare` (the public passport page only): the fill case keeps a `--surface-page` background and the light content grows with the document. `useFillsViewport()` is true at 480px or narrower (false in jsdom). Only MobileShell and the passport page use it.

### 6.3 MobileShell

```js
import MobileShell, { useColumnHost } from "@/layouts/MobileShell.jsx";
```

`MobileShell({ header = "app", body, footer = null, overlay = null, bodyRef, onSubmit, children })`:

- `header`: `"app"` (signed-in: name, the Hisaab or My work pill, the account avatar button and menu, the trade or shop line; also mounts the lazy `VoiceOverlay`) | `"brand"` (`BrandHeader` of the start pages; NO voice overlay).
- `body` (REQUIRED): `{ padding, gap }` verbatim from the artboard, written to the scrolling body `<main>` (flex column, `flex: 1; min-height: 0`, `className="kk-scroll"`). Values by page type (the placeholders already carry them; keep them):

| Page type | `body` |
|---|---|
| Most signed-in pages (Jobs, Job, Pending, My work, tile list) | `{ padding: "20px", gap: "12px" }` |
| Manager Home, Ask | `{ padding: "20px", gap: "14px" }` |
| Hisaab (both) | `{ padding: "20px 20px 28px", gap: "14px" }` |
| Start pages (login, otp, sign-up steps, language) | `{ padding: "28px 24px", gap: "20px" }` (other drawn values: `"24px 24px"`/`"18px"`, `"20px 24px"`/`"14px"` where the artboard says so) |

  Home (`MobileHome`) is `20px`/`14px`, `MobileTileList` `20px`/`12px` (as the placeholders carry them).
- `footer`: the pinned footer INSIDE the white sheet, under the scrolling body and outside the scroll (`<VoiceDock .../>`, or a chat composer).
- `overlay`: a node rendered inside the column after the voice overlay (a page's own bottom sheet or dialog; sheets must use `useColumnHost()` so they stay inside the 390px column).
- `bodyRef`: ref to the body element (scroll to top, measure). `onSubmit(event)`: when given, the body is a `<form noValidate>` and Enter submits (default is prevented for you); otherwise it is `<main>`.
- Header data is computed inside from `useSession().me`, `useTrade()` and `useSections()`: the page passes nothing. Name = `me.user.name` (Latin in both languages). Pill: technician -> `shield-check` "My work" -> `/my-work`; solo and manager -> `chart-column` "Hisaab" -> `/hisaab`; drawn only when that section exists; on its own page it is a `<button aria-current="page">` instead of a link. Sub line: team -> shop name with `car` (technician) or `store` (manager); solo -> trade label with `zap`/`car`/`wrench`, falling back to the shop name with `store` until the trade is known.
- Layout: dark column `100dvh` (`position: relative; overflow: hidden`, `fontFamily: FONT`), header, white sheet with `border-radius: 16px 16px 0 0` holding body then footer.
- `export { useColumnHost }` is also re-exported from here. `useColumnHost()` returns the phone column element (or the web root element inside `WebShell`), null outside a shell. It is the same context as `ColumnHostContext` of `@/components/ts/m/MSheet.jsx` (`@/layouts/columnHost.js` re-exports both). NOTE: three import paths for one thing (`@/layouts/MobileShell.jsx`, `@/layouts/columnHost.js`, `@/components/ts/m/MSheet.jsx`); use `@/layouts/columnHost.js`.

### 6.4 WebShell

```js
import WebShell from "@/layouts/WebShell.jsx";
```

`WebShell({ children, overlay = null })`: dark page root (`min-height: 100vh`, `position: relative`), the header (brand mark and word, `<nav aria-label=t("shell.main")>` of the sections with `nav: true`, the `hi`/`EN` language switch, the account pill that opens `WebAccountMenu`), the white sheet `<main>` (`margin: 0 12px 12px`, radius 16, `padding: 24px`, flex column, `gap: 20px`) that holds `children`, the lazy `MicPermissionDialog`, and `overlay`. The whole document scrolls; nothing is sticky. It provides its root element as the column host (`useColumnHost()`), so `Modal host={useColumnHost()}` portals into it. NOTE: WebShell has no `header`, `body` or `footer` props: the page is `children` and fills the sheet (`WPageHead` then `WColumns`).

### 6.5 Quiet, Unreachable, useIdentity

```js
import Quiet from "@/layouts/Quiet.jsx";
import Unreachable from "@/layouts/Unreachable.jsx";
import { useIdentity, tradeIcon } from "@/layouts/useIdentity.js";
```

- `Quiet()`: `<div aria-busy="true" style={{ height: "100dvh", background: "var(--shell)" }} />`: the dark page shown while the session or a lazy page loads.
- `Unreachable()`: shown by route guards while the kept session cannot be checked (`useSession().status === "unreachable"`): in a phone shell (`header="brand"`) an `MErrorLine icon="wifi-off"` with `t("shell.unreachable")` and an `MButton secondary 56` Retry; on the web a small white card with the same two parts. Not for pages to use.
- `useIdentity()` returns `{ name, role, solo, sub: { icon, text }, roleLine, phone, teamCode }`: `name` = `me.user.name` ("" before login); `role` = `"manager" | "technician" | "solo" | null`; `solo` boolean; `sub` the header sub line (`icon` an icon name); `roleLine` = shop name, or for a solo worker `t("shell.worksAlone", { trade })`; `phone` = `"+91 90000 00001"` or `null` when not remembered; `teamCode` = `me.shop.team_code` for a manager, else `null`. `tradeIcon(label)` maps `{en}` (or a string) `"Electrician"` -> `zap`, `"Vehicle technician"` -> `car`, else `wrench`.

### 6.6 How a leaf page plugs in

A phone leaf renders `<MobileShell>` with a `body`, the voice dock as `footer`, and its content as children. A web leaf renders `<WebShell>` with `WPageHead` and `WColumns > (WMain, WSide > VoicePanel)`.

Complete minimal PHONE page with a voice dock (this exact code, as written, was run under vitest against the mock API and passes biome; see section 12 for its test):

```jsx
import { MJobCard } from "@/components/ts/m/MJobCard.jsx";
import { PageTitle22 } from "@/components/ts/m/MTitles.jsx";
import { useJobs } from "@/data/queries.js";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "12px" };

/** /jobs for a solo worker (imran-jobs). */
export default function MobileSoloJobs() {
  const t = useT();
  const { data } = useJobs();
  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" hint={t("voice.hint.jobs")} />}>
      <PageTitle22>{t("nav.jobs")}</PageTitle22>
      {(data?.jobs ?? []).map((job) => (
        <MJobCard key={job.id} job={job} />
      ))}
    </MobileShell>
  );
}
```

Complete minimal WEB page with a voice panel (also run, passing, biome-clean):

```jsx
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useJobs } from "@/data/queries.js";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";

/** /jobs for a solo worker on the web (web-imran-jobs). */
export default function WebSoloJobs() {
  const t = useT();
  const { data } = useJobs();
  return (
    <WebShell>
      <WPageHead
        title={t("nav.jobs")}
        actions={<WButton variant="secondary">{t("action.retry")}</WButton>}
      />
      <WColumns>
        <WMain>
          <WTableFrame>
            <WTable minWidth={720} label={t("nav.jobs")}>
              <WTHead>
                <WTh>Job</WTh>
              </WTHead>
              <tbody>
                {(data?.jobs ?? []).map((job) => (
                  <tr key={job.id}>
                    <WTd>{job.customer}</WTd>
                  </tr>
                ))}
              </tbody>
            </WTable>
          </WTableFrame>
        </WMain>
        <WSide>
          <VoicePanel screen="jobs" />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
```

NOTE: the examples are shaped to compile and run, not to match an artboard; real pages start from the artboard JSX. `"Job"` as a column header is shown only to be short: it must come from a strings key.

Rules for both:
- NOTE: `VoiceDock` shows the hint `voice.hint.jobs` ("Say: whose job, what you did, how much") by default WHATEVER the `screen`. A job page must pass `hint={t("voice.hint.job")}`, Home `voice.hint.home`, the late list `voice.hint.late`, pending `voice.hint.pending`, a customer `t("voice.hint.customer", { name })`.
- A page with no dock or panel (Hisaab, Ask, My work in the placeholders) just omits `footer` / `WSide`. The voice loop ends itself when the last dock or panel leaves the screen.
- The dock and the panel tell the loop what a sentence is about: `screen` is one of `"jobs" | "job" | "home" | "summary" | "mywork"` (SayRequest.screen) and `jobId` the job number on a job page (`Number(useParams().id)`).
- Sheets and dialogs of a page: put them in `overlay` (phone) and give `MBottomSheet`/`Modal` the host through `useColumnHost()` (MBottomSheet does it for you).
- The passport (`/p/:token`) uses neither shell: phone `MobileFrame bare`, web a plain `<main>` painted with `--surface-page`.
- The sign-in pages use `<MobileShell header="brand" body={...}>` on the phone; the web start pages paint their own dark page (see the web placeholders: `minHeight: 100vh`, `background: var(--shell)`).

---

## 7. Routing

### 7.1 The route table as built (`frontend/src/routes.jsx`)

`<AppRoutes wrap={Wrapper}>` (App passes `VoiceProvider`) is one `<Suspense fallback={<Quiet />}>` around `<Routes>`. Switch files keep the old module paths and pick the leaf with `useIsWide()`; leaves are `React.lazy` (D8), so unit tests import the leaf directly and routes tests await the lazy page (`findBy...`).

Guards: `StartOnly` (signed-out only; with `needsLang` also sends to `/language` when no language is chosen; a signed-in person with a language goes to the remembered `from` or the landing page), `SignedIn` (needs a chosen language, else `/language`; signed out goes to `/login` carrying router state `{ from: pathname + search }`; wraps the outlet in `wrap`), `Section name` (only when `useSections()` has that key, else `<Navigate to="/jobs" replace>`), `JobRoute` (the id must be a positive whole number, else `/jobs`), `Home` (`/` and `*`: loading -> `Quiet`, unreachable -> `Unreachable`, no language -> `/language`, signed in -> `landingFor(me)`, else `/login`).

| Address | Guard | Switch file (`features/…`) | Mobile leaf (owner) | Web leaf (owner) |
|---|---|---|---|---|
| `/p/:token` | none (public: no shell, no voice, no wrap) | `mywork/PassportPage.jsx` | `mywork/mobile/MobilePassport.jsx` (U4) | `mywork/web/WebPassport.jsx` (U6) |
| `/language` | `StartOnly` | `start/LanguagePage.jsx` | `start/mobile/MobileLanguage.jsx` (U1) | `start/web/WebLanguage.jsx` (U6) |
| `/login` | `StartOnly needsLang` | `start/LoginPage.jsx` | `start/mobile/MobileLogin.jsx` (U1) | `start/web/WebLogin.jsx` (U6) |
| `/login/otp` | `StartOnly needsLang` | `start/OtpPage.jsx` | `start/mobile/MobileOtp.jsx` (U1) | none: web redirects to `/login` (state kept) in the switch |
| `/signup` | `StartOnly needsLang` | `start/SignupPage.jsx` | `start/mobile/MobileSignupName.jsx` (U1) | `start/web/WebSignup.jsx` with `step={1}` (U6) |
| `/signup/otp` | `StartOnly needsLang` | `start/SignupOtpPage.jsx` | `start/mobile/MobileSignupOtp.jsx` (U1) | `WebSignup.jsx` `step={2}` |
| `/signup/team` | `StartOnly needsLang` | `start/SignupTeamPage.jsx` | `start/mobile/MobileSignupKind.jsx` (U1) | `WebSignup.jsx` `step={3}` |
| `/jobs` | `SignedIn` | `jobs/JobsPage.jsx` | solo `jobs/mobile/MobileSoloJobs.jsx` (U3); team `jobs/mobile/MobileShopJobs.jsx` (U4) | solo `jobs/web/WebSoloJobs.jsx` (U8); team `jobs/web/WebShopJobs.jsx` (U9) |
| `/jobs/:id` | `SignedIn` + `JobRoute` | `job/JobPage.jsx` | solo `job/mobile/MobileSoloJob.jsx` (U3); team `job/mobile/MobileShopJob.jsx` (U4) | team `job/web/WebShopJob.jsx` (U9); solo `job/web/WebSoloJob.jsx` (U8, redirects to the customer page) |
| `/pending` | `SignedIn` + `Section pending` (solo with `money`, manager with `manager`) | `pending/PendingPage.jsx` | `pending/mobile/MobilePending.jsx` (U3) | none: web redirects to `/home` (manager) or `/jobs?filter=pending` |
| `/home` | `Section home` (manager with `manager`) | `home/HomePage.jsx` | `home/mobile/MobileHome.jsx` (U5) | `home/web/WebHome.jsx` (U10) |
| `/home/:tile` (`open`, `late`, `parts`, `awaiting`) | `Section home` | `home/TilePage.jsx` | `home/mobile/MobileTileList.jsx` (U5) | none: web redirects to `/jobs?view=table&filter=<open, late or waiting_parts>`; `awaiting` to `/home`; an unknown tile to `/home` |
| `/hisaab` | `Section hisaab` (solo or manager with `hisaab`) | `hisaab/HisaabPage.jsx` | `hisaab/mobile/MobileHisaab.jsx` (U5) | `hisaab/web/WebHisaab.jsx` (U11) |
| `/ask` | `Section ask` (solo or manager with `chat`) | `ask/AskPage.jsx` | `ask/mobile/MobileAsk.jsx` (U5) | `ask/web/WebAsk.jsx` (U11) |
| `/customers/:id` | `Section customers` (solo) | `customer/CustomerPage.jsx` | none: loads the customer and redirects to `/jobs/<?job or newest job>` (in the switch) | `customer/web/WebCustomer.jsx` (U8) |
| `/my-work` | `Section mywork` (feature `my_work`) | `mywork/MyWorkPage.jsx` | `mywork/mobile/MobileMyWork.jsx` (U4) | `mywork/web/WebMyWork.jsx` (U6) |
| `/summary` | `SignedIn` | `summary/SummaryPage.jsx` | redirect only: manager -> `/home`, solo with hisaab -> `/hisaab`, else `/jobs` | same |
| `/dev/kit` | DEV only, no guard | `components/ts/gallery/KitGallery.jsx` | (gallery) | (gallery) |
| `/dev/*` | DEV only, no guard | `dev/DevRoutes.jsx`: `/dev/replies` (RepliesGallery, U2), `/dev/voice-states` (StatesGallery, U7), `/dev/dock` (DockPreview) | | |
| `*`, `/` | `Home` | (in `routes.jsx`) | | |

Other leaf-adjacent files owned by units: `features/money/web/PendingMoneyCard.jsx` (U8, used by U11's solo Hisaab side column; props: none), `features/team/web/TeamTodayCard.jsx` (U10, used by U9's Late view; props: none). Unit ownership (ARCHITECTURE 8.3): U1 mobile-start, U2 mobile-voice, U3 mobile-solo, U4 mobile-shop, U5 mobile-manager-money, U6 web-start-mywork, U7 web-voice, U8 web-solo, U9 web-shop, U10 web-home, U11 web-money.

NOTE: a section page that a person does not have (a technician on `/hisaab`) redirects to `/jobs`; hiding is the app's job (the API would answer some of these).

### 7.2 Search params and router state in use

- `?view=table|board` and `?filter=<id>` on `/jobs` (web): shop filter ids are `open`, `new`, `in_progress`, `waiting_parts`, `late`, `completed_today` (the `shopTabs` ids); solo filter ids are `all`, `pending`, `week` (the `soloFilters` ids). Written today by `TilePage` (`/jobs?view=table&filter=late`) and `PendingPage` (`/jobs?filter=pending`).
- `?job=<id>` on `/customers/:id` (a job selected on the web page; on the phone the switch redirects to `/jobs/<job>`).
- Planned by the architecture, to be read and written by the unit that owns the page: `?q=<text>` (table search), `?tab=`, `?month=YYYY-MM` on `/hisaab` (web). Read with `useSearchParams()` from `react-router-dom`; Back must restore them, so write them with `setSearchParams(..., { replace: true })` only for typing.
- Router state: `{ from: "<pathname+search>" }` on `/login` after a guarded redirect (`afterLogin(state, fallback)` in `features/start/logic.js` reads it, accepts only `/x` paths); `{ decide: <updateId>, from: "home" }` on `/jobs/:id` (a manager's "No" on Home opens the reason sheet; U4 reads it, U5 writes it).

### 7.3 Sections: `@/session/sections.js`

```js
import { sectionsFor, landingFor, sectionAt, useSections } from "@/session/sections.js";
```

- `sectionsFor(me)` (pure): the sections a person has, in nav order, items `{ key, to, label, icon, nav }` (`label` a strings key or null, `nav`: shown in the web top nav). Keys and rules: `home` (`/home`, `nav.home`, `store`; manager with feature `manager`), `jobs` (`/jobs`, `nav.jobs` solo or `nav.jobCards` team, `list`; everyone), `hisaab` (`/hisaab`, `nav.hisaab`, `chart-column`; solo or manager with `hisaab`), `ask` (`/ask`, `nav.ask`, `message-circle`; solo or manager with `chat`), `mywork` (`/my-work`, `nav.mywork`, `shield-check`; feature `my_work`; `nav: false` for a manager, who reaches it from the account menu), `pending` (`/pending`, label/icon null, `nav: false`; solo with `money` or manager with `manager`), `customers` (`/customers`, null, `nav: false`; solo shops). With no `me`: only `jobs`. Nav results: solo = Jobs, Hisaab, Ask, My work; manager = Home, Job cards, Hisaab, Ask; technician = Job cards, My work.
- `landingFor(me)` returns `"/home"` for a manager with the home section, else `"/jobs"`.
- `sectionAt(pathname)` returns the key an address belongs to (`/customers…` belongs to `jobs`) or null.
- `useSections()` is `sectionsFor(useSession().me)` memoised.

### 7.4 Placeholders: how they look now and what the owner replaces

Every leaf listed in 7.1 exists on disk as a placeholder written by F2/F4. A placeholder is a complete working page that draws its real shell and voice surface and one line `<p data-placeholder="<Name>"><Name></p>`. Example (the phone one):

```jsx
// Placeholder written by F2. U5 replaces this whole file (meena-home).
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "14px" };

/** Placeholder of MobileHome. */
export default function MobileHome() {
  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="home" />}>
      <p data-placeholder="MobileHome">MobileHome</p>
    </MobileShell>
  );
}
```

and the web one: `<WebShell><WColumns><WMain><p data-placeholder="WebHome">WebHome</p></WMain><WSide><VoicePanel screen="home" /></WSide></WColumns></WebShell>`.

The owner REPLACES THE WHOLE FILE at the same path, keeping: the default export (same component name), the shell (`MobileShell` or `WebShell`), the `body` values for that page kind, and the voice surface and its props. Voice props the placeholders carry (keep them unless the artboard says otherwise): `MobileHome`, `MobileTileList` `screen="home"`; `MobileSoloJob`, `MobileShopJob` `screen="job" jobId={Number(id)}`; `MobileSoloJobs`, `MobileShopJobs`, `MobilePending` `screen="jobs"`; `MobileAsk`, `MobileHisaab`, `MobileMyWork`: no dock. Web: `WebHome` `screen="home"`; `WebShopJob` `screen="job" jobId={Number(id)}`; `WebCustomer` `screen="job"` (no `jobId`); `WebSoloJobs`, `WebShopJobs` `screen="jobs"`; `WebSoloJob`, `WebMyWork`, `WebAsk`, `WebHisaab`: only `<WebShell>` and the line, no panel (add the panel/Ask panel as the artboard draws it). Passport leaves have no shell (`MobilePassport` is `<MobileFrame bare>`; `WebPassport` a bare `<main>` page) and `WebLogin`, `WebLanguage`, `WebSignup({ step })` are bare dark `<main>` pages. `PendingMoneyCard` and `TeamTodayCard` return `null` and take no props.

Voice surfaces owned by units (placeholders, section 11.6): `VoiceOverlay` (U2), `MicPermissionDialog`, `PanelBody`, `StatesGallery` (U7), `RepliesGallery` (U2).

---

## 8. Session and i18n

### 8.1 Session: `@/session/index.jsx`

```js
import { useSession } from "@/session/index.jsx";
```

`useSession()` returns `{ status, me, checking, retry, login, adopt, logout, setMode }`:
- `status`: `"loading"` (stored token being checked) | `"in"` | `"out"` | `"unreachable"` (the check cannot get an answer; the token is kept and the check repeats at 2 s, 4 s, 8 s, then every 10 s, and on `online` / tab visible / `retry()`).
- `me`: `null` unless signed in, else `Me` without `token`: `{ user: { id, name, name_hi, role, shop_name }, shop: { id, name, kind: "solo"|"team", team_code }, mode, features }`. `role` is `"manager" | "technician" | "solo"`. `features` is a list of `new_job, correct, manager, refresh, money, cost_request, hands_free, my_work, signup, hisaab, chat`.
- `login(mobile, otp)` (async; calls `api.login`, stores the token under `kk.token`, clears the query cache, returns `me`; rejects with `ApiError`). `adopt(loginResponse)` does the same from a response you already have (sign-up: `api.signupVerify` returns one). `logout()` (async; always signs out locally). `setMode(mode)` updates `me.mode` (the voice loop does). `retry()` / `checking` for the unreachable screen.
- Also exported: `SessionProvider`, `createQueryClient()` (2 s stale time, no retry on 4xx, one retry otherwise, refetch on focus; a `no_session` error from any query or mutation signs out), `onSessionLost`, `reportIfSessionLost`, `retryDelay`.
- NOTE: `useSession()` throws without a `SessionProvider`; in tests mock the module (section 12). The remembered mobile number is NOT in `me`: `readMobile()` from `@/lib/device.js`; call `rememberMobile(mobile)` after login or sign-up.

### 8.2 Language: `@/i18n/index.jsx`

```js
import { useLang, useT, pickLine, pickField, usePick, translate, LanguageProvider } from "@/i18n/index.jsx";
```

- `useLang()` returns `{ lang, chosen, setLang }`: `lang` is `"hi"` or `"en"` (falls back to `"hi"` for drawing when nothing is chosen), `chosen` false until the person picked, `setLang(code)` stores it in `kk.lang`. `LanguageProvider({ children, initial })`: `initial` (`"en"` | `"hi"`) forces the language (tests); also sets `document.documentElement.lang`.
- `useT()` returns `t(key, vars?)`; the plain function is `translate(lang, key, vars)`. Lookup: `STRINGS[lang][key]`, else the HINDI string, else the key itself (a missing key shows its own name). Interpolation: every `{name}` in the text (name is `\w+`, no dots) is replaced by `String(vars[name])` when `name in vars`; otherwise the `{name}` is left as written.
- NOTE: there is NO plural engine. English has two keys: `unit.job.one` "1 job" and `unit.job.many` "{n} jobs"; Hindi has the same two keys with "1 job" and "{n} job". Prefer `jobsCount(lang, n)` from `@/lib/format.js` (section 10), or `t(n === 1 ? "unit.job.one" : "unit.job.many", { n })`. Do not build plurals by string concatenation.
- Bilingual API data: a `Line` is `{ hi, en }`. `pickLine(lang, line)`: a pair gives its side (falls back `en` then `hi`), a plain string is returned as is, `null`/`undefined` gives `""`. Name fields come as `customer` + `customer_hi` (`vehicle`, `assignee`, `author`, `confirmed_by`, `decided_by`, `place`, `changed_by`, `name`/`name_hi`): `pickField(lang, record, "customer")` returns `record.customer_hi ?? record.customer` on Hindi and `record.customer` on English. `usePick()` returns `{ line(pair), field(record, "customer") }` bound to the screen language.
- NOTE: two conventions. The artboards keep PEOPLE's and customers' names in Latin script in both languages (the shells, `MJobCard`, `useIdentity` use `customer` / `name` directly), while `usePick().field` would give the Devanagari form on Hindi. Follow the Hindi artboard of your screen (`node $T/artboard.mjs texts <name>`): it prints which script each name uses. `job/meta.js` (`whoWhen`, `customerVehicle`, `stamp`) takes a `pick` and uses `pick.field` (the Hindi form when the API has one).

### 8.3 Where strings live and how keys merge

`src/strings/index.js` globs `./*.js` (not `index.js`, not `*.test.js`, NOT sub-folders) eagerly and merges every default export `{ hi: {...}, en: {...} }` into one table with `Object.assign` in file-name (alphabetical) order. Flat dotted keys. NOTE: a duplicate key does not fail: the file that sorts LAST silently wins in both languages. So never reuse a key that exists below (`grep` first), and keep to your unit's namespace.

Each unit owns ONE strings file named by ARCHITECTURE 7.2 (all in `frontend/src/strings/`, default export `{ hi, en }`):

| Unit | File | Namespace |
|---|---|---|
| U1 | `startMobile.js` | `m.start.*` |
| U2 | `voiceMobile.js` | `m.voice.*` (permission, listening, thinking, speaking, heard, earlier visits) |
| U3 | `soloMobile.js` | `m.solo.*` |
| U4 | `shopMobile.js` | `m.shop.*` |
| U5 | `managerMobile.js` | `m.home.*`, `m.hisaab.*`, `m.ask.*` |
| U6 | `startWeb.js` | `w.start.*`, `w.mywork.*`, `w.passport.*` |
| U7 | `voiceWeb.js` | `w.voice.*` |
| U8 | `soloWeb.js` | `w.solo.*`, `w.customer.*` |
| U9 | `shopWeb.js` | `w.shop.*`, `w.job.*`, `w.board.*` |
| U10 | `homeWeb.js` | `w.home.*`, `w.team.*` |
| U11 | `moneyWeb.js` | `w.hisaab.*`, `w.ask.*` |

Foundation files (read-only, below): `base.js`, `shell.js`, `errors.js`, `voice.js`, `reply.js`. Rules (ARCHITECTURE 7.2): a word used by two or more owners is in a foundation file; a missing shared word goes in YOUR file under your namespace and is reported, never added to a foundation file; values come from `node $T/artboard.mjs texts <name>` verbatim in both languages, including the deliberate mixed script of Hindi ("Login करें", "Parts का wait", "{n} job"); where the Hindi artboard keeps an English word, the `hi` value is that English word; text that IS data (names, transcripts, work lines, reply sentences, amounts, dates, counts, shop name, `today.line`) is never a string; text that looks like data but is UI (section titles with counts "Open jobs · {n}", column headers, hints, placeholders, empty states, suggestion chips) is. `aria-label`s left in English on the Hindi artboards ship in English in `hi`. A unit's file: 

```js
// src/strings/soloMobile.js
export default {
  hi: { "m.solo.empty": "..." },
  en: { "m.solo.empty": "..." },
};
```

### 8.4 Every key that already exists (do not duplicate)

Note `base.js` repeats nothing from the others. Hindi values keep the artboards' mixed script on purpose.


#### src/strings/base.js (94 keys)

| key | EN | HI |
|---|---|---|
| `brand.name` | KaamKosh | KaamKosh |
| `brand.tagline` | Manage work, remember work, prove work | काम संभालें, काम याद रखें, काम साबित करें |
| `action.ok` | OK | ठीक है |
| `action.undo` | Undo | हटाएँ |
| `action.yes` | Yes | हाँ |
| `action.no` | No | नहीं |
| `action.type` | Type | लिखें |
| `action.speak` | Speak | बोलिए |
| `action.retry` | Retry | फिर भेजें |
| `action.send` | Send | भेजें |
| `action.back` | Back | पीछे |
| `action.cancel` | Cancel | रहने दें |
| `action.close` | Close | बंद करें |
| `status.new` | New | नया |
| `status.in_progress` | In progress | काम चालू |
| `status.waiting_parts` | Waiting for parts | Parts का wait |
| `status.completed` | Completed | Complete |
| `status.late` | Late | Late |
| `status.repeat` | Repeat | दोबारा |
| `status.confirmed` | Confirmed | Confirm |
| `status.removed` | Removed | हटाया |
| `pay.paid` | Paid | मिले |
| `pay.pending` | Pending | बाक़ी |
| `pay.partial` | Part paid | कुछ मिले |
| `pay.received` | Received | मिले |
| `stamp.self` | Self recorded | खुद दर्ज |
| `stamp.employer` | Employer attested | मालिक की पुष्टि |
| `reason.customer_refused` | Customer said no | Customer ने मना किया |
| `reason.wrong_amount` | Amount is wrong | Amount ग़लत है |
| `reason.not_needed` | Not needed | ज़रूरत नहीं |
| `worktype.wiring` | Wiring | Wiring |
| `worktype.mcb_fuse` | MCB and fuse | MCB और fuse |
| `worktype.fan` | Fan | पंखा |
| `worktype.appliance` | Geyser | Geyser |
| `worktype.switch_socket` | Switch and socket | Switch और socket |
| `worktype.inverter_battery` | Inverter and battery | Inverter और battery |
| `worktype.lights` | Lights | बत्ती |
| `worktype.brakes` | Brakes | Brakes |
| `worktype.clutch_gears` | Clutch | Clutch |
| `worktype.battery_electrical` | Battery | Battery |
| `worktype.chain_tyres` | Chain and tyres | Chain और tyre |
| `worktype.engine_oil` | Service | Service |
| `worktype.body` | Body | Body |
| `worktype.other` | Other work | दूसरे काम |
| `trade.vehicle` | Vehicle technician | गाड़ी mechanic |
| `trade.electrician` | Electrician | इलेक्ट्रीशियन |
| `trade.general` | Other work | दूसरा काम |
| `unit.job.one` | 1 job | 1 job |
| `unit.job.many` | {n} jobs | {n} job |
| `unit.perJob` | per job | प्रति job |
| `date.today` | Today | आज |
| `date.yesterday` | Yesterday | कल |
| `date.tomorrow` | Tomorrow | कल |
| `date.weekday.sun` | Sunday | रविवार |
| `date.weekday.mon` | Monday | सोमवार |
| `date.weekday.tue` | Tuesday | मंगलवार |
| `date.weekday.wed` | Wednesday | बुधवार |
| `date.weekday.thu` | Thursday | गुरुवार |
| `date.weekday.fri` | Friday | शुक्रवार |
| `date.weekday.sat` | Saturday | शनिवार |
| `date.weekdayShort.sun` | Sun | रवि |
| `date.weekdayShort.mon` | Mon | सोम |
| `date.weekdayShort.tue` | Tue | मंगल |
| `date.weekdayShort.wed` | Wed | बुध |
| `date.weekdayShort.thu` | Thu | गुरु |
| `date.weekdayShort.fri` | Fri | शुक्र |
| `date.weekdayShort.sat` | Sat | शनि |
| `date.month.1` | January | जनवरी |
| `date.month.2` | February | फ़रवरी |
| `date.month.3` | March | मार्च |
| `date.month.4` | April | अप्रैल |
| `date.month.5` | May | मई |
| `date.month.6` | June | जून |
| `date.month.7` | July | जुलाई |
| `date.month.8` | August | अगस्त |
| `date.month.9` | September | सितंबर |
| `date.month.10` | October | अक्टूबर |
| `date.month.11` | November | नवंबर |
| `date.month.12` | December | दिसंबर |
| `date.monthShort.1` | Jan | जन |
| `date.monthShort.2` | Feb | फ़र |
| `date.monthShort.3` | Mar | मार्च |
| `date.monthShort.4` | Apr | अप्रैल |
| `date.monthShort.5` | May | मई |
| `date.monthShort.6` | Jun | जून |
| `date.monthShort.7` | Jul | जुलाई |
| `date.monthShort.8` | Aug | अगस्त |
| `date.monthShort.9` | Sep | सितं |
| `date.monthShort.10` | Oct | अक्टू |
| `date.monthShort.11` | Nov | नवं |
| `date.monthShort.12` | Dec | दिसं |
| `err.network` | No network | Network नहीं है |
| `err.tryAgain` | Please try again. | फिर से कोशिश करें। |
| `err.notLoaded` | Could not load this. | लोड नहीं हो पाया। |

#### src/strings/shell.js (20 keys)

| key | EN | HI |
|---|---|---|
| `nav.home` | Home | Home |
| `nav.jobs` | Jobs | काम |
| `nav.jobCards` | Job cards | Job card |
| `nav.hisaab` | Hisaab | हिसाब |
| `nav.ask` | Ask | पूछिए |
| `nav.mywork` | My work | मेरा काम |
| `shell.main` | Main | मुख्य |
| `shell.accountMenu` | Account menu | Account menu |
| `shell.language` | Language | भाषा |
| `shell.mywork` | My work | मेरा काम |
| `shell.logout` | Log out | Logout करें |
| `shell.worksAlone` | {trade} · works alone | {trade} · अकेले |
| `shell.teamCode` | Team code | Team code |
| `shell.unreachable` | Cannot reach the server. | सर्वर से बात नहीं हो पा रही। |
| `shell.close` | Close | बंद करें |
| `lang.hi` | हिं | हिं |
| `lang.en` | EN | EN |
| `lang.hi.name` | हिंदी | हिंदी |
| `lang.en.name` | English | English |
| `lang.choose` | Choose language | भाषा चुनिए |

#### src/strings/errors.js (11 keys)

| key | EN | HI |
|---|---|---|
| `start.login` | Log in | Login करें |
| `start.taken` | This number already has an account. Log in. | इस नंबर का खाता पहले से है, लॉग इन कीजिए। |
| `start.otpExpired` | This OTP has expired. Start again. | यह OTP पुराना हो गया। दोबारा शुरू कीजिए। |
| `start.startAgain` | Start again | दोबारा शुरू करें |
| `start.wrongOtp` | Wrong OTP. Please try again. | OTP ग़लत है, फिर से डालें। |
| `start.slowDown` | Wait a minute and try again. | एक मिनट रुककर फिर कोशिश कीजिए। |
| `start.slowDownMinutes` | Wait {n} minutes and try again. | {n} मिनट रुककर फिर कोशिश कीजिए। |
| `start.wrongTeamCode` | No team has this code. Check it again. | यह टीम कोड नहीं मिला, दोबारा देखिए। |
| `start.badNumber` | This number will not work. Use another. | यह नंबर नहीं चलेगा, दूसरा डालिए। |
| `start.tryAgain` | Try again. | फिर कोशिश कीजिए। |
| `reply.network` | No network. | Network नहीं है। |

#### src/strings/voice.js (37 keys)

| key | EN | HI |
|---|---|---|
| `voice.hint.jobs` | Say: whose job, what you did, how much | बोलिए: किसका काम, क्या किया, कितने पैसे |
| `voice.hint.job` | Speak here, no name needed | यहाँ बोलिए, नाम ज़रूरी नहीं |
| `voice.hint.customer` | Say more for {name}, no name needed | {name} के लिए बोलिए, नाम ज़रूरी नहीं |
| `voice.hint.pending` | Or say: “Khanna ji ne 650 de diye” | या बोलिए: “Khanna ji ने 650 दे दिए” |
| `voice.hint.home` | Ask a count, or say “Sab theek hai” | गिनती पूछिए, या बोलिए “सब ठीक है” |
| `voice.hint.late` | Ask: “Kitne job late hain?” | पूछिए: “कितने job late हैं?” |
| `voice.dock.type` | Type | लिखें |
| `voice.dock.speak` | Speak | बोलिए |
| `voice.type.label` | Type one sentence | एक वाक्य लिखें |
| `voice.type.placeholder` | Whose job, what you did, how much | किसका काम, क्या किया, कितने पैसे |
| `voice.type.speakInstead` | Speak instead | बोलकर बताएँ |
| `voice.type.send` | Send | भेजें |
| `voice.type.noMic` | Mic won’t work here, please type. | Mic यहाँ नहीं चलेगा, लिखिए। |
| `voice.panel.aria` | Voice | आवाज़ |
| `voice.panel.title` | Speak or type | बोलिए या लिखिए |
| `voice.panel.silent` | Silent here | यहाँ आवाज़ बंद |
| `voice.panel.silentTitle` | Replies are shown, not spoken, on a wide screen | बड़ी screen पर जवाब दिखते हैं, बोले नहीं जाते |
| `voice.panel.speak` | Speak | बोलिए |
| `voice.panel.sentence` | Sentence | वाक्य |
| `voice.panel.placeholder` | Say or type: whose job, what you did, how much | बोलिए या लिखिए: किसका काम, क्या किया, कितने पैसे |
| `voice.panel.placeholder.home` | Ask a count, or say “Sab theek hai” | गिनती पूछिए, या बोलिए “सब ठीक है” |
| `voice.panel.send` | Send | भेजें |
| `voice.panel.noMic` | Mic won’t work here, please type. | Mic यहाँ नहीं चलेगा, लिखिए। |
| `voice.panel.noName` | · no name needed | · नाम ज़रूरी नहीं |
| `voice.kbd.space` | Space | Space |
| `voice.kbd.slash` | / | / |
| `voice.kbd.undo` | Ctrl Z | Ctrl Z |
| `voice.kbd.speakStop` | speak / stop | बोलें / रोकें |
| `voice.kbd.type` | type | लिखें |
| `voice.kbd.undoWord` | undo | हटाएँ |
| `voice.context.job` | Job {n} | Job {n} |
| `voice.notHeard` | No sound came. Bring the phone near your mouth and speak. | आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए। |
| `voice.notHeard.web` | No sound came. Bring the mic closer and speak. | आवाज़ नहीं आई, mic पास लाकर बोलिए। |
| `voice.slowDown` | Wait a minute and try again. | एक मिनट रुककर फिर कोशिश कीजिए। |
| `voice.slowDownMinutes` | Wait {n} minutes and try again. | {n} मिनट रुककर फिर कोशिश कीजिए। |
| `voice.tooLong` | That was too long. Say it shorter. | बात बहुत लंबी है, छोटी करके बोलिए। |
| `voice.notSaved` | This was not saved. | ये save नहीं हुआ। |

#### src/strings/reply.js (67 keys)

| key | EN | HI |
|---|---|---|
| `reply.title.network` | No network | Network नहीं है |
| `reply.title.not_heard` | No sound | आवाज़ नहीं आई |
| `reply.title.slow_down` | Wait | रुकिए |
| `reply.title.too_large` | Too long | बहुत लंबा |
| `reply.title.not_saved` | Not saved | Save नहीं हुआ |
| `reply.title.new_job` | Job {n} made | Job {n} बना |
| `reply.title.no_amount` | Saved, no amount | Save, amount नहीं |
| `reply.title.two_amounts` | Kept the first | पहला रखा |
| `reply.title.correction` | Amount changed | Amount बदला |
| `reply.title.saved` | Saved | Save हो गया |
| `reply.title.pending_answer` | Pending money · {amount} | पैसा बाक़ी · {amount} |
| `reply.title.matches` | {n} jobs found | {n} job मिले |
| `reply.title.count.late` | Late · {n} | Late · {n} |
| `reply.title.count.parts` | Parts wait · {n} | Parts का wait · {n} |
| `reply.title.count.parts.web` | Waiting for parts · {n} | Parts का wait · {n} |
| `reply.title.count.awaiting` | Awaiting OK · {n} | OK बाक़ी · {n} |
| `reply.title.count.open` | Open · {n} | खुले · {n} |
| `reply.title.answer` | Answer | जवाब |
| `reply.title.new_job_q` | New job? | नया job? |
| `reply.title.duplicate` | Already open | पहले से खुला |
| `reply.title.which_job` | Which job? | कौन सा job? |
| `reply.title.ask` | Ask | पूछिए |
| `reply.title.removed` | Removed | हटा दिया |
| `reply.title.confirmed` | Confirmed | Confirm हो गए |
| `reply.title.done` | Done | हो गया |
| `reply.title.manager_only` | Manager only | सिर्फ़ manager |
| `reply.title.job_closed` | Job closed | Job बंद |
| `reply.title.cant_undo` | Can’t undo | नहीं हटा |
| `reply.title.nothing_to_undo` | Nothing to remove | कुछ नहीं |
| `reply.title.not_yet` | Not yet | अभी नहीं |
| `reply.title.not_understood` | Didn’t understand | समझ नहीं आया |
| `reply.history.job` | Job {n} | Job {n} |
| `reply.fact.job` | Job | Job |
| `reply.fact.customer` | Customer | ग्राहक |
| `reply.fact.finding` | Finding | क्या मिला |
| `reply.fact.need` | Need | क्या चाहिए |
| `reply.fact.work` | Work | काम |
| `reply.fact.estimate` | Estimate | खर्चा |
| `reply.fact.amount` | Amount | Amount |
| `reply.fact.payment` | Payment | पेमेंट |
| `reply.fact.status` | Status | Status |
| `reply.fact.vehicle` | Vehicle | गाड़ी |
| `reply.fact.complaint` | Complaint | शिकायत |
| `reply.fact.with` | With | किसके पास |
| `reply.fact.due` | Due | कब तक |
| `reply.notAdded` | · not added to total | · कुल में नहीं जुड़ा |
| `reply.notAdded.web` | · not added | · नहीं जुड़ा |
| `reply.payWord.received` | received | मिले |
| `reply.payWord.pending` | pending | बाक़ी |
| `reply.payWord.partial` | part paid | कुछ मिले |
| `reply.estimateWord` | estimate | खर्चा |
| `reply.row.due` | due {date} | {date} तक |
| `reply.you` | you | आप |
| `reply.noCustomer` | No customer | बिना ग्राहक |
| `reply.network.kept` | Your recording is kept. Retry sends the same recording again. | आपकी recording रखी है। फिर भेजें दबाने पर वही recording दोबारा जाएगी। |
| `reply.network.short` | No network. Your recording is kept. | Network नहीं है। Recording रखी है। |
| `reply.seeAnswer` | See the answer | जवाब देखिए |
| `reply.action.undo` | Undo | हटाएँ |
| `reply.action.ok` | OK | ठीक है |
| `reply.action.ok.web` | OK | OK |
| `reply.action.yes` | Yes | हाँ |
| `reply.action.no` | No | नहीं |
| `reply.action.type` | Type | लिखें |
| `reply.action.speak` | Speak | बोलिए |
| `reply.action.retry` | Retry | फिर भेजें |
| `reply.action.openJob` | Open job {n} | Job {n} खोलें |
| `reply.action.openJob.plain` | Open job | Job खोलें |



---

## 9. Data

Screens import ONLY `@/api` (the seam) and the hooks of `@/data/`. Never `fetch`, never `@/api/live/*` or `@/api/mock/*` (except `@/api/mock/testkit.js` in tests).

### 9.1 The seam: `@/api` (`frontend/src/api/index.js`)

```js
import { api, ApiError, setToken, setAdapter, setMockDelay } from "@/api";
```

Every call returns a Promise and rejects with an `ApiError` (`error.status` HTTP status or 0, `error.code`, `error.retryAfter` seconds or null). Error codes and statuses: `bad_request` 400, `no_session` 401, `bad_login` 401, `not_allowed` 403 (a technician asks for accounts), `not_found` 404, `bad_team_code` 404, `in_progress` 409, `mobile_taken` 409, `too_large` 413, `slow_down` 429, `server_error` 500, `network` 0 (no answer). A `no_session` from any react-query query or mutation signs the app out by itself.

Saving calls (marked "once") carry a `client_id` made by the seam: one per action, kept for 2 minutes after a failure that may be retried (`network`, `in_progress`, `server_error`, `slow_down`) so a retry is the same action; after another action goes through, the same call is a new action. You never pass a `client_id` except `say` and `ask` (the voice loop keeps its own).

| Call | Arguments | Resolves to | once |
|---|---|---|---|
| `api.health()` | none | `Health` `{ mode, version, features }` (no session needed) | no |
| `api.login({ mobile, otp })` | ten-digit string, OTP string | `LoginResponse` = `Me & { token }` | no |
| `api.me({ timeoutMs } = {})` | optional timeout (live only) | `Me` | no |
| `api.logout()` | none | `null` | no |
| `api.jobs()` | none | `{ jobs: JobSummary[] }` in the order the API sends (`soloDays` re-sorts by `at`) | no |
| `api.job(id)` | job id (number) | `JobDetail` | no |
| `api.editJob(id, { field, value })` | `field`: `"customer" \| "vehicle" \| "complaint" \| "amount"`; `value` text, or an amount in whole rupees 1 to 999999999 (number or digit string) | `SayResponse` | yes |
| `api.say({ screen, source, text, audio, job_id, create, hold, in_cancel_window, client_id })` | see `SayRequest` | `SayResponse` | yes |
| `api.undo()` | none | `SayResponse` | yes |
| `api.summary()` | none | `ManagerSummary` (manager) or `SoloSummary` (solo); a technician is refused | no |
| `api.confirmAll()` | none | `SayResponse` (manager) | yes |
| `api.confirmJob(id)` | job id | `SayResponse` | yes |
| `api.markPaid(id)` | job id | `SayResponse` | yes |
| `api.decide(updateId, { decision, reason })` | `decision`: `"yes" \| "no"`; `reason`: `"customer_refused" \| "wrong_amount" \| "not_needed"` (send one with every `no`: the mock accepts none, the receipt has a `reason_needed` code) | `SayResponse` | yes |
| `api.myWork()` | none | `MyWork` | no |
| `api.passport(token)` | the passport token | `Passport` (public) | no |
| `api.hisaab({ month } = {})` | `month` `"YYYY-MM"`, default this India month; a future or malformed month is `bad_request`; a technician `not_allowed` | `Hisaab` | no |
| `api.chat()` | none | `{ messages: ChatMessage[] }` oldest first | no |
| `api.ask({ text, audio, client_id })` | a typed question or a recording | `AskResponse` | yes |
| `api.clearChat()` | none | `null` | no |
| `api.customer(id)` | customer id | `CustomerPage` | no |
| `api.mergeCustomer(id, { into })` | the customer to remove, the one to keep | `{ merged: true, into: number }` | no |
| `api.exportJobs()` | none | `{ filename, blob }` (CSV of the whole shop; hand to `saveBlob(filename, blob)` from `@/lib/download.js`) | no |
| `api.commitHeld(id)`, `api.cancelHeld(id)` | held id | `HeldResult` (NO screen calls these in this pass) | no |
| `api.signup({ mobile, name })` | | `{ otp: string }` (the pretend OTP) | no |
| `api.signupVerify({ mobile, otp, kind, team_code, trade })` | `kind` `"solo" \| "team"`; `team_code` only to join a team; `trade` `"vehicle" \| "electrician" \| "general"` not for a join. Blank values are left out. | `LoginResponse` | no |

Other exports: `setToken(token)` (the session provider does it), `setAdapter(fn)` (tests swap what answers; `null` restores), `setMockDelay(ms | [min, max])` (0 for none; the mock's default delay is 0 under vitest, 350 to 800 ms otherwise), `API_KIND` (`"live"` or `"mock"`), `apiKindOf(env)`.

NOTE: a SAVE answers with a `SayResponse` (card + receipt), not with the row. The page hands it to `useVoice().present(response)` (section 11), which shows the reply and refreshes the lists.

### 9.2 Shapes (verbatim from `@/api/types.js`; import one with `/** @type {import("@/api/types.js").JobSummary} */`)

The whole file is reproduced so nothing is paraphrased; the names asked for are `JobSummary`, `JobDetail`, `TimelineItem`, `ManagerSummary`/`SoloSummary` (with `SummaryBase`, `SoloMoney`), `Hisaab`, `ChatMessage`, `InsightResult`, `CustomerPage`, `MyWork`, `Passport`, `SayResponse`, the cards (`SavedCard`, `AnswerCard`, `QuestionCard`, `DoneCard`, `ErrorCard`, `Card`) and `Receipt`.

NOTE: surprises in the shapes. `JobSummary.work` is a `Line` (pair) while `customer`/`vehicle`/`assignee` are plain strings with `_hi` twins. `TimelineItem.decision` is `"yes" | "no" | null` (the adapter renames the API's pending/approved/sent_back), and `kind` is `"update" | "cost_request"` (the derive helper adds `"opened"` and `"confirmed"` entries). `payment` is `"received" | "pending" | "partial" | null` on a job but only `"received" | "pending" | null` on a timeline item. Paid or unpaid is ALWAYS read from `payment`, never from `due_amount > 0`. `Hisaab.months` is OLDEST first. `AnswerRow.title`/`subtitle` are plain text (not pairs). `SayResponse.reply` is a `Line` (pick the language), `transcript` a plain string.


```js
/**
 * @typedef {{ hi: string, en: string }} Line
 * A text in both languages. When no pair is known both sides hold the words as said.
 */

/**
 * @typedef {"bad_request" | "no_session" | "bad_login" | "not_allowed" | "not_found" | "bad_team_code" | "in_progress" | "mobile_taken" | "too_large" | "slow_down" | "server_error" | "network"} ErrorCode
 * `not_allowed` 403: a technician asks for the accounts. `bad_team_code` 404 and `mobile_taken`
 * 409: sign-up. `network`: the request never got an answer (status 0).
 */

/** @typedef {{ speech: "sarvam" | "none", nlu: "model" | "rules", limited: boolean }} Mode */

/**
 * @typedef {"new_job" | "correct" | "manager" | "refresh" | "money" | "cost_request" | "hands_free" | "my_work" | "signup" | "hisaab" | "chat"} Feature
 */

/**
 * @typedef {{ mode: Mode, version: string, features: Feature[] }} Health
 * `features`: the same list as Me.features, so the login screen knows whether to offer sign-up.
 */

/** @typedef {"new" | "in_progress" | "waiting_parts" | "completed"} JobStatus */
/** @typedef {"manager" | "technician" | "solo"} Role */

/**
 * @typedef {object} Me
 * @property {{ id: number, name: string, name_hi: string, role: Role, shop_name: string }} user
 *   `name_hi` equals `name` when the name has no Devanagari form.
 * @property {{ id: number, name: string, kind: "solo" | "team", team_code: string | null }} shop
 *   `team_code`: the code teammates type to join. Set only for a team's manager, null otherwise.
 * @property {Mode} mode
 * @property {Feature[]} features
 */

/** @typedef {{ mobile: string, otp: string }} LoginRequest */
/** @typedef {Me & { token: string }} LoginResponse */

/**
 * @typedef {object} JobSummary
 * @property {number} id
 * @property {number} number
 * @property {number | null} customer_id
 * @property {string | null} customer
 * @property {string | null} customer_hi same as `customer` when there is no Devanagari form
 * @property {string | null} vehicle
 * @property {string | null} vehicle_hi
 * @property {string | null} plate_last4
 * @property {JobStatus} status
 * @property {number} total whole rupees; estimates never count
 * @property {"received" | "pending" | "partial" | null} payment the mark to draw: read this, never
 *   `due_amount > 0` (the money columns of an older database are stale)
 * @property {number} paid
 * @property {number} advance
 * @property {number} due_amount
 * @property {string | null} visit_time "HH:MM", 24 hours
 * @property {string | null} due "YYYY-MM-DD", India calendar day
 * @property {boolean} is_repeat
 * @property {string | null} assignee
 * @property {string | null} assignee_hi
 * @property {boolean} overdue
 * @property {boolean} confirmed
 * @property {string | null} confirmed_by
 * @property {string | null} confirmed_by_hi
 * @property {string | null} confirmed_at ISO time
 * @property {string | null} completed_at ISO time
 * @property {Line | null} work the job's latest "what was done" line
 * @property {string} at ISO time of the latest activity (for day groups)
 */

/**
 * @typedef {object} TimelineItem
 * @property {number} id
 * @property {"update" | "cost_request"} kind a cost request waits for the manager's answer
 * @property {string} author
 * @property {string} author_hi
 * @property {string} at ISO time
 * @property {string} transcript the words as said or typed
 * @property {Line | null} text the sentence as shown, in both languages; null for a row with no
 *   sentence (a Paid tap: its amount and the Paid mark are all there is to draw)
 * @property {Line | null} [said] a parts cost row only: the sentence, when it was said and is not
 *   the API's own "Parts cost 180 rupees" line (set by the live adapter)
 * @property {string | null} diagnosis
 * @property {string | null} work_done
 * @property {string | null} needs
 * @property {Line | null} work the short line: work done or finding, then the need
 * @property {number | null} amount
 * @property {"charged" | "estimate" | "total" | "payment" | "cost" | null} amount_kind
 *   "cost": a parts cost row ("Parts cost 180 rupees"), not a second charge
 * @property {"received" | "pending" | null} payment
 * @property {JobStatus | null} status
 * @property {number | null} old_amount the amount before a correction (drawn struck through)
 * @property {string | null} changed_by who corrected it
 * @property {string | null} changed_by_hi
 * @property {"yes" | "no" | null} decision the manager's answer to a cost request; null while
 *   it waits (the API's "pending", "approved" and "sent_back", renamed by the adapter)
 * @property {"customer_refused" | "wrong_amount" | "not_needed" | null} reason
 * @property {string | null} decided_by
 * @property {string | null} decided_by_hi
 * @property {string | null} decided_at
 * @property {string | null} deleted_by
 * @property {string | null} deleted_by_hi
 * @property {string | null} deleted_at
 */

/**
 * @typedef {object} ChangeItem
 * @property {number} id
 * @property {number | null} update_id set when the changed field belongs to an update
 * @property {string} field "amount", "status", "payment", "customer", "vehicle" or "complaint"
 * @property {string | null} old_value
 * @property {string | null} new_value
 * @property {string} by
 * @property {string} by_hi
 * @property {string} at
 */

/**
 * @typedef {object} JobDetail
 * @property {JobSummary & { complaint: string | null, complaint_t: Line | null, place: string | null, place_hi: string | null, visit_number: number | null }} job
 *   `visit_number`: the nth visit of this vehicle; null with no vehicle
 * @property {{ prev_id: number | null, next_id: number | null }} neighbors by job number in the shop
 * @property {TimelineItem[]} timeline every update, newest first, removed ones included
 * @property {ChangeItem[]} changes newest first
 * @property {{ id: number, description: string, amount: number, minutes: number | null }[]} items
 * @property {{ id: number, number: number, at: string, work: string | null, amount: number }[]} earlier
 *   the vehicle's earlier jobs, at most five; `work` is plain text as said
 */

/**
 * @typedef {{ field: "customer" | "vehicle" | "complaint" | "amount", value: string | number }} JobEdit
 * An `amount` is whole rupees, 1 to 999999999, as a number or as digits.
 */

/**
 * @typedef {object} CustomerPage
 * @property {{ id: number, name: string, name_hi: string, place: string | null, place_hi: string | null, phone: string | null, since: string | null }} customer
 *   `since`: ISO time of the first job
 * @property {JobSummary[]} jobs in the shop's list order
 * @property {{ jobs: number, earned: number, paid: number, pending: number }} stats as sent: an older
 *   database's `paid` and `pending` are stale
 * @property {JobDetail | null} latest the first of `jobs`, in full; null with no jobs
 */

/**
 * @typedef {object} SavedCard
 * @property {"saved"} kind
 * @property {Line} title "सेव हो गया" / "Saved", or "नया जॉब बन गया" / "New job created"
 * @property {boolean} is_new the save made a new job
 * @property {JobSummary} job
 * @property {Line | null} line the box's text (work, or finding and need, or a new job's complaint)
 * @property {Line | null} note a line drawn apart from the box (amount not understood, two amounts)
 * @property {number | null} amount the amount this save carries (an estimate is here, not in job.total)
 * @property {"charged" | "estimate" | "total" | "payment" | null} amount_kind
 * @property {"received" | "pending" | "partial" | null} payment
 * @property {JobStatus | null} status the status this save set, if any
 * @property {number | null} old_amount the amount before a correction
 * @property {number} [parts_cost] a parts cost said in the sentence, saved as its own row
 * @property {{ field: string, value: string | number }[]} changes what changed. `amount`,
 *   `amount_kind`, `payment` and `status` above are read from here; a decision has `decision`
 *   and `reason` here and cannot be undone.
 * @property {boolean} can_undo
 */

/**
 * @typedef {object} AnswerRow
 * @property {string} title
 * @property {string} subtitle
 * @property {number | null} amount
 * @property {"received" | "pending" | "partial" | null} payment
 * @property {number | null} job_id
 * @property {JobSummary} [job] the full job, for rows drawn as job cards and for the Paid button
 * @property {string} [at] ISO time (history and pending rows)
 * @property {string} [author]
 * @property {string} [author_hi]
 * @property {"charged" | "estimate" | "total" | "payment" | "cost" | null} [amount_kind]
 * @property {JobStatus | null} [status]
 * @property {Line | null} [text] what was done
 */

/**
 * @typedef {object} AnswerCard
 * @property {"answer"} kind
 * @property {{ kind: "history" | "pending" | "matches", customer: string | null, customer_hi: string | null, vehicle: string | null, vehicle_hi: string | null, place: string | null, place_hi: string | null, count: number, total: number | null } | null} about
 *   "history": past work of a customer or vehicle. "pending": whose money is pending, with `total`.
 *   "matches": several jobs fit, rows are jobs. null: a plain list of jobs (a count).
 * @property {Line} [title] "2 जॉब मिले" / "2 jobs match" (matches only)
 * @property {Line} [line] "जॉब खोलकर बोलिए।" / "Open one and say it again." (matches only)
 * @property {AnswerRow[]} list
 */

/**
 * @typedef {object} Choice
 * @property {string} title
 * @property {Line} [title_t]
 * @property {string} subtitle
 * @property {string} text the sentence to send back with source "choice"
 * @property {number} [job_id] send it back as job_id
 * @property {boolean} [create] send it back as create: true
 * @property {JobSummary} [job] the job to draw as a card row
 */

/**
 * @typedef {object} QuestionCard
 * @property {"question"} kind
 * @property {string} [expires_at] ISO time: hands-free, the question is dropped after 60 s
 * @property {Line} [timeout_reply] what is said when it is dropped
 * @property {"jobs" | "yes_no"} form "jobs": tap one of the rows. "yes_no": the reply line is the
 *   question; choices[0] is what Yes sends, No only closes.
 * @property {Choice[]} choices
 */

/** @typedef {{ kind: "done", can_undo: boolean, count?: number, jobs?: JobSummary[] }} DoneCard */
/** @typedef {{ kind: "error", retry: boolean, doubt: boolean }} ErrorCard `doubt`: amber, not red */
/**
 * @typedef {SavedCard | AnswerCard | QuestionCard | DoneCard | ErrorCard} Card
 * The API's `open_chat` card (an accounts question) never reaches a screen: the live adapter
 * asks the chat and hands back its answer as `reply` with `card: null`. The receipt of that
 * reply keeps the "See the answer" action (`open_chat`).
 */

/**
 * @typedef {{ action: "undo", label: Line }
 *   | { action: "commit" | "cancel", label: Line, held_id: string }
 *   | { action: "say", label: Line, hint: Line }
 *   | { action: "choose", label: Line, text: string, job_id?: number, create?: boolean }
 *   | { action: "open_job", label: Line, job_id: number }
 *   | { action: "open_chat", label: Line, text: string }
 *   | { action: "retry" | "type" | "ask_manager" | "ok", label: Line }} NextAction
 */

/**
 * @typedef {object} Receipt What a reply did, in a form a screen can draw without reading words.
 * @property {"saved" | "held" | "answered" | "needs_input" | "done" | "failed"} status
 * @property {boolean | null} ok true worked, false failed, null waiting for a choice
 * @property {boolean} saved whether anything was written
 * @property {Line} what the reply
 * @property {{ field: string, label: Line, from: string | number | null, to: string | number }[]} changes
 * @property {{ type: "job" | "payment" | "items", id: number | null, label: Line }[]} created
 * @property {{ type: "job", id: number, label: Line }[]} updated
 * @property {{ type: "job" | "update", id: number | null, label: Line }[]} removed
 * @property {{ code: string, text: Line } | null} reason why it failed: `no_open_job`, `job_unclear`,
 *   `name_missing`, `not_understood`, `no_audio`, `no_network`, `no_mic`, `not_allowed`, `job_locked`,
 *   `undo_refused`, `nothing_to_undo`, `nothing_to_change`, `not_by_voice`, `not_available`,
 *   `already_answered`, `reason_needed`, `nothing_to_decide`, `timed_out`, else `failed`
 * @property {{ code: string, text: Line }[]} warnings `amount_unclear`, `two_amounts`
 * @property {NextAction[]} next
 * @property {JobSummary | null} job
 * @property {{ id: number, description: string, amount: number, minutes: number | null }[]} items
 * @property {{ total: number, paid: number, advance: number, due_amount: number, payment: JobSummary["payment"] } | null} money
 */

/** @typedef {{ id: string, commit_after_ms: number }} Held a sentence read back and not yet saved */

/**
 * @typedef {object} HeldResult
 * @property {"committed" | "cancelled"} status
 * @property {SayResponse | null} response
 */

/**
 * @typedef {object} SayRequest
 * @property {"jobs" | "job" | "home" | "summary" | "mywork"} screen
 * @property {"typed" | "choice" | "voice" | "device_speech"} source
 * @property {string} [text]
 * @property {Blob} [audio]
 * @property {number} [job_id] required when screen is "job", unless `create` is true
 * @property {boolean} [create] a "New job" tap: it wins over `job_id`
 * @property {boolean} [hold] read a sentence that would save back, and do not save it yet
 * @property {boolean} [in_cancel_window] hands-free: the sentence was said inside a cancel window
 * @property {string} [client_id] the caller's own id for this action; the seam makes one when absent
 */

/**
 * @typedef {object} SayResponse
 * @property {Mode} mode
 * @property {string | null} transcript null for a tap action
 * @property {"update_job" | "new_job" | "correct" | "schedule" | "decide" | "cost_decision" | "ask_history" | "ask_count" | "ask_today" | "ask_hisaab" | "confirm_jobs" | "undo" | "remove_job" | "edit_field" | "answer" | "cancel_held" | "ignored" | "unknown"} intent
 *   A payment tap is "update_job", "paisa baaki" is "ask_count", a tapped decision is
 *   "cost_decision" and a spoken one "decide", a spoken "nahi" to a question is "answer", and
 *   to a held sentence "cancel_held".
 * @property {Line | null} reply
 * @property {{ title: Line, line: Line }} [reply_parts] only for "several jobs match"
 * @property {Card | null} card
 * @property {{ stt: number, nlu: number, total: number }} ms
 * @property {Held} [held] only with `hold`: the sentence waits to be saved
 * @property {Receipt} [receipt] present whenever `card` is not null
 */

/**
 * @typedef {object} SummaryBase
 * @property {{ open: number, overdue: number, waiting_parts: number, to_confirm: number }} counts
 * @property {{ open: JobSummary[], overdue: JobSummary[], waiting_parts: JobSummary[], awaiting_ok: JobSummary[] }} tiles
 *   `awaiting_ok` is always empty for a solo worker
 * @property {{ open: number, waiting_parts: number, completed_today: number, line: Line }} today
 */

/**
 * @typedef {SummaryBase & { kind: "manager", to_confirm: JobSummary[], by_technician: { id: number, name: string, name_hi: string, open: number, done_today: number }[] }} ManagerSummary
 */

/**
 * @typedef {SummaryBase & SoloMoney & { kind: "solo" }} SoloSummary
 */

/**
 * @typedef {object} SoloMoney
 * @property {string} month "YYYY-MM", the month of today in India
 * @property {number} received money of the work completed in `month` and paid
 * @property {number} pending money of every job not yet paid, of any month
 * @property {number} jobs the work completed in `month`
 * @property {JobSummary[]} pending_jobs everyone who still owes, of any month
 * @property {{ from: string, to: string, earned: number }[]} weeks the last four Monday to Sunday weeks
 */

/**
 * @typedef {object} MyWork
 * @property {number} count
 * @property {{ employer: number, self: number, since: string | null }} counts rows by stamp, and
 *   the ISO time of the oldest row
 * @property {{ job_id: number, at: string, customer: string | null, customer_hi: string | null, vehicle: string | null, vehicle_hi: string | null, work: Line | null, stamp: "self" | "employer" }[]} rows
 * @property {string} passport_url "/p/<token>"
 * @property {string} passport_token
 */

/**
 * @typedef {object} Passport
 * @property {string} name
 * @property {string} name_hi
 * @property {Line | null} trade
 * @property {number} count
 * @property {{ at: string, work: Line | null, stamp: "self" | "employer" }[]} rows
 */

/**
 * @typedef {object} Hisaab
 * @property {string} month "YYYY-MM"
 * @property {{ value: number, jobs: number, average: number | null, last_month: number }} earned
 * @property {{ value: number, kept: number }} spent
 * @property {{ value: number, jobs: number }} pending today's figure, also for a past month
 * @property {{ month: string, earned: number, spent: number }[]} months up to six, oldest first
 * @property {{ type: string, jobs: number, value: number }[]} work_types top four, then "other";
 *   `type` is an id, labelled by the screen
 * @property {{ kind: "customers" | "technicians", rows: { id: number, name: string, name_hi: string, jobs: number, value: number }[] }} people
 *   `name_hi` equals `name`: the API has no Devanagari form here
 */

/** @typedef {"earned" | "spent" | "kept" | "pending" | "jobs" | "average"} Measure */
/** @typedef {{ from: string, to: string, label_hi: string, label_en: string }} Period */

/**
 * @typedef {{ kind: "figures", period: Period, figures: { measure: Measure, value: number | null }[], jobs: number }
 *   | { kind: "table", period: Period, measure: Measure, rows: { label: string, jobs: number, value: number }[] }
 *   | { kind: "series", period: Period, unit: "month" | "week", measures: Measure[], rows: { label: string, values: number[] }[] }
 *   | { kind: "compare", measure: Measure, now: { period: Period, value: number }, before: { period: Period, value: number } }} InsightResult
 * What an accounts question answers besides its line. Table row labels are plain text.
 */

/**
 * @typedef {object} ChatMessage
 * @property {number} id
 * @property {"user" | "app"} role
 * @property {string} text what was asked; for an app message the English reply
 * @property {Line | null} reply the answer line (app messages only)
 * @property {InsightResult | null} result
 * @property {string} at ISO time
 */

/**
 * @typedef {object} AskResponse
 * @property {Mode} mode
 * @property {string | null} transcript the words of a recorded question
 * @property {Line} reply
 * @property {InsightResult | null} result null: a line only
 * @property {{ stt: number, nlu: number, total: number }} ms
 */

/** @typedef {{ mobile: string, name: string }} SignupRequest */
/**
 * @typedef {{ mobile: string, otp: string, kind: "solo" | "team", team_code?: string, trade?: "vehicle" | "electrician" | "general" }} SignupVerifyRequest
 * `team_code` only to join a team; "team" without it starts a new team. `trade` not for a join.
 */

export {};
```


### 9.3 Hooks: `@/data/queries.js`

```js
import { useJobs, useJob, useSummary, useMyWork, usePassport, useHisaab, useChat, useCustomer,
  useHealth, useTrade, usePendingCostRequests, tradeIdOf, REFRESH_MS } from "@/data/queries.js";
```

Each is a thin TanStack Query v5 `useQuery` and returns its normal result (`data`, `error`, `isPending`, `isError`, `isFetching`, `isSuccess`, `isPlaceholderData`, `refetch`, `fetchStatus`). The app's client has `staleTime: 2000`, retries a non-4xx failure once, refetches on window focus. `REFRESH_MS = 5000`. A page does not write its own query for these reads.

| Hook | Query key | Options | `data` |
|---|---|---|---|
| `useJobs()` | `KEYS.jobs` = `["jobs"]` | polls every 5 s when `me.features` has `refresh`, else no polling | `{ jobs: JobSummary[] }` |
| `useJob(id)` | `KEYS.job(Number(id))` = `["job", 141]` | same polling; `enabled` only for a positive whole number (`"abc"` stays idle) | `JobDetail` |
| `useSummary()` | `["summary"]` | none | `ManagerSummary` or `SoloSummary` |
| `useMyWork()` | `["mywork"]` | none | `MyWork` |
| `usePassport(token)` | `["passport", token]` | `enabled: Boolean(token)`; kept when the session drops (the public page keeps its own query) | `Passport` |
| `useHisaab(month)` | `["hisaab", month ?? "now"]` | `placeholderData: keepPreviousData` (switching month keeps the old page up; `isPlaceholderData` is true meanwhile) | `Hisaab` |
| `useChat()` | `["chat"]` | `refetchOnMount: "always"` | `{ messages: ChatMessage[] }` |
| `useCustomer(id)` | `["customer", id]` | enabled for a positive whole number | `CustomerPage` |
| `useHealth()` | `["health"]` | `staleTime: Infinity`; works signed out | `Health` (`features` has `signup` when sign-up is offered) |
| `useTrade()` | `["trade"]` | solo accounts only (`enabled: me.shop.kind === "solo"`); `staleTime: Infinity`; reads `api.myWork()` then `api.passport(token)` | `{ label: Line \| null, id: "electrician" \| "vehicle" \| "general" }` |
| `usePendingCostRequests(openJobs)` | one `["job", id]` per open job (the SAME keys as `useJob`, so the cache is shared) | `useQueries` with `combine` | NOT a query result: returns the ARRAY `{ updateId, job, author, at, text, amount }[]` (cost requests with no decision, not removed). Pass `summary.tiles.open`. Manager Home only. |

`tradeIdOf(label)` maps a `Line` (by its English text, lower-cased) to `"electrician"`, `"vehicle"` or `"general"`. NOTE: `useTrade().data` is `undefined` while loading and for non-solo accounts; `useIdentity` reads `useTrade().data ?? null`.

NOTE: `useSummary()` has no `refetchInterval`; the voice loop invalidates it after a save.

### 9.4 Derived data: `@/data/derive.js`

```js
import { pendingOf, soloDays, soloFilters, filterSolo, shopTabs, filterShop, boardColumns, withYou,
  costRequestsOf, timelineOf, moneyRows, passportFacts, barPct, barHeight } from "@/data/derive.js";
```

Pure functions: no hooks, no clock of their own (`now` is passed in, default `new Date()`), nothing is changed, India time. Examples use these 3 jobs: id 1 (Sharma ji, `payment: "pending"`, 450, in_progress, Raju, at Sat 28 Nov 10:30 IST), id 2 (`received`, 300, completed today, at Fri 27 Nov), id 3 (`pending`, 1000, waiting_parts, `overdue`, at 20 Nov), `now` = Sat 28 Nov 2026 12:00 IST.

- `pendingOf(jobs)` -> `{ jobs, total, count }`: the jobs with `payment === "pending"`, newest first (by `at`, then id); `total` sums `job.total`. Example: `total 1450`, `count 2`, ids `[1, 3]`.
- `soloDays(jobs)` -> `[{ day: "YYYY-MM-DD", at, jobs }]`: copy sorted newest first, grouped by India day of `at` (one day is one group; `at` is the latest activity). Example: days `["2026-11-28", "2026-11-27", "2026-11-20"]`. Feed `day` to `dayHeader(lang, day, now)`.
- `soloFilters(jobs, now)` -> `{ all, pending, week }` counts (`week` = Monday to today, India time). Example `{ all: 3, pending: 2, week: 2 }`.
- `filterSolo(jobs, filter, q = "", now)`: `filter` `"all" | "pending" | "week"` (unknown = all); `q` matches, case-insensitive and word by word (every word must be found), customer (both scripts), work (both languages) and job number. Example `filterSolo(jobs, "pending", "sharma", now)` -> job 1 only.
- `shopTabs(jobs, now)` -> `{ open, new, in_progress, waiting_parts, late, completed_today }` counts (`open` = not completed; `late` = `overdue`; `completed_today` = completed and `completed_at` is today). Example `{ open: 2, new: 0, in_progress: 1, waiting_parts: 1, late: 1, completed_today: 1 }`.
- `filterShop(jobs, tab, q = "", now)`: jobs of one tab id (unknown = `open`) in the API's order; `q` matches customer, vehicle (both scripts), `plate_last4` and number. Example `filterShop(jobs, "late")` -> job 3.
- `boardColumns(jobs, now)` -> `[{ id, jobs }]` for `new`, `in_progress`, `waiting_parts`, `completed_today` in that order.
- `withYou(jobs, me)`: open jobs whose `assignee === me.user.name` (accepts `me` or `{ name }`); `[]` without a name.
- `costRequestsOf(details)` -> `{ updateId, job, author, at, text, amount }[]` from `JobDetail[]` (items with `kind === "cost_request"`, `decision === null`, not `deleted_at`).
- `timelineOf(detail, { showRemoved = true })` -> items oldest first by `at` (then id): first a synthetic `{ kind: "opened", id: "opened", at }` (the first update's time, else the job's `at`), then the API items (`kind` `"update"` or `"cost_request"`; removed ones only when `showRemoved`), and last, when `job.confirmed`, `{ kind: "confirmed", id: "confirmed", at, by, by_hi }`. Example kinds: `opened, update, update, cost_request, confirmed`.
- `moneyRows(detail)` -> the web Money card rows, each present only when there is something to show: `{ id: "estimate", amount, old: null, state: "not_added" }` (newest live estimate; never added to the total), `{ id: "charged", amount, old: old_amount ?? null, state: null }`, `{ id: "payment", amount: job.total, old: null, state: "received" | "pending" }` (only for those two payments), and always `{ id: "total", amount: job.total, old: null, state: null }`.
- `passportFacts(passport)` -> `{ employer: rows with stamp "employer", since: oldest row's at | null }`.
- `barPct(value, max)` -> 0 to 100 (not rounded; 0 for a non-positive max or value). `barHeight(value, maxEarned, full = 180)` -> whole pixels. Example `barPct(50, 200)` = 25, `barHeight(50, 200)` = 45.

NOTE: `usePendingCostRequests` and `costRequestsOf` read cost requests; a parts COST row (`amount_kind === "cost"`, see `isPartsCost(item)` in `@/features/job/meta.js`) is a separate row beside the update that holds the sentence: it is not a charge to the customer and is never part of a total.

### 9.5 Query keys and what a save must invalidate: `@/data/keys.js`

```js
import { KEYS } from "@/data/keys.js";
```

`KEYS = { jobs: ["jobs"], job: (id) => ["job", id], summary: ["summary"], mywork: ["mywork"], passport: (token) => ["passport", token], hisaab: (month) => ["hisaab", month ?? "now"], chat: ["chat"], customer: (id) => ["customer", id], health: ["health"], trade: ["trade"] }`. Always spell a key through `KEYS` (the job id is a NUMBER).

How data stays fresh:
- The voice loop (`VoiceProvider.take`) invalidates `["jobs"]`, `["job"]`, `["summary"]`, `["mywork"]`, `["hisaab"]`, `["customer"]` (prefix match: all job ids, all months) whenever a response `changesData` (card `saved` or `done`, `receipt.saved === true`, or intent `undo`, `confirm_jobs`, `mark_paid`, `decide`). It does NOT touch `["chat"]` (refetches on mount), `["passport"]`, `["trade"]`, `["health"]`.
- Page mutations: use `useMutation` in the page, and on success hand the `SayResponse` to `useVoice().present(response)` for `api.markPaid`, `api.confirmJob`, `api.confirmAll`, `api.decide`, `api.editJob`: it shows the reply and does the invalidation above. If you do not present the reply, call `queryClient.invalidateQueries({ queryKey: ... })` yourself with the same keys. `present(response, { show: false })` only refreshes the data.
- `api.ask` (Ask page): on success append the question then the answer to the `KEYS.chat` cache and invalidate it. `api.clearChat`: set `KEYS.chat` data to `{ messages: [] }`.
- `api.mergeCustomer`: invalidate `["jobs"]`, `["customer"]`, `["hisaab"]`, `["summary"]`, then `navigate("/customers/" + into, { replace: true })`.
- `api.exportJobs`: nothing to invalidate; `saveBlob(filename, blob)`.
- A change of the money month: just a new key (`useHisaab(month)`); no invalidation.


---

## 10. Formatters and helpers: `frontend/src/lib/`

### 10.1 `@/lib/format.js`

```js
import { money, istDay, dayDiff, dayHeader, monthDay, weekdayDate, dueText /* ... */ } from "@/lib/format.js";
```

All dates are shown in INDIA time (UTC+5:30). A `value` may be an ISO timestamp, a `"YYYY-MM-DD"` day, or a `Date`. `lang` is `"en"` or `"hi"` (from `useLang()`). `now` defaults to `new Date()`; pass a fixed one in tests. Digits are always 0 to 9 in both languages. The outputs below were produced by running the file with `now` = Sat 28 Nov 2026 12:00 IST, `at` = Fri 27 Nov 2026 16:05 IST, `today11:40` = Sat 28 Nov 11:40 IST.

| Export | Signature | English | Hindi |
|---|---|---|---|
| `money` | `money(amount)` | `money(14250)` -> `₹14,250`; `money(161300)` -> `₹1,61,300`; `money(-500)` -> `-₹500`; `money(0)` -> `₹0` | same |
| `istDay` | `istDay(value = new Date())` -> `"YYYY-MM-DD"` | `2026-11-28` | same |
| `dayDiff` | `dayDiff(value, now)` whole India days from `now` (yesterday -1) | `-1` | same |
| `dateLabel` | `dateLabel(lang, value)` | `Sat, 28 Nov` | `शनि, 28 नवंबर` |
| `shortDate` | `shortDate(lang, value)` | `28 Nov` | `28 नवंबर` |
| `monthLabel` | `monthLabel(lang, value = new Date())` whole month name | `November` | `नवंबर` |
| `dayLabel` | `dayLabel(lang, value, now)` Today / Yesterday else `dateLabel` | `Today`, `Yesterday`, `Wed, 25 Nov` | `आज`, `कल`, `बुध, 25 नवंबर` |
| `dueLabel` | `dueLabel(lang, value, now)` Today / Tomorrow / Yesterday else `shortDate` | `Today`, `Tomorrow`, `Yesterday`, `3 Dec` | `आज`, `कल`, `कल`, `3 दिसंबर` |
| `timeLabel` | `timeLabel(value)` 12-hour clock, no suffix | `11:40`; `4:10` for 16:10 | same |
| `countdown` | `countdown(seconds)` | `0:18` | same |
| `initial` | `initial(name)` avatar letter | `R` | `रा` for `राजू`, `मी` for `मीना` |
| `clock24` | `clock24(value)` 24-hour clock | `16:10` | same |
| `weekdayDate` | `weekdayDate(lang, value)` | `Sat, Nov 28` | `शनि, 28 नवंबर` |
| `weekdayDateShort` | `weekdayDateShort(lang, value)` | `Sun, Nov 29` | `रवि, 29 नवं` |
| `dayHeader` | `dayHeader(lang, value, now)` | `Today · Sat, Nov 28`, `Yesterday · Fri, Nov 27`, `Wed, Nov 25` | `आज · शनि, 28 नवंबर`, `कल · शुक्र, 27 नवंबर`, `बुध, 25 नवंबर` |
| `monthDay` | `monthDay(lang, value, { short = false })` | `Nov 27` (short same) | `27 नवंबर`; short `27 नवं` |
| `dateTime` | `dateTime(lang, value)` | `Sat, Nov 28 · 11:40` | `शनि, 28 नवंबर · 11:40` |
| `whenShort` | `whenShort(lang, value, now)` clock today, else weekday + clock | `11:40`, `Fri 16:05` | `11:40`, `शुक्र 16:05` |
| `monthYear` | `monthYear(lang, value)` | `Aug 2026` | `Aug 2026` (Latin, as drawn) |
| `monthYearLong` | `monthYearLong(lang, value = new Date())` | `November 2026` | `नवंबर 2026` |
| `rangeLabel` | `rangeLabel(lang, from, to)` | `Nov 1 – 28, 2026`; over two months `Oct 27 – Nov 2, 2026` | `1 – 28 नवंबर 2026`; `27 अक्टूबर – 2 नवंबर 2026` |
| `chartMonth` | `chartMonth(lang, "YYYY-MM", width = "long")` | `Sep` | `"long"` `सितंबर`; `"short"` `सितं` |
| `dueText` | `dueText(lang, due, now, { phrase = false, short = false })` | `Today`, `Tomorrow`, `Tue` (2 to 6 days ahead), `Dec 10`; phrase `Due today`, `Due tomorrow`, `Due Tue`, `Due Nov 26` | `आज`, `कल`, `मंगल`, `10 दिसंबर`; phrase `आज तक`, `कल तक`, `मंगल तक`; short + phrase `26 नवं तक` |
| `dueInline` | `dueInline(lang, due, now, { short = true })` a due phrase inside a line | `due Nov 26`, `due tomorrow` | `26 नवं तक`, `कल तक` |
| `ago` | `ago(lang, value, now)` | `Just now`, `2 min ago`, `1 hr ago`, `2 days ago` | `अभी`, `2 मिनट पहले`, `1 घंटा पहले`, `2 दिन पहले` |
| `jobsCount` | `jobsCount(lang, n)` | `1 job`, `2 jobs` | `1 job`, `2 job` |
| `moneyJobs` | `moneyJobs(lang, amount, n)` | `₹1,450 · 2 jobs` | `₹1,450 · 2 job` |
| `visitOrdinal` | `visitOrdinal(lang, n)` | `1st visit`, `2nd visit`, `3rd visit`, `5th visit`, `11th visit` | `पहली visit`, `दूसरी visit`, `तीसरी visit`, `5वीं visit` |
| `groupMobile` | `groupMobile(digits)` | `90000 00001` | same |
| `phoneLabel` | `phoneLabel(mobile)` accepts `+91 …` / `0…`; `""` when empty | `+91 90000 00001` | same |
| `plateLabel` | `plateLabel(last4)` | `···· 1234`; `""` when null | same |

NOTE: `timeLabel` is the 12-hour clock without am/pm (`4:10` for 16:10); the redesign draws 24-hour times, so use `clock24` (or `whenShort`, `dateTime`) unless an artboard shows 12-hour. `dueLabel` and `dueText` are two different things: `dueLabel` gives Today/Tomorrow/Yesterday/short date; `dueText` gives a weekday within a week and has the `phrase` mode ("Due Mon"). An OVERDUE day (yesterday or before) comes out of `dueText` as a date (`Nov 26`, `Due Nov 26`): the caller colours it. In Hindi "कल" means both yesterday and tomorrow in `dayLabel`/`dueLabel`. `monthYear` is always Latin. `visitOrdinal` in Hindi has words for 1 to 4 only, then `N` + `वीं`.

Which drawn date format uses which formatter:

| Drawn as | Formatter | Where |
|---|---|---|
| `₹14,250` | `money` | everywhere |
| `₹1,450 · 2 jobs` | `moneyJobs` | pending banners |
| `2 jobs`, `1 job` | `jobsCount` | counts |
| `11:40` (24 h) | `clock24` | timelines, tables, "Completed" column |
| `Today · Sat, Nov 28` / `Yesterday · …` / `Wed, Nov 25` | `dayHeader` | solo day cards, table group rows |
| `Sat, Nov 28` | `weekdayDate` | page subtitles, new-job due row |
| `Sun, Nov 29` / `रवि, 29 नवं` | `weekdayDateShort` | web board due column |
| `Nov 27` / `27 नवंबर` | `monthDay` | visit rows, pending rows |
| `27 नवं` (web tables) | `monthDay(lang, v, { short: true })` | web tables |
| `Sat, Nov 28 · 11:40` | `dateTime` | solo job page, customer page |
| `11:40` today, `Fri 16:05` earlier | `whenShort` | web timeline, updates from earlier days |
| `Aug 2026` | `monthYear` | "Customer since", passport "since" |
| `November 2026` | `monthYearLong` | the month picker label |
| `Nov 1 – 28, 2026` | `rangeLabel` | Hisaab subtitle |
| `Jun` … `Nov` / `जून` / `सितं` | `chartMonth(lang, key, "long" \| "short")` | month charts (phone long, web short) |
| `Today`, `Tomorrow`, `Mon`, `Nov 26` | `dueText` | job cards, tables |
| `Due today`, `Due Mon` / `आज तक` | `dueText(…, { phrase: true })` | `MJobCard`, phone due lines |
| `due Nov 26` / `26 नवं तक` | `dueInline` | the web late list ("Deepak · due Nov 26") |
| `2 min ago` / `2 मिनट पहले` | `ago` | which-job pick rows |
| `3rd visit` / `तीसरी visit` | `visitOrdinal` | web job subline |
| `+91 90000 00001`, `90000 00001` | `phoneLabel`, `groupMobile` | start pages, account menu |
| `···· 1234` | `plateLabel` | job headers, tables |
| `0:18` | `countdown` | listening timer |
| `Sat, 28 Nov`, `28 Nov`, `November` | `dateLabel`, `shortDate`, `monthLabel` | older helpers kept; prefer the above |

Units do not write date or number code of their own; a missing format is reported (ARCHITECTURE 8.4).

### 10.2 Other helpers

- `@/lib/device.js`: `rememberMobile(mobile)` (keeps the last ten digits under `kk.mobile`; anything else clears it), `readMobile()` (the kept number, or `""` NOT null when unknown), `forgetMobile()`. NOTE: the reader returns `""`, so `if (readMobile())`, not `!== null`.
- `@/lib/download.js`: `saveBlob(filename, blob)` hands a file to the browser (object URL on a hidden `<a download>`, revoked after).
- `@/lib/utils.js`: `cn(...inputs)` joins class names (`clsx`).
- `@/lib/ids.js`: `newId()` a fresh id for one user action (`crypto.randomUUID`, else a time + random string).
- `@/lib/storage.js`: `readStored(key, fallback = null)` and `writeStored(key, value)`: localStorage with JSON, never throws (a private window or a full disk is fine); `writeStored(key, null | undefined)` removes. NOTE: values are JSON, so a stored string is quoted (`"hi"`); always use these two instead of `localStorage` (keys in use: `kk.token`, `kk.lang`, `kk.mobile`, `kk.micAsked`, `kk.mock.v1`).
- `@/features/job/meta.js` (owned by F2, shared by U4/U9): `whoWhen(pick, lang, job)` ("Raju · Tomorrow"; a late job shows who only), `customerVehicle(pick, job)` ("Sharma ji · Swift"), `whenLabel(lang, at)` (a moment today as `timeLabel`, another day as "Day · time"), `stamp(pick, lang, record, field, at)` ("Raju · 11:40"), `amountMark(item)` -> `"estimate" | "completed" | "paid" | "pending" | null`, `isPartsCost(item)`. NOTE: `whenLabel` uses the 12-hour `timeLabel`.
- `@/features/mywork/useShareLink.js`: `useShareLink(token, title)` -> `{ share(), copied }` (the share sheet, else the clipboard, else it opens the page; `copied` is true for 2 s); `passportAddress(token)` -> `<origin>/p/<token>`.
- `@/features/start/logic.js`: `afterLogin(state, fallback = "/jobs")`, `errorKey(error)` and `errorWords(error)` (`{ key, vars? }` for `t`), `normaliseTeamCode(raw)`, `verifySignup(api, form)` (`{ ok: true, response } | { ok: false, words }`, recovers a lost sign-up answer with a login).
- `@/features/account/useLogout.js`: `useLogout(onDone)` -> `{ leave, leaving }`.

---

## 11. Voice

### 11.1 The provider and `useVoice()`

```js
import { useVoice, VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
```

`VoiceProvider` wraps the SIGNED-IN routes only (`App` passes it as `wrap`). NOTE: login, sign-up, language and the passport are NOT inside it, so `useVoice()` throws there ("useVoice needs a VoiceProvider"). `useVoice()` returns one object (everything is stable across renders except the state fields):

State fields:
- `phase`: `"idle" | "permission" | "listening" | "thinking" | "reply"`.
- `inputMode`: `"voice"` (Type and Speak pills) or `"text"` (the text box: no mic, mic blocked, or the person tapped Type).
- `micAvailable` (an engine exists), `micBlocked` (the browser refused the mic).
- `secondsLeft`: 25 down to 0 while listening (`LISTEN_SECONDS = 25`; at 0 it stops and sends).
- `levels`: 38 numbers 0 to 1, newest last (`LEVEL_BARS = 38`).
- `heard`: the sentence shown while thinking (null for a recording).
- `response`: the `SayResponse` on show, or null. `localError`: `null | "network" | "not_heard" | "slow_down" | "too_large" | "not_saved" | "mic_blocked"` (failures the app words itself; "mic_blocked" is the text dock's banner, not a reply). `waitMinutes`: with `slow_down`, the minutes when more than one.
- `speaking`: the device is reading a reply aloud (never on a desktop-class pointer, D3). `keptRecording`: true while Retry would resend a recording.
- `highlightJobId`: the id of the job just saved while its reply is open (tint that row), else null.
- `context`: `{ screen, jobId }` set by the dock or the panel.

Functions:
- `attachDock()`: a dock or panel is on screen; returns the function to call when it leaves (the dock and the panel do it; when none is left the loop ends: the mic closes and nothing shows later). `setContext({ screen, jobId })`.
- `startListening()` (asks permission first: `phase` becomes `"permission"` the first time, i.e. when `kk.micAsked` is not set and the browser has not granted), `stopListening()` (stops AND sends what was said), `cancel()` (stops and discards), `allowMic()` (the explainer's Allow: stores `kk.micAsked`, opens the mic).
- `openTyping()` / `closeTyping()` (show or hide the text box in the dock), `submitText(text)` (sends a typed sentence; ignored when empty or while thinking).
- `choose(choice)`: send a tapped choice from a question reply (`choice` is a `Choice`: `{ text, job_id?, create? }`, sent with `source: "choice"`).
- `undo()` (the undo button), `retry()` (sends the same action again with the same `client_id`; with nothing kept it listens again).
- `present(response, { show = true } = {})`: for a page's own save (`markPaid`, `confirmJob`, `decide`, `editJob` ...): shows that `SayResponse` as the reply and refreshes the lists; `show: false` only refreshes the data.
- `dismiss()` (close the reply or the surface; the pills return), `stopSpeaking()`.

Exports from the same file for tests: `voiceReducer`, `initialVoiceState`, `inputModeOf`, `changesData`, `savedJobId`, `LEVEL_BARS`, `LISTEN_SECONDS`, `isFinalFailure`, `slowDownWords`, `VoiceContext`. `VoiceProvider({ children, engines, capabilities, speech })`: the last three default to the real engines (`@/speech/*`) and can be replaced in tests.

Phases (`@/speech/voiceReducer.js`): `idle` -> `permission` (the app's explainer, before the browser asks) -> `listening` (mic open) -> `thinking` (a sentence, recording or tap is on its way) -> `reply` (an answer or a held failure) -> back to `idle` on dismiss/cancel. A tap action also goes `thinking` -> `reply`.

NOTE: two ways to say "the voice is not doing anything": `dismiss()` also clears a held reply and speech; `cancel()` closes an open mic and discards. A scrim tap on the listening sheet must `stopListening()` (send), not cancel: use `closeSurface(voice)` from `surface.js`.

### 11.2 `@/features/voice/surface.js`

- `surfaceKind({ phase, response, localError })` -> `"permission" | "listening" | "thinking" | "saved" | "answer" | "question" | "message" | null` (which surface the state asks for: a reply is `saved`/`answer`/`question` by `response.card.kind`, else `message`; a held local error (not `mic_blocked`) is `message`). Pass the whole voice object.
- `closeSurface(voice)`: Escape or scrim: listening -> `stopListening()`; thinking -> nothing; else `dismiss()`.
- `runReplyAction(id, { voice, look, navigate, focusComposer })`: `undo` -> `undo()`; `ok`, `no` -> `dismiss()`; `yes` -> `choose(look.choice)`; `type` -> `dismiss()` then `focusComposer()` (web) or `openTyping()` (phone); `speak` -> `dismiss()` then `startListening()`; `retry` -> `retry()`; `open_job` -> `dismiss()` + navigate `/jobs/<look.job.id>`; `open_ask` -> `dismiss()` + navigate `/ask`.
- `runReplyRow(row, { voice, navigate })`: row `kind` `"choose"` -> `choose(row.choice)`; otherwise `dismiss()` and navigate to `/jobs/<row.jobId>`.

### 11.3 `@/features/voice/replyLook.js` and `@/features/voice/shared.js`

```js
import { replyLook, replyId, countKind } from "@/features/voice/replyLook.js";
import { useReplyLook, useReplyActions, useIsTeam, moneyMark, jobNames, contextLabel, TITLE_ID } from "@/features/voice/shared.js";
```

`replyLook({ response, localError, waitMinutes, lang, team, micUsable = true, platform, screen = "jobs", keptRecording = false, meName = null, now = new Date() })` is ONE pure mapping from an answer to everything a reply shows, for `platform` `"phone"` (bottom sheet) or `"web"` (panel card); null when there is nothing to show. It returns the LOOK object:

```
{
  id,         // one of the 28 ids below
  tone,       // "success" | "info" | "warning" | "danger" | "primary" | "neutral"
  icon,       // icon name of the head
  title,      // worded (reply.title.<id>, or a built title for history, count)
  subtitle,   // string | null (history on the phone: "Job 141")
  line,       // the sentence (response.reply in the language, or a local line)
  lineSize,   // "19" | "18" (ReplyLine size)
  heard,      // "“the heard sentence”" | null (curly quotes already added) for history, pending_answer, count, answer, ask, new_job
  facts,      // [{ key, label, value, suffix, badge }]  label rows; badge { tone, icon, label } | null; suffix e.g. "· not added to total"
  chips,      // [{ key, tone, icon, label }]  phone new_job: status, assignee, due
  note,       // { icon, text } | null  history on the phone: the open job's latest update
  visits,     // [{ key, date, work, amount }]  earlier visits of a history answer (ready-made text)
  rows,       // [{ key, title, subtitle, kind: "choose" | "open", jobId, choice }]  rows to tap (matches, count, pending_answer, which_job)
  actions,    // [{ id, label, icon, primary }]  ids: undo ok yes no type speak retry open_job open_ask; the LAST is primary
  job,        // { id, number } | null  the job a save was about (open_job target)
  choice,     // Choice | null  what Yes sends (new_job_q, duplicate)
}
```

The 28 reply ids (tone, head icon): `network` (danger, wifi-off), `not_heard` (danger, mic-off), `slow_down` (warning, clock), `too_large` (danger, triangle-alert), `not_saved` (danger, triangle-alert), `new_job` (success, plus), `no_amount` (warning, triangle-alert), `two_amounts` (warning, triangle-alert), `correction` (primary, pencil), `saved` (success, check), `history` (info, history), `pending_answer` (warning, clock), `matches` (info, circle-help), `count` (info, list; tone and icon come from the count kind: late danger/triangle-alert, parts info/package, awaiting primary/shield-check, open info/list), `answer` (info, circle-help), `new_job_q` (info, plus), `duplicate` (warning, triangle-alert), `which_job` (info, circle-help), `ask` (info, message-circle), `removed` (neutral, undo-2), `confirmed` (success, shield-check), `done` (success, check), `manager_only` (neutral, lock), `job_closed` (neutral, lock), `cant_undo` (warning, lock), `nothing_to_undo` (neutral, undo-2), `not_yet` (neutral, circle-help), `not_understood` (danger, circle-help; warning when `card.doubt`). Buttons by id: network [type, retry]; not_heard, too_large, not_understood [type, speak] (speak only when `micUsable`); slow_down [retry]; saved/new_job/no_amount/two_amounts/correction/confirmed/done [undo (only when `card.can_undo`), ok]; history [open_job (web, team, job known), ok]; new_job_q, duplicate [no, yes]; ask [ok, open_ask]; matches, which_job: none (rows); count: [ok] (none on the web); `job_closed` has no button on the web job page; every other id (`not_saved`, `pending_answer`, `answer`, `removed`, `manager_only`, `job_closed`, `cant_undo`, `nothing_to_undo`, `not_yet`) is [ok].

`replyId({ response, localError, team })` -> the id (or null); `countKind(rows, reply)` -> `"late" | "parts" | "awaiting" | "open"`.

`shared.js`:
- `useReplyLook(platform)` -> the look of the reply on show (reads `useVoice()`, language, session) or null unless `phase === "reply"`.
- `useReplyActions(look, { focusComposer })` -> `{ onAction(id), onRow(row) }` bound to the voice loop and the router (`runReplyAction`, `runReplyRow`).
- `useIsTeam()` true for a team shop. `moneyMark({ amount_kind, payment })` -> `"estimate" | "paid" | "pending" | "partial" | null`. `jobNames(pick, job, team)` -> "Sharma ji · Swift" (team) or "Sharma ji". `contextLabel(t, { number, customer, vehicle, place }, team)` -> the strong part of the web panel's context chip ("Job 141 · Sharma ji · Swift" for a team, "Sharma ji · Sector 12" for solo), or null. `TITLE_ID = "voice-surface-title"`: the id every reply puts on its title so the sheet or dialog is named by it (`labelledBy`).

### 11.4 Fixtures: `@/features/voice/fixtures.js`

`FIXTURES` (39 names) and `FIXTURE_NOW` = Sat 28 Nov 2026 12:00 IST (`new Date("2026-11-28T06:30:00Z")`). Each fixture is `{ response, localError, waitMinutes, heard, team, keptRecording, speaking, meName }` (`team: true`, `meName: "Raju"` unless it says otherwise; solo ones use `meName: "Imran"`), the canvas's sample data in the shapes the screens read. No screen imports this file (DEV previews, galleries, tests). Names: `network`, `network-typed`, `not_heard`, `slow_down`, `slow_down-minutes`, `too_large`, `not_saved`, `new_job`, `no_amount`, `two_amounts`, `correction`, `saved-shop`, `saved-shop-done`, `saved-shop-s2`, `saved-solo`, `saved-solo-short`, `history-solo`, `history-shop`, `pending_answer`, `matches`, `count-parts`, `count-late`, `answer`, `new_job_q`, `duplicate`, `which_job`, `ask`, `removed`, `confirmed`, `done`, `manager_only`, `job_closed`, `job_closed-page`, `cant_undo`, `nothing_to_undo`, `not_yet`, `not_yet-answer`, `not_understood`, `not_understood-doubt`.

### 11.5 The phone VoiceDock and the web VoicePanel

```js
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { focusComposer } from "@/features/voice/web/composerFocus.js";
```

- `VoiceDock({ screen = "jobs", jobId = null, hint })` (default export): pass it as `MobileShell`'s `footer`. Rests as the hint line plus Type and Speak (`data-dock="voice"`), and becomes the text box with Send (and "Speak instead") when `inputMode === "text"` (`data-dock="type"`; with no mic it also shows "Mic won't work here, please type."). `screen` is what a sentence is about; `jobId` the job number (a number or numeric string; non-numeric gives null). `hint`: the line above the buttons; the default is `voice.hint.jobs` for EVERY screen (pass `t("voice.hint.job")` etc.). It calls `setContext` and `attachDock`. The bottom sheets of the loop (listening, thinking, replies, mic explainer) are `VoiceOverlay`'s (U2), mounted by `MobileShell`, not by the dock.
- `VoicePanel({ screen = "jobs", jobId = null, context = null })` (default export): the always-open dark card, FIRST in a page's `WSide`. `screen`/`jobId` as above; `context`: the strong part of the chip on a job or customer page (build it with `contextLabel`), drawn with the muted "· no name needed"; null draws no chip. It draws the frame: header ("Speak or type", "Silent here"), the chip, `PanelBody` when listening, thinking or a reply, the "Mic won't work here" line with no mic, the mic button and one-line composer, and the three key hints. Keyboard (web only, `useIsWide()`): Space starts and stops (not while typing, on a button/link, or with a dialog open), `/` focuses the text box, Ctrl/Cmd+Z undoes the saved reply on show (when it has an undo), Escape dismisses a reply (`closeSurface`). `focusComposer()` from `composerFocus.js` puts the keyboard in the panel's text box (true when a panel took it); the mic dialog's "Type instead" uses it.
- What a page passes: phone `<VoiceDock screen="job" jobId={Number(id)} hint={t("voice.hint.job")} />`; web `<VoicePanel screen="job" jobId={Number(id)} context={contextLabel(t, { number, customer, vehicle, place }, team)} />`. Pages never open surfaces themselves: they call `useVoice().present(response)` after their own saves, and read `highlightJobId` to tint the saved row.

### 11.6 Voice surfaces the units own (placeholders today) and what they receive

| File | Owner | Today | Props / what the owner builds |
|---|---|---|---|
| `features/voice/mobile/VoiceOverlay.jsx` | U2 | `return null`; mounted by `MobileShell` (header `"app"`) inside the column, lazy | No props. Reads `useVoice()`, `surfaceKind`, `useReplyLook("phone")`, `useReplyActions(look)`, `closeSurface`; draws the sheets (permission, listening, thinking, reply) with `MBottomSheet`. |
| `features/voice/web/MicPermissionDialog.jsx` | U7 | `return null`; mounted by `WebShell`, lazy | No props. Draws the dialog when `phase === "permission"`; Allow calls `allowMic()`; Type instead calls `dismiss()` then `focusComposer()`. |
| `features/voice/web/PanelBody.jsx` | U7 | a text line `"<title>: <line>"` with `data-panel-body` | `PanelBody({ kind, look, onAction, onRow })`: `kind` `"listening" \| "thinking" \| "reply"`; `look` the `replyLook` of platform `"web"` when `kind === "reply"`, else null; `onAction(id)`, `onRow(row)` from `useReplyActions`. VoicePanel renders it. |
| `features/voice/mobile/RepliesGallery.jsx` | U2 | JSON of every fixture's look | DEV `/dev/replies`: no props; draws the phone sheets from `FIXTURES` and `replyLook({ platform: "phone", … })`. |
| `features/voice/web/StatesGallery.jsx` | U7 | the board's 20 states, each a `StaticVoice name=<preview>` around `VoicePanel` | DEV `/dev/voice-states`: no props. |

### 11.7 DEV preview: `?voice=<name>`

On the dev server (`import.meta.env.DEV` and not `MODE === "test"`) any signed-in page takes `?voice=<name>` and the voice context then shows that state (the actions stay the real ones). `&job=<id>` additionally tints that row (`highlightJobId`) when it exists in the live list. Names: `idle`, `type` (the text box), `nomic` (text box, no mic), `permission`, `listening18` (listening, 18 s left, the drawn bar levels), `thinking` (a heard sentence), plus every name of `FIXTURES` (section 11.4) as a reply. NOTE: it works only inside the voice provider, i.e. on signed-in routes; the passport and start pages have no voice.

For galleries and tests: `StaticVoice({ name = "idle", value, children })` from `@/features/voice/dev/StaticVoice.jsx` provides a complete voice context equal to one preview (`value` overrides fields; give spies for actions: `value={{ dismiss: vi.fn() }}`); `previewValue(name, base)`, `PREVIEWS`, `IDLE_VOICE` from `@/features/voice/dev/previews.js`. `/dev/dock` (`DockPreview`) draws the phone column with an empty body and the dock (`?voice=type`, `?voice=nomic`, `?voice=idle`) and needs a signed-in session.


---

## 12. Tests

There is NO shared render helper file for components: each test file builds its own wrapper (the foundation tests do the same). What exists:

- vitest 5, `environment: "jsdom"` for every test (set in `vite.config.js`; the `// @vitest-environment jsdom` first line is allowed and used), `include: ["src/**/*.test.{js,jsx}"]`, NO globals and NO setup file. NOTE: because there are no globals, `@testing-library/react` does NOT clean up by itself: every file needs `afterEach(cleanup)`. Import `describe, it, expect, vi, beforeEach, afterEach` from `"vitest"`. Run from `frontend/`: `npx vitest run <path>`; whole suite `npm test` (in `frontend/`) or `npm run check` at the repo root (biome, typecheck, tests).
- The MOCK WORLD: `@/api/mock/testkit.js` (`freshWorld`, `loginAs`, `type`, `failure`, `CANVAS_NOW`, `PEOPLE`). Under vitest `API_KIND` is always `"mock"` (the in-browser mock answers; no server). `freshWorld(at = CANVAS_NOW)` pins the mock's clock to `at`, re-seeds the world and clears the token. `await loginAs("imran" | "meena" | "raju" | "salim" | "deepak")` logs in through `api.login`, sets the seam's token and returns the `LoginResponse` (`{ ...me, token }`). Seeded people: Imran (solo electrician) `9000000001:1111`, Meena (manager) `9000000002:2222`, Raju (technician) `9000000003:3333`, Salim (technician) `9000000004:4444`, Deepak `9000000005:5555`. `type(text, extra)` = `api.say({ screen: "jobs", source: "typed", text, ...extra })`. `failure(promise)` awaits a call that must fail and returns its `ApiError`. `setMockDelay(0)` from `@/api` (already 0 under vitest). The mock keeps its world in `localStorage` (`kk.mock.v1`), so call `freshWorld()` in `beforeEach`.
- `CANVAS_NOW = new Date("2026-11-26T10:30:00Z")` = Thu 26 Nov 2026, 4:00 pm India: the "today" of the DATA tests and of the mock world. NOTE: `FIXTURE_NOW` of the voice fixtures is a different day (Sat 28 Nov 2026 12:00 IST). Pass a `now` prop or argument wherever a component or a derive function takes one (`MJobCard now`, `derive.*(…, now)`), so a test does not depend on the real clock.
- Providers a page needs: `QueryClientProvider` (use a fresh `new QueryClient({ defaultOptions: { queries: { retry: false } } })` per render), `LanguageProvider initial="en"|"hi"`, `MemoryRouter`. The session and the voice loop are replaced (below), not rendered: `SessionProvider` needs the whole `api.me` dance and `VoiceProvider` the real speech engines.
- Mock the session: `vi.mock("@/session/index.jsx", () => ({ useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }) }))` with `me` = the `loginAs` result without `token` (the shells, `useSections`, `useIdentity`, the account menus and `useTrade` read `me`; `useLogout` reads `logout`). A hook test of `@/data/queries.js` does the same with `{ me: { features: ["refresh"] } }`.
- Mock the voice loop: wrap the page in `StaticVoice` (`@/features/voice/dev/StaticVoice.jsx`; `name` picks a preview state, `value` overrides fields with spies).
- Mock the lazy surfaces the shells mount: `vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }))` (phone) and `vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }))` (web), and the account menus (`@/features/account/MobileAccountMenu.jsx`, `WebAccountMenu.jsx`) only if you do not want the real ones.
- Mock the LAYOUT MODE (only needed when a test renders a switch file or something that reads `useIsWide`): either (a) replace the hook: `const flag = vi.hoisted(() => ({ web: false })); vi.mock("@/layouts/useIsWide.js", async (original) => ({ ...(await original()), useIsWide: () => flag.web }))` (when you replace the WHOLE module also provide `isWebNow`, `isDeskNow`, `WEB_QUERY`, `DESK_QUERY`, as `routes.test.jsx` does), or (b) stub the media: `window.matchMedia = (query) => ({ matches: [WEB_QUERY, DESK_QUERY].includes(query), addEventListener() {}, removeEventListener() {} })` and `delete window.matchMedia` in `afterEach`. Without `matchMedia` (jsdom) the mode is mobile and the phone frame is a 390 column (`data-frame="column"`); `matches: query === "(max-width: 480px)"` gives the filled phone column (`data-frame="fill"`). A LEAF test never needs this: the leaf is either phone or web by itself.
- A page that reads `useParams()` needs a route: `<MemoryRouter initialEntries={["/jobs/141"]}><Routes><Route path="/jobs/:id" element={<MobileSoloJob />} /></Routes></MemoryRouter>`.
- Unit tests import their leaf FILE directly (`./MobileSoloJobs.jsx`), never the lazy switch file; `routes.test.jsx` mocks every leaf (so a half-written leaf never breaks it).
- Wait for data with `await screen.findBy…` / `waitFor`; the mock answers on the next tick.

Complete minimal test of a PHONE leaf page (run and passing against the code as built, with the page of section 6.6 saved as `src/features/jobs/mobile/MobileSoloJobs.jsx`; NOTE it fails on today's placeholder, which draws no jobs; file `src/features/jobs/mobile/solo.test.jsx`):

```jsx
// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import MobileSoloJobs from "./MobileSoloJobs.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/mobile/VoiceOverlay.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(cleanup);

function show(ui, { lang = "en", path = "/jobs" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle">{ui}</StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("MobileSoloJobs", () => {
  it("lists the jobs and shows the dock", async () => {
    show(<MobileSoloJobs />);
    expect(await screen.findAllByRole("link", { name: /Sharma/ })).not.toHaveLength(0);
    expect(screen.getByRole("button", { name: "Speak" })).toBeTruthy();
  });
});
```

Complete minimal test of a WEB leaf page (run and passing; same helpers, `WebShell` and `VoicePanel` instead; file `src/features/jobs/web/solo.web.test.jsx`):

```jsx
// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import WebSoloJobs from "./WebSoloJobs.jsx";

const world = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({
  useSession: () => ({ status: "in", me: world.me, logout: vi.fn(), setMode: vi.fn() }),
}));
vi.mock("@/features/voice/web/MicPermissionDialog.jsx", () => ({ default: () => null }));

beforeEach(async () => {
  freshWorld();
  setMockDelay(0);
  const { token: _token, ...me } = await loginAs("imran");
  world.me = me;
});
afterEach(cleanup);

function show(ui, { lang = "en", path = "/jobs" } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LanguageProvider initial={lang}>
        <MemoryRouter initialEntries={[path]}>
          <StaticVoice name="idle">{ui}</StaticVoice>
        </MemoryRouter>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("WebSoloJobs", () => {
  it("draws the table and the voice panel", async () => {
    show(<WebSoloJobs />);
    expect(await screen.findAllByText(/Sharma/)).not.toHaveLength(0);
    expect(screen.getByRole("textbox", { name: "Sentence" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
  });
});
```

Biome (`biome check .`) is strict about the ORDER of the names inside an import (`WTHead` sorts before `WTh`) and the format of a long JSX line, and rejects an unused import and an array-index key: run `npx biome check --write <file>` from the repo root before you finish. Both examples above passed biome unchanged (`_token` is the allowed unused-variable form).

---

## 13. Verification recipes

Tools: `T=<scratch>/tools` (see `$T/README.md`). The canvas (4310), the app dev server (5173, live API behind `/api`) and the API (8080) are already running: never start, stop or rebuild them. Write captures only under `…/scratchpad/tmp/<your-unit>/`. Logins: Imran `9000000001:1111`, Meena `9000000002:2222`, Raju `9000000003:3333`, Salim `9000000004:4444`.

`fidelity.mjs compare` writes `<out>/artboard.png`, `app.png`, `diff.png`, `artboard.json`, `app.json`, `report.txt`. Read the two PNGs with the Read tool side by side, then `report.txt`. The report prints the layout-mode media seen by the app (`{"web":false,…}` on the phone, `{"web":true,…}` on the web): check it says the mode you meant. Differences that are ancestors of the artboard's own frame (the board is 980 wide or the artboard is on a black canvas: `size: 980x844 | 390x844`, `borderTopColor: rgb(0, 0, 0)`) are board noise, not app differences; texts present only on the artboard that are SAMPLE DATA (names, amounts, dates) are expected because the live data differs.

Flags: `--file <canvas file>` (`en-…` or `hi-…`), `--url <app url>`, `--login <mobile>:<otp>`, `--lang en|hi`, `--out <dir>`, `--w/--h` (viewport; default the artboard's frame: 390x844 phone, 1440 web), `--full` (whole page height), `--touch` (pointer: coarse, hover: none, mobile: the phone or tablet design), `--wait <ms>`, and `--do <step>` REPEATABLE, run in order on the APP page before the capture: `click:<selector>`, `fill:<selector>=<value>`, `press:<key>`, `wait:<ms>`, `hover:<selector>`, `scroll:<selector>`, `eval:<js>`, `goto:<url>` (Playwright selectors: `text=Jobs`, `role=button[name="Speak"]`, css).

Phone artboard, English (solo Jobs; `--touch` so the phone design and touch behaviour apply):

```
node $T/fidelity.mjs compare --file en-imran-jobs.dc.html --url http://localhost:5173/jobs --login 9000000001:1111 --lang en --touch --out $S/tmp/<unit>/imran-jobs-en
```

Phone artboard, Hindi, in a state the dock opens (checked: the Hindi text box label is found):

```
node $T/fidelity.mjs compare --file hi-type-mode.dc.html --url http://localhost:5173/jobs --login 9000000001:1111 --lang hi --touch --do 'click:role=button[name="लिखें"]' --do wait:300 --out $S/tmp/<unit>/type-mode-hi
```

A voice state by preview name (see 11.7; phone sheets, dock states):

```
node $T/fidelity.mjs compare --file en-type-mode.dc.html --url "http://localhost:5173/jobs?voice=type" --login 9000000001:1111 --lang en --touch --do wait:300 --out $S/tmp/<unit>/type-en
```

Web artboard, Hindi, whole page (1440 wide, no `--touch`):

```
node $T/fidelity.mjs compare --file hi-web-imran-jobs.dc.html --url http://localhost:5173/jobs --login 9000000001:1111 --lang hi --full --out $S/tmp/<unit>/web-imran-jobs-hi
```

Web voice panel in a state (the board is 1600 wide; `?voice=<name>` needs a signed-in page that has a `VoicePanel`):

```
node $T/fidelity.mjs compare --file en-web-voice-states.dc.html --url "http://localhost:5173/jobs?voice=listening18" --login 9000000001:1111 --lang en --out $S/tmp/<unit>/panel-listening
```

(where `S=<scratch>`). Other examples that work against the code as built: a team phone page `--login 9000000003:3333 --url http://localhost:5173/jobs --file en-raju-jobs.dc.html --touch`; a manager page `--login 9000000002:2222 --url http://localhost:5173/home --file en-meena-home.dc.html --touch`; a manager web page `--url http://localhost:5173/jobs?view=board --file en-web-meena-board.dc.html`; the public passport (no login) `--url http://localhost:5173/p/<token> --file en-raju-passport.dc.html --touch` (the token is `passport_token` of `api.myWork()`); a pushed phone job `--url http://localhost:5173/jobs/141`. Use `node $T/artboard.mjs jsx|texts|skeleton-diff|links` to read the artboard (`texts <name>` pairs EN and HI strings; start every screen from `jsx`).

DEV galleries to compare with their boards: `http://localhost:5173/dev/kit` (every kit part in every variant), `/dev/replies` (phone reply sheets, board `en-replies`), `/dev/voice-states` (web panel, board `en-web-voice-states`, 1600 wide), `/dev/dock` (the phone dock; needs a signed-in session; `?voice=type|nomic|idle`).

Behaviour checks: `cd frontend && npx vitest run <your test file>`; lint a file set: `cd <repo> && npx biome check <your files>`; the whole gate: `npm run check` at the repo root.
