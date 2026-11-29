# Design spec: mobile-shop artboards (Raju, Salim, Meena on the phone / tablet)

Source: `<repo>/canvas/{en,hi}-<name>.dc.html` for
`raju-jobs`, `raju-job141`, `salim-history`, `raju-mera-kaam`, `raju-passport`, `meena-home`, `meena-overdue`, `meena-job137`, `meena-hisaab`.
Every style string below is copied verbatim from the artboard markup with the `{{holes}}` resolved to the shipped teal default.

## 0. Ground rules that apply to every screen here

### 0.1 Fonts and document CSS (the `<helmet>` of every artboard, identical in all 18 files)

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap">
<style>body{margin:0} a{color:#0c615a}a:hover{color:#0a4f49} textarea::placeholder,input::placeholder{color:#707070}</style>
```

- Root font stack (on every root div): `font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif`. Weights used: 400, 500, 600 only.
- Serif (passport name only): `font-family: 'Instrument Serif', 'Iowan Old Style', Georgia, serif` (Tessera `type.families.display`).
- Default link colour `#0c615a` (= `primaryText`), hover `#0a4f49`. Every link drawn in these artboards overrides colour inline (`color: #141414` or `#ffffff`) and `text-decoration: none`, so the helmet rule only matters for un-styled anchors.
- Placeholder colour `#707070` (Tessera `ink-subtle`). No input is drawn in this group.
- No line-height is set on the root: text without an explicit `line-height` uses the browser `normal` (Inter ~1.21). Do not add a global line-height.

### 0.2 The primary hole values (artboard script, default `primary = #0f766e`)

The script only does colour maths (no behaviour): `mix(to,k)` = per-channel `round(c*(1-k)+to*k)`.

| Hole | Formula | Value (teal) | Used in this group |
|---|---|---|---|
| `{{primary}}` | prop | `#0f766e` | mic disc, primary button fill + border, timeline dot ring, bars, legend swatch |
| `{{primarySoft}}` | mix(white, 0.92) | `#ecf4f3` | avatar fill, In-progress badge fill, Awaiting-OK tile icon box, history note fill |
| `{{primaryLine}}` | mix(white, 0.75) | `#c3dddb` | In-progress badge border, tile icon box border, history note border |
| `{{primaryText}}` | mix(black, 0.18) | `#0c615a` | In-progress badge text/icon, Awaiting-OK tile label, "Speaking" line, history note text |
| `{{primaryTint}}` | mix(white, 0.8) | `#cfe4e2` | passport hero background |
| `{{primaryShadow}}` | string | `inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` | mic disc, primary buttons |

Other holes exist in the script (`primaryMid #3f918b`, `primaryLight #6fada8`, `primaryPale #9fc8c5`, `primaryMist #f3f8f8`, `pDarkSoft`, `pDarkLine`, `pDarkText`) but are not used by these nine artboards.

### 0.3 Literal colours and their Tessera tokens (`canvas/ds/tessera/tokens.json`, light theme)

| Literal | Tessera token | Where |
|---|---|---|
| `#101010` | `shell` | root background behind the sheet |
| `#181818` | `shell-raised` | header pill fill |
| `#2a2a2a` | `shell-line` | header pill border |
| `#ffffff` | `surface` / `on-shell` | sheet, cards, buttons; header text |
| `#a6a6a6` | `on-shell-muted` | header sub-line text + icon |
| `#141414` | `ink` | all primary text |
| `#5c5c5c` | `ink-muted` | secondary text, meta icons |
| `#707070` | `ink-subtle` | struck-through text, removed timeline dot, passport footnote |
| `#1d1a39` | `ink-display` | passport hero text |
| `#ebebeb` | `line` | card borders, row rules, dashed dividers, timeline rail |
| `#f7f7f7` | `surface-subtle` | today box, bar tracks, neutral badge / note fill |
| `#dbdbdb` | `fill-rest` | bottom-sheet grabber |
| `#f5f5fc` | `surface-page` | passport page background |
| `#f97316` | `data-orange` | "Spent on parts" bars + legend swatch |
| `#edfac5` / `#d5e5a3` / `#3b5b00` | `success-soft` / `success-line` / `success-text` | Completed, Confirmed, Paid, Employer attested, cost-OK note |
| `#fdf1ca` / `#ebd9a0` / `#8f5200` | `warning-soft` / `warning-line` / `warning-text` | Waiting for parts, Cost request, Parts-wait tile, pending-money banner |
| `#e8e8fb` / `#d2d6f5` / `#1f149e` | `info-soft` / `info-line` / `info-text` | New, Self recorded, Open tile, history icon disc |
| `#fff1f0` / `#f9d0d0` / `#c22f48` | `danger-soft` / `danger-line` / `danger-text` | Late badge, Late tile |
| `rgba(16,16,16,0.5)` | (no token; `shell` at 50 %) | scrim |
| `0 1px 2px rgba(16,16,16,0.05)` | `shadow-xs` | secondary buttons, Type disc |
| `0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)` | `shadow-md` | bottom sheets |
| primaryShadow | `shadow-primary` recoloured to teal | mic disc, primary buttons |

Radii: `6px` = `radius-sm` (badges), `8px` = `radius-md` (buttons, notes, tile icon box), `12px` = `radius-lg` (cards), `16px` = `radius-xl` (sheet top corners, passport hero), `999px` = `radius-full` (pills, avatar, discs, tracks), `4px` = `radius-xs` (month bars), `3px` (legend swatch: no token).
Type tokens that match exactly: `metric-lg` 36/40/600/-0.02em (Hisaab "Earned" value), `metric-md` 24/32/600/-0.01em (Hisaab secondary values), `display-lg` 48/48/400/-0.02em (passport name). Everything else is the mobile scale of this product (16 / 17 / 18 / 19 / 20 / 22 / 24 / 40 px) and has no Tessera type token: keep the literals. Spacing on the Tessera scale: 4, 8, 12, 16, 20, 24. Off-scale literals that must be kept: 2, 6, 10, 14, 18, 28 px. Sizes: 32 px = `control-sm` (badge height, tile icon box); 48 / 56 / 88 px touch sizes have no size token.

### 0.4 SVG conventions

Every icon is `<svg width="N" height="N" viewBox="0 0 24 24" fill="none" stroke="COLOUR" stroke-width="W" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none">`. Only N, COLOUR and W change. See section 4.

---

## 1. Screens

Frame sizes are from `canvas/canvas.json` (identical for en and hi). All shell screens have this root (only `height` changes):

```
width: 390px; height: <H>px; box-sizing: border-box; background: #101010; display: flex; flex-direction: column; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; position: relative; overflow: hidden
```

In the artboard the root is a fixed 390 x H column. In the app it is the phone/tablet column: `height: 100dvh` (the 844 px frames are exactly one viewport). Tall frames (1820, 1000, 1480, 1840) are the same column with the frame stretched so the whole body is visible: in the app the header stays put, the **body region** (the `flex: 1; min-height: 0; overflow: hidden` div, section 2 R3) becomes `overflow-y: auto`, and the voice dock (when the screen has one) stays pinned under it.

| # | Files | Canvas title | Frame | Persona | What it shows (exact state) | Proposed route + state |
|---|---|---|---|---|---|---|
| 1 | `en-raju-jobs.dc.html`, `hi-raju-jobs.dc.html` | "Job cards · shop (P0)" (hi adds " · हिं") | 390 x 844 | Raju, technician at Meena Service Centre | The shop's open job cards, idle voice dock. Header pill = "My work". Title "Open jobs · 7"; 4 of the 7 cards fit, the rest are clipped by the body (it scrolls). First card (141) is a link. | `/jobs` (technician in a team shop), voice state idle |
| 2 | `en-raju-job141.dc.html`, `hi-raju-job141.dc.html` | "Job page 141 · timeline (P0, P1.2, P1.3, P1.6)" | 390 x 1820 | Raju | Job page of job 141: back link "Jobs", job header, three badges (Completed, Confirmed, Repeat), field card, full "Updates" timeline with 6 entries showing every timeline state (opened, cost request approved, charged amount corrected, removed update, payment note, manager confirmation + lock note), idle voice dock with the on-job hint. | `/jobs/141` (`/jobs/:id`), idle. Body scrolls, dock pinned. |
| 3 | `en-salim-history.dc.html`, `hi-salim-history.dc.html` | "History answer · vehicle, Salim (P0)" | 390 x 844 | Salim, technician | The Jobs list (same content as screen 1, header name "Salim", avatar "S") with the **reply sheet open on a history answer** for a vehicle: scrim, heard sentence, history icon + title, spoken answer, "Speaking · tap to stop", one note from the open job, "Earlier visits · 2" list, primary OK. Not interactive (no hrefs). | `/jobs` with voice state `reply`, card kind `answer` / `about.kind = "history"` (sheet is state, not a route) |
| 4 | `en-raju-mera-kaam.dc.html`, `hi-raju-mera-kaam.dc.html` | "My work (P1.8)" | 390 x 1000 | Raju | "My work": back link "Jobs", three-number stat card (Completed / Attested / Self), ownership line, "Share my work page" button, list of his completed jobs with a stamp badge each. **No voice dock.** | `/my-work`. Body scrolls to the bottom of the sheet. |
| 5 | `en-raju-passport.dc.html`, `hi-raju-passport.dc.html` | "Public work page (P1.8, last)" | 390 x 1100 | Signed out / anyone with the link (Raju's public record) | Public work passport: no shell, no header, no dock. Tinted hero with serif name, two stat cards, "Work by type" bars (counts only), "Recent work" list with stamps, privacy footnote. Not interactive. | `/p/:token` (public, exists today). Fluid page: whole document scrolls. |
| 6 | `en-meena-home.dc.html`, `hi-meena-home.dc.html` | "Manager home (P1.3, P1.5, P1.6)" | 390 x 1480 | Meena, manager and owner | Manager home: header pill = "Hisaab", today box, 2 x 2 count tiles, "Awaiting your OK · 2" card (two rows with OK + "OK all"), one cost-request card (No / OK), pending-money banner, "All job cards" button, idle voice dock with the manager hint. | `/summary` today (the page is titled "Home"; consider `/home`). Idle. Body scrolls, dock pinned. |
| 7 | `en-meena-overdue.dc.html`, `hi-meena-overdue.dc.html` | "Tile list · Late (P1.3)" | 390 x 844 | Meena | The list behind the "Late" tile: back link "Home", title "Late · 2", one explaining line, two job cards (both carry the Late badge), idle dock with the "ask a count" hint. | `/summary/late` (generic `/summary/:tile` with tile in `open`, `late`, `parts`, `ok`) or `/summary?tile=late` |
| 8 | `en-meena-job137.dc.html`, `hi-meena-job137.dc.html` | "Cost request · say no (P1.6)" | 390 x 844 | Meena | Job page 137 (back link "Home", header, one badge, one timeline entry that is the pending cost request) with the **"Why not?" reason sheet open** over a scrim: three reason buttons and Cancel. Reached from the "No" button of the cost-request card on Home. | `/jobs/137` with sheet state `decision = { updateId, step: "reason" }` (router state or `?no=<updateId>`); closing returns to Home |
| 9 | `en-meena-hisaab.dc.html`, `hi-meena-hisaab.dc.html` | "Hisaab · shop (P1.10)" | 390 x 1840 | Meena | Shop Hisaab for the current month: back link "Home", title + date range, Earned card, Spent / Kept card, Pending-money row, "Month by month" double bars (6 months), "Work by type" bars, "Jobs by technician" bars, primary "Ask about your money". **No voice dock.** Header pill "Hisaab" is a plain button here (current page). | `/hisaab` (new route; manager and solo only). Body scrolls. |

Overview framing (`canvas/Main.dc.html`): "One sentence in, one line back, *saved*." Loop: 1 Tap the mic, 2 Say one sentence, 3 Tap to stop, 4 Filed and saved, 5 One line back. Raju: "Adds updates to any job card from any screen. Asks a vehicle's history. Builds his own work record." Meena: "Watches four counts and today's line. Gives one OK per finished job and answers cost requests. Nothing waits for her." Demo logins: Raju 90000 00003 / OTP 3333, Meena 90000 00002 / OTP 2222. "Phone-width screens, 390 px; a wide screen shows the same column centred. Built on the Tessera design system."

---

## 2. Layout regions

### R0 Root (shell screens 1-4, 6-9)
See section 1. `position: relative; overflow: hidden` is what anchors the scrim and bottom sheet (R6, R7).

### R1 ShellHeader (on `#101010`), identical on screens 1-4, 6-9
```
<div style="padding: 14px 20px 16px; display: flex; flex-direction: column; gap: 2px; color: #ffffff">
  <div style="display: flex; align-items: center; gap: 8px">                      <!-- row 1 -->
    <div style="flex: 1; min-width: 0; font-size: 20px; font-weight: 600">NAME</div>
    HeaderPill                                                                     <!-- section 3 -->
    Avatar                                                                         <!-- section 3 -->
  </div>
  <div style="display: flex; align-items: center; gap: 8px; color: #a6a6a6; font-size: 16px">   <!-- row 2 -->
    <svg 18 / 1.75 / #a6a6a6> car (Raju, Salim) or store (Meena)
    SHOP NAME
  </div>
</div>
```
Row 1 is 48 px tall (pill and avatar height); header total = 14 + 48 + 2 + one 16 px line + 16.

### R2 Sheet (white, rounded top), identical on all shell screens
```
flex: 1; min-height: 0; background: #ffffff; border-radius: 16px 16px 0 0; display: flex; flex-direction: column; overflow: hidden
```
Children: R3 body, then R4 dock when the screen has one.

### R3 Body (the scrolling region). Three variants: do not merge
| Variant | Verbatim style | Screens |
|---|---|---|
| Body-12 | `flex: 1; min-height: 0; overflow: hidden; padding: 20px; display: flex; flex-direction: column; gap: 12px` | raju-jobs, raju-job141, salim-history, raju-mera-kaam, meena-overdue, meena-job137 |
| Body-14 | `flex: 1; min-height: 0; overflow: hidden; padding: 20px; display: flex; flex-direction: column; gap: 14px` | meena-home |
| Body-14-tail | `flex: 1; min-height: 0; overflow: hidden; padding: 20px 20px 28px; display: flex; flex-direction: column; gap: 14px` | meena-hisaab |

In the app `overflow: hidden` becomes `overflow-y: auto` (the artboards are static frames). Children must not shrink (`flex: none` on the cards, or the column would compress them once the body scrolls).

### R4 VoiceDock (pinned footer of the sheet), screens 1, 2, 3, 6, 7, 8
```
<div style="flex: none; border-top: 1px solid #ebebeb; padding: 12px 20px 20px; background: #ffffff; display: flex; flex-direction: column; gap: 10px">
  <div style="font-size: 16px; color: #5c5c5c; text-align: center">HINT</div>
  <div style="display: grid; grid-template-columns: minmax(0, 1fr) 88px minmax(0, 1fr); align-items: start; gap: 12px">
    TypeButton     (grid column 1, justify-self: start)
    SpeakButton    (grid column 2)
    <span></span>  (empty third column: keeps the mic centred)
  </div>
</div>
```
Screens without a dock: raju-mera-kaam, meena-hisaab (sheet ends with the body), raju-passport (no shell).

### R5 Page content per screen (children of R3, top to bottom)

**raju-jobs / salim-history (under the sheet):** `ListTitle` (H1 "Open jobs · 7") then `JobCard` x 4 (141, 140, 139, 138).

**raju-job141:** `BackLink` "Jobs"; `JobHeader` (Job 141 / Sharma ji · Swift / DL 3C AB 1234); badge row `display: flex; flex-wrap: wrap; gap: 6px` (Completed, Confirmed, Repeat); `FieldCard` (5 rows); `SectionTitle` "Updates"; `TimelineItem` x 6.

**raju-mera-kaam:** `BackLink` "Jobs"; `PageTitle` "My work"; `Card` (pad 16, gap 12) containing `StatTriple`, paragraph, `Button secondary 48` (link); `RowList` (padding `2px 16px`) with `MyWorkRow` x 4.

**meena-home:** `HomeTitle` "Home"; `TodayBox`; tile grid `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px` with `CountTile` x 4 (Open, Late, Parts wait, Awaiting OK); `Card` (pad 16, gap 10) "Awaiting your OK"; `Card` (pad 16, gap 10) cost request; `PendingBanner`; `Button secondary 48` "All job cards" (full width because the column stretches it).

**meena-overdue:** `BackLink` "Home"; `PageTitle` "Late · 2"; `Paragraph`; `JobCard` x 2.

**meena-job137 (under the sheet):** `BackLink` "Home"; `JobHeader` (Job 137 / Fernandes · Pulsar, no plate line); badge row `display: flex; gap: 6px` (note: **no** `flex-wrap` here, unlike job141) with Waiting for parts; `TimelineItem` x 1 (no rail).

**meena-hisaab:** `BackLink` "Home"; title block `display: flex; flex-direction: column; gap: 2px` (H1 "Hisaab" + range `font-size: 16px; color: #5c5c5c`); `Card` (pad 20, gap 8) Earned; `Card` (pad 20, gap 8) Spent/Kept; `PendingRow` (link); `Card` (pad 20, gap 14) Month by month; `Card` (pad 20, gap 14) Work by type; `Card` (pad 20, gap 14) Jobs by technician; `Button primary 56` "Ask about your money".

### R6 Scrim (screens 3 and 8). Sibling of header and sheet, child of root
```
position: absolute; inset: 0; background: rgba(16,16,16,0.5)
```
- salim-history: a plain `<div>` (not interactive).
- meena-job137: `<a href="en-meena-home.dc.html" aria-label="Close" style="position: absolute; inset: 0; background: rgba(16,16,16,0.5)">` (tap outside closes; aria-label "Close" / "बंद करें").

The scrim covers the header and the dock too.

### R7 BottomSheet (screens 3 and 8). Last child of root, same container in both
```
position: absolute; left: 0; right: 0; bottom: 0; background: #ffffff; border-radius: 16px 16px 0 0; padding: 10px 20px 24px; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); display: flex; flex-direction: column; gap: 14px
```
First child is always the grabber: `align-self: center; width: 40px; height: 4px; border-radius: 999px; background: #dbdbdb`.

**History reply sheet (salim-history), children in order:**
1. Grabber.
2. Heard line: `<div style="display: flex; gap: 8px; font-size: 16px; color: #5c5c5c">` + mic icon 18 / 1.75 / `#5c5c5c` + `<span>` with the sentence in curly quotes.
3. Title row: `<div style="display: flex; align-items: center; gap: 14px">` = icon disc `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; flex: none; border-radius: 999px; background: #e8e8fb; border: 1px solid #d2d6f5` holding history icon 28 / 2 / `#1f149e`; then `<div style="display: flex; flex-direction: column">` with `<span style="font-size: 22px; font-weight: 600">Sharma ji · Swift</span>` and `<span style="font-size: 16px; color: #5c5c5c">Job 141</span>`.
4. Answer: `<p style="margin: 0; font-size: 19px; line-height: 1.45">`.
5. Speaking line: `<div style="display: flex; align-items: center; gap: 8px; color: #0c615a; font-size: 16px; font-weight: 500">` + volume icon 20 / 1.75 / `#0c615a` + text.
6. `Note` tone primary with wrench icon: "Raju · 10:42 · estimate ₹1,500".
7. Sub-heading: `<div style="font-size: 16px; font-weight: 600; color: #5c5c5c">Earlier visits · 2</div>`.
8. `RowList` (`border: 1px solid #ebebeb; border-radius: 12px; padding: 2px 16px`) with `VisitRow` x 2.
9. Action row: `<div style="display: flex">` holding one `Button primary 56` with `flex: 1 1 0;` prefix, check icon, "OK".

**Reason sheet (meena-job137), children in order:**
1. Grabber.
2. `<h2 style="margin: 0; font-size: 22px; font-weight: 600">Why not?</h2>`
3. `<p style="margin: 0; font-size: 16px; line-height: 1.5; color: #5c5c5c; ">137 Fernandes · Pulsar · estimate ₹350. The work does not stop.</p>`
4. `<div style="display: flex; flex-direction: column; gap: 10px">` with three `Button secondary 56 left` ("Customer said no", "Amount is wrong", "Not needed"), no icons.
5. `Button ghost 48` "Cancel" (stretches full width in the column).

### R8 Passport page (raju-passport). Fluid public page, no shell
Root:
```
width: 390px; height: 1100px; box-sizing: border-box; background: #f5f5fc; padding: 20px; display: flex; flex-direction: column; gap: 14px; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414
```
No `position`, no `overflow`. In the app: `min-height: 100dvh`, width 100 % (the artboard is 390; see open questions for a max-width on tablets), document scroll.
Children: `PassportHero`; stat grid `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px` with `PassportStat` x 2; `Card` (pad 20, gap 14) "Work by type" with `BarRow` x 5; `Card` (pad 20, gap 6) "Recent work" with `PassportWorkRow` x 3; footnote `<p style="margin: 0; font-size: 16px; line-height: 1.5; color: #707070; text-align: center">`.

---

## 3. Component inventory

Screens are abbreviated: RJ raju-jobs, J141 raju-job141, SH salim-history, MK raju-mera-kaam, PP raju-passport, MH meena-home, MO meena-overdue, J137 meena-job137, HS meena-hisaab.

### 3.1 HeaderPill (RJ, J141, SH, MK, MH, MO, J137, HS)
```
display: inline-flex; align-items: center; gap: 8px; height: 48px; padding: 0 16px; box-sizing: border-box; border-radius: 999px; background: #181818; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 16px; font-weight: 500; text-decoration: none; cursor: pointer
```
Inner: icon 20 / 1.75 / `#ffffff` + label.
- Variant "My work" (technician: Raju, Salim): shield-check icon, label "My work" / "मेरा काम". `<a>` to My work on RJ, J141; `<button type="button">` on SH and on MK (the current page).
- Variant "Hisaab" (manager: Meena): bar-chart icon, label "Hisaab" / "हिसाब". `<a>` to Hisaab on MH, MO, J137; `<button type="button">` on HS (the current page).
- No active / pressed style is drawn: the pill looks the same on its own page.

### 3.2 Avatar (account menu button) (same screens)
```
display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background: #ecf4f3; color: #141414; border: 0; font-family: inherit; font-size: 18px; font-weight: 600; text-decoration: none; cursor: pointer
```
`<button type="button" aria-label="Account menu">` with the first letter of the name ("R", "S", "M"). The aria-label is "Account menu" in the Hindi artboards as well.

### 3.3 BackLink (J141, MK, MO, J137, HS)
```
align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; height: 48px; margin: -8px 0 -4px -6px; padding-right: 8px; color: #141414; text-decoration: none; font-size: 16px; font-weight: 500
```
Inner: chevron-left 22 / 1.75 / `#141414` + label. Labels: "Jobs" (J141, MK) and "Home" (MO, J137, HS). Both labels are identical in Hindi artboards ("Jobs", "Home").

### 3.4 Headings (near-duplicates: keep apart)
| Name | Verbatim | Screens |
|---|---|---|
| ListTitle (H1) | `margin: 0; font-size: 22px; font-weight: 600` with count child `<span style="color: #5c5c5c; font-weight: 500">· 7</span>` (a normal space separates label and span) | RJ, SH |
| HomeTitle (H1) | `margin: 0; font-size: 22px; line-height: 1.3; font-weight: 600; color: #141414` | MH |
| PageTitle (H1) | `margin: 0; font-size: 24px; line-height: 1.3; font-weight: 600; color: #141414` | J141, MK, MO, J137, HS |
| SheetTitle (H2) | `margin: 0; font-size: 22px; font-weight: 600` | J137 sheet |
| SectionTitle | `font-size: 17px; font-weight: 600; margin-top: 6px` | J141 "Updates" |
| CardTitle | `font-size: 17px; font-weight: 600` | MH, HS, PP cards |

Differences: ListTitle has no `line-height` and no `color` (inherits `#141414`, normal line-height); HomeTitle is the same size with `line-height: 1.3`. PageTitle is 24 px. On MO the count is inside the H1 text ("Late · 2", one text node, all ink), whereas on RJ the count is a muted weight-500 span.

### 3.5 JobHeader (J141, J137)
```
<div style="display: flex; flex-direction: column; gap: 4px">
  <span style="font-size: 16px; font-weight: 600; color: #5c5c5c">Job 141</span>
  <h1 PageTitle>Sharma ji · Swift</h1>
  <span style="font-size: 16px; color: #5c5c5c">DL 3C AB 1234</span>     <!-- J141 only; absent on J137 -->
</div>
```

### 3.6 Paragraph
- `margin: 0; font-size: 16px; line-height: 1.5; color: #5c5c5c; ` (MK ownership line, MO explanation, J137 sheet sub-line).
- Passport footnote: `margin: 0; font-size: 16px; line-height: 1.5; color: #707070; text-align: center` (PP).

### 3.7 Badge (all shell screens + PP)
Base (identical for every tone; only the three colours change):
```
display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; box-sizing: border-box; border-radius: 6px; border: 1px solid <LINE>; background: <SOFT>; color: <TEXT>; font-size: 16px; font-weight: 500; white-space: nowrap
```
Inner: icon 16 / stroke-width 2 / stroke = TEXT, then label.

| Tone | LINE / SOFT / TEXT | Label (EN / HI) | Icon | Screens |
|---|---|---|---|---|
| info | `#d2d6f5` / `#e8e8fb` / `#1f149e` | New / नया | plus | RJ, SH, J141 |
| info | same | Self recorded / खुद दर्ज | user-check | MK, PP |
| primary | `#c3dddb` / `#ecf4f3` / `#0c615a` | In progress / काम चालू | wrench | RJ, SH, J141, MO |
| warning | `#ebd9a0` / `#fdf1ca` / `#8f5200` | Waiting for parts / Parts का wait | package | RJ, SH, MO, J137 |
| warning | same | Cost request / खर्चे की मंज़ूरी | indian-rupee | MH, J137 |
| danger | `#f9d0d0` / `#fff1f0` / `#c22f48` | Late / Late | triangle-alert | RJ, SH, MO |
| success | `#d5e5a3` / `#edfac5` / `#3b5b00` | Completed / Complete | check | J141 |
| success | same | Confirmed / Confirm | shield-check | J141 |
| success | same | Paid / मिले | wallet | J141 |
| success | same | Employer attested / मालिक की पुष्टि | shield-check | J141, MK, PP |
| neutral | `#ebebeb` / `#f7f7f7` / `#5c5c5c` | Repeat / दोबारा | rotate-ccw | J141 |
| neutral | same | Removed / हटाया | x | J141 |

Badge rows: `display: flex; flex-wrap: wrap; gap: 6px` (cards, job header on J141, timeline). J137's header badge row is `display: flex; gap: 6px` (no wrap). MH's cost-request card wraps its badge in `display: flex; align-items: center; gap: 8px`. In MK / PP rows the badge sits in a bare `<div>` (block, so the inline-flex badge hugs its content).

### 3.8 JobCard (RJ, SH, MO)
```
<a|div style="display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff; text-decoration: none; color: #141414">
  <div style="display: flex; align-items: baseline; gap: 10px">
    <span style="font-size: 16px; font-weight: 600; color: #5c5c5c; font-variant-numeric: tabular-nums">141</span>
    <span style="font-size: 18px; font-weight: 600">Sharma ji · Swift</span>
  </div>
  <div style="font-size: 16px; color: #141414">Brake se awaaz aa rahi hai</div>
  <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; font-size: 16px; color: #5c5c5c">
    <span style="display: inline-flex; align-items: center; gap: 6px"><svg user 18/1.75/#5c5c5c> Raju</span>
    <span style="display: inline-flex; align-items: center; gap: 6px"><svg calendar 18/1.75/#5c5c5c> Due tomorrow</span>
  </div>
  <div style="display: flex; flex-wrap: wrap; gap: 6px"> Badge… </div>
</a|div>
```
The whole card is the tap target (the first card on RJ is an `<a>`; the others are `<div>` only because the prototype has no target for them). No hover / pressed state is drawn. Badge order: status badge first, then Late. The due text stays `#5c5c5c` even when the job is late (the Late badge carries the alert).

### 3.9 Card (generic white card). Variants by padding / gap; all share `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px;`
| Variant | Verbatim | Screens |
|---|---|---|
| Card 16/12 | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 12px; ` | MK stat card |
| Card 16/10 | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 10px; ` | MH Awaiting-OK card, MH cost-request card |
| Card 20/8 | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 8px; ` | HS Earned, HS Spent/Kept |
| Card 20/14 | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 14px; ` | HS three chart cards, PP Work by type |
| Card 20/6 | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 6px; ` | PP Recent work |
| Card 14/2 (PassportStat) | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 2px; ` | PP two stats |

CardHeader (title + optional subtitle), used in HS and PP: `<div style="display: flex; flex-direction: column; gap: 2px">` with `<span style="font-size: 17px; font-weight: 600">TITLE</span>` and optionally `<span style="font-size: 16px; color: #5c5c5c">SUBTITLE</span>`. PP headers have no subtitle. MH's Awaiting-OK header instead is `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px">` with only the 17/600 span.

### 3.10 RowList (bordered list container). Two paddings: do not merge
- `border: 1px solid #ebebeb; border-radius: 12px; padding: 4px 16px` : J141 FieldCard (inner `<div style="display: flex; flex-direction: column">`).
- `border: 1px solid #ebebeb; border-radius: 12px; padding: 2px 16px` : SH earlier-visits list, MK jobs list.
Rows are separated by `border-top: 1px solid #ebebeb` on every row except the first.

### 3.11 FieldRow (J141 FieldCard)
First row: `display: flex; gap: 12px; padding: 10px 0;  align-items: baseline` ; later rows: `display: flex; gap: 12px; padding: 10px 0; border-top: 1px solid #ebebeb; align-items: baseline`.
- Label: `flex: none; width: 104px; font-size: 16px; color: #5c5c5c`
- Value: `flex: 1; min-width: 0; font-size: 16px; font-weight: 500; color: #141414` (text, or a Badge for Payment).
Rows drawn: Assigned, Due, Complaint, Total, Payment.

### 3.12 TimelineItem (J141, J137)
```
<div style="position: relative; display: flex; gap: 14px; padding-bottom: 18px">
  <span style="position: absolute; left: 7px; top: 22px; bottom: -6px; width: 2px; background: #ebebeb"></span>   <!-- rail: omitted on the LAST item -->
  <span style="flex: none; width: 16px; height: 16px; margin-top: 3px; border-radius: 999px; background: #ffffff; border: 3px solid #0f766e; box-sizing: border-box"></span>   <!-- dot -->
  <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px">
    <div style="display: flex; gap: 8px; font-size: 16px">
      <span style="font-weight: 600">AUTHOR</span><span style="color: #5c5c5c">HH:MM</span>
    </div>
    …body parts (any subset, in this order of appearance)…
  </div>
</div>
```
The items are direct children of the body, so the body's 12 px gap sits between them and the rail's `bottom: -6px` bridges half of it (rail of item N ends 6 px below its box; the next dot starts 12 + 3 px lower).

Dot variants: live `border: 3px solid #0f766e`; removed `border: 3px solid #707070`.

Body parts:
| Part | Verbatim | Example |
|---|---|---|
| Text (said sentence or system line) | `font-size: 17px; line-height: 1.45; ` | "Opened the job card"; quoted transcript in curly quotes |
| Text, removed | `font-size: 17px; line-height: 1.45; text-decoration: line-through; color: #707070;` | "“1500 rupaye liye”" |
| Meta line | `font-size: 16px; color: #5c5c5c` | "Estimate ₹1,500 · not added to total", "Payment note · total stays ₹1,200", "Removed by Salim, 12:16", lock note |
| AmountChange | `<span style="display: flex; align-items: center; gap: 8px; font-size: 16px">` = `<span style="color: #5c5c5c">Charged</span>` + `<span style="text-decoration: line-through; color: #707070">₹1,500</span>` + chevron-right 16 / 1.75 / `#5c5c5c` + `<span style="font-weight: 600">₹1,200</span>` | corrected charge |
| Badge row | `display: flex; flex-wrap: wrap; gap: 6px` | status / payment / stamps |
| Note | section 3.13 | decision, amount change |

The six states drawn on J141, in order (oldest first):
1. Meena 10:05: Text "Opened the job card" + Badge New.
2. Raju 10:42: Text (transcript) + Meta "Estimate ₹1,500 · not added to total" + Badge In progress + Note success (check) "Cost request · OK by Meena, 10:50".
3. Raju 12:10: Text (transcript) + AmountChange (Charged ~~₹1,500~~ > ₹1,200) + Badge Completed + Note neutral (pencil) "Amount changed by Raju, 12:11".
4. Salim 12:15 (removed; grey dot): Text removed + Badge Removed + Meta "Removed by Salim, 12:16".
5. Raju 12:20: Text (transcript) + Meta "Payment note · total stays ₹1,200" + Badge Paid.
6. Meena 18:05 (last; no rail): no Text; Badge row (Confirmed, Employer attested) + Meta "Only Meena can change this job now. Anyone can still note a payment."

J137's single item: Deepak 11:20, Text (transcript), Badge Cost request (warning, pending: no Note yet), no rail.
Order of parts differs between states (in state 4 the Badge row comes before the Meta; in states 2 and 5 the Meta comes before the Badge row; in state 6 the Badge row comes before the Meta): reproduce per state as drawn.

### 3.13 Note (inline callout) (J141, SH)
```
display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 8px; background: <SOFT>; border: 1px solid <LINE>; color: <TEXT>; font-size: 16px; line-height: 1.4
```
Inner: icon 18 / 1.75 / TEXT + `<span>` text.
- success: `#edfac5` / `#d5e5a3` / `#3b5b00`, check icon (cost request approved).
- neutral: `#f7f7f7` / `#ebebeb` / `#5c5c5c`, pencil icon (amount changed).
- primary: `#ecf4f3` / `#c3dddb` / `#0c615a`, wrench icon (history sheet: latest update of the open job).
No "sent back" (rejected cost request) note is drawn in this group (open question).

### 3.14 Buttons
Shared tail of all buttons: `font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; `. Icons inside buttons: 20 / stroke-width 2 / stroke = label colour, before the label, `gap: 8px`. Rendered as `<button type="button">` or `<a>`; identical look.

| Variant | Verbatim style | Used |
|---|---|---|
| Primary 56 | ` display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; ` | MH "OK all" (check), HS "Ask about your money" (mic), SH "OK" (check; with `flex: 1 1 0;` prefixed) |
| Secondary 48 | ` display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 48px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; ` | MK "Share my work page" (link icon), MH row "OK" (check), MH "All job cards" (list), MH cost card "No" (x) and "OK" (check), both with `flex: 1 1 0;` prefixed |
| Secondary 56 left | Secondary 48 string with `height: 56px` and `justify-content: flex-start` appended at the end (after `white-space: nowrap; `): ` display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; justify-content: flex-start` | J137 sheet reasons (no icon) |
| Ghost 48 | ` display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 48px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: transparent; color: #141414; border: 1px solid transparent; font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; ` | J137 sheet "Cancel" |

Width: buttons are `inline-flex` but sit in column flex containers, so they stretch to the container width ("OK all", "All job cards", "Share my work page", "Ask about your money", reasons, Cancel). The row "OK" buttons on MH are content-width at the right of the row. The cost-card pair is `display: flex; gap: 10px` with each `flex: 1 1 0`.
No hover, pressed, focus, disabled or loading state is drawn for any button in this group (open question; Tessera gives `surface-hover #f0f0f0` for secondary hover and a 2 px focus ring offset 2 px).

### 3.15 VoiceDock controls (RJ, J141, SH, MH, MO, J137)
TypeButton (`<a>` or `<button type="button">`):
```
justify-self: start; display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: #141414; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer
```
- disc: `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 999px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05)` with keyboard icon 24 / 1.75 / `#141414`
- label: `font-size: 16px; font-weight: 500` "Type" / "लिखें"

SpeakButton (`<a>` or `<button type="button">`):
```
display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: #141414; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer
```
- disc: `display: inline-flex; align-items: center; justify-content: center; width: 88px; height: 88px; border-radius: 999px; background: #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` with mic icon 36 / 2 / `#ffffff`
- label: `font-size: 16px; font-weight: 600` "Speak" / "बोलिए"

Only the idle state is drawn here (listening / thinking / no-mic / network states belong to the voice-loop artboards). Hint line: `font-size: 16px; color: #5c5c5c; text-align: center`, text per screen (section 5).

### 3.16 VisitRow (SH sheet)
First: `display: flex; align-items: center; gap: 12px; padding: 10px 0; ` ; later: `display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #ebebeb;`
- date `flex: none; width: 76px; font-size: 16px; color: #5c5c5c`
- work `flex: 1; min-width: 0; font-size: 16px; font-weight: 500`
- amount `font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap`

### 3.17 StatTriple (MK)
`<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px">`
- first cell: `display: flex; flex-direction: column; gap: 2px; `
- 2nd, 3rd cell: `display: flex; flex-direction: column; gap: 2px; border-left: 1px dashed #ebebeb; padding-left: 12px`
- label `font-size: 16px; color: #5c5c5c`; value `font-size: 24px; font-weight: 600; font-variant-numeric: tabular-nums`

Near-duplicate, PassportStat value (PP): `font-size: 24px; font-weight: 600` (no tabular-nums, no line-height). Near-duplicate, HS StatPair value: `font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums` (= Tessera `metric-md`).

### 3.18 MyWorkRow (MK)
First: `display: flex; flex-direction: column; gap: 6px; padding: 12px 0; ` ; later: `display: flex; flex-direction: column; gap: 6px; padding: 12px 0; border-top: 1px solid #ebebeb;`
```
<div style="display: flex; gap: 8px; align-items: baseline">
  <span style="font-size: 16px; font-weight: 600; color: #5c5c5c">141</span>
  <span style="font-size: 17px; font-weight: 600">Swift</span>
  <span style="flex: 1"></span>
  <span style="font-size: 16px; color: #5c5c5c">Today</span>
</div>
<span style="font-size: 16px">naye brake pad laga diye</span>
<div> Badge (Self recorded | Employer attested) </div>
```
Note the job number here has no `tabular-nums` (JobCard's has).

### 3.19 PassportWorkRow (PP)
Wrapper `<div>` (no style) inside Card 20/6. First row: `display: flex; flex-direction: column; gap: 6px; padding: 12px 0; ` ; later: same + `border-top: 1px solid #ebebeb;`
- work `font-size: 17px; font-weight: 500`
- meta `font-size: 16px; color: #5c5c5c` ("Swift · Nov 2026")
- `<div>` Badge
Differences from MyWorkRow: no number, no customer, work line is 17/500 and comes first, date is month + year.

### 3.20 PassportHero (PP)
```
<div style="padding: 28px 24px; border-radius: 16px; background: #cfe4e2; display: flex; flex-direction: column; gap: 10px">
  <span style="display: inline-flex; align-items: center; gap: 8px; font-size: 16px; color: #1d1a39"><svg shield-check 18/1.75/#1d1a39> Work record · KaamKosh</span>
  <span style="font-family: 'Instrument Serif', 'Iowan Old Style', Georgia, serif; font-size: 48px; line-height: 48px; letter-spacing: -0.02em; color: #1d1a39">Raju</span>
  <span style="font-size: 17px; color: #1d1a39">Vehicle technician · since Jun 2026</span>
</div>
```

### 3.21 BarRow (single bar with label) (PP Work by type; HS Work by type, Jobs by technician)
```
<div style="display: flex; flex-direction: column; gap: 6px">
  <div style="display: flex; align-items: baseline; gap: 8px">
    <span style="flex: 1; font-size: 16px; font-weight: 500">Service</span>
    <span style="font-size: 16px; color: #5c5c5c">18 jobs</span>
    <span style="font-size: 16px; font-weight: 600; width: 84px; text-align: right">₹41,400</span>
  </div>
  <div style="height: 10px; border-radius: 999px; background: #f7f7f7">
    <div style="width: 100%; height: 10px; border-radius: 999px; background: #0f766e"></div>
  </div>
</div>
```
PP variant: the 84 px amount span is present but **empty** (no prices on the public page); it still reserves the 84 px + 8 px gap, so the "N jobs" text sits 92 px from the right edge. Keep the empty span.

### 3.22 MonthRow (double bar) (HS Month by month)
```
<div style="display: flex; align-items: center; gap: 10px">
  <span style="flex: none; width: 80px; font-size: 16px; color: #5c5c5c">Jun</span>
  <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px">
    <div style="display: flex; align-items: center; gap: 8px">
      <div style="flex: 1; height: 14px"><div style="width: 79%; height: 14px; border-radius: 4px; background: #0f766e"></div></div>
      <span style="flex: none; width: 76px; text-align: right; font-size: 16px; font-weight: 500; font-variant-numeric: tabular-nums">₹1,28,000</span>
    </div>
    <div style="display: flex; align-items: center; gap: 8px">
      <div style="flex: 1; height: 14px"><div style="width: 25%; height: 14px; border-radius: 4px; background: #f97316"></div></div>
      <span style="flex: none; width: 76px; text-align: right; font-size: 16px; font-weight: 500; font-variant-numeric: tabular-nums">₹41,000</span>
    </div>
  </div>
</div>
```
No track fill behind the month bars (unlike BarRow). Legend above the rows: `<div style="display: flex; gap: 16px">` with two `<span style="display: inline-flex; align-items: center; gap: 6px; font-size: 16px; color: #5c5c5c">` each starting with a swatch `width: 12px; height: 12px; border-radius: 3px; background: #0f766e` (Earned) / `background: #f97316` (Spent on parts).

### 3.23 Hisaab money blocks (HS)
- Earned card (Card 20/8): CardHeader "Earned this month"; value `font-size: 36px; line-height: 40px; font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums`; sub-line `font-size: 16px; color: #5c5c5c`; comparison row `border-top: 1px dashed #ebebeb; padding-top: 10px; display: flex; justify-content: space-between; font-size: 16px` with `<span style="color: #5c5c5c">October</span>` and `<span style="font-weight: 600">₹1,61,300</span>`.
- StatPair (Card 20/8): `<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px">`; first cell `display: flex; flex-direction: column; gap: 4px`; second cell `display: flex; flex-direction: column; gap: 4px; border-left: 1px dashed #ebebeb; padding-left: 16px`; label `font-size: 16px; color: #5c5c5c`; value `font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums`.
- PendingRow (link card):
```
<a style="display: flex; align-items: center; gap: 12px; padding: 16px 20px; border-radius: 12px; background: #ffffff; border: 1px solid #ebebeb; text-decoration: none; color: #141414">
  <span style="display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex: none; border-radius: 999px; background: #fdf1ca; border: 1px solid #ebd9a0"><svg clock 22/2/#8f5200></span>
  <div style="flex: 1; display: flex; flex-direction: column; gap: 2px">
    <span style="font-size: 16px; color: #5c5c5c">Pending money</span>
    <span style="font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums">₹9,300</span>
  </div>
  <span style="font-size: 16px; color: #5c5c5c">4 jobs</span>
  <svg chevron-right 20/1.75/#141414>
</a>
```

### 3.24 PendingBanner (MH). Near-duplicate of PendingRow: different look
```
<a style="display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 12px; background: #fdf1ca; border: 1px solid #ebd9a0; text-decoration: none; color: #141414">
  <svg clock 22/1.75/#8f5200>
  <span style="flex: 1; font-size: 16px; font-weight: 500">Pending money</span>
  <span style="font-size: 17px; font-weight: 600">₹9,300 · 4 jobs</span>
  <svg chevron-right 20/1.75/#141414>
</a>
```
Differences vs PendingRow: amber fill (not white), padding `14px 16px` (not `16px 20px`), bare clock icon at stroke 1.75 (not a 44 px disc with stroke 2), amount and count in one 17/600 string joined by " · " (not a 24 px value + separate muted count).

### 3.25 TodayBox (MH)
```
<div style="padding: 16px; border-radius: 12px; background: #f7f7f7; display: flex; flex-direction: column; gap: 4px">
  <span style="font-size: 16px; color: #5c5c5c">Today · Sat, Nov 28</span>
  <span style="font-size: 18px; line-height: 1.45; font-weight: 500">2 jobs completed, 6 updates, 1 new job.</span>
</div>
```

### 3.26 CountTile (MH)
```
display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 16px; min-height: 120px; box-sizing: border-box; border-radius: 12px; border: 1px solid #ebebeb; background: #ffffff; text-decoration: none; color: #141414; font-family: inherit; text-align: left; cursor: pointer
```
- label row: `display: inline-flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 500; color: <TEXT>`
- icon box: `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: <SOFT>; border: 1px solid <LINE>` with icon 18 / 2 / TEXT
- number: `font-size: 40px; line-height: 44px; font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums`

| Tile | TEXT / SOFT / LINE | Icon | Label EN / HI | Element |
|---|---|---|---|---|
| Open | `#1f149e` / `#e8e8fb` / `#d2d6f5` | list | Open / खुले | `<button type="button">` |
| Late | `#c22f48` / `#fff1f0` / `#f9d0d0` | triangle-alert | Late / Late | `<a>` to the Late list |
| Parts wait | `#8f5200` / `#fdf1ca` / `#ebd9a0` | package | Parts wait / Parts का wait | `<button type="button">` |
| Awaiting OK | `#0c615a` / `#ecf4f3` / `#c3dddb` | shield-check | Awaiting OK / OK बाक़ी | `<button type="button">` |

No selected / pressed / zero-count state is drawn.

### 3.27 ConfirmRow (MH Awaiting-OK card)
Rows live in a bare `<div>`; every row (including the first) has the top rule:
```
<div style="display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid #ebebeb">
  <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px">
    <span style="font-size: 17px; font-weight: 600"><span style="color: #5c5c5c">134</span> Reddy ji · i20</span>
    <span style="font-size: 16px; color: #5c5c5c">Salim · ₹2,800</span>
  </div>
  Button secondary 48 (check, "OK")
</div>
```
Below the rows: Button primary 56 "OK all", then `<span style="font-size: 16px; color: #5c5c5c; text-align: center">Or say “Sab theek hai”</span>` (a span stretched by the column, so `text-align: center` applies).

### 3.28 CostRequestCard (MH)
Card 16/10 containing: badge wrapper `display: flex; align-items: center; gap: 8px` with Badge warning "Cost request"; `<span style="font-size: 17px; font-weight: 600"><span style="color: #5c5c5c">137</span> Fernandes · Pulsar</span>`; `<span style="font-size: 17px; line-height: 1.45">“…transcript…”</span>`; `<span style="font-size: 16px; color: #5c5c5c">Deepak · estimate ₹350 · work is not waiting</span>`; `<div style="display: flex; gap: 10px">` with Button secondary 48 `flex: 1 1 0` "No" (x) and "OK" (check).

### 3.29 BottomSheet, Scrim, Grabber: see R6 / R7.

---

## 4. Icons

All: `viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"`. "Size / stroke-width / stroke" combinations are every use in this group.

| # | Name (lucide name if recognised) | Inner markup (verbatim) | Uses: size / stroke-width / stroke (where) |
|---|---|---|---|
| 1 | shield-check | `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>` | 20 / 1.75 / `#ffffff` (HeaderPill My work); 16 / 2 / `#3b5b00` (badges Confirmed, Employer attested); 18 / 2 / `#0c615a` (Awaiting-OK tile); 18 / 1.75 / `#1d1a39` (passport eyebrow) |
| 2 | car (custom, simplified; not lucide's path) | `<path d="M19 17h2v-4.5a1 1 0 0 0-.4-.8L18 10l-2-4H8L6 10l-2.6 1.7a1 1 0 0 0-.4.8V17h2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5M6 10h12"/>` | 18 / 1.75 / `#a6a6a6` (header sub-line, Raju and Salim) |
| 3 | store (custom) | `<path d="M3 9 4.5 4h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"/><path d="M5 13v8h14v-8"/><path d="M10 21v-5h4v5"/>` | 18 / 1.75 / `#a6a6a6` (header sub-line, Meena) |
| 4 | bar-chart (chart-column-like, custom) | `<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>` | 20 / 1.75 / `#ffffff` (HeaderPill Hisaab) |
| 5 | user (custom user-round) | `<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>` | 18 / 1.75 / `#5c5c5c` (JobCard assignee) |
| 6 | calendar (simplified) | `<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>` | 18 / 1.75 / `#5c5c5c` (JobCard due) |
| 7 | plus | `<path d="M5 12h14M12 5v14"/>` | 16 / 2 / `#1f149e` (badge New) |
| 8 | wrench | `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>` | 16 / 2 / `#0c615a` (badge In progress); 18 / 1.75 / `#0c615a` (history Note) |
| 9 | package | `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12M7.5 4.27l9 5.15"/>` | 16 / 2 / `#8f5200` (badge Waiting for parts); 18 / 2 / `#8f5200` (Parts-wait tile) |
| 10 | triangle-alert | `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>` | 16 / 2 / `#c22f48` (badge Late); 18 / 2 / `#c22f48` (Late tile) |
| 11 | keyboard | `<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>` | 24 / 1.75 / `#141414` (dock Type) |
| 12 | mic | `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>` | 36 / 2 / `#ffffff` (dock Speak); 18 / 1.75 / `#5c5c5c` (reply-sheet heard line); 20 / 2 / `#ffffff` (button "Ask about your money") |
| 13 | chevron-left | `<path d="m15 18-6-6 6-6"/>` | 22 / 1.75 / `#141414` (BackLink) |
| 14 | chevron-right | `<path d="m9 18 6-6-6-6"/>` | 16 / 1.75 / `#5c5c5c` (AmountChange arrow); 20 / 1.75 / `#141414` (PendingBanner, PendingRow) |
| 15 | check | `<path d="M20 6 9 17l-5-5"/>` | 16 / 2 / `#3b5b00` (badge Completed); 18 / 1.75 / `#3b5b00` (success Note); 20 / 2 / `#ffffff` (primary OK, OK all); 20 / 2 / `#141414` (secondary OK) |
| 16 | x | `<path d="M18 6 6 18M6 6l12 12"/>` | 16 / 2 / `#5c5c5c` (badge Removed); 20 / 2 / `#141414` (button No) |
| 17 | rotate-ccw | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>` | 16 / 2 / `#5c5c5c` (badge Repeat) |
| 18 | history (rotate-ccw + clock hands) | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>` | 28 / 2 / `#1f149e` (reply-sheet icon disc) |
| 19 | wallet | `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>` | 16 / 2 / `#3b5b00` (badge Paid) |
| 20 | pencil | `<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>` | 18 / 1.75 / `#5c5c5c` (neutral Note) |
| 21 | volume-2 (custom path) | `<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6M19.4 18.4a9 9 0 0 0 0-12.8"/>` | 20 / 1.75 / `#0c615a` (Speaking line) |
| 22 | link | `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>` | 20 / 2 / `#141414` (Share my work page) |
| 23 | user-check (custom) | `<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="m16 11 2 2 4-4"/>` | 16 / 2 / `#1f149e` (badge Self recorded) |
| 24 | list | `<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>` | 18 / 2 / `#1f149e` (Open tile); 20 / 2 / `#141414` (All job cards) |
| 25 | indian-rupee | `<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3M9 13c6.67 0 6.67-10 0-10"/>` | 16 / 2 / `#8f5200` (badge Cost request) |
| 26 | clock | `<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>` | 22 / 1.75 / `#8f5200` (PendingBanner); 22 / 2 / `#8f5200` (PendingRow disc) |

Stroke-width rule visible in the set: 2 inside badges, tiles, buttons, the mic disc and icon discs; 1.75 for inline / chrome icons (header, back link, meta, notes, chevrons, dock Type). Several paths are merged or simplified versions of lucide icons (2, 3, 4, 5, 6, 21, 23): inline them verbatim rather than importing from `lucide-react`, or the shapes will differ.

---

## 5. Strings

### 5.1 UI strings (labels, headings, buttons, hints, aria)

`{…}` marks a value inserted from data.

| Key (proposed) | EN | HI | Where |
|---|---|---|---|
| `shell.accountMenu` (aria-label) | Account menu | Account menu (same in hi artboards) | Avatar, all shell screens |
| `nav.myWork` | My work | मेरा काम | HeaderPill (technician); PageTitle on MK |
| `nav.hisaab` | Hisaab | हिसाब | HeaderPill (manager); PageTitle on HS |
| `nav.back.jobs` | Jobs | Jobs | BackLink J141, MK |
| `nav.back.home` | Home | Home | BackLink MO, J137, HS |
| `dock.type` | Type | लिखें | VoiceDock |
| `dock.speak` | Speak | बोलिए | VoiceDock |
| `dock.hint.jobs` | Say: whose job, what you did, how much | बोलिए: किसका काम, क्या किया, कितने पैसे | Dock on RJ, SH, J137 |
| `dock.hint.job` | Speak here, no name needed | यहाँ बोलिए, नाम ज़रूरी नहीं | Dock on J141 |
| `dock.hint.home` | Ask a count, or say “Sab theek hai” | गिनती पूछिए, या बोलिए “सब ठीक है” | Dock on MH |
| `dock.hint.late` | Ask: “Kitne job late hain?” | पूछिए: “कितने job late हैं?” | Dock on MO |
| `jobs.open.title` | Open jobs | खुले job | ListTitle RJ, SH (followed by muted "· {n}") |
| `due.tomorrow` | Due tomorrow | कल तक | JobCard |
| `due.today` | Due today | आज तक | JobCard |
| `due.onDate` | Due {Nov 26} | {26 नवंबर} तक | JobCard |
| `due.onWeekday` | Due {Mon} | {सोम} तक | JobCard |
| `status.new` | New | नया | Badge |
| `status.inProgress` | In progress | काम चालू | Badge |
| `status.waitingParts` | Waiting for parts | Parts का wait | Badge |
| `status.completed` | Completed | Complete | Badge; MK stat label |
| `badge.late` | Late | Late | Badge; tile label; MO title "Late · {n}" |
| `badge.confirmed` | Confirmed | Confirm | Badge J141 |
| `badge.repeat` | Repeat | दोबारा | Badge J141 |
| `badge.paid` | Paid | मिले | Badge J141 |
| `badge.removed` | Removed | हटाया | Badge J141 |
| `badge.costRequest` | Cost request | खर्चे की मंज़ूरी | Badge MH, J137 |
| `stamp.employer` | Employer attested | मालिक की पुष्टि | Badge J141, MK, PP; PP stat label |
| `stamp.self` | Self recorded | खुद दर्ज | Badge MK, PP |
| `job.numberTitle` | Job {141} | Job {141} | JobHeader; reply sheet subtitle |
| `job.field.assigned` | Assigned | किसके पास | FieldRow |
| `job.field.due` | Due | कब तक | FieldRow |
| `job.field.complaint` | Complaint | शिकायत | FieldRow |
| `job.field.total` | Total | कुल | FieldRow |
| `job.field.payment` | Payment | पेमेंट | FieldRow |
| `job.updates` | Updates | Updates | SectionTitle J141 |
| `timeline.opened` | Opened the job card | Job card खोला | Timeline state 1 |
| `timeline.estimateNotAdded` | Estimate {₹1,500} · not added to total | खर्चा {₹1,500} · कुल में नहीं जुड़ा | Timeline state 2 |
| `timeline.costOkBy` | Cost request · OK by {Meena}, {10:50} | खर्चे की मंज़ूरी · {Meena} ने OK किया, {10:50} | Note success |
| `timeline.charged` | Charged | लिया | AmountChange label |
| `timeline.amountChangedBy` | Amount changed by {Raju}, {12:11} | Amount {Raju} ने बदला, {12:11} | Note neutral |
| `timeline.removedBy` | Removed by {Salim}, {12:16} | {Salim} ने हटाया, {12:16} | Timeline state 4 |
| `timeline.paymentNote` | Payment note · total stays {₹1,200} | पेमेंट नोट · कुल {₹1,200} ही रहा | Timeline state 5 |
| `timeline.lockedNote` | Only {Meena} can change this job now. Anyone can still note a payment. | अब ये job सिर्फ़ {Meena} बदल सकती हैं। पेमेंट कोई भी लिख सकता है। | Timeline state 6 |
| `reply.speaking` | Speaking · tap to stop | बोल रहा है · रोकने के लिए tap करें | SH sheet |
| `reply.history.note` | {Raju} · {10:42} · estimate {₹1,500} | {Raju} · {10:42} · खर्चा {₹1,500} | SH sheet Note |
| `reply.earlierVisits` | Earlier visits · {2} | पहले की visits · {2} | SH sheet |
| `reply.ok` | OK | ठीक है | SH sheet primary button |
| `mywork.stat.completed` | Completed | Complete | MK StatTriple |
| `mywork.stat.attested` | Attested | पुष्टि | MK StatTriple |
| `mywork.stat.self` | Self | खुद | MK StatTriple |
| `mywork.yours` | This record is yours, not the shop’s. | ये रिकॉर्ड आपका है, दुकान का नहीं। | MK |
| `mywork.share` | Share my work page | अपना काम page share करें | MK button |
| `date.today` | Today | आज | MK row date; MH TodayBox prefix |
| `passport.eyebrow` | Work record · KaamKosh | काम का रिकॉर्ड · KaamKosh | PP hero |
| `passport.tradeSince` | {Vehicle technician} · since {Jun 2026} | {गाड़ी mechanic} · {जून 2026} से | PP hero |
| `passport.jobsCompleted` | Jobs completed | Complete job | PP stat |
| `passport.byType` / `hisaab.byType` | Work by type | काम के हिसाब से | PP, HS card title |
| `count.jobs` | {12} jobs | {12} job | PP, HS, MH (EN plural "jobs"; HI never inflects "job") |
| `workType.brakes` | Brakes | Brakes | PP, HS |
| `workType.service` | Service | Service | PP, HS |
| `workType.clutch` | Clutch | Clutch | PP, HS |
| `workType.battery` | Battery | Battery | PP, HS |
| `workType.other` | Other work | दूसरे काम | PP, HS |
| `passport.recent` | Recent work | हाल का काम | PP |
| `passport.privacy` | No customer details or prices are shown on this page. | इस page पर ग्राहक की जानकारी या दाम नहीं दिखते। | PP footnote |
| `home.title` | Home | Home | MH H1 |
| `home.today` | Today · {Sat, Nov 28} | आज · {शनि, 28 नवंबर} | MH TodayBox |
| `home.tile.open` | Open | खुले | CountTile |
| `home.tile.late` | Late | Late | CountTile |
| `home.tile.parts` | Parts wait | Parts का wait | CountTile |
| `home.tile.awaitingOk` | Awaiting OK | OK बाक़ी | CountTile |
| `home.awaitingYourOk` | Awaiting your OK · {2} | आपका OK बाक़ी · {2} | MH card title |
| `action.ok` | OK | OK | MH row buttons, cost card OK |
| `home.okAll` | OK all | सब OK | MH primary |
| `home.orSay` | Or say “Sab theek hai” | या बोलिए “सब ठीक है” | MH under OK all |
| `cost.meta` | {Deepak} · estimate {₹350} · work is not waiting | {Deepak} · खर्चा {₹350} · काम रुका नहीं है | MH cost card |
| `action.no` | No | नहीं | MH cost card |
| `money.pending` | Pending money | पैसा बाक़ी | MH banner, HS PendingRow |
| `money.pendingValue` | {₹9,300} · {4} jobs | {₹9,300} · {4} job | MH banner |
| `home.allJobCards` | All job cards | सारे job card | MH button |
| `late.title` | Late · {2} | Late · {2} | MO H1 |
| `late.explain` | Due day has passed and the job is not completed. | तारीख़ निकल गई और job complete नहीं हुआ। | MO |
| `sheet.close` (aria-label) | Close | बंद करें | J137 scrim |
| `cost.whyNot` | Why not? | क्यों नहीं? | J137 sheet H2 |
| `cost.whyNot.sub` | {137} {Fernandes · Pulsar} · estimate {₹350}. The work does not stop. | {137} {Fernandes · Pulsar} · खर्चा {₹350}। काम नहीं रुकता। | J137 sheet |
| `cost.reason.customerRefused` | Customer said no | Customer ने मना किया | J137 sheet |
| `cost.reason.wrongAmount` | Amount is wrong | Amount ग़लत है | J137 sheet |
| `cost.reason.notNeeded` | Not needed | ज़रूरत नहीं | J137 sheet |
| `action.cancel` | Cancel | रहने दें | J137 sheet |
| `hisaab.range` | {Nov 1 – 28, 2026} | {1 – 28 नवंबर 2026} | HS under title |
| `hisaab.earnedThisMonth` | Earned this month | इस महीने की कमाई | HS |
| `hisaab.jobsPerJob` | {58} jobs · {₹2,459} per job | {58} job · {₹2,459} प्रति job | HS |
| `hisaab.spentOnParts` | Spent on parts | सामान पर खर्च | HS stat + legend |
| `hisaab.kept` | Kept | बचे | HS |
| `hisaab.monthByMonth` | Month by month | महीने दर महीने | HS |
| `hisaab.last6` | Last 6 months | पिछले 6 महीने | HS |
| `hisaab.legend.earned` | Earned | कमाई | HS legend |
| `hisaab.thisMonth` | This month | इस महीने | HS card subtitles |
| `hisaab.byTechnician` | Jobs by technician | किसने कितने job किए | HS |
| `hisaab.ask` | Ask about your money | अपने हिसाब के बारे में पूछिए | HS primary |
| month names (long) | October | अक्टूबर | HS previous-month row |
| month names (short, chart) | Jun, Jul, Aug, Sep, Oct, Nov | जून, जुलाई, अगस्त, सितंबर, अक्टूबर, नवंबर | HS MonthRow labels |
| weekday names (short) | Mon, Sat, Sun | सोम, शनि, रवि | due labels, dates |

Hindi wording note: the English word "estimate" is always "खर्चा" in Hindi here; "Confirmed" is "Confirm", "Completed" is "Complete"; Latin words are kept inside Devanagari sentences ("Job card खोला", "Parts का wait", "अपना काम page share करें", "Amount ग़लत है").

### 5.2 Sample data (comes from the API; do not hard-code)

| EN | HI | Where |
|---|---|---|
| Raju, Salim, Deepak, Meena; avatar letters R, S, M | same (Latin) | header, cards, timeline, bars |
| Meena Service Centre | same | header sub-line |
| 141 Sharma ji · Swift; 140 Sharma ji · WagonR; 139 Khan sahab · Splendor; 138 Iyer ji · Activa; 136 Patel ji · Innova; 137 Fernandes · Pulsar; 134 Reddy ji · i20; 133 Singh ji · Bolero | same | JobCard, headers, MH rows |
| DL 3C AB 1234 | same | J141 plate |
| Brake se awaaz aa rahi hai | Brake से आवाज़ आ रही है | complaint / card line |
| AC thanda nahi kar raha | AC ठंडा नहीं कर रहा | card line |
| Chain set, estimate ₹1,800 | Chain set, खर्चा ₹1,800 | card line |
| Battery badalni hai | Battery बदलनी है | card line |
| Service aur oil change | Service और oil change | card line (MO) |
| Sun, Nov 29 | रवि, 29 नवंबर | J141 Due |
| ₹1,200; ₹1,500; ₹2,800; ₹6,500; ₹350; ₹9,300; ₹3,400; ₹2,100 | same | amounts |
| 10:05, 10:42, 10:50, 12:10, 12:11, 12:15, 12:16, 12:20, 18:05, 11:20 | same | times |
| “aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai” | “आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है” | J141 transcript |
| “naye brake pad laga diye, pandrah sau rupaye, gaadi de di” | “नए brake pad लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी” | J141 transcript |
| “1500 rupaye liye” / “1200 rupaye liye” | “1500 रुपये लिए” / “1200 रुपये लिए” | J141 transcripts |
| “clutch wire badalna padega, saadhe teen sau ka kharcha” | “clutch wire बदलना पड़ेगा, साढ़े तीन सौ का खर्चा” | MH cost card, J137 timeline |
| “Sharma ji ki Swift mein pehle kya hua tha?” | “Sharma ji की Swift में पहले क्या हुआ था?” | SH heard line |
| Raju said: aage ke brake pad ghis gaye hain, naye lagane padenge. Status: in progress. 2 visits before. | Raju ने बताया: आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे। Status: काम चालू। पहले 2 बार आई थी। | SH answer (server reply text) |
| Aug 12 · clutch plate badli · ₹3,400; Mar 3 · general service · ₹2,100 | 12 अगस्त · clutch plate बदली; 3 मार्च · general service | SH earlier visits |
| 38 / 31 / 7 | same | MK stats |
| 141 Swift Today "naye brake pad laga diye"; 131 Creta Nov 26 "clutch plate badli"; 128 Splendor Nov 24 "brake shoe badle"; 126 Activa Nov 23 "battery badli" | आज; 26 नवंबर; 24 नवंबर; 23 नवंबर; "नए brake pad लगा दिए", "clutch plate बदली", "brake shoe बदले", "battery बदली" | MK rows |
| Vehicle technician · since Jun 2026 | गाड़ी mechanic · जून 2026 से | PP hero (trade is data) |
| Brakes 12, Service 10, Clutch 7, Battery 5, Other work 4 (bars 100 %, 83 %, 58 %, 42 %, 33 %) | same numbers | PP work by type |
| Swift · Nov 2026; Creta · Nov 2026; Splendor · Nov 2026 | Swift · नवंबर 2026 … | PP recent rows |
| Today · Sat, Nov 28; 2 jobs completed, 6 updates, 1 new job. | आज · शनि, 28 नवंबर; 2 job complete हुए, 6 update, 1 नया job। | MH TodayBox (line is server text) |
| Tiles 7 / 2 / 3 / 2 | same | MH |
| Salim · ₹2,800; Deepak · ₹6,500 | same | MH ConfirmRow |
| Nov 1 – 28, 2026; ₹1,42,600; 58 jobs · ₹2,459 per job; October ₹1,61,300; ₹48,900; ₹93,700; ₹9,300; 4 jobs | 1 – 28 नवंबर 2026; 58 job · ₹2,459 प्रति job; अक्टूबर | HS |
| Month rows: Jun ₹1,28,000 / ₹41,000 (79 % / 25 %); Jul ₹1,46,500 / ₹47,200 (91 / 29); Aug ₹1,39,800 / ₹45,100 (87 / 28); Sep ₹1,55,200 / ₹50,300 (96 / 31); Oct ₹1,61,300 / ₹52,600 (100 / 33); Nov ₹1,42,600 / ₹48,900 (88 / 30) | month labels in Hindi | HS |
| Work by type: Service 18 jobs ₹41,400 (100 %); Brakes 12 ₹26,800 (65); Clutch 7 ₹24,500 (59); Battery 6 ₹22,100 (53); Other work 15 ₹27,800 (67) | "18 job" … | HS |
| Jobs by technician: Raju 22 jobs ₹54,300 (100 %); Salim 19 ₹46,900 (86); Deepak 17 ₹41,400 (76) | "22 job" … | HS |

---

## 6. Data shown

Shared formats (as drawn):
- **Rupees:** "₹" + Indian digit grouping, no decimals, no space: `₹350`, `₹1,200`, `₹48,900`, `₹1,42,600`. Same in Hindi (Latin digits).
- **Time of day:** 24-hour `HH:MM` (`10:05`, `18:05`). Same in Hindi.
- **Separator:** " · " (space, U+00B7, space) between customer and vehicle, between title and count, and between facts in meta lines. "Name, time" uses a comma ("OK by Meena, 10:50").
- **Quoted speech:** transcripts are wrapped in curly quotes “ ”.
- **Counts:** EN `{n} jobs` (singular drawn once: "1 new job"); HI `{n} job`, never inflected.
- **Dates:** EN month-day `Nov 26`, `Aug 12`, `Mar 3`; HI day-month with the full Hindi month `26 नवंबर`, `12 अगस्त`, `3 मार्च`. With weekday: `Sun, Nov 29` / `रवि, 29 नवंबर`; `Sat, Nov 28` / `शनि, 28 नवंबर`. Month + year: `Nov 2026` / `नवंबर 2026`, `Jun 2026` / `जून 2026`. Range: `Nov 1 – 28, 2026` / `1 – 28 नवंबर 2026` (en dash with spaces). Long month alone: `October` / `अक्टूबर`. Chart months: EN 3-letter, HI full name.
- Reference "today" in the artboards is Sat, Nov 28, 2026.

**RJ / SH list (Jobs, team shop):**
- Title count = number of open jobs in the shop ("· 7").
- Card: job number; `customer · vehicle`; one line = the newest work / finding / need, else the complaint (`JobSummary.work`); assignee name; due label; status badge; Late badge when overdue.
- Due label rule as drawn: today -> "Due today"; tomorrow -> "Due tomorrow"; a past date -> "Due Nov 26"; a nearby future day -> weekday "Due Mon" (Nov 30). The rule for further-out dates is not drawn (assume the date form).
- Order: descending job number (141, 140, 139, 138), i.e. newest first. No day grouping on this list. All shop jobs are shown to a technician, not only his own (Raju sees Salim's and Deepak's).

**J141 job page:**
- Header: "Job {number}", `customer · vehicle`, full plate (`DL 3C AB 1234`).
- Header badges: status (Completed), manager confirmation (Confirmed), repeat vehicle/customer (Repeat).
- Fields: Assigned (assignee), Due (weekday + date), Complaint, Total (rupees), Payment (Badge Paid; other payment states are not drawn here).
- Timeline: oldest first. Each entry: author, time of day (no date drawn: every entry is from today), then per state: the transcript; an estimate that is a cost request and its decision (who, when); a charged amount with its previous value struck through and who changed it when; a soft-deleted update (who removed it, when); a payment note that does not change the total; the manager's confirmation with the "Employer attested" stamp and the lock rule.
- The status badge under an entry is the status that update set (New, In progress, Completed) or the payment it recorded (Paid).

**SH history answer sheet:**
- Heard: the user's own sentence. Title: `customer · vehicle` of the vehicle asked about; subtitle: the open job "Job 141".
- Answer paragraph: the server's reply text (also spoken aloud; "Speaking · tap to stop" while TTS plays).
- Note: the latest update of the open job: author · time · "estimate" amount.
- "Earlier visits · {count}": previous jobs of the same vehicle, newest first: date (no year), work done, amount charged.

**MK my work:**
- Three counts: Completed (all his completed jobs) = Attested (manager-confirmed) + Self (not yet confirmed): 38 = 31 + 7.
- Rows: his completed jobs, newest first: job number, vehicle only (no customer name drawn), relative/short date ("Today", then `Nov 26`), the work line, stamp badge (Self recorded until the manager's OK, then Employer attested).

**PP passport (public):**
- Name; trade; "since {month year}" of first job; Jobs completed; Employer attested count.
- Work by type: count of completed jobs per work type, sorted by count descending with "Other work" last; bar width = count / largest count (12 -> 100 %, 10 -> 83 %, 7 -> 58 %, 5 -> 42 %, 4 -> 33 %). No rupee values.
- Recent work: newest first, work line, `vehicle model · month year`, stamp. No customer, no plate, no price (the footnote says so).

**MH manager home:**
- Today box: "Today · weekday, date" and one server-worded line (completed today, updates today, new jobs today).
- Four tile counts: open jobs, late jobs, jobs waiting for parts, completed jobs awaiting her OK.
- Awaiting your OK · n: each completed, unconfirmed job: number, `customer · vehicle`, `technician · total`. Order drawn: 134 then 133 (descending number).
- Cost request card(s): one per pending cost request: job number + `customer · vehicle`, the technician's sentence, `technician · estimate amount · work is not waiting`.
- Pending money: sum still due and the number of jobs it is spread over.

**MO late list:** title count; jobs whose due day has passed and are not completed, each as a JobCard with status badge + Late. Order drawn: 139 (due Nov 26) then 136 (due Nov 27): oldest due first, which here is also descending number (ambiguous; see open questions).

**J137:** job header, status badge, the single update that is the pending cost request (author, time, transcript, Cost request badge). Sheet sub-line: job number, `customer · vehicle`, estimate.

**HS shop hisaab:**
- Range: first of the month to today.
- Earned this month (sum of completed jobs' totals), job count, average per job (rounded to a rupee: 1,42,600 / 58 = 2,459), last month's total labelled with its long month name.
- Spent on parts; Kept = Earned minus Spent (1,42,600 - 48,900 = 93,700).
- Pending money: amount and job count.
- Month by month: last six months, oldest first, current month last; two bars per month, both scaled to the **largest earned value** of the six (Oct ₹1,61,300 = 100 %; spent ₹52,600 = 33 %); width = round(value / max * 100) %.
- Work by type (this month): top four types by value (and jobs) descending, then "Other work" last regardless of size; `{n} jobs`, value; bar = value / largest value.
- Jobs by technician (this month): each technician, descending; `{n} jobs`, value; bar = value / largest value (54,300 -> 100, 46,900 -> 86, 41,400 -> 76).

---

## 7. Interactions and states

Prototype hrefs (identical targets in hi, with the `hi-` prefix):

| Screen | Element | Prototype target | Meaning in the app |
|---|---|---|---|
| RJ, J141 | HeaderPill "My work" | `raju-mera-kaam` | go to `/my-work` |
| MH, MO, J137 | HeaderPill "Hisaab" | `meena-hisaab` | go to `/hisaab` |
| MK, SH / HS | HeaderPill (a `<button>`, no href) | none | already on that page (MK, HS) or frame is non-interactive (SH) |
| all shell | Avatar button, aria-label "Account menu" | none here | opens the account menu (drawn in the `imran-menu` artboard: a popover card at `top: 76px; right: 12px; width: 312px` over the same scrim) |
| RJ | first JobCard | `raju-job141` | every card opens `/jobs/:id` |
| RJ, J141, MH, MO | dock Type | `type-mode` | switch the dock to typing |
| RJ, J141 | dock Speak | `listening` | start listening (mic permission explainer first when needed) |
| MH, MO, J137, SH | dock Speak (`<button>`) | none | same behaviour; just not wired in the prototype |
| J141, MK | BackLink "Jobs" | `raju-jobs` | back to `/jobs` |
| MO, J137, HS | BackLink "Home" | `meena-home` | back to manager home |
| MK | "Share my work page" | `raju-passport` | share / open the public link `/p/:token` (Web Share API or copy; the prototype just opens the page) |
| MH | tile "Late" | `meena-overdue` | open the list behind the tile; the other three tiles are `<button>`s and should open their lists the same way |
| MH | ConfirmRow "OK" | none | confirm that one job (`POST /api/jobs/:id/confirm`) |
| MH | "OK all" | none | confirm every job awaiting OK (`POST /api/jobs/confirm`); voice equivalent "Sab theek hai" |
| MH | cost card "OK" | none | approve the cost request (`POST /api/updates/:id/decision` approved) |
| MH | cost card "No" | `meena-job137` | open job 137 with the "Why not?" sheet |
| MH | PendingBanner | `meena-hisaab` | go to Hisaab |
| MH | "All job cards" | none | go to `/jobs` |
| J137 | scrim (aria-label "Close"), "Cancel" | `meena-home` | dismiss without deciding, return to Home |
| J137 | "Customer said no" / "Amount is wrong" / "Not needed" | `meena-home` | send the cost request back with that reason (`customer_refused` / `wrong_amount` / `not_needed`), then return to Home |
| HS | PendingRow | `meena-home` | prototype points Home; intended target is the pending-money list (open question) |
| HS | "Ask about your money" | none | open the Ask chat (voice / text question about money) |
| SH | sheet "OK" | none | dismiss the reply sheet; "Speaking · tap to stop" stops TTS |

States and rules:
- **No `aria-pressed`, no toggles, no inputs, no form, no error state** are drawn in these nine artboards.
- **Helmet CSS:** only the three rules in section 0.1 (`a` colour, `a:hover`, placeholder colour). No focus, active or disabled rule exists.
- **Artboard script:** colour maths only (section 0.2). No behaviour.
- **Multi-state elements drawn across this group:**
  - Badge: 6 tones, 12 label/icon pairs (section 3.7).
  - TimelineItem: 6 states + pending cost request (section 3.12); dot live / removed; rail present / absent (last item).
  - Note: success / neutral / primary.
  - HeaderPill: My work (technician) / Hisaab (manager); link vs current-page button (same look).
  - Header sub-line icon: car (technicians) / store (manager).
  - Voice dock hint: 4 texts by screen; dock present / absent.
  - Bottom sheet: history answer / decision reasons.
  - Pending money: amber banner (Home) / white row with disc (Hisaab).
  - Job payment: only "Paid" is drawn; job status: New, In progress, Waiting for parts, Completed.
- The scrim sits above the header and the dock; while a sheet is open the page behind does not scroll.

---

## 8. EN vs HI

`skeleton-diff` reports **"identical skeleton (tags, styles, sizes): only the text differs"** for all nine pairs. No font-size, width or wrapping overrides exist for Hindi; fixed widths (104 px field label, 76 px visit date, 80 px month label, 76 px month amount, 84 px bar amount) are the same in both languages.

Text-level observations:
- Same in both languages (not translated in the hi artboards): `aria-label="Account menu"`, BackLink "Jobs" and "Home", H1 "Home", "Updates", "Job 141", badge "Late", "OK" on Meena's buttons (but the reply-sheet OK is "ठीक है"), work-type names Brakes / Service / Clutch / Battery, all names, plates, amounts, times.
- Hindi month labels in the 80 px chart column are full names (जुलाई, सितंबर, अक्टूबर); they fit at 16 px.
- Longer Hindi button labels to watch with `white-space: nowrap`: "अपना काम page share करें", "अपने हिसाब के बारे में पूछिए" (both full-width buttons, so they fit at 390).
- Hindi "lock note" uses the feminine honorific verb ("बदल सकती हैं") for Meena: the string depends on the manager's gender unless reworded.
- Persona names stay in Latin script in the hi artboards (the API also carries `*_hi` names; the design does not use them).

---

## 9. Responsive notes

These are mobile artboards (fixed 390 px). What the CSS implies when the column is wider (large phones, tablets):
- Root and sheet are flex columns; everything inside is fluid (`flex: 1`, `minmax(0, 1fr)` grids, percentage bars), so the layout stretches cleanly if the root is `width: 100%`.
- JobCard meta and all badge rows `flex-wrap: wrap` (J137's header badge row does not).
- Tile grid and stat grids are equal-fraction columns; tiles keep `min-height: 120px`.
- The dock grid keeps the mic in a fixed 88 px centre column.
- Bottom sheets are `left: 0; right: 0` of the root, so they span the column width.
- `Main.dc.html` states "a wide screen shows the same column centred" and the `laptop` artboard draws exactly that (`width: 390px; box-shadow: 0 0 0 1px #ebebeb` centred on `#f5f5fc`). For tablets the design gives no separate layout: either keep the 390 px column centred, or let it fill up to a max-width (see open questions).
- Passport page: no max-width in the artboard; on a tablet the cards would stretch edge to edge unless capped.

---

## 10. Open questions

1. **Tablet width.** The request says mobile designs serve phones and tablets; the canvas only draws 390 px (and a centred 390 px column on a wide screen). Should tablets get the centred 390 px column on `#f5f5fc`, or a full-width / max-width column? Same question for the public passport page.
2. **Header sub-line icon.** Raju and Salim show a car icon before "Meena Service Centre"; Meena shows a store icon before the same shop name. Is the icon by role (technician = trade icon, manager = shop icon) or by shop trade? The API has no icon field.
3. **Dock hint under the J137 sheet** is the Jobs-list hint ("Say: whose job, what you did, how much"), while the other job page (J141) uses "Speak here, no name needed". Likely a prototype leftover; assume the on-job hint for every job page.
4. **Route of the "Why not?" sheet.** The prototype navigates from Home "No" to the job page with the sheet open, and every exit returns to Home (back link reads "Home"). Should "No" really navigate to `/jobs/137`, or open the same sheet over Home? The back link label on a job page then depends on where the user came from ("Jobs" vs "Home").
5. **Home route name.** The page is titled "Home" and back links say "Home", but the existing route is `/summary`.
6. **Tile lists.** Only "Late" is drawn. Titles, explaining lines and dock hints for Open, Parts wait and Awaiting OK lists are not defined.
7. **Pending-money target.** Home's banner links to Hisaab; Hisaab's PendingRow links back to Home in the prototype (a loop). The intended target of the Hisaab row (a pending-money list like the `imran-pending` artboard?) is not defined for the shop.
8. **Cost-request data on Home.** `ManagerSummary` (shared/types.ts) has tiles, today, counts, to_confirm and by_technician, but no list of pending cost requests (update id, job, transcript, author, estimate) and no pending-money total/count (that lives in `Hisaab.pending`). Home needs both.
9. **Cost request states not drawn:** a sent-back request in the timeline (reason, who, when), and what the technician sees. Only "pending" (badge) and "approved" (green note) exist here.
10. **Full plate.** J141 shows "DL 3C AB 1234"; `JobSummary` only carries `plate_last4`.
11. **"Opened the job card" entry.** The timeline's first item is a system line by the creator (Meena 10:05, badge New) with no transcript; the API timeline holds updates only. Needs a synthetic first entry from the job's creator / created time, or an API field.
12. **Timeline time vs date.** Only `HH:MM` is drawn (all entries are today). The format for entries from earlier days is not defined.
13. **My work rows show the job number** ("141") and no customer; `MyWork.rows` has `job_id` but no `number`. Are the rows tappable (to `/jobs/:id`)? No link is drawn.
14. **Passport data gaps.** The design needs: employer-attested count, "since" month, work-by-type counts, and the vehicle model per recent row. `Passport` (API) has only name, trade, count and rows `{at, work, stamp}`, and documents "no customer, vehicle, price or phone". Showing the vehicle model contradicts that contract: confirm and extend the API.
15. **Passport "Recent work" length** (3 drawn) and whether older rows are reachable is not defined.
16. **Empty amount span in passport bars.** The 84 px amount span is kept empty, so the count is not right-aligned to the card edge. Intentional (shared component) or should the count hug the right edge?
17. **"Share my work page" behaviour**: native share sheet, copy link, or open the page? The prototype opens the page.
18. **Jobs list order and scope.** Drawn order is descending job number with no day groups, and the title is "Open jobs · 7". Completed jobs do not appear; where does a technician find closed jobs (search / voice only)?
19. **Late list order.** Drawn order fits both "oldest due first" and "newest job first".
20. **Due label rule** beyond today / tomorrow / weekday / past date is not drawn (e.g. a date more than a week away, or a visit time).
21. **Payment states** other than "Paid" on the job page (pending, partial, advance) are not drawn in this group.
22. **Hisaab month navigation.** A recent commit mentions a month picker on the web; the mobile Hisaab draws a fixed current-month range and no picker.
23. **Hisaab for technicians.** The pill is "My work" for technicians and "Hisaab" for the manager; the API answers 403 for a technician asking for Hisaab. Confirm technicians have no Hisaab entry at all on mobile.
24. **No hover / pressed / focus / disabled / loading styles** exist for buttons, tiles, cards and links, and no loading, empty or error states exist for Home, Late list, My work, Passport (unknown token) or Hisaab. Tessera offers `surface-hover #f0f0f0` and a 2 px focus ring; confirm these are acceptable defaults.
25. **Untranslated strings in the hi artboards** ("Account menu" aria-label, "Jobs", "Home", "Updates", "Late", "OK"): intentional Hinglish or omissions? The existing `shared/strings.ts` words the employer stamp as "मालिक ने पक्का किया" while the design draws "मालिक की पुष्टि".
26. **Gendered Hindi** in the lock note ("सिर्फ़ Meena बदल सकती हैं"): the manager's gender is not in the data.
27. **Reply sheet for history:** the answer sentence is server text; whether the Note ("Raju · 10:42 · estimate ₹1,500") and the "Job 141" subtitle appear when the vehicle has no open job is not drawn.
28. **Raju vs Salim list.** Both technicians see the identical shop list (no "mine first" ordering or highlight of own jobs is drawn).
