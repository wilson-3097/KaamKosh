# Design spec: web · Meena, manager (`web-meena-*`)

Source: `<repo>/canvas/{en,hi}-web-meena-{home,cost,board,late,hisaab}.dc.html`, read in full (EN pretty output), HI checked with `texts` and `skeleton-diff`. Overview `canvas/Main.dc.html` and `canvas/ds/tessera/tokens.json` read once.

Conventions used in this document

- Every style string in a code block is copied verbatim from the artboard with the `{{holes}}` resolved to the teal default. Trailing `; ` / double spaces inside a string are in the source and carry no meaning.
- "Token" names are Tessera names from `tokens.json` (light theme unless "dark" is said). The teal values REPLACE the Tessera violet: they come from the artboard script, not from the tokens file.
- All SVGs carry `fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"` and `viewBox="0 0 24 24"`; only width/height, stroke and stroke-width vary.

Teal palette (artboard script `renderVals()`, `primary` prop default `#0f766e`; identical script in all five artboards, nothing else in the script):

| Hole | Value | Formula | Tessera token it stands in for |
|---|---|---|---|
| `primary` | `#0f766e` | prop | `primary` (Tessera `#7d52f4`), also `focus` |
| `primarySoft` | `#ecf4f3` | mix(white, 0.92) | `primary-soft` (Tessera `#f5f2ff`) |
| `primaryLine` | `#c3dddb` | mix(white, 0.75) | none (Tessera has no primary line) |
| `primaryText` | `#0c615a` | mix(black, 0.18) | `primary-text` (Tessera `#6638e0`) |
| `primaryShadow` | `inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` | built from rgb | `shadow-primary` (recoloured) |
| (unused here) | `primaryMid`, `primaryLight`, `primaryPale`, `primaryTint`, `primaryMist`, `pDarkSoft`, `pDarkLine`, `pDarkText` | | not referenced by any web-meena artboard |

Literal colours and their Tessera tokens (all five artboards):

| Literal | Token |
|---|---|
| `#101010` | `shell` |
| `#181818` | `shell-raised` |
| `#222222` | `shell-overlay` |
| `#303030` | `shell-high` |
| `#2a2a2a` | `shell-line` |
| `#ffffff` | `surface` / `on-shell` / `on-primary` |
| `#f7f7f7` | `surface-subtle` |
| `#ebebeb` | `line` |
| `#8f8f8f` | `line-strong` |
| `#141414` | `ink` |
| `#5c5c5c` | `ink-muted` |
| `#707070` | `ink-subtle` |
| `#a6a6a6` | `on-shell-muted` |
| `#e8e8fb` / `#d2d6f5` / `#1f149e` | `info-soft` / `info-line` / `info-text` |
| `#fff1f0` / `#f9d0d0` / `#c22f48` | `danger-soft` / `danger-line` / `danger-text` |
| `#fdf1ca` / `#ebd9a0` / `#8f5200` | `warning-soft` / `warning-line` / `warning-text` |
| `#edfac5` / `#d5e5a3` / `#3b5b00` | `success-soft` / `success-line` / `success-text` |
| `#1e1d4a` / `#33317a` / `#b9b7ff` | `info-soft` / `info-line` / `info-text` (DARK theme values, used inside the dark voice panel) |
| `#26330f` / `#3f5318` / `#c6e77e` | `success-soft` / `success-line` / `success-text` (DARK values) |
| `#3a1620` / `#5e2433` / `#ff9aa8` | `danger-soft` / `danger-line` / `danger-text` (DARK values) |
| `#f97316` | `data-orange` |
| `#ff6779` | `data-coral` |
| `#0a4f49` | none (link hover in the helmet CSS) |
| `0 1px 2px rgba(16,16,16,0.05)` | `shadow-xs` |
| `0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)` | `shadow-md` |

