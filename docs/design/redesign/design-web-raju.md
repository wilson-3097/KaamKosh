# Design spec: the "web-raju" artboards (web, technicians)

Source: `<repo>/canvas/{en,hi}-web-raju-jobs.dc.html`, `…-web-raju-job141.dc.html`, `…-web-salim-history.dc.html`, `…-web-raju-mywork.dc.html`, `…-web-passport.dc.html`.
Canvas row title (canvas.json annotation): "Web · Raju and Salim, technicians". Canvas "today" is **Sat, Nov 28, 2026**.

Conventions used in this document

- Every style string in a code block is copied verbatim from the artboard with the `{{holes}}` already resolved to the shipped teal. Hole → literal: `{{primary}}` = `#0f766e`, `{{primarySoft}}` = `#ecf4f3`, `{{primaryLine}}` = `#c3dddb`, `{{primaryText}}` = `#0c615a`, `{{primaryTint}}` = `#cfe4e2` (passport hero only), `{{primaryShadow}}` = `inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)`.
- Tessera token names are given in brackets after a literal, e.g. `#5c5c5c` [ink-muted]. The teal values replace Tessera's violet `primary*` tokens (same roles: primary, primary-soft, primary-text; `primaryLine` and `primaryTint` have no Tessera token).
- **The artboards have no CSS reset.** Only `body{margin:0}` is set. So every element without an explicit `box-sizing` is `content-box`, text without an explicit `line-height` is `line-height: normal`, and `<button>`/`<input>` keep UA defaults except where the inline style overrides them. Tailwind 4 preflight (`*{box-sizing:border-box}`, `html{line-height:1.5}`) changes pixels. See "Box-model traps" in section 3.

Token cheat-sheet for the literals that occur on these five screens

