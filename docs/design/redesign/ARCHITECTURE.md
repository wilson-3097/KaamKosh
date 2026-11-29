# KaamKosh frontend redesign: build architecture

Written 28 Nov 2026 from the nine specs in this folder (`design-mobile-start.md`, `design-mobile-voice.md`, `design-mobile-imran.md`, `design-mobile-shop.md`, `design-web-start-voice.md`, `design-web-imran.md`, `design-web-raju.md`, `design-web-meena.md`, `frontend-map.md`, `api-map.md`) and the code at commit `ed608ab`.

Paths: `REPO = <repo>`, `FE = REPO/frontend`, `SRC = FE/src`, `SP = <scratch>`, `T = SP/tools`. Every path below that starts with `src/` means `FE/src/`.

How to read this: sections 1 to 7 are the rules; section 8 is who builds what (4 foundation steps in order, then 11 parallel units with disjoint files); section 9 is how a screen is proven done; section 10 is what is still undecided, each with the answer to build to unless the owner says otherwise.

The one rule above all others: **the markup between `<x-dc>` and `</x-dc>` of an artboard is the design.** Start every screen and every kit part from `node $T/artboard.mjs jsx <file.dc.html>`; never retype a style. The design specs explain and name things; when a spec and the generated JSX disagree, the JSX (the artboard) wins.

Count to hold: 53 artboards per language (32 phone-width, 21 web), 106 files. Section 4.3 lists where each one is built.

---

## 1. Styling

### 1.1 The approach

- The app is inline-styled, like the artboards. A component carries React style objects whose properties and values are the artboard's, in the artboard's order. Colours and shadows are written as the token variable when a token owns that exact value (`var(--ink)`, `var(--primary)`, `var(--success-soft)`, `var(--info-soft-dark)`, `var(--shadow-xs)`, `var(--shadow-primary)`), and as the literal otherwise (`#d4d4d4`, `#3a3a3a`, `rgba(16,16,16,0.5)`, `#0f766e55`). This is exactly what `artboard.mjs jsx` prints: do not "improve" it.
- **No reset.** The artboards render on the browser's default box model (`content-box`, `line-height: normal`, default button and input styles). The app must too, or sizes move: a `36px` reply circle with a 1px border is 38px, a `22px` kbd is 24px, a table cell of `height: 36px; padding: 6px 16px` is 48px (list in `design-web-raju.md` "Box-model traps"). So Tailwind's preflight is NOT loaded. Nothing global may set `box-sizing`, `line-height`, `font-size` or a border colour.
- Tailwind stays installed (decision) but only its utilities layer is imported, and no artboard value is ever turned into a utility class. In practice the new UI uses zero Tailwind classes; `VisuallyHidden` is the artboards' own inline style.
- What an inline style cannot say lives in ONE stylesheet, `src/index.css`, as a short list of named classes with the prefix `kk-` (1.5). A class never changes a resting computed value that the artboard draws: it only adds states (focus, hover, pressed, disabled), motion, scrolling and safe-area padding.

### 1.2 Conventions for style objects

1. One component per file; its styles are module constants above the component, upper-case, frozen by convention (never mutated):
   ```js
   const ROW = { display: "flex", alignItems: "center", gap: "12px", padding: "12px 0", textDecoration: "none", color: "var(--ink)" };
   const ROW_NEXT = { ...ROW, borderTop: "1px solid var(--line)" };   // the artboard's "later rows" string
   ```
   Values are strings with units, as generated (`"12px"`, `"600"`, `"1"`): do not convert to numbers.
2. A variant is a named constant holding the WHOLE verbatim style of that variant, picked from a map: `const BY = { primary: BTN_PRIMARY, secondary: BTN_SECONDARY }`. When two artboard strings differ by one property, write both constants (spread the first, override the property) and say so in a comment naming both artboards. Never compute a px value from a prop (`height: size`), except where the artboard itself does (bar widths in %, bar heights in px, progress width).
3. A component accepts `style` only to add layout that its parent's artboard markup puts on it (`flex: "1 1 0"`, `alignSelf`, `margin`): `style={{ ...BASE, ...style }}`. It never accepts colour or size overrides; a new look is a new variant.
4. Near-duplicates stay separate. The specs' "do not merge" tables are binding: `PageTitle22` vs `PageTitle24`, body gap 12 vs 14, bottom-sheet gap 16 vs 14, pending banner padding `12px 16px` vs `14px 16px`, month label 56px vs 80px, ReplyHead56 vs ReplyHead44, mobile Badge 32 vs web Badge 24, and so on.
5. Element choice: the prototype's `<a href="x.dc.html">` becomes a router `<Link>` (navigation) or `<button type="button">` (action) with the SAME style object. When a drawn `<a>`/`<div>` becomes a `<button>`, add `className="kk-btn-reset"` (1.5) so the browser's button defaults do not leak into properties the artboard string does not set; the inline style still wins for everything it does set.
6. Icons: `<Icon name size stroke strokeWidth />` only, with the size, stroke and stroke-width the generator printed (they differ per use: `triangle-alert` is 18/1.75 in an error line and 16/2 in a badge).
7. Shared constants that more than one kit file needs live in `src/components/ts/tokens.js`: `FONT = "Inter, 'Noto Sans Devanagari', system-ui, sans-serif"`, `SERIF = "'Instrument Serif', 'Iowan Old Style', Georgia, serif"`, `SCRIM = "rgba(16,16,16,0.5)"`, `SCRIM_WEB = "rgba(16,16,16,0.55)"`, `PANEL_GRADIENT = "linear-gradient(180deg, var(--shell-raised), var(--shell-high))"`, and the tone tables of 2.2. Page-only styles stay in the page file.
8. Test hooks stay `data-*` attributes (`data-job`, `data-update`, `data-part`, `data-tone`, `data-state`); tests never assert a class name or a style string (fidelity is checked by the tool of section 9, behaviour by vitest).

### 1.3 Tokens

The generated stylesheet `$T/out/tokens.css` is the source: every Tessera light token, the teal primary family the artboard script derives, the dark values the web voice panel draws, spacing, radius, control sizes, shadows and type. It is pasted as the first block of `src/index.css` (do not hand-edit values; regenerate with `node $T/artboard.mjs icons` / the tokens generator if the canvas changes). Complete content:

```css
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

  --shadow-xs: 0 1px 2px rgba(16,16,16,0.05);
  --shadow-sm: 0 1px 2px rgba(16,16,16,0.06), 0 2px 6px rgba(16,16,16,0.04);
  --shadow-md: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08);
  --shadow-primary: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22);

  --font-sans: "Inter", "Noto Sans Devanagari", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-display: "Instrument Serif", "Iowan Old Style", Georgia, serif;
  --text-display-xl: 400 72px/68px var(--font-display);
  --text-display-lg: 400 48px/48px var(--font-display);
  --text-display-md: 400 32px/36px var(--font-display);
  --text-display-sm: 400 24px/28px var(--font-display);
  --text-title-lg: 600 24px/32px var(--font-sans);
  --text-title-md: 600 18px/24px var(--font-sans);
  --text-title-sm: 500 16px/24px var(--font-sans);
  --text-body-md: 400 14px/20px var(--font-sans);
  --text-body-md-strong: 500 14px/20px var(--font-sans);
  --text-body-sm: 400 12px/16px var(--font-sans);
  --text-body-sm-strong: 600 12px/16px var(--font-sans);
  --text-metric-lg: 600 36px/40px var(--font-sans);
  --text-metric-md: 600 24px/32px var(--font-sans);
}
```

Notes on the names: the hole names of the artboard script map as `primary` -> `--primary`, `primarySoft` -> `--primary-soft`, `primaryLine` -> `--primary-line`, `primaryText` -> `--primary-text` (also `--link`), `primaryMid/Light/Pale/Tint/Mist` -> `--primary-mid/-light/-pale/-tint/-mist`, `pDarkSoft/Line/Text` -> `--primary-dark-soft/-line/-text`, `primaryShadow` -> `--shadow-primary`. `--primary-hover` and `--primary-pressed` are not drawn anywhere; they exist only for the state classes of 1.5. Literals with no token stay literal: `#d4d4d4`, `#3a3a3a`, `#0f766e55`, `#0f766e33`, both scrims, radius `10px` and `3px`.

Tailwind theme entries (decision): after the token block, `@theme inline { --color-ink: var(--ink); --color-ink-muted: var(--ink-muted); --color-primary: var(--primary); --color-surface: var(--surface); --color-line: var(--line); --color-shell: var(--shell); --color-danger-text: var(--danger-text); --font-sans: var(--font-sans); }` (enough for the rare utility in a test stand-in). The token variables themselves are plain unlayered `:root` declarations, so they beat any default Tailwind theme variable of the same name (`--radius-md`, `--shadow-xs`).

### 1.4 Fonts

Decision: **self-hosted, the same files the artboards load.** The artboards link `https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap`. Foundation step F1 fetches that stylesheet once with a current Chrome user agent, downloads the `woff2` files it names for the `latin`, `latin-ext` and `devanagari` subsets into `src/assets/fonts/`, and copies its `@font-face` rules (family names, weights, `unicode-range`, `font-display: swap`) into `src/index.css` with `url("./assets/fonts/<file>.woff2")`. Reasons: identical glyph metrics to the artboards (the fidelity tool compares text boxes), no third-party request, and the PWA precache already takes `woff2`. Fallback if the download is not possible in the build environment: the devDependencies `@fontsource/inter`, `@fontsource/noto-sans-devanagari`, `@fontsource/instrument-serif` (400/500/600 and serif 400 + italic) imported from `src/main.jsx`; say so in the hand-over because sub-pixel text widths may then differ from the artboards. Only weights 400, 500, 600 exist: never write 700 (`<b>` job numbers in `web-meena-*` ask for bold and render at 600; give them `fontWeight: "600"`).

Instrument Serif is used in four places only: the phone empty state ("No jobs yet", 32/36), the web empty hero (48/48), the auth hero headline (64/62 with one `<i>` word) and the passport name (48/48 phone, 72/68 web). It has no Devanagari glyphs; Hindi words fall through the stack exactly as in the hi artboards. Do nothing special.

### 1.5 `src/index.css` after the rewrite (the whole file, in this order)

1. `@layer theme, utilities;` then `@import "tailwindcss/theme.css" layer(theme);` and `@import "tailwindcss/utilities.css" layer(utilities);`. **No** `@import "tailwindcss"` (that would load preflight), no `tw-animate-css`, no shadcn variable block, none of the old `@theme` palette.
2. The `@font-face` rules (1.4).
3. The token block (1.3) and the small `@theme inline` map.
4. The artboards' own helmet rules, verbatim:
   ```css
   body{margin:0}
   a{color:#0c615a}a:hover{color:#0a4f49}
   textarea::placeholder,input::placeholder{color:#707070}
   .dk::placeholder{color:#a6a6a6}
   ```
5. Document rules that draw nothing: `html{-webkit-text-size-adjust:100%;text-size-adjust:100%;-webkit-tap-highlight-color:transparent}`, `body{background:var(--shell);font-family:var(--font-sans);color:var(--ink);overscroll-behavior-y:none}`, `button,a,[role="button"]{touch-action:manipulation}`. (Every shell root sets its own font-family and colour inline as drawn; the body rule only covers the instant before React mounts.)
6. The named classes. This is the complete list; a unit that needs another one reports it (8.4), it does not add it.