Sizes/radii: 4/8/12/16/20/24 px = `space-1..6`; radius 6 = `radius-sm`, 8 = `radius-md`, 12 = `radius-lg`, 16 = `radius-xl`, 999 = `radius-full`; 32 px = `control-sm`, 40 px = `control-md`, 36 px = `table-head`, 64 px = `nav-height`, 16 px icon = `icon-sm`. Type: h1 24/32/600 = `title-lg` (the artboard does NOT set the token's `letter-spacing: -0.01em`); card title 16/500 = `title-sm` (no line-height set); 14/400 = `body-md`; 14/500 = `body-md-strong`. No token for: stat value 28/34/600, badge 13/600 (Tessera `body-sm-strong` is 12/600), nav brand 15/600, radius 3 px swatches, 18 px nav icons (Tessera `icon-md` is 20).

Fonts (helmet): `https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap`. Root font stack `Inter, 'Noto Sans Devanagari', system-ui, sans-serif`. Only 400/500/600 are loaded, so the two `<b>` job numbers (bolder = 700) render with the 600 face. Instrument Serif is loaded but unused on these five screens.

BOX-SIZING WARNING (affects pixel fidelity). The artboards run with the browser default `content-box`; a style string only gets border-box where it says `box-sizing: border-box` (and on `<button>` / checkbox, which are border-box by UA default). Tailwind 4's preflight sets `*{box-sizing:border-box}`, which would shrink these elements unless handled:

| Element | Style says (excerpt, "..." = omitted declarations; full strings in section 3) | Rendered outer size in the artboard |
|---|---|---|
| Stat tile icon chip (span) | `width: 28px; height: 28px; ... border: 1px solid` | 30 x 30 |
| Voice reply icon circle (span) | `width: 36px; height: 36px; ... border: 1px solid` | 38 x 38 |
| `<kbd>` | `height: 22px; padding: 0 6px; ... border: 1px solid` | 24 high |
| `<th>` | `height: 36px; padding: 0 16px; border-bottom: 1px` | 36 content + 1 rule |
| `<td>` | `height: 36px; padding: 6px 16px; border-bottom: 1px` | 36 content min + 12 padding + 1 rule = about 49 (the Tessera `table-row` 48 px plus the rule) |
| Month picker `<label>` (hisaab) | `height: 40px; padding: 0 12px; border: 1px solid` | 42 high |
| Reason menu (div) | `width: 260px; padding: 8px; border: 1px solid` | 278 wide |
| Language toggle group (div) | `padding: 3px; border: 1px` around 30 px buttons | 38 high |
| Segmented tray (div) | `padding: 4px; border: 1px` around 32 px tabs | 42 high |
| Stat divider (span) | `width: 0; border-left: 1px dashed` | 1 wide |

Everything else with a fixed size either has no padding/border or states `box-sizing: border-box`.

---

## 1. Screens

All five: persona **Meena, manager and owner of "Meena Service Centre"** (team shop; demo login 90000 00002, OTP 2222 per `Main.dc.html`). Signed in, desktop browser. Root is a **fluid page** (`min-height: 100vh`, no fixed width); the frame is 1440 wide in the canvas with `"expand": "fill"`. Nothing is pinned or fixed: the whole document scrolls (dark shell, header and white sheet scroll together); the only inner scrollers are the horizontal `overflow-x: auto` table frames. `canvas.json` marks all five `is_interactive: true`.

| # | Files | Canvas title | Frame (EN / HI) | What it is, exact state | Proposed route + state |
|---|---|---|---|---|---|
| 1 | `en-web-meena-home.dc.html`, `hi-web-meena-home.dc.html` | "Web · Manager home (P1.3, P1.5, P1.6)" (HI adds " · हिं") | 1440 x 1194 / 1440 x 1196 | Manager home. Nav "Home" active. Today line; four stat tiles (Open 7, Late 2, Waiting for parts 3, Awaiting OK 2); "Awaiting your OK" table with both rows ticked and "OK all (2)"; one pending cost request (job 137, ₹350) with No / OK; side column: voice panel showing a COUNT answer to "Kitne job parts ke wait mein hain?" (heading "Waiting for parts · 3", three job rows), "Pending money" card (₹9,300 · 4 jobs), "Team today" card. | `/home` for a manager on a wide screen (today's app calls this section `/summary`; either keep `/summary` or alias). State: resting; voice panel `reply = count answer (waiting_parts)`. |
| 2 | `en-web-meena-cost.dc.html`, `hi-web-meena-cost.dc.html` | "Web · Cost request, reasons for no (P1.6)" | 1440 x 1194 / 1440 x 1196 | Byte-for-byte the home screen except the cost request's "No" control: it is a focused `<button>` (focus ring) and the "Why not?" reason menu is open under the button pair. | Same route as 1. State: `reasonMenuOpenFor = <cost request update id>` (local UI state, not a URL). |
| 3 | `en-web-meena-board.dc.html`, `hi-web-meena-board.dc.html` | "Web · Board, new job by voice (P1.1)" | 1440 x 900 / 1440 x 900 | Job cards, BOARD view. Nav "Job cards" active. Header: Table/Board segmented control (Board selected) + search field. Four status columns (New 2, In progress 3, Waiting for parts 3, Completed today 2). Job 142 was just created by voice: its card is highlighted (2 px teal border, teal-soft fill, "Just made" + "Repeat" badges) and the voice panel shows the CREATED reply ("Job 142 made", field list, Undo / OK). Side column holds only the voice panel. | `/jobs?view=board`. State: voice panel `reply = created job 142`; card 142 `justMade`. |
| 4 | `en-web-meena-late.dc.html`, `hi-web-meena-late.dc.html` | "Web · Late list and spoken count (P1.3)" | 1440 x 900 / 1440 x 900 | Job cards, TABLE view, filtered to Late. Nav "Job cards" active. Header: segmented control (Table selected), NO search field. Filter pill row (Late active, count 2). Table of the 2 late jobs. Side column: voice panel with a COUNT answer to "Kitne job late hain?" (heading "Late · 2", two rows) and the "Team today" card. | `/jobs?view=table&filter=late` (reached from the Late tile on home). State: voice panel `reply = count answer (overdue)`. |
| 5 | `en-web-meena-hisaab.dc.html`, `hi-web-meena-hisaab.dc.html` | "Web · Hisaab, shop (P1.10)" | 1440 x 1140 / 1440 x 1146 | Shop Hisaab for November 2026. Nav "Hisaab" active. Month `<select>`. Four stat tiles (Earned, Spent on parts, Kept, Pending money). "Month by month" paired bar chart (6 months). "Work by type" and "Jobs by technician" tables with inline bars. Side column: the ASK panel (not the voice panel): intro text, three suggestion chips, mic + text composer. | `/hisaab?month=2026-11` (default = current month, no param). State: resting. |

Canvas frame heights differ EN/HI only because Devanagari lines are taller (1194 vs 1196, 1140 vs 1146); the page is content-height, so do not hard-code a height.

---

## 2. Layout regions

### 2.1 Shared region tree (all five screens)

```
Root (dark shell, fluid)
├─ ShellHeader <header>
│   ├─ Brand (mark + "KaamKosh")
│   ├─ MainNav <nav aria-label="Main">  (flex: 1)
│   └─ HeaderRight (LanguageToggle + AccountPill)
└─ Sheet <main> (white, radius 16, margin 0 12px 12px)
    ├─ PageHead (title block + actions)
    └─ Columns (flex-wrap)
        ├─ MainColumn  (flex: 999 1 560px)
        └─ SideColumn <aside> (flex: 1 1 352px)
```

Root:
```
min-height: 100vh; box-sizing: border-box; background: #101010; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; display: flex; flex-direction: column; position: relative
```
ShellHeader `<header>`:
```
display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; min-height: 64px; padding: 8px 20px; box-sizing: border-box
```
Brand wrapper `<div>`: `display: flex; align-items: center; gap: 10px`

MainNav `<nav aria-label="Main">`: `display: flex; flex-wrap: wrap; gap: 4px; flex: 1`

HeaderRight `<div>`: `display: flex; align-items: center; gap: 12px`

Sheet `<main>`:
```
flex: 1; margin: 0 12px 12px; background: #ffffff; border-radius: 16px; padding: 24px; display: flex; flex-direction: column; gap: 20px
```
PageHead `<div>`: `display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 24px`
- Title block `<div>`: `flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 4px`
  - `<h1>`: `margin: 0; font-size: 24px; line-height: 32px; font-weight: 600`
  - subtitle `<span>`: `font-size: 14px; color: #5c5c5c`
- Actions `<div>`: `display: flex; flex-wrap: wrap; align-items: center; gap: 8px`

Columns `<div>`: `display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start`

MainColumn `<div>`: `flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 16px`

SideColumn `<aside>`: `flex: 1 1 352px; min-width: 0; display: flex; flex-direction: column; gap: 16px`

At 1440: sheet 1416 wide, content 1368; MainColumn about 1000 px, SideColumn about 352 px.

### 2.2 Home (and Cost)

```
PageHead: h1 "Home" · subtitle "{shop} · {weekday, date}" · actions: [SecondaryButton h40 link "All job cards"]
MainColumn
├─ TodayStrip
├─ StatGroup: StatTile(Open, link) | divider | StatTile(Late, link) | divider | StatTile(Waiting for parts, link) | divider | StatTile(Awaiting OK, div)
├─ Card gap14 "Awaiting your OK"
│   ├─ CardHead (title + subtitle) + PrimaryButton h40 "OK all (2)"
│   └─ TableFrame > table (min-width 760px): [checkbox] No. | Customer · vehicle | Done by | Completed | Total (right) | Payment | [row action] (right)
└─ Card gap14 + overflow visible "Cost requests"
    ├─ CardHead (title + subtitle)
    └─ CostRequestRow: Badge(warning, rupee) | text block | amount | ButtonPair(No, OK) [+ ReasonMenu on the cost artboard]
SideColumn
├─ VoicePanel (reply = CountAnswer, info tone, 3 rows)
├─ Card gap8 "Pending money" (big amount + 4 PendingRows)
└─ Card gap6 "Team today" (3 TeamRows)
```

TodayStrip `<div>`:
```
display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 14px 18px; border-radius: 12px; background: #f7f7f7; border: 1px solid #ebebeb
```
children: calendar icon 18 px stroke `#5c5c5c` 1.75; label `<span style="font-size: 14px; color: #5c5c5c">`Today; line `<span style="font-size: 16px; font-weight: 500">`.

StatGroup `<div>`:
```
display: flex; flex-wrap: wrap; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff
```
Card (generic) `<div>`: see component `Card` (3 gap variants).

CardHead `<div>`: `display: flex; align-items: center; gap: 12px; flex-wrap: wrap` with a text block `<div style="flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 2px">` holding title `<span style="font-size: 16px; font-weight: 500">` and optional subtitle `<span style="font-size: 14px; color: #5c5c5c">`; an optional action button follows as a sibling.

TableFrame `<div>`: `overflow-x: auto; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff`

CostRequestRow `<div>`:
```
display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; padding: 14px 16px; border: 1px solid #ebebeb; border-radius: 12px
```
- Badge (warning tone, indian-rupee icon) "Cost request"
- text block `<div style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 2px">`
  - line 1 `<span style="font-size: 14px; font-weight: 500">` = `<span style="color: #5c5c5c">137</span>` + a normal space + `Fernandes · Pulsar · by Deepak, 11:20`
  - line 2 `<span style="font-size: 14px; color: #5c5c5c">` the quoted sentence in curly quotes
- amount `<span style="font-size: 16px; font-weight: 600">₹350</span>`
- ButtonPair `<div style="position: relative; display: flex; gap: 8px">`: SecondaryButton h32 "No" (x icon), SecondaryButton h32 "OK" (check icon); on the cost artboard the ReasonMenu is the third child (absolutely positioned against this div).

ReasonMenu `<div role="menu">` (cost artboard only):
```
position: absolute; top: 46px; right: 0; z-index: 2; width: 260px; padding: 8px; background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); display: flex; flex-direction: column; gap: 2px
```
It hangs 14 px below the 32 px buttons, right-aligned to the OK button's right edge, and overflows the card downward (hence `overflow: visible` on the Cost requests card; it is the last card in MainColumn, so the menu extends past the card's bottom edge into the sheet). No scrim.

Pending money body: amount `<span style="font-size: 28px; line-height: 34px; font-weight: 600">₹9,300 <span style="font-size: 14px; font-weight: 400; color: #5c5c5c">· 4 jobs</span></span>` (a normal space between amount and the small span), then a plain `<div>` of PendingRows.

Team today body: a plain `<div>` of TeamRows.

### 2.3 Board

```
PageHead: h1 "Job cards" · subtitle "8 open · new job by voice, no form" · actions: [SegmentedControl(Table link, Board selected)] [SearchField]
MainColumn
└─ BoardRow: BoardColumn(New) BoardColumn(In progress) BoardColumn(Waiting for parts) BoardColumn(Completed today)
SideColumn
└─ VoicePanel (reply = CreatedAnswer, success tone, 4 field rows, Undo / OK)
```
BoardRow `<div>`: `display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start`

BoardColumn `<section>`:
```
flex: 1 1 200px; box-sizing: border-box; min-width: 0; display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 12px; background: #f7f7f7
```
BoardColumn head `<div>`: `display: flex; align-items: center; gap: 8px` = swatch `<span style="width: 10px; height: 10px; border-radius: 3px; background: {tone}">` + name `<span style="font-size: 14px; font-weight: 600">` + count `<span style="font-size: 13px; color: #5c5c5c">`. Swatch tones: New `#1f149e` (info-text), In progress `#0c615a` (primaryText), Waiting for parts `#8f5200` (warning-text), Completed today `#3b5b00` (success-text). (The swatch spans are not flex-none; they are in a flex row so the fixed width/height apply.)

Columns are content-height (`align-items: flex-start`), so they end at different heights; no column scroll.

### 2.4 Late (table view)

```
PageHead: h1 "Job cards" · subtitle "Late: the due day is before today and the job is not completed" · actions: [SegmentedControl(Table selected, Board link)]   (no search field)
MainColumn
├─ FilterBar > FilterPills: Open 7 | New 1 | In progress 3 | Waiting for parts 3 | Late 2 (active) | Completed today 2
└─ TableFrame > table (min-width 900px): No. | Customer · vehicle | Complaint or latest | With | Due | Status
SideColumn
├─ VoicePanel (reply = CountAnswer, danger tone, 2 rows)
└─ Card gap6 "Team today"
```
FilterBar `<div>`: `display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px` (only one child is drawn, the pill group; `space-between` implies a right-hand slot that is empty here).

FilterPills group `<div>`: `display: flex; flex-wrap: wrap; gap: 4px`

### 2.5 Hisaab

```
PageHead: h1 "Hisaab" · subtitle "{shop} · Nov 1 – 28, 2026" · actions: [MonthPicker]
MainColumn
├─ StatGroup: StatTile(Earned this month, div) | StatTile(Spent on parts, div) | StatTile(Kept, div) | StatTile(Pending money, LINK to home)
├─ Card gap14 "Month by month"
│   ├─ CardHead (title + subtitle)
│   ├─ Legend
│   └─ BarChart (6 MonthGroups)
└─ PairRow
    ├─ cell > Card gap14 "Work by type" > TableFrame > table (min-width 420px): Type | Jobs | Money
    └─ cell > Card gap14 "Jobs by technician" > TableFrame > table (min-width 420px): Technician | Jobs | Money
SideColumn
└─ AskPanel (intro, 3 SuggestionChips, composer; no reply, no kbd hints)
```
Legend `<div>`: `display: flex; gap: 16px`; item `<span style="display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #5c5c5c">` = swatch `<span style="width: 10px; height: 10px; border-radius: 3px; background: #0f766e">` (Earned) or `background: #f97316` (Spent on parts) + label.

BarChart `<div>`: `display: flex; gap: 8px; border-bottom: 1px solid #ebebeb; padding-bottom: 8px`

MonthGroup `<div>`: `flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 8px`
- bars box `<div>`: `height: 220px; display: flex; align-items: flex-end; gap: 10px`
  - bar stack (x2) `<div>`: `display: flex; flex-direction: column; align-items: center; gap: 4px`
    - value label, earned: `<span style="font-size: 12px; font-weight: 600; white-space: nowrap">`; spent: `<span style="font-size: 12px; color: #5c5c5c; white-space: nowrap">`
    - bar, earned: `width: 28px; height: {h}px; border-radius: 6px 6px 2px 2px; background: #0f766e`; spent: `width: 28px; height: {h}px; border-radius: 6px 6px 2px 2px; background: #f97316`
- month label `<span style="font-size: 13px; color: #5c5c5c">`

PairRow `<div>`: `display: flex; flex-wrap: wrap; gap: 16px`; each cell `<div style="flex: 1 1 360px; min-width: 0">` wraps one Card.

---

## 3. Component inventory

Screens: H = home, C = cost, B = board, L = late, S = hisaab.

### BrandMark (H C B L S)
`<span>`: `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #0f766e` containing `mic` 18 px, stroke `#ffffff`, stroke-width 2. Wordmark `<span style="font-size: 15px; font-weight: 600; color: #ffffff">KaamKosh</span>`.

### NavPill (H C B L S)
`<a>` (Home, Job cards, Hisaab) or `<button type="button">` (Ask). Icon 18 px, stroke-width 1.75, stroke = text colour.
- active:
```
display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: #181818; border: 1px solid #2a2a2a; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none;
```
- inactive:
```
display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: transparent; border: 1px solid transparent; color: #a6a6a6; font-size: 14px; font-weight: 500; text-decoration: none;
```
- the `<button>` form appends ` font-family: inherit; cursor: pointer` (only ever drawn inactive: Ask).
- Items and icons, in order: Home (`store`), Job cards (`list`), Hisaab (`chart-column`), Ask (`message-circle`). Active: Home on H/C; Job cards on B and L; Hisaab on S. No hover/pressed state drawn.

### LanguageToggle (all)
Group `<div role="group" aria-label="Language">`: `display: inline-flex; padding: 3px; border-radius: 999px; border: 1px solid #2a2a2a`. Two `<button type="button" aria-pressed>`: first "हिं", second "EN" (same order in both languages).
- pressed (`aria-pressed="true"`): `height: 30px; padding: 0 12px; border-radius: 999px; border: 0; background: #222222; color: #ffffff; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer`
- not pressed (`aria-pressed="false"`): `height: 30px; padding: 0 12px; border-radius: 999px; border: 0; background: transparent; color: #a6a6a6; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer`

### AccountPill (all)
`<button type="button">`: `display: inline-flex; align-items: center; gap: 10px; height: 48px; padding: 0 12px 0 6px; border-radius: 999px; background: transparent; border: 1px solid #2a2a2a; text-decoration: none; font-family: inherit; cursor: pointer`
- Avatar 36 (below) with the initial
- text stack `<span style="display: flex; flex-direction: column; align-items: flex-start; line-height: 1.2">`: name `<span style="font-size: 14px; font-weight: 500; color: #ffffff">`; shop line `<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: #a6a6a6">` = `store` icon 12 px stroke `#a6a6a6` 1.75 + shop name.
- No open state on these artboards (the menu is drawn on `web-imran-menu`).

### Avatar (initial on teal-soft) — two sizes, do not merge
- Avatar36 (AccountPill): `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 17px; font-weight: 600`
- Avatar28 (table cells, board cards, team rows; H C B L): `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 13px; font-weight: 600`
- PersonChip = `<span style="display: inline-flex; align-items: center; gap: 8px">` Avatar28 + name text (inherits the parent's size/colour: 14 px `#141414` in a `<td>` and team row, 13 px `#5c5c5c` on a board card). On the highlighted board card the avatar (`#ecf4f3`) sits on the same `#ecf4f3` card fill and is invisible as a disc.

### Button family
Icon is always 16 px, stroke-width 2, stroke = label colour.

SecondaryButton h40 (H C: "All job cards", as `<a>`):
```
display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; 
```
SecondaryButton h32 (H C: row "OK", cost "No", cost "OK"):
```
display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 32px; padding: 0 12px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; 
```
- as `<button type="button">` both append ` font-family: inherit; cursor: pointer`.
- FOCUSED (cost artboard, "No"): the same h32 string with `outline: 2px solid #0f766e; outline-offset: 2px;` inserted before `font-family: inherit; cursor: pointer` (Tessera `focus`: 2 px solid, 2 px off, in teal). This is the only focus ring drawn; use it as the focus-visible ring for every control.
- Differences h40 vs h32: height 40 vs 32, padding `0 14px` vs `0 12px`. Nothing else.

PrimaryButton h40, light surface (H C: "OK all (2)"):
```
display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;  font-family: inherit; cursor: pointer
```
PanelPrimaryButton h40 (B: reply "OK"; same look, stretches):
```
flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #0f766e; border: 1px solid #0f766e; color: #ffffff; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer
```
PanelSecondaryButton h40 (B: reply "Undo", dark):
```
flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer
```
No hover, pressed, disabled or loading state is drawn for any button (Tessera has `primary-hover #6d40ea` / `primary-pressed #5c30d6` in violet only, and `surface-hover #f0f0f0` for secondary). No ghost or danger button appears on these screens.

### SegmentedControl (B L)
Tray `<div>`: `display: inline-flex; gap: 2px; padding: 4px; border-radius: 8px; background: #f7f7f7; border: 1px solid #ebebeb`. Icon 16 px, stroke-width 1.75, stroke = label colour. Order: Table (`list`), Board (`chart-column`).
- selected (`<button type="button">`): `display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 6px; box-sizing: border-box; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05); color: #141414; border: 0; font-size: 14px; font-weight: 500; text-decoration: none; font-family: inherit; cursor: pointer`
- unselected (`<a>`): `display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 6px; box-sizing: border-box; background: transparent; box-shadow: none; color: #5c5c5c; border: 0; font-size: 14px; font-weight: 500; text-decoration: none;`

### FilterPill (L)
Count chip inside each pill.
- inactive `<button type="button">`: `display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; box-sizing: border-box; background: transparent; color: #5c5c5c; border: 1px solid transparent; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer`
  - count: `display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #f7f7f7; color: #5c5c5c; font-size: 12px; font-weight: 600`
- active `<a>`: `display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; box-sizing: border-box; background: #ecf4f3; color: #0c615a; border: 1px solid #c3dddb; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;`
  - count: `display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #ffffff; color: #141414; font-size: 12px; font-weight: 600`

Near-duplicates, NOT the same component: NavPill (h40, padding 0 16, dark shell colours, icon 18), FilterPill (h36, padding 0 14, light, no icon, count chip), SegmentedControl tab (h32, radius 6, gap 6, inside a tray), SuggestionChip (min-height 36, padding 6 12, 13 px, dark).

### SearchField (B)
`<label>`: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; box-sizing: border-box; border: 1px solid #8f8f8f; border-radius: 8px; background: #ffffff; min-width: 220px`
- `search` icon 16 px stroke `#5c5c5c` 1.75
- VisuallyHidden label text (same words as the placeholder)
- `<input type="search" placeholder="…">`: `flex: 1; min-width: 0; border: 0; font-family: inherit; font-size: 14px; color: #141414; background: transparent`; placeholder colour `#707070` (helmet rule).

### MonthPicker (S)
`<label>`: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; border: 1px solid #ebebeb; border-radius: 8px; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500`
- `calendar` icon 16 px stroke `#141414` 1.75
- VisuallyHidden "Month"
- native `<select>`: `border: 0; background: transparent; font-family: inherit; font-size: 14px; font-weight: 500; color: #141414` with `<option>`s newest first ("November 2026", "October 2026" drawn). Native arrow, no custom chevron.

Differences SearchField vs MonthPicker: border `#8f8f8f` (line-strong) vs `#ebebeb` (line); explicit `box-sizing: border-box` (40 high) vs none (42 high); `background: #ffffff` + `min-width: 220px` vs neither; MonthPicker has `shadow-xs` and its own 14/500 font.

### VisuallyHidden (all)
`<span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">`

### StatTile + StatGroup (H C S)
Tile, as `<a>` when it navigates or `<div>` when it does not; the style string is IDENTICAL either way:
```
flex: 1 1 180px; display: flex; flex-direction: column; gap: 6px; padding: 18px 20px; text-decoration: none; color: inherit; min-width: 0;
```
- label row `<span style="display: flex; align-items: center; gap: 8px; font-size: 14px; color: #5c5c5c">` = icon chip + label
- icon chip `<span>`: `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: {soft}; border: 1px solid {line}` with a 16 px icon, stroke-width 2, stroke `{text}`
- value `<span style="font-size: 28px; line-height: 34px; font-weight: 600; letter-spacing: -0.01em; color: #141414; font-variant-numeric: tabular-nums">`
- sub `<span style="font-size: 13px; color: #707070">`
- Divider between tiles `<span style="width: 0; align-self: stretch; border-left: 1px dashed #ebebeb">` (three per group).

| Screen | Tile | Element | Chip soft / line / icon stroke | Icon |
|---|---|---|---|---|
| H C | Open | `<a>` | `#e8e8fb` / `#d2d6f5` / `#1f149e` (info) | `list` |
| H C | Late | `<a>` | `#fff1f0` / `#f9d0d0` / `#c22f48` (danger) | `triangle-alert` |
| H C | Waiting for parts | `<a>` | `#fdf1ca` / `#ebd9a0` / `#8f5200` (warning) | `package` |
| H C | Awaiting OK | `<div>` | `#ecf4f3` / `#c3dddb` / `#0c615a` (primary) | `shield-check` |
| S | Earned this month | `<div>` | `#ecf4f3` / `#c3dddb` / `#0c615a` (primary) | `indian-rupee` |
| S | Spent on parts | `<div>` | `#fdf1ca` / `#ebd9a0` / `#8f5200` (warning) | `package` |
| S | Kept | `<div>` | `#edfac5` / `#d5e5a3` / `#3b5b00` (success) | `wallet` |
| S | Pending money | `<a>` | `#fdf1ca` / `#ebd9a0` / `#8f5200` (warning) | `clock` |

### Card (H C L S)
Base: `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: {g}px; min-width: 0; `
- `gap: 14px` — Awaiting your OK (H C), Month by month, Work by type, Jobs by technician (S)
- `gap: 14px; min-width: 0; overflow: visible` — Cost requests (H C)
- `gap: 8px` — Pending money (H C)
- `gap: 6px` — Team today (H C L)

### Badge (H C B L)
```
display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; box-sizing: border-box; border-radius: 6px; border: 1px solid {line}; background: {soft}; color: {text}; font-size: 13px; font-weight: 600; white-space: nowrap
```
Icon 14 px, stroke-width 2, stroke `{text}`. Badge group wrapper where several sit together: `<div style="display: flex; flex-wrap: wrap; gap: 4px">`.

| Tone | line / soft / text | Label (EN) | Icon | Screens |
|---|---|---|---|---|
| warning | `#ebd9a0` / `#fdf1ca` / `#8f5200` | Pending | `clock` | H C B |
| warning | same | Cost request | `indian-rupee` | H C |
| warning | same | Waiting for parts | `package` | L |
| success | `#d5e5a3` / `#edfac5` / `#3b5b00` | Paid | `wallet` | H C B |
| primary | `#c3dddb` / `#ecf4f3` / `#0c615a` | Just made | `plus` | B |
| primary | same | Awaiting OK | `shield-check` | B |
| primary | same | In progress | `wrench` | L |
| neutral | `#ebebeb` / `#f7f7f7` / `#5c5c5c` | Repeat | `rotate-ccw` | B |
| danger | `#f9d0d0` / `#fff1f0` / `#c22f48` | Late | `triangle-alert` | B L |

No "New" status badge is drawn (no late job is New), and no info-tone badge appears on these screens.

### Table (H C L S)
- `<table>`: `width: 100%; min-width: {760|900|420}px; border-collapse: collapse; font-family: inherit` (760 = Awaiting OK, 900 = Late jobs, 420 = both Hisaab tables)
- `<thead style="background: #f7f7f7">`
- `<th>` left: `height: 36px; padding: 0 16px; text-align: left; font-size: 13px; font-weight: 500; color: #5c5c5c; white-space: nowrap; border-bottom: 1px solid #ebebeb`
- `<th>` right (Total, and the empty action column on H C): same with `text-align: right`
- `<td>` left: `height: 36px; padding: 6px 16px; text-align: left; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; `
- `<td>` right (Total, action): same with `text-align: right`
- The last row keeps its `border-bottom` (it sits just above the frame's own border). No hover/selected row style, no group row, no sort affordance, no empty state drawn.

Cell contents:
- Checkbox (H C): `<input type="checkbox" checked aria-label="Select" style="width: 18px; height: 18px; accent-color: #0f766e">`; its header `<th>` is empty (no select-all box).
- Job number, Awaiting OK table (H C): `<b>134</b>` (ink, bold).
- Job number, Late table (L): `<span style="font-weight: 600; color: #5c5c5c; font-variant-numeric: tabular-nums">`
- Customer cell, Awaiting OK (H C): plain text "Reddy ji · i20".
- Customer cell, Late (L): `<div style="display: flex; flex-direction: column">` = `<span style="font-weight: 500">Khan sahab · Splendor</span>` + `<span style="font-size: 13px; color: #5c5c5c">UP 16 BT 0907</span>`
- PersonChip (Done by / With).
- Late due date: `<span style="color: #c22f48; font-weight: 500">Nov 26</span>`
- Name cell (S): `<span style="font-weight: 500">`; count cell (S): `<span style="color: #5c5c5c">18 jobs</span>`
- InlineBar (S, Money column): `<div style="display: flex; align-items: center; gap: 10px; min-width: 160px">` = track `<div style="flex: 1; height: 8px; border-radius: 999px; background: #f7f7f7">` containing fill `<div style="width: {p}%; height: 8px; border-radius: 999px; background: #0f766e">`, then amount `<span style="width: 72px; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums">`. On S the Money `<th>` is LEFT aligned while the amount inside the cell is right aligned in a 72 px slot.

Job-number near-duplicates (six renderings; keep each where drawn):
| Where | Markup |
|---|---|
| Awaiting OK table (H C) | `<b>` ink |
| Late table (L) | 600, `#5c5c5c`, tabular-nums |
| Board card (B) | `font-size: 13px; font-weight: 600; color: #5c5c5c` |
| Cost request row (H C) | `color: #5c5c5c` inside a 14/500 line |
| Pending money row (H C) | `color: #5c5c5c`, 14/400 |
| Voice reply rows (H C L) | part of the white 14/500 title text, "139 Khan sahab · Splendor" |

### PendingRow (H C)
`<div style="display: flex; gap: 10px; padding: 8px 0; border-top: 1px solid #ebebeb; font-size: 14px">` = `<span style="color: #5c5c5c">134</span>` + `<span style="flex: 1">Reddy ji · i20</span>` + `<span style="font-weight: 600">₹2,800</span>`. Not a link in the artboard.

### TeamRow (H C L)
`<div style="display: flex; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid #ebebeb; font-size: 14px">` = PersonChip + spacer `<span style="flex: 1">` + `<span style="color: #5c5c5c">2 open</span>` + `<span style="font-weight: 500">0 done today</span>`.

Differences PendingRow vs TeamRow: padding `8px 0` vs `10px 0`; TeamRow adds `align-items: center`.

### BoardCard (B)
- normal: `display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; border: 1px solid #ebebeb; background: #ffffff;`
- just made (highlight): `display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; border: 2px solid #0f766e; background: #ecf4f3;` (border 2 px vs 1 px, so its content is 1 px narrower each side)
- row 1 `<div style="display: flex; align-items: baseline; gap: 8px">`: number `<span style="font-size: 13px; font-weight: 600; color: #5c5c5c">` + title `<span style="font-size: 14px; font-weight: 600">` ("Customer · vehicle")
- row 2 `<span style="font-size: 13px; line-height: 1.45">` (complaint / latest / "Total ₹…")
- row 3 `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; color: #5c5c5c">`: PersonChip (left) + due `<span style="display: inline-flex; align-items: center; gap: 4px">` = `calendar` 14 px stroke `#5c5c5c` 1.75 + date text; a late date is wrapped `<span style="color: #c22f48; font-weight: 500">` (the calendar icon stays grey)
- row 4 (optional) Badge group `<div style="display: flex; flex-wrap: wrap; gap: 4px">`
- Cards are plain `<div>`s in the artboard (no link, no drag handle, no hover).

### VoicePanel (H C B L) — dark side panel
`<section aria-label="Voice">`:
```
padding: 20px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); color: #ffffff; display: flex; flex-direction: column; gap: 14px
```
Children in order: PanelHead, ReplyCard, Composer, KbdHints.

PanelHead `<div style="display: flex; align-items: center; gap: 10px">`:
- PanelMark `<span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 999px; background: #0f766e">` with `mic` 16 px white, stroke-width 2
- title `<span style="flex: 1; font-size: 16px; font-weight: 500; color: #ffffff">Speak or type</span>`
- SilentNote `<span title="Replies are shown, not spoken, on a wide screen" style="display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #a6a6a6">` = `volume-2` icon 14 px stroke `#a6a6a6` 1.75 + "Silent here"

BrandMark vs PanelMark: both 32 px teal; radius 8 vs 999; mic 18 px vs 16 px.

ReplyCard `<div>`: `display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 12px; background: #101010; border: 1px solid #2a2a2a`
1. HeardLine `<div style="display: flex; gap: 8px; font-size: 13px; color: #a6a6a6">` = `mic` 14 px stroke `#a6a6a6` 1.75 + `<span>` with the sentence in curly quotes “…” (no align-items: icon top-aligned, text wraps)
2. ReplyHead `<div style="display: flex; align-items: center; gap: 10px">` = tone circle `<span style="display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: {bg}; border: 1px solid {line}">` with an 18 px icon stroke `{fg}` width 2, + heading `<span style="font-size: 16px; font-weight: 600; color: #ffffff">`
3. ReplyLine `<p style="margin: 0; font-size: 15px; line-height: 1.5; color: #ffffff">`
4. Body: either ReplyJobList or ReplyFields
5. (CreatedAnswer only) ReplyActions `<div style="display: flex; gap: 8px">` = PanelSecondaryButton "Undo" (`undo-2`) + PanelPrimaryButton "OK" (`check`)

Tone circle variants drawn:
| Reply | bg / line / icon stroke | Icon | Screen |
|---|---|---|---|
| Count, waiting for parts | `#1e1d4a` / `#33317a` / `#b9b7ff` (info dark) | `package` | H C |
| Count, late | `#3a1620` / `#5e2433` / `#ff9aa8` (danger dark) | `triangle-alert` | L |
| Job created | `#26330f` / `#3f5318` / `#c6e77e` (success dark) | `plus` | B |

Note the tile for "Waiting for parts" is WARNING tone on the sheet but the reply circle for the same count is INFO tone in the panel.

ReplyJobList `<div style="display: flex; flex-direction: column; gap: 6px">` of ReplyJobRow `<button type="button">`:
```
display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 12px; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; text-decoration: none; text-align: left; font-family: inherit; cursor: pointer
```
= text stack `<span style="flex: 1; display: flex; flex-direction: column; align-items: flex-start">` (title `<span style="font-size: 14px; font-weight: 500; color: #ffffff">`, sub `<span style="font-size: 13px; color: #a6a6a6">`) + `chevron-right` 16 px stroke `#a6a6a6` 1.75.

ReplyFields `<div style="display: flex; flex-direction: column; border-top: 1px solid #2a2a2a">` of rows `<div style="display: flex; gap: 12px; padding: 8px 0; border-bottom: 1px solid #2a2a2a; font-size: 14px">` = label `<span style="flex: none; width: 92px; color: #a6a6a6">` + value `<span style="flex: 1; color: #ffffff">`.

Composer `<div style="display: flex; align-items: center; gap: 10px">`:
- MicButton `<button aria-label="Speak" type="button">`: `display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; flex: none; border-radius: 999px; background: #0f766e; border: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); text-decoration: none; font-family: inherit; cursor: pointer` with `mic` 24 px white, stroke-width 2. Only the idle state is drawn on these five artboards (listening / thinking / error states live on `web-listening` and `web-voice-states`).
- ComposerField `<label>`: `flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 52px; padding: 0 6px 0 14px; box-sizing: border-box; border-radius: 12px; background: #222222; border: 1px solid #2a2a2a`
  - VisuallyHidden "Sentence"
  - `<input class="dk" type="text" placeholder="…">`: `flex: 1; min-width: 0; border: 0; background: transparent; color: #ffffff; font-family: inherit; font-size: 14px`; placeholder colour `#a6a6a6` (`.dk::placeholder`)
  - SendButton `<button type="button" aria-label="Send">`: `display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 8px; border: 0; background: #303030; cursor: pointer` with `send` 18 px white, stroke-width 1.75

KbdHints `<div style="display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: #a6a6a6">` of three `<span style="display: inline-flex; align-items: center; gap: 6px">` = Kbd + hint text.
Kbd `<kbd>`: `display: inline-flex; align-items: center; height: 22px; padding: 0 6px; border-radius: 6px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 12px; font-weight: 500`

### AskPanel (S) — near-duplicate of VoicePanel, do not merge silently
`<section>` with the SAME style string as VoicePanel but NO `aria-label`. Children: PanelHead, intro paragraph, SuggestionChips, Composer. Differences from VoicePanel:
- PanelMark holds `message-circle` 16 px white (stroke-width 2) instead of `mic`.
- title is `<span style="font-size: 16px; font-weight: 500">Ask</span>` (no `flex: 1`, no explicit colour; inherits white).
- no SilentNote, no ReplyCard, no KbdHints.
- intro `<p style="margin: 0; font-size: 14px; line-height: 1.55; color: #a6a6a6">`
- chips wrapper `<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px">`
- SuggestionChip `<button type="button">`: `display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 6px 12px; border-radius: 999px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-size: 13px; text-decoration: none; text-align: left; font-family: inherit; cursor: pointer` = dot `<span style="width: 6px; height: 6px; border-radius: 999px; background: #ff6779">` + question text
- Composer identical (MicButton, ComposerField, SendButton); placeholder differs.

### ReasonMenu (C)
Container: see 2.2. Children:
- heading `<span style="padding: 6px 12px; font-size: 13px; font-weight: 500; color: #5c5c5c">Why not?</span>`
- three MenuItem `<button type="button" role="menuitem">`: `display: flex; align-items: center; height: 40px; padding: 0 12px; border-radius: 8px; border: 0; background: transparent; font-family: inherit; font-size: 14px; color: #141414; text-align: left; cursor: pointer`
- footnote `<span style="padding: 6px 12px; font-size: 12px; color: #707070">`
No hover/active item state drawn (Tessera `surface-hover #f0f0f0` is the natural hover fill).

Components NOT present on these artboards (so not specified here): OTP boxes, text inputs with error, ghost/danger buttons, timeline items, chat bubbles, bottom sheet / scrim, mic listening/thinking states, toasts, empty states, pagination.

---

## 4. Icons

All: `viewBox="0 0 24 24"`, `fill="none"`, round caps and joins. Names are lucide names where the paths match lucide (some are simplified one-path versions of the lucide icon).

| Name | Inner markup (verbatim) | Sizes / stroke-width / stroke colour used |
|---|---|---|
| `mic` | `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>` | 18 / 2 / `#ffffff` (BrandMark); 16 / 2 / `#ffffff` (PanelMark); 14 / 1.75 / `#a6a6a6` (HeardLine); 24 / 2 / `#ffffff` (MicButton) |
| `store` (custom shop front; close to lucide `store`) | `<path d="M3 9 4.5 4h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"/><path d="M5 13v8h14v-8"/><path d="M10 21v-5h4v5"/>` | 18 / 1.75 / `#ffffff` or `#a6a6a6` (nav Home); 12 / 1.75 / `#a6a6a6` (AccountPill shop line) |
| `list` | `<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>` | 18 / 1.75 / `#ffffff` or `#a6a6a6` (nav Job cards); 16 / 2 / `#141414` ("All job cards"); 16 / 2 / `#1f149e` (Open tile); 16 / 1.75 / `#141414` or `#5c5c5c` (Table tab) |
| `chart-column` (lucide `bar-chart-3`) | `<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>` | 18 / 1.75 / `#ffffff` or `#a6a6a6` (nav Hisaab); 16 / 1.75 / `#141414` or `#5c5c5c` (Board tab) |
| `message-circle` | `<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>` | 18 / 1.75 / `#a6a6a6` (nav Ask); 16 / 2 / `#ffffff` (AskPanel mark) |
| `calendar` | `<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>` | 18 / 1.75 / `#5c5c5c` (TodayStrip); 14 / 1.75 / `#5c5c5c` (BoardCard due); 16 / 1.75 / `#141414` (MonthPicker) |
| `triangle-alert` | `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>` | 16 / 2 / `#c22f48` (Late tile); 14 / 2 / `#c22f48` (Late badge); 18 / 2 / `#ff9aa8` (reply circle) |
| `package` | `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12M7.5 4.27l9 5.15"/>` | 16 / 2 / `#8f5200` (tiles); 14 / 2 / `#8f5200` (badge); 18 / 2 / `#b9b7ff` (reply circle) |
| `shield-check` | `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>` | 16 / 2 / `#0c615a` (Awaiting OK tile); 14 / 2 / `#0c615a` (Awaiting OK badge) |
| `check` | `<path d="M20 6 9 17l-5-5"/>` | 16 / 2 / `#ffffff` (primary buttons); 16 / 2 / `#141414` (secondary OK) |
| `x` | `<path d="M18 6 6 18M6 6l12 12"/>` | 16 / 2 / `#141414` ("No") |
| `clock` | `<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>` | 14 / 2 / `#8f5200` (Pending badge); 16 / 2 / `#8f5200` (Pending money tile) |
| `wallet` | `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>` | 14 / 2 / `#3b5b00` (Paid badge); 16 / 2 / `#3b5b00` (Kept tile) |
| `indian-rupee` | `<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3M9 13c6.67 0 6.67-10 0-10"/>` | 14 / 2 / `#8f5200` (Cost request badge); 16 / 2 / `#0c615a` (Earned tile) |
| `volume-2` (speaker with two waves) | `<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6M19.4 18.4a9 9 0 0 0 0-12.8"/>` | 14 / 1.75 / `#a6a6a6` (SilentNote) |
| `chevron-right` | `<path d="m9 18 6-6-6-6"/>` | 16 / 1.75 / `#a6a6a6` (ReplyJobRow) |
| `send` | `<path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.64l-19 6.5a.5.5 0 0 0-.03.94l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/>` | 18 / 1.75 / `#ffffff` (SendButton) |
| `search` | `<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>` | 16 / 1.75 / `#5c5c5c` (SearchField) |
| `plus` | `<path d="M5 12h14M12 5v14"/>` | 14 / 2 / `#0c615a` (Just made badge); 18 / 2 / `#c6e77e` (reply circle) |
| `rotate-ccw` | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>` | 14 / 2 / `#5c5c5c` (Repeat badge) |
| `wrench` | `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>` | 14 / 2 / `#0c615a` (In progress badge) |
| `undo-2` | `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>` | 16 / 2 / `#ffffff` (Undo) |

Stroke-width rule: 2 for icons inside buttons, badges, tile chips, marks and reply circles; 1.75 for navigation, tabs, field adornments, meta lines, chevrons and the send glyph.

---

## 5. Strings

### 5.1 UI strings

| Key | EN | HI | Used |
|---|---|---|---|
| `brand.name` | KaamKosh | KaamKosh | header (all) |
| `nav.aria` | Main | मुख्य | `<nav aria-label>` |
| `nav.home` | Home | Home | nav; h1 on H C |
| `nav.jobCards` | Job cards | Job card | nav; h1 on B L |
| `nav.hisaab` | Hisaab | हिसाब | nav; h1 on S |
| `nav.ask` | Ask | पूछिए | nav; AskPanel title (S) |
| `lang.aria` | Language | भाषा | toggle group aria-label |
| `lang.hi` | हिं | हिं | toggle |
| `lang.en` | EN | EN | toggle |
| `home.subtitle` | {shop} · {Sat, Nov 28} | {shop} · {शनि, 28 नवंबर} | H C subtitle |
| `home.allJobCards` | All job cards | सारे job card | H C header button |
| `home.today` | Today | आज | TodayStrip label; also board due "Today" |
| `tile.open` | Open | खुले | H C tile; L filter |
| `tile.open.sub` | not completed | complete नहीं | H C |
| `tile.late` | Late | Late | H C tile; L filter; Late badge (B L) |
| `tile.late.sub` | due day passed | तारीख़ निकल गई | H C |
| `tile.parts` | Waiting for parts | Parts का wait | H C tile; B column; L filter; L badge |
| `tile.parts.sub` | said “parts ka wait” | “parts का wait” बोला | H C |
| `tile.awaitingOk` | Awaiting OK | OK बाक़ी | H C tile; B badge |
| `tile.awaitingOk.sub` | completed, not confirmed | complete, confirm नहीं | H C |
| `awaiting.title` | Awaiting your OK | आपका OK बाक़ी | H C card |
| `awaiting.sub` | Nothing waits for this. After the OK only you can change the job. | काम इसका इंतज़ार नहीं करता। OK के बाद job सिर्फ़ आप बदल सकती हैं। | H C card |
| `awaiting.okAll` | OK all ({n}) | सब OK ({n}) | H C primary button |
| `col.no` | No. | No. | H C L tables |
| `col.customerVehicle` | Customer · vehicle | ग्राहक · गाड़ी | H C L |
| `col.doneBy` | Done by | किसने किया | H C |
| `col.completed` | Completed | Complete | H C |
| `col.total` | Total | कुल | H C; also "Total ₹{n}" / "कुल ₹{n}" on B cards |
| `col.payment` | Payment | पेमेंट | H C |
| `col.complaintOrLatest` | Complaint or latest | शिकायत या नया update | L |
| `col.with` | With | किसके पास | L; reply field (B) |
| `col.due` | Due | कब तक | L; reply field (B) |
| `col.status` | Status | Status | L |
| `row.select.aria` | Select | चुनें | H C checkbox aria-label |
| `pay.pending` | Pending | बाक़ी | badge H C B |
| `pay.paid` | Paid | मिले | badge H C B |
| `action.ok` | OK | OK | row OK, cost OK, reply OK |
| `action.no` | No | नहीं | cost request |
| `action.undo` | Undo | हटाएँ | reply (B) |
| `cost.title` | Cost requests | खर्चे की मंज़ूरी | H C card title |
| `cost.sub` | Work never waits for your answer | काम आपके जवाब का इंतज़ार नहीं करता | H C |
| `cost.badge` | Cost request | खर्चे की मंज़ूरी | H C badge (same HI words as the title) |
| `cost.byline` | {customer} · {vehicle} · by {name}, {time} | {customer} · {vehicle} · {name}, {time} | H C (HI drops "by") |
| `cost.whyNot` | Why not? | क्यों नहीं? | C menu heading |
| `cost.reason.customer` | Customer said no | Customer ने मना किया | C |
| `cost.reason.amount` | Amount is wrong | Amount ग़लत है | C |
| `cost.reason.notNeeded` | Not needed | ज़रूरत नहीं | C |
| `cost.menuNote` | The work does not stop either way. | काम किसी हाल में नहीं रुकता। | C |
| `voice.aria` | Voice | आवाज़ | VoicePanel aria-label |
| `voice.title` | Speak or type | बोलिए या लिखिए | H C B L |
| `voice.silent` | Silent here | यहाँ आवाज़ बंद | H C B L |
| `voice.silent.title` | Replies are shown, not spoken, on a wide screen | बड़ी screen पर जवाब दिखते हैं, बोले नहीं जाते | `title` attribute |
| `voice.speak.aria` | Speak | बोलिए | MicButton aria-label (all) |
| `voice.sentence.label` | Sentence | वाक्य | hidden label (all) |
| `voice.send.aria` | Send | भेजें | SendButton (all) |
| `voice.placeholder.home` | Ask a count, or say “Sab theek hai” | गिनती पूछिए, या बोलिए “सब ठीक है” | H C |
| `voice.placeholder.jobs` | Say or type: whose job, what you did, how much | बोलिए या लिखिए: किसका काम, क्या किया, कितने पैसे | B L |
| `voice.placeholder.hisaab` | Ask about your money | पैसे के बारे में पूछिए | S |
| `kbd.space` | Space | Space | key cap |
| `kbd.space.hint` | speak / stop | बोलें / रोकें | H C B L |
| `kbd.slash` | / | / | key cap |
| `kbd.slash.hint` | type | लिखें | H C B L |
| `kbd.ctrlZ` | Ctrl Z | Ctrl Z | key cap |
| `kbd.ctrlZ.hint` | undo | हटाएँ | H C B L |
| `reply.count.parts.head` | Waiting for parts · {n} | Parts का wait · {n} | H C reply heading |
| `reply.count.late.head` | Late · {n} | Late · {n} | L reply heading |
| `reply.created.head` | Job {no} made | Job {no} बना | B reply heading |
| `reply.field.vehicle` | Vehicle | गाड़ी | B |
| `reply.field.complaint` | Complaint | शिकायत | B |
| `reply.row.due` | {name} · due {date} | {name} · {date} तक | L reply rows |
| `pending.title` | Pending money | पैसा बाक़ी | H C card; S tile |
| `pending.count` | · {n} jobs | · {n} job | H C |
| `team.title` | Team today | आज की team | H C L |
| `team.open` | {n} open | {n} खुले | H C L |
| `team.doneToday` | {n} done today | {n} आज पूरे | H C L |
| `jobs.board.sub` | {n} open · new job by voice, no form | {n} खुले · नया job बोलकर, कोई form नहीं | B subtitle |
| `jobs.late.sub` | Late: the due day is before today and the job is not completed | Late: तारीख़ निकल गई और job complete नहीं हुआ | L subtitle |
| `view.table` | Table | Table | B L |
| `view.board` | Board | Board | B L |
| `jobs.search` | Search name, plate or number | नाम, plate या नंबर खोजें | B (hidden label + placeholder) |
| `status.new` | New | नया | B column; L filter |
| `status.inProgress` | In progress | काम चालू | B column; L filter; L badge |
| `status.completedToday` | Completed today | आज Complete | B column; L filter |
| `badge.justMade` | Just made | अभी बना | B |
| `badge.repeat` | Repeat | दोबारा | B |
| `due.tomorrow` | Tomorrow | कल | B |
| `due.weekday.mon` / `.tue` | Mon / Tue | सोम / मंगल | B |
| `hisaab.subtitle` | {shop} · {Nov 1 – 28, 2026} | {shop} · {1 – 28 नवंबर 2026} | S |
| `hisaab.month.label` | Month | महीना | S hidden label |
| `hisaab.earned` | Earned this month | इस महीने की कमाई | S tile |
| `hisaab.earned.sub` | {n} jobs · ₹{avg} per job · {Oct} ₹{prev} | {n} job · ₹{avg} प्रति job · {अक्टू} ₹{prev} | S |
| `hisaab.spent` | Spent on parts | सामान पर खर्च | S tile; chart legend |
| `hisaab.spent.sub` | said with parts words | सामान वाले शब्दों से | S |
| `hisaab.kept` | Kept | बचे | S tile |
| `hisaab.kept.sub` | earned minus spent | कमाई घटा खर्च | S |
| `hisaab.pending.sub` | {n} jobs, any month | {n} job, कोई भी महीना | S |
| `hisaab.months.title` | Month by month | महीने दर महीने | S |
| `hisaab.months.sub` | Last 6 months · earned and spent | पिछले 6 महीने · कमाई और खर्च | S |
| `hisaab.legend.earned` | Earned | कमाई | S |
| `hisaab.types.title` | Work by type | काम के हिसाब से | S |
| `hisaab.types.sub` | This month · largest first | इस महीने · बड़ा पहले | S |
| `hisaab.col.type` | Type | प्रकार | S |
| `hisaab.col.jobs` | Jobs | Job | S (both tables) |
| `hisaab.col.money` | Money | पैसा | S (both tables) |
| `hisaab.jobsCount` | {n} jobs | {n} job | S rows |
| `hisaab.type.other` | Other work | दूसरे काम | S |
| `hisaab.tech.title` | Jobs by technician | किसने कितने job किए | S |
| `hisaab.tech.sub` | This month | इस महीने | S |
| `hisaab.col.technician` | Technician | Technician | S |
| `ask.intro` | Ask anything about your own work and money. I count from saved jobs, name the period, and never change anything. | अपने काम और पैसे के बारे में कुछ भी पूछिए। मैं save किए job से गिनता हूँ, समय बताता हूँ, और कुछ नहीं बदलता। | S |
| `ask.suggest.1` | Is mahine kisne kitne job kiye? | इस महीने किसने कितने job किए? | S chip |
| `ask.suggest.2` | Kiska paisa baaki hai? | किसका पैसा बाक़ी है? | S chip |
| `ask.suggest.3` | Pichhle mahine kitna kamaya? | पिछले महीने कितना कमाया? | S chip |

Month and weekday names drawn (for the date formatter): EN Sat, Sun, Mon, Tue; Nov; Jun Jul Aug Sep Oct Nov; "November 2026", "October 2026". HI शनि, रवि, सोम, मंगल; long month नवंबर, अक्टूबर; short months जून, जुलाई, अगस्त, सितं, अक्टू, नवं.

### 5.2 Sample data (comes from the API; do not hard-code)

| What | EN as drawn | HI as drawn |
|---|---|---|
| User / initial / shop | Meena / M / Meena Service Centre | same |
| Today line | 2 jobs completed, 6 updates, 1 new job. | 2 job complete हुए, 6 update, 1 नया job। |
| Tile counts (H C) | 7, 2, 3, 2 | same |
| Awaiting OK rows | 134 · Reddy ji · i20 · S Salim · 14:40 · ₹2,800 · Pending; 133 · Singh ji · Bolero · D Deepak · 16:15 · ₹6,500 · Paid | same (badges बाक़ी / मिले) |
| Cost request | 137 Fernandes · Pulsar · by Deepak, 11:20; “clutch wire badalna padega, saadhe teen sau ka kharcha”; ₹350 | 137 Fernandes · Pulsar · Deepak, 11:20; “clutch wire बदलना पड़ेगा, साढ़े तीन सौ का खर्चा”; ₹350 |
| Heard sentence (H C) | “Kitne job parts ke wait mein hain?” | “कितने job parts के wait में हैं?” |
| Reply line (H C) | 3 jobs are waiting for parts. | 3 job parts के wait में हैं। |
| Reply rows (H C) | 139 Khan sahab · Splendor / Chain set; 138 Iyer ji · Activa / Battery; 137 Fernandes · Pulsar / Clutch wire | same |
| Pending money | ₹9,300 · 4 jobs; 134 Reddy ji · i20 ₹2,800; 130 Kapoor ji · City ₹3,100; 127 Das ji · Alto ₹1,900; 125 Joshi ji · Dio ₹1,500 | same ("· 4 job") |
| Team today | R Raju 2 open, 0 done today; S Salim 3 open, 1 done today; D Deepak 2 open, 1 done today | 2 खुले / 0 आज पूरे etc. |
| Board subtitle count | 8 open | 8 खुले |
| Board New (2) | 142 Verma ji · Activa — Self start nahi ho raha — R Raju — Tomorrow — [Just made][Repeat]; 141 Sharma ji · Swift — Brake se awaaz aa rahi hai — R Raju — Tomorrow | Self start नहीं हो रहा; Brake से आवाज़ आ रही है; कल |
| Board In progress (3) | 140 Sharma ji · WagonR — AC thanda nahi kar raha · gas refill karni hai — S Salim — Today; 136 Patel ji · Innova — Service aur oil change — R Raju — Nov 27 (red) — [Late]; 135 Mehta ji · Jupiter — Headlight nahi jal rahi — S Salim — Tue | AC ठंडा नहीं कर रहा · gas refill करनी है; Service और oil change; Headlight नहीं जल रही; आज / 27 नवं / मंगल |
| Board Waiting for parts (3) | 139 Khan sahab · Splendor — Chain set · estimate ₹1,800 — D Deepak — Nov 26 (red) — [Late]; 138 Iyer ji · Activa — Battery badalni hai — S Salim — Mon; 137 Fernandes · Pulsar — Clutch wire toot gaya — D Deepak — Mon | Chain set · खर्चा ₹1,800; Battery बदलनी है; Clutch wire टूट गया; 26 नवं / सोम |
| Board Completed today (2) | 134 Reddy ji · i20 — Total ₹2,800 — S Salim — Today — [Awaiting OK][Pending]; 133 Singh ji · Bolero — Total ₹6,500 — D Deepak — Today — [Awaiting OK][Paid] | कुल ₹2,800 / कुल ₹6,500; आज |
| Heard sentence (B) | “Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai.” | “नया job, Verma ji की Activa, self start नहीं हो रहा, Raju को दो, कल तक देनी है।” |
| Reply line (B) | Verma ji’s new job is made, number 142. | Verma ji का नया job बन गया, नंबर 142। |
| Reply fields (B) | Vehicle: Verma ji · Activa; Complaint: self start nahi ho raha; With: Raju; Due: Sun, Nov 29 | गाड़ी: Verma ji · Activa; शिकायत: self start नहीं हो रहा; किसके पास: Raju; कब तक: रवि, 29 नवं |
| Late filter counts | Open 7, New 1, In progress 3, Waiting for parts 3, Late 2, Completed today 2 | same numbers |
| Late rows | 139 · Khan sahab · Splendor / UP 16 BT 0907 · Chain set · estimate ₹1,800 · D Deepak · Nov 26 · [Waiting for parts][Late]; 136 · Patel ji · Innova / DL 1C AA 4410 · Service aur oil change · R Raju · Nov 27 · [In progress][Late] | Chain set · खर्चा ₹1,800; Service और oil change; 26 नवं / 27 नवं |
| Heard sentence (L) | “Kitne job late hain?” | “कितने job late हैं?” |
| Reply (L) | Late · 2; 2 jobs are late.; 139 Khan sahab · Splendor / Deepak · due Nov 26; 136 Patel ji · Innova / Raju · due Nov 27 | 2 job late हैं।; Deepak · 26 नवं तक; Raju · 27 नवं तक |
| Hisaab period | Nov 1 – 28, 2026; options November 2026, October 2026 | 1 – 28 नवंबर 2026; नवंबर 2026, अक्टूबर 2026 |
| Hisaab tiles | ₹1,42,600 (58 jobs · ₹2,459 per job · Oct ₹1,61,300); ₹48,900; ₹93,700; ₹9,300 (4 jobs, any month) | same numbers |
| Chart | Jun ₹1,28,000 / ₹41,000; Jul ₹1,46,500 / ₹47,200; Aug ₹1,39,800 / ₹45,100; Sep ₹1,55,200 / ₹50,300; Oct ₹1,61,300 / ₹52,600; Nov ₹1,42,600 / ₹48,900 | same, month labels in HI |
| Work by type | Service 18 jobs ₹41,400; Brakes 12 jobs ₹26,800; Clutch 7 jobs ₹24,500; Battery 6 jobs ₹22,100; Other work 15 jobs ₹27,800 | type names stay Latin (Service, Brakes, Clutch, Battery); दूसरे काम; "18 job" |
| Jobs by technician | Raju 22 jobs ₹54,300; Salim 19 jobs ₹46,900; Deepak 17 jobs ₹41,400 | "22 job" etc. |

Customer, technician and vehicle names are NOT transliterated in the HI artboards (Latin in both); spoken sentences and complaints ARE shown in Devanagari-mixed script in HI and Romanised in EN.

---

## 6. Data shown

Formats common to all screens
- Rupees: "₹" + Indian grouping, no decimals, no space: ₹350, ₹2,800, ₹1,42,600.
- Separator between entity parts: " · " (space, middle dot U+00B7, space). Job number then a space, then "Customer · Vehicle".
- Clock time: 24-hour "HH:MM" (14:40, 11:20), same in HI.
- Day with weekday: EN "Sat, Nov 28" / HI "शनि, 28 नवंबर" (page subtitle: HI uses the LONG month). Reply due: EN "Sun, Nov 29" / HI "रवि, 29 नवं" (SHORT month).
- Due day on cards/tables: relative when near — "Today" / "Tomorrow" (आज / कल); a weekday short name for the coming days ("Mon", "Tue" / सोम, मंगल); otherwise "Nov 26" / "26 नवं". Past dates are red `#c22f48` weight 500 and the job also carries the Late badge.
- Counts: EN pluralises ("1 new job", "2 jobs", "18 jobs", "4 jobs"); HI never pluralises "job" ("4 job"). Only plural EN forms are drawn except "1 new job" in the API line.
- Quoted speech is wrapped in curly quotes “ ”.
- Numbers use `font-variant-numeric: tabular-nums` only where the style says so (tile values, Late-table job number, InlineBar amounts).

Home / Cost
- Subtitle: shop name · today's date (shop's local day, IST).
- Today line: one server-composed sentence in the UI language (backend `summary.today.line.{en,hi}`): jobs completed today, updates today, new jobs today.
- Tiles: Open = jobs not completed (7); Late = open jobs whose due day is before today (2); Waiting for parts = open jobs whose latest state is waiting for parts (3); Awaiting OK = completed jobs the manager has not confirmed (2). Backend: `summary.counts.{open,overdue,waiting_parts,to_confirm}`.
- Awaiting your OK table: one row per `summary.to_confirm` job. Columns: selection checkbox (drawn ticked on both), job number, "customer · vehicle", who completed it (avatar initial + name), completion time HH:MM (today), bill total (right aligned), payment state badge (Pending / Paid), per-row OK. Order as drawn: newest job number first (134, 133) although completion times ascend (14:40, 16:15), so the order is by job number descending, not by time. "OK all (n)": n = 2 = number of ticked rows = all rows.
- Cost requests: pending cost-request updates across jobs. Each: job number (muted), customer · vehicle, requester and time of the update, the technician's sentence verbatim in quotes, the estimate amount, No / OK. One drawn.
- Pending money: total of all jobs with payment pending (any month) + job count, then the jobs: number, customer · vehicle, amount. Order as drawn: job number descending (134, 130, 127, 125) = newest first. Job 134 is both awaiting OK and payment-pending.
- Team today: each technician: avatar initial, name, open jobs now, jobs completed today. Order drawn: Raju (2 open), Salim (3), Deepak (2): not sorted by open count (backend doc says "by open jobs") — see open questions. Sum of open = 7 = Open tile.
- Voice reply (count answer): the heard sentence, heading "{tile label} · {n}", one answer sentence, then each job as a row: "{no} {customer} · {vehicle}" + one sub line (for waiting-for-parts: the part awaited — "Chain set", "Battery", "Clutch wire"; for late: "{technician} · due {date}"). Job number descending.

Board
- Subtitle count = open jobs (8 after the new job; New 2 + In progress 3 + Waiting for parts 3).
- Columns: New, In progress, Waiting for parts, Completed today; header shows the column count. Open columns hold every open job in that state; the fourth holds only jobs completed today. Cards in each column: job number descending.
- Card: number; customer · vehicle; one line = complaint, or the latest update (e.g. "Chain set · estimate ₹1,800", EN "estimate" / HI "खर्चा"), or "Total ₹{bill}" for a completed job; assignee (avatar + name); due day (for completed-today cards "Today" = the completion day); badges: Just made (the job this session just created), Repeat (returning customer/vehicle), Late (due day passed), Awaiting OK (completed, unconfirmed), Pending / Paid (payment state of a completed job).
- Voice reply (created job): heard sentence; heading "Job {no} made"; sentence "{customer}’s new job is made, number {no}."; fields Vehicle ("customer · vehicle"), Complaint (as spoken, lower-case start), With (assignee), Due (weekday, date — "kal tak" resolved to Sun, Nov 29); Undo / OK.

Late
- Filter pills with live counts: Open (all not completed), New, In progress, Waiting for parts, Late, Completed today. Counts drawn 7 / 1 / 3 / 3 / 2 / 2 (this artboard shows the state before job 142 existed; the board artboard shows after).
- Rows: the late jobs, ordered as drawn by due date ascending, most overdue first (139 due Nov 26, then 136 due Nov 27) — equivalently job number descending; both fit. Columns: number; customer · vehicle with the plate on a second line ("UP 16 BT 0907": plate formatted with spaces); complaint or latest update; assignee; due day (red); status badges = the job's status badge (Waiting for parts / In progress) followed by Late.
- Voice reply rows carry "{technician} · due {date}".

Hisaab
- Subtitle: shop · the period covered: first of the month to today for the current month ("Nov 1 – 28, 2026", en dash with spaces; HI "1 – 28 नवंबर 2026"). For a past month presumably the whole month (not drawn).
- Month select: months newest first, "MMMM YYYY".
- Earned this month: sum of bills of jobs completed in the month; sub: job count · average per job (rounded: 142600 / 58 = 2459) · previous month short name + its earned total. Backend `hisaab.earned.{value,jobs,average,last_month}`.
- Spent on parts: `hisaab.spent.value`. Kept = earned − spent (`spent.kept`). Pending money: all pending, any month (`pending.{value,jobs}`).
- Month by month: last six months oldest first (`hisaab.months[]`), two bars each (earned teal, spent orange) with the rupee value above each bar. Bar height = round(value / max earned of the six × 180) px on one shared scale (180 px = tallest bar; 143, 163, 156, 173, 180, 159 and 46, 53, 50, 56, 59, 55), inside a 220 px box, bars bottom-aligned.
- Work by type: top four types by money then "Other work" last regardless of size (`hisaab.work_types[]`); bar width = round(value / largest value in the table × 100)% (100, 65, 59, 53, 67).
- Jobs by technician: technicians by money descending (`hisaab.people.rows`, kind "technicians"); width = round(value / max × 100)% (100, 86, 76). Name is plain text (no avatar) here.
- Ask panel: three canned questions (chips) and the composer.

---

## 7. Interactions and states

Navigation (prototype hrefs; HI files link to the `hi-` twins)

| Control | Screen | Goes to / does |
|---|---|---|
| NavPill Home | all | manager home |
| NavPill Job cards | all | `web-meena-board` (Job cards opens in BOARD view) |
| NavPill Hisaab | all | Hisaab |
| NavPill Ask (`<button>`, no href) | all | undefined here; the web Ask page exists as `web-imran-ask` |
| LanguageToggle | all | `aria-pressed` toggles; switches the whole UI language (EN artboard: EN pressed; HI artboard: हिं pressed) |
| AccountPill (`<button>`) | all | opens the account menu (`web-imran-menu` artboard: language, logout) |
| "All job cards" | H C | Job cards (board) |
| Tile Open | H C | Job cards (board) |
| Tile Late | H C | Job cards table filtered Late (`web-meena-late`) |
| Tile Waiting for parts | H C | Job cards (board) |
| Tile Awaiting OK (`<div>`) | H C | not a link (the list is the card right below) |
| Cost request "No" | H | opens the reason menu = the cost artboard state |
| Segmented "Table" | B | table view (prototype lands on the Late-filtered table) |
| Segmented "Board" | L | board view |
| FilterPill Late (`<a>`, active) | L | self |
| Other FilterPills (`<button>`) | L | switch the table filter (targets not drawn) |
| Tile Pending money | S | manager home (where the Pending money card is) |

Actions (buttons without href; behaviour implied by the copy and by the live API)
- Row "OK" (H C): confirm that one job (`POST /api/jobs/:id/confirm`); the row leaves the list and the Awaiting OK count drops. "After the OK only you can change the job."
- "OK all (n)" (H C): confirm the ticked jobs. Checkboxes are drawn all ticked; n follows the ticked count. (Backend today has confirm-one and confirm-everything; see open questions for a partial selection.)
- Cost request "OK": approve (`POST /api/updates/:id/decision {decision:"approved"}`).
- Cost request "No": opens ReasonMenu; choosing an item sends `sent_back` with that reason (backend reasons `customer_refused`, `wrong_amount`, `not_needed`). The menu has `role="menu"` with `role="menuitem"` buttons; while it is open the "No" button carries the focus ring. Dismissal (Escape / outside click) is not drawn. "The work does not stop either way."
- Voice panel: MicButton starts/stops listening; ComposerField + Send submit a typed sentence (Enter presumably sends); keyboard hints: Space = speak / stop, "/" = focus the text field, Ctrl Z = undo the last saved thing. Replies are shown, not spoken, on the wide layout ("Silent here", with the longer explanation as a native `title` tooltip).
- ReplyJobRow (button + chevron): opens that job.
- Reply "Undo" (B): undo the just-created job (`POST /api/undo`); "OK": acknowledge/dismiss the reply (primary).
- SearchField (B): filters by customer name, plate or job number.
- MonthPicker (S): changes the month (`GET /api/hisaab?month=YYYY-MM`).
- SuggestionChip (S): asks that question (opens/sends to Ask).
- Checkbox: native, `accent-color: #0f766e`.

States drawn across the five artboards
- NavPill: active / inactive.
- LanguageToggle button: pressed / not pressed.
- SecondaryButton h32: rest / keyboard-focused (outline 2px solid `#0f766e`, offset 2px).
- Cost request row: resting (H) / reason menu open (C).
- SegmentedControl: Board selected (B) / Table selected (L).
- FilterPill: active (Late) / inactive.
- BoardCard: normal / just made.
- VoicePanel reply: count answer in info tone (H C) / count answer in danger tone (L) / job created in success tone with Undo + OK (B). MicButton idle only.
- Due date: normal / overdue (red, weight 500).
- Not drawn anywhere here: hover, pressed, disabled, loading, error, empty lists (no awaiting-OK jobs, no cost requests, no pending money, empty board column, no late jobs), unchecked checkbox, partial selection, voice listening/thinking/error, Hisaab with no data, toast after OK.

Helmet CSS (identical in all five):
```
body{margin:0} a{color:#0c615a}a:hover{color:#0a4f49} textarea::placeholder,input::placeholder{color:#707070} .dk::placeholder{color:#a6a6a6}
```
- Every `<a>` on these screens sets an inline `color` (or `color: inherit`), so the link and link-hover colours never show here; they apply only to un-styled links.
- Placeholder on light inputs `#707070` (ink-subtle); on dark-panel inputs (class `dk`) `#a6a6a6` (on-shell-muted).
- No `:focus`, `:hover` or transition rules exist; inputs have `border: 0` and no outline override.

Artboard script: only the colour maths in `renderVals()` (table at the top). No state, no handlers, no timers.

---

## 8. EN vs HI

`skeleton-diff` for all five artboards reports exactly one structural/style difference: the two LanguageToggle buttons swap styles and `aria-pressed` (EN: "EN" pressed; HI: "हिं" pressed). Everything else is text only: same tags, same style strings, same widths and font sizes, same order (the toggle order "हिं", "EN" does not change).

Text-level points an engineer must reproduce
- `<html lang="hi">` on the HI files.
- Mixed-script Hindi keeps English words in Latin: "Job card", "सारे job card", "Parts का wait", "OK बाक़ी", "आज Complete", "आज की team", "Customer ने मना किया", "Amount ग़लत है", "शिकायत या नया update", "नाम, plate या नंबर खोजें", "बड़ी screen पर…". Unchanged in HI: Home, Late, No., Status, Table, Board, Technician, OK, EN, KaamKosh, Space, /, Ctrl Z, and the work-type names.
- HI drops "by" in the cost byline ("· Deepak, 11:20") and puts "तक" after the date ("Deepak · 26 नवं तक").
- HI date order is day then month ("28 नवंबर", "27 नवं", "1 – 28 नवंबर 2026").
- "estimate ₹1,800" becomes "खर्चा ₹1,800" inside the latest-update line.
- Feminine verb for the manager: "…सिर्फ़ आप बदल सकती हैं।" (Meena); the assistant speaks in masculine first person ("गिनता हूँ").
- Canvas frame heights: home/cost 1194 (EN) vs 1196 (HI); hisaab 1140 vs 1146; board/late 900 both. Layout is otherwise unchanged; longer HI strings wrap by the same flex rules.

---

## 9. Responsive notes

- Root is fluid: `min-height: 100vh`, no max-width anywhere. On wider windows the sheet simply grows; MainColumn takes almost all extra width (`flex: 999 1 560px` against the side column's `flex: 1 1 352px`), so the side column stays about 352 px.
- Columns wrap (`flex-wrap: wrap`) when the sheet's content width is below 560 + 16 + 352 = 928 px, i.e. a viewport under about 1000 px (928 + 48 sheet padding + 24 sheet margin). Then the `<aside>` drops below MainColumn and both stretch to full width.
- Header: `flex-wrap: wrap; gap: 12px 20px; min-height: 64px`. The nav has `flex: 1` and wraps its own pills (`flex-wrap: wrap; gap: 4px`); if space runs out the right-hand group wraps to a second row (row gap 12 px). Header height is therefore a minimum, not fixed.
- PageHead: title block `flex: 1; min-width: 240px`; actions wrap under the title when they do not fit (row gap 12 px, bottom aligned by `align-items: flex-end`).
- StatGroup: tiles `flex: 1 1 180px; min-width: 0` with 1 px dashed dividers as separate flex items. Four fit on one row while the group is at least about 725 px wide; narrower, tiles wrap and a divider can land at the end or start of a row (no horizontal rule between wrapped rows is defined).
- Tables: each sits in a frame with `overflow-x: auto` and has a `min-width` (760 Awaiting OK, 900 Late, 420 Hisaab tables); below that the frame scrolls horizontally, the page does not. `<th>` are `white-space: nowrap`; `<td>` text may wrap.
- CostRequestRow wraps (`flex-wrap: wrap; gap: 12px 16px`); its text block is `flex: 1 1 320px; min-width: 0`.
- Board: columns `flex: 1 1 200px; min-width: 0` with 12 px gaps: four across while MainColumn is at least 836 px, then 3 / 2 / 1 per row. About 241 px each at 1440.
- Late FilterBar and FilterPills wrap; pills are `white-space: nowrap`.
- Hisaab PairRow: two cells `flex: 1 1 360px`: side by side while MainColumn is at least 736 px, else stacked. BarChart month groups are `flex: 1; min-width: 0` with fixed 28 px bars and `white-space: nowrap` value labels, so labels can collide when a group gets narrower than about two labels (no rule drawn for that).
- Cards carry `min-width: 0` so they shrink inside the flex columns.
- SearchField has `min-width: 220px`; ComposerField is `flex: 1; min-width: 0`.
- These are the DESKTOP designs only; phones and tablets get the 390 px mobile artboards (`meena-home`, `meena-overdue`, `meena-job137`, `meena-hisaab`), so the wrap behaviour above matters only for narrow desktop windows.

---

## 10. Open questions

1. Route for the manager home: the nav says "Home"; the current app has `/summary`. Keep `/summary` or add `/home`? And which page does a manager land on after login on the web (Home is first in the nav)?
2. Nav "Job cards" opens the BOARD; the board's "Table" tab prototype-links to the Late-filtered table. What is the default table filter when "Table" is clicked from the board (Open?), and is the view (table/board) remembered per user?
3. Search field appears on the board header but not on the table (late) header. Intentional, or should the table view have it too? The FilterBar uses `justify-content: space-between` with nothing on the right, which suggests a missing right-hand control.
4. The "Board" tab uses the bar-chart icon (same glyph as the Hisaab nav item) rather than a columns/kanban icon. Reproduced as drawn; confirm.
5. The "Silent here" note uses a speaker-with-waves icon (`volume-2`), not a muted speaker. Reproduced as drawn; confirm.
6. Tone mismatch: "Waiting for parts" is warning (amber) on the tile, badge and board swatch but the voice reply circle for the same count is info (indigo). Is the reply-circle tone per reply kind (count = info, late = danger, created = success) rather than per status?
7. Nav "Ask" is a button with no target for Meena, while Hisaab has an Ask panel in the side column. Does "Ask" route to the Ask page (`web-imran-ask` layout) for a manager?
8. "OK all (n)" with checkboxes: can the manager untick rows so the button confirms only a subset? There is no select-all box and the backend exposes only confirm-one and confirm-all. What does the label read with 0 or 1 ticked, and is the button disabled at 0?
9. Awaiting-OK row order: drawn 134 (14:40) above 133 (16:15) — job number descending, not completion time. Confirm the sort key.
10. Team today order: drawn Raju, Salim, Deepak with open counts 2, 3, 2; the backend documents "by open jobs". Which order wins? Also the Late artboard still shows Raju with 2 open, i.e. before job 142.
11. Manager home needs data the manager summary type does not obviously carry: the list of PENDING COST REQUESTS (update id, job, requester, time, sentence, estimate) and the PENDING MONEY list (the manager summary has no money fields; Hisaab has only the total and count). New endpoint fields or extra calls?
12. "Completed" column shows only HH:MM. What is shown for a job completed on an earlier day that is still awaiting OK?
13. Board data: what defines "Just made" (created in this session? last N minutes? until the reply is dismissed with OK?), and "Repeat" (returning customer or returning vehicle)? Does the highlight clear on "OK"?
14. Board cards and Pending-money rows are not links in the artboard. Should they open the job (the web job page / side panel) on click? Drag-and-drop between columns is not drawn; assumed absent (status changes come from voice).
15. The fourth board column is "Completed today" only: older completed jobs (awaiting OK or not) are not reachable from the board. Is there an "all / completed" filter for the table view beyond the six pills?
16. Transcripts and complaints are Romanised in EN and Devanagari-mixed in HI, while customer and technician names stay Latin in HI. Does the API return both scripts for sentences (and should `name_hi` be ignored on the web), or is the EN rendering a transliteration done client-side?
17. Cost reason labels differ from the shared backend strings (design: "Customer said no" / "Amount is wrong" / "Customer ने मना किया" / "Amount ग़लत है"; `shared/strings.ts` REASONS: "Customer refused" / "Wrong amount" / "ग्राहक ने मना किया" / "रकम गलत है"). Follow the design copy for the menu? Dismissing the menu (Escape, outside click, focus return) is not drawn.
18. No hover, pressed, disabled, loading or error states are drawn for any control; no focus style for inputs/selects; no empty states (no jobs awaiting OK, no cost requests, no pending money, empty board column, zero late jobs, a month with no Hisaab data). Proposed defaults: Tessera `surface-hover #f0f0f0` for secondary/menu hover, the teal 2 px focus ring everywhere; empty states need copy.
19. What does the voice panel show before any sentence is said on this page (no ReplyCard at all, as in the Hisaab Ask panel, or a hint)? Does a reply persist when navigating between Home / Job cards? (`web-voice-states` likely answers the first part.)
20. Hisaab: the subtitle range for a past month (whole month?), how many months the picker lists, and whether "Earned this month" / "This month" labels change when a past month is selected. Chart value labels could overlap at narrow widths; no rule is given.
21. Hisaab "Money" header is left aligned while amounts are right aligned inside a 72 px slot; `₹1,42,600`-size amounts in that column would be tight at 72 px. Reproduced as drawn.
22. Box-sizing: several elements rely on content-box (table of outer sizes at the top). Confirm the implementation should match the rendered outer sizes (30 px tile chips, 38 px reply circles, 24 px kbd, 42 px month picker, 278 px menu, about 49 px table rows) rather than the nominal numbers.
23. `<b>` job numbers in the Awaiting-OK table ask for weight 700, which is not loaded (400/500/600 only); they render at 600. Use 600 explicitly.
24. On the highlighted "Just made" card the assignee avatar (`#ecf4f3`) is the same colour as the card fill and disappears as a disc. Reproduce as drawn or give the avatar a border/white fill there?