| Literal | Tessera token |
|---|---|
| `#101010` | shell |
| `#181818` | shell-raised |
| `#222222` | shell-overlay |
| `#303030` | shell-high |
| `#2a2a2a` | shell-line |
| `#ffffff` | surface / on-shell / on-primary |
| `#a6a6a6` | on-shell-muted |
| `#f5f5fc` | surface-page |
| `#f7f7f7` | surface-subtle |
| `#ebebeb` | line |
| `#8f8f8f` | line-strong |
| `#141414` | ink |
| `#5c5c5c` | ink-muted |
| `#707070` | ink-subtle |
| `#1d1a39` | ink-display |
| `#edfac5` / `#d5e5a3` / `#3b5b00` | success-soft / success-line / success-text |
| `#fdf1ca` / `#ebd9a0` / `#8f5200` | warning-soft / warning-line / warning-text |
| `#e8e8fb` / `#d2d6f5` / `#1f149e` | info-soft / info-line / info-text |
| `#fff1f0` / `#f9d0d0` / `#c22f48` | danger-soft / danger-line / danger-text |
| `#1e1d4a` / `#33317a` / `#b9b7ff` | info-soft / info-line / info-text, **dark theme values** (used on the dark voice panel) |
| `#d4d4d4` | no token (lock icon stroke on the dark reply card) |
| `0 1px 2px rgba(16,16,16,0.05)` | shadow-xs |
| `0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)` | shadow-md |
| radius `6px` / `8px` / `12px` / `16px` / `24px` / `999px` | radius-sm / radius-md / radius-lg / radius-xl / radius-2xl / radius-full |
| `min-height: 64px` header | nav-height |
| th `height: 36px` | table-head |
| 24px/32px/600 | title-lg (the artboard omits title-lg's `letter-spacing: -0.01em`) |
| 16px/500 | title-sm (the artboard omits its 24px line-height) |
| 72px/68px `-0.02em` Instrument Serif | display-xl |

Fonts (every artboard `<helmet>`): `https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap`. Root font stack: `Inter, 'Noto Sans Devanagari', system-ui, sans-serif`.

Global CSS in every artboard `<helmet><style>` (verbatim):

```css
body{margin:0}
a{color:#0c615a}a:hover{color:#0a4f49}
textarea::placeholder,input::placeholder{color:#707070}
.dk::placeholder{color:#a6a6a6}
```

---

## 1. Screens

| # | Files | canvas.json title | Frame (w x h) | Persona | interactive |
|---|---|---|---|---|---|
| 1 | `en-web-raju-jobs.dc.html`, `hi-web-raju-jobs.dc.html` | "Web · Job cards table (P0)" (hi: + " · हिं") | 1440 x 900 (both) | Raju, technician at Meena Service Centre | yes |
| 2 | `en-web-raju-job141.dc.html`, `hi-web-raju-job141.dc.html` | "Web · Job 141, timeline and money (P0, P1.2, P1.3, P1.6)" | EN 1440 x 1253, HI 1440 x 1261 | Raju, technician | yes |
| 3 | `en-web-salim-history.dc.html`, `hi-web-salim-history.dc.html` | "Web · Vehicle history answer, Salim (P0)" | 1440 x 900 (both) | Salim, technician (same shop) | yes |
| 4 | `en-web-raju-mywork.dc.html`, `hi-web-raju-mywork.dc.html` | "Web · My work (P1.8)" | 1440 x 900 (both) | Raju, technician | yes |
| 5 | `en-web-passport.dc.html`, `hi-web-passport.dc.html` | "Web · Public work page (P1.8, last)" | 1440 x 900 (both) | Signed out (anyone with the link); the subject is Raju | no (`is_interactive` absent) |

All five are `expand: "fill"`: **fluid pages**, not fixed columns. The root is `min-height: 100vh`; nothing is pinned or fixed; the whole document scrolls with the window (job 141 is 1253 px tall at 1440 wide, so the page scrolls; the voice panel is NOT sticky in the artboard). The only inner scroll areas are the table frames (`overflow-x: auto`, horizontal only).

### 1.1 web-raju-jobs: "Job cards" table
- What: the shop's job cards as a table for a technician in a team shop. Tabs row (Open selected, count 7), search field, 7 rows, and on the right the voice panel in its **idle** state plus a "With you" card (jobs assigned to the signed-in user).
- State drawn: tab = Open; search empty; no row highlighted; voice panel idle (no reply card, no context strip); header action area (right of the H1) is an **empty** flex container (other personas put Export etc. there; a technician has none).
- Proposed route: `/jobs` (wide layout). State: `tab=open` (default; keep in the URL as `?tab=` so reload keeps it), `q=""`.

### 1.2 web-raju-job141: job page with timeline and money
- What: a full page for one job card (number 141): back link, title with badges, Previous/Next, a 4-tile stat strip (With, Due, Total, Payment), the complaint card, the Updates timeline (5 updates incl. a cost request with the manager's OK, a corrected amount, a removed update, a payment note, the manager's confirmation). Right column: the voice panel **scoped to this job** (context strip "Job 141 · Sharma ji · Swift · no name needed") showing a **"Job closed" reply card** (lock icon), then Money card, Confirmed card, Earlier visits card.
- State drawn: job completed + confirmed (locked for technicians) + repeat customer; "Show removed" has been used or removed updates are shown by default (the removed update IS visible, struck through; see open questions); the voice panel has just answered a refused edit with reply "This job is closed. Ask the manager. You can still note a payment."
- Proposed route: `/jobs/:id` rendered as a **full page** on web (the current app renders the job as a right-hand panel of the list on wide screens; the new design replaces that with a page that has a back link "Job cards" and Previous/Next). The nav pill "Job cards" stays active on this page.

### 1.3 web-salim-history: vehicle history answer
- What: the same Job cards table as 1.1, signed in as Salim, after he asked by voice "Sharma ji ki Swift mein pehle kya hua tha?". The voice panel shows an **answer reply card** (heard sentence, history icon, title "Sharma ji · Swift · 141", one-line answer, buttons "Open job 141" and "OK"). The matching table row (141) is **highlighted** with the primary-soft background. Below the voice panel a card "Earlier visits · Swift" with a 3-column table.
- Proposed route: `/jobs` + voice state `reply = answer(history)`; transient UI state (not a route): `highlightJobId = 141`, `historyCard = {vehicle, rows}` shown until the reply is dismissed with OK.

### 1.4 web-raju-mywork: "My work"
- What: Raju's completed jobs with their stamps. 3-tile stat strip (Jobs completed 38, Employer attested 31, Self recorded 7) with icon tiles and helper lines, tabs (All 38 selected / Employer attested 31 / Self recorded 7), a 5-column table of 6 rows. Right column: "Public work page" card (link field, Copy link, Open page) and "Yours, not the shop's" card. **No voice panel on this screen.**
- Proposed route: `/my-work`. State: `tab=all` (default).

### 1.5 web-passport: public work page
- What: the public, signed-out page behind the link from My work. No app shell (light page background `#f5f5fc`), a small brand row, a large teal-tint hero (name in serif display, trade · shop, "31 jobs confirmed by the employer"), a 3-tile stat strip, two cards side by side ("Work by type" table with bars, "Recent work" table), and a centred privacy footnote.
- Proposed route: `/p/:token` (existing public route; the artboard draws the link as `…/w/r7Qx2mPa9`, see open questions). No session, no nav, no language toggle drawn.

---

## 2. Layout regions

### 2.1 WebShell (screens 1 to 4)

```
root (dark page)
├─ header (shell bar)
│   ├─ brand (mark + "KaamKosh")
│   ├─ nav[aria-label=Main] (pills; flex: 1)
│   └─ right cluster (language toggle + account button)
└─ main (white sheet)
    ├─ page head (title block + actions)
    └─ two-column wrap
        ├─ main column
        └─ aside
```

Root:
```
min-height: 100vh; box-sizing: border-box; background: #101010; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; display: flex; flex-direction: column; position: relative
```
Header (`<header>`):
```
display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; min-height: 64px; padding: 8px 20px; box-sizing: border-box
```
Brand wrapper (`<div>`): `display: flex; align-items: center; gap: 10px`

Nav (`<nav aria-label="Main">`): `display: flex; flex-wrap: wrap; gap: 4px; flex: 1`

Right cluster (`<div>`): `display: flex; align-items: center; gap: 12px`

Sheet (`<main>`):
```
flex: 1; margin: 0 12px 12px; background: #ffffff; border-radius: 16px; padding: 24px; display: flex; flex-direction: column; gap: 20px
```
Page head (`<div>`): `display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 24px`
- Title block (`<div>`): `flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 4px`
- Actions (`<div>`): `display: flex; flex-wrap: wrap; align-items: center; gap: 8px` (present and **empty** on jobs, salim-history, mywork; holds Previous + Next on job141)

Two-column wrap (`<div>`): `display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start`
- Main column (`<div>`): `flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 16px`
- Aside (`<aside>`): `flex: 1 1 352px; min-width: 0; display: flex; flex-direction: column; gap: 16px`

At 1440: sheet outer width 1416, content 1368; aside ≈ 352.4 px, main column ≈ 999.6 px (the 999:1 grow ratio gives nearly all free space to the main column).

### 2.2 Per-screen region trees

**web-raju-jobs / web-salim-history**
```
main
├─ page head: H1 "Job cards" + subline "Meena Service Centre · Sat, Nov 28" | (empty actions)
└─ two-column wrap
    ├─ main column
    │   ├─ toolbar row: Tabs (6) | SearchField
    │   └─ TableFrame > table (min-width: 900px), 6 columns
    └─ aside
        ├─ VoicePanel   (jobs: idle · salim: reply card "answer")
        └─ jobs:  Card "With you" (padding 20, gap 8)
           salim: Card "Earlier visits · Swift" (padding 16, gap 14) > TableFrame > table (min-width: 300px)
```
Toolbar row (`<div>`): `display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px`
Tabs container (`<div>`): `display: flex; flex-wrap: wrap; gap: 4px`

**web-raju-job141**
```
main
├─ page head
│   ├─ title block
│   │   ├─ inner column (gap 6): BackLink "Job cards" ; title row: H1 "141 Sharma ji · Swift" + 3 badges
│   │   └─ subline "DL 3C AB 1234 · 3rd visit"
│   └─ actions: Button secondary "Previous", Button secondary "Next"
└─ two-column wrap
    ├─ main column
    │   ├─ StatStrip (4 tiles: With, Due, Total, Payment)
    │   ├─ Card complaint (padding 16, gap 14)
    │   └─ Card "Updates" (padding 20, gap 14): CardHeader (+ ghost button "Show removed") + 5 TimelineItems
    └─ aside
        ├─ VoicePanel (context strip + reply card "Job closed")
        ├─ Card "Money" (padding 20, gap 4): 4 KeyValueRows
        ├─ Card "Confirmed" (padding 20, gap 10)
        └─ Card "Earlier visits" (padding 20, gap 6): 2 VisitRows
```
Title-block inner column (`<div>`): `display: flex; flex-direction: column; gap: 6px`
Title row (`<div>`): `display: flex; flex-wrap: wrap; align-items: center; gap: 10px`

**web-raju-mywork**
```
main
├─ page head: H1 "My work" + subline "Your completed jobs with their stamps" | (empty actions)
└─ two-column wrap
    ├─ main column
    │   ├─ StatStrip (3 tiles with icon tiles and helper lines)
    │   ├─ Tabs (3)        (container: display: flex; flex-wrap: wrap; gap: 4px — no toolbar row, no search)
    │   └─ TableFrame > table (min-width: 640px), 5 columns
    └─ aside
        ├─ Card "Public work page" (padding 20, gap 14)
        └─ Card "Yours, not the shop’s" (padding 20, gap 14)
```

**web-passport** (no WebShell)
```
root (light page, padding 32px 24px)
└─ container (max-width 1080, centred, column, gap 20)
    ├─ brand row (small mark + "KaamKosh" + "· Work record")
    ├─ hero section (teal tint, radius 24, padding 48): name block | attest line
    ├─ StatStrip (3 tiles, label + value only)
    ├─ two-card wrap
    │   ├─ col A (flex 1 1 320px): Card "Work by type" > TableFrame > table (min-width: 420px)
    │   └─ col B (flex 2 1 480px): Card "Recent work" > TableFrame > table (min-width: 480px)
    └─ footnote <p>
```
Root:
```
min-height: 100vh; box-sizing: border-box; background: #f5f5fc; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; padding: 32px 24px
```
Container: `max-width: 1080px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px`

Brand row: `display: flex; align-items: center; gap: 10px`

Hero (`<section>`):
```
display: flex; flex-wrap: wrap; align-items: flex-end; gap: 24px; padding: 48px; border-radius: 24px; background: #cfe4e2
```
Hero name block (`<div>`): `flex: 1 1 360px; display: flex; flex-direction: column; gap: 10px`

Two-card wrap: `display: flex; flex-wrap: wrap; gap: 16px` — col A `flex: 1 1 320px; min-width: 0`, col B `flex: 2 1 480px; min-width: 0`

Footnote (`<p>`): `margin: 0; text-align: center; font-size: 14px; color: #5c5c5c`

---

## 3. Component inventory

Used-on key: **J** = web-raju-jobs, **D** = web-raju-job141, **H** = web-salim-history, **W** = web-raju-mywork, **P** = web-passport.

### Box-model traps (read before building)
The artboards are `content-box` by default. These elements set a size AND a border/padding WITHOUT `box-sizing: border-box`, so their rendered outer size is larger than the number in the style string. If the app has a global `border-box` reset, either set `box-sizing: content-box` on them or add the difference:

| Element | Style says | Rendered outer size |
|---|---|---|
| `Kbd` | `height: 22px` + 1px border | 24px tall |
| `FieldChip` | `height: 28px` + 1px border | 30px tall |
| `StatIconTile` | `28px x 28px` + 1px border | 30 x 30 |
| `ReplyIconCircle` (voice reply card) | `36px x 36px` + 1px border | 38 x 38 |
| `LinkField` (mywork) | `height: 40px` + 1px border | 42px tall |
| `th` | `height: 36px` + `border-bottom: 1px` | 36 + border |
| `td` | `height: 36px; padding: 6px 16px` + `border-bottom: 1px` | 48 + border (36 content + 12 padding) = Tessera `table-row` 48px |

`<button>` elements are `border-box` by UA default, so `AccountButton` (`height: 48px`, 1px border) is 48px outer. Elements that carry `box-sizing: border-box` explicitly (header, nav pills, tabs, badges, buttons, search field, composer) are exact.

Text without `line-height` uses `normal` (Inter ≈ 1.21; Devanagari glyphs from Noto Sans Devanagari are taller, which is why hi-web-raju-job141 is 8px taller than EN). Do not let a global `line-height: 1.5` leak into these.

### 3.1 BrandMark
- **Shell variant** (J D H W): `<span>` `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #0f766e` containing icon `mic` 18px, stroke `#ffffff`, stroke-width 2. Word: `<span>` `font-size: 15px; font-weight: 600; color: #ffffff` "KaamKosh". Wrapper gap 10px.
- **Passport variant** (P): mark `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: #0f766e`, icon `mic` 16px, `#ffffff`, 2. Word `font-size: 14px; font-weight: 600` (inherits `#141414`). Followed by `<span>` `font-size: 14px; color: #5c5c5c` "· Work record".
- Near-duplicate differences: 32 vs 28 box, 18 vs 16 icon, 15 vs 14 px word, white vs ink word colour.

### 3.2 NavPill (J D H W)
`<a>` with icon 18px (stroke-width 1.75, stroke = text colour) + label.
- Active: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: #181818; border: 1px solid #2a2a2a; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none;`
- Inactive: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: transparent; border: 1px solid transparent; color: #a6a6a6; font-size: 14px; font-weight: 500; text-decoration: none;`
- Technician nav has exactly two items: "Job cards" (icon `list`) and "My work" (icon `shield-check`). Active: Job cards on J, D, H; My work on W.
- Note the inline `color` beats the global `a{color}`/`a:hover{color}` rule, so no hover colour change is drawn for pills.

### 3.3 LanguageToggle (J D H W)
Group `<div role="group" aria-label="Language">`: `display: inline-flex; padding: 3px; border-radius: 999px; border: 1px solid #2a2a2a`. Two `<button type="button">`, order: "हिं" then "EN".
- Selected (`aria-pressed="true"`): `height: 30px; padding: 0 12px; border-radius: 999px; border: 0; background: #222222; color: #ffffff; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer`
- Unselected (`aria-pressed="false"`): `height: 30px; padding: 0 12px; border-radius: 999px; border: 0; background: transparent; color: #a6a6a6; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer`
- EN artboards: "EN" pressed. HI artboards: "हिं" pressed.

### 3.4 AccountButton (J D H W)
`<button type="button">`: `display: inline-flex; align-items: center; gap: 10px; height: 48px; padding: 0 12px 0 6px; border-radius: 999px; background: transparent; border: 1px solid #2a2a2a; text-decoration: none; font-family: inherit; cursor: pointer`
- Avatar 36 (see 3.5).
- Text column `<span>`: `display: flex; flex-direction: column; align-items: flex-start; line-height: 1.2`
  - Name: `font-size: 14px; font-weight: 500; color: #ffffff` ("Raju" / "Salim")
  - Shop line: `display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: #a6a6a6` with icon `car` 12px, `#a6a6a6`, 1.75, then "Meena Service Centre". (The icon is the shop's trade icon; a vehicle workshop draws a car. Other personas draw other icons, e.g. a bolt for the electrician.)
- No chevron, no open menu drawn on these artboards.

### 3.5 Avatar (initial letter on primary-soft)
All: `display: inline-flex; align-items: center; justify-content: center; … flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; … font-weight: 600`. Sizes:
- **36** (AccountButton J D H W; timeline D): `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 17px; font-weight: 600`
- **32** (Confirmed card D): `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 15px; font-weight: 600`
- **28** (table "With" cell J H): `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 13px; font-weight: 600`
- Content: first letter of the person's name, upper case, Latin (same in HI).

### 3.6 PageTitle
- H1 (J H W D): `margin: 0; font-size: 24px; line-height: 32px; font-weight: 600`
- Job-page H1 (D) content: `<span style="color: #5c5c5c">141</span> Sharma ji · Swift` (number muted, one space, then customer · vehicle in ink).
- Subline (J H W D): `font-size: 14px; color: #5c5c5c`
- BackLink (D), `<a>`: `display: inline-flex; align-items: center; gap: 4px; font-size: 14px; color: #5c5c5c; text-decoration: none` with icon `chevron-left` 16px, `#5c5c5c`, 1.75, label "Job cards".

### 3.7 Badge (status / stamp), all 24px high
Base (identical for every tone): `display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; box-sizing: border-box; border-radius: 6px; border: 1px solid <line>; background: <soft>; color: <text>; font-size: 13px; font-weight: 600; white-space: nowrap`. Icon 14px, stroke = text colour, stroke-width 2.

| Tone | Verbatim colours | Labels drawn (icon) | Screens |
|---|---|---|---|
| info | `border: 1px solid #d2d6f5; background: #e8e8fb; color: #1f149e` | "New" (`plus`), "Self recorded" (`user-check`) | J H W |
| primary | `border: 1px solid #c3dddb; background: #ecf4f3; color: #0c615a` | "In progress" (`wrench`) | J H D |
| warning | `border: 1px solid #ebd9a0; background: #fdf1ca; color: #8f5200` | "Waiting for parts" (`package`) | J H |
| danger | `border: 1px solid #f9d0d0; background: #fff1f0; color: #c22f48` | "Late" (`triangle-alert`) | J H |
| success | `border: 1px solid #d5e5a3; background: #edfac5; color: #3b5b00` | "Completed" (`check`), "Confirmed" (`shield-check`), "Employer attested" (`shield-check`), "Paid" (`wallet`) | D W P |
| neutral | `border: 1px solid #ebebeb; background: #f7f7f7; color: #5c5c5c` | "Repeat" (`rotate-ccw`), "Removed" (`x`) | D |

Full strings, e.g. info: `display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; box-sizing: border-box; border-radius: 6px; border: 1px solid #d2d6f5; background: #e8e8fb; color: #1f149e; font-size: 13px; font-weight: 600; white-space: nowrap`.
Note: Tessera `body-sm-strong` is 12px/600; these badges are 13px/600.
Badge group inside a table cell (J H Status column): `display: flex; flex-wrap: wrap; gap: 4px` (a job can carry a status badge plus "Late").

### 3.8 Button
All: `display: inline-flex; align-items: center; justify-content: center; gap: 8px; … box-sizing: border-box; border-radius: 8px; … font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;`. Icon 16px, stroke-width 2, stroke = label colour, placed before the label.
- **Secondary, 40px** (D "Previous" `chevron-left`, "Next" `chevron-right`; W "Copy link" `link`):
  `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;  font-family: inherit; cursor: pointer`
  ("Next" has its chevron BEFORE the label, like every other button.)
- **Primary, 40px, as link** (W "Open page" `chevron-right`, `<a>`):
  `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; `
- **Ghost, 32px** (D "Show removed" `list`):
  `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 32px; padding: 0 12px; box-sizing: border-box; border-radius: 8px; background: transparent; color: #141414; border: 1px solid transparent; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;  font-family: inherit; cursor: pointer`
- **Dark secondary, 40px, stretch** (H reply card "Open job 141" `chevron-right`, `<a>`):
  `flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;`
- **Primary, 40px, stretch** (H reply card "OK" `check`, `<button>`):
  `flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #0f766e; border: 1px solid #0f766e; color: #ffffff; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer`
- Reply-card button row: `display: flex; gap: 8px`. Mywork button row: `display: flex; gap: 8px` (buttons there are NOT stretched).
- No hover, pressed, disabled or focus styles are drawn on these artboards (Tessera defines `surface-hover` `#f0f0f0` for ghost/secondary and a 2px focus ring 2px off the control in `focus`; with the teal primary use teal for the ring).

### 3.9 Tabs (filter pills with count)
`<button type="button">`, label then count pill.
- Selected: `display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; box-sizing: border-box; background: #ecf4f3; color: #0c615a; border: 1px solid #c3dddb; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer`
  - Count: `display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #ffffff; color: #141414; font-size: 12px; font-weight: 600`
- Unselected: `display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; box-sizing: border-box; background: transparent; color: #5c5c5c; border: 1px solid transparent; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer`
  - Count: `display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #f7f7f7; color: #5c5c5c; font-size: 12px; font-weight: 600`
- J/H tabs in order: Open 7 (selected), New 1, In progress 3, Waiting for parts 3, Late 2, Completed today 2.
- W tabs in order: All 38 (selected), Employer attested 31, Self recorded 7.
- No `role="tab"`/`aria-pressed`/`aria-selected` is drawn; add `aria-pressed` on implementation.

### 3.10 SearchField (J H)
`<label>`: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; box-sizing: border-box; border: 1px solid #8f8f8f; border-radius: 8px; background: #ffffff; min-width: 220px`
- icon `search` 16px, `#5c5c5c`, 1.75
- visually-hidden label text `<span>`: `position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)` "Search name, plate or number"
- `<input type="search" placeholder="Search name, plate or number">`: `flex: 1; min-width: 0; border: 0; font-family: inherit; font-size: 14px; color: #141414; background: transparent`
- Placeholder colour `#707070` [ink-subtle] from the global rule. No focus style drawn.

### 3.11 Table
- **TableFrame** (`<div>`): `overflow-x: auto; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff`
- `<table>`: `width: 100%; min-width: <N>px; border-collapse: collapse; font-family: inherit` with N = 900 (J H jobs), 640 (W), 300 (H earlier visits), 420 (P work by type), 480 (P recent work).
- `<thead>`: `background: #f7f7f7`
- `<th>` left: `height: 36px; padding: 0 16px; text-align: left; font-size: 13px; font-weight: 500; color: #5c5c5c; white-space: nowrap; border-bottom: 1px solid #ebebeb`
- `<th>` right (H earlier-visits "Total"): `height: 36px; padding: 0 16px; text-align: right; font-size: 13px; font-weight: 500; color: #5c5c5c; white-space: nowrap; border-bottom: 1px solid #ebebeb`
- `<td>` left: `height: 36px; padding: 6px 16px; text-align: left; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; `
- `<td>` right (H earlier-visits amount): `height: 36px; padding: 6px 16px; text-align: right; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; `
- `<td>` **highlighted row** (H, job 141, every cell of the row): `height: 36px; padding: 6px 16px; text-align: left; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; background: #ecf4f3;`
- The last row keeps its `border-bottom` (it sits just inside the frame's own bottom border). The frame has no `overflow: hidden`, so the thead's grey background is square inside the rounded frame corners (copy as is).
- No hover row style, no sort affordance, no pagination, no "group row" on these artboards.

Cell contents drawn:
- **JobNumberCell** (J H): `<span>` `font-weight: 600; color: #5c5c5c; font-variant-numeric: tabular-nums` ("141").
  Near-duplicate: on W the No. cell is **plain text** in the td (ink `#141414`, weight 400), not the muted 600 span.
- **CustomerVehicleCell** (J H): `<div>` `display: flex; flex-direction: column` > `<span style="font-weight: 500">` "Sharma ji · Swift" > `<span>` `font-size: 13px; color: #5c5c5c` "DL 3C AB 1234". Only row 141 wraps the first line in `<a href=job page style="color: #141414; text-decoration: none">` in the prototype; in the app every row links to its job.
- Complaint/latest cell: plain text.
- **AssigneeCell** (J H): `<span>` `display: inline-flex; align-items: center; gap: 8px` > Avatar 28 + name text.
- **DueCell** (J H): plain text ("Tomorrow", "Today", "Mon", "Tue"); overdue: `<span>` `color: #c22f48; font-weight: 500` ("Nov 26").
- Status cell: Badge group (3.7).
- **TypeCell** (P): `<span style="font-weight: 500">`; jobs-count cell: `<span style="color: #5c5c5c">` "12 jobs".
- **BarCell** (P): `<div>` `display: flex; align-items: center; gap: 10px; min-width: 160px` > track `<div>` `flex: 1; height: 8px; border-radius: 999px; background: #f7f7f7` > fill `<div>` `width: 100%; height: 8px; border-radius: 999px; background: #0f766e` (width = count / max count: 100%, 83%, 58%, 42%, 33%) + value `<span>` `width: 72px; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums` ("12").

### 3.12 StatStrip
Container (`<div>`): `display: flex; flex-wrap: wrap; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff`
- Tile (`<div>`): `flex: 1 1 180px; display: flex; flex-direction: column; gap: 6px; padding: 18px 20px; text-decoration: none; color: inherit; min-width: 0;`
- Divider between tiles (`<span>`, empty): `width: 0; align-self: stretch; border-left: 1px dashed #ebebeb`
- Label (`<span>`): `display: flex; align-items: center; gap: 8px; font-size: 14px; color: #5c5c5c`
- Value (`<span>`): `font-size: 28px; line-height: 34px; font-weight: 600; letter-spacing: -0.01em; color: #141414; font-variant-numeric: tabular-nums`
- Text value (D: "Raju", "Sun, Nov 29", "Received"): the value span wraps the text in `<span style="font-size: 20px">` (so 20px text on a 34px line). Numeric/money values ("₹1,200", "38", "Jun 2026" on P) are direct 28px text.
- Helper line (W only): `font-size: 13px; color: #707070`
- **StatIconTile** (W only, first child of the label): `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: <soft>; border: 1px solid <line>` with a 16px icon, stroke-width 2:
  - success: `background: #edfac5; border: 1px solid #d5e5a3`, icon `check` `#3b5b00` (Jobs completed) / `shield-check` `#3b5b00` (Employer attested)
  - info: `background: #e8e8fb; border: 1px solid #d2d6f5`, icon `user-check` `#1f149e` (Self recorded)

Variants by screen: D = label + value (4 tiles); W = icon tile + label, value, helper (3 tiles); P = label + value (3 tiles; "Jun 2026" is drawn at the full 28px, unlike the 20px text values on D).
The tile carries `text-decoration: none; color: inherit`, i.e. it is the same component that is a link on other screens; here it is a `<div>` (not clickable).

### 3.13 Card and CardHeader
Card (`<div>`): `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: <P>px; display: flex; flex-direction: column; gap: <G>px; min-width: 0; `

| Card | P | G | Screen |
|---|---|---|---|
| With you | 20 | 8 | J |
| Complaint | 16 | 14 | D |
| Updates | 20 | 14 | D |
| Money | 20 | 4 | D |
| Confirmed | 20 | 10 | D |
| Earlier visits (list) | 20 | 6 | D |
| Earlier visits · Swift (table) | 16 | 14 | H |
| Public work page | 20 | 14 | W |
| Yours, not the shop’s | 20 | 14 | W |
| Work by type / Recent work | 20 | 14 | P |

CardHeader (`<div>`): `display: flex; align-items: center; gap: 12px; flex-wrap: wrap`
- Title block (`<div>`): `flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 2px`
  - Title: `font-size: 16px; font-weight: 500`
  - Subtitle (D Updates only): `font-size: 14px; color: #5c5c5c`
- Optional trailing element: ghost Button (D Updates "Show removed"), Badge (D Confirmed card: success "Confirmed").
- Card body paragraph, two sizes (near-duplicates, do not merge):
  - `font-size: 13px; line-height: 1.5; color: #5c5c5c` (J "Assignment is information…"; D Confirmed-card note)
  - `font-size: 14px; line-height: 1.5; color: #5c5c5c` (W both cards)

### 3.14 AssignedRow ("With you" card, J)
Rows wrapper: plain `<div>`. Row: `display: flex; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid #ebebeb`
- number: `font-size: 14px; font-weight: 600; color: #5c5c5c`
- title: `flex: 1; font-size: 14px; font-weight: 500` ("Sharma ji · Swift")
- status Badge.
Not a link in the prototype; should open the job.

### 3.15 ComplaintCard body (D)
Row: `display: flex; gap: 10px; align-items: flex-start` > icon `triangle-alert` 18px `#5c5c5c` 1.75 + column `display: flex; flex-direction: column; gap: 2px`:
- meta: `font-size: 13px; color: #5c5c5c` "Complaint · opened by Meena, 10:05"
- text: `font-size: 15px; font-weight: 500` "Brake se awaaz aa rahi hai"

### 3.16 TimelineItem (D)
Item (`<div>`): `position: relative; display: flex; gap: 14px; padding-bottom: 20px`
- Connector (`<span>`, first child, on every item EXCEPT the last): `position: absolute; left: 17px; top: 40px; bottom: 0; width: 2px; background: #ebebeb`
- Avatar 36 (author initial).
- Body (`<div>`): `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; padding-top: 6px`
  - Head (`<div>`): `display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; font-size: 14px` > author `<span style="font-weight: 600">` + time `<span style="color: #5c5c5c">`
  - Sentence (`<span>`): live `font-size: 15px; line-height: 1.55; ` · **removed** `font-size: 15px; line-height: 1.55; text-decoration: line-through; color: #707070;`. The text is wrapped in typographic quotes “ … ”.
  - Chips row (`<div>`): `display: flex; flex-wrap: wrap; gap: 6px; align-items: center` holding FieldChips then Badges.
  - Optional tail: a NoteStrip, or a plain note `<span>` `font-size: 13px; color: #5c5c5c`.
- The last item also has `padding-bottom: 20px` (so the card's bottom inner space is 20 + 20).

**FieldChip** (label + value pill, D): `display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 999px; background: #f7f7f7; border: 1px solid #ebebeb; font-size: 13px`
- label `<span style="color: #5c5c5c">` ("Finding", "Need", "Estimate", "Work", "Charged", "Payment note")
- value `<span style="font-weight: 500">`
- **corrected-amount variant** ("Charged"): label, then old value `<span style="text-decoration: line-through; color: #707070">₹1,500</span>`, then icon `chevron-right` 12px `#5c5c5c` 1.75, then new value `<span style="font-weight: 600">₹1,200</span>` (600, not 500).

**NoteStrip** (decision / change note under an update, D):
- success: `display: inline-flex; align-self: flex-start; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 8px; background: #edfac5; border: 1px solid #d5e5a3; color: #3b5b00; font-size: 13px; font-weight: 500` with icon `check` 14px `#3b5b00` 2: "Cost request · OK by Meena, 10:50"
- neutral: `display: inline-flex; align-self: flex-start; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 8px; background: #f7f7f7; border: 1px solid #ebebeb; color: #5c5c5c; font-size: 13px; font-weight: 500` with icon `pencil` 14px `#5c5c5c` 2: "Amount changed by Raju, 12:11 · “Nahi, amount barah sau hai”"

The five items drawn (the complete set of timeline states on this artboard):
1. Raju 10:42 — cost request: chips Finding, Need, Estimate + badge In progress (primary) + NoteStrip success (approved).
2. Raju 12:10 — work done: chips Work, Charged (corrected variant) + badge Completed (success) + NoteStrip neutral (amount changed).
3. Salim 12:15 — **removed**: struck sentence, badge Removed (neutral) only, plain note "Removed by Salim, 12:16".
4. Raju 12:20 — payment: chip Payment note ₹1,200 + badge Paid (success, `wallet`) + plain note "A payment never adds to the total."
5. Meena 18:05 — confirmation: badges Confirmed + Employer attested (both success, `shield-check`); no connector.

Not drawn anywhere in this set: a pending cost request, a sent-back cost request, a pending-payment badge.

### 3.17 VoicePanel (J D H; not on W or P)
Section (`<section aria-label="Voice">`): `padding: 20px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); color: #ffffff; display: flex; flex-direction: column; gap: 14px`

Children, in order: Header row → [ContextStrip] → [ReplyCard] → Composer row → KbdHints.

**Header row** (`<div>`): `display: flex; align-items: center; gap: 10px`
- mark (`<span>`): `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 999px; background: #0f766e` + icon `mic` 16px `#ffffff` 2 (note: round here, the BrandMark is an 8px-radius square)
- title: `flex: 1; font-size: 16px; font-weight: 500; color: #ffffff` "Speak or type"
- silent note (`<span title="Replies are shown, not spoken, on a wide screen">`): `display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #a6a6a6` + icon `volume-2` 14px `#a6a6a6` 1.75 + "Silent here"

**ContextStrip** (D only): `display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; font-size: 13px; color: #a6a6a6` + icon `hash` 14px `#a6a6a6` 1.75 + `<span><span style="color: #ffffff; font-weight: 500">Job 141 · Sharma ji · Swift</span> · no name needed</span>`

**ReplyCard** (D, H): `display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 12px; background: #101010; border: 1px solid #2a2a2a`
- Heard line (H only): `display: flex; gap: 8px; font-size: 13px; color: #a6a6a6` + icon `mic` 14px `#a6a6a6` 1.75 + `<span>` with the quoted sentence
- Title row: `display: flex; align-items: center; gap: 10px` > ReplyIconCircle + title `font-size: 16px; font-weight: 600; color: #ffffff`
- Text (`<p>`): `margin: 0; font-size: 15px; line-height: 1.5; color: #ffffff`
- Buttons row (H only): `display: flex; gap: 8px` (dark secondary + primary, both `flex: 1 1 0`)
- **ReplyIconCircle** variants:
  - locked / refused (D "Job closed"): `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #222222; border: 1px solid #2a2a2a` + icon `lock` 18px `#d4d4d4` 2
  - answer / history (H): `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #1e1d4a; border: 1px solid #33317a` + icon `history` 18px `#b9b7ff` 2
- Reply card states drawn in this set: (a) none (J, idle); (b) refused "Job closed" with no heard line and no buttons (D); (c) history answer with heard line and two buttons (H). Other states (listening, thinking, saved, question, error) live in the web-voice-states / web-listening artboards, outside this assignment.

**Composer row** (`<div>`): `display: flex; align-items: center; gap: 10px`
- **MicButton** idle (`<button aria-label="Speak" type="button">`): `display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; flex: none; border-radius: 999px; background: #0f766e; border: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); text-decoration: none; font-family: inherit; cursor: pointer` + icon `mic` 24px `#ffffff` 2
- **Composer** (`<label>`): `flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 52px; padding: 0 6px 0 14px; box-sizing: border-box; border-radius: 12px; background: #222222; border: 1px solid #2a2a2a`
  - hidden label `<span>` `position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)` "Sentence"
  - `<input class="dk" type="text" placeholder="Say or type: whose job, what you did, how much">`: `flex: 1; min-width: 0; border: 0; background: transparent; color: #ffffff; font-family: inherit; font-size: 14px` (placeholder `#a6a6a6` via `.dk::placeholder`)
  - **SendButton** (`<button type="button" aria-label="Send">`): `display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 8px; border: 0; background: #303030; cursor: pointer` + icon `send` 18px `#ffffff` 1.75

**KbdHints** (`<div>`): `display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: #a6a6a6`
- hint (`<span>`): `display: inline-flex; align-items: center; gap: 6px` > `<kbd>` + text
- **Kbd**: `display: inline-flex; align-items: center; height: 22px; padding: 0 6px; border-radius: 6px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 12px; font-weight: 500`
- Three hints: `Space` "speak / stop", `/` "type", `Ctrl Z` "undo".

### 3.18 KeyValueRow (Money card, D)
Row (`<div>`): `display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid #ebebeb; font-size: 14px`
- label: `<span style="color: #5c5c5c">`
- value: `<span style="font-weight: 500; text-align: right">`
- Value content variants:
  - Estimate: `₹1,500 <span style="color: #5c5c5c; font-weight: 400">· not added</span>`
  - Charged (corrected): `<span style="text-decoration: line-through; color: #707070">₹1,500</span> ₹1,200`
  - Payment: `₹1,200 received`
  - Total: `<span style="font-size: 18px; font-weight: 600">₹1,200</span>`

### 3.19 ConfirmedCard body (D)
- header with trailing success Badge "Confirmed"
- row `display: flex; align-items: center; gap: 10px` > Avatar 32 "M" + `<span style="font-size: 14px">` "Meena gave the OK, Sat 18:05"
- note `font-size: 13px; line-height: 1.5; color: #5c5c5c`

### 3.20 VisitRow (Earlier visits list, D)
Wrapper (`<div>`): `font-size: 14px; display: flex; flex-direction: column`
Row: `display: flex; gap: 10px; padding: 8px 0; border-top: 1px solid #ebebeb`
- date: `width: 64px; color: #5c5c5c`
- work: `flex: 1`
- amount: `font-weight: 600`

**Near-duplicate**: the same data ("earlier visits" of the vehicle) is a VisitRow list on D (card padding 20, gap 6, title "Earlier visits", amount 600, date muted 64px) and a 3-column Table on H (card padding 16, gap 14, title "Earlier visits · Swift", headers Date / Work, as said / Total, amount right-aligned weight 400, date ink). Keep both.

### 3.21 LinkField (W)
`<div>`: `display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; border-radius: 8px; background: #f7f7f7; border: 1px solid #ebebeb; font-size: 13px; color: #5c5c5c` + icon `link` 16px `#5c5c5c` 1.75 + `<span>` `flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap` "…/w/r7Qx2mPa9". Read-only text, not an input.

### 3.22 PassportHero (P)
- Name: `font-family: 'Instrument Serif', 'Iowan Old Style', Georgia, serif; font-size: 72px; line-height: 68px; letter-spacing: -0.02em; color: #1d1a39` (weight 400 by default)
- Role line: `font-size: 18px; color: #1d1a39` "Vehicle technician · Meena Service Centre"
- Attest line (`<span>`, second flex child of the hero, bottom-aligned by `align-items: flex-end`): `display: inline-flex; align-items: center; gap: 8px; font-size: 14px; color: #1d1a39` + icon `shield-check` 18px `#1d1a39` 1.75 + "31 jobs confirmed by the employer"

### 3.23 Elements NOT on these artboards
OTP boxes, text inputs other than search/composer, danger buttons, bottom sheets/scrims, chat bubbles, charts other than the BarCell, mic states other than idle, table group rows, pagination, toasts. Take them from the other specs.

---

## 4. Icons

All: `<svg width="S" height="S" viewBox="0 0 24 24" fill="none" stroke="C" stroke-width="W" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none">`. Inner markup verbatim.

| Name (lucide) | Inner markup | Uses: size / stroke-width / stroke |
|---|---|---|
| `mic` | `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>` | 18/2/#ffffff shell BrandMark · 16/2/#ffffff VoicePanel mark and passport BrandMark · 24/2/#ffffff MicButton · 14/1.75/#a6a6a6 heard line |
| `list` | `<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>` | 18/1.75/#ffffff or #a6a6a6 NavPill "Job cards" · 16/2/#141414 "Show removed" |
| `shield-check` | `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>` | 18/1.75/#a6a6a6 or #ffffff NavPill "My work" · 14/2/#3b5b00 badges Confirmed, Employer attested · 16/2/#3b5b00 StatIconTile · 18/1.75/#1d1a39 passport hero |
| `car` (custom, simplified; not the lucide path) | `<path d="M19 17h2v-4.5a1 1 0 0 0-.4-.8L18 10l-2-4H8L6 10l-2.6 1.7a1 1 0 0 0-.4.8V17h2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5M6 10h12"/>` | 12/1.75/#a6a6a6 AccountButton shop line |
| `search` | `<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>` | 16/1.75/#5c5c5c |
| `plus` | `<path d="M5 12h14M12 5v14"/>` | 14/2/#1f149e badge New |
| `wrench` | `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>` | 14/2/#0c615a badge In progress |
| `package` | `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12M7.5 4.27l9 5.15"/>` | 14/2/#8f5200 badge Waiting for parts |
| `triangle-alert` | `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>` | 14/2/#c22f48 badge Late · 18/1.75/#5c5c5c complaint card |
| `volume-2` (simplified) | `<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6M19.4 18.4a9 9 0 0 0 0-12.8"/>` | 14/1.75/#a6a6a6 "Silent here" (a speaker WITH waves, not a muted speaker) |
| `send` | `<path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.64l-19 6.5a.5.5 0 0 0-.03.94l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/>` | 18/1.75/#ffffff SendButton |
| `chevron-left` | `<path d="m15 18-6-6 6-6"/>` | 16/1.75/#5c5c5c BackLink · 16/2/#141414 "Previous" |
| `chevron-right` | `<path d="m9 18 6-6-6-6"/>` | 16/2/#141414 "Next" · 16/2/#ffffff "Open job 141", "Open page" · 12/1.75/#5c5c5c old → new amount in FieldChip |
| `check` | `<path d="M20 6 9 17l-5-5"/>` | 14/2/#3b5b00 badge Completed, NoteStrip success · 16/2/#3b5b00 StatIconTile · 16/2/#ffffff "OK" |
| `rotate-ccw` | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>` | 14/2/#5c5c5c badge Repeat |
| `history` | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>` | 18/2/#b9b7ff ReplyIconCircle answer |
| `pencil` | `<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>` | 14/2/#5c5c5c NoteStrip neutral |
| `x` | `<path d="M18 6 6 18M6 6l12 12"/>` | 14/2/#5c5c5c badge Removed |
| `wallet` | `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>` | 14/2/#3b5b00 badge Paid |
| `hash` | `<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>` | 14/1.75/#a6a6a6 ContextStrip |
| `lock` | `<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>` | 18/2/#d4d4d4 ReplyIconCircle locked |
| `user-check` (custom, close to lucide `user-round-check`) | `<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="m16 11 2 2 4-4"/>` | 16/2/#1f149e StatIconTile · 14/2/#1f149e badge Self recorded |
| `link` | `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>` | 16/1.75/#5c5c5c LinkField · 16/2/#141414 "Copy link" |

Stroke-width rule visible in the set: 2 inside badges, buttons, marks and status circles; 1.75 for nav icons, muted inline/meta icons and the send icon. Because several paths are merged or simplified relative to lucide-react, render these from the verbatim paths (a local icon map), not from the lucide package, to match exactly.

---

## 5. Strings

### 5.1 UI strings

| Key | EN | HI | Where |
|---|---|---|---|
| `brand.name` | KaamKosh | KaamKosh | shell, passport |
| `nav.aria` (aria-label) | Main | मुख्य | `<nav>` |
| `nav.jobCards` | Job cards | Job card | nav pill; H1 on J/H; BackLink on D |
| `nav.myWork` | My work | मेरा काम | nav pill; H1 on W |
| `lang.aria` (aria-label) | Language | भाषा | toggle group |
| `lang.hi` | हिं | हिं | toggle |
| `lang.en` | EN | EN | toggle |
| `jobs.tab.open` | Open | खुले | J H tab |
| `jobs.tab.new` / `status.new` | New | नया | tab, badge |
| `jobs.tab.inProgress` / `status.inProgress` | In progress | काम चालू | tab, badge |
| `jobs.tab.waitingParts` / `status.waitingParts` | Waiting for parts | Parts का wait | tab, badge |
| `jobs.tab.late` / `status.late` | Late | Late | tab, badge |
| `jobs.tab.completedToday` | Completed today | आज Complete | tab |
| `jobs.search.label` (hidden label + placeholder) | Search name, plate or number | नाम, plate या नंबर खोजें | SearchField |
| `jobs.col.no` | No. | No. | th (J H W) |
| `jobs.col.customerVehicle` | Customer · vehicle | ग्राहक · गाड़ी | th |
| `jobs.col.complaintOrLatest` | Complaint or latest | शिकायत या नया update | th |
| `jobs.col.with` / `job.stat.with` | With | किसके पास | th; stat label D |
| `jobs.col.due` / `job.stat.due` | Due | कब तक | th; stat label D |
| `jobs.col.status` | Status | Status | th |
| `date.tomorrow` | Tomorrow | कल | Due cell |
| `date.today` | Today | आज | Due cell |
| `voice.aria` (aria-label) | Voice | आवाज़ | VoicePanel section |
| `voice.title` | Speak or type | बोलिए या लिखिए | VoicePanel |
| `voice.silent` | Silent here | यहाँ आवाज़ बंद | VoicePanel |
| `voice.silent.title` (title attr) | Replies are shown, not spoken, on a wide screen | बड़ी screen पर जवाब दिखते हैं, बोले नहीं जाते | VoicePanel |
| `voice.speak.aria` (aria-label) | Speak | बोलिए | MicButton |
| `voice.sentence.label` (hidden label) | Sentence | वाक्य | Composer |
| `voice.sentence.placeholder` | Say or type: whose job, what you did, how much | बोलिए या लिखिए: किसका काम, क्या किया, कितने पैसे | Composer |
| `voice.send.aria` (aria-label) | Send | भेजें | SendButton |
| `kbd.space` | Space | Space | Kbd |
| `kbd.space.hint` | speak / stop | बोलें / रोकें | KbdHints |
| `kbd.slash` | / | / | Kbd |
| `kbd.slash.hint` | type | लिखें | KbdHints |
| `kbd.undo` | Ctrl Z | Ctrl Z | Kbd |
| `kbd.undo.hint` | undo | हटाएँ | KbdHints |
| `jobs.withYou.title` | With you | आपके पास | J card |
| `jobs.withYou.note` | Assignment is information, not a lock. Anyone in the shop can add to any job. | Assign करना सिर्फ़ जानकारी है, ताला नहीं। दुकान में कोई भी किसी job में जोड़ सकता है। | J card |
| `status.completed` | Completed | Complete | badge D |
| `status.confirmed` | Confirmed | Confirm | badge D; card title D |
| `status.repeat` | Repeat | दोबारा | badge D |
| `job.visitNth` (pattern) | {plate} · 3rd visit | {plate} · तीसरी visit | D subline (ordinal) |
| `job.previous` | Previous | पिछला | D button |
| `job.next` | Next | अगला | D button |
| `job.stat.total` / `money.total` / `history.col.total` | Total | कुल | D stat, Money row; H th |
| `job.stat.payment` / `money.payment` | Payment | पेमेंट | D stat, Money row |
| `payment.received` | Received | मिले | D stat value |
| `job.complaint.meta` (pattern) | Complaint · opened by {name}, {time} | शिकायत · {name} ने खोला, {time} | D complaint card |
| `job.updates.title` | Updates | Updates | D card |
| `job.updates.subtitle` | Every update, as said, with who and when | हर update, जैसा बोला, किसने और कब | D card |
| `job.updates.showRemoved` | Show removed | हटाए हुए दिखाएँ | D ghost button |
| `chip.finding` | Finding | क्या मिला | FieldChip |
| `chip.need` | Need | क्या चाहिए | FieldChip |
| `chip.estimate` / `money.estimate` | Estimate | खर्चा | FieldChip; Money row |
| `chip.work` / `passport.col.work` | Work | काम | FieldChip; P th |
| `chip.charged` / `money.charged` | Charged | लिया | FieldChip; Money row |
| `chip.paymentNote` | Payment note | पेमेंट नोट | FieldChip |
| `status.paid` | Paid | मिले | badge D |
| `status.removed` | Removed | हटाया | badge D |
| `stamp.employer` | Employer attested | मालिक की पुष्टि | badge D W P; stat label W P; tab W |
| `stamp.self` | Self recorded | खुद दर्ज | badge W; stat label W; tab W |
| `job.note.costOk` (pattern) | Cost request · OK by {name}, {time} | खर्चे की मंज़ूरी · {name} ने OK किया, {time} | NoteStrip success |
| `job.note.amountChanged` (pattern) | Amount changed by {name}, {time} · “{sentence}” | Amount {name} ने बदला, {time} · “{sentence}” | NoteStrip neutral |
| `job.note.removedBy` (pattern) | Removed by {name}, {time} | {name} ने हटाया, {time} | timeline note |
| `job.note.paymentNotTotal` | A payment never adds to the total. | पेमेंट कुल में नहीं जुड़ता। | timeline note |
| `voice.context.job` (pattern) | Job {n} · {customer} · {vehicle} | Job {n} · {customer} · {vehicle} | ContextStrip (white part) |
| `voice.context.noName` | · no name needed | · नाम ज़रूरी नहीं | ContextStrip (muted part) |
| `reply.closed.title` | Job closed | Job बंद | ReplyCard D |
| `reply.closed.text` | This job is closed. Ask the manager. You can still note a payment. | ये job बंद है, manager से कहिए। पेमेंट फिर भी लिख सकते हैं। | ReplyCard D (server reply text) |
| `money.title` / `passport.col.money` | Money | पैसा | D card; P th (see open questions) |
| `money.notAdded` | · not added | · नहीं जुड़ा | Money row Estimate |
| `money.receivedAmount` (pattern) | {amount} received | {amount} मिले | Money row Payment |
| `job.confirmed.by` (pattern) | {name} gave the OK, {weekday} {time} | {name} ने OK दिया, {weekday} {time} | Confirmed card |
| `job.confirmed.note` (pattern) | Only {manager} can change this job now. Anyone can still note a payment. {tech}’s record is stamped Employer attested. | अब ये job सिर्फ़ {manager} बदल सकती हैं। पेमेंट कोई भी लिख सकता है। {tech} के रिकॉर्ड पर मालिक की पुष्टि लगी। | Confirmed card |
| `job.earlier.title` | Earlier visits | पहले की visits | D card |
| `history.earlier.title` (pattern) | Earlier visits · {vehicle} | पहले की visits · {vehicle} | H card |
| `history.col.date` / `mywork.col.date` | Date | तारीख़ | H th; W th |
| `history.col.work` / `mywork.col.work` | Work, as said | काम, जैसा बोला | H th; W th |
| `reply.openJob` (pattern) | Open job {n} | Job {n} खोलें | ReplyCard H |
| `reply.ok` | OK | OK | ReplyCard H |
| `mywork.subtitle` | Your completed jobs with their stamps | आपके पूरे job, मुहर के साथ | W subline |
| `mywork.stat.completed` / `passport.stat.completed` | Jobs completed | Complete job | W, P stat label |
| `mywork.stat.since` (pattern) | since {month year} | {month year} से | W helper |
| `mywork.stat.employerHelp` (pattern) | {manager} gave the OK | {manager} ने OK दिया | W helper |
| `mywork.stat.selfHelp` | waiting for the OK | OK का इंतज़ार | W helper |
| `mywork.tab.all` | All | सब | W tab |
| `mywork.col.vehicle` / `passport.col.vehicle` | Vehicle | गाड़ी | W th; P th |
| `mywork.col.stamp` / `passport.col.stamp` | Stamp | मुहर | W th; P th |
| `mywork.public.title` | Public work page | Public काम page | W card |
| `mywork.public.text` | Show your record to a new employer or customer. No customer names, places or prices. | नए मालिक या ग्राहक को अपना रिकॉर्ड दिखाइए। ग्राहक का नाम, जगह या दाम नहीं। | W card |
| `mywork.public.copy` | Copy link | Link copy करें | W button |
| `mywork.public.open` | Open page | Page खोलें | W button |
| `mywork.yours.title` | Yours, not the shop’s | आपका, दुकान का नहीं | W card |
| `mywork.yours.text` | If you change shops, this record goes with you. | दुकान बदलें तो ये रिकॉर्ड आपके साथ जाता है। | W card |
| `passport.tagline` | · Work record | · काम का रिकॉर्ड | P brand row |
| `passport.role` (pattern) | Vehicle technician · {shop} | गाड़ी mechanic · {shop} | P hero (trade label + shop) |
| `passport.attested` (pattern) | {n} jobs confirmed by the employer | {n} job मालिक ने confirm किए | P hero |
| `passport.stat.since` | Working since | कब से | P stat label |
| `passport.byType.title` | Work by type | काम के हिसाब से | P card |
| `passport.col.type` | Type | प्रकार | P th |
| `passport.col.jobs` | Jobs | Job | P th |
| `passport.jobsCount` (pattern) | {n} jobs | {n} job | P cell |
| `passport.type.other` | Other work | दूसरे काम | P cell (work-type label; the other types Brakes / Service / Clutch / Battery are drawn in Latin in both languages) |
| `passport.recent.title` | Recent work | हाल का काम | P card |
| `passport.col.month` | Month | महीना | P th |
| `passport.footnote` | No customer details or prices are shown on this page. | इस page पर ग्राहक की जानकारी या दाम नहीं दिखते। | P footnote |

Typography notes for strings: curly quotes “ ” around said sentences; the apostrophe in "shop’s" / "Raju’s" is U+2019; separators are " · " (space, U+00B7, space); the Hindi full stop is "।".

### 5.2 Sample data (comes from the API; do not hard-code)

| EN as drawn | HI as drawn | What |
|---|---|---|
| Raju / Salim / Deepak / Meena; initials R S D M | same (Latin) | user names |
| Meena Service Centre | same | shop name |
| Meena Service Centre · Sat, Nov 28 | Meena Service Centre · शनि, 28 नवंबर | J/H subline: shop · today |
| 141 Sharma ji · Swift / DL 3C AB 1234 | same | job number, customer · vehicle, plate |
| 140 Sharma ji · WagonR / DL 8C K 5521; 139 Khan sahab · Splendor / UP 16 BT 0907; 138 Iyer ji · Activa / DL 4S CQ 3310; 137 Fernandes · Pulsar / HR 26 DK 7781; 136 Patel ji · Innova / DL 1C AA 4410; 135 Mehta ji · Jupiter / DL 9S BZ 2208 | same | job rows |
| Brake se awaaz aa rahi hai | Brake से आवाज़ आ रही है | complaint |
| AC thanda nahi kar raha · gas refill karni hai | AC ठंडा नहीं कर रहा · gas refill करनी है | finding · need |
| Chain set · estimate ₹1,800 | Chain set · खर्चा ₹1,800 | latest line with estimate (the word "estimate"/"खर्चा" is a UI word inside a data line) |
| Battery badalni hai / Clutch wire toot gaya / Service aur oil change / Headlight nahi jal rahi | Battery बदलनी है / Clutch wire टूट गया / Service और oil change / Headlight नहीं जल रही | complaints |
| Tomorrow, Today, Mon, Mon, Tue; Nov 26, Nov 27 (late) | कल, आज, सोम, सोम, मंगल; 26 नवं, 27 नवं | due dates |
| tab counts 7, 1, 3, 3, 2, 2 | same | counts |
| DL 3C AB 1234 · 3rd visit | DL 3C AB 1234 · तीसरी visit | plate · visit ordinal |
| Sun, Nov 29 | रवि, 29 नवं | due date (stat tile) |
| ₹1,200 / ₹1,500 / ₹3,400 / ₹2,100 / ₹1,800 | same | rupee amounts |
| Complaint · opened by Meena, 10:05 | शिकायत · Meena ने खोला, 10:05 | opener + time |
| 10:42, 12:10, 12:11, 12:15, 12:16, 12:20, 10:50, 18:05 | same | times |
| “aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai” | “आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है” | transcript |
| aage ke brake pad ghis gaye hain / naye lagane padenge | आगे के brake pad घिस गए हैं / नए लगाने पड़ेंगे | finding / need |
| “naye brake pad laga diye, pandrah sau rupaye, gaadi de di” / naye brake pad laga diye | “नए brake pad लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी” / नए brake pad लगा दिए | transcript / work |
| “Nahi, amount barah sau hai” | “नहीं, amount बारह सौ है” | correction sentence |
| “1500 rupaye liye” / “1200 rupaye liye” / “Sab theek hai” | “1500 रुपये लिए” / “1200 रुपये लिए” / “सब ठीक है” | transcripts |
| Meena gave the OK, Sat 18:05 | Meena ने OK दिया, शनि 18:05 | confirmer, weekday + time |
| Aug 12 clutch plate badli ₹3,400; Mar 3 general service ₹2,100 | D: 12 अग / 3 मार्च; H: 12 अगस्त / 3 मार्च; clutch plate बदली; general service | earlier visits |
| “Sharma ji ki Swift mein pehle kya hua tha?” | “Sharma ji की Swift में पहले क्या हुआ था?” | heard question |
| Sharma ji · Swift · 141 | same | answer title: customer · vehicle · job number |
| Raju said: aage ke brake pad ghis gaye hain, naye lagane padenge. Status: in progress. 2 visits before. | Raju ने बताया: आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे। Status: काम चालू। पहले 2 बार आई थी। | server reply text |
| 38 / 31 / 7; since Jun 2026 | 38 / 31 / 7; जून 2026 से | my-work counts, first-job month |
| rows 141 Swift naye brake pad laga diye Nov 28; 136 Innova oil change kiya Nov 28; 131 Creta clutch plate badli Nov 26; 128 Splendor brake shoe badle Nov 24; 126 Activa battery badli Nov 23; 122 Swift Dzire service ki Nov 20 | …लगा दिए 28 नवं; oil change किया 28 नवं; clutch plate बदली 26 नवं; brake shoe बदले 24 नवं; battery बदली 23 नवं; service की 20 नवं | my-work rows |
| …/w/r7Qx2mPa9 | same | passport link (shortened) |
| Raju; Vehicle technician · Meena Service Centre; 31 jobs confirmed by the employer | Raju; गाड़ी mechanic · Meena Service Centre; 31 job मालिक ने confirm किए | passport hero |
| Jun 2026 | जून 2026 | working since |
| Brakes 12 jobs 12; Service 10 jobs 10; Clutch 7 jobs 7; Battery 5 jobs 5; Other work 4 jobs 4 | Brakes 12 job 12; Service 10 job 10; Clutch 7 job 7; Battery 5 job 5; दूसरे काम 4 job 4 | work by type |
| Nov 2026 | नवं 2026 | passport month |

---

## 6. Data shown

### web-raju-jobs / web-salim-history (Job cards table)
- Subline: `{shop name} · {today}`; today as EN `Sat, Nov 28` (`EEE, MMM d`), HI `शनि, 28 नवंबर` (short weekday, day, FULL month).
- Tabs with counts (shop-wide, not filtered to the user): Open (all not-completed jobs: 7), New, In progress, Waiting for parts, Late (overdue), Completed today. The sub-counts overlap (1 + 3 + 3 = 7 open; Late 2 is a cross-cut of open jobs). Counts are plain integers.
- Table rows = jobs in the selected tab, **ordered by job number descending** (141 → 135), no day grouping. Columns:
  1. No.: job number.
  2. Customer · vehicle: `{customer} · {vehicle}` on line 1 (weight 500), full plate on line 2 (13px muted). Customer names keep their Latin spelling in the HI artboard.
  3. Complaint or latest: the newest update's line (work or finding, then need joined with " · "), else the complaint; an estimate is appended as `· estimate ₹1,800` / `· खर्चा ₹1,800`. In the HI artboard this text is drawn in Devanagari with English loan-words kept in Latin (API `Line.hi`).
  4. With: assignee avatar (initial) + name.
  5. Due: relative label: "Today"/"Tomorrow" (आज/कल), a short weekday for the coming days ("Mon", "Tue" / सोम, मंगल), and for past (overdue) dates `MMM d` ("Nov 26" / "26 नवं") in danger colour, weight 500.
  6. Status: status badge (New / In progress / Waiting for parts); plus a "Late" badge when overdue.
- "With you" card (J): the signed-in user's assigned open jobs: number, `{customer} · {vehicle}`, status badge (no Late badge here even though 136 is late in the table). Order as drawn: 141 then 136 (number descending).
- Rupee format: `₹` + Indian digit grouping, no decimals, no space (`₹1,800`).
- H only: highlighted row = the job the answer is about. "Earlier visits · {vehicle}" table: previous jobs of the same vehicle, newest first: date `MMM d` (EN "Aug 12", HI "12 अगस्त" / "3 मार्च"), work as said, total right-aligned. Reply card: heard sentence in quotes; title `{customer} · {vehicle} · {job number}`; reply text from the server (who said what, status, "2 visits before" = count of earlier visits, which matches the 2 table rows).

### web-raju-job141
- H1: `{number}` (muted) + `{customer} · {vehicle}`. Badges: job status (Completed), confirmed (Confirmed), repeat customer (Repeat). Subline: `{full plate} · {ordinal} visit` (EN "3rd visit", HI "तीसरी visit": ordinal words needed per language).
- Stat strip: With = assignee name; Due = `EEE, MMM d` ("Sun, Nov 29" / "रवि, 29 नवं": short month in HI here); Total = job total rupees; Payment = payment state word ("Received" / "मिले").
- Complaint card: meta `Complaint · opened by {creator}, {HH:mm}`; complaint text.
- Updates timeline: **oldest first** (10:42 → 18:05), each: author initial + name, time `HH:mm` 24-hour (no date drawn; all updates are from the same day), sentence as said in quotes, extracted fields as chips (Finding = diagnosis, Need = needs, Estimate = amount of kind estimate, Work = work_done, Charged = amount of kind charged with old → new when corrected, Payment note = amount of kind payment), status badge the update set (In progress / Completed / Paid), then decision or change notes with actor and time. Removed updates: struck sentence, "Removed" badge, `Removed by {name}, {time}`. The manager's confirmation is drawn as a timeline item by the manager with sentence “Sab theek hai” and badges Confirmed + Employer attested.
- Money card: Estimate `₹1,500 · not added` (estimates never add to the total); Charged `~~₹1,500~~ ₹1,200` (old amount struck when corrected); Payment `₹1,200 received`; Total `₹1,200` (18px/600).
- Confirmed card: `{manager} gave the OK, {EEE} {HH:mm}` ("Sat 18:05" / "शनि 18:05"); note names the manager and the technician.
- Earlier visits: previous jobs of this vehicle, newest first: date `MMM d` (64px column; HI "12 अग", "3 मार्च"), work as said, amount (600).
- Voice context strip: `Job {n} · {customer} · {vehicle}` + "· no name needed" (sentences said on this page apply to this job).
- Previous / Next: neighbouring jobs by number (API `neighbors.prev_id/next_id`).

### web-raju-mywork
- Stat tiles: Jobs completed = count (38) + "since {MMM yyyy}" (first job month); Employer attested = count (31) + "{manager} gave the OK"; Self recorded = count (7) + "waiting for the OK". 31 + 7 = 38.
- Tabs: All / Employer attested / Self recorded with the same counts.
- Table: the user's completed jobs, **newest first** (by completion date; ties by number desc): No. (job number), Vehicle (vehicle only; no customer), Work as said, Date `MMM d` ("Nov 28" / "28 नवं"), Stamp badge (Employer attested = success, Self recorded = info).
- Public work page card: the link, shortened to `…/{path}/{token}` with an ellipsis prefix.

### web-passport
- Hero: person's name (Latin in both languages); `{trade label} · {shop name}`; `{employer count} jobs confirmed by the employer`.
- Stat strip: Jobs completed (38), Employer attested (31), Working since (`MMM yyyy`: "Jun 2026" / "जून 2026").
- Work by type: rows = work-type buckets, ordered by job count descending, with "Other work" last: type label, `{n} jobs`, bar (fill width = n / max n, rounded to whole percent: 100, 83, 58, 42, 33) + the count again in a 72px right-aligned tabular column. Sum 12+10+7+5+4 = 38.
- Recent work: latest jobs, newest first (4 rows drawn): work as said, vehicle model, month `MMM yyyy` ("Nov 2026" / "नवं 2026": month only, never the day), stamp badge. No customer, no plate, no price, no job number.

Date/number formats summary: time `HH:mm` 24h; EN dates `EEE, MMM d`, `MMM d`, `MMM yyyy`, `EEE HH:mm`; HI dates day-first `शनि, 28 नवंबर`, `26 नवं`, `जून 2026`, `शनि 18:05` with Latin digits; rupees `₹1,200`.

---

## 7. Interactions and states

Prototype links (EN; the HI files point to the `hi-` twins):

| Element | Screen | href | Intended behaviour |
|---|---|---|---|
| NavPill "Job cards" | J D H W | `en-web-raju-jobs.dc.html` | go to `/jobs` |
| NavPill "My work" | J D H W | `en-web-raju-mywork.dc.html` | go to `/my-work` |
| Row title "Sharma ji · Swift" (141) | J H | `en-web-raju-job141.dc.html` | open `/jobs/:id` (every row in the app) |
| BackLink "Job cards" | D | `en-web-raju-jobs.dc.html` | back to `/jobs` (keep tab and search) |
| "Open job 141" | H reply card | `en-web-raju-job141.dc.html` | open that job |
| "Open page" | W | `en-web-passport.dc.html` | open the public page for the user's token (new tab is sensible; the artboard does not say) |

Buttons without a target in the prototype and what they should do:
- LanguageToggle buttons (`aria-pressed`): switch UI language immediately; the pressed one gets the selected style (3.3).
- AccountButton: opens the account menu (drawn in web-imran-menu, outside this assignment).
- Tabs: filter the table; exactly one selected.
- SearchField: filters by customer name, plate or job number (label text); no submit button; `type="search"`.
- "Previous" / "Next" (D): go to the neighbouring job by number. No disabled style is drawn for the first/last job.
- "Show removed" (D): ghost toggle for removed updates. Only one state is drawn (label "Show removed" while a removed update is visible); see open questions.
- MicButton (`aria-label` Speak): start/stop listening. Only the idle state is drawn here.
- Composer input + SendButton: type a sentence and send it (Enter or the button). Kbd hints define global shortcuts on the web: `Space` = speak / stop (when focus is not in a text field), `/` = focus the text field, `Ctrl Z` = undo the last save.
- Reply card "OK" (H): dismiss the reply card (and with it the row highlight and the "Earlier visits · Swift" card, which exist only for this answer).
- "Copy link" (W): copy the full passport URL to the clipboard. No "copied" feedback state is drawn.
- Passport page: no interactive element at all.

Styles from `<helmet><style>` that affect behaviour:
- `a{color:#0c615a}` and `a:hover{color:#0a4f49}`: default link colour and hover. Every link on these screens overrides `color` inline (inline wins over `:hover` too), so no visible hover change is drawn; the rule only matters for links without an inline colour.
- `textarea::placeholder,input::placeholder{color:#707070}` (search); `.dk::placeholder{color:#a6a6a6}` (dark composer input).
- No `:focus`, `:hover`, `:active`, `:disabled` rules exist. Inputs have `border: 0` and keep the UA focus outline on the input itself; implement the Tessera focus ring (2px solid, 2px offset) on the wrapping label/control with `:focus-within`.

Artboard script: only `renderVals()` colour maths from the `primary` prop (default `#0f766e`, options `#7d52f4`, `#2563eb`, `#0f766e`, `#be185d`). No behaviour, no timers, no state. Ship the teal constants; no runtime colour mixing is needed.

Multi-state elements across this set:
- NavPill: active / inactive. LanguageToggle button: pressed / unpressed. Tab: selected / unselected (with matching count pill).
- Table row: normal / highlighted (H).
- Due cell: normal / overdue.
- Badge: six tones.
- Timeline sentence: live / removed. FieldChip: plain / corrected amount. NoteStrip: success / neutral.
- VoicePanel: idle (J) / job-scoped with refused reply (D) / history answer (H).
- ReplyIconCircle: locked / history.
- Stat value: number (28px) / text (20px inside the 28px/34px span).

Permissions implied by the copy (not UI states by themselves): a confirmed job can be changed only by the manager; anyone can still note a payment; assignment is informational.

---

## 8. EN vs HI

`skeleton-diff` result for all five: **text only**, with one style swap on the four shell screens: the LanguageToggle's selected/unselected styles (and `aria-pressed`) are swapped (EN: "EN" pressed; HI: "हिं" pressed). web-passport: identical skeleton.

Other observations:
- No font-size, width or wrapping overrides for Hindi. hi-web-raju-job141 is 8px taller (1261 vs 1253) purely from Devanagari line boxes.
- `aria-label`, `title` and `placeholder` are translated (मुख्य, भाषा, आवाज़, बोलिए, भेजें, the composer placeholder, the search placeholder).
- Hindi is mixed-script by design: "Job card", "Parts का wait", "आज Complete", "Late", "Status", "No.", "Updates", "Complete", "Confirm", "Link copy करें", "Page खोलें", "Public काम page", "Job बंद", "तीसरी visit", "पहले की visits". Copy exactly.
- Names, shop name, vehicle models, plates, kbd keys and work-type labels (Brakes, Service, Clutch, Battery) stay Latin in HI; said sentences switch to Devanagari with loan-words in Latin.
- HI month abbreviations are inconsistent across artboards: "12 अग" (job141 earlier visits) vs "12 अगस्त" (salim-history table); "28 नवंबर" (page subline) vs "29 नवं" / "26 नवं" elsewhere; "3 मार्च"; "जून 2026"; "नवं 2026".
- EN "Completed"/"Confirmed" become HI "Complete"/"Confirm"; EN "Paid" and "Received" both become HI "मिले"; EN "undo" hint is HI "हटाएँ".

---

## 9. Responsive notes

Web artboards are for desktop browsers only (phones and tablets get the mobile design), so only widths from the app's desktop threshold upward matter; still, the CSS implies:

- **Header**: `flex-wrap: wrap; gap: 12px 20px; min-height: 64px`. Brand and right cluster are content-sized; nav is `flex: 1` and itself `flex-wrap: wrap`. When narrow the right cluster drops to a second line (row gap 12px) and the header grows beyond 64px. No max-width: the shell is full-bleed at any width.
- **Sheet**: `margin: 0 12px 12px`, always 12px from the window edges, no max-width; `flex: 1` fills the remaining viewport height (`min-height: 100vh` root), so a short page still shows a full-height white sheet.
- **Page head**: wraps; title block `min-width: 240px`, actions wrap below when there is no room; `align-items: flex-end` bottom-aligns actions with the subline.
- **Two-column wrap**: main `flex: 999 1 560px`, aside `flex: 1 1 352px`, gap 16. While both fit (content width ≥ 928px, i.e. window ≥ about 1000px) the aside stays ≈ 352px and the main column takes everything else (wider window = wider table, aside does not grow visibly). Below that the aside wraps under the main column and both become full width. `align-items: flex-start`: columns are top-aligned and independent in height. Nothing is sticky.
- **Jobs toolbar**: tabs and search are `justify-content: space-between` and wrap (search `min-width: 220px` goes to its own line when tabs need the width; tabs themselves wrap, `white-space: nowrap` per tab).
- **Tables**: frame `overflow-x: auto`; tables have `min-width` 900 (jobs), 640 (my work), 300 (earlier visits), 420 (work by type), 480 (recent work): below that the table scrolls horizontally inside its frame instead of squeezing. `th` are `nowrap`; `td` text wraps.
- **StatStrip**: tiles `flex: 1 1 180px` wrap; the dashed dividers are zero-width flex items that stay between tiles (after a wrap a divider can sit at a line end; there is no horizontal divider between wrapped lines).
- **Passport**: container `max-width: 1080px; margin: 0 auto` (centred, 24px side padding from the root; at 1440 it is 1080 wide with free space either side). Hero wraps (`flex: 1 1 360px` name block; attest line content-sized, bottom-right while on one line). Two cards `flex: 1 1 320px` / `flex: 2 1 480px` (≈ 408 / 656 at 1080); they stack below 816px of container width. BarCell `min-width: 160px`.
- **VoicePanel**: composer `flex: 1; min-width: 0`; kbd hints wrap; reply-card buttons share the width equally (`flex: 1 1 0`, `white-space: nowrap`).
- **LinkField**: text truncates with an ellipsis.

---

## 10. Open questions

1. **Job page on the web is now a full page.** The current app shows a job as a right-hand panel of the list on wide screens (`/jobs/:id?` keeps the list mounted). web-raju-job141 is a separate page with a back link, Previous/Next, and its own two-column layout. Confirm the panel is dropped on the web.
2. **Full plate vs last four.** The table and job subline draw the full plate ("DL 3C AB 1234"); `JobSummary` exposes only `plate_last4`. Needs a full-plate field or the design falls back to the last four.
3. **Passport link path.** The artboard shows `…/w/r7Qx2mPa9`; the backend and current route use `/p/:token`. Keep `/p/` and show `…/p/{token}`?
4. **Passport data the API does not return.** `Passport` has `name`, `trade`, `count`, `rows{at, work, stamp}`. The design also needs: shop name, employer-attested count, "working since" month, a per-work-type breakdown (type label + count), and the **vehicle model** per recent row (the type's doc comment says the passport has no vehicle). Decide: extend the API or drop those parts.
5. **"Money" column header in "Work by type".** The third column header reads "Money" / "पैसा" but the cells show a bar and the job count again (12, 10, 7, 5, 4); the page promises no prices. Looks like a leftover header from a Hisaab table; should it be empty, "Share", or removed?
6. **My work rows need the job number.** The table's "No." column shows the job number (141…); `MyWork.rows` has `job_id` but no `number`. Also unclear whether rows link to the job page (no link drawn).
7. **"Show removed" state.** The button reads "Show removed" while a removed update is already visible in the timeline. Is the drawn state "removed shown" (then the label should toggle to a "Hide removed") or are removed updates always visible and the button shows something else (e.g. removed jobs/fields)? No pressed style is drawn.
8. **Sample data conflict for job 141.** On the list (J, H) job 141 is "New", due "Tomorrow", latest = the complaint; on the job page (D) the same job is Completed + Confirmed with five updates; the history answer (H) says "Status: in progress". Treated as different moments of the day; no design issue, but do not derive rules from it.
9. **Highlighted row + avatar.** On H the highlighted row background is `#ecf4f3`, the same colour as the 28px avatar, so the avatar disc disappears (only the letter shows). Accept as drawn?
10. **Lifetime of the answer state (H).** When does the row highlight and the "Earlier visits · {vehicle}" card go away: on "OK", on the next sentence, on navigation? The "With you" card is replaced by the earlier-visits card in this state; confirm it returns afterwards. Also: does the highlighted row scroll into view?
11. **Voice panel on My work.** web-raju-mywork has no voice panel in the aside (every other signed-in technician screen has one). Is voice unavailable there on the web, or was it left out to fit the page-specific cards? The `Space` / `/` shortcuts would have nothing to target.
12. **Sticky voice panel.** On the tall job page (1253px) the voice panel scrolls away with the page. Should it be `position: sticky` on the web? Not drawn.
13. **Reply card on the job page (D)** has no heard line and no buttons, while the answer card (H) has both. Is the heard line omitted for refusals, or only in this sample? Is there a dismiss affordance for the "Job closed" card (none drawn)?
14. **"Silent here" icon** is a speaker with sound waves, not a muted speaker. Intentional?
15. **Tab semantics.** Tabs are plain `<button>`s with no ARIA state; "Late" is a cross-cut of open jobs and "Completed today" is outside "Open". Is "Open" the default tab on load, and is the tab kept in the URL? Counts are shop-wide (not "mine"); confirm for a technician.
16. **Due-date rules.** Drawn: Today, Tomorrow, short weekday (Mon, Tue) for later days, `MMM d` in red for past dates. At what distance does a future date switch from weekday to `MMM d`? What is drawn when a job has no due date or no assignee (no empty cell is drawn)?
17. **Row ordering.** Jobs are drawn by number descending. The API's `at` (latest activity) could give a different order; confirm number-desc for the web table.
18. **Empty / loading / error states** for the jobs table, the "With you" card (no jobs assigned), the timeline (no updates), earlier visits (first visit), My work (no completed jobs), and an unknown passport token (404 / 429) are not drawn in this set.
19. **Previous / Next at the ends**: no disabled style drawn. Hide or disable when `prev_id` / `next_id` is null?
20. **Stat tile text size.** Text values on the job page are 20px inside the 28px/34px value span, but "Jun 2026" on the passport is the full 28px. Rule assumed: numbers and month-year at 28px, words/dates-with-weekday at 20px. Confirm.
21. **Hindi month abbreviations** differ between artboards ("12 अग" vs "12 अगस्त"; "28 नवंबर" vs "29 नवं"). Pick one formatter: suggested full month in the page subline, short form elsewhere, with one fixed short-name table.
22. **Trade label and shop icon.** "Vehicle technician" (HI "गाड़ी mechanic") and the car icon in the account pill come from the shop's trade; the mapping trade → label/icon for other trades is not defined here.
23. **Passport language.** The public page has no language toggle; which language does a signed-out visitor get (browser language, the owner's language, a `?lang=`)?
24. **Timeline dates.** Only times are drawn (single-day job). How are updates from earlier days labelled (date prefix, day separators)? Not drawn.
25. **Box sizing.** The artboards render content-box (see section 3 traps). If the app keeps a global border-box reset, the listed elements must be compensated (kbd 24, chip 30, icon tile 30, reply icon 38, link field 42, td 48 + border) to stay pixel-identical.