| Class | Rule | Used for |
|---|---|---|
| `kk-btn-reset` | `appearance:none;background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;text-align:inherit;cursor:pointer` | a drawn `<a>`/`<div>` that must be a `<button>` |
| `:focus-visible` (global) | `outline:2px solid var(--focus);outline-offset:2px` | every control. This is the one focus style the canvas draws (the focused "No" on `web-meena-cost`: `outline: 2px solid #0f766e; outline-offset: 2px`). Inputs that carry `outline-offset: -2px` inline (phone 56px fields) get the ring inside their shell, as intended |
| `kk-field` | `.kk-field:focus-within{outline:2px solid var(--focus);outline-offset:2px}` `.kk-field :is(input,select,textarea):focus-visible{outline:none}` | web label-shells whose input has `border: 0` (search, month select, web auth fields, dark composer, ask composer) |
| `kk-hover-primary` | `@media(hover:hover){.kk-hover-primary:hover{background-color:var(--primary-hover)!important;border-color:var(--primary-hover)!important}}` `.kk-hover-primary:active{background-color:var(--primary-pressed)!important;border-color:var(--primary-pressed)!important}` | primary buttons, mic, stop |
| `kk-hover-surface` | hover/active `background-color:var(--surface-hover)!important` | secondary and ghost buttons, light rows, pills on white |
| `kk-hover-dark` | hover/active `background-color:var(--shell-high)!important` | dark panel buttons, dark rows, nav pills, dark chips |
| `kk-disabled` | `.kk-disabled,[aria-disabled="true"].kk-can-disable,button:disabled{opacity:.5;cursor:not-allowed}` (and no hover) | every disabled or busy control |
| `kk-scroll` | `overflow-y:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:none` + `.kk-scroll::-webkit-scrollbar{display:none}` + `.kk-scroll>*{flex-shrink:0}` | the phone sheet body (the artboard's `overflow: hidden` is the static frame; the app scrolls there) and a tall bottom sheet |
| `kk-safe-top` | `padding-top:calc(var(--pt) + env(safe-area-inset-top))!important` | phone headers; the element sets `--pt` inline to its drawn top padding (`14px`, `40px`), so nothing changes without an inset |
| `kk-safe-bottom` | `padding-bottom:max(var(--pb), env(safe-area-inset-bottom))!important` | dock (`--pb:20px`), bottom sheet (`24px`), chat composer (`20px`), footless bodies (`20px`/`28px`) |
| `kk-sheet-up` | `animation:kk-sheet-up 200ms ease-out` (translateY(100%) -> none) | bottom sheet entry |
| `kk-fade-in` | `animation:kk-fade-in 200ms ease-out` | scrim, web dialog, popovers |
| `kk-dot` + `kk-dot-2`, `kk-dot-3` | `animation:kk-dot 1.2s ease-in-out infinite` (opacity 1 -> .35 -> 1), delays 0 / .2s / .4s | the three "Saving" dots (phone and web); the drawn colours are the resting frame |
| `kk-rec` | `animation:kk-rec 1s steps(2,jump-none) infinite` (opacity 1 / .35) | the recording dot |
| `kk-bar` | `transition:height 70ms linear` | web level bars |
| `kk-progress` | `transition:width 1s linear` | listening progress fill |
| `html[data-still] *`, `@media (prefers-reduced-motion: reduce)` | `animation:none!important;transition:none!important` | reduced motion, and the fidelity captures (section 9 sets `data-still`) |

Keyframes `kk-sheet-up`, `kk-fade-in`, `kk-dot`, `kk-rec` are declared at the end of the file. Every animation ends on (or rests at) the drawn frame. `!important` appears only in state, scroll and safe-area rules, because an inline style otherwise wins.

Also changed with the stylesheet (F1): `FE/index.html` `<meta name="theme-color" content="#101010">`; `vite.config.js` manifest `background_color` and `theme_color` `#101010`; `public/favicon.svg`, `favicon-48.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` redrawn as the brand mark (teal `#0f766e` rounded square, radius 10/40 of the side, white `mic` icon at 22/40, stroke 2). `src/lib/utils.js` `cn()` becomes plain `clsx` (the tailwind-merge class groups named the old tokens). Removed from `package.json`: `lucide-react`, `tw-animate-css`, `class-variance-authority`, `tailwind-merge`. Kept: `radix-ui` (Dialog only, for focus trap and Escape in overlays, see 3.5).

---

## 2. The shared kit: `src/components/ts/`

"ts" = Tessera. Rule for membership: a part is in the kit when two or more work units draw it; a part only one unit draws lives in that unit's folder. Every kit file is written in foundation step F1 by lifting from generated JSX of the artboard named in the "Lift from" column, and is read-only afterwards. Phone-width parts are in `ts/m/`, web parts in `ts/w/`, the dark panel parts in `ts/w/dark/`; the two platforms never share a part unless the artboard strings are identical. Barrel files `ts/index.js`, `ts/m/index.js`, `ts/w/index.js` export everything by name.

The style strings in the tables of 2.3 to 2.5 are quoted from the specs with the literal hex values, to identify each variant; the code carries what the generator prints for the same element (token variables in place of those literals). If a quoted string and the generated JSX differ, the generated JSX is right.

### 2.1 Icons: `src/components/ts/Icon.jsx` + `src/components/ts/iconNodes.js`

`iconNodes.js` is a copy of `$T/out/iconNodes.js` (generated: `export const ICON_NODES = { name: [[tag, attrs], ...] }`, the exact paths the artboards draw). `Icon.jsx`:

```jsx
export function Icon({ name, size = 24, stroke = "currentColor", strokeWidth = 2, fill = "none", style }) {
  const nodes = ICON_NODES[name];   // unknown name: render nothing and console.error in DEV
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none", ...style }}>
      {nodes.map(([Tag, attrs], i) => <Tag key={i} {...attrs} />)}   {/* biome-ignore noArrayIndexKey: fixed path lists */}
    </svg>
  );
}
```

The 40 names (the lucide name where the paths match lucide, else descriptive): `mic, mic-off, check, calendar, shield-check, wallet, chevron-right, chevron-left, user, users, user-check, volume-2, send, chart-column, package, triangle-alert, list, keyboard, clock, wrench, undo-2, plus, zap, store, car, message-circle, pencil, x, circle-help, search, indian-rupee, rotate-ccw, lock, history, square, wifi-off, link, hash, log-out, languages`. `car` and `user-check` are the canvas's own drawings, not lucide's. `lucide-react` is no longer imported anywhere.

### 2.2 Tones: `src/components/ts/tokens.js`

```js
export const TONE = {            // light: phone badges, reply heads, web badges, stat icon chips
  success: { soft: "var(--success-soft)", line: "var(--success-line)", text: "var(--success-text)" },
  info:    { soft: "var(--info-soft)",    line: "var(--info-line)",    text: "var(--info-text)" },
  warning: { soft: "var(--warning-soft)", line: "var(--warning-line)", text: "var(--warning-text)" },
  danger:  { soft: "var(--danger-soft)",  line: "var(--danger-line)",  text: "var(--danger-text)" },
  primary: { soft: "var(--primary-soft)", line: "var(--primary-line)", text: "var(--primary-text)" },
  neutral: { soft: "var(--surface-subtle)", line: "var(--line)",       text: "var(--ink-muted)" },
};
export const TONE_DARK = {       // the web voice panel's reply chips (dark values on the shell)
  success: { soft: "var(--success-soft-dark)", line: "var(--success-line-dark)", text: "var(--success-text-dark)" },
  info:    { soft: "var(--info-soft-dark)",    line: "var(--info-line-dark)",    text: "var(--info-text-dark)" },
  warning: { soft: "var(--warning-soft-dark)", line: "var(--warning-line-dark)", text: "var(--warning-text-dark)" },
  danger:  { soft: "var(--danger-soft-dark)",  line: "var(--danger-line-dark)",  text: "var(--danger-text-dark)" },
  primary: { soft: "var(--primary-dark-soft)", line: "var(--primary-dark-line)", text: "var(--primary-dark-text)" },
  neutral: { soft: "var(--shell-overlay)",     line: "var(--shell-line)",        text: "#d4d4d4" },
};
```

### 2.3 Parts shared by both platforms (`src/components/ts/`)

| File | Export and props | Variants and verbatim styles | Lift from |
|---|---|---|---|
| `Icon.jsx`, `iconNodes.js`, `tokens.js` | above | | generated |
| `VisuallyHidden.jsx` | `VisuallyHidden({ children })` | `position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)` | `en-imran-chat` |
| `Avatar.jsx` | `Avatar({ name, size, as, ...rest })`, letter = `initial(name)` from `lib/format.js` | common: `display: inline-flex; align-items: center; justify-content: center; border-radius: 999px; background: #ecf4f3` + per size: **48** `width/height 48px; font-size: 18px; font-weight: 600` (phone header button adds `color: #141414; border: 0; font-family: inherit; text-decoration: none; cursor: pointer`), **40** font 19px (web menu), **36** font 17px (web account pill, web timeline), **32** font 15px (web Confirmed card), **28** font 13px (web table cells, board cards, team rows). Copy each size's string from its artboard; do not derive | `en-imran-jobs`, `en-web-imran-menu`, `en-web-raju-job141`, `en-web-meena-home` |
| `Modal.jsx` | `Modal({ open, onClose, host, label, labelledBy, scrim, children })` | behaviour only, no look of its own: Radix `Dialog` portalled into `host` (the phone column or the web root), focus trap, Escape and scrim call `onClose`; `scrim` is the style object to draw (`SCRIM` phone, `SCRIM_WEB` web) and `scrimTap = "close" | "none"` | logic from the old `components/kk/Sheet.jsx` |
| `Popover.jsx` | `Popover({ open, onClose, anchorRef, focusKey, children, ...divProps })` | non-modal layer for the web account menu and the reason menu: Escape and outside pointerdown close, focus moves in on open and returns to the anchor on close (rules of the old `Popup`), no scrim | logic from the old `Popup` |
| `useKeyboardInset.js` | `useKeyboardInset()` | `innerHeight - visualViewport.height - visualViewport.offsetTop`, listens to resize/scroll (kept from `NameEditor.jsx`) for sheets that hold an input | old code |

### 2.4 Phone-width parts (`src/components/ts/m/`)

Shared values: every text is 16px or larger; buttons `font-size: 16px; font-weight: 600`; button icon 20/2; badge icon 16/2; row icons 18/1.75.

| File | Export and props | Variants and verbatim styles | Lift from |
|---|---|---|---|
| `MButton.jsx` | `MButton({ variant, size, flex, align, icon, as, to, busy, ...rest })` | **primary 56**: `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap`. **secondary 56**: same with `background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05)`. **size 48**: either with `height: 48px` (pending "Mark received", home "OK", "All job cards", "Share my work page"). **ghost 48**: `height: 48px; background: transparent; border: 1px solid transparent`, no shadow ("Cancel" in the reason sheet; copy from `en-meena-job137`). `flex` prefixes `flex: 1 1 0`. `align="start"` appends `justify-content: flex-start` (reason options). Classes: `kk-hover-primary` / `kk-hover-surface`, `kk-disabled` when `disabled` or `busy` (`aria-busy`) | `en-reply-saved`, `en-mic-permission`, `en-imran-pending`, `en-meena-job137` |
| `MIconButton.jsx` | `MIconButton({ variant, icon, label, ...rest })` | **ghost40** (Edit): `display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; margin: -8px -8px -8px 0; border: 0; border-radius: 8px; background: transparent; cursor: pointer`, `pencil` 18/1.75 `#5c5c5c`. **square56** (Speak instead): `...width: 56px; height: 56px; flex: none; border-radius: 8px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05); color: #141414`, `mic` 24/1.75 | `en-imran-job`, `en-type-mode` |
| `MBadge.jsx` | `MBadge({ tone, icon, children })` | `display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; box-sizing: border-box; border-radius: 6px; border: 1px solid <line>; background: <soft>; color: <text>; font-size: 16px; font-weight: 500; white-space: nowrap`; six tones from `TONE`; icon 16/2 in the text colour | `en-raju-job141` |
| `MBackLink.jsx` | `MBackLink({ to, state, children })` | `align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; height: 48px; margin: -8px 0 -4px -6px; padding-right: 8px; color: #141414; text-decoration: none; font-size: 16px; font-weight: 500`, `chevron-left` 22/1.75 | `en-otp` |
| `MTitles.jsx` | `PageTitle24`, `PageTitle22`, `ListTitle22({ count })`, `SheetTitle22`, `SectionTitle17({ top })`, `CardTitle17`, `CardSubtitle16` | PageTitle24 `h1` `margin: 0; font-size: 24px; line-height: 1.3; font-weight: 600; color: #141414`; PageTitle22 same at 22px; ListTitle22 `h1` `margin: 0; font-size: 22px; font-weight: 600` with count span `color: #5c5c5c; font-weight: 500`; SheetTitle22 `h2` `margin: 0; font-size: 22px; font-weight: 600` (+ `text-align: center` variant on the permission sheet); SectionTitle17 `font-size: 17px; font-weight: 600; margin-top: 4px` (solo job) or `6px` (shop job "Updates"); CardTitle17 `font-size: 17px; font-weight: 600`; CardSubtitle16 `font-size: 16px; color: #5c5c5c` | `en-imran-job`, `en-raju-jobs`, `en-raju-job141`, `en-imran-hisaab` |
| `MCard.jsx` | `MCard({ pad, gap, style, as, children })` | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: <pad>; display: flex; flex-direction: column; gap: <gap>`; allowed pairs only: 16/4 (day card), 16/12, 16/10, 20/8, 20/14, 20/6, 14/2 (passport stat) | `en-imran-jobs`, `en-meena-home`, `en-imran-hisaab` |
| `MRowList.jsx` | `MRowList({ pad })`, `MFieldRow({ label, first, children })`, `MVisitRow({ date, work, amount, first })` | list `border: 1px solid #ebebeb; border-radius: 12px; padding: 4px 16px` (fields) or `2px 16px` (visits, my work); field row `display: flex; gap: 12px; padding: 10px 0; align-items: baseline` (+ `border-top: 1px solid #ebebeb` when not first), label `flex: none; width: 104px; font-size: 16px; color: #5c5c5c`, value `flex: 1; min-width: 0; font-size: 16px; font-weight: 500; color: #141414`; visit row `display: flex; align-items: center; gap: 12px; padding: 10px 0`, date `flex: none; width: 76px; font-size: 16px; color: #5c5c5c`, work `flex: 1; min-width: 0; font-size: 16px; font-weight: 500`, amount `font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap` | `en-imran-saved`, `en-imran-history`, `en-raju-job141` |
| `MJobCard.jsx` | `MJobCard({ job, to, state })` | `display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff; text-decoration: none; color: #141414`; row 1 number `font-size: 16px; font-weight: 600; color: #5c5c5c; font-variant-numeric: tabular-nums` + title 18/600; work line 16px; meta `display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; font-size: 16px; color: #5c5c5c` (user + assignee, calendar + due); badge row `display: flex; flex-wrap: wrap; gap: 6px` (status, then Late) | `en-raju-jobs`, `en-meena-overdue` |
| `MPending.jsx` | `MPendingBanner({ to, amount, jobs, pad })`, `MPendingRow({ to, amount, jobs })` | banner `display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 12px; background: #fdf1ca; border: 1px solid #ebd9a0; text-decoration: none; color: #141414` (`pad="14px 16px"` on manager home), `clock` 22/1.75, label 16/500, value 17/600, `chevron-right` 20/1.75; row = white card `padding: 16px 20px` with 44px amber disc (`clock` 22/2), label 16 muted, metric 24/32, count, chevron | `en-imran-jobs`, `en-meena-home`, `en-imran-hisaab` |
| `MMetric.jsx` | `MetricLg({ tabular })`, `MetricMd` | Lg `font-size: 36px; line-height: 40px; font-weight: 600; letter-spacing: -0.02em` (+ `font-variant-numeric: tabular-nums` on Hisaab, not on Pending); Md `font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums` | `en-imran-pending`, `en-imran-hisaab` |
| `MBars.jsx` | `MRankBarRow({ label, count, amount, pct })`, `MMonthBarRow({ label, labelWidth, earned, spent, earnedPct, spentPct })`, `MLegend` | rank: head `display: flex; align-items: baseline; gap: 8px` (label `flex: 1; font-size: 16px; font-weight: 500`, count muted, amount `font-size: 16px; font-weight: 600; width: 84px; text-align: right`), track `height: 10px; border-radius: 999px; background: #f7f7f7`, fill teal. month: label `flex: none; width: 56px` (solo) or `80px` (shop), bars 14px radius 4 teal / `#f97316`, value `flex: none; width: 76px; text-align: right; font-size: 16px; font-weight: 500; font-variant-numeric: tabular-nums`. legend swatch 12px radius 3 | `en-imran-hisaab`, `en-meena-hisaab`, `en-raju-passport` |
| `MNote.jsx` | `MNote({ tone, icon, children })` | radius 8, `padding: 10px 12px`, icon 18/1.75; tones success, neutral, primary | `en-raju-job141`, `en-salim-history` |
| `MSheet.jsx` | `MBottomSheet({ open, onClose, scrimTap, gap, label, labelledBy, children })`, `MGrabber` | scrim `position: absolute; inset: 0; background: rgba(16,16,16,0.5)`; sheet `position: absolute; left: 0; right: 0; bottom: 0; background: #ffffff; border-radius: 16px 16px 0 0; padding: 10px 20px 24px; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); display: flex; flex-direction: column; gap: 16px` (`gap="14px"` on the history-shop and reason sheets); grabber `align-self: center; width: 40px; height: 4px; border-radius: 999px; background: #dbdbdb`. Uses `Modal` with the column as host; classes `kk-sheet-up`, `kk-safe-bottom` (`--pb: 24px`), and `max-height: calc(100% - 48px)` + `kk-scroll` (undrawn, needed for long lists) | `en-reply-saved`, `en-salim-history` |
| `MReply.jsx` | `ReplyHead56({ tone, icon, title, subtitle })`, `ReplyLine({ size })`, `SpeakingRow({ onStop })`, `HeardLine`, `PickRow({ title, subtitle, onClick })` | head row `display: flex; align-items: center; gap: 14px`, circle `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; flex: none; border-radius: 999px; background: <soft>; border: 1px solid <line>`, icon 28/2, title 22/600 (+ subtitle 16 muted in a column, shop history); line `margin: 0; font-size: 19px; line-height: 1.45; color: #141414` or `size="18"`: `font-size: 18px; line-height: 1.5` (errors); speaking `display: flex; align-items: center; gap: 8px; color: #0c615a; font-size: 16px; font-weight: 500`, `volume-2` 20/1.75 (a `<button className="kk-btn-reset">`); heard `display: flex; gap: 8px; font-size: 16px; color: #5c5c5c`, `mic` 18/1.75; pick row `display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 8px 14px; border-radius: 8px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; text-align: left; cursor: pointer`, title 16/600, subtitle 15px muted (as drawn), `chevron-right` 18/1.75 | `en-reply-saved`, `en-network`, `en-imran-history`, `en-replies` |
| `MBrand.jsx` | `BrandMark40`, `BrandHeader` | mark `display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 10px; background: #0f766e`, `mic` 22/2 white; header `padding: 40px 24px 32px; display: flex; flex-direction: column; gap: 10px; color: #ffffff`, wordmark 22/600, tagline 16px `#a6a6a6` | `en-login` |
| `MField.jsx` | `MField({ label, helper, error, children })`, `MInputShell`, `MTextInput`, `MPhoneField({ value, onChange })`, `MErrorLine`, `MTextArea` | label `display: flex; flex-direction: column; gap: 8px; font-size: 16px; font-weight: 500; color: #141414`; shell `display: flex; height: 56px; border: 1px solid #8f8f8f; border-radius: 8px; overflow: hidden; background: #ffffff` (error: `border: 1px solid #d4354f`); input `flex: 1; min-width: 0; border: 0; padding: 0 14px; font-family: inherit; font-size: 18px; color: #141414; background: transparent; outline-offset: -2px`; prefix `display: inline-flex; align-items: center; padding: 0 12px; border-right: 1px solid #ebebeb; color: #5c5c5c; font-size: 18px`; helper `font-size: 16px; font-weight: 400; color: #5c5c5c`; error line `display: flex; align-items: center; gap: 8px; color: #c22f48; font-size: 16px; font-weight: 500` + `triangle-alert` 18/1.75, `role="alert"`; textarea (`rows=3`) `box-sizing: border-box; width: 100%; resize: none; padding: 12px 14px; border: 1px solid #8f8f8f; border-radius: 8px; font-family: inherit; font-size: 17px; line-height: 24px; color: #141414; background: #ffffff`. `MPhoneField` keeps `mobileDigits()` and the 5+5 grouping from the old `Field.jsx` | `en-login`, `en-signup-name`, `en-otp`, `en-type-mode` |

Phone parts that belong to ONE unit and so are NOT in the kit: StepMeter, KindCard, RadioDot, OtpBoxes64, PretendOtpCard (U1); ListeningPanel, ThinkingPanel, MicHaloCircle (U2); DayCard, JobRow, EmptyStatePanel, AsSaidBox, PendingJobCard (U3); TimelineItem, JobHeader, StatTriple, MyWorkRow, Passport parts (U4); TodayBox, CountTile, ConfirmRow, CostRequestCard, Hisaab cards, chat parts (U5). The dock and the menu are foundation (F4, F2).

### 2.5 Web parts (`src/components/ts/w/`)

Shared values: body text 14px, small 13px and 12px; buttons `font-size: 14px; font-weight: 500`, icon 16/2; badges 24px high with icon 14/2.

| File | Export and props | Variants and verbatim styles | Lift from |
|---|---|---|---|
| `WButton.jsx` | `WButton({ variant, size, stretch, icon, as, to, busy, ...rest })` | **secondary 40** `padding: 0 14px`, white, `border: 1px solid #ebebeb`, `box-shadow: 0 1px 2px rgba(16,16,16,0.05)`, 14/500; **secondary 32** `padding: 0 12px`; **primary 40** teal + primaryShadow; **primary 44 block** (login, full width, no icon); **ghost 40** / **ghost 32** transparent; `stretch` adds `flex: 1 1 0`. A `<button>` form appends `font-family: inherit; cursor: pointer` exactly as the artboards do. Copy each string from the named artboards; the declaration order differs between some and must not be normalised | `en-web-imran-jobs` (Export, Received), `en-web-meena-home` (OK all, No, OK), `en-web-login`, `en-web-imran-ask` (Clear) |
| `WIconButton.jsx` | `WIconButton({ variant, icon, label })` | **edit28**: transparent, `pencil` 14; **send40** is in `dark/` | `en-web-imran-customer` |
| `WBadge.jsx` | `WBadge({ tone, icon, children })` | height 24px, radius 6, 13px/600, icon 14/2; six tones from `TONE` | `en-web-raju-job141`, `en-web-meena-board` |
| `WBackLink.jsx` | `WBackLink({ to, children })` | `chevron-left` 16 + label, 14px `#5c5c5c` | `en-web-raju-job141` |
| `WPage.jsx` | `WPageHead({ title, number, subtitle, back, badges, actions })`, `WColumns`, `WMain`, `WSide` | head `display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 24px`; title block `flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 4px`; `h1` `margin: 0; font-size: 24px; line-height: 32px; font-weight: 600`; subtitle `font-size: 14px; color: #5c5c5c`; with `back`: inner column `gap: 6px`, title row `display: flex; flex-wrap: wrap; align-items: center; gap: 10px`; actions `display: flex; flex-wrap: wrap; align-items: center; gap: 8px`. Columns `display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start`; main `flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 16px`; side (`<aside>`) `flex: 1 1 352px; min-width: 0; display: flex; flex-direction: column; gap: 16px` | `en-web-imran-jobs`, `en-web-raju-job141` |
| `WCard.jsx` | `WCard({ pad, gap, style })`, `WCardHead({ title, subtitle, action })` | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: <4|6|8|10|14>px; min-width: 0`; `pad="16px"` gap 14; `pad="18px"` gap 12 + `max-width: 760px` (answer card). Head `display: flex; align-items: center; gap: 12px; flex-wrap: wrap`, text block `flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 2px`, title 16/500, subtitle 14 muted | `en-web-imran-jobs`, `en-web-meena-home` |
| `WTable.jsx` | `WTableFrame`, `WTable({ minWidth })`, `WTh({ align })`, `WTd({ align, highlight })`, `WGroupRow` | frame `overflow-x: auto; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff`; table `width: 100%; min-width: <n>px; border-collapse: collapse; font-family: inherit`; `thead` `background: #f7f7f7`; th 36px high 13/500 muted nowrap; td `height: 36px; padding: 6px 16px` + bottom rule (content-box: 48px rows); highlighted td `background: #ecf4f3`; group row `#f7f7f7` | `en-web-imran-jobs`, `en-web-raju-jobs` |
| `WFilters.jsx` | `WFilterPill({ active, count, ...rest })`, `WSegmented({ items, value, onChange })`, `WSearchField({ value, onChange, label, placeholder })`, `WMonthSelect` | pill height 36, `padding: 0 14px`, radius 999; active `background: #ecf4f3; border: 1px solid #c3dddb; color: #0c615a` with white count chip, inactive transparent `#5c5c5c` with `#f7f7f7` chip (chip min-width 22, height 20, 12/600). Segmented tray `padding: 4px; background: #f7f7f7; border: 1px solid #ebebeb; border-radius: 8px`, tab height 32 radius 6, selected white + shadow-xs. Search `label` height 40 (border-box), `border: 1px solid #8f8f8f`, radius 8, `min-width: 220px`, `search` 16, class `kk-field`. Month select `label` height 40 (content-box: 42 outer), `border: 1px solid #ebebeb`, shadow-xs, `calendar` 16, native `<select>` 14/500 | `en-web-meena-late`, `en-web-meena-board`, `en-web-imran-hisaab` |
| `WStats.jsx` | `WStatGroup`, `WStatTile({ label, value, sub, icon, tone, to, small })`, `WStatDivider`, `WMiniStat` | group `display: flex; flex-wrap: wrap; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff`; tile `flex: 1 1 180px; min-width: 0; padding: 18px 20px`; icon chip 28px (content-box, 30 outer) radius 8 in a tone; value `font-size: 28px; line-height: 34px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums` (`small`: the words/dates variant wraps the text in a 20px span, job page only); dashed 1px dividers as zero-width flex items; mini stat label 13 muted + value 22/600 | `en-web-meena-home`, `en-web-raju-job141`, `en-web-imran-hisaab`, `en-web-imran-customer` |
| `WBars.jsx` | `WBarCell({ pct, value })`, `WTwinBarChart({ months })`, `WLegend` | bar cell: 8px track `#f7f7f7`, teal fill `%`, value 72px right 600 tabular; chart `display: flex; gap: 8px; border-bottom: 1px solid #ebebeb; padding-bottom: 8px`, group `flex: 1; min-width: 0`, bars box `height: 220px; display: flex; align-items: flex-end; gap: 10px`, bar `width: 28px; border-radius: 6px 6px 2px 2px`, height `round(value / maxEarned * 180)px`, labels 12/600 and 12 muted; legend swatch 10px radius 3, 13px | `en-web-meena-hisaab`, `en-web-imran-ask` |
| `WPerson.jsx` | `WPersonChip({ name })` | Avatar 28 + name, gap 8 | `en-web-meena-home` |
| `WBrand.jsx` | `WBrandMark({ size })` | **32** radius 8 `mic` 18 + wordmark 15/600 white (nav); **36** radius 10 `mic` 20 + wordmark 16px `#1d1a39` (auth hero); **28** `mic` 16 + wordmark 14/600 ink (passport) | `en-web-empty`, `en-web-login`, `en-web-passport` |

`src/components/ts/w/dark/` (the always-dark assistant cards; used by the voice panel and the Hisaab ask panel):

| File | Export | Verbatim | Lift from |
|---|---|---|---|
| `Panel.jsx` | `PanelShell({ ring, label, children })`, `PanelHeader({ mark, title, hint })`, `PanelMark({ icon })` | shell `padding: 20px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); color: #ffffff; display: flex; flex-direction: column; gap: 14px`; `ring` puts `0 0 0 4px #0f766e55, ` in front of the shadow; header `display: flex; align-items: center; gap: 10px`, mark 32px round teal with a 16px icon, title `flex: 1; font-size: 16px; font-weight: 500; color: #ffffff`, hint `display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #a6a6a6` | `en-web-voice-states` |
| `DarkButton.jsx` | `DarkButton({ variant, icon, ...rest })`, `MicButton52`, `SendButton40` | secondary `#222222` + `1px solid #2a2a2a`, primary teal + primaryShadow, both `flex: 1 1 0`, height 40; mic `display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; flex: none; border-radius: 999px; background: #0f766e; border: 0; box-shadow: <primaryShadow>; text-decoration: none; font-family: inherit; cursor: pointer`, `mic` 24/2; send 40px radius 8 `#303030`, `send` 18/1.75 | `en-web-voice-states` |
| `DarkComposer.jsx` | `DarkComposer({ value, onChange, onSubmit, placeholder, label, inputRef, busy })` | `label` `flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 52px; padding: 0 6px 0 14px; box-sizing: border-box; border-radius: 12px; background: #222222; border: 1px solid #2a2a2a` (class `kk-field`), `input.dk` `flex: 1; min-width: 0; border: 0; background: transparent; color: #ffffff; font-family: inherit; font-size: 14px`; Enter sends, ignored during IME composition, never empty, never while busy | `en-web-voice-states` |
| `ReplyParts.jsx` | `ReplyCardShell({ gap })`, `ReplyIconChip({ tone, icon })`, `FactRows`, `FactRow`, `JobChoiceRow`, `ContextChip`, `Kbd`, `SuggestionChip` | card `display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 12px; background: #101010; border: 1px solid #2a2a2a` (heard card: gap 10); chip `width: 36px; height: 36px` content-box + 1px border in `TONE_DARK`, icon 18/2; fact rows `border-top: 1px solid #2a2a2a`, row `display: flex; gap: 12px; padding: 8px 0; border-bottom: 1px solid #2a2a2a; font-size: 14px`, label `flex: none; width: 92px; color: #a6a6a6`; choice row `min-height: 48px; padding: 6px 12px; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a`, 14/500 + 13 muted, `chevron-right` 16; context chip `display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; font-size: 13px; color: #a6a6a6`, `hash` 14; kbd `display: inline-flex; align-items: center; height: 22px; padding: 0 6px; border-radius: 6px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 12px; font-weight: 500`; suggestion chip min-height 36, radius 999, `#222222`, 6px coral dot `#ff6779` | `en-web-voice-states`, `en-web-imran-hisaab` |

Web parts that belong to one unit and are NOT in the kit: auth page parts, stepper, choice cards, web OTP boxes (U6); listening block, heard card, reply card composition, mic dialog (U7); jobs data table rows, field cards, as-said box (U8); board, timeline, key-value rows (U9); today strip, cost request row, reason menu (U10); answer cards, composer, scope list (U11).

Kit test (F1): `src/components/ts/kit.test.jsx` renders every part once per variant and asserts role, name, `data-tone`, the icon name (`svg` child count) and behaviour (button type, disabled, `MPhoneField` paste clean-up, `DarkComposer` Enter / Shift+Enter / IME, `Modal` Escape, `Popover` outside click). No style assertions.

---

## 3. Shells and layout mode

### 3.1 The hook

`src/layouts/useIsWide.js` keeps its path and its `useIsWide` export (tests mock this module by path) and now holds the one rule:

```js
export const WEB_QUERY = "(min-width: 1025px) and (hover: hover) and (pointer: fine)";
export const DESK_QUERY = "(hover: hover) and (pointer: fine)";
export function isWebNow() { /* matchMedia(WEB_QUERY).matches, false when matchMedia is missing */ }
export function isDeskNow() { /* matchMedia(DESK_QUERY).matches, false when missing */ }
export function useIsWide() { /* useSyncExternalStore over WEB_QUERY, as today */ }
```

`src/layouts/useLayoutMode.js`: `export function useLayoutMode() { return useIsWide() ? "web" : "mobile"; }` (it imports `./useIsWide.js`, so a test that mocks that module steers both). Every component imports one of these two; the old re-exports (`layouts/index.jsx`, `components/kk/useWide.js`) are gone. jsdom has no `matchMedia`, so tests are in mobile mode unless they mock.

Mode table: phone, tablet of any size and orientation (touch: `pointer: coarse`), and a desktop window 1024px or narrower -> `"mobile"`. Desktop browser wider than 1024px -> `"web"`. Resizing a desktop window across 1025px swaps the design live; session, language and the voice loop survive because they live above the pages (3.6).

### 3.2 Route-level switch

Each address has one **switch file** (foundation F2, at the old page module path so `routes.test.jsx` mocks still apply) that picks the leaf page:

```jsx
// src/features/jobs/JobsPage.jsx (F2; read-only afterwards)
export default function JobsPage() {
  const web = useIsWide();
  const solo = useSession().me.shop.kind === "solo";
  if (web) return solo ? <WebSoloJobs /> : <WebShopJobs />;
  return solo ? <MobileSoloJobs /> : <MobileShopJobs />;
}
```

Leaf pages are `default` exports at the paths of section 4, created as placeholders in F2 (a shell with the page title) and then owned by one unit each.

### 3.3 `src/layouts/MobileFrame.jsx` (the "laptop" presentation)

Lifted from `en-laptop.dc.html`. Always rendered in mobile mode; on a phone 390px wide or narrower it is invisible.

```
Backdrop   minHeight: "100dvh"; background: "var(--surface-page)"; display: "flex"; justifyContent: "center"; fontFamily: FONT     (artboard: width: 1280px; height: 860px)
└─ ColumnFrame   width: "390px"; maxWidth: "100%"; boxShadow: "0 0 0 1px var(--line)"
   └─ children (the PhoneColumn of MobileShell, or a bare page)
```

`MOBILE_COLUMN = 390` is exported from this file and is the only place the column width is written. Props: `bare` (public passport page: no dark column; the frame's child scrolls with the document).

### 3.4 `src/layouts/MobileShell.jsx`

Regions, each with the artboard's verbatim style (2.2 of `design-mobile-voice.md`):

```
PhoneColumn   width: "100%"; height: "100dvh"; boxSizing: "border-box"; background: "var(--shell)"; display: "flex"; flexDirection: "column"; fontFamily: FONT; color: "var(--ink)"; position: "relative"; overflow: "hidden"
├─ Header     "app":   padding: "14px 20px 16px"; display: "flex"; flexDirection: "column"; gap: "2px"; color: "#ffffff"      (class kk-safe-top, --pt: 14px)
│             │  row 1: display flex; alignItems center; gap 8px -> name (flex: 1; minWidth: 0; fontSize: 20px; fontWeight: 600), HeaderPill, Avatar 48 button (aria-label t("shell.accountMenu"))
│             │  row 2: display flex; alignItems center; gap 8px; color #a6a6a6; fontSize 16px -> 18px icon (1.75) + sub line
│             "brand": BrandHeader (kit)                                                                                  (kk-safe-top, --pt: 40px)
├─ Sheet      flex: "1"; minHeight: "0"; background: "var(--surface)"; borderRadius: "16px 16px 0 0"; display: "flex"; flexDirection: "column"; overflow: "hidden"
│  ├─ Body    flex: "1"; minHeight: "0"; overflow: "hidden"; padding: <body.padding>; display: "flex"; flexDirection: "column"; gap: <body.gap>     + className "kk-scroll"
│  └─ Footer  the page's pinned footer (VoiceDock, chat composer) or nothing
├─ <VoiceOverlay />      scrim + bottom sheet of the voice loop (signed-in shells only; file owned by U2)
├─ <MobileAccountMenu /> scrim + panel (F2)
└─ {overlay}             the page's own sheet (reason sheet, field edit sheet)
```

Props: `header = "app" | "brand"`, `body = { padding, gap }` (REQUIRED, verbatim per artboard: `20px`/`12px` most pages; `20px`/`14px` manager home and chat; `20px 20px 28px`/`14px` Hisaab; start pages `28px 24px`/`20px`, `24px 24px`/`18px`, `20px 24px`/`14px`), `footer`, `overlay`, `children`, `bodyRef`. The shell gives overlays the column element through `useColumnHost()` (context) so `Modal` portals stay inside the 390px column.

Header data (computed in the shell from `useSession().me`, pages pass nothing): name = `me.user.name` (the hi artboards keep people's names in Latin script: 10.21). HeaderPill: technician -> `shield-check` + "My work" -> `/my-work`; solo and manager -> `chart-column` + "Hisaab" -> `/hisaab`; drawn only when the section exists (4.2); on its own page it is a `<button>` with `aria-current="page"` and the same style. HeaderPill style: `display: inline-flex; align-items: center; gap: 8px; height: 48px; padding: 0 16px; box-sizing: border-box; border-radius: 999px; background: #181818; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 16px; font-weight: 500; text-decoration: none; cursor: pointer`, icon 20/1.75. Sub line: team -> `me.shop.name` with `car` (technician) or `store` (manager); solo -> trade label with the trade's icon (`useTrade()`, 6.4; while unknown: `me.shop.name` with `store`).

`MobileAccountMenu` (`src/features/account/MobileAccountMenu.jsx`, from `en-imran-menu`): closable scrim (`aria-label` Close) + panel `position: absolute; top: 76px; right: 12px; width: 312px; background: #ffffff; border-radius: 16px; box-shadow: <shadow-md>; padding: 16px; display: flex; flex-direction: column; gap: 14px`: identity row (Avatar 48 span, name 18/600, role line, phone line when known), language block (`languages` 18 + "Language"; toggle track `display: flex; gap: 4px; padding: 4px; border-radius: 999px; background: #f7f7f7; border: 1px solid #ebebeb`; buttons हिं then EN, `flex: 1; height: 44px; border-radius: 999px; border: 0; font-family: inherit; font-size: 17px; font-weight: 600; cursor: pointer` + pressed `background: #ffffff; color: #141414; box-shadow: 0 1px 2px rgba(16,16,16,0.05)` / not pressed `background: transparent; color: #5c5c5c; box-shadow: none`, `aria-pressed`), menu rows 56px (`shield-check` "My work" when the section exists; `log-out` "Log out" in `#c22f48`), plus the team code row for a team's manager (undrawn, 10.12). Logic from the old `AccountBody.jsx`: `setLang(code)`; `await logout(); close(); navigate("/login", { replace: true })`.

### 3.5 `src/layouts/WebShell.jsx`

Lifted from `en-web-imran-jobs` (shell identical on every web artboard):

```
Root      minHeight: "100vh"; boxSizing: "border-box"; background: "var(--shell)"; fontFamily: FONT; color: "var(--ink)"; display: "flex"; flexDirection: "column"; position: "relative"
├─ TopNav <header>   display: flex; flexWrap: wrap; alignItems: center; gap: "12px 20px"; minHeight: "64px"; padding: "8px 20px"; boxSizing: border-box
│  ├─ Brand          display flex; alignItems center; gap 10px -> WBrandMark 32 + wordmark
│  ├─ <nav aria-label={t("shell.main")}>   display: flex; flexWrap: wrap; gap: "4px"; flex: "1" -> NavPill per nav section (4.2)
│  └─ Right          display flex; alignItems center; gap 12px -> LangToggle, AccountPill
├─ Sheet <main>      flex: "1"; margin: "0 12px 12px"; background: "var(--surface)"; borderRadius: "16px"; padding: "24px"; display: "flex"; flexDirection: "column"; gap: "20px"
│  └─ {children}     WPageHead + WColumns (kit), built by the page
├─ <WebAccountMenu />     popover (F2)
├─ <MicPermissionDialog /> scrim + dialog of voice phase "permission" (file owned by U7)
└─ {overlay}
```

NavPill: height 40, `padding: 0 16px`, radius 999, icon 18/1.75; current `background: #181818; border: 1px solid #2a2a2a; color: #ffffff` + `aria-current="page"`; other transparent `#a6a6a6`. LangToggle: `role="group"` `aria-label`, `padding: 3px; border: 1px solid #2a2a2a`, two buttons हिं then EN, height 30, 13/600, pressed `background: #222222; color: #ffffff` / not pressed transparent `#a6a6a6`, `aria-pressed`. AccountPill: 48px pill, `border: 1px solid #2a2a2a`, Avatar 36, name 14/500 white, sub line 12px `#a6a6a6` with a 12px icon (same data as the phone header sub line), `aria-expanded`, `aria-haspopup="menu"`. Copy all three from the generated JSX of `en-web-imran-jobs` (solo) and `en-web-meena-home` (team sub line).

`WebAccountMenu` (`src/features/account/WebAccountMenu.jsx`, from `en-web-imran-menu`): `role="menu"`, `position: absolute; top: 60px; right: 20px; width: 300px; background: #ffffff; border-radius: 12px; border: 1px solid #ebebeb; box-shadow: <shadow-md>; padding: 12px; display: flex; flex-direction: column; gap: 10px` (in code: anchored under the AccountPill with `Popover`, so it follows when the header wraps; at a one-row header this equals `top: 60px; right: 20px`), identity row (Avatar 40), Language segmented control (kit `WSegmented` look: 32px, radius 6, `aria-pressed`), "My work" item, danger "Log out" item. No scrim.

Overlays in the web root use `position: fixed` where the artboard says `absolute` (mic dialog `top: 180px`, scrim `inset: 0`), so they hold while the page scrolls; at scroll 0 the boxes are the artboard's.

Pages plug in as:

```jsx
<WebShell>
  <WPageHead title={t("w.jobs.title")} subtitle={...} actions={<WButton .../>} />
  <WColumns>
    <WMain>...</WMain>
    <WSide><VoicePanel screen="jobs" />...</WSide>
  </WColumns>
</WebShell>
```

The document scrolls as a whole; nothing is sticky; only table frames scroll sideways.

### 3.6 Providers

`src/App.jsx` is unchanged in order: `QueryClientProvider > LanguageProvider > SessionProvider > BrowserRouter > AppRoutes wrap={VoiceProvider}`. The voice provider stays around the signed-in routes only. `src/layouts/index.jsx` is deleted (pages import the shell they need).

---

## 4. Routes

### 4.1 Route table

Switch files (column "Switch") are foundation F2 and keep the old module paths. Leaf pages are owned by the unit in brackets. "M:" = phone-width artboards (both languages: `en-<name>` and `hi-<name>`), "W:" = web artboards.

| Address | Guard | Switch (`src/`) | Mobile leaf (`src/`) | Web leaf (`src/`) | Artboards |
|---|---|---|---|---|---|
| `/p/:token` | none (public, no shell, no voice) | `features/mywork/PassportPage.jsx` | `features/mywork/mobile/MobilePassport.jsx` [U4] | `features/mywork/web/WebPassport.jsx` [U6] | M: raju-passport. W: web-passport |
| `/language` | `StartOnly` | `features/start/LanguagePage.jsx` | `features/start/mobile/MobileLanguage.jsx` [U1] | `features/start/web/WebLanguage.jsx` [U6] | not drawn (10.2): built only from start kit parts |
| `/login` | `StartOnly needsLang` | `features/start/LoginPage.jsx` | `features/start/mobile/MobileLogin.jsx` [U1] | `features/start/web/WebLogin.jsx` [U6] | M: login. W: web-login (number and OTP on one card) |
| `/login/otp` | same | `features/start/OtpPage.jsx` | `features/start/mobile/MobileOtp.jsx` [U1] | web: `<Navigate to="/login" replace state={state} />` (in the switch) | M: otp |
| `/signup` | same | `features/start/SignupPage.jsx` | `features/start/mobile/MobileSignupName.jsx` [U1] | `features/start/web/WebSignup.jsx` step 1 [U6] | M: signup-name. W: web-signup (stepper) |
| `/signup/otp` | same | `features/start/SignupOtpPage.jsx` | `features/start/mobile/MobileSignupOtp.jsx` [U1] | `WebSignup.jsx` step 2 | M: signup-otp |
| `/signup/team` | same | `features/start/SignupTeamPage.jsx` | `features/start/mobile/MobileSignupKind.jsx` [U1] | `WebSignup.jsx` step 3 (the drawn one) | M: signup-kind. W: web-signup |
| `/jobs` | `SignedIn` | `features/jobs/JobsPage.jsx` | solo `features/jobs/mobile/MobileSoloJobs.jsx` [U3]; team `features/jobs/mobile/MobileShopJobs.jsx` [U4] | solo `features/jobs/web/WebSoloJobs.jsx` [U8]; team `features/jobs/web/WebShopJobs.jsx` [U9] | M: imran-jobs, empty-jobs, raju-jobs (and the page under every voice artboard). W: web-imran-jobs, web-empty, web-raju-jobs, web-salim-history, web-meena-board (`?view=board`), web-meena-late (`?view=table&filter=late`) |
| `/jobs/:id` | `SignedIn`; a non-numeric or missing id -> `/jobs` | `features/job/JobPage.jsx` | solo `features/job/mobile/MobileSoloJob.jsx` [U3]; team `features/job/mobile/MobileShopJob.jsx` [U4] | team `features/job/web/WebShopJob.jsx` [U9]; solo: `features/job/web/WebSoloJob.jsx` [U8] (redirects to the customer page, 10.13) | M: imran-job, raju-job141, meena-job137 (router state `{ decide: updateId, from: "home" }` opens the reason sheet). W: web-raju-job141 |
| `/pending` | `Section "pending"` (solo, manager) | `features/pending/PendingPage.jsx` | `features/pending/mobile/MobilePending.jsx` [U3] | web: `<Navigate to="/jobs?filter=pending" replace />` (solo) or `/home` (manager) | M: imran-pending |
| `/home` | `Section "home"` (manager) | `features/home/HomePage.jsx` | `features/home/mobile/MobileHome.jsx` [U5] | `features/home/web/WebHome.jsx` [U10] | M: meena-home. W: web-meena-home, web-meena-cost (reason menu open = local state) |
| `/home/:tile` (`open`, `late`, `parts`, `awaiting`) | `Section "home"` | `features/home/TilePage.jsx` | `features/home/mobile/MobileTileList.jsx` [U5] | web: `<Navigate>` to `/jobs?view=table&filter=<late|waiting_parts|open>`; `awaiting` -> `/home` | M: meena-overdue (`late`) |
| `/hisaab` | `Section "hisaab"` (solo, manager; feature `hisaab`) | `features/hisaab/HisaabPage.jsx` | `features/hisaab/mobile/MobileHisaab.jsx` [U5] | `features/hisaab/web/WebHisaab.jsx` [U11] (`?month=YYYY-MM`) | M: imran-hisaab, meena-hisaab. W: web-imran-hisaab, web-meena-hisaab |
| `/ask` | `Section "ask"` (solo, manager; feature `chat`) | `features/ask/AskPage.jsx` | `features/ask/mobile/MobileAsk.jsx` [U5] | `features/ask/web/WebAsk.jsx` [U11] | M: imran-chat. W: web-imran-ask |
| `/customers/:id` | `Section "customers"` (solo) | `features/customer/CustomerPage.jsx` | mobile: loads the customer and `<Navigate>`s to `/jobs/<?job or latest job id>` (in the switch) | `features/customer/web/WebCustomer.jsx` [U8] (`?job=<id>` selects a job) | W: web-imran-customer |
| `/my-work` | `Section "mywork"` (feature `my_work`) | `features/mywork/MyWorkPage.jsx` | `features/mywork/mobile/MobileMyWork.jsx` [U4] | `features/mywork/web/WebMyWork.jsx` [U6] | M: raju-mera-kaam. W: web-raju-mywork |
| `/summary` | `SignedIn` | `features/summary/SummaryPage.jsx` | redirect only: manager -> `/home`, solo -> `/hisaab`, else `/jobs` | same | none (old address kept alive) |
| `/dev/*` | `import.meta.env.DEV` only | `features/dev/DevRoutes.jsx` [F4] | `/dev/replies` -> `features/voice/mobile/RepliesGallery.jsx` [U2] | `/dev/voice-states` -> `features/voice/web/StatesGallery.jsx` [U7] | M: replies (board). W: web-voice-states (board) |
| `*`, `/` | `Home` | in `routes.jsx` | language -> login -> landing (`/home` for a manager, `/jobs` otherwise) | same | |

State, not routes: the voice loop (permission, listening, thinking, reply), the type dock, the account menu, the cost-request reason sheet/menu, the field editor, the merge dialog, table tab/filter/search (search params: `view`, `filter`, `tab`, `q`, `job`, `month`).

Guards in `src/routes.jsx` stay as they are (`Quiet`, `Unreachable`, `Home`, `StartOnly`, `SignedIn` with the remembered `from`, `Section`), restyled from kit parts: `Quiet` = `<div aria-busy="true" style={{ height: "100dvh", background: "var(--shell)" }} />`; `Unreachable` = the phone shell with `header="brand"` and, in the sheet, `MErrorLine` (`wifi-off`) + `MButton secondary 56` Retry (mobile) or the web auth card with the same two parts (web). Changes: `JobRoute` no longer keeps the list mounted on the web (the web job is a full page; the Jobs tab, filter and search live in the address, so Back restores them); `StartOnly` sends a signed-in person to the remembered `from`, else to `landingFor(me)`.

### 4.2 Sections: `src/session/sections.js`

`sectionsFor(me)` stays pure and returns, in nav order, items `{ key, to, label, icon, nav }` (`nav`: shown in the web top nav). `landingFor(me)` is new.

| key | to | Who | `nav` | Label key / icon |
|---|---|---|---|---|
| `home` | `/home` | manager with feature `manager` | yes (first) | `nav.home` / `store` |
| `jobs` | `/jobs` | everyone | yes | solo `nav.jobs` "Jobs"; team `nav.jobCards` "Job cards" / `list` |
| `hisaab` | `/hisaab` | solo or manager with feature `hisaab` | yes | `nav.hisaab` / `chart-column` |
| `ask` | `/ask` | solo or manager with feature `chat` | yes | `nav.ask` / `message-circle` |
| `mywork` | `/my-work` | feature `my_work` | technician and solo: yes; manager: no (menu row only) | `nav.mywork` / `shield-check` |
| `pending` | `/pending` | solo with `money`, manager with `manager` | no | |
| `customers` | `/customers` | `shop.kind === "solo"` | no | |

Nav results: solo = Jobs, Hisaab, Ask, My work (as `web-imran-*`); manager = Home, Job cards, Hisaab, Ask (as `web-meena-*`); technician = Job cards, My work (as `web-raju-*`). The old `summary` key is gone (`routes.test.jsx` and `shell.test.jsx` cases for it are rewritten in F2). A technician never reaches `/home`, `/hisaab`, `/ask`, `/pending`, `/customers/:id` (the API would answer some of them: hiding is the app's job).

### 4.3 Every artboard and where it is built

Phone-width (32): login, otp, signup-name, signup-otp, signup-kind -> U1. empty-jobs, imran-jobs, imran-job, imran-pending -> U3. mic-permission, listening, thinking, reply-saved, network, imran-saved, imran-history, salim-history (the sheet of each), replies -> U2. type-mode, no-mic -> F4 (the dock). laptop -> F2 (frame) with U2's sheet inside. imran-menu -> F2. raju-jobs, raju-job141, meena-job137, raju-mera-kaam, raju-passport -> U4. meena-home, meena-overdue, meena-hisaab, imran-hisaab, imran-chat -> U5.

Web (21): web-login, web-signup, web-raju-mywork, web-passport -> U6. web-mic-permission (dialog), web-listening (panel), web-voice-states -> U7 (states S1, S5, S6 are F4's panel frame). web-imran-jobs, web-empty, web-imran-customer (and the page under web-mic-permission / web-listening) -> U8. web-imran-menu -> F2. web-raju-jobs, web-salim-history, web-raju-job141, web-meena-board, web-meena-late -> U9. web-meena-home, web-meena-cost -> U10. web-imran-hisaab, web-meena-hisaab, web-imran-ask -> U11.

Documentation boards (not app screens): **replies** (1440x1580, 20 reply states at a compact scale) and **web-voice-states** (1600 wide, 20 panel states). Their states ARE app states: each of the 20 is one row of the reply table in 5.3, rendered in the app by the reply sheet (phone) and the reply card (web). To prove them, the DEV-only galleries `/dev/replies` and `/dev/voice-states` draw all 20 from the fixtures of `src/features/voice/fixtures.js`; `/dev/voice-states` must match its board exactly (the web panel is drawn at the board's scale, 358px columns), `/dev/replies` draws the phone-scale sheet bodies and is compared with the board for icon, tone, title, line, extra block and buttons (the board's 44px/19px/17px/48px scale is the board's own; the phone uses 56/22/19/56 as drawn on reply-saved, network and laptop: 10.9). The designer captions and board titles are not UI and are not built.

---

## 5. The voice loop in both designs

### 5.1 What stays and the three small changes (F4)

`src/speech/*` and `src/features/voice/VoiceProvider.jsx` keep their logic and their tests (`voiceReducer.test.js`, `VoiceProvider.test.jsx`, `capabilities.test.js`). Changes, all additive:

1. `VoiceProvider.jsx`: delete the private `isWide()`; speech is allowed when `!isDeskNow()` (import from `@/layouts/useIsWide.js`). So phones and tablets speak; any desktop-class pointer (the web design, and the "laptop" column in a narrow desktop window, whose artboard is titled "silent") is silent. jsdom has no `matchMedia`: tests keep speaking as today.
2. `CHANGED_KEYS` gains `["hisaab"]` and `["customer"]`. `changesData(response)` in `voiceReducer.js` also returns true when `response?.receipt?.saved === true`.
3. `VoiceProvider.jsx` exports its context object as `VoiceContext` (for the DEV preview of 9.2). Nothing else about the provider changes; `useVoice()` keeps its shape.

`src/features/voice/surface.js` (moved from `ReplySurface.jsx`, pure): `surfaceKind({ phase, response, localError })` and `closeSurface(voice)` (listening -> `stopListening()` = stop AND send; thinking -> nothing; else `dismiss()`). `src/features/voice/shared.js` keeps `TITLE_ID`, `useIsTeam`, `moneyMark` (now also maps `payment: "partial"` -> `"partial"`), `jobNames`; `useHeadVoice` goes (the Speaking row reads `speaking` directly).

### 5.2 Phases -> components

| Voice state | Phone-width (dock + bottom sheet in the column) | Web (side panel, always open) |
|---|---|---|
| idle, voice input | `features/voice/mobile/VoiceDock.jsx` [F4]: footer `flex: none; border-top: 1px solid #ebebeb; padding: 12px 20px 20px; background: #ffffff; display: flex; flex-direction: column; gap: 10px`, hint (prop), grid `minmax(0, 1fr) 88px minmax(0, 1fr)`: Type (56 circle), Speak (88 teal circle), empty span. From `en-imran-jobs` | `features/voice/web/VoicePanel.jsx` [F4], state S1: `PanelShell` > header ("Speak or type", "Silent here" with the `title` tooltip) > mic row (`MicButton52` + `DarkComposer`) > kbd hints (`Space` speak / stop, `/` type, `Ctrl Z` undo). S6 when the page passes `context` (job page, customer page): `ContextChip` between header and mic row |
| idle, text input (`inputMode === "text"`) | same file, TypeDock: footer padding `14px 20px 20px`; `withSpeak` (typing by choice: label, 3-row textarea, square56 "Speak instead", Send) from `en-type-mode`; `noMic` (no engine or mic blocked: `mic-off` notice line, no Speak instead, Send full width) from `en-no-mic` | S5: mic-off note, composer alone at full width, no kbd hints (no engine, `mode.speech` unusable, or mic blocked). Typing is always possible in every other state through the composer |
| `permission` | `features/voice/mobile/PermissionSheet.jsx` [U2] in `MBottomSheet` (inert scrim): 96px soft mic circle, h2, two paragraphs, stacked "Allow mic" (primary 56) -> `allowMic()`, "Type instead" (secondary 56) -> `dismiss()` + `openTyping()`. From `en-mic-permission` | `features/voice/web/MicPermissionDialog.jsx` [U7], rendered by `WebShell`: scrim `rgba(16,16,16,0.55)` + dialog `width: min(480px, calc(100% - 32px))`, 56px icon chip, "Type instead" (secondary 40) -> `dismiss()` + focus the composer, "Allow mic" (primary 40). `role="dialog" aria-modal="true"`, Escape = Type instead. From `en-web-mic-permission` |
| `listening` | `ListeningSheet.jsx` [U2]: closable scrim (`aria-label` Close: tap = stop and send), red dot + "Listening", timer `countdown(secondsLeft)` (36/40), progress fill `width: secondsLeft / 25 * 100%`, caption "{n} seconds left · stops by itself at 25", 96px stop button with the 10px `#ecf4f3` halo -> `stopListening()`, hint "Tap anywhere to stop". No waveform on the phone (the design drops it). From `en-listening` | `features/voice/web/ListeningBlock.jsx` [U7] inside the panel (`ring`): rec dot `#ff6779` + "Listening", 28 level bars (the LAST 28 of the reducer's 38 `levels`; height `6 + round(level * 30)` px, lit `#0f766e` when level > 0.05, else `#3a3a3a` 6px; with reduced motion the drawn heights), timer, 6px track, "{n} s left · stops by itself at 25 s", 72px stop button (halo `0 0 0 8px #0f766e33`, `aria-label` from strings), "Click or press Space to stop". No mic row, no kbd hints. From `en-web-listening` |
| `thinking` | `ThinkingSheet.jsx` [U2]: inert scrim, three dots (`#0f766e`, `#6fada8`, `#9fc8c5`; classes `kk-dot`) + "Saving…" 20/600, Heard box with the sentence in curly quotes (only when `heard`), hint "About 2 seconds" (plain text, not a link). Cannot be closed. From `en-thinking` | `HeardCard.jsx` [U7]: "Heard" label, quoted sentence, saving line (dots `#0f766e`, `#3f918b`, `#6fada8` + "Saving…" in `#87bbb7`). No mic row, no kbd hints. State S16 |
| `reply` | `ReplySheet.jsx` [U2] in `MBottomSheet`: `ReplyHead56`, `ReplyLine`, `SpeakingRow` while `speaking`, the extra block, the action row (`display: flex; gap: 12px`, `MButton` 56 with `flex`). Look from `replyLook()` (5.3) | `ReplyCard.jsx` [U7] in the panel between header and mic row: `ReplyIconChip` + title 16/600, body 15/1.5, optional `HeardLine` (answers), `FactRows`, then an action row (`DarkButton`s, gap 8) or a choice list. The mic row and kbd hints stay under it |

The phone overlay is one component, `features/voice/mobile/VoiceOverlay.jsx` [U2], rendered by `MobileShell`: it picks the sheet by `surfaceKind`, keeps ONE `MBottomSheet` open across permission -> listening -> thinking -> reply (only the inside swaps), and passes `scrimTap`/`onClose` from `closeSurface`. The web panel is one component, `VoicePanel.jsx` [F4], which renders `features/voice/web/PanelBody.jsx` [U7] for listening, thinking and reply.

Where the dock / panel is mounted decides what `/api/say` is told (`setContext({ screen, jobId })`, `attachDock()` on mount for both `VoiceDock` and `VoicePanel`):

| Page | Phone | Web | `screen`, `job_id` | Hint (phone) |
|---|---|---|---|---|
| Jobs | dock | panel | `jobs`, none | "Say: whose job, what you did, how much" |
| Job (team) | dock | panel + ContextChip "Job {n} · {customer} · {vehicle} · no name needed" | `job`, id | "Speak here, no name needed" |
| Job (solo, phone) / Customer (web) | dock | panel + ContextChip "{customer} · {place} · no name needed" | `job`, the shown job's id | customer-specific hint (from `en-imran-job`) |
| Pending | dock | (redirect) | `jobs`, none | example sentence (from `en-imran-pending`) |
| Manager home and tile lists | dock | panel | `home`, none | "Ask a count, or say “Sab theek hai”" / "Ask: “Kitne job late hain?”" |
| Hisaab, Ask, My work, passport, start pages | none | none (Hisaab has the Ask panel, Ask its composer) | | leaving for one of these ends an open loop (`attachDock` rule) |

### 5.3 The reply: one pure mapping for both platforms

`src/features/voice/replyLook.js` [F4]: `replyLook({ response, localError, waitMinutes, lang, team, micUsable })` returns `{ id, tone, icon, title, line, lineSize, heard, facts, chips, rows, actions }`. `title` is a string already worded (from `strings/reply.js`, with `{n}` filled); `line` is `pickLine(lang, response.reply)` or the app's own line for a local error; `actions` is a list of `"undo" | "ok" | "yes" | "no" | "type" | "speak" | "retry" | "open_job" | "open_ask"`, left to right, the last one primary. The 20 drawn states and the undrawn ones, first match wins:

| id (board #, web S#) | When | tone / icon | Title EN / HI | Extra | Actions |
|---|---|---|---|---|---|
| `network` (14, S19) | `localError === "network"` or `card.kind === "error" && card.retry` | danger / `wifi-off` | No network / Network नहीं है | phone line 18/1.5: "Your recording is kept. Retry sends the same recording again." when a voice action is kept, else the reply | type, retry |
| `not_heard` (9, S14) | `localError === "not_heard"` or reason `no_audio` | danger / `mic-off` | No sound / आवाज़ नहीं आई | | type, speak |
| `slow_down`, `too_large`, `not_saved` (undrawn) | those local errors | warning / `clock`; danger / `triangle-alert`; danger / `triangle-alert` | Wait / Too long / Not saved | app line (`voice.slowDown`, `voice.slowDownMinutes {n}`, `voice.tooLong`, `voice.notSaved`) | retry; type, speak; ok |
| `new_job` (3) | saved card, `is_new`, team | success / `plus` | Job {n} made / Job {n} बना | phone: chips status (info `plus`), assignee (`user`), due (`calendar`); web: facts Vehicle, Complaint, With, Due | undo (if `can_undo`), ok |
| `no_amount` (8, S13) | saved card + receipt warning `amount_unclear` | warning / `triangle-alert` | Saved, no amount / Save, amount नहीं | | undo, ok |
| `two_amounts` (13, S18) | saved card + warning `two_amounts` | warning / `triangle-alert` | Kept the first / पहला रखा | | undo, ok |
| `correction` (18, S4) | saved card with `old_amount != null` | primary / `pencil` | Amount changed / Amount बदला | | undo, ok |
| `saved` (1, S2) | any other saved card | success / `check` | Saved / Save हो गया | facts from `card.changes` + job (below) | undo (if `can_undo`), ok |
| `history` | answer card, `about.kind === "history"` | info / `history` | solo: "{customer} · {place}"; team: "{customer} · {vehicle}" with subtitle "Job {n}" (phone) / "· {n}" (web) | heard line; phone: note with the latest update (team) + "Earlier visits · {n}" rows (`MVisitRow`); web: nothing in the card (the page shows the visits) | phone: ok. web: open_job (team, when a job is known), ok |
| `pending_answer` (undrawn) | answer card, `about.kind === "pending"` | warning / `clock` | Pending money · {amount} | rows (customer, amount) open the job | phone: ok (and the banner on Jobs leads to `/pending`); web: ok |
| `matches` (2, S12) | answer card, `about.kind === "matches"` | info / `circle-help` | {n} jobs found / {n} job मिले | pick rows: "{number} {customer} · {vehicle}" over the complaint; a tap = `dismiss()` + open the job | none (scrim tap / Escape / next sentence leaves) |
| `count` (15) | answer card whose rows carry jobs (`intent: "ask_count"`) | by `countKind(rows)`: late -> danger / `triangle-alert` "Late · {n}"; parts -> info / `package` "Parts wait · {n}" (web "Waiting for parts · {n}"); awaiting -> primary / `shield-check`; else info / `list` "Open · {n}" | | pick rows open the job | ok |
| `answer` (undrawn) | any other answer card | info / `circle-help` | "Answer" / "जवाब" | | ok |
| `new_job_q` (12, S3) | question card, `form === "yes_no"`, `choices[0].create` | info / `plus` | New job? / नया job? | | no, yes |
| `duplicate` (17, S8) | question card, `form === "yes_no"`, otherwise | warning / `triangle-alert` | Already open / पहले से खुला | | no, yes |
| `which_job` (7, S17) | question card, `form === "jobs"` | info / `circle-help` | Which job? / कौन सा job? | pick rows: "{number} {customer} · {vehicle}" over "{who} · {relative time}"; a row with `create` reads `title_t`; a tap = `choose(choice)` | none |
| `ask` (undrawn) | `intent === "ask_hisaab"` | info / `message-circle` | Ask / पूछिए | | ok, open_ask (label = `receipt.next` `open_chat` label, "See the answer" / "जवाब देखिए") -> `dismiss()` + `navigate("/ask")` |
| `removed` (6, S7) | `intent === "undo"` with a done card | neutral / `undo-2` | Removed / हटा दिया | | ok |
| `confirmed` (10, S15) | done card, `intent === "confirm_jobs"` | success / `shield-check` | Confirmed / Confirm हो गए | | undo (if `can_undo`), ok |
| `done` (undrawn) | any other done card | success / `check` | Done / हो गया | | undo (if `can_undo`), ok |
| `manager_only` (5) | error, reason `not_allowed` | neutral / `lock` | Manager only / सिर्फ़ manager | | ok |
| `job_closed` (19, S10) | error, reason `job_locked` | neutral / `lock` | Job closed / Job बंद | | ok (web artboard `web-raju-job141` draws no button: the web card shows none for this id) |
| `cant_undo` (16) | error, reason `undo_refused` | warning / `lock` | Can’t undo / नहीं हटा | | ok |
| `nothing_to_undo` (11) | error, reason `nothing_to_undo` | neutral / `undo-2` | Nothing to remove / कुछ नहीं | | ok |
| `not_yet` (20, S20) | error, reason `not_available`, `not_by_voice`; `intent` `unknown` with no card; a null card | neutral / `circle-help` | Not yet / अभी नहीं | | ok |
| `not_understood` (4, S9) | any other error card (`card.doubt` -> tone warning) | danger / `circle-help` | Didn’t understand / समझ नहीं आया | | type, speak |

`speak` is dropped when there is no usable mic. Reason and warning codes come from `response.receipt` (`receipt.reason.code`, `receipt.warnings[].code`); without a receipt (older mock answers) the function falls back on card kind and intent, ending in `saved`, `answer`, `done`, `not_understood`.

Facts of a saved reply (`savedFacts(card, { team, lang })`, same file): team -> Job "{number} · {customer} · {vehicle}", then one row per change in this order when present: Finding (`diagnosis`), Need (`needs`), Work (`work_done`), Estimate / Amount (`amount`; with `amount_kind === "estimate"` the value gets the muted suffix "· not added to total" on the phone, "· not added" on the web), Payment (badge on the phone), Status (badge on the phone, text on the web). Solo -> Customer "{customer} · {place}", Finding, Work, Amount, Payment. Row labels are the UI strings of the artboards (`reply.fact.*`), not the receipt's labels. The phone draws them as `MRowList` + `MFieldRow` (label column 104px), the web as `FactRows` (92px).

Buttons: undo -> `undo()`; ok -> `dismiss()`; yes -> `choose(choices[0])`; no -> `dismiss()`; type -> `dismiss()` + `openTyping()` (web: focus the composer); speak -> `dismiss()` + `startListening()`; retry -> `retry()`. A reply stays until OK, a button, scrim tap / Escape, or the next sentence; `highlightJobId` (the row tint, "Just saved" / "Just made" badges, the web "Earlier visits" card of a history answer) lives exactly as long as the reply.

### 5.4 Web keyboard shortcuts (in `VoicePanel.jsx`, F4)

One `keydown` listener on `document`, active while a panel is mounted, the layout is web and no modal is open:

- `Space`: idle -> `startListening()`; listening -> `stopListening()`. Ignored when the event target is an `input`, `textarea`, `select`, `[contenteditable]`, a `button`, an `a` or `[role="menuitem"]` (Space already means something there), with a modifier key, on key repeat, or when there is no usable mic. `preventDefault()` when handled (no page scroll).
- `/`: focus the composer (not while typing in a field).
- `Ctrl+Z` and `Cmd+Z`: `undo()` when the event target is not a text field and the shown reply offers undo (`replyLook().actions` has `"undo"`); otherwise the browser's own undo.
- `Escape`: dismisses a reply (`closeSurface`); in the mic dialog = "Type instead".
- `Enter` in the composer sends (Shift+Enter is not needed: the web composer is one line); ignored during IME composition; ignored while thinking.

The hints row shows `Ctrl Z` on every platform, as drawn.

### 5.5 Speech output

- Spoken: the reply line (or the app's local error line), in the screen language, only when `!isDeskNow()`; `speech/speak.js` stays silent when the device has no voice for the language. Stopped by any tap, any new action, dismiss, sign-out.
- Shown: `SpeakingRow` in the phone reply sheet while `speaking` is true (a button: tap = `stopSpeaking()`); it leaves when speech ends. Never on the web: the panel says "Silent here".
- The web design never speaks. The phone-width design on a desktop-class pointer (the "laptop" case) never speaks either.

---

## 6. API seam additions (foundation F3)

Everything stays behind `src/api/index.js`; screens import only `@/api` and the hooks of `src/data/`. Each new call is added in five places or it fails: the `api` object (`src/api/index.js`), `CALLS` (`src/api/live/index.js`), a normalizer (`src/api/live/normalize.js`), a typedef (`src/api/types.js`), a mock handler (`src/api/mock/handlers.js`, with `ONCE`/`PUBLIC` membership). The 14 logic test files keep passing; new cases are added beside them.

### 6.1 New calls

| Seam call | once | Live HTTP | Normalizer -> screen shape | Mock |
|---|---|---|---|---|
| `api.hisaab({ month } = {})` | no | `GET /api/hisaab` or `GET /api/hisaab?month=YYYY-MM` | `normalizeHisaab`: `months`, `work_types`, `people.rows` default `[]`; `people.rows[].name_hi = name`; `earned.average` may be null -> `Hisaab` (api-map 1.1) | `views.js hisaabOf(db, user, month)`: same rules as api-map 1.2 over the mock world; technician -> `not_allowed`; future or malformed month -> `bad_request` |
| `api.chat()` | no | `GET /api/ask` | `normalizeChat`: `{ messages: [] }` always; each message `reply ?? null`, `result ?? null` | per-user list in the mock db (`db.chats[userId]`), last 50, oldest first |
| `api.ask({ text, audio, client_id })` | yes (caller's id when given) | text: `POST /api/ask` JSON `{ client_id, text }`; audio: multipart `client_id` + file `audio` (name from `clipName`) | `normalizeAsk`: `transcript ?? null`, `result ?? null` -> `AskResponse` | rules: "kitna kamaya / earn" -> `figures` (earned, spent, kept) for last month; "kis kaam / which work" -> `table`; "har mahine / each month" -> `series`; anything else -> `result: null` with the r47 line; stores the question and the answer; `MAX_TEXT` -> `too_large`; a recording -> the mock's "no mic here" line |
| `api.clearChat()` | no | `DELETE /api/ask` (204 -> `null`) | none | empties the list |
| `api.customer(id)` | no | `GET /api/customers/:id` | `normalizeCustomer`: `customer.name_hi ?? name`, `place_hi ?? place`, `jobs` through `normalizeJob`, `latest` through `normalizeJobDetail` or null, `stats` numbers default 0 -> `CustomerPage` | from the mock world (`jobs` filtered by `customer_id`); foreign or unknown id -> `not_found` |
| `api.mergeCustomer(id, { into })` | no (the route takes no `client_id`) | `POST /api/customers/:id/merge` JSON `{ into: Number(into) }` | none -> `{ merged: true, into }` | moves the jobs, removes the customer; technician -> `not_allowed`; same or foreign id -> `not_found` |
| `api.exportJobs()` | no | `GET /api/jobs/export.csv` through the new `requestText()` | none -> `{ filename, blob }` (`filename` from `Content-Disposition`, default `kaamkosh-jobs.csv`; `blob` = `new Blob([text], { type: "text/csv;charset=utf-8" })`) | builds the same header row and one line per job |
| `api.commitHeld(id)`, `api.cancelHeld(id)` | no | `POST /api/held/:id/commit`, `/cancel` | `response` through `normalizeSay` when not null -> `{ status, response }` | `not_found` (the mock holds nothing). **No screen calls these in this pass** (10.11) |

Changed calls: `api.say` accepts `hold` and `in_cancel_window` and `sayForm` appends `"true"` only when true (unused by screens in this pass). The live adapter's `answerFromChat` is left exactly as it is (its tests stay): an accounts question on the main mic still gets its answer line through a hidden `POST /api/ask`, which also stores the question and the answer in the chat; the reply keeps `intent: "ask_hisaab"` and its `receipt`, and the reply surface adds the "See the answer" button that opens `/ask` (5.3 `ask`).

`src/api/live/http.js`: the method typedef gains `"DELETE"`; new export `requestText(method, path, { token, timeoutMs })` with the same headers (except `Accept: text/csv`), timeout and error mapping as `request()`, returning `{ text, filename }`. `src/lib/download.js` (F1): `saveBlob(filename, blob)` (object URL + a temporary `<a download>`, revoked afterwards).

`src/api/types.js` is brought up to `shared/types.ts` (api-map 1.1, 2): `JobSummary` (`customer_id, paid, advance, due_amount, visit_time`, `payment` with `"partial"`), `JobDetail` (`items, earlier, neighbors`, `job.visit_number`), `ManagerSummary`/`SoloSummary` (`tiles, today`, `by_technician[].done_today`), `MyWork.counts`, `SayResponse` (`receipt, held`, all 19 intents), `QuestionCard` (`expires_at, timeout_reply`), and the new `Hisaab`, `ChatMessage`, `AskResponse`, `InsightResult`, `CustomerPage`, `Receipt`, `NextAction`, `HeldResult`. Screen-side conventions that do NOT change: timeline `decision` is `null | "yes" | "no"` (not the server's `pending | approved | sent_back`), `api.decide(updateId, { decision: "yes" | "no", reason })`.

Mock (`src/api/mock/`): `FEATURES` gains `hisaab`, `chat` (not for technicians, like the server); `summarize()` already carries `customer_id`; job summaries gain `paid, advance, due_amount, visit_time`; job details gain `neighbors`, `earlier`, `items: []`, `visit_number`; summaries gain `tiles`, `today`, `done_today`; my work gains `counts`; every `say`/`undo`/tap answer with a card gains a minimal `receipt` (`status, ok, saved, reason: { code } | null, warnings: [{ code }], next: [{ action, label }]`) built in `replies.js` with the codes of api-map 2.3. `DB_VERSION` is bumped. Existing assertions in `handlers.test.js` / `flows.test.js` that pin an exact feature list or an exact answer object are updated only where the added fields make `toEqual` fail, and the hand-over says which.

### 6.2 Query hooks and keys: `src/data/` (F3; read-only afterwards)

`src/data/keys.js`: `KEYS = { jobs: ["jobs"], job: (id) => ["job", id], summary: ["summary"], mywork: ["mywork"], passport: (token) => ["passport", token], hisaab: (month) => ["hisaab", month ?? "now"], chat: ["chat"], customer: (id) => ["customer", id], health: ["health"], trade: ["trade"] }`.

`src/data/queries.js` (each a thin `useQuery`; pages do not write their own):

| Hook | Call | Options |
|---|---|---|
| `useJobs()` | `api.jobs` | `refetchInterval: 5000` when features has `refresh` |
| `useJob(id)` | `api.job(id)` | same polling; `enabled` for a finite id |
| `useSummary()` | `api.summary` | |
| `useMyWork()` | `api.myWork` | |
| `usePassport(token)` | `api.passport(token)` | |
| `useHisaab(month)` | `api.hisaab({ month })` | `placeholderData: keepPreviousData` (month switch keeps the page) |
| `useChat()` | `api.chat` | `refetchOnMount: "always"` |
| `useCustomer(id)` | `api.customer(id)` | |
| `useHealth()` | `api.health` | `staleTime: Infinity` (login: is `signup` offered) |
| `useTrade()` | `api.myWork()` then `api.passport(token)` -> `{ label: Line, id }` | `staleTime: Infinity`; solo accounts only (6.4) |
| `usePendingCostRequests(openJobs)` | `useQueries` of `api.job(id)` for each open job | returns `costRequestsOf(details)`; manager home only |

Mutations (each page uses `useMutation` and hands the `SayResponse` to `useVoice().present(response)`, which shows the reply and refreshes): `api.markPaid(id)`, `api.confirmJob(id)`, `api.confirmAll()`, `api.decide(...)`, `api.editJob(id, { field, value })`. Chat: `api.ask` -> on success append to the `KEYS.chat` cache (question, then answer) and invalidate it; `api.clearChat` -> set `KEYS.chat` to `{ messages: [] }`. Merge: `api.mergeCustomer` -> invalidate `["jobs"]`, `["customer"]`, `["hisaab"]`, `["summary"]`, then `navigate("/customers/" + into, { replace: true })`.

Invalidation after a save (unchanged mechanism): `VoiceProvider.take()` invalidates `CHANGED_KEYS = [["jobs"], ["job"], ["summary"], ["mywork"], ["hisaab"], ["customer"]]` whenever `changesData(response)`; `["chat"]` refetches on mount.

### 6.3 Derived data: `src/data/derive.js` (F3, pure, tested)

- `pendingOf(jobs)` -> `{ jobs: JobSummary[] (payment === "pending", newest first), total, count }`. **Paid or unpaid is read from `payment`, never from `due_amount > 0`** (the live database's money columns are stale: api-map 0.2).
- `soloDays(jobs)` (the old `byDay`, kept), `soloFilters(jobs, now)` -> counts for All / Pending / This week (India week, Monday start), `filterSolo(jobs, filter, q)`.
- `shopTabs(jobs, now)` -> counts for Open, New, In progress, Waiting for parts, Late, Completed today; `filterShop(jobs, tab, q)` (q matches customer, plate, number); `boardColumns(jobs, now)` (New, In progress, Waiting for parts, Completed today); `withYou(jobs, me)`.
- `costRequestsOf(details)` -> pending cost requests across job details: `{ updateId, job, author, at, text, amount }` (timeline items with `kind === "cost_request"`, `decision === null`, not deleted).
- `timelineOf(detail, { showRemoved })` -> items oldest first by `at`, with the synthetic first entry "Opened the job card" (10.25) and the manager-confirmation entry last.
- `moneyRows(detail)` -> the web Money card rows (estimate not added, charged with old value, received, total).
- `passportFacts(passport)` -> `{ employer: rows with stamp "employer", since: oldest row's at }`.
- `barPct(value, max)`, `barHeight(value, maxEarned, 180)`.

### 6.4 Data the designs show that the API does not send (frontend-only answers; details in section 10)

| Drawn | Source used |
|---|---|
| Trade line of a solo account ("Electrician" + `zap`) | `useTrade()`: the passport's `trade` Line; icon by English label (`Electrician` -> `zap`, `Vehicle technician` -> `car`, else `wrench`) |
| Mobile number in the account menu | `src/lib/device.js`: `rememberMobile(m)` at login / sign-up (`localStorage["kk.mobile"]`), `forgetMobile()` at logout; the line is left out when unknown |
| Full plate "DL 3C AB 1234" | `plate_last4` only: drawn in the same element as `···· 1234`; left out when null |
| Manager home: pending cost requests | `usePendingCostRequests(summary.tiles.open)` |
| Manager home: pending money | `pendingOf(useJobs().data.jobs)` |
| Solo web "This month" card | `useSummary()` (`received`, `jobs`); "Pending money" card: `summary.pending_jobs` |
| Passport: employer-attested count, "since" | `passportFacts()`; "Work by type" and the vehicle per row only when the API sends `work_types` / `vehicle` (today it does not: the card is not drawn, the row shows the month only) |
| My work row job number | `job_id` is not the number: the cell shows the number from `useJobs()` when the job is in the list, else nothing |
| Work type and reason labels | ids -> `strings/base.js` keys `worktype.<id>` and `reason.<code>` (the frontend does not import `shared/`) |

---

## 7. i18n

### 7.1 Mechanism (unchanged)

`src/i18n/index.jsx` (`LanguageProvider`, `useLang`, `useT`, `translate` with `{name}` holes and Hindi fallback, `pickLine`, `pickField`, `usePick`) and the `import.meta.glob` loader `src/strings/index.js` stay as they are. A strings file exports `{ hi: {...}, en: {...} }` with flat dotted keys. `document.documentElement.lang` follows the language (the artboards' `<html lang="hi">` on English files is an export slip).

### 7.2 One strings file per owner (no two units edit the same file)

| File (`src/strings/`) | Owner | Key namespaces |
|---|---|---|
| `base.js` (new file; the old `common.js` is deleted in F2) | F1 | `brand.*` (name, tagline), `action.*` (ok, undo, yes, no, type, speak, retry, send, back, cancel, close), `status.*` (new, in_progress, waiting_parts, completed, late, repeat, confirmed, removed), `pay.*` (paid, pending, partial, received), `stamp.*` (self, employer), `reason.*` (customer_refused, wrong_amount, not_needed), `worktype.*`, `trade.*`, `unit.*` (jobs one/many, per job), `date.*` (today, yesterday, tomorrow, weekday and month names long and short), `err.*` (network, tryAgain, notLoaded) |
| `shell.js` | F2 | `nav.*`, `shell.*` (accountMenu, main, language, logout, mywork, worksAlone, teamCode, unreachable, close), `lang.*` |
| `errors.js` | F2 | the keys kept logic looks up (rule 5): `start.login`, `start.taken`, `start.otpExpired`, `start.startAgain`, `start.wrongOtp`, `start.slowDown`, `start.slowDownMinutes {n}`, `start.wrongTeamCode`, `start.badNumber`, `start.tryAgain`, `reply.network` |
| `voice.js` | F4 | `voice.*` (dock hints per screen, type dock, panel idle, kbd hints, silent, local error lines `voice.slowDown`, `voice.slowDownMinutes {n}`, `voice.tooLong`, `voice.notSaved`, `voice.notHeard`) |
| `reply.js` | F4 | `reply.title.*` (one per `replyLook` id), `reply.fact.*` (job, customer, finding, need, work, estimate, amount, payment, status, vehicle, complaint, with, due), `reply.notAdded`, `reply.seeAnswer`, `reply.network.kept` |
| `startMobile.js` | U1 | `m.start.*` |
| `voiceMobile.js` | U2 | `m.voice.*` (permission, listening, thinking, speaking, heard, earlier visits) |
| `soloMobile.js` | U3 | `m.solo.*` (jobs, empty, job, pending) |
| `shopMobile.js` | U4 | `m.shop.*` (jobs, job, timeline, reasons sheet, my work, passport) |
| `managerMobile.js` | U5 | `m.home.*`, `m.hisaab.*`, `m.ask.*` |
| `startWeb.js` | U6 | `w.start.*`, `w.mywork.*`, `w.passport.*` |
| `voiceWeb.js` | U7 | `w.voice.*` (dialog, listening, heard, open job) |
| `soloWeb.js` | U8 | `w.solo.*`, `w.customer.*` |
| `shopWeb.js` | U9 | `w.shop.*`, `w.job.*`, `w.board.*` |
| `homeWeb.js` | U10 | `w.home.*`, `w.team.*` |
| `moneyWeb.js` | U11 | `w.hisaab.*`, `w.ask.*` |

Rules:

1. A word used by two or more owners is in a foundation file; before adding a key a unit greps `base.js`, `shell.js`, `errors.js`, `voice.js`, `reply.js`. A missing shared word is added to the unit's OWN file under its namespace and reported (8.4); it is never added to a foundation file by a unit.
2. Values come from `node $T/artboard.mjs texts <name>` verbatim, both languages, including the deliberate mixed script of the Hindi set ("Login करें", "Save हो गया", "Parts का wait", "{n} job"). Where the Hindi artboard keeps an English word ("Late", "Home", "Jobs" back link, "Updates", "OK" on the manager's buttons, "Amount", "Export", "Status", "Job"), the `hi` value is that English word. Where phone and web word the same thing differently (phone "You become the manager and get a team code." vs web "...get a code."; nav "काम" vs column "Job"; "पूछिए" vs "पूछें"), each platform file carries its own.
3. Text that looks like sample data but is UI: section titles with counts ("Open jobs · {n}", "Earlier here · {n}", "Awaiting your OK · {n}", "OK all ({n})"), column headers, hints, empty-state copy, example sentences in hints and placeholders ("Sharma ji ki Swift, brake pad lagaye, 1500 liye" is a hint string), the suggestion chips of Ask and Hisaab (fixed strings sent as the question in the screen language), "· no name needed", "not added to total", "works alone", "Customer since {date}", the passport footnote. Text that IS data and never a string: names, vehicles, plates, transcripts, work lines, reply sentences (`response.reply`), amounts, dates, counts, the shop name, the server's `today.line`.
4. aria-labels left in English in the Hindi artboards ("Account menu") ship as drawn in `hi` (10.22).
5. Keys that kept logic modules look up stay available with new values: `start.login`, `start.taken`, `start.otpExpired`, `start.startAgain` and the keys `errorKey()` returns (`start.wrongOtp`, `start.slowDown`, `start.slowDownMinutes`, `start.wrongTeamCode`, `start.badNumber`, `start.tryAgain`, `reply.network`) are defined in `errors.js` (F2) with the canvas wording ("Wrong OTP. Please try again." / the hi artboard's line).
6. No plural engine: English has `unit.job.one` "1 job" and `unit.job.many` "{n} jobs"; Hindi is always "{n} job" (as drawn). `jobsCount(lang, n)` in `lib/format.js` picks.

### 7.3 Formatters added to `src/lib/format.js` (F1; additive, existing exports and their tests untouched; all India time)

| Function | English | Hindi | Drawn on |
|---|---|---|---|
| `clock24(v)` | `11:40` (24 h) | same | timelines, tables, "Completed" column |
| `weekdayDate(lang, v)` | `Sat, Nov 28` | `शनि, 28 नवंबर` | day headers, page subtitles |
| `dayHeader(lang, v, now)` | `Today · Sat, Nov 28` / `Yesterday · …` / `Wed, Nov 25` | `आज · शनि, 28 नवंबर` | solo day cards and group rows |
| `monthDay(lang, v, { short })` | `Nov 27` | `27 नवंबर`; `short`: `27 नवं` (web tables) | visit rows, due dates, pending rows |
| `dateTime(lang, v)` | `Sat, Nov 28 · 11:40` | `शनि, 28 नवंबर · 11:40` | solo job page, customer page |
| `whenShort(lang, v, now)` | `11:40` today, else `Fri 16:05` | same pattern | web timeline, updates from earlier days |
| `monthYear(lang, v)` | `Aug 2026` | `Aug 2026` (Latin, as drawn) | "Customer since", passport "since" |
| `rangeLabel(lang, from, to)` | `Nov 1 – 28, 2026` | `1 – 28 नवंबर 2026` | Hisaab subtitle |
| `chartMonth(lang, "YYYY-MM", width)` | `Jun` … `Nov` | `"long"`: `जून … नवंबर` (phone bars); `"short"`: `जून, जुलाई, अगस्त, सितं, अक्टू, नवं` (web chart) | month charts |
| `dueText(lang, due, now, { phrase })` | `Today`, `Tomorrow`, weekday (`Mon`) within 6 days, else `Nov 26`; `phrase`: `Due today`, `Due tomorrow`, `Due Mon` | `आज`, `कल`, …; phrase: `आज तक`, `कल तक` | job cards, tables (overdue dates are coloured by the caller) |
| `ago(lang, v, now)` | `2 min ago`, `1 hr ago` | `2 मिनट पहले`, `1 घंटा पहले` | which-job pick rows |
| `jobsCount(lang, n)` | `1 job`, `2 jobs` | `2 job` | everywhere a count is drawn |
| `moneyJobs(lang, amount, n)` | `₹1,450 · 2 jobs` | `₹1,450 · 2 job` | pending banners |
| `visitOrdinal(lang, n)` | `3rd visit` | `तीसरी visit` | web job subline |
| `phoneLabel(mobile)`, `groupMobile(digits)` | `+91 90000 00001`, `90000 00001` | same | start pages, account menu |
| `plateLabel(last4)` | `···· 1234` | same | job headers, tables |

`money()` (₹ with the en-IN style comma the artboards draw: `₹14,250`; check `₹1,00,000` against Tessera's en-IN note when a value reaches a lakh, 10.18), `countdown()`, `initial()`, `istDay()`, `dayDiff()` are reused unchanged. Units do not write date or number code of their own; a missing format is reported (8.4).

---

## 8. Work plan

### 8.1 Rules for everyone

- Start each screen from `node $T/artboard.mjs jsx <en-file>`, replace sample data with data from the hooks of `src/data/`, replace repeated markup with kit parts (same style objects), move words to the unit's strings file from `artboard.mjs texts <name>`, then check Hindi with `texts` and `skeleton-diff`.
- Keep the habits of `frontend-map.md` section 8: plain JS + JSDoc, one page per file with a default export, `@/` imports with the file extension, comments in short plain sentences naming the artboard, real `<button type="button">` / `<Link>`, `aria-label` from strings on icon-only controls, `aria-hidden` icons, `role="alert"` on failure lines, `role="status" aria-busy` on loading blocks. Biome must pass (`a11y/useButtonType`, `a11y/useValidAnchor`, `a11y/noSvgWithoutTitle`, `noArrayIndexKey`: every `biome-ignore` needs a reason).
- Undrawn states use the defaults of 10.18 so that eleven engineers produce one look.
- `npm run check` (root) must pass at the end of every foundation step and every unit.

### 8.2 Foundation (in order; one engineer each; the next starts when the previous has passed `npm run check`)

**F1. Tokens, stylesheet, fonts, kit, formatters.** Owns: `FE/index.html`, `FE/package.json` (dependency changes of 1.5 and 1.4 only), `FE/vite.config.js` (manifest colours only), `FE/public/*`, `src/index.css`, `src/main.jsx`, `src/assets/fonts/*`, `src/lib/utils.js`, `src/lib/format.js` + `src/lib/format.test.js` (new cases only), `src/lib/download.js`, `src/lib/device.js`, `src/components/ts/**` (every file of section 2 and `kit.test.jsx`), `src/strings/base.js`. During F1 the old UI still compiles: the old `components/kk`, old pages, old tests and old strings files are untouched (`base.js` is a new file; where it repeats an old key such as `action.ok`, the old `common.js` still wins in the glob order until F2 deletes it, and the kit takes its words as props, so nothing in F1 depends on that). Because preflight is removed in F1, the old screens look wrong in a browser between F1 and F2; their tests still pass (jsdom does not lay out). Done when: kit test passes, `npm run check` passes, and the kit gallery of 9.3 matches the listed artboards part by part.

**F2. Shells, routing skeleton, account menus, deletion of the old look.** Owns: `src/App.jsx`, `src/routes.jsx`, `src/routes.test.jsx`, `src/layouts/*` (`useIsWide.js`, `useLayoutMode.js`, `MobileFrame.jsx`, `MobileShell.jsx`, `WebShell.jsx`, `shell.test.jsx`), `src/session/sections.js`, `src/features/account/*` (`MobileAccountMenu.jsx`, `WebAccountMenu.jsx`, `account.test.jsx`), `src/features/start/logic.js` (the pure helpers of the old `parts.jsx`: `afterLogin`, `errorKey`, `errorWords`, `normaliseTeamCode`, plus the lost-answer recovery of the old `SignupTeamPage` as `verifySignup(api, form)`), every switch file of 4.1, `src/strings/shell.js`, `src/strings/errors.js`. It creates a placeholder at every leaf path of 4.1 and at `features/voice/mobile/VoiceOverlay.jsx`, `features/voice/web/MicPermissionDialog.jsx`, `features/voice/mobile/VoiceDock.jsx`, `features/voice/web/VoicePanel.jsx` (each renders nothing or the shell with the page title). It deletes: `src/components/kk/**`, `src/layouts/PhoneShell.jsx`, `src/layouts/index.jsx`, the old `src/features/account/*`, all old page and view files and their tests in `features/start`, `features/jobs`, `features/job`, `features/summary`, `features/mywork`, `features/voice/*View.jsx`, `JobChoiceRow.jsx`, `ReplySurface.jsx`, `VoiceDock.jsx`, `views.test.jsx`, and the old `src/strings/{common,job,jobs,mywork,parts,shell,start,summary}.js` (the old `voice.js` and `reply.js` stay until F4 rewrites them). Kept pure helpers move first: `surfaceKind` goes from `ReplySurface.jsx` to `features/voice/surface.js` (F4 owns that file afterwards), `features/job/meta.js` and `features/mywork/useShareLink.js` stay where they are, `byDay` is copied into `src/data/derive.js` by F3. Artboards: laptop (frame), imran-menu, web-imran-menu, and the shell of every artboard. Tests: `routes.test.jsx` (every guard, every new address per role, phone vs web leaf per address, `/summary` redirects, `landingFor`, `sectionsFor` per role; the old "web keeps JobsPage mounted" case is replaced by "web opens the job page"), `shell.test.jsx` (header data per role in both languages, pill per role, nav items per role, `aria-current`, language toggle, frame present in mobile mode), `account.test.jsx` (language switch, log out, team code row for a manager only, Escape and scrim close, focus return).

**F3. API seam, mock, data hooks.** Owns: `src/api/**` (all files and tests), `src/data/keys.js`, `src/data/queries.js`, `src/data/derive.js`, `src/data/derive.test.js`. Everything in section 6. Tests: new cases in `api/index.test.js` (new names, once rules), `live/index.test.js` (method, path, body of each new call; `requestText`; the unchanged `open_chat` path), `live/normalize.test.js` (new normalizers), `mock/handlers.test.js` (hisaab, chat, ask, clear, customer, merge, export, roles), `derive.test.js` (every function of 6.3 against the canvas world). Done when the 14 logic files plus the new cases pass.

**F4. Voice core: provider changes, reply mapping, dock, panel frame, previews.** Owns: `src/speech/voiceReducer.js` (+ its test, new case only), `src/features/voice/VoiceProvider.jsx` (+ its test, new cases only), `src/features/voice/shared.js`, `src/features/voice/surface.js`, `src/features/voice/replyLook.js`, `src/features/voice/replyLook.test.js`, `src/features/voice/fixtures.js` (one `SayResponse` per reply id of 5.3, canvas data, both shop kinds), `src/features/voice/dev/PreviewVoice.jsx` (9.2), `src/features/dev/DevRoutes.jsx`, `src/features/voice/mobile/VoiceDock.jsx` (complete: idle dock, TypeDock `withSpeak` and `noMic`; artboards type-mode, no-mic, and the dock of every phone artboard), `src/features/voice/web/VoicePanel.jsx` (complete frame: S1, S5, S6, composer, shortcuts of 5.4, the slot for `PanelBody`), `src/features/voice/dock.test.jsx`, `src/strings/voice.js`, `src/strings/reply.js`. It creates placeholders for `features/voice/web/PanelBody.jsx`, `features/voice/mobile/RepliesGallery.jsx`, `features/voice/web/StatesGallery.jsx`. Tests: `replyLook.test.js` (every row of 5.3 from a fixture, in both languages, with and without a receipt), `dock.test.jsx` (context sent per page, Type opens the box with focus, empty blur returns to the dock, Enter / Shift+Enter / IME, Send disabled while thinking, `noMic` banner, Speak instead; panel: Space / `/` / Ctrl Z rules and their exclusions, composer send, text-only state).

After F4 the app runs end to end with placeholder pages, real shells, real menus, a working dock and panel, and replies not yet drawn.

### 8.3 Parallel units (11; all start after F4; files are disjoint)

Every unit also owns one strings file (7.2) and one or two test files named below. "Uses" lists foundation pieces; a unit may import another unit's file only where "Depends on" says so (the placeholder exists, so the import always resolves).

| Unit | Artboards (en- and hi- of each) | Owns (`src/`) | Uses | Depends on | Tests to write |
|---|---|---|---|---|---|
| **U1 mobile-start** | login, otp, signup-name, signup-otp, signup-kind (+ `/language`, undrawn) | `features/start/mobile/{MobileLanguage,MobileLogin,MobileOtp,MobileSignupName,MobileSignupOtp,MobileSignupKind,parts}.jsx`, `features/start/mobile/start.mobile.test.jsx`, `strings/startMobile.js` | `MobileShell header="brand"`, `MBrand`, `MField`, `MButton`, `MBackLink`, `MTitles`, `MBadge`; `features/start/logic.js`; `api.login` (via `useSession().login`), `api.signup`, `api.signupVerify`, `useHealth`; `lib/device.js` | | 10 digits enable Get OTP, `+91`/`0` paste clean-up, state carried between steps and back links, OTP boxes (auto-advance, backspace, arrows, paste, auto-submit on the 4th digit, red state + error line, next digit after an error starts fresh, double-submit guard), every error line of `errorKey` incl. wait N minutes, sign-up link only with feature `signup`, taken number links to login, pretend OTP compared locally, three kinds -> `signupVerify` bodies, team code normalised, lost-answer recovery, expired OTP path, Enter submits, `from` honoured |
| **U2 mobile-voice** | mic-permission, listening, thinking, reply-saved, network, imran-saved, imran-history, salim-history, replies, laptop (the sheet inside the frame) | `features/voice/mobile/{VoiceOverlay,PermissionSheet,ListeningSheet,ThinkingSheet,ReplySheet,replyParts,RepliesGallery}.jsx`, `features/voice/mobile/overlay.test.jsx`, `strings/voiceMobile.js` | `MSheet`, `MReply`, `MRowList`, `MBadge`, `MNote`, `MButton`; `useVoice`, `surface.js`, `replyLook.js`, `fixtures.js`; `lib/format.js` | | one sheet stays open across the loop; scrim tap while listening stops AND sends; thinking cannot be closed; each reply id draws its head, line, extra and buttons in both languages; Undo / OK / Yes / No / Type / Speak / Retry call the right voice functions; pick rows (`matches` opens the job, `which_job` chooses); Speaking row only while `speaking` and stops on tap; saved facts for shop and solo incl. the estimate suffix and badges; history sheet for solo and shop; focus lands in the sheet and returns; reduced motion |
| **U3 mobile-solo** | imran-jobs, empty-jobs, imran-job, imran-pending | `features/jobs/mobile/{MobileSoloJobs,soloParts}.jsx`, `features/job/mobile/{MobileSoloJob,FieldEditSheet}.jsx`, `features/pending/mobile/MobilePending.jsx`, `features/jobs/mobile/solo.test.jsx`, `strings/soloMobile.js` | `MobileShell`, `VoiceDock`, `MPending`, `MCard`, `MBadge`, `MRowList`, `MTitles`, `MBackLink`, `MIconButton`, `MMetric`, `MButton`, `MSheet`, `MField`; `useJobs`, `useJob`, `pendingOf`, `soloDays`; `api.markPaid`, `api.editJob`; `useVoice().present`, `highlightJobId` | | day groups newest first with Today / Yesterday headers; every row links to its job; Paid / Pending / partial badge from `payment`; banner only when something is pending, with total and count; saved row tinted while the reply is open; empty state; skeleton, failed + Retry, stale list kept on a failed refetch; 5 s polling flag; job page fields, "As said", earlier jobs, gone job (404/403) returns to `/jobs`, bad id redirects; pencil opens the edit sheet above the keyboard, unchanged or empty just closes, save shows the reply with Undo; Mark received disables all buttons while one is pending and shows the reply |
| **U4 mobile-shop** | raju-jobs, raju-job141, meena-job137, raju-mera-kaam, raju-passport | `features/jobs/mobile/MobileShopJobs.jsx`, `features/job/mobile/{MobileShopJob,Timeline,ReasonSheet}.jsx`, `features/mywork/mobile/{MobileMyWork,MobilePassport}.jsx`, `features/job/mobile/shop.test.jsx`, `features/mywork/mobile/mywork.mobile.test.jsx`, `strings/shopMobile.js` | `MobileShell`, `MobileFrame bare`, `VoiceDock`, `MJobCard`, `MBadge`, `MRowList`, `MNote`, `MCard`, `MBars`, `MButton`, `MSheet`, `MTitles`, `MBackLink`; `useJobs`, `useJob`, `useMyWork`, `usePassport`, `timelineOf`, `passportFacts`; `api.decide`; `features/job/meta.js`, `features/mywork/useShareLink.js` | | open jobs with count, order, status then Late badge (a late job keeps its due day, as en-raju-jobs draws it); job header, badges (Completed, Confirmed, Repeat), field card, every timeline state (opened, cost request pending / approved note / sent back, corrected amount struck with "changed" note, removed update, payment note, confirmation + lock note), back link label by origin; reason sheet opens from router state, three reasons call `decide` with the right reason, Cancel and scrim return, manager only; technician never sees No / OK; My work counts, rows, stamps, Share (share sheet, clipboard "copied" for 2 s, open page), empty state; passport: name, facts, rows, not-found state, no customer or price |
| **U5 mobile-manager-money** | meena-home, meena-overdue, meena-hisaab, imran-hisaab, imran-chat | `features/home/mobile/{MobileHome,MobileTileList,homeParts}.jsx`, `features/hisaab/mobile/MobileHisaab.jsx`, `features/ask/mobile/{MobileAsk,chatParts}.jsx`, `features/home/mobile/home.mobile.test.jsx`, `features/hisaab/mobile/money.mobile.test.jsx`, `strings/managerMobile.js` | `MobileShell`, `VoiceDock`, `MJobCard`, `MPending`, `MCard`, `MMetric`, `MBars`, `MBadge`, `MButton`, `MTitles`, `MBackLink`; `useSummary`, `useJobs`, `usePendingCostRequests`, `pendingOf`, `useHisaab`, `useChat`; `api.confirmJob`, `api.confirmAll`, `api.decide`, `api.ask`; `useVoice().present` | U4 (`/jobs/:id` with state `{ decide, from: "home" }` opens U4's reason sheet) | today box from `summary.today`, four tiles with counts and links to `/home/<tile>`, awaiting-OK rows with per-row OK and "OK all", cost request card with OK (approve) and No (navigates with state), pending banner to `/hisaab`, "All job cards"; tile list title, line and cards per tile; Hisaab for solo (regular customers) and manager (technicians) from `people.kind`, bars scaled to the largest earned value, pending row to `/pending`, CTA to `/ask`; chat: history oldest first, a typed question appends question then answer, figures and table answers, a line-only answer, chips send their text, mic records a question when a mic exists, failed send keeps the text and shows the error line |
| **U6 web-start-mywork** | web-login, web-signup, web-raju-mywork, web-passport (+ web `/language`, undrawn) | `features/start/web/{AuthPage,WebLanguage,WebLogin,WebSignup,parts}.jsx`, `features/mywork/web/{WebMyWork,WebPassport}.jsx`, `features/start/web/start.web.test.jsx`, `features/mywork/web/mywork.web.test.jsx`, `strings/startWeb.js` | `WBrand`, `WButton`, `WBadge`, `WTable`, `WStats`, `WCard`, `WFilters`, `WBars`, `WPage`, `WebShell`; `features/start/logic.js`; `useHealth`, `useMyWork`, `usePassport`, `useJobs`, `passportFacts`; `useShareLink.js` | | login: number then OTP on one card, "Change" re-opens the number and clears the OTP, wrong OTP state, every error line, `from` honoured; sign-up: stepper done / current / upcoming, steps 1 and 2 (undrawn, built from the same parts), step 3 choice cards as a radio group, team code field only for Join, Back per step, same `signupVerify` bodies and recovery as the phone; My work: stat strip, tabs filter, table, copy link ("copied" for 2 s), open page in a new tab, empty state; passport: hero, stats, tables, not-found state |
| **U7 web-voice** | web-mic-permission (dialog), web-listening (panel), web-voice-states (S2 to S4, S7 to S20) | `features/voice/web/{PanelBody,ListeningBlock,HeardCard,ReplyCard,MicPermissionDialog,StatesGallery}.jsx`, `features/voice/web/panel.test.jsx`, `strings/voiceWeb.js` | `ts/w/dark/*`, `WButton`, `Modal`; `useVoice`, `surface.js`, `replyLook.js`, `fixtures.js` | | dialog: Allow / Type instead / Escape, focus trap, focus to the composer afterwards; listening block: 28 bars from the last 28 levels, timer, track width, Stop, ring on the panel, mic row and hints hidden; heard card; each reply id draws chip tone and icon, title, body, heard line, fact rows, buttons or choice rows in both languages; `job_closed` has no button; "Open job {n}" navigates; focus moves to the primary button on a new reply unless the person is typing; Escape dismisses |
| **U8 web-solo** | web-imran-jobs, web-empty, web-imran-customer (and the page under web-mic-permission, web-listening) | `features/jobs/web/{WebSoloJobs,soloTable,EmptyHero,ThisMonthCard}.jsx`, `features/money/web/PendingMoneyCard.jsx`, `features/customer/web/{WebCustomer,SelectedJobCard,FieldEditor,MergeDialog}.jsx`, `features/job/web/WebSoloJob.jsx`, `features/jobs/web/solo.web.test.jsx`, `features/customer/web/customer.web.test.jsx`, `strings/soloWeb.js` | `WebShell`, `VoicePanel`, `WPage`, `WTable`, `WFilters`, `WBadge`, `WButton`, `WCard`, `WStats`, `WIconButton`, `WBackLink`, `Modal`; `useJobs`, `useSummary`, `useCustomer`, `useJob`, `soloDays`, `soloFilters`, `filterSolo`, `pendingOf`; `api.exportJobs` + `saveBlob`, `api.markPaid`, `api.editJob`, `api.mergeCustomer`; `useVoice()` (`highlightJobId`, `present`) | | day group rows, filters with counts and `?filter=`, search `?q=`, empty result line, just-saved row tint + badge + customer link while the reply is open, customer names link to `/customers/:id?job=`, "No customer" is plain, Export downloads, Received buttons, This month card, empty page (hero, hint tiles, dashed card, no Export / side cards); customer: head, selected job (latest, or `?job=`), as-said, five field cards incl. "Not said", pencils edit what `PATCH` allows (10.16), all-jobs table selects a job, stats card, panel context chip, merge dialog (pick another customer, confirm, refusal line), unknown customer -> `/jobs`; `/jobs/:id` on the web redirects to the customer page |
| **U9 web-shop** | web-raju-jobs, web-salim-history, web-raju-job141, web-meena-board, web-meena-late | `features/jobs/web/{WebShopJobs,JobsTable,JobsBoard,WithYouCard,EarlierVisitsCard}.jsx`, `features/job/web/{WebShopJob,WebTimeline,MoneyCard,jobParts}.jsx`, `features/jobs/web/shop.web.test.jsx`, `features/job/web/job.web.test.jsx`, `strings/shopWeb.js` | `WebShell`, `VoicePanel`, `WPage`, `WTable`, `WFilters`, `WBadge`, `WButton`, `WCard`, `WStats`, `WPerson`, `WBackLink`, `Avatar`; `useJobs`, `useJob`, `shopTabs`, `filterShop`, `boardColumns`, `withYou`, `timelineOf`, `moneyRows`; `useVoice()` | U10 (`features/team/web/TeamTodayCard.jsx` on the Late view) | tabs with counts and `?filter=`, search, table rows link to the job, overdue due in red, highlighted row + "Earlier visits" card only while a history answer is open, "With you" for a technician, Team today for a manager; manager: Table / Board control (`?view=`), board columns and cards, "Just made" card while the reply is open, default view board for a manager and table for a technician; job page: head with number, badges, Previous / Next from `neighbors` (disabled at the ends), stat strip, complaint card, timeline states, "Show removed" toggle, money card, confirmed card, earlier visits, panel context chip, gone job -> `/jobs` |
| **U10 web-home** | web-meena-home, web-meena-cost | `features/home/web/{WebHome,TodayStrip,AwaitingOkCard,CostRequestsCard,ReasonMenu,ManagerPendingCard}.jsx`, `features/team/web/TeamTodayCard.jsx`, `features/home/web/home.web.test.jsx`, `strings/homeWeb.js` | `WebShell`, `VoicePanel`, `WPage`, `WStats`, `WCard`, `WTable`, `WBadge`, `WButton`, `WPerson`, `Popover`; `useSummary`, `useJobs`, `usePendingCostRequests`, `pendingOf`; `api.confirmJob`, `api.confirmAll`, `api.decide`; `useVoice().present` | | today strip, four tiles and their links, awaiting-OK table: row OK, checkboxes, "OK all ({n})" (10.15), empty line; cost request row: OK approves, No opens the reason menu (focus ring on No, `role="menu"`, three items, Escape and outside click close, focus returns), a reason sends `sent_back`; pending money card from `pendingOf`; Team today rows; failure lines; buttons disabled while a call is pending |
| **U11 web-money** | web-imran-hisaab, web-meena-hisaab, web-imran-ask | `features/hisaab/web/{WebHisaab,AskPanel,hisaabParts}.jsx`, `features/ask/web/{WebAsk,AnswerCard,AskComposer,ScopeCards}.jsx`, `features/hisaab/web/hisaab.web.test.jsx`, `features/ask/web/ask.web.test.jsx`, `strings/moneyWeb.js` | `WebShell`, `WPage`, `WStats`, `WCard`, `WTable`, `WBars`, `WFilters` (`WMonthSelect`), `WButton`, `ts/w/dark/*`; `useHisaab`, `useChat`; `api.ask`, `api.clearChat` | U8 (`features/money/web/PendingMoneyCard.jsx`, solo Hisaab side column) | month select lists the months the shop has (from `months` back to the first) and writes `?month=`, future month impossible, four tiles (pending tile links: solo `/jobs?filter=pending`, manager `/home`), twin-bar heights, work-type table with labels from `worktype.*`, people table by `people.kind`, Ask panel chips navigate to `/ask` with the question in router state and it is sent once on arrival, panel composer does the same; Ask: thread oldest first, figures / table / series / compare (undrawn: two figure tiles) / line-only answers, Clear empties after `clearChat`, composer Enter and button, mic when usable, pending and failed states, side cards |

### 8.4 When a unit finds a problem in a foundation file

Foundation files (kit, shells, switch files, `src/api`, `src/data`, `src/lib`, voice core, the four foundation strings files, `index.css`) are read-only for units. A unit that finds a wrong value, a missing variant, a missing class, a missing string or a missing format does three things: (1) writes the finding in its hand-over under "Foundation issues" with the file, the artboard and the generated-JSX line that proves it; (2) works around it INSIDE its own files (a local style constant spread over the kit part's `style` prop where that is enough, a local component otherwise, a key in its own strings file), marked with the comment `// FOUNDATION: <what is wrong>`; (3) carries on. After the units, one engineer applies the collected foundation fixes and removes the marked workarounds. A unit never edits another unit's files either: the same report-and-carry-on rule applies.

---

## 9. Verification

### 9.1 Fidelity, per artboard (both languages)

The canvas is served at `http://localhost:4310`, the app at `http://localhost:5173` with the live API behind its `/api` proxy (both already running: never start or stop them). For every artboard a unit owns, in `en` and `hi`:

```
node $T/fidelity.mjs compare --file en-imran-jobs.dc.html --url "http://localhost:5173/jobs" \
  --login 9000000001:1111 --lang en --do "eval:document.documentElement.dataset.still=1" \
  --out $SP/tmp/<unit>/en-imran-jobs
```

It renders both pages in the same headless Chrome at the artboard's frame (390x844 phone boards, 1440 wide web boards; `--full` for the tall ones: imran-job, imran-hisaab, imran-chat, raju-job141, raju-mera-kaam, raju-passport, meena-home, meena-hisaab and every web page) and writes `artboard.png`, `app.png`, `diff.png`, `artboard.json`, `app.json`, `report.txt`. The engineer READS both PNGs side by side, then the report. A screen is done when:

1. every UI string of the artboard is matched in the app with zero style differences (font family, size, weight, line height, colour, letter spacing) and zero box differences (x, y, width, height) for matched texts whose surrounding data has the same length; where live data is longer or shorter than the sample, boxes may shift along the flow and nothing else;
2. every icon matches by name, size, stroke and stroke width;
3. container boxes (cards, rows, pills, buttons, table cells, the shell regions) have the artboard's size, padding, border, radius, background and shadow;
4. texts "only in the artboard" are all sample data, texts "only in the app" are all live data (or one of the undrawn additions listed in section 10, named in the hand-over);
5. the Hindi run shows no clipped or overlapping text that the hi artboard does not show.

The phone-width app has two wrapper elements the artboard lacks (`MobileFrame`), so reports may list two extra ancestors: expected. Tablet and frame checks: `--touch --w 1024 --h 768` and `--touch --w 820 --h 1180` must give the phone-width design inside the 390px column on `#f5f5fc` with the 1px ring (as `en-laptop`), and `--w 1280 --h 860` without `--touch` must give the web design. Compare `en-laptop` / `hi-laptop` with `--w 1024 --h 860` (a narrow desktop window: phone-width design, silent).

Logins: Imran (solo) `9000000001:1111`, Meena (manager) `9000000002:2222`, Raju `9000000003:3333`, Salim `9000000004:4444`. Signed-out artboards need no login. Captures go under `$SP/tmp/<unit>/` only.

### 9.2 States that the live data or a headless browser cannot reach

- Voice states: `src/features/voice/dev/PreviewVoice.jsx` (F4, DEV only) wraps the signed-in pages; with `?voice=<name>` in the address it overrides the voice context value (`phase`, `secondsLeft`, `levels`, `heard`, `response`, `localError`, `speaking`, `micAvailable`, `micBlocked`, `inputMode`, `highlightJobId`) from the fixtures. Names: `permission`, `listening18`, `thinking`, `type`, `nomic`, and one per reply id of 5.3 (`saved-shop`, `saved-solo`, `history-solo`, `history-shop`, `network`, `new_job`, `count-parts`, `count-late`, `job_closed`, …). Example: `--url "http://localhost:5173/jobs?voice=listening18"` against `en-listening.dc.html` as Raju; `...?voice=saved-solo` against `en-imran-saved.dc.html` and `...?voice=saved-solo-short` (`--w 1024`) against `en-laptop.dc.html` as Imran; `/jobs/37?voice=job_closed` against `en-web-raju-job141.dc.html`. The preview is not in a production build (`import.meta.env.DEV` guard, tree-shaken).
- The two documentation boards: `/dev/replies` and `/dev/voice-states` (4.3). `/dev/voice-states` is compared with `--w 1600 --full` and must match.
- Menus and local state: `--do "click:role=button[name=\"Account menu\"]"` (imran-menu, web-imran-menu), `--do "click:text=No"` (web-meena-cost), router state for meena-job137 (`--do` click the home card's No).
- Screens whose drawn state needs data the seed lacks (Imran has no open job; nobody has a partial payment; job 141 is "New" in the live data but "Completed" on its artboard): compare structure on the nearest live record (for the shop job page use a completed and confirmed job, e.g. id 14 = job 118, and job 37 = 141 for the removed updates), and cover the exact drawn state in the unit's vitest file on the mock world. Typed sentences through `POST /api/say` are allowed for reaching a state (the running API has `speech: "none"`, `nlu: "rules"`); they change live data, so say so in the hand-over.
- Error screens (wrong OTP is live: OTP `1121` for `9000000001`), slow down, network: vitest with a failing adapter; one capture with DevTools offline where cheap.

### 9.3 Kit gallery (F1)

`/dev/kit` (DEV only, in `features/dev/DevRoutes.jsx` once F4 exists; before that a temporary route in F1's hand-over) renders every kit part in every variant with the artboard's sample text. F1 compares each part's box and computed style with the same element in the "Lift from" artboard using `artboard.json` (search by text) and lists the result per part.

### 9.4 Behaviour: vitest

Tests render `QueryClientProvider > LanguageProvider initial > MemoryRouter` on the mock world (`freshWorld()`, `loginAs()`, `CANVAS_NOW`), mock `@/layouts/useIsWide.js` for the mode, and query by role and visible text. They assert behaviour and words, never styles or classes. The 14 logic files stay green throughout; each unit's cases are listed in 8.3; the baseline count before F1 (`npm test -w frontend`) is recorded in F1's hand-over and the logic-file count may only grow.

### 9.5 End to end against the live backend (after all units; one pass per persona, phone-width at 390x844 `--touch` and web at 1440x900, both languages)

- **Signed out**: `/` -> language -> login; wrong OTP, right OTP; deep link `/jobs/37` kept through login; sign-up as a new number: name -> pretend OTP -> Alone -> empty Jobs; again with Join + Meena's team code (from her account menu) -> technician Jobs; again with Start a team -> manager Home with a team code in the menu. Log out.
- **Imran (solo)**: Jobs list by day, pending banner -> Pending -> Mark received -> reply with Undo -> Undo. Type "Sharma ji ke yahan switch badla 300 liye" -> thinking -> Saved with facts -> row tinted -> OK. Type a history question -> answer. Open a job -> edit the amount -> reply -> Undo. Hisaab (figures equal `GET /api/hisaab`) -> Ask -> chip question -> answer card; type an accounts question on the Jobs dock -> reply with "See the answer" -> Ask shows it. Web: filters, search, Export downloads a CSV, customer page, merge two customers (then check Jobs), month select back one month, Clear chat. Account menu: switch language (whole UI flips, `<html lang>` follows), My work -> share link -> `/p/<token>` signed out in a private window. Log out.
- **Raju (technician)**: Job cards list and table, tabs, search; open 141; type an update on the job page ("brake pad badle 1500 ka estimate") -> Saved with Estimate "not added" -> Undo; type on Jobs without a name -> Which job? -> pick; a name with two cars -> jobs found -> open one. `/home`, `/hisaab`, `/ask`, `/customers/8` redirect to `/jobs`. My work counts and stamps. Web: Previous / Next, Show removed on 141, "With you".
- **Salim (technician)**: history question about Sharma ji's Swift -> history answer; on the web the row is highlighted and "Earlier visits" appears until OK.
- **Meena (manager)**: lands on Home; counts equal `GET /api/summary`; tile Late -> list; OK one awaiting job -> reply -> Undo; "OK all" -> Confirmed -> Undo; cost request No -> reason -> the request leaves, the job page shows "sent back"; cost request OK on the other. Type "Sab theek hai" and "Kitne job late hain?" -> replies. Web: board, "Verma ji ki Activa ka naya job banao" typed -> Job made + "Just made" card -> Undo; Late table; Hisaab with technicians; Ask.
- **Loop and device rules**: mic permission explainer once per device then the browser prompt (a build with speech on is needed for listening; with `speech: "none"` and no browser recognition the text-only states show, which is itself checked); 25 s hard stop; Retry after going offline resends once (one saved row, not two); leaving for My work ends an open loop; phone speaks and shows the Speaking row, the web is silent; token refused -> login; server stopped -> "cannot reach" with Retry and auto-recovery; resize a desktop window across 1025px mid-reply: the reply survives the design swap.
- **Checks**: `npm run check` and `npm run build` pass; `docker compose up -d --build web` then `scripts/smoke.sh http://localhost:8080` (the owner runs these two: they rebuild a container).

---

## 10. Risks and open questions (each with the answer to build to)

Risks

- **R1. Preflight removal.** Dropping Tailwind's reset is what makes generated JSX render like the artboards, but any element the artboard does not style falls back to browser defaults (button font, fieldset border, heading margins). Answer: styles are lifted whole, and `kk-btn-reset` covers converted buttons; F1 checks the kit in Chrome and Safari.
- **R2. Mock and live drift.** Tests run on the mock, screens ship on the live API. Answer: F3 mirrors every new field in the mock and derives the `receipt`; section 9.5 is done on the live API for every persona.
- **R3. Stale live money columns** (`paid 0`, `due_amount == total` on paid jobs until a reseed). Answer: marks, filters and totals read `payment`; customer-page stats (`stats.pending`) are shown as sent and will look wrong until the owner reseeds (`npm run seed:reset`): say so, do not "fix" it in the client.
- **R4. `mode.speech` is `"none"` on the running API**, so the mic states cannot be exercised live. Answer: the `?voice=` preview for fidelity, vitest with fake engines for behaviour; a final manual pass on a build with the speech key before shipping.
- **R5. Fonts.** If the exact Google files cannot be fetched, text widths can differ from the artboards by fractions of a pixel. Answer: 1.4, and report which path was taken.
- **R6. Eleven parallel units on one look.** Answer: kit lifted once, style objects never retyped, the rule of 8.4, and undrawn defaults fixed in Q18.
- **R7. Hindi in fixed-width columns** (76px date, 56/80px month, 104px label, 92px fact label) wraps exactly as the CSS dictates; the hi artboards accept it. Answer: do not widen; report any overlap seen in the hi capture.
- **R8. Biome a11y rules** reject straight copies (anchors without real targets, unlabeled inputs). Answer: section 1.2 rule 5; labels from strings.
- **R9. The web container on port 8080 still serves the old build** and must be rebuilt by the owner at the end.

Open questions

1. **Column width on phones wider than 390px.** Decision as given: the 390px column centred on `#f5f5fc` with the ring (so a 412px or 430px phone shows 11 to 20px gutters). Built so, with `MOBILE_COLUMN` in one place. Recommended to the owner: let the column fill the viewport up to 480px and frame it only above that.
2. **Language before login** is not drawn. Build: keep the forced `/language` page (behaviour and guards unchanged), drawn only from start kit parts: brand header, sheet, title "भाषा चुनिए / Choose language" and two full-width secondary 56 buttons "हिंदी", "English" (web: the auth hero and a 480 card with two secondary 40 buttons). No toggle is added to drawn signed-out screens.
3. **Trade.** The drawn sign-up has no trade step, so new accounts get the server default `general`; the trade picker of the old step 3 is dropped with its surface. The header's trade line comes from `useTrade()` (6.4). Recommended later: `shop.trade` in `GET /api/me`.
4. **Mobile number in the account menu** is not in `Me`. Build: remembered on the device at login (6.4), left out when unknown. Recommended later: `user.mobile` in `Me`.
5. **Full plate** is drawn; the API has `plate_last4`. Build: `···· 1234`.
6. **Manager home data**: pending cost requests and pending money are not in the summary. Build: derived (6.4) at the cost of one job request per open job. Recommended later: both lists in `ManagerSummary`.
7. **Passport** lacks employer count, "since", work by type, vehicle per row. Build: the first two derived from rows; "Work by type" and the vehicle are drawn only when the API sends them (today: left out). The public address stays `/p/:token` (the artboard's `/w/…` text is sample).
8. **Which count a count answer is** (late, parts, awaiting, open) is not in the answer. Build: `countKind(rows)` from the rows' own status; recommended later: a discriminator on the card.
9. **Scale of the 17 reply states not drawn in a phone**: phone scale (56px circle, 22px title, 19px line, 18px for error lines as on network, 56px buttons) with the board's content. Pick-row subtitle stays 15px as drawn.
10. **`open_chat`**: the adapter keeps answering in place; the reply adds "See the answer" to `/ask` (5.3). No adapter change.
11. **Read back, then save (`hold`)** is not drawn anywhere: seam calls exist, no screen uses them.
12. **Team code** for a team's manager is not drawn in either menu. Build: one extra row in the menu's identity block ("Team code" label 16 muted + the code 16/500; web 13/14px) so existing behaviour survives; listed as an addition in the fidelity hand-over.
13. **Web job page**: a full page for a team (`web-raju-job141`), so the old "list stays mounted beside the job" behaviour and its route test go; list state lives in the address. A solo account has no web job page: `/jobs/:id` on the web redirects to `/customers/<customer_id>?job=<id>`, and for a job with no customer shows the "Selected job" card alone under a Jobs back link.
14. **Addresses**: `/home`, `/home/:tile`, `/hisaab`, `/ask`, `/pending`, `/customers/:id` are new; `/summary` redirects; `/signup/team` keeps its name (the drawn step is "How do you work?"). A manager lands on `/home`.
15. **"OK all ({n})" with checkboxes**: the API confirms one job or all. Build: all boxes start ticked; when all are ticked the button calls `confirmAll`, otherwise it calls `confirmJob` for each ticked row in turn and presents the last answer; with none ticked it is disabled.
16. **Field pencils**: `PATCH /api/jobs/:id` edits `customer`, `vehicle`, `complaint`, `amount` only. Build: the Amount pencil edits in place (phone: sheet with one field; web: the card turns into an input with Save / Cancel); the pencils on Finding, Work, Payment and Parts cost focus the dock / composer with the context chip set, so the change is said or typed as a sentence. The customer name is edited from the phone job title (tap, as today) and from the web customer page head.
17. **Merge customer** flow is not drawn. Build: a web dialog (the mic dialog's box) listing the other customers of `useJobs()` by name with a search field, one confirm step naming both, then `mergeCustomer`.
18. **Undrawn states, one answer for all units.** Hover and pressed: classes of 1.5. Focus: the global ring. Disabled and busy: `kk-disabled` + `aria-busy`. Loading: still blocks of `var(--surface-subtle)`, radius 8, in the shape of the content, `role="status" aria-busy` (nothing pulses). Empty list: one line 16px (web 14px) `var(--ink-muted)` in the place of the list, worded in the unit's strings. Load failure with no data: an error line (phone `MErrorLine`; web the same at 14px with `triangle-alert` 16) + a secondary Retry; a failed refetch keeps the old data. Action failure: the error line under the control, `role="alert"`. Web login before the OTP step: number field + primary "Get OTP"; then the OTP row appears with focus in the first box. OTP boxes at rest: `1px solid #8f8f8f`. Rupees keep the artboards' grouping (`₹14,250`); at one lakh use en-IN grouping (`₹1,00,000`).
19. **Speech**: spoken on touch devices (phones and tablets), silent on any desktop-class pointer including the framed column in a narrow desktop window. The Speaking row is a button and leaves when speech ends.
20. **Motion** is not drawn. Build: sheet slide-up and fades 200 ms, dots and recording dot pulse, level bars and progress move; nothing else; all off with reduced motion. The phone's old waveform is gone (not drawn).
21. **Names on Hindi screens**: the hi artboards keep people's names in Latin script while the API carries `*_hi`. Build as drawn: `name`, `customer`, `vehicle`, `assignee` in Latin in both languages; work lines and replies in the screen language. (One switch in `usePick().field` if the owner prefers Devanagari names.)
22. **English left in Hindi artboards** ("Account menu" aria-label, "Late", "Home", "Jobs", "Updates", "Amount", "Export", "OK" on the manager's buttons): shipped as drawn.
23. **Nav items**: by section (4.2). `web-empty` draws three items for Ravi where a solo account gets four (My work): persona slip, four are built. "Ask" for a manager opens the same Ask page.
24. **Hisaab month**: phone has no picker (current month only, as drawn); web has the select. For a past month the labels keep their words ("Earned this month" becomes the month's name: `w.hisaab.earnedIn {month}`), the comparison row is the month before, and "Pending money" stays today's figure (the API's rule).
25. **Timeline**: shown oldest first by `at`; first entry "Opened the job card" is synthesised from the job (creator unknown: the manager's name is not sent, so the entry shows the time and the New badge only); "Show removed" hides removed updates when off and is on by default when the job has any (the drawn state); entries from an earlier day show `whenShort`.
26. **Export** exports the whole shop whatever the filter (the API's rule) and uses the `list` icon as drawn.
27. **Late-list order** and jobs order: as the API sends (`/api/jobs` order); board columns keep that order.
28. **Tile lists other than Late** and **the manager's pending list** are not drawn. Build: the Late layout with the tile's own title, line and hint; `/pending` for a manager uses the solo layout with "customer · vehicle" titles.
29. **Dock hint on `meena-job137`** repeats the Jobs hint (prototype leftover): the job page hint "Speak here, no name needed" is used on every team job page.
30. **Design strings vs `shared/strings.ts`** (stamp wording, reason labels, work-type labels): the canvas wins for UI labels in `base.js`; server-worded sentences are shown as sent.
