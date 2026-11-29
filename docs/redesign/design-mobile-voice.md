# Design spec: mobile voice loop ("mobile-voice" artboards)

Source: `<repo>/canvas/{en,hi}-{mic-permission,listening,thinking,reply-saved,type-mode,no-mic,network,replies,laptop}.dc.html`, `canvas/canvas.json`, `canvas/Main.dc.html`, `canvas/ds/tessera/tokens.json`.

All style strings below are copied verbatim from the artboards with the `{{holes}}` resolved to the shipped teal (`primary` prop default `#0f766e`). Nothing here is paraphrased; where a value is my inference it is marked "(inferred)".

## 0. Shared facts

### 0.1 Product framing (Main.dc.html)
"KaamKosh — One sentence in, one line back, *saved*." Five steps: 1 Tap the mic, 2 Say one sentence, 3 Tap to stop, 4 Filed and saved, 5 One line back. Personas: Imran (solo electrician, 90000 00001 · OTP 1111), Raju (technician, Meena Service Centre, 90000 00003 · OTP 3333), Meena (manager and owner, 90000 00002 · OTP 2222). Footer note: "Two versions on this canvas: the English page and the हिंदी page. Phone-width screens, 390 px; a wide screen shows the same column centred. Built on the Tessera design system." The canvas row these artboards sit in is titled "Voice loop: tap, speak, stop, saved, hear" (row 2) and "Every reply, and the wide screen" (row 6).

### 0.2 Fonts and global CSS (identical `<helmet>` in every artboard)
```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap">
<style>body{margin:0} a{color:#0c615a}a:hover{color:#0a4f49} textarea::placeholder,input::placeholder{color:#707070}</style>
```
- Root font stack (on every root): `font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif`. Weights used: 400, 500, 600 only. Instrument Serif is loaded but not used on any of these nine artboards.
- Links without an explicit colour are `#0c615a` (teal `primaryText`), hover `#0a4f49` (literal in the helmet; not produced by the script).
- Placeholder colour `#707070` (Tessera `ink-subtle`).
- No `@keyframes`, `transition`, `:focus`, `:active` or `:disabled` rule exists in any of the nine files.
- The smallest app text is 16px (Tessera `body-md` is 14px; the app deliberately runs larger). The only smaller sizes are on the `replies` board: 15px (pick-row subtitle) and 14px (designer caption, not app UI).

### 0.3 Teal colour holes (artboard script; default `primary = #0f766e`)
The script only does colour maths (`renderVals`): `mix(to,k)` = per-channel `round(c*(1-k)+to*k)`; W=white, K=black, D=`[22,22,22]`. No other logic, no state, no timers in any of these artboards.

| Hole | Formula | Value with #0f766e | Used on these artboards | Closest Tessera token (violet in tokens.json) |
|---|---|---|---|---|
| `primary` | — | `#0f766e` | mic button, primary buttons, progress fill, first thinking dot | `primary` (#7d52f4) |
| `primarySoft` | mix(W,0.92) | `#ecf4f3` | avatar fill, In-progress badge fill, mic-permission circle, stop-button halo, Correction icon circle | `primary-soft` (#f5f2ff) |
| `primaryLine` | mix(W,0.75) | `#c3dddb` | In-progress badge border, mic-permission circle border, Correction icon circle border | none |
| `primaryText` | mix(K,0.18) | `#0c615a` | link colour, In-progress badge text/icon, "Speaking" row, "About 2 seconds", 44px mic glyph | `primary-text` (#6638e0) |
| `primaryMid` | mix(W,0.2) | `#3f918b` | not used here | none |
| `primaryLight` | mix(W,0.4) | `#6fada8` | second thinking dot | none |
| `primaryPale` | mix(W,0.6) | `#9fc8c5` | third thinking dot | none |
| `primaryTint` | mix(W,0.8) | `#cfe4e2` | not used here | none |
| `primaryMist` | mix(W,0.95) | `#f3f8f8` | not used here | none |
| `pDarkSoft` | mix(D,0.78) | `#142b29` | not used here | none |
| `pDarkLine` | mix(D,0.55) | `#13413e` | not used here | none |
| `pDarkText` | mix(W,0.5) | `#87bbb7` | not used here | none |
| `primaryShadow` | — | `inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` | mic button, primary buttons, stop button | `shadow-primary` (same recipe, violet rgb) |

### 0.4 Literal -> Tessera token map (keep the literal; this is the name behind it)
| Literal | Tessera token |
|---|---|
| `#101010` | `shell` |
| `#181818` | `shell-raised` |
| `#2a2a2a` | `shell-line` |
| `#ffffff` | `surface` / `on-shell` / `on-primary` |
| `#a6a6a6` | `on-shell-muted` |
| `#141414` | `ink` |
| `#5c5c5c` | `ink-muted` |
| `#707070` | `ink-subtle` |
| `#ebebeb` | `line` |
| `#8f8f8f` | `line-strong` |
| `#f7f7f7` | `surface-subtle` |
| `#f5f5fc` | `surface-page` |
| `#dbdbdb` | `fill-rest` |
| `#edfac5` / `#d5e5a3` / `#3b5b00` | `success-soft` / `success-line` / `success-text` |
| `#fdf1ca` / `#ebd9a0` / `#8f5200` | `warning-soft` / `warning-line` / `warning-text` |
| `#e8e8fb` / `#d2d6f5` / `#1f149e` | `info-soft` / `info-line` / `info-text` |
| `#fff1f0` / `#f9d0d0` / `#c22f48` | `danger-soft` / `danger-line` / `danger-text` |
| `#d4354f` | `danger-solid` |
| `rgba(16,16,16,0.5)` | scrim; no token (it is `shell` at 50%) |
| `0 1px 2px rgba(16,16,16,0.05)` | `shadow-xs` |
| `0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)` | `shadow-md` |
| `4px / 8px / 12px / 16px / 20px / 24px / 32px / 48px` | `space-1 / -2 / -3 / -4 / -5 / -6 / -8 / -12` (6px, 10px, 14px, 18px are off-scale literals) |
| `6px / 8px / 12px / 16px / 999px` radius | `radius-sm / -md / -lg / -xl / -full` |
| `font-size: 36px; line-height: 40px; font-weight: 600; letter-spacing: -0.02em` | type `metric-lg` |
| 16px icon / 20px icon | `icon-sm` / `icon-md` (18, 22, 24, 28, 36, 44 are off-scale) |

---

## 1. Screens

Frame sizes are from `canvas/canvas.json`. All seven phone artboards are a **fixed 390x844 column, nothing scrolls in the artboard** (`overflow: hidden` on the root and on the body); in the app the body region is the scroll container (see 2.3). All seven show the same underlying screen: **Raju (technician, Meena Service Centre) on the shop Jobs list "Open jobs · 7"**, with one voice-loop state layered on it. The voice loop is not a route: it is overlay state over whatever signed-in screen is underneath.

| # | Files | Canvas title | Frame | Persona | What it is / exact state | Proposed route + state |
|---|---|---|---|---|---|---|
| 1 | `en-mic-permission.dc.html`, `hi-mic-permission.dc.html` | "Why the mic, before the browser asks (P0)" (+ " · हिं") | 390x844 | Raju (technician) | Jobs list (4 cards visible) + resting VoiceDock, dimmed by the scrim, with the **mic pre-permission bottom sheet** open: 96px soft mic circle, title, two paragraphs, "Allow mic" primary + "Type instead" secondary. Shown on the first Speak tap, before `getUserMedia` triggers the browser prompt. | `/jobs`, voice `phase: "permission"` |
| 2 | `en-listening.dc.html`, `hi-listening.dc.html` | "Listening with countdown (P0)" | 390x844 | Raju | Same list + scrim (the scrim itself is a tap target) + **listening sheet**: red dot + "Listening", timer `0:18`, 8px progress bar at 72%, caption, 96px stop button with 10px halo, "Tap anywhere to stop". | `/jobs`, voice `phase: "listening"`, `secondsLeft: 18` of 25 |
| 3 | `en-thinking.dc.html`, `hi-thinking.dc.html` | "Heard, saving (P0)" | 390x844 | Raju | Same list + scrim + **thinking sheet**: three dots + "Saving…", grey "Heard" box with the quoted transcript, "About 2 seconds" hint. | `/jobs`, voice `phase: "thinking"`, `heard` = transcript |
| 4 | `en-reply-saved.dc.html`, `hi-reply-saved.dc.html` | "Reply sheet · saved (P0)" | 390x844 | Raju | Same list + scrim + **reply sheet, saved variant, speaking**: 56px success circle + "Saved", the one-line reply (19px), "Speaking · tap to stop" row, 5-row detail table (Job / Finding / Need / Estimate / Status), Undo + OK. | `/jobs`, voice `phase: "reply"`, card kind `saved`, TTS playing |
| 5 | `en-type-mode.dc.html`, `hi-type-mode.dc.html` | "Type instead (P0)" | 390x844 | Raju | Jobs list (3 cards visible, **no scrim, no sheet**) with the dock replaced by the **TypeDock**: label "Type one sentence", 3-row textarea (empty, placeholder showing), 56px square mic button "Speak instead" + Send. | `/jobs`, voice `phase: "idle"`, `typing: true`, mic available |
| 6 | `en-no-mic.dc.html`, `hi-no-mic.dc.html` | "No mic here: text box (P0)" | 390x844 | Raju | As 5 but the device/browser has no usable mic: a mic-off notice line above the label, **no "Speak instead" button**, Send spans the full width. | `/jobs`, voice `phase: "idle"`, mic unavailable (or blocked) |
| 7 | `en-network.dc.html`, `hi-network.dc.html` | "No network: retry (P0)" | 390x844 | Raju | Same list (4 cards) + scrim + **reply sheet, error variant**: 56px danger circle (wifi-off) + "No network", 18px line, Type + Retry. | `/jobs`, voice `phase: "reply"`, `localError: "network"`, recording kept |
| 8 | `en-replies.dc.html`, `hi-replies.dc.html` | "Reply sheet states" | 1440x1580 | none (documentation board) | A **catalogue of 20 reply states** on a `#f5f5fc` page: heading + intro + 4 columns x 5 cards. Each card = designer caption + one reply-sheet body at a compact scale. Not an app screen; it defines the icon, tone, title, line, extra content and buttons of every reply. Fixed 1440x1580, nothing scrolls. | No route. Each card is a `ReplySheet` variant (section 3.14). Optionally a dev-only gallery. |
| 9 | `en-laptop.dc.html`, `hi-laptop.dc.html` | "Laptop · same column, silent" | 1280x860 | Imran (solo electrician) | **The phone column on a wide screen**: a `#f5f5fc` page with the 390px column centred, full height, 1px `#ebebeb` ring. Inside: Imran's solo Jobs list (pending-money banner + Today and Yesterday day cards) + resting dock + scrim + **reply sheet, saved variant, silent** (no "Speaking" row; rows Customer / Work / Amount / Payment). | `/jobs` (solo), voice `phase: "reply"`, card kind `saved`, no TTS. The outer frame applies to every mobile-design screen when the viewport is wider than the phone column (tablets). |

Underlying screen content on 1-7 (owned by the "raju-jobs" spec, reproduced here because it is drawn): header "Raju" + "My work" pill + avatar "R" + shop line "Meena Service Centre"; h1 "Open jobs · 7"; job cards 141, 140, 139, 138 (138 is absent on type-mode/no-mic because the taller dock leaves room for three).

---

## 2. Layout regions

### 2.1 Region tree (phone artboards 1-7)
```
PhoneColumn (root, position: relative)
├─ ShellHeader                (dark, on #101010)
│   ├─ HeaderTopRow           (name · HeaderPill · Avatar)
│   └─ HeaderSubRow           (icon + shop name / trade)
├─ WhiteSheet                 (flex: 1, radius 16 16 0 0)
│   ├─ ScrollBody             (flex: 1, padding 20, gap 12)   <- h1 + cards
│   └─ PinnedFooter           (flex: none, border-top)        <- VoiceDock or TypeDock
├─ Scrim                      (absolute inset 0)              [only while a bottom sheet is open]
└─ BottomSheet                (absolute left/right/bottom 0)  [permission | listening | thinking | reply]
    ├─ SheetHandle
    └─ sheet content
```
Scrim and BottomSheet are siblings of ShellHeader/WhiteSheet inside the column, so they cover the whole column including the dark header, and stay inside the 390px column on wide screens.

### 2.2 Verbatim region styles
**PhoneColumn (root)** — artboards 1-7:
```
width: 390px; height: 844px; box-sizing: border-box; background: #101010; display: flex; flex-direction: column; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; position: relative; overflow: hidden
```
On `laptop` the same element is `width: 390px; height: 860px; ...` (rest identical): the column height is the viewport height (860 = the artboard height), so in the app use `height: 100dvh` (inferred).

**ShellHeader**
```
padding: 14px 20px 16px; display: flex; flex-direction: column; gap: 2px; color: #ffffff
```
**HeaderTopRow**
```
display: flex; align-items: center; gap: 8px
```
**HeaderName** (first child of the top row; text "Raju" / "Imran")
```
flex: 1; min-width: 0; font-size: 20px; font-weight: 600
```
**HeaderSubRow** (icon 18px + text)
```
display: flex; align-items: center; gap: 8px; color: #a6a6a6; font-size: 16px
```
**WhiteSheet**
```
flex: 1; min-height: 0; background: #ffffff; border-radius: 16px 16px 0 0; display: flex; flex-direction: column; overflow: hidden
```
**ScrollBody**
```
flex: 1; min-height: 0; overflow: hidden; padding: 20px; display: flex; flex-direction: column; gap: 12px
```
(`overflow: hidden` is the static artboard clip; in the app this is the region that scrolls: `overflow-y: auto` (inferred). Cards must not shrink: add `flex: none` to children when it becomes scrollable (inferred).)

**PinnedFooter, voice variant** (holds VoiceDock) — artboards 1, 2, 3, 4, 7, 9:
```
flex: none; border-top: 1px solid #ebebeb; padding: 12px 20px 20px; background: #ffffff; display: flex; flex-direction: column; gap: 10px
```
**PinnedFooter, type variant** (holds TypeDock) — artboards 5, 6. NEAR-DUPLICATE: top padding is **14px** instead of 12px, everything else identical:
```
flex: none; border-top: 1px solid #ebebeb; padding: 14px 20px 20px; background: #ffffff; display: flex; flex-direction: column; gap: 10px
```
**Scrim**
```
position: absolute; inset: 0; background: rgba(16,16,16,0.5)
```
It is a plain `<div>` on mic-permission, thinking, reply-saved, network and laptop (not tappable). On listening it is `<a href="…thinking" aria-label="Close">` with the same style (tap anywhere = stop).

**BottomSheet** (identical on mic-permission, listening, thinking, reply-saved, network, laptop)
```
position: absolute; left: 0; right: 0; bottom: 0; background: #ffffff; border-radius: 16px 16px 0 0; padding: 10px 20px 24px; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); display: flex; flex-direction: column; gap: 16px
```
Height is the content height; no max-height or inner scroll is defined.

**SheetHandle** (first child of every BottomSheet; decorative)
```
align-self: center; width: 40px; height: 4px; border-radius: 999px; background: #dbdbdb
```

### 2.3 Wide-screen frame (`laptop`, 1280x860) — how the mobile design looks on a tablet
```
PageBackdrop                      width: 1280px; height: 860px; background: #f5f5fc; display: flex; justify-content: center; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif
└─ ColumnFrame                    width: 390px; box-shadow: 0 0 0 1px #ebebeb
    └─ PhoneColumn                width: 390px; height: 860px; box-sizing: border-box; background: #101010; display: flex; flex-direction: column; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; position: relative; overflow: hidden
        ├─ ShellHeader … (as 2.2)
        ├─ WhiteSheet …
        ├─ Scrim
        └─ BottomSheet
```
- PageBackdrop is the artboard size; in the app it is the viewport (`min-height: 100dvh; width: 100%`) (inferred). Fill `#f5f5fc` = Tessera `surface-page`.
- The column is exactly 390px wide, horizontally centred (`justify-content: center`), touches the top and bottom of the viewport (no margin, no outer radius, no device bezel), and is outlined by a 1px `#ebebeb` ring drawn with `box-shadow: 0 0 0 1px #ebebeb` (so it adds no layout width).
- Scrim and BottomSheet are confined to the column (they are positioned against PhoneColumn), never the full viewport.
- "Silent": the reply sheet has no "Speaking · tap to stop" row.

### 2.4 `replies` board frame (documentation only)
```
BoardRoot     width: 1440px; height: 1580px; box-sizing: border-box; padding: 48px; background: #f5f5fc; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; display: flex; flex-direction: column; gap: 32px
├─ BoardHead  display: flex; flex-direction: column; gap: 8px
│   ├─ h1     margin: 0; font-size: 28px; font-weight: 600
│   └─ p      margin: 0; font-size: 17px; color: #5c5c5c
└─ BoardGrid  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; align-items: start
    └─ BoardColumn x4   display: flex; flex-direction: column; gap: 20px
        └─ ReplyStateCard x5 (3.14)
```

### 2.5 Sheet content regions (per state)
**Permission sheet content** (children of BottomSheet after the handle, sheet gap 16px):
1. circle wrapper `display: flex; justify-content: center; padding-top: 8px` containing `MicHaloCircle` (3.8)
2. `<h2>` `margin: 0; font-size: 22px; font-weight: 600; text-align: center`
3. `<p>` `margin: 0; font-size: 17px; line-height: 1.5; color: #5c5c5c; text-align: center`
4. `<p>` `margin: 0; font-size: 16px; line-height: 1.5; color: #707070; text-align: center`
5. button stack `display: flex; flex-direction: column; gap: 10px` -> Button56 primary (full width, not flex) then Button56 secondary

**Listening sheet content** (one child after the handle):
```
display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 8px 0 4px
```
containing, in order: title row, timer, progress block, stop button, hint (3.9).

**Thinking sheet content** (three children after the handle): dots+title row, HeardBox, hint link (3.10).

**Reply sheet content, phone scale** (children after the handle): ReplyHead56, ReplyLine, [SpeakingRow], [DetailTable], ActionRow56 (3.11-3.13).

---

## 3. Component inventory

Screen codes: MP mic-permission, LI listening, TH thinking, RS reply-saved, TM type-mode, NM no-mic, NW network, RB replies board, LP laptop.

### 3.1 HeaderPill (dark pill link in the shell header) — MP LI TH RS TM NM NW (My work), LP (Hisaab)
```
display: inline-flex; align-items: center; gap: 8px; height: 48px; padding: 0 16px; box-sizing: border-box; border-radius: 999px; background: #181818; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 16px; font-weight: 500; text-decoration: none; cursor: pointer
```
Inner: 20px icon (stroke `#ffffff`, stroke-width 1.75) + label. Raju: `shield-check` + "My work". Imran: `chart-column` + "Hisaab". Element is `<button type="button">` on MP/LI/TH/RS/NW and `<a href>` on TM/NM/LP: same style either way (the button variants are simply inert while a sheet is open).

### 3.2 Avatar (account menu button) — all phone artboards
```
display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background: #ecf4f3; color: #141414; border: 0; font-family: inherit; font-size: 18px; font-weight: 600; text-decoration: none; cursor: pointer
```
Content: first letter of the user's name ("R", "I"). `aria-label="Account menu"` (the same English label in the hi files). `<button>` on Raju screens, `<a href="…imran-menu">` on LP.

### 3.3 Page title (h1 in ScrollBody) — NEAR-DUPLICATES
- Raju shop Jobs (MP LI TH RS TM NM NW): `margin: 0; font-size: 22px; font-weight: 600` with the count in a child span `color: #5c5c5c; font-weight: 500` ("Open jobs" + " · 7").
- Imran solo Jobs (LP): `margin: 0; font-size: 22px; line-height: 1.3; font-weight: 600; color: #141414` (adds `line-height: 1.3` and an explicit colour; no count span).

### 3.4 JobCard (shop job card) — MP LI TH RS TM NM NW
Card (a `<div>` here; a link on the jobs artboard):
```
display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff; text-decoration: none; color: #141414
```
- Row 1 `display: flex; align-items: baseline; gap: 10px`: number `font-size: 16px; font-weight: 600; color: #5c5c5c; font-variant-numeric: tabular-nums`; title `font-size: 18px; font-weight: 600` ("Sharma ji · Swift").
- Row 2 complaint/latest line: `font-size: 16px; color: #141414`.
- Row 3 meta: `display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; font-size: 16px; color: #5c5c5c`; each item `display: inline-flex; align-items: center; gap: 6px` = 18px icon (stroke `#5c5c5c`, 1.75) + text. Items: `user` + assignee, `calendar` + due text.
- Row 4 badges: `display: flex; flex-wrap: wrap; gap: 6px` of Badge32 (3.5).

### 3.5 Badge32 (status / payment badge) — all phone artboards, RB
Base (identical for every tone; only border / background / color change):
```
display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; box-sizing: border-box; border-radius: 6px; border: 1px solid <line>; background: <soft>; color: <text>; font-size: 16px; font-weight: 500; white-space: nowrap
```
Inner: 16px icon (stroke = text colour, stroke-width 2) + label.

| Tone | border | background | color | Seen as (icon + label) |
|---|---|---|---|---|
| info | `#d2d6f5` | `#e8e8fb` | `#1f149e` | `plus` "New" / "नया" |
| primary | `#c3dddb` | `#ecf4f3` | `#0c615a` | `wrench` "In progress" / "काम चालू" |
| warning | `#ebd9a0` | `#fdf1ca` | `#8f5200` | `package` "Waiting for parts" / "Parts का wait"; `clock` "Pending" / "बाक़ी" (LP) |
| danger | `#f9d0d0` | `#fff1f0` | `#c22f48` | `triangle-alert` "Late" (same text in hi) |
| success | `#d5e5a3` | `#edfac5` | `#3b5b00` | `wallet` "Paid" / "मिले" (LP) |
| neutral (chip) | `#ebebeb` | `#f7f7f7` | `#5c5c5c` | RB "New job by voice" card only: `user` "Raju", `calendar` "Due tomorrow" / "कल तक" |

Verbatim example (primary): `display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; box-sizing: border-box; border-radius: 6px; border: 1px solid #c3dddb; background: #ecf4f3; color: #0c615a; font-size: 16px; font-weight: 500; white-space: nowrap`

### 3.6 VoiceDock (resting dock: hint + Type + Speak) — MP LI TH RS NW LP (under the scrim), and the idle Jobs screens
Inside PinnedFooter (voice variant):
- Hint: `font-size: 16px; color: #5c5c5c; text-align: center` — "Say: whose job, what you did, how much".
- Grid: `display: grid; grid-template-columns: minmax(0, 1fr) 88px minmax(0, 1fr); align-items: start; gap: 12px` with three children: TypeButton (left cell), SpeakButton (centre 88px cell), an empty `<span>` (right cell, keeps the mic centred).
- **TypeButton** (`<button type="button">`): `justify-self: start; display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: #141414; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer`
  - circle: `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 999px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05)` with `keyboard` 24px, stroke `#141414`, 1.75
  - label: `font-size: 16px; font-weight: 500` — "Type" / "लिखें"
- **SpeakButton** (`<button type="button">`): `display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: #141414; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer`
  - circle (MicButton, resting): `display: inline-flex; align-items: center; justify-content: center; width: 88px; height: 88px; border-radius: 999px; background: #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` with `mic` 36px, stroke `#ffffff`, 2
  - label: `font-size: 16px; font-weight: 600` — "Speak" / "बोलिए"

### 3.7 TypeDock (text box dock) — TM, NM
Inside PinnedFooter (type variant, top padding 14px). Children in order:
1. **MicUnavailableNotice** (NM only): `display: flex; align-items: center; gap: 8px; color: #5c5c5c; font-size: 16px` = `mic-off` 18px (stroke `#5c5c5c`, 1.75) + "Mic won’t work here, please type."
2. **Label** (`<label>` wrapping the text and the textarea): `display: flex; flex-direction: column; gap: 6px; font-size: 16px; font-weight: 500; color: #141414` — text "Type one sentence".
3. **Textarea** (`rows="3"`, placeholder "Whose job, what you did, how much", empty in the artboard): `box-sizing: border-box; width: 100%; resize: none; padding: 12px 14px; border: 1px solid #8f8f8f; border-radius: 8px; font-family: inherit; font-size: 17px; line-height: 24px; color: #141414; background: #ffffff` (height = 3 x 24 + 24 + 2 = 98px). Placeholder `#707070`.
4. **Button row**: `display: flex; gap: 10px`
   - TM only, first: **SquareIconButton56** "Speak instead" (`<a>`, `aria-label="Speak instead"`): `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; flex: none; border-radius: 8px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05); color: #141414` with `mic` 24px, stroke `#141414`, 1.75.
   - **Send** = Button56 primary flex (3.12) with `send` 20px (stroke `#ffffff`, 2) + "Send"; `<button type="button">`. On NM it is the only child, so it spans the full row.

Variants: `TypeDock[withSpeak]` (TM) vs `TypeDock[noMic]` (NM: notice shown, no SquareIconButton56).

### 3.8 MicHaloCircle (permission sheet illustration) — MP
```
display: inline-flex; align-items: center; justify-content: center; width: 96px; height: 96px; border-radius: 999px; background: #ecf4f3; border: 1px solid #c3dddb
```
`mic` 44px, stroke `#0c615a`, stroke-width 1.75. Not interactive.

### 3.9 Listening parts — LI
- **Title row**: `display: flex; align-items: center; gap: 10px`
  - RecordingDot (`<span>`): `width: 12px; height: 12px; border-radius: 999px; background: #d4354f`
  - title: `font-size: 22px; font-weight: 600` — "Listening" / "सुन रहा है"
- **Timer**: `font-size: 36px; line-height: 40px; font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums` — "0:18"
- **Progress block**: `width: 100%; display: flex; flex-direction: column; gap: 6px`
  - track: `height: 8px; border-radius: 999px; background: #f7f7f7; overflow: hidden`
  - fill: `width: 72%; height: 100%; border-radius: 999px; background: #0f766e` (72% = 18/25)
  - caption: `align-self: center; font-size: 16px; color: #5c5c5c` — "18 seconds left · stops by itself at 25"
- **StopButton** (MicButton, recording state; `<a aria-label="Stop recording">`):
  ```
  display: inline-flex; align-items: center; justify-content: center; width: 96px; height: 96px; border-radius: 999px; background: #0f766e; box-shadow: 0 0 0 10px #ecf4f3, inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)
  ```
  `square` 36px (rect 14x14 rx 2, **outline only**: `fill="none"`, stroke `#ffffff`, 2). The 10px `#ecf4f3` ring is a box-shadow (takes no layout space; visual diameter 116px).
- **Hint**: `font-size: 17px; font-weight: 500` — "Tap anywhere to stop"

MicButton states drawn across the artboards (do not merge):
| State | Where | Size | Fill / effect | Glyph |
|---|---|---|---|---|
| resting | VoiceDock | 88x88 | `#0f766e` + primaryShadow | `mic` 36, white, sw 2 |
| recording (stop) | listening sheet | 96x96 | `#0f766e` + `0 0 0 10px #ecf4f3` halo + primaryShadow | `square` 36, white, sw 2 |
| permission illustration | permission sheet | 96x96 | `#ecf4f3`, 1px `#c3dddb`, no shadow | `mic` 44, `#0c615a`, sw 1.75 |
| compact "Speak instead" | TypeDock | 56x56 square, radius 8 | white, 1px `#ebebeb`, shadow-xs | `mic` 24, `#141414`, sw 1.75 |
No pressed, disabled or busy state of the mic is drawn on these artboards.

### 3.10 Thinking parts — TH
- **Row**: `display: flex; align-items: center; gap: 12px`
  - ThinkingDots wrapper: `display: flex; gap: 6px` with three `<span>`s:
    - `width: 10px; height: 10px; border-radius: 999px; background: #0f766e`
    - `width: 10px; height: 10px; border-radius: 999px; background: #6fada8`
    - `width: 10px; height: 10px; border-radius: 999px; background: #9fc8c5`
  - title: `font-size: 20px; font-weight: 600` — "Saving…" / "Save हो रहा है…" (note 20px, not the 22px of the other sheet titles)
- **HeardBox**: `display: flex; flex-direction: column; gap: 6px; padding: 14px 16px; border-radius: 12px; background: #f7f7f7`
  - label: `font-size: 16px; color: #5c5c5c` — "Heard" / "सुना"
  - transcript: `font-size: 18px; line-height: 1.5; color: #141414` — wrapped in curly quotes “ … ”
- **Hint** (`<a>` in the prototype): `align-self: center; font-size: 16px; color: #0c615a; font-weight: 500` — "About 2 seconds" / "लगभग 2 सेकंड"

### 3.11 ReplyHead — two scales (NEAR-DUPLICATES, do not merge)
| | **ReplyHead56** (phone sheet: RS, NW, LP) | **ReplyHead44** (replies board cards: RB) |
|---|---|---|
| row | `display: flex; align-items: center; gap: 14px` | `display: flex; align-items: center; gap: 12px` |
| icon circle | `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; flex: none; border-radius: 999px; background: <soft>; border: 1px solid <line>` | `display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex: none; border-radius: 999px; background: <soft>; border: 1px solid <line>` |
| icon | 28px, stroke `<text>`, sw 2 | 22px, stroke `<text>`, sw 2 |
| title | `font-size: 22px; font-weight: 600` | `font-size: 19px; font-weight: 600` |

Tones for the icon circle (soft / line / icon stroke):
| Tone | background | border | stroke |
|---|---|---|---|
| success | `#edfac5` | `#d5e5a3` | `#3b5b00` |
| info | `#e8e8fb` | `#d2d6f5` | `#1f149e` |
| warning | `#fdf1ca` | `#ebd9a0` | `#8f5200` |
| danger | `#fff1f0` | `#f9d0d0` | `#c22f48` |
| neutral | `#f7f7f7` | `#ebebeb` | `#5c5c5c` |
| primary | `#ecf4f3` | `#c3dddb` | `#0c615a` |

### 3.12 Buttons
All share: `display: inline-flex; align-items: center; justify-content: center; gap: 8px; … padding: 0 18px; box-sizing: border-box; border-radius: 8px; … font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap;` with a 20px leading icon (stroke-width 2, stroke = label colour).

**Button56 primary** (full width in a column stack; MP "Allow mic"):
```
display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap;
```
**Button56 secondary** (MP "Type instead"):
```
display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap;
```
**Button56 primary flex / secondary flex** (side by side; RS, NW, LP action rows and TM/NM Send): the two strings above prefixed with `flex: 1 1 0; `:
```
flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap;
flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap;
```
**Button48 primary flex / secondary flex** (replies board only) — NEAR-DUPLICATE of Button56 flex: only `height: 48px` differs:
```
flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 48px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap;
flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 48px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap;
```
Icon stroke: `#ffffff` on primary, `#141414` on secondary. No ghost, danger, hover, pressed, disabled or loading button is drawn on these artboards.

**ActionRow** — NEAR-DUPLICATES:
- phone sheet (RS, NW, LP): `display: flex; gap: 12px` (Button56 flex pair; secondary left, primary right)
- replies board: `display: flex; gap: 10px; flex-wrap: wrap` (Button48 flex; one or two buttons; a single button fills the row)
- permission sheet: `display: flex; flex-direction: column; gap: 10px` (stacked, primary on top)
- TypeDock: `display: flex; gap: 10px`

### 3.13 Reply sheet body parts (phone scale)
- **ReplyLine** — NEAR-DUPLICATES:
  - saved (RS, LP): `<p>` `margin: 0; font-size: 19px; line-height: 1.45; color: #141414`
  - network error (NW): `<p>` `margin: 0; font-size: 18px; line-height: 1.5; color: #141414; `
  - replies board: `<p>` `margin: 0; font-size: 17px; line-height: 1.45` (inherits `#141414`)
- **SpeakingRow** (RS only; absent on LP = silent): `display: flex; align-items: center; gap: 8px; color: #0c615a; font-size: 16px; font-weight: 500` = `volume-2` 20px (stroke `#0c615a`, 1.75) + "Speaking · tap to stop". Drawn as a `<div>`, not a button.
- **DetailTable** (RS, LP): outer `border: 1px solid #ebebeb; border-radius: 12px; padding: 4px 16px`; inner `display: flex; flex-direction: column`; rows:
  - first row: `display: flex; gap: 12px; padding: 10px 0;  align-items: baseline`
  - every later row: `display: flex; gap: 12px; padding: 10px 0; border-top: 1px solid #ebebeb; align-items: baseline`
  - label cell: `flex: none; width: 104px; font-size: 16px; color: #5c5c5c`
  - value cell: `flex: 1; min-width: 0; font-size: 16px; font-weight: 500; color: #141414`
  - muted suffix inside a value (RS Estimate row): `<span>` `font-weight: 400; color: #5c5c5c` — "· not added to total"
  - a value may be a Badge32 (Status / Payment rows).
  - Rows drawn — shop save (RS): Job, Finding, Need, Estimate, Status. Solo save (LP): Customer, Work, Amount, Payment.

### 3.14 ReplyStateCard + the 20 reply states (replies board)
**ReplyStateCard** (board wrapper; in the app its children are the BottomSheet content):
```
background: #ffffff; border: 1px solid #ebebeb; border-radius: 16px; padding: 18px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 1px 2px rgba(16,16,16,0.05)
```
Children in order: **Caption** (designer annotation, NOT app UI) `font-size: 14px; color: #707070; font-family: Inter, system-ui, sans-serif`; ReplyHead44; ReplyLine (17px); optional extra block; optional ActionRow (board variant).

**PickRow** (tappable job row inside a reply; `<button type="button">`) — RB states 2, 7, 15:
```
display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 8px 14px; border-radius: 8px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; text-align: left; cursor: pointer
```
- text block: `flex: 1; display: flex; flex-direction: column`
  - title: `font-size: 16px; font-weight: 600; color: #141414` — "140 Sharma ji · WagonR"
  - subtitle: `font-size: 15px; color: #5c5c5c`
- trailing `chevron-right` 18px, stroke `#5c5c5c`, 1.75
- list wrapper: `display: flex; flex-direction: column; gap: 8px`

**ChipRow** (state 3): `display: flex; flex-wrap: wrap; gap: 6px` of Badge32 (info "New", neutral "Raju", neutral "Due tomorrow").

The 20 states, in board order (column, then top to bottom). "Sec" = Button48 secondary flex, "Pri" = Button48 primary flex; icon in brackets.

| # | Designer caption (same in hi) | Tone | Head icon | Title EN / HI | Line EN / HI | Extra block | Buttons (left -> right) |
|---|---|---|---|---|---|---|---|
| 1 | Saved · P0 | success | `check` | Saved / Save हो गया | Sharma ji, Swift: naye brake pad laga diye, ₹1,500, complete. Saved. / Sharma ji, Swift: नए brake pad लगा दिए, 1500 रुपये, complete। Save हो गया। | — | Sec [undo-2] Undo / हटाएँ · Pri [check] OK / ठीक है |
| 2 | Several jobs fit · P0: listed, nothing saved | info | `circle-help` | 2 jobs found / 2 job मिले | 2 jobs found. Open the job and speak. / 2 job मिले। Job खोलकर बोलिए। | 2 PickRows: "140 Sharma ji · WagonR" + "AC thanda nahi kar raha" / "AC ठंडा नहीं कर रहा"; "141 Sharma ji · Swift" + "Brake se awaaz aa rahi hai" / "Brake से आवाज़ आ रही है" | none |
| 3 | New job by voice · P1.1 | success | `plus` | Job 142 made / Job 142 बना | Verma ji’s new job is made, number 142. / Verma ji का नया job बन गया, नंबर 142। | ChipRow: info [plus] New / नया · neutral [user] Raju · neutral [calendar] Due tomorrow / कल तक | Sec [undo-2] Undo · Pri [check] OK |
| 4 | Not understood: nothing saved · P0 | danger | `circle-help` | Didn’t understand / समझ नहीं आया | Didn’t understand, please say again. / समझ नहीं आया, दोबारा बोलिए। | — | Sec [keyboard] Type / लिखें · Pri [mic] Speak / बोलिए |
| 5 | Manager only · P1.3 | neutral | `lock` | Manager only / सिर्फ़ manager | Only the manager can do this. / ये सिर्फ़ manager कर सकते हैं। | — | Pri [check] OK |
| 6 | Undo · “hata do” or the button · P0 | neutral | `undo-2` | Removed / हटा दिया | Sharma ji: update removed. / Sharma ji: update हटा दिया। | — | Pri [check] OK |
| 7 | Which job? · P1.1: tap one of the three latest | info | `circle-help` | Which job? / कौन सा job? | Pick the job for this update. / इस update के लिए job चुनिए। | 3 PickRows: "141 Sharma ji · Swift" + "Raju · 2 min ago" / "Raju · 2 मिनट पहले"; "136 Patel ji · Innova" + "Raju · 40 min ago" / "Raju · 40 मिनट पहले"; "139 Khan sahab · Splendor" + "Deepak · 1 hr ago" / "Deepak · 1 घंटा पहले" | none |
| 8 | Amount not clear: rest saved, said out loud · P0 | warning | `triangle-alert` | Saved, no amount / Save, amount नहीं | Saved. Amount not clear, please say it again. / Save हो गया। Amount समझ नहीं आया, दोबारा बोलिए। | — | Sec [undo-2] Undo · Pri [check] OK |
| 9 | Nothing heard · P0 | danger | `mic-off` | No sound / आवाज़ नहीं आई | No sound came. Bring the phone near your mouth and speak. / आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए। | — | Sec [keyboard] Type · Pri [mic] Speak |
| 10 | “Sab theek hai” · P1.3 | success | `shield-check` | Confirmed / Confirm हो गए | 2 jobs confirmed. / 2 job confirm हो गए। | — | Sec [undo-2] Undo · Pri [check] OK |
| 11 | Nothing to undo · P0 | neutral | `undo-2` | Nothing to remove / कुछ नहीं | Nothing to remove. / हटाने को कुछ नहीं है। | — | Pri [check] OK |
| 12 | No active job for the name · P1.1 | info | `plus` | New job? / नया job? | No open job for Verma ji. Make a new job? / इस नाम का खुला job नहीं मिला। नया job बनाऊँ? | — | Sec [x] No / नहीं · Pri [check] Yes / हाँ |
| 13 | Two amounts heard · P0 | warning | `triangle-alert` | Kept the first / पहला रखा | Heard two amounts, kept ₹500. / दो amount सुने, 500 रखा। | — | Sec [undo-2] Undo · Pri [check] OK |
| 14 | No network: recording kept · P0 | danger | `wifi-off` | No network / Network नहीं है | No network. Your recording is kept. / Network नहीं है। Recording रखी है। | — | Sec [keyboard] Type · Pri [rotate-ccw] Retry / फिर भेजें |
| 15 | Count by voice · P1.3 | info | `package` | Parts wait · 3 / Parts का wait · 3 | 3 jobs are waiting for parts. / 3 job parts के wait में हैं। | 3 PickRows: "139 Khan sahab · Splendor" + "Chain set"; "138 Iyer ji · Activa" + "Battery"; "137 Fernandes · Pulsar" + "Clutch wire" (subtitles same in hi) | Pri [check] OK (after the list) |
| 16 | Undo refused: someone else changed the job · P0 | warning | `lock` | Can’t undo / नहीं हटा | Sharma ji’s job changed after that. Say a new update. / Sharma ji के job में बाद में बदलाव हुआ है, नया update बोलिए। | — | Pri [check] OK |
| 17 | Duplicate guard · P1.1 | warning | `triangle-alert` | Already open / पहले से खुला | Sharma ji’s Swift already has an open job. Add to it? / Sharma ji की Swift का job पहले से खुला है। उसी में जोड़ूँ? | — | Sec [x] No · Pri [check] Yes |
| 18 | Correction · P1.2 | primary | `pencil` | Amount changed / Amount बदला | Sharma ji, Swift: amount changed from ₹1,500 to ₹1,200. / Sharma ji, Swift: amount 1500 से 1200 कर दिया। | — | Sec [undo-2] Undo · Pri [check] OK |
| 19 | Job locked after the OK · P1.3 | neutral | `lock` | Job closed / Job बंद | This job is closed. Ask the manager. / ये job बंद है, manager से कहिए। | — | Pri [check] OK |
| 20 | Not built yet / no answer | neutral | `circle-help` | Not yet / अभी नहीं | "This doesn’t work yet." then, in the same `<p>`, a child `<span style="color: #5c5c5c">` "/ No answer for this yet." — HI: "ये अभी नहीं आता।" + "/ इसका जवाब अभी नहीं है।" (two alternative replies drawn in one card; the muted span is the second alternative, not a subtitle) | — | Pri [check] OK |

Board vs phone scale: the board draws each reply at the compact scale (44px circle, 19px title, 17px line, 48px buttons, row gap 12px, action gap 10px + wrap). The three replies drawn in the actual phone column (RS, NW, LP) use the larger scale (56px circle, 22px title, 19px or 18px line, 56px buttons, sheet gap 16px, action gap 12px). For the 17 states not drawn in a phone, apply the phone scale with the board's content (see Open questions 1).

Differences between the two drawings of the same state:
- **Saved**: board = line only + Undo/OK. Phone (RS) = adds SpeakingRow + DetailTable. Phone silent (LP) = adds DetailTable only.
- **No network**: board line "No network. Your recording is kept." (17px/1.45). Phone (NW) line "Your recording is kept. Retry sends the same recording again." (18px/1.5). Same title, icon, tone, buttons.

### 3.15 Solo Jobs parts under the laptop sheet (LP; owned by the "imran-jobs" spec, drawn here)
- **PendingMoneyBanner** (`<a>`): `display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 12px; background: #fdf1ca; border: 1px solid #ebd9a0; text-decoration: none; color: #141414` = `clock` 22px (stroke `#8f5200`, 1.75) + label `flex: 1; font-size: 16px; font-weight: 500` "Pending money" + value `font-size: 17px; font-weight: 600` "₹1,450 · 2 jobs" + `chevron-right` 20px (stroke `#141414`, 1.75).
- **DayCard**: `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 4px; `; header `font-size: 16px; font-weight: 600; color: #5c5c5c` ("Today · Sat, Nov 28").
- **DayRow**: first `display: flex; align-items: center; gap: 12px; padding: 12px 0;  text-decoration: none; color: #141414`; later rows add `border-top: 1px solid #ebebeb`. Left block `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px`: title `font-size: 17px; font-weight: 600`, work `font-size: 16px; color: #5c5c5c; white-space: nowrap; overflow: hidden; text-overflow: ellipsis`. Right block `display: flex; flex-direction: column; align-items: flex-end; gap: 6px`: amount `font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap` + Badge32 (success `wallet` "Paid" or warning `clock` "Pending").

---

## 4. Icons

Every SVG on these artboards has: `viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"`. Only `width`/`height`, `stroke` and `stroke-width` vary. Names are lucide names where the path matches or is clearly that glyph; "(simplified)" marks paths that are not lucide's exact data, so copy the paths below rather than importing from `lucide-react`.

| Name | Inner markup (verbatim) | Sizes / stroke-width / stroke used |
|---|---|---|
| `mic` | `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>` | 36 / 2 / `#ffffff` (dock mic); 44 / 1.75 / `#0c615a` (permission circle); 20 / 2 / `#ffffff` (Allow mic, Speak buttons); 24 / 1.75 / `#141414` (Speak instead) |
| `mic-off` | `<path d="M2 2l20 20"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><path d="M12 19v3"/>` | 18 / 1.75 / `#5c5c5c` (no-mic notice); 22 / 2 / `#c22f48` (No sound) |
| `square` (stop) | `<rect width="14" height="14" x="5" y="5" rx="2"/>` | 36 / 2 / `#ffffff` |
| `keyboard` | `<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>` | 24 / 1.75 / `#141414` (dock Type); 20 / 2 / `#141414` (Type / Type instead buttons) |
| `send` | `<path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.64l-19 6.5a.5.5 0 0 0-.03.94l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/>` | 20 / 2 / `#ffffff` |
| `check` | `<path d="M20 6 9 17l-5-5"/>` | 28 / 2 / `#3b5b00` (Saved, phone); 22 / 2 / `#3b5b00` (Saved, board); 20 / 2 / `#ffffff` (OK / Yes buttons) |
| `undo-2` | `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>` | 20 / 2 / `#141414` (Undo button); 22 / 2 / `#5c5c5c` (Removed, Nothing to remove) |
| `x` | `<path d="M18 6 6 18M6 6l12 12"/>` | 20 / 2 / `#141414` (No button) |
| `rotate-ccw` | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>` | 20 / 2 / `#ffffff` (Retry) |
| `wifi-off` | `<path d="M12 20h.01M8.5 16.43a5 5 0 0 1 7 0M2 8.82a15 15 0 0 1 4.17-2.65M10.66 5c4.01-.36 8.14.9 11.34 3.76M16.85 11.25a10 10 0 0 1 2.22 1.68M5 13a10 10 0 0 1 5.24-2.76M2 2l20 20"/>` | 28 / 2 / `#c22f48` (phone); 22 / 2 / `#c22f48` (board) |
| `volume-2` | `<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6M19.4 18.4a9 9 0 0 0 0-12.8"/>` | 20 / 1.75 / `#0c615a` |
| `circle-help` | `<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>` | 22 / 2 / `#1f149e`, `#c22f48`, `#5c5c5c` |
| `triangle-alert` | `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>` | 16 / 2 / `#c22f48` (Late badge); 22 / 2 / `#8f5200` (board) |
| `lock` | `<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>` | 22 / 2 / `#5c5c5c`, `#8f5200` |
| `pencil` | `<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>` | 22 / 2 / `#0c615a` |
| `plus` | `<path d="M5 12h14M12 5v14"/>` | 16 / 2 / `#1f149e` (New badge); 22 / 2 / `#3b5b00`, `#1f149e` (board) |
| `package` | `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12M7.5 4.27l9 5.15"/>` | 16 / 2 / `#8f5200` (Waiting for parts badge); 22 / 2 / `#1f149e` (board) |
| `wrench` | `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>` | 16 / 2 / `#0c615a` (In progress badge) |
| `shield-check` | `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>` | 20 / 1.75 / `#ffffff` (My work pill); 22 / 2 / `#3b5b00` (Confirmed) |
| `chevron-right` | `<path d="m9 18 6-6-6-6"/>` | 18 / 1.75 / `#5c5c5c` (PickRow); 20 / 1.75 / `#141414` (pending banner) |
| `user` (simplified) | `<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>` | 18 / 1.75 / `#5c5c5c` (card meta); 16 / 2 / `#5c5c5c` (neutral chip) |
| `calendar` (simplified) | `<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>` | 18 / 1.75 / `#5c5c5c` (card meta); 16 / 2 / `#5c5c5c` (neutral chip) |
| `car` (simplified) | `<path d="M19 17h2v-4.5a1 1 0 0 0-.4-.8L18 10l-2-4H8L6 10l-2.6 1.7a1 1 0 0 0-.4.8V17h2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5M6 10h12"/>` | 18 / 1.75 / `#a6a6a6` (shop line in header) |
| `zap` | `<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>` | 18 / 1.75 / `#a6a6a6` (Electrician line, LP) |
| `chart-column` | `<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>` | 20 / 1.75 / `#ffffff` (Hisaab pill, LP) |
| `clock` | `<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>` | 22 / 1.75 / `#8f5200` (pending banner); 16 / 2 / `#8f5200` (Pending badge) |
| `wallet` | `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>` | 16 / 2 / `#3b5b00` (Paid badge) |

Stroke-width rule visible across the set: **1.75** for icons that sit beside plain text or in the header/dock/illustration, **2** for icons inside badges, buttons and reply icon circles.

---

## 5. Strings

### 5.1 UI strings (labels, headings, buttons, hints, aria-labels, placeholders)
| Proposed key | EN | HI | Where |
|---|---|---|---|
| `shell.myWork` | My work | मेरा काम | HeaderPill (Raju) |
| `shell.hisaab` | Hisaab | हिसाब | HeaderPill (Imran, LP) |
| `shell.accountMenu` (aria-label) | Account menu | Account menu (drawn untranslated) | Avatar |
| `shell.trade.electrician` | Electrician | इलेक्ट्रीशियन | HeaderSubRow (LP) |
| `jobs.openJobs` | Open jobs | खुले job | h1, shop Jobs (followed by " · {count}") |
| `jobs.title` | Jobs | काम | h1, solo Jobs (LP) |
| `jobs.pendingMoney` | Pending money | पैसा बाक़ी | PendingMoneyBanner (LP) |
| `jobs.pendingMoneyValue` | {amount} · {n} jobs | {amount} · {n} job | PendingMoneyBanner value |
| `jobs.day.today` | Today · {date} | आज · {date} | DayCard header |
| `jobs.day.yesterday` | Yesterday · {date} | कल · {date} | DayCard header |
| `status.new` | New | नया | Badge32 info |
| `status.inProgress` | In progress | काम चालू | Badge32 primary |
| `status.waitingParts` | Waiting for parts | Parts का wait | Badge32 warning |
| `status.late` | Late | Late | Badge32 danger |
| `payment.paid` | Paid | मिले | Badge32 success |
| `payment.pending` | Pending | बाक़ी | Badge32 warning |
| `due.tomorrow` | Due tomorrow | कल तक | JobCard meta, chip |
| `due.today` | Due today | आज तक | JobCard meta |
| `due.date` | Due {date} (e.g. "Due Nov 26") | {date} तक ("26 नवंबर तक") | JobCard meta |
| `due.weekday` | Due {weekday} ("Due Mon") | {weekday} तक ("सोम तक") | JobCard meta |
| `voice.dock.hint` | Say: whose job, what you did, how much | बोलिए: किसका काम, क्या किया, कितने पैसे | VoiceDock hint |
| `voice.dock.type` | Type | लिखें | TypeButton label; reply "Type" button |
| `voice.dock.speak` | Speak | बोलिए | SpeakButton label; reply "Speak" button |
| `voice.permission.title` | KaamKosh needs your mic | KaamKosh को आपका mic चाहिए | permission sheet h2 |
| `voice.permission.body` | So you can say your work instead of typing it. It listens only after you tap, and the screen always shows when it is listening. | ताकि आप काम लिखने की जगह बोल सकें। ये सिर्फ़ tap करने के बाद सुनता है, और सुनते समय screen पर दिखता है। | permission sheet p1 |
| `voice.permission.next` | Your browser will ask next. | अब browser पूछेगा। | permission sheet p2 |
| `voice.permission.allow` | Allow mic | Mic चालू करें | Button56 primary |
| `voice.permission.typeInstead` | Type instead | लिखें | Button56 secondary |
| `voice.listening.close` (aria-label) | Close | बंद करें | listening scrim |
| `voice.listening.title` | Listening | सुन रहा है | listening title |
| `voice.listening.left` | {n} seconds left · stops by itself at {max} | {n} सेकंड बाकी · {max} पर अपने-आप रुकेगा | progress caption (n=18, max=25) |
| `voice.listening.stop` (aria-label) | Stop recording | Recording रोकें | StopButton |
| `voice.listening.hint` | Tap anywhere to stop | रोकने के लिए कहीं भी tap करें | listening hint |
| `voice.thinking.title` | Saving… | Save हो रहा है… | thinking title |
| `voice.thinking.heard` | Heard | सुना | HeardBox label |
| `voice.thinking.wait` | About 2 seconds | लगभग 2 सेकंड | thinking hint |
| `voice.speaking` | Speaking · tap to stop | बोल रहा है · रोकने के लिए tap करें | SpeakingRow |
| `voice.type.label` | Type one sentence | एक वाक्य लिखें | TypeDock label |
| `voice.type.placeholder` | Whose job, what you did, how much | किसका काम, क्या किया, कितने पैसे | textarea placeholder |
| `voice.type.speakInstead` (aria-label) | Speak instead | बोलकर बताएँ | SquareIconButton56 |
| `voice.type.send` | Send | भेजें | Send button |
| `voice.noMic.notice` | Mic won’t work here, please type. | Mic यहाँ नहीं चलेगा, लिखिए। | MicUnavailableNotice |
| `reply.action.undo` | Undo | हटाएँ | reply buttons |
| `reply.action.ok` | OK | ठीक है | reply buttons |
| `reply.action.yes` | Yes | हाँ | reply buttons |
| `reply.action.no` | No | नहीं | reply buttons |
| `reply.action.retry` | Retry | फिर भेजें | reply buttons |
| `reply.saved.title` | Saved | Save हो गया | reply head (RS, LP, RB 1) |
| `reply.row.job` | Job | Job | DetailTable label (shop) |
| `reply.row.finding` | Finding | क्या मिला | DetailTable label (shop) |
| `reply.row.need` | Need | क्या चाहिए | DetailTable label (shop) |
| `reply.row.estimate` | Estimate | खर्चा | DetailTable label (shop) |
| `reply.row.estimateNote` | · not added to total | · कुल में नहीं जुड़ा | muted suffix in Estimate value |
| `reply.row.status` | Status | Status | DetailTable label (shop) |
| `reply.row.customer` | Customer | ग्राहक | DetailTable label (solo, LP) |
| `reply.row.work` | Work | काम | DetailTable label (solo, LP) |
| `reply.row.amount` | Amount | Amount | DetailTable label (solo, LP) |
| `reply.row.payment` | Payment | पेमेंट | DetailTable label (solo, LP) |
| `reply.network.title` | No network | Network नहीं है | reply head (NW, RB 14) |
| `reply.network.body` | Your recording is kept. Retry sends the same recording again. | आपकी recording रखी है। फिर भेजें दबाने पर वही recording दोबारा जाएगी। | NW line (phone) |
| `reply.network.short` | No network. Your recording is kept. | Network नहीं है। Recording रखी है। | RB 14 line |
| `reply.matches.title` | {n} jobs found | {n} job मिले | RB 2 title |
| `reply.matches.line` | {n} jobs found. Open the job and speak. | {n} job मिले। Job खोलकर बोलिए। | RB 2 line |
| `reply.newJob.title` | Job {number} made | Job {number} बना | RB 3 title |
| `reply.notUnderstood.title` | Didn’t understand | समझ नहीं आया | RB 4 title |
| `reply.notUnderstood.line` | Didn’t understand, please say again. | समझ नहीं आया, दोबारा बोलिए। | RB 4 line |
| `reply.managerOnly.title` | Manager only | सिर्फ़ manager | RB 5 title |
| `reply.managerOnly.line` | Only the manager can do this. | ये सिर्फ़ manager कर सकते हैं। | RB 5 line |
| `reply.removed.title` | Removed | हटा दिया | RB 6 title |
| `reply.whichJob.title` | Which job? | कौन सा job? | RB 7 title |
| `reply.whichJob.line` | Pick the job for this update. | इस update के लिए job चुनिए। | RB 7 line |
| `reply.noAmount.title` | Saved, no amount | Save, amount नहीं | RB 8 title |
| `reply.noAmount.line` | Saved. Amount not clear, please say it again. | Save हो गया। Amount समझ नहीं आया, दोबारा बोलिए। | RB 8 line |
| `reply.noSound.title` | No sound | आवाज़ नहीं आई | RB 9 title |
| `reply.noSound.line` | No sound came. Bring the phone near your mouth and speak. | आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए। | RB 9 line |
| `reply.confirmed.title` | Confirmed | Confirm हो गए | RB 10 title |
| `reply.confirmed.line` | {n} jobs confirmed. | {n} job confirm हो गए। | RB 10 line |
| `reply.nothingToUndo.title` | Nothing to remove | कुछ नहीं | RB 11 title |
| `reply.nothingToUndo.line` | Nothing to remove. | हटाने को कुछ नहीं है। | RB 11 line |
| `reply.newJobAsk.title` | New job? | नया job? | RB 12 title |
| `reply.twoAmounts.title` | Kept the first | पहला रखा | RB 13 title |
| `reply.partsWait.title` | Parts wait · {n} | Parts का wait · {n} | RB 15 title |
| `reply.partsWait.line` | {n} jobs are waiting for parts. | {n} job parts के wait में हैं। | RB 15 line |
| `reply.cantUndo.title` | Can’t undo | नहीं हटा | RB 16 title |
| `reply.duplicate.title` | Already open | पहले से खुला | RB 17 title |
| `reply.corrected.title` | Amount changed | Amount बदला | RB 18 title |
| `reply.jobClosed.title` | Job closed | Job बंद | RB 19 title |
| `reply.jobClosed.line` | This job is closed. Ask the manager. | ये job बंद है, manager से कहिए। | RB 19 line |
| `reply.notYet.title` | Not yet | अभी नहीं | RB 20 title |
| `reply.notYet.line` | This doesn’t work yet. | ये अभी नहीं आता। | RB 20 line (alternative A) |
| `reply.noAnswer.line` | No answer for this yet. | इसका जवाब अभी नहीं है। | RB 20 line (alternative B; the leading "/ " is a board separator) |
| `time.minAgo` | {n} min ago | {n} मिनट पहले | PickRow subtitle (RB 7) |
| `time.hrAgo` | {n} hr ago | {n} घंटा पहले | PickRow subtitle (RB 7) |

Board-only text (documentation, not app strings): heading "Reply sheet: every answer" / "Reply sheet: हर जवाब"; intro "One line back, spoken on a phone and shown here. The app asks only when several jobs fit, nothing fits, or a duplicate would be made." / "एक लाइन जवाब, phone पर बोला भी जाता है। App सिर्फ़ तब पूछता है जब कई job मिलें, कोई न मिले, या duplicate बने।"; and the 20 captions (column 2 of the table in 3.14, identical in both languages).

### 5.2 Sample data (comes from the API; do not hard-code)
| EN as drawn | HI as drawn | What it is |
|---|---|---|
| Raju / R | Raju / R | signed-in user name and its initial |
| Meena Service Centre | Meena Service Centre | shop name |
| Imran / I | Imran / I | user name, initial (LP) |
| · 7 | · 7 | open-job count |
| 141, 140, 139, 138, 137, 136, 142 | same | job numbers |
| Sharma ji · Swift; Sharma ji · WagonR; Khan sahab · Splendor; Iyer ji · Activa; Patel ji · Innova; Fernandes · Pulsar | same | customer · vehicle |
| Brake se awaaz aa rahi hai | Brake से आवाज़ आ रही है | job complaint / latest line |
| AC thanda nahi kar raha | AC ठंडा नहीं कर रहा | complaint |
| Chain set, estimate ₹1,800 | Chain set, खर्चा ₹1,800 | latest line with estimate |
| Battery badalni hai | Battery बदलनी है | complaint |
| Raju, Salim, Deepak | same | assignee names |
| 0:18 | 0:18 | seconds left |
| “Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.” | “Sharma ji की Swift, आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।” | transcript (Heard) |
| Sharma ji, Swift: aage ke brake pad ghis gaye hain, naye lagane padenge, estimate ₹1,500. Saved. | Sharma ji, Swift: आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, खर्चा 1500 रुपये। Save हो गया। | reply line (RS) |
| 141 · Sharma ji · Swift | same | DetailTable Job value |
| aage ke brake pad ghis gaye hain | आगे के brake pad घिस गए हैं | Finding value |
| naye lagane padenge | नए लगाने पड़ेंगे | Need value |
| ₹1,500 | ₹1,500 | Estimate value |
| ₹1,450 · 2 jobs | ₹1,450 · 2 job | pending total and count (LP) |
| Today · Sat, Nov 28 / Yesterday · Fri, Nov 27 | आज · शनि, 28 नवंबर / कल · शुक्र, 27 नवंबर | day group headers (LP) |
| Sharma ji · Sector 12; Gupta ji; Khanna ji; Bansal ji | same | customer (· place) |
| naya MCB lagaya; tubelight lagayi; geyser ka thermostat badla; poore ghar ki wiring check ki | नया MCB लगाया; tubelight लगायी; geyser का thermostat बदला; पूरे घर की wiring check की | work done |
| ₹450, ₹400, ₹650, ₹1,200 | same | job totals |
| Sharma ji: naya MCB lagaya, ₹450 received. Saved. | Sharma ji: नया MCB लगाया, 450 रुपये मिले। Save हो गया। | reply line (LP) |
| Board reply lines 1, 3, 6, 12, 13, 16, 17, 18 and all PickRow titles/subtitles | see 3.14 | reply text containing names / amounts / numbers |

---

## 6. Data shown

**Header (all phone artboards)**: user display name (20px/600); avatar = first letter of the name; sub-row = shop name with `car` icon for a team shop (Raju), or the trade ("Electrician") with `zap` for a solo user (Imran).

**Shop Jobs list under the sheets (1-7)**: h1 "Open jobs" + " · {count of open jobs}" (count in muted span). Cards in descending job number (141, 140, 139, 138). Each card: job number; "{customer} · {vehicle}"; complaint or latest line (may embed "estimate ₹1,800"); assignee; due text in one of four formats: "Due tomorrow", "Due today", "Due Nov 26" (month abbreviation + day, no year; HI "26 नवंबर तक" = day + full month + "तक"), "Due Mon" (weekday abbreviation; HI "सोम तक"); status badge(s): one of New / In progress / Waiting for parts, plus "Late" (danger) appended when overdue.

**Listening**: `secondsLeft` (18) of a 25-second limit. Timer format `m:ss` of the time LEFT ("0:18"), tabular figures. Bar fill width = `secondsLeft / 25` (72%), so it shrinks toward zero. Caption "{secondsLeft} seconds left · stops by itself at {limit}"; separator " · ". Only the plural form is drawn.

**Thinking**: the transcript as heard/typed, wrapped in typographic quotes “…”. "About 2 seconds" is a fixed expectation string, not a measured value.

**Reply sheet, saved, shop (RS)**: the one-line reply from the API ("{customer}, {vehicle}: {finding}, {need}, estimate ₹{amount}. Saved."); then rows: Job = "{number} · {customer} · {vehicle}"; Finding = diagnosis; Need = needs; Estimate = "₹{amount}" + muted "· not added to total" (shown because the amount kind is an estimate, which never counts toward the job total); Status = Badge32 of the job status after the save. Rows exist only for fields the save carried (inferred from the solo variant having a different row set).

**Reply sheet, saved, solo (LP)**: reply line "{customer}: {work}, ₹{amount} received. Saved."; rows: Customer = "{customer} · {place}"; Work = work done; Amount = "₹{amount}"; Payment = Badge32 Paid (success) or Pending (warning).

**Rupee format**: "₹" + Indian-locale grouping, no decimals, no space ("₹450", "₹1,500", "₹1,800"). In the Hindi reply LINE (the sentence that is also spoken) amounts are written speech-style without the sign or grouping: "1500 रुपये", "450 रुपये मिले", "500 रखा", "1500 से 1200"; the Hindi DetailTable and cards keep "₹1,500". This is API text, not client formatting.

**Solo Jobs list under the laptop sheet**: pending banner = sum of pending amounts + count ("₹1,450 · 2 jobs"); day cards grouped by calendar day, newest day first, header "Today · Sat, Nov 28" / "Yesterday · Fri, Nov 27" (relative word + " · " + weekday abbr + ", " + month abbr + day; HI "आज · शनि, 28 नवंबर"); rows within a day newest first: "{customer}[ · {place}]", work line (single line, ellipsis), total, payment badge.

**Replies board**: matches list (state 2) = PickRow title "{number} {customer} · {vehicle}" (number then a space, no dot) + subtitle = the job's complaint; which-job list (state 7) = the three most recently updated open jobs, subtitle "{last author} · {relative time}" ("2 min ago", "40 min ago", "1 hr ago"; HI "2 मिनट पहले", "1 घंटा पहले"), newest first; count answer (state 15) = title "Parts wait · {count}", list of the jobs in that status in descending number, subtitle = the part being waited for, then OK; new job (state 3) = title "Job {number} made", chips: status New, assignee, due; confirmed (state 10) = count of jobs confirmed; correction (state 18) = old and new amount in the line.

---

## 7. Interactions and states

### 7.1 Prototype navigation (hrefs)
| Artboard | Control | Goes to | Meaning in the app |
|---|---|---|---|
| mic-permission | "Allow mic" | listening | call `getUserMedia`; on grant start listening (the browser prompt appears next: "Your browser will ask next.") |
| mic-permission | "Type instead" | type-mode | close the sheet, show the TypeDock |
| mic-permission | scrim | (plain div) | no dismiss on scrim tap; no close button drawn |
| listening | scrim (`aria-label="Close"`) | thinking | tapping anywhere outside the sheet STOPS and SENDS the recording (it does not discard) |
| listening | StopButton (`aria-label="Stop recording"`) | thinking | stop and send |
| listening | (timer) | — | auto-stop at 25 seconds, then same as stop |
| thinking | "About 2 seconds" | reply-saved | prototype stand-in for "the response arrived"; not a real control |
| reply-saved | "Undo" | raju-jobs | undo the save, close the sheet |
| reply-saved | "OK" | raju-jobs | close the sheet |
| type-mode | "My work" pill | raju-mera-kaam | navigate to My work |
| type-mode | SquareIconButton56 (`aria-label="Speak instead"`) | raju-jobs | back to the resting VoiceDock |
| type-mode / no-mic | "Send" | (`<button type="button">`, no href) | send the typed sentence -> thinking -> reply |
| no-mic | "My work" pill | raju-mera-kaam | navigate |
| network | "Type" | type-mode | close the sheet, show the TypeDock |
| network | "Retry" | thinking | resend the SAME kept recording |
| laptop | "Hisaab" pill / avatar / pending banner / first row | imran-hisaab / imran-menu / imran-pending / imran-job | navigation of the underlying screen |
| laptop | "Undo" / "OK" | imran-jobs | as reply-saved |
| replies | all buttons | (`<button>`, no href) | see 7.3 |

The dock buttons under a scrim (Type, Speak, My work, avatar) are `<button type="button">` with no target: inert while a sheet is open.

### 7.2 Voice loop state machine as drawn
`idle (VoiceDock)` -> Speak tap -> `permission sheet` (first time only) -> Allow -> `listening sheet` (countdown from 25) -> stop / tap anywhere / 25s -> `thinking sheet` -> `reply sheet` (20 variants) -> OK/Undo/pick -> `idle`.
Side paths: Type (dock, permission "Type instead", reply "Type") -> `TypeDock` -> Send -> thinking; "Speak instead" -> idle; no usable mic -> `TypeDock[noMic]` permanently (no VoiceDock); request failed offline -> reply "No network" with Retry (recording kept).

### 7.3 Reply buttons (replies board)
- **Undo** (secondary, left): reverses what the reply just did (save, new job, confirm, correction). Present on states 1, 3, 8, 10, 13, 18 = replies that changed data and can be undone.
- **OK** (primary, right or alone): dismiss.
- **Type / Speak** (states 4, 9): open the TypeDock / start listening again.
- **Type / Retry** (state 14): TypeDock / resend the kept recording.
- **No / Yes** (states 12, 17): answer the question; Yes = make the new job (12) or add to the open job (17).
- **PickRow** (states 2, 7, 15): 2 = open that job (then the user speaks again on the job page); 7 = attach the pending update to that job; 15 = open that job.
- States with a list and no buttons: 2 and 7 (no OK; the only exits drawn are the rows). State 15 has the list AND an OK.
- Rule stated in the board intro: "The app asks only when several jobs fit, nothing fits, or a duplicate would be made." Everything else saves first and offers Undo.

### 7.4 Toggles, forms, errors
- No `aria-pressed` toggle exists on these nine artboards.
- Form: one `<textarea rows="3">` inside its `<label>`; `resize: none`; placeholder as in 5.1; border `1px solid #8f8f8f` (`line-strong`). No error, focus, filled or disabled state is drawn; Send is always the enabled primary.
- Error states drawn: network (sheet, danger tone), no-mic (inline notice, muted grey, not red), and board states 4, 9, 14 (danger), 8, 13, 16, 17 (warning).
- `<helmet>` rules: link colour `#0c615a`, hover `#0a4f49`; placeholders `#707070`. Nothing else.
- Script: colour maths only (0.3). No timers, no state.

### 7.5 Multi-state elements drawn across the artboards
- **Pinned footer**: VoiceDock (hint + Type + Speak) | TypeDock[withSpeak] | TypeDock[noMic].
- **Mic button**: resting 88 | recording/stop 96 with halo | permission illustration 96 soft | compact square 56 (table in 3.9).
- **Scrim**: absent (idle, type-mode, no-mic) | inert div (permission, thinking, reply) | tappable "Close" (listening).
- **Bottom sheet**: permission | listening | thinking | reply (saved+speaking, saved silent, network error, and 20 catalogue variants).
- **Reply sheet "speaking"**: with SpeakingRow (phone, RS) | without (laptop "silent", LP).
- **HeaderPill**: My work (shield-check) for a technician | Hisaab (chart-column) for a solo user.

---

## 8. EN vs HI

`skeleton-diff` reports **"identical skeleton (tags, styles, sizes): only the text differs"** for all nine artboards (mic-permission, listening, thinking, reply-saved, type-mode, no-mic, network, replies, laptop). No font-size, width or wrapping overrides for Hindi; Devanagari is rendered by the `'Noto Sans Devanagari'` fallback in the same font stack.

Text-level observations:
- Hindi is deliberately mixed-script: Latin for product nouns ("job", "mic", "Save", "Network", "Recording", "Parts का wait", "Amount", "manager", "update", "tap", "screen", "browser", "Confirm").
- Left untranslated in hi: `aria-label="Account menu"`; "Late"; DetailTable labels "Job", "Status", "Amount"; all names, shop name, vehicle names, job numbers; the 20 board captions.
- "Type instead" (EN) is just "लिखें" in HI, the same word as the dock "Type".
- "Undo" is "हटाएँ" (remove) in HI; "Retry" is "फिर भेजें" (send again).
- Hindi reply lines write amounts as plain numbers + "रुपये" (see section 6).
- Fixed 104px DetailTable label column holds the longest HI label ("क्या चाहिए") without a style change.

## 9. Responsive notes

None of the nine are fluid web artboards (no `expand: fill` in canvas.json). What the CSS implies:
- Phone column: fixed 390px wide in the artboards; all inner regions are flex/percentage based (`flex: 1; min-width: 0`, `width: 100%`, grid `minmax(0, 1fr) 88px minmax(0, 1fr)`), so the column can run at any phone width without change. Badge rows and card meta rows wrap (`flex-wrap: wrap`); day-row work lines truncate with an ellipsis; buttons are `white-space: nowrap` and share width with `flex: 1 1 0`.
- Wide viewport (laptop artboard): page `#f5f5fc`, column stays exactly 390px, centred, full viewport height, 1px `#ebebeb` ring; sheets and scrim stay inside the column.
- Replies board: fixed 1440 grid of 4 equal columns (`repeat(4, minmax(0, 1fr))`, gap 20px); its action rows have `flex-wrap: wrap`, so two buttons would stack if a card became too narrow. Documentation only.

## 10. Open questions

1. **Reply-sheet scale for the 17 states not drawn in a phone.** The board draws them compact (44px circle / 19px title / 17px line / 48px buttons / gaps 12 and 10); the phone artboards draw Saved and No network larger (56px / 22px / 19px or 18px / 56px buttons / gaps 16, 14, 12). Recommendation: phone and tablet sheets use the 56px scale for every state with the board's content; treat the board scale as catalogue-only (or as the web side panel's scale if the web voice spec matches it). Needs confirmation.
2. **ReplyLine size on the phone**: 19px/1.45 (saved) vs 18px/1.5 (network). Which applies to the other states? Suggest 19px/1.45 for replies that saved something and 18px/1.5 for error/question replies, or pick one.
3. **No-network copy differs**: phone "Your recording is kept. Retry sends the same recording again." vs board "No network. Your recording is kept." Which ships on the phone? (Suggest the phone artboard text in the sheet; the short one is the spoken line.)
4. **Phone column width on real devices.** The artboards fix 390px; the laptop artboard centres a 390px column on a wide screen. On a 360px or 430px phone should the column be 100% wide (assumed) and only become a fixed 390px centred column above some width? What is that width, and what is the upper breakpoint where the web design takes over (the current code switches at `min-width: 1024px`)? An iPad in landscape is 1024-1366px wide: mobile column or web layout? The user's brief says tablets get the mobile design, which a pure width breakpoint cannot guarantee.
5. **"Silent" on tablets.** The laptop artboard is titled "same column, silent" and drops the "Speaking · tap to stop" row. Is speech tied to viewport width, to device type (touch), or to a setting? Tablets use this frame but are hand-held.
6. **SpeakingRow behaviour.** Drawn as a non-interactive `<div>` with the text "tap to stop": is the row itself the tap target, or any tap on the sheet? Does the row disappear when speech ends (the sheet height would then jump by 40px)?
7. **Listening: no cancel.** The scrim is labelled "Close" but navigates to thinking (stop-and-send), and the hint says "Tap anywhere to stop". There is no way drawn to discard a recording. Confirm that every exit from listening sends.
8. **Timer semantics.** "0:18" with "18 seconds left" implies the timer counts DOWN and the bar shrinks (72% = 18/25). Confirm (vs elapsed time growing). Singular "1 second left" / HI form is not drawn.
9. **Animations are undefined.** The three thinking dots (100% / 60% / 40% tints) and the red recording dot imply a pulse/sequence, and bottom sheets imply a slide-up, but no keyframes or durations exist. The existing app has a 38-bar level meter in listening; the new design has none (only the countdown bar). Confirm the meter is removed.
10. **Permission sheet dismissal.** No close button, scrim is inert, handle is decorative. Is "Type instead" the only way out? What is shown after the browser prompt is denied (assumed: TypeDock[noMic] with the "Mic won’t work here, please type." notice)?
11. **TypeDock states not drawn**: focused textarea (focus ring colour: Tessera `focus` is violet `#7d52f4`; presumably teal `#0f766e` here), disabled/empty Send, sending state, typed text overflow beyond 3 rows, keyboard-open layout (the dock must stay above the on-screen keyboard).
12. **Button states not drawn**: hover, pressed, disabled, loading for primary/secondary. Tessera defines `primary-hover` / `primary-pressed` only for violet; teal equivalents are not specified (only the link hover `#0a4f49` appears in the helmet).
13. **Bottom sheet overflow.** No max-height or scrolling is defined. A reply with a long list (e.g. "Parts wait · 12", or history answers) could exceed the column height. Suggest `max-height` ≈ column height minus the header with the list region scrolling.
14. **Swipe-to-dismiss.** The SheetHandle suggests dragging; no behaviour is defined. Should OK-only replies also close on scrim tap?
15. **Mapping the 20 board states to API responses.** The backend returns card kinds `saved | answer | question | done | error` plus intent; the board needs a distinct icon + tone + short title per case (e.g. "Kept the first", "Can’t undo", "Already open", "Job closed", "Manager only", "Not yet"). The API's `title` Line may not match these short titles, and nothing in the response obviously distinguishes e.g. "Manager only" from "Job closed" from "Not yet" for icon choice. Needs either a reason code from the API or a client-side mapping table; confirm which fields drive icon and tone.
16. **Board state 20** shows two alternative lines in one card ("This doesn’t work yet." / "No answer for this yet."). Treated as two separate replies sharing title "Not yet", icon and tone. Confirm.
17. **States 2 and 7 have no button** (only rows) while state 15 has rows plus OK. How does the user back out of "2 jobs found" / "Which job?" without picking (scrim tap? hardware back?) and what happens to the unsaved update in state 7?
18. **Job reference formats are inconsistent**: PickRow title "140 Sharma ji · WagonR" (space after the number), DetailTable "141 · Sharma ji · Swift" (dot), JobCard (number in its own muted span). Keep all three as drawn?
19. **DetailTable row set.** Shop save shows Job / Finding / Need / Estimate / Status; solo save shows Customer / Work / Amount / Payment. Rules for other combinations (shop save with work done + charged amount + payment; solo save with vehicle; rows for missing fields) are not drawn. Assumed: one row per field the save carried, in the order drawn, labels from 5.1.
20. **`aria-label="Account menu"` is English in the hi files**, as are "Late", "Job", "Status", "Amount". Intentional mixed-script choices or omissions?
21. **PickRow subtitle is 15px**, below the 16px floor used everywhere else in the app UI; it only appears on the documentation board. Use 16px on the phone?
22. **Header controls while a sheet is open** are drawn as inert buttons; on type-mode/no-mic "My work" is a live link but the avatar is still a `<button>` with no target (prototype omission; it should open the account menu).
23. **Raju's Jobs list in type-mode/no-mic shows three cards because the dock is taller.** Confirm the list simply scrolls behind the taller dock (no layout change beyond the footer swap), and that the 2px top-padding difference between the two footers (12px vs 14px) is intended.
