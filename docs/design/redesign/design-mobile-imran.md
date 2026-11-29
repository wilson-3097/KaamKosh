# Design spec: mobile-imran (Imran, solo electrician, phone and tablet)

Source: `<repo>/canvas/{en,hi}-imran-{jobs,saved,history,job,pending,menu,hisaab,chat}.dc.html`.
Canvas row title (canvas.json annotation `en-row3`): "Imran · solo electrician". Overview card (Main.dc.html): "Imran, Solo electrician, 90000 00001 · OTP 1111. Says a finished job; it is saved under the customer. Asks what was done before. Hisaab and Ask for his money. Jobs, job page, reply sheet P0 · money P1.5 · Hisaab P1.10 · Ask P1.11". Overview footnote: "Phone-width screens, 390 px; a wide screen shows the same column centred. Built on the Tessera design system."

All style strings below are copied verbatim from the artboards with `{{holes}}` resolved to the shipping teal default (`primary` prop default `#0f766e`).

## 0. Conventions that hold for all eight artboards

### 0.1 Colour holes (resolved)

| Hole | Formula in the artboard script | Value | Where it is used in these artboards |
|---|---|---|---|
| `{{primary}}` | the prop | `#0f766e` | mic button fill, primary button fill + border, bar fills (earned / work type / customers), legend swatch, chat assistant mark |
| `{{primarySoft}}` | mix(white, 0.92) | `#ecf4f3` | avatar fill (header + menu), user chat bubble |
| `{{primaryText}}` | mix(black, 0.18) | `#0c615a` | "Speaking · tap to stop" text + icon stroke; also the literal `a{color:#0c615a}` in the helmet |
| `{{primaryShadow}}` | string | `inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` | mic buttons (88 and 64), primary buttons |

Other values the script computes (`primaryLine`, `primaryMid`, `primaryLight`, `primaryPale`, `primaryTint`, `primaryMist`, `pDarkSoft`, `pDarkLine`, `pDarkText`) are NOT used in these eight artboards. The script does nothing beyond this colour maths (no state, no handlers).

### 0.2 Literal colours and their Tessera tokens

| Literal | Tessera token | Used for |
|---|---|---|
| `#101010` | `shell` | root background (dark shell behind the header) |
| `#181818` | `shell-raised` | header pill fill; top stop of chat intro gradient |
| `#303030` | `shell-high` | bottom stop of chat intro gradient |
| `#2a2a2a` | `shell-line` | header pill border |
| `#ffffff` | `surface` / `on-shell` / `on-primary` | sheet, cards, buttons; header text; icons on primary |
| `#a6a6a6` | `on-shell-muted` | header trade line + icon; chat intro copy |
| `#141414` | `ink` | all primary text |
| `#5c5c5c` | `ink-muted` | secondary text, small icons |
| `#707070` | `ink-subtle` | input placeholder (helmet rule) |
| `#ebebeb` | `line` | card borders, row rules, dock top border, secondary button border |
| `#8f8f8f` | `line-strong` | chat input border |
| `#f7f7f7` | `surface-subtle` | "As said" box, bar tracks, stat tiles, language toggle track |
| `#dbdbdb` | `fill-rest` | bottom-sheet grabber |
| `#edfac5` / `#d5e5a3` / `#3b5b00` | `success-soft` / `success-line` / `success-text` | Paid + Completed badges, Saved status circle |
| `#fdf1ca` / `#ebd9a0` / `#8f5200` | `warning-soft` / `warning-line` / `warning-text` | Pending badge, pending-money banner, pending icon circle |
| `#e8e8fb` / `#d2d6f5` / `#1f149e` | `info-soft` / `info-line` / `info-text` | History status circle |
| `#c22f48` | `danger-text` | Log out row text + icon |
| `#f97316` | `data-orange` | "Spent on parts" bars + legend swatch |
| `#ff6779` | `data-coral` | suggestion chip dot |
| `#0f766e` | `primary` (app override of Tessera violet `#7d52f4`) | see 0.1 |
| `#ecf4f3` | `primary-soft` (override of `#f5f2ff`) | see 0.1 |
| `#0c615a` | `primary-text` (override of `#6638e0`) | see 0.1 |
| `#0a4f49` | no token (link hover) | helmet `a:hover` |
| `rgba(16,16,16,0.5)` | no token | scrim |
| `0 1px 2px rgba(16,16,16,0.05)` | `shadow-xs` | secondary buttons, Type circle, active language segment, suggestion chips |
| `0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)` | `shadow-md` | bottom sheet, menu panel, chat intro card |
| primaryShadow | `shadow-primary` re-tinted to teal | mic, primary buttons |

Radii: `6px` = `radius-sm` (badges), `8px` = `radius-md` (buttons, stat tiles, edit button), `12px` = `radius-lg` (cards), `16px` = `radius-xl` (sheet, menu panel, chat intro, chat bubble), `999px` = `radius-full`; `4px` = `radius-xs` (month bars); `3px` (legend swatch) has no token.
Type: `36px/40px 600 -0.02em` = `metric-lg`; `24px/32px 600 -0.01em` = `metric-md`. Every other size (16, 17, 18, 19, 20, 22, 24 with unitless line-height) is off the Tessera scale: the phone screens never go below 16px. Font weights used: 400 (default), 500, 600 only.

### 0.3 Helmet (identical in all 16 files)

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap">
<style>
body{margin:0}
a{color:#0c615a}a:hover{color:#0a4f49}
textarea::placeholder,input::placeholder{color:#707070}
</style>
```

Every `<a>` in these artboards sets its own `color` inline, so the global link colour and hover colour never show here; the only live rule is the placeholder colour (`#707070`) on the chat input. No focus, hover, active, pressed or disabled styles are drawn anywhere in these eight artboards. `<html lang="en">` / `<html lang="hi">`.

### 0.4 Icon defaults

Every `<svg>` carries: `viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"`, with `width`/`height`/`stroke`/`stroke-width` per use (section 4).

---

## 1. Screens

All eight roots are a **fixed 390 px column** (not fluid): `width: 390px; height: <frame h>px; ... overflow: hidden`. In the app the column must fill the viewport height (the artboard height stands in for the device height) and the white sheet's body must scroll; the tall artboards (job 1000, chat 1240, hisaab 1840) are simply drawn tall enough to show all content without scrolling. The body container is drawn `overflow: hidden` in every artboard, which is an artboard convenience: in `imran-jobs` the third day card is cut off by it at 844 px (computed content is about 816 px in a 528 px box), so the body is the scroller.

| # | Files | Canvas title | Frame (w x h) | Persona | What it is / exact state | Proposed route + state |
|---|---|---|---|---|---|---|
| 1 | `en-imran-jobs.dc.html`, `hi-imran-jobs.dc.html` | "Jobs · solo (P0)" | 390 x 844 | Imran, solo electrician | Jobs list at rest: dark header, pending-money banner, three day cards (Today 2 rows, Yesterday 2 rows, Wed Nov 25 2 rows, the last cut off by the frame), voice dock idle. | `/jobs`, voice state `idle`. List body scrolls; header and dock are pinned. |
| 2 | `en-imran-saved.dc.html`, `hi-imran-saved.dc.html` | "Reply sheet · finished job saved (P0)" | 390 x 844 | Imran | Same Jobs list (only the first two day cards are drawn) under a 50% scrim, with the reply bottom sheet open in the **Saved** state: success circle + "Saved", the spoken reply line, "Speaking · tap to stop", the five filed fields (Customer, Finding, Work, Amount, Payment badge), Undo + OK. | `/jobs`, voice state `reply` with `card.kind === "saved"` (result of `POST /api/say`), TTS speaking. Sheet content is not scrollable as drawn. |
| 3 | `en-imran-history.dc.html`, `hi-imran-history.dc.html` | "History answer · customer (P0)" | 390 x 844 | Imran | Same Jobs list under scrim, reply sheet open in the **History answer** state: heard-sentence line with mic icon, info circle + customer title, answer line, "Speaking · tap to stop", list of two earlier visits (date, work, amount), single full-width OK. | `/jobs` (prototype reaches it from the job page's Speak, so also `/jobs/:id`), voice state `reply` with `card.kind === "answer"`, `about.kind === "history"`. |
| 4 | `en-imran-job.dc.html`, `hi-imran-job.dc.html` | "Job page · solo (P0, edit P1.2)" | 390 x 1000 | Imran | Job page of a completed, paid job: back link "Jobs", customer + place title, timestamp, Completed + Paid badges, "As said" quote box, four field rows each with an Edit (pencil) button, "Earlier here · 2" list, voice dock with a job-specific hint. | `/jobs/:id` (pushed page on phone). Body scrolls; header and dock pinned. |
| 5 | `en-imran-pending.dc.html`, `hi-imran-pending.dc.html` | "Pending money (P1.5)" | 390 x 844 | Imran | Pending-money page: back link "Jobs", title, big total "₹1,450" + "from 2 jobs", one card per pending job with a full-width "Mark received" button, voice dock with an example sentence hint. | New route: `/pending` (alternative: `/jobs?view=pending`). Body scrolls. |
| 6 | `en-imran-menu.dc.html`, `hi-imran-menu.dc.html` | "Account menu · language, logout (P0)" | 390 x 844 | Imran | Jobs list under a tappable scrim, with the account menu panel open at top right: avatar, name, "Electrician · works alone", phone, Language segmented toggle (EN pressed in en file, हिं pressed in hi file), "My work" row, red "Log out" row. | No route: overlay state `accountMenuOpen` on any signed-in page (drawn over `/jobs`). |
| 7 | `en-imran-hisaab.dc.html`, `hi-imran-hisaab.dc.html` | "Hisaab · solo (P1.10)" | 390 x 1840 | Imran | Hisaab (money summary) for the current month: back link "Jobs", title + date range, "Earned this month" card, Spent/Kept card, Pending money row link, "Month by month" paired bars for 6 months, "Work by type" bars, "Regular customers" bars, primary CTA "Ask about your money". **No voice dock** on this page. | `/summary` (existing route; label it Hisaab) for a solo account, `GET /api/hisaab`. Whole body scrolls under the pinned header. |
| 8 | `en-imran-chat.dc.html`, `hi-imran-chat.dc.html` | "Ask · chat (P1.11)" | 390 x 1240 | Imran | Ask chat with two question/answer pairs: back link "Hisaab", title "Ask", dark intro card, user bubble, answer card with three stat tiles + period line, user bubble, answer card with three ranked bars + period line, two suggestion chips, pinned composer (pill text input + 64 px mic). | New route `/summary/ask` (alternative `/ask`), `GET/POST /api/ask`. Thread scrolls; header and composer pinned. |

---

## 2. Layout regions

### 2.1 Shared shell (all eight)

```
Root                                   (R0)
├─ ShellHeader                         (R1)  dark, pinned
│  ├─ header row                       (R1a)
│  └─ trade line                       (R1b)
├─ Sheet (white, rounded top)          (R2)  flex: 1
│  ├─ Body (scroller)                  (R3)  variants a / b / c
│  └─ Footer: VoiceDock (R4) | ChatComposer (R5) | none (hisaab)
├─ Scrim                               (R6)  only saved / history / menu
└─ BottomSheet (R7) | MenuPanel (R8)   only saved+history | menu
```

- **R0 Root**: `width: 390px; height: 844px; box-sizing: border-box; background: #101010; display: flex; flex-direction: column; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; position: relative; overflow: hidden`
  - height is `844px` for jobs, saved, history, pending, menu; `1000px` for job; `1840px` for hisaab; `1240px` for chat. Everything else identical.
- **R1 ShellHeader**: `padding: 14px 20px 16px; display: flex; flex-direction: column; gap: 2px; color: #ffffff`
  - **R1a header row**: `display: flex; align-items: center; gap: 8px`
    - name: `flex: 1; min-width: 0; font-size: 20px; font-weight: 600` (text "Imran")
    - HeaderPillLink "Hisaab" (component 3.2), AvatarButton "I" (3.3)
  - **R1b trade line**: `display: flex; align-items: center; gap: 8px; color: #a6a6a6; font-size: 16px` (zap icon 18 + "Electrician")
- **R2 Sheet**: `flex: 1; min-height: 0; background: #ffffff; border-radius: 16px 16px 0 0; display: flex; flex-direction: column; overflow: hidden`
- **R3 Body** (three near-duplicates, do not merge):
  - R3a (jobs, saved, history, job, pending, menu): `flex: 1; min-height: 0; overflow: hidden; padding: 20px; display: flex; flex-direction: column; gap: 12px`
  - R3b (chat): `flex: 1; min-height: 0; overflow: hidden; padding: 20px; display: flex; flex-direction: column; gap: 14px`
  - R3c (hisaab): `flex: 1; min-height: 0; overflow: hidden; padding: 20px 20px 28px; display: flex; flex-direction: column; gap: 14px`
  - In the app replace `overflow: hidden` with vertical scrolling; children must not shrink (they are flex items of a column, keep `flex: none` behaviour).
- **R4 VoiceDock** (jobs, saved, history, job, pending, menu): `flex: none; border-top: 1px solid #ebebeb; padding: 12px 20px 20px; background: #ffffff; display: flex; flex-direction: column; gap: 10px`
  - hint: `font-size: 16px; color: #5c5c5c; text-align: center`
  - button grid: `display: grid; grid-template-columns: minmax(0, 1fr) 88px minmax(0, 1fr); align-items: start; gap: 12px` with three children: TypeButton (col 1, `justify-self: start`), SpeakButton (col 2), an empty `<span></span>` (col 3).
- **R5 ChatComposer** (chat only): `flex: none; border-top: 1px solid #ebebeb; padding: 12px 20px 20px; display: flex; gap: 10px; align-items: center; background: #ffffff`
- **R6 Scrim**: `position: absolute; inset: 0; background: rgba(16,16,16,0.5)`
  - saved, history: a plain `<div>` (not tappable as drawn).
  - menu: an `<a href="…-imran-jobs.dc.html" aria-label="Close">` with the same style (tap closes the menu).
  - It covers the whole root including the dark header.
- **R7 BottomSheet** (saved, history): `position: absolute; left: 0; right: 0; bottom: 0; background: #ffffff; border-radius: 16px 16px 0 0; padding: 10px 20px 24px; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); display: flex; flex-direction: column; gap: 16px`
  - first child grabber: `align-self: center; width: 40px; height: 4px; border-radius: 999px; background: #dbdbdb`
  - It sits over the VoiceDock (the dock is hidden behind it and the scrim).
- **R8 MenuPanel** (menu): `position: absolute; top: 76px; right: 12px; width: 312px; background: #ffffff; border-radius: 16px; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); padding: 16px; display: flex; flex-direction: column; gap: 14px`

### 2.2 Region tree per screen

**imran-jobs**: R0 > R1 + R2[ R3a{ PageTitle22 "Jobs"; PendingBanner; DayCard x3 } + R4{hint; Type(a); Speak(a)} ].

**imran-saved**: R0 > R1 + R2[ R3a{ PageTitle22; PendingBanner; DayCard x2 } + R4{hint; Type(button); Speak(button)} ] + R6(div) + R7{ grabber; SheetHeading(success, "Saved"); ReplyLine(with color); SpeakingRow; FieldList(5 rows: Customer, Finding, Work, Amount, Payment=badge); button row `display: flex; gap: 12px` {Button56 secondary Undo; Button56 primary OK} }.

**imran-history**: R0 > R1 + R2[ same as saved ] + R6(div) + R7{ grabber; HeardLine; SheetHeading(info, customer title); ReplyLine(no color); SpeakingRow; EarlierList(2 rows); button row `display: flex` {Button56 primary OK} }.

**imran-job**: R0(1000) > R1 + R2[ R3a{ BackLink "Jobs"; title group `display: flex; flex-direction: column; gap: 4px` {PageTitle24; timestamp `font-size: 16px; color: #5c5c5c`}; badge row `display: flex; gap: 8px` {Badge success check "Completed"; Badge success wallet "Paid"}; AsSaidBox; FieldList(4 rows, each value wrapped in EditableValue); SectionHeading "Earlier here · 2"; EarlierList(2 rows) } + R4{hint; Type(a); Speak(a)} ].

**imran-pending**: R0 > R1 + R2[ R3a{ BackLink "Jobs"; PageTitle24 "Pending money"; total row `display: flex; align-items: baseline; gap: 10px` {MetricLg "₹1,450"; `font-size: 17px; color: #5c5c5c` "from 2 jobs"}; PendingJobCard x2 } + R4 ].

**imran-menu**: R0 > R1 + R2[ same as saved ] + R6(a, Close) + R8{ identity row; language block; menu rows }.

**imran-hisaab**: R0(1840) > R1(header controls are `<button>`) + R2[ R3c{ BackLink "Jobs"; title group `display: flex; flex-direction: column; gap: 2px` {PageTitle24 "Hisaab"; range `font-size: 16px; color: #5c5c5c`}; StatCard "Earned this month"; StatCard Spent/Kept; PendingRowLink; ChartCard "Month by month"; ChartCard "Work by type"; ChartCard "Regular customers"; Button56 primary "Ask about your money" (full width) } ] (no footer).

**imran-chat**: R0(1240) > R1(header controls are `<button>`) + R2[ R3b{ BackLink "Hisaab"; PageTitle24 "Ask"; ChatIntroCard; UserBubble; AnswerCard(figures); UserBubble; AnswerCard(table); chip row `display: flex; flex-wrap: wrap; gap: 8px` {SuggestionChip x2} } + R5{ label>input; MicButton64 } ].

---

## 3. Component inventory

### 3.1 ShellHeader name
`<div style="flex: 1; min-width: 0; font-size: 20px; font-weight: 600">Imran</div>` (white, inherited). All 8 screens.

### 3.2 HeaderPillLink ("Hisaab")
- Style (identical whether `<a>` or `<button type="button">`): `display: inline-flex; align-items: center; gap: 8px; height: 48px; padding: 0 16px; box-sizing: border-box; border-radius: 999px; background: #181818; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 16px; font-weight: 500; text-decoration: none; cursor: pointer`
- Inner: BarChart icon 20 / stroke `#ffffff` / 1.75, then label.
- `<a href="…-imran-hisaab">` on jobs, saved, history, job, pending, menu; `<button>` (no navigation) on hisaab and chat. No distinct "current page" style is drawn for hisaab/chat.

### 3.3 Avatar
- **AvatarButton** (header, all screens; `<a>` on 6 screens, `<button>` on hisaab/chat), `aria-label="Account menu"`: `display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background: #ecf4f3; color: #141414; border: 0; font-family: inherit; font-size: 18px; font-weight: 600; text-decoration: none; cursor: pointer`. Content: the initial "I".
- **Avatar (static)** in the menu panel, a `<span>`: `display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background: #ecf4f3; font-size: 18px; font-weight: 600`. Differences from AvatarButton: no `color`, `border`, `font-family`, `text-decoration`, `cursor` (renders the same).

### 3.4 TradeLine
`display: flex; align-items: center; gap: 8px; color: #a6a6a6; font-size: 16px` > Zap icon 18 / `#a6a6a6` / 1.75 + trade label. All 8 screens.

### 3.5 Page titles
- **PageTitle22** (`<h1>`, jobs list only; also the under-sheet list on saved/history/menu): `margin: 0; font-size: 22px; line-height: 1.3; font-weight: 600; color: #141414`
- **PageTitle24** (`<h1>`, job, pending, hisaab, chat): `margin: 0; font-size: 24px; line-height: 1.3; font-weight: 600; color: #141414`
- Near-duplicates: differ only in font-size (22 vs 24). The root list page uses 22; pushed pages use 24.
- **SectionHeading** (job page "Earlier here · 2", a `<div>`): `font-size: 17px; font-weight: 600; margin-top: 4px`
- **CardTitle** (hisaab cards, `<span>`): `font-size: 17px; font-weight: 600`; **CardSubtitle**: `font-size: 16px; color: #5c5c5c`; wrapper `display: flex; flex-direction: column; gap: 2px`.

### 3.6 BackLink
`<a>`: `align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; height: 48px; margin: -8px 0 -4px -6px; padding-right: 8px; color: #141414; text-decoration: none; font-size: 16px; font-weight: 500` > ChevronLeft 22 / `#141414` / 1.75 + label. Label "Jobs" on job, pending, hisaab; "Hisaab" on chat.

### 3.7 PendingBanner (jobs list) vs PendingRowLink (hisaab): near-duplicates, keep separate
- **PendingBanner** `<a href="…-imran-pending">`: `display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 12px; background: #fdf1ca; border: 1px solid #ebd9a0; text-decoration: none; color: #141414`
  - Clock icon 22 / `#8f5200` / **1.75** (bare, no circle)
  - label `<span style="flex: 1; font-size: 16px; font-weight: 500">Pending money</span>`
  - value `<span style="font-size: 17px; font-weight: 600">₹1,450 · 2 jobs</span>`
  - ChevronRight 20 / `#141414` / 1.75
- **PendingRowLink** `<a href="…-imran-pending">` (hisaab): `display: flex; align-items: center; gap: 12px; padding: 16px 20px; border-radius: 12px; background: #ffffff; border: 1px solid #ebebeb; text-decoration: none; color: #141414`
  - icon circle `<span style="display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex: none; border-radius: 999px; background: #fdf1ca; border: 1px solid #ebd9a0">` > Clock 22 / `#8f5200` / **2**
  - text column `flex: 1; display: flex; flex-direction: column; gap: 2px` > label `font-size: 16px; color: #5c5c5c` "Pending money" + MetricMd `font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums` "₹1,450"
  - count `<span style="font-size: 16px; color: #5c5c5c">2 jobs</span>`
  - ChevronRight 20 / `#141414` / 1.75
- Differences: amber fill vs white card; padding 12/16 vs 16/20; bare icon stroke 1.75 vs circled icon stroke 2; amount and count joined by " · " in one 17/600 span vs split into a 24px metric and a muted count.

### 3.8 Card (bordered white box): four variants
Base string, only `padding`/`gap`/extra differ (note the trailing `; ` in the source):
- **DayCard** (jobs list): `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 4px; `
- **PendingJobCard** (pending): `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 12px; `
- **AnswerCard** (chat): `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 12px; max-width: 92%`
- **StatCard** (hisaab, earned + spent/kept): `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 8px; `
- **ChartCard** (hisaab, three chart cards): `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 14px; `
- **ListBox** (no background, no flex): FieldList wrapper `border: 1px solid #ebebeb; border-radius: 12px; padding: 4px 16px`; EarlierList wrapper `border: 1px solid #ebebeb; border-radius: 12px; padding: 2px 16px`. Differ by 2px vertical padding.

### 3.9 DayCard contents
- header `<div style="font-size: 16px; font-weight: 600; color: #5c5c5c">Today · Sat, Nov 28</div>`
- **JobRow** (first row in a card): `display: flex; align-items: center; gap: 12px; padding: 12px 0;  text-decoration: none; color: #141414`
- **JobRow** (2nd+ row): `display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid #ebebeb; text-decoration: none; color: #141414`
  - In the prototype only the first row ("Sharma ji") is an `<a href="…-imran-job">`; the others are `<div>` with the same style. All rows must be links to their job.
  - left column `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px`
    - title `<span style="font-size: 17px; font-weight: 600">Sharma ji · Sector 12</span>`
    - subtitle `<span style="font-size: 16px; color: #5c5c5c; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">naya MCB lagaya</span>`
  - right column `display: flex; flex-direction: column; align-items: flex-end; gap: 6px`
    - amount `<span style="font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">₹450</span>`
    - Badge (Paid or Pending)

### 3.10 Badge (height 32)
Shared: `display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; box-sizing: border-box; border-radius: 6px; border: 1px solid <line>; background: <soft>; color: <text>; font-size: 16px; font-weight: 500; white-space: nowrap`, icon 16 / stroke = text colour / 2.
- **success**: `display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; box-sizing: border-box; border-radius: 6px; border: 1px solid #d5e5a3; background: #edfac5; color: #3b5b00; font-size: 16px; font-weight: 500; white-space: nowrap`
  - with Wallet icon + "Paid" (job rows, saved sheet Payment row, job page badge row)
  - with Check icon + "Completed" (job page badge row)
- **warning**: `display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; box-sizing: border-box; border-radius: 6px; border: 1px solid #ebd9a0; background: #fdf1ca; color: #8f5200; font-size: 16px; font-weight: 500; white-space: nowrap` with Clock icon + "Pending" (job rows)
- No info or danger badge is drawn in these artboards.

### 3.11 VoiceDock parts
- **DockHint**: `font-size: 16px; color: #5c5c5c; text-align: center` (text per screen, see section 5).
- **TypeButton** (`<a href="…-type-mode">` on jobs, job, pending; `<button type="button">` on saved, history, menu): `justify-self: start; display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: #141414; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer`
  - circle `<span style="display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 999px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05)">` > Keyboard icon 24 / `#141414` / 1.75
  - label `<span style="font-size: 16px; font-weight: 500">Type</span>`
- **SpeakButton (88)** (`<a>` on jobs, job, pending; `<button>` on saved, history, menu): `display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: #141414; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer`
  - circle `<span style="display: inline-flex; align-items: center; justify-content: center; width: 88px; height: 88px; border-radius: 999px; background: #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)">` > Mic icon 36 / `#ffffff` / 2
  - label `<span style="font-size: 16px; font-weight: 600">Speak</span>`
- Only the idle state of the mic is drawn in these eight artboards (listening / thinking / no-mic / no-network states live in the voice-loop artboards: `listening`, `thinking`, `type-mode`, `no-mic`, `network`, `replies`).
- **MicButton (64)** (chat composer, `<button type="button" aria-label="Speak">`): `display: inline-flex; align-items: center; justify-content: center; width: 64px; height: 64px; flex: none; border-radius: 999px; border: 0; background: #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); cursor: pointer` > Mic icon 28 / `#ffffff` / 2. Differences from SpeakButton: 64 vs 88 circle, 28 vs 36 icon, no text label, the button itself is the circle.

### 3.12 Buttons
All share: `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: <h>px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; ...; font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; `, icon 20 / stroke 2.
- **Button56 primary, flexed** (sheet OK on saved + history; `<a>`): `flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; ` > Check 20 / `#ffffff` / 2 + "OK"
- **Button56 primary, block** (hisaab CTA; `<a>`; stretched full width by the column flex parent): ` display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; ` > Mic 20 / `#ffffff` / 2 + "Ask about your money". Same as above minus the `flex: 1 1 0; ` prefix.
- **Button56 secondary, flexed** (sheet Undo; `<a>`): `flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; ` > Undo icon 20 / `#141414` / 2 + "Undo"
- **Button48 secondary, block** (pending "Mark received"; `<button type="button">`; stretched full width by the card's column flex): ` display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 48px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; ` > Check 20 / `#141414` / 2 + "Mark received". Differs from Button56 secondary only by height 48 and no flex prefix.
- **IconButton40 ghost** (job page Edit, `<button type="button" aria-label="Edit">`): `display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; margin: -8px -8px -8px 0; border: 0; border-radius: 8px; background: transparent; cursor: pointer` > Pencil 18 / `#5c5c5c` / 1.75
- No danger button, no disabled, hover, pressed or loading variant is drawn here.
- Sheet button rows: saved `display: flex; gap: 12px` (Undo, OK equal width); history `display: flex` (single OK, full width).

### 3.13 Reply sheet parts (saved, history)
- **Grabber**: `align-self: center; width: 40px; height: 4px; border-radius: 999px; background: #dbdbdb`
- **HeardLine** (history only): `<div style="display: flex; gap: 8px; font-size: 16px; color: #5c5c5c">` > Mic 18 / `#5c5c5c` / 1.75 + `<span>“Sharma ji ke yahan pehle kya kiya tha?”</span>` (curly quotes are part of the text).
- **SheetHeading**: row `display: flex; align-items: center; gap: 14px` > StatusCircle + title `<span style="font-size: 22px; font-weight: 600">`
  - StatusCircle **success** (saved): `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; flex: none; border-radius: 999px; background: #edfac5; border: 1px solid #d5e5a3` > Check 28 / `#3b5b00` / 2. Title "Saved".
  - StatusCircle **info** (history): `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; flex: none; border-radius: 999px; background: #e8e8fb; border: 1px solid #d2d6f5` > History 28 / `#1f149e` / 2. Title = customer + place.
- **ReplyLine** `<p>`: saved `margin: 0; font-size: 19px; line-height: 1.45; color: #141414`; history `margin: 0; font-size: 19px; line-height: 1.45` (no `color`, inherits the same ink).
- **SpeakingRow**: `display: flex; align-items: center; gap: 8px; color: #0c615a; font-size: 16px; font-weight: 500` > Volume icon 20 / `#0c615a` / 1.75 + "Speaking · tap to stop". Drawn as a `<div>`, not a button.
- **FieldList**: wrapper `border: 1px solid #ebebeb; border-radius: 12px; padding: 4px 16px` > `<div style="display: flex; flex-direction: column">` > rows:
  - first row: `display: flex; gap: 12px; padding: 10px 0;  align-items: baseline`
  - later rows: `display: flex; gap: 12px; padding: 10px 0; border-top: 1px solid #ebebeb; align-items: baseline`
  - label `<span style="flex: none; width: 104px; font-size: 16px; color: #5c5c5c">`
  - value `<span style="flex: 1; min-width: 0; font-size: 16px; font-weight: 500; color: #141414">` containing plain text (saved sheet), a Badge (saved sheet Payment row), or EditableValue (job page).
  - **EditableValue** (job page): `<span style="display: flex; align-items: center; gap: 8px"><span style="flex: 1">text</span><IconButton40 ghost Edit/></span>`
- **EarlierList** (history sheet and job page, identical): wrapper `border: 1px solid #ebebeb; border-radius: 12px; padding: 2px 16px` > rows:
  - first: `display: flex; align-items: center; gap: 12px; padding: 10px 0; `
  - later: `display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #ebebeb;`
  - date `<span style="flex: none; width: 76px; font-size: 16px; color: #5c5c5c">Oct 14</span>`
  - work `<span style="flex: 1; min-width: 0; font-size: 16px; font-weight: 500">` (wraps, no ellipsis)
  - amount `<span style="font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">₹250</span>`
  - Rows are not links as drawn.

### 3.14 AsSaidBox (job page)
`<div style="display: flex; flex-direction: column; gap: 6px; padding: 14px 16px; border-radius: 12px; background: #f7f7f7">`
- caption `<span style="display: inline-flex; align-items: center; gap: 6px; font-size: 16px; color: #5c5c5c">` > Mic 16 / `#5c5c5c` / 1.75 + "As said"
- quote `<span style="font-size: 17px; line-height: 1.5">“…”</span>` (curly quotes included in text)

### 3.15 Pending page parts
- total row `display: flex; align-items: baseline; gap: 10px`
  - **MetricLg (plain)**: `font-size: 36px; line-height: 40px; font-weight: 600; letter-spacing: -0.02em` (no tabular-nums here; hisaab's has it, see 3.16)
  - caption `font-size: 17px; color: #5c5c5c`
- **PendingJobCard** inner: top row `display: flex; align-items: flex-start; gap: 12px`
  - text column `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px` > name `font-size: 18px; font-weight: 600`; work `font-size: 16px; color: #5c5c5c`; date `font-size: 16px; color: #5c5c5c` (no nowrap/ellipsis, unlike JobRow)
  - amount `font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap`
  - then Button48 secondary "Mark received" (full width)
  - Near-duplicate of JobRow: name is 18px here vs 17px in JobRow; subtitle wraps here vs single-line ellipsis in JobRow; no badge; align-items flex-start vs center.

### 3.16 Hisaab parts
- **Earned card** (StatCard): title wrapper `display: flex; flex-direction: column; gap: 2px` > CardTitle "Earned this month" (no subtitle); **MetricLg (tabular)** `font-size: 36px; line-height: 40px; font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums` "₹14,250"; caption `font-size: 16px; color: #5c5c5c` "21 jobs · ₹679 per job"; compare row `border-top: 1px dashed #ebebeb; padding-top: 10px; display: flex; justify-content: space-between; font-size: 16px` > `<span style="color: #5c5c5c">October</span>` + `<span style="font-weight: 600">₹16,900</span>`
- **Spent/Kept card** (StatCard): grid `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px`
  - cell 1 `display: flex; flex-direction: column; gap: 4px`
  - cell 2 `display: flex; flex-direction: column; gap: 4px; border-left: 1px dashed #ebebeb; padding-left: 16px`
  - label `font-size: 16px; color: #5c5c5c`; **MetricMd** `font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums`
- **Legend** (Month by month): row `display: flex; gap: 16px`; item `display: inline-flex; align-items: center; gap: 6px; font-size: 16px; color: #5c5c5c`; swatch `width: 12px; height: 12px; border-radius: 3px; background: #0f766e` (Earned) / `width: 12px; height: 12px; border-radius: 3px; background: #f97316` (Spent on parts)
- **MonthBarRow** (x6, oldest first): `display: flex; align-items: center; gap: 10px`
  - month label `flex: none; width: 56px; font-size: 16px; color: #5c5c5c`
  - bars column `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px` > two lines, each `display: flex; align-items: center; gap: 8px`:
    - track `flex: 1; height: 14px` (no background) > fill `width: <pct>%; height: 14px; border-radius: 4px; background: #0f766e` (earned) or `...background: #f97316` (spent)
    - value `flex: none; width: 76px; text-align: right; font-size: 16px; font-weight: 500; font-variant-numeric: tabular-nums`
- **RankBarRow** (Work by type, Regular customers, and chat table answer; identical): `display: flex; flex-direction: column; gap: 6px`
  - head `display: flex; align-items: baseline; gap: 8px` > label `flex: 1; font-size: 16px; font-weight: 500`; count `font-size: 16px; color: #5c5c5c`; amount `font-size: 16px; font-weight: 600; width: 84px; text-align: right` (no tabular-nums)
  - track `height: 10px; border-radius: 999px; background: #f7f7f7` > fill `width: <pct>%; height: 10px; border-radius: 999px; background: #0f766e`
- Near-duplicates: MonthBarRow bar is 14px tall, radius 4px, no track fill, value 76px wide weight 500 tabular; RankBarRow bar is 10px tall, radius 999px, track `#f7f7f7`, amount 84px wide weight 600 not tabular.

### 3.17 Chat parts
- **ChatIntroCard**: `padding: 16px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); color: #ffffff; display: flex; gap: 12px; align-items: flex-start; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)`
  - mark `<span style="display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #0f766e">` > BarChart 20 / `#ffffff` / 1.75
  - copy `<span style="font-size: 16px; line-height: 1.5; color: #a6a6a6">`
- **UserBubble**: `align-self: flex-end; max-width: 82%; padding: 12px 16px; border-radius: 16px 16px 4px 16px; background: #ecf4f3; font-size: 17px; line-height: 1.45`
- **AnswerCard** (3.8) left-aligned (default stretch, capped by `max-width: 92%`):
  - reply `<p style="margin: 0; font-size: 17px; line-height: 1.5">`
  - **figures** body: `display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px` > **StatTile** `display: flex; flex-direction: column; gap: 2px; padding: 12px; border-radius: 8px; background: #f7f7f7` > label `font-size: 16px; color: #5c5c5c` + value `font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums`
  - **table** body: RankBarRow x N (3.16) directly as card children
  - **PeriodLine** `<span style="display: inline-flex; align-items: center; gap: 6px; font-size: 16px; color: #5c5c5c">` > Calendar 16 / `#5c5c5c` / 1.75 + text
- **SuggestionChip** `<button type="button">`: `display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-family: inherit; font-size: 16px; color: #141414; cursor: pointer` > dot `<span style="width: 8px; height: 8px; border-radius: 999px; background: #ff6779">` + text. Row wrapper `display: flex; flex-wrap: wrap; gap: 8px`.
- **ChatInput**: `<label style="flex: 1; min-width: 0; display: flex">` > visually hidden label `<span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">Question</span>` + `<input type="text" placeholder="Ask about your money" style="flex: 1; min-width: 0; height: 56px; box-sizing: border-box; padding: 0 16px; border: 1px solid #8f8f8f; border-radius: 999px; font-family: inherit; font-size: 17px">`. Placeholder colour `#707070` from the helmet rule. No send button is drawn; no focus or filled state is drawn.

### 3.18 Menu parts
- **Identity row**: `display: flex; align-items: center; gap: 12px` > Avatar (static, 3.3) + column `display: flex; flex-direction: column` > name `font-size: 18px; font-weight: 600`; role line `font-size: 16px; color: #5c5c5c`; phone `font-size: 16px; color: #5c5c5c`
- **Language block**: `display: flex; flex-direction: column; gap: 8px`
  - caption `<span style="display: inline-flex; align-items: center; gap: 8px; font-size: 16px; color: #5c5c5c">` > Languages icon 18 / `#5c5c5c` / 1.75 + "Language"
  - **LanguageToggle** track: `display: flex; gap: 4px; padding: 4px; border-radius: 999px; background: #f7f7f7; border: 1px solid #ebebeb`; two `<button type="button">`, order: "हिं" first, "EN" second (same order in both languages).
    - active (`aria-pressed="true"`): `flex: 1; height: 44px; border-radius: 999px; border: 0; font-family: inherit; font-size: 17px; font-weight: 600; cursor: pointer; background: #ffffff; color: #141414; box-shadow: 0 1px 2px rgba(16,16,16,0.05)`
    - inactive (`aria-pressed="false"`): `flex: 1; height: 44px; border-radius: 999px; border: 0; font-family: inherit; font-size: 17px; font-weight: 600; cursor: pointer; background: transparent; color: #5c5c5c; box-shadow: none`
- **MenuRow** list wrapper `display: flex; flex-direction: column`; each `<a>`:
  - default ("My work"): `display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 4px; text-decoration: none; color: #141414; font-size: 17px; font-weight: 500; border-top: 1px solid #ebebeb` > ShieldCheck 22 / `#141414` / 1.75 + `<span style="flex: 1">My work</span>` + ChevronRight 20 / `#5c5c5c` / 1.75
  - danger ("Log out"): `display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 4px; text-decoration: none; color: #c22f48; font-size: 17px; font-weight: 500; border-top: 1px solid #ebebeb` > LogOut 22 / `#c22f48` / 1.75 + `<span style="flex: 1">Log out</span>` + ChevronRight 20 / `#5c5c5c` / 1.75
  - Every row (including the first) has the top rule.

### 3.19 Near-duplicate summary (do not merge silently)
| Family | Variant A | Variant B | Difference |
|---|---|---|---|
| Body | R3a `padding: 20px; gap: 12px` | R3b `padding: 20px; gap: 14px` (chat) / R3c `padding: 20px 20px 28px; gap: 14px` (hisaab) | gap 12 vs 14; bottom padding 20 vs 28 |
| Page title | 22px (jobs) | 24px (job, pending, hisaab, chat) | font-size |
| Title group gap | job: `gap: 4px` | hisaab: `gap: 2px` | 2px |
| Card | 16/4, 16/12, 16/12+max-width 92%, 20/8, 20/14 | | padding and gap |
| ListBox | `padding: 4px 16px` (FieldList) | `padding: 2px 16px` (EarlierList) | 2px |
| Pending entry | PendingBanner | PendingRowLink | see 3.7 |
| Row title | JobRow 17px | PendingJobCard 18px | 1px |
| Amount | 18/600 tabular (rows) | 16/600 w84 (rank bars), 16/500 w76 tabular (month bars), 20/600 tabular (tiles), 24/32 metric, 36/40 metric | size/weight/width |
| MetricLg | pending: no tabular-nums | hisaab: `font-variant-numeric: tabular-nums` | one property |
| Clock icon | 22 / 1.75 (banner) | 22 / 2 (hisaab circle), 16 / 2 (badge) | stroke/size |
| ChevronRight | `#141414` (pending links) | `#5c5c5c` (menu rows) | stroke colour |
| Mic button | 88 with label | 64 without label | see 3.11 |
| Secondary button | 56 flexed (Undo) | 48 block (Mark received) | height, flex |
| ReplyLine | with `color: #141414` (saved) | without (history) | no visual change |
| Dock controls | `<a>` | `<button>` | tag only |
| Header controls | `<a>` | `<button>` on hisaab/chat | tag only |

---

## 4. Icons

All: `viewBox="0 0 24 24"`, `fill="none"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.

| Name (lucide) | Inner markup (verbatim) | Uses: size / stroke / stroke-width |
|---|---|---|
| BarChart (`bar-chart-3` / `chart-column`) | `<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>` | 20 / `#ffffff` / 1.75 (header pill, all screens; chat intro mark) |
| Zap (`zap`) | `<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>` | 18 / `#a6a6a6` / 1.75 (trade line, electrician) |
| Clock (`clock`) | `<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>` | 22 / `#8f5200` / 1.75 (PendingBanner); 22 / `#8f5200` / 2 (PendingRowLink circle); 16 / `#8f5200` / 2 (Pending badge) |
| ChevronRight (`chevron-right`) | `<path d="m9 18 6-6-6-6"/>` | 20 / `#141414` / 1.75 (PendingBanner, PendingRowLink); 20 / `#5c5c5c` / 1.75 (menu rows) |
| ChevronLeft (`chevron-left`) | `<path d="m15 18-6-6 6-6"/>` | 22 / `#141414` / 1.75 (BackLink) |
| Wallet (`wallet`) | `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>` | 16 / `#3b5b00` / 2 (Paid badge) |
| Check (`check`) | `<path d="M20 6 9 17l-5-5"/>` | 16 / `#3b5b00` / 2 (Completed badge); 28 / `#3b5b00` / 2 (Saved circle); 20 / `#ffffff` / 2 (OK button); 20 / `#141414` / 2 (Mark received) |
| Keyboard (`keyboard`) | `<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>` | 24 / `#141414` / 1.75 (Type) |
| Mic (`mic`) | `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>` | 36 / `#ffffff` / 2 (Speak 88); 28 / `#ffffff` / 2 (chat mic 64); 20 / `#ffffff` / 2 (hisaab CTA); 18 / `#5c5c5c` / 1.75 (HeardLine); 16 / `#5c5c5c` / 1.75 (As said) |
| Volume (`volume-2`) | `<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6M19.4 18.4a9 9 0 0 0 0-12.8"/>` | 20 / `#0c615a` / 1.75 (SpeakingRow) |
| Undo (`undo-2`) | `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>` | 20 / `#141414` / 2 (Undo button) |
| History (`history`) | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>` | 28 / `#1f149e` / 2 (history status circle) |
| Pencil (`pencil`) | `<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>` | 18 / `#5c5c5c` / 1.75 (Edit) |
| Languages (`languages`) | `<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>` | 18 / `#5c5c5c` / 1.75 (menu Language caption) |
| ShieldCheck (`shield-check`) | `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>` | 22 / `#141414` / 1.75 (My work row) |
| LogOut (`log-out`) | `<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>` | 22 / `#c22f48` / 1.75 (Log out row) |
| Calendar (`calendar`) | `<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>` | 16 / `#5c5c5c` / 1.75 (chat PeriodLine) |

---

## 5. Strings

### 5.1 UI strings

| Proposed key | EN | HI | Where |
|---|---|---|---|
| `nav.hisaab` | Hisaab | हिसाब | header pill (all), hisaab `<h1>`, chat BackLink |
| `a11y.accountMenu` | Account menu | Account menu (drawn untranslated in hi files) | AvatarButton aria-label |
| `trade.electrician` | Electrician | इलेक्ट्रीशियन | TradeLine, menu role line (trade label, from the trade table) |
| `jobs.title` | Jobs | काम | jobs `<h1>`; BackLink on job, pending, hisaab |
| `money.pending` | Pending money | पैसा बाक़ी | PendingBanner label, pending `<h1>`, PendingRowLink label |
| `money.pending.bannerValue` | {amount} · {n} jobs | {amount} · {n} job | PendingBanner value ("₹1,450 · 2 jobs" / "₹1,450 · 2 job") |
| `day.today` | Today | आज | DayCard header prefix |
| `day.yesterday` | Yesterday | कल | DayCard header prefix |
| `payment.paid` | Paid | मिले | success badge (rows, saved sheet, job page) |
| `payment.pending` | Pending | बाक़ी | warning badge |
| `payment.receivedValue` | Received | मिले | job page Payment field value (plain text) |
| `jobs.noCustomer` | No customer | बिना ग्राहक | JobRow title when the job has no customer |
| `dock.hint.jobs` | Say: whose job, what you did, how much | बोलिए: किसका काम, क्या किया, कितने पैसे | VoiceDock hint on jobs (and under the sheets) |
| `dock.hint.job` | Say more for {customer}, no name needed | {customer} के लिए बोलिए, नाम ज़रूरी नहीं | VoiceDock hint on job page ("Sharma ji") |
| `dock.hint.pending` | Or say: “{example}” | या बोलिए: “{example}” | VoiceDock hint on pending; example drawn "Khanna ji ne 650 de diye" / "Khanna ji ने 650 दे दिए" |
| `dock.type` | Type | लिखें | TypeButton label |
| `dock.speak` | Speak | बोलिए | SpeakButton label; chat mic aria-label |
| `reply.saved.title` | Saved | Save हो गया | saved sheet heading |
| `reply.speaking` | Speaking · tap to stop | बोल रहा है · रोकने के लिए tap करें | SpeakingRow (saved, history) |
| `field.customer` | Customer | ग्राहक | saved sheet FieldList |
| `field.finding` | Finding | क्या मिला | saved sheet + job page FieldList |
| `field.work` | Work | काम | saved sheet + job page FieldList |
| `field.amount` | Amount | Amount (drawn untranslated in hi files) | saved sheet + job page FieldList |
| `field.payment` | Payment | पेमेंट | saved sheet + job page FieldList |
| `action.undo` | Undo | हटाएँ | saved sheet secondary button |
| `action.ok` | OK | ठीक है | saved + history sheet primary button |
| `status.completed` | Completed | Complete | job page badge |
| `job.asSaid` | As said | जैसा बोला | AsSaidBox caption |
| `action.edit` | Edit | बदलें | Edit button aria-label (x4) |
| `job.earlierHere` | Earlier here · {n} | यहाँ पहले · {n} | job page SectionHeading |
| `pending.fromJobs` | from {n} jobs | {n} job से | pending total caption |
| `pending.markReceived` | Mark received | पैसे मिल गए | PendingJobCard button |
| `a11y.close` | Close | बंद करें | menu scrim aria-label |
| `menu.worksAlone` | {trade} · works alone | {trade} · अकेले | menu role line ("Electrician · works alone" / "इलेक्ट्रीशियन · अकेले") |
| `menu.language` | Language | भाषा | menu caption |
| `lang.hi.short` | हिं | हिं | LanguageToggle first segment |
| `lang.en.short` | EN | EN | LanguageToggle second segment |
| `menu.myWork` | My work | मेरा काम | MenuRow |
| `menu.logout` | Log out | Logout करें | MenuRow danger |
| `hisaab.earnedThisMonth` | Earned this month | इस महीने की कमाई | StatCard title |
| `hisaab.jobsAndAverage` | {n} jobs · {avg} per job | {n} job · {avg} प्रति job | StatCard caption |
| `hisaab.spentOnParts` | Spent on parts | सामान पर खर्च | StatCard label, legend |
| `hisaab.kept` | Kept | बचे | StatCard label, chat StatTile |
| `count.jobs` | {n} jobs | {n} job | PendingRowLink count, RankBarRow count |
| `hisaab.monthByMonth` | Month by month | महीने दर महीने | ChartCard title |
| `hisaab.last6Months` | Last 6 months | पिछले 6 महीने | ChartCard subtitle |
| `hisaab.earned` | Earned | कमाई | legend; chat StatTile |
| `hisaab.workByType` | Work by type | काम के हिसाब से | ChartCard title |
| `hisaab.thisMonth` | This month | इस महीने | ChartCard subtitle |
| `hisaab.regularCustomers` | Regular customers | पक्के ग्राहक | ChartCard title |
| `hisaab.regularSubtitle` | Most jobs in the last 6 months | पिछले 6 महीने में सबसे ज़्यादा job | ChartCard subtitle |
| `hisaab.askCta` | Ask about your money | अपने हिसाब के बारे में पूछिए | hisaab primary CTA |
| `ask.title` | Ask | पूछिए | chat `<h1>` |
| `ask.intro` | I count from your saved jobs. Ask about earnings, spending or pending money. I never change anything. | मैं आपके save किए job से गिनता हूँ। कमाई, खर्च या बाक़ी पैसे के बारे में पूछिए। मैं कुछ नहीं बदलता। | ChatIntroCard |
| `ask.spent` | Spent | खर्च | chat StatTile |
| `ask.period.completed` | {range} · {n} completed jobs | {range} · {n} complete job | PeriodLine (figures answer) |
| `ask.period.top` | {range} · {n} jobs, top {k} shown | {range} · {n} job, ऊपर के {k} | PeriodLine (table answer) |
| `ask.suggestion.pending` | Kiska paisa baaki hai? | किसका पैसा बाक़ी है? | SuggestionChip 1 |
| `ask.suggestion.monthly` | Har mahine kitna kamaya? | हर महीने कितना कमाया? | SuggestionChip 2 |
| `ask.inputLabel` | Question | सवाल | visually hidden input label |
| `ask.placeholder` | Ask about your money | पैसे के बारे में पूछिए | chat input placeholder (HI differs from `hisaab.askCta`) |
| `worktype.wiring` | Wiring | Wiring | RankBarRow label |
| `worktype.mcb_fuse` | MCB and fuse | MCB और fuse | RankBarRow label |
| `worktype.fan` | Fan | पंखा | RankBarRow label |
| `worktype.geyser` | Geyser | Geyser | RankBarRow label |
| `worktype.other` | Other work | दूसरे काम | RankBarRow label |
| month short names | Jun, Jul, Aug, Sep, Oct, Nov | जून, जुलाई, अगस्त, सितंबर, अक्टूबर, नवंबर | MonthBarRow label; dates |
| month long name | October | अक्टूबर | Earned card compare row |
| weekday short names | Sat, Fri, Wed | शनि, शुक्र, बुध | DayCard header, job timestamp, pending card date |

Notes: Hindi keeps the Latin loanword "job" as the count noun and never pluralises it ("2 job", "21 job"); English pluralises ("2 jobs"; singular form not drawn). Mixed script is deliberate: "Save हो गया", "Logout करें", "tap करें", "Complete", "प्रति job", "complete job".

### 5.2 Sample data (comes from the API; not UI strings)

| EN | HI | Where |
|---|---|---|
| Imran | Imran | header name, menu name |
| I | I | avatar initial |
| +91 90000 00001 | +91 90000 00001 | menu phone |
| Sharma ji · Sector 12 | Sharma ji · Sector 12 | JobRow title, sheet Customer value, history sheet title, job `<h1>`, hisaab customer row |
| Gupta ji / Khanna ji / Bansal ji / Mehra ji | same | JobRow titles, pending cards, hisaab customers |
| naya MCB lagaya | नया MCB लगाया | JobRow subtitle, Work value |
| tubelight lagayi | tubelight लगायी | JobRow subtitle |
| geyser ka thermostat badla | geyser का thermostat बदला | JobRow subtitle, pending card |
| poore ghar ki wiring check ki | पूरे घर की wiring check की | JobRow subtitle |
| inverter ka connection theek kiya | inverter का connection ठीक किया | JobRow subtitle, pending card |
| fan regulator badla | fan regulator बदला | JobRow subtitle (no-customer job) |
| MCB baar baar trip ho raha tha | MCB बार बार trip हो रहा था | Finding value |
| pankhe ka regulator badla / switchboard theek kiya | पंखे का regulator बदला / switchboard ठीक किया | EarlierList rows |
| ₹450, ₹400, ₹650, ₹1,200, ₹800, ₹200, ₹250, ₹350, ₹1,450 | same | amounts |
| Today · Sat, Nov 28 / Yesterday · Fri, Nov 27 / Wed, Nov 25 | आज · शनि, 28 नवंबर / कल · शुक्र, 27 नवंबर / बुध, 25 नवंबर | DayCard headers |
| Sat, Nov 28, 11:40 | शनि, 28 नवंबर, 11:40 | job timestamp |
| Fri, Nov 27 / Wed, Nov 25 | शुक्र, 27 नवंबर / बुध, 25 नवंबर | pending card dates |
| Oct 14 / Aug 22 | 14 अक्टूबर / 22 अगस्त | EarlierList dates |
| Sharma ji: naya MCB lagaya, ₹450 received. Saved. | Sharma ji: नया MCB लगाया, 450 रुपये मिले। Save हो गया। | saved sheet ReplyLine (server reply) |
| “Sharma ji ke yahan pehle kya kiya tha?” | “Sharma ji के यहाँ पहले क्या किया था?” | history HeardLine (transcript) |
| Visited 2 times. Last time: pankhe ka regulator badla. | 2 बार गए थे, पिछली बार पंखे का regulator बदला। | history ReplyLine (server reply) |
| “Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.” | “Sharma ji के घर MCB बार बार trip हो रहा था, नया MCB लगाया, साढ़े चार सौ रुपये लिए।” | AsSaidBox quote |
| Nov 1 – 28, 2026 | 1 – 28 नवंबर 2026 | hisaab range |
| ₹14,250; 21 jobs · ₹679 per job; October ₹16,900; ₹3,150; ₹11,100; ₹1,450 / 2 jobs | same numbers | hisaab stat cards |
| Jun ₹12,400 / ₹2,900 (71% / 17%); Jul ₹15,800 / ₹3,600 (90% / 21%); Aug ₹13,200 / ₹3,100 (75% / 18%); Sep ₹17,500 / ₹4,200 (100% / 24%); Oct ₹16,900 / ₹3,800 (97% / 22%); Nov ₹14,250 / ₹3,150 (81% / 18%) | same | Month by month |
| Wiring 6 jobs ₹4,800 (100%); MCB and fuse 5 jobs ₹2,900 (60%); Fan 4 jobs ₹2,350 (49%); Geyser 2 jobs ₹1,900 (40%); Other work 4 jobs ₹2,300 (48%) | same | Work by type |
| Bansal ji 7 jobs ₹6,200 (100%); Gupta ji 5 jobs ₹3,450 (56%); Sharma ji · Sector 12 3 jobs ₹1,050 (17%) | same | Regular customers |
| Pichhle mahine kitna kamaya? | पिछले महीने कितना कमाया? | chat UserBubble 1 |
| October: ₹16,900 earned from 26 jobs. ₹3,800 spent on parts, ₹13,100 kept. | अक्टूबर में ₹16,900 की कमाई, 26 job। सामान पर ₹3,800 खर्च, ₹13,100 बचे। | chat answer 1 reply |
| ₹16,900 / ₹3,800 / ₹13,100 | same | chat StatTiles |
| Oct 1 – 31 · 26 completed jobs | 1 – 31 अक्टूबर · 26 complete job | chat PeriodLine 1 |
| Kis kaam se sabse zyada kamaai hui? | किस काम से सबसे ज़्यादा कमाई हुई? | chat UserBubble 2 |
| This month wiring earned the most: ₹4,800 from 6 jobs. | इस महीने wiring से सबसे ज़्यादा कमाई: 6 job से ₹4,800। | chat answer 2 reply |
| Nov 1 – 28 · 21 jobs, top 3 shown | 1 – 28 नवंबर · 21 job, ऊपर के 3 | chat PeriodLine 2 |
| Khanna ji ne 650 de diye | Khanna ji ने 650 दे दिए | pending dock hint example (built from the first pending job) |

Customer names stay in Latin script in both languages as drawn; work/finding text and server replies are shown in the script of the selected language (romanised Hindi in EN, Devanagari with Latin loanwords in HI).

---

## 6. Data shown

Common formats:
- **Rupees**: `₹` immediately followed by digits with comma grouping (`₹450`, `₹1,200`, `₹14,250`); no decimals; nothing at or above ₹1,00,000 is drawn, so lakh grouping is undefined (see open questions).
- **Separator**: ` · ` (space, middle dot U+00B7, space) joins fragments; ranges use ` – ` (space, en dash, space).
- **Dates EN**: `Sat, Nov 28` (weekday short, month short, day); `Oct 14` (month short, day); `Nov 1 – 28, 2026`; `Oct 1 – 31`; time `11:40` appended after `, `.
- **Dates HI**: `शनि, 28 नवंबर` (weekday short, day, full month); `14 अक्टूबर`; `1 – 28 नवंबर 2026` (no comma before the year); `1 – 31 अक्टूबर`; time `11:40` appended after `, `. Digits stay Latin.
- **Counts**: EN `{n} jobs`; HI `{n} job`.

### imran-jobs (also the list under saved / history / menu)
- Header: user name ("Imran"), avatar initial (first letter of the name), trade label + trade icon (electrician = Zap).
- PendingBanner: total rupees due across all jobs with payment pending (`pending`) and the number of such jobs, as `{amount} · {n} jobs`. Presumably hidden when nothing is pending (not drawn).
- Day cards: jobs grouped by India calendar day of latest activity, newest day first; header is `Today · <date>`, `Yesterday · <date>`, otherwise just `<date>`. Row order inside a day is presumably newest first.
- JobRow: title = customer name, plus ` · place` when the customer has a place ("Sharma ji · Sector 12"); "No customer" when there is none. Subtitle = the job's work line (newest update's work, else finding/complaint), single line with ellipsis. Amount = job total. Badge = payment state: Paid (success, wallet) or Pending (warning, clock).

### imran-saved
- Heading "Saved"; ReplyLine = the server's spoken reply (`reply.en` / `reply.hi`); SpeakingRow while TTS plays.
- FieldList = what was filed from the sentence: Customer (name · place), Finding, Work, Amount (rupees), Payment (Paid badge). Undo is offered (`can_undo`).

### imran-history
- HeardLine = the transcript of what was asked, in curly quotes.
- Title = whose history (customer · place); ReplyLine = server reply (visit count + last work).
- EarlierList rows: date of each earlier job (no year), its work text, its amount; newest first (Oct 14 before Aug 22).

### imran-job
- Title = customer · place; timestamp = when the job was said/saved (`Sat, Nov 28, 11:40`).
- Badges: job status (Completed, check) and payment state (Paid, wallet).
- AsSaidBox = the original spoken sentence (transcript) in curly quotes.
- Fields: Finding, Work, Amount (`₹450`), Payment (text "Received", not a badge), each with an Edit affordance.
- "Earlier here · {n}": count and list of the same customer's earlier jobs (date, work, amount), newest first.
- Dock hint names the customer.

### imran-pending
- Total pending rupees (36px metric) and "from {n} jobs".
- One card per pending job, newest first (Fri Nov 27, then Wed Nov 25): customer name (no place drawn for these), work line (wraps), job date (`Fri, Nov 27`), amount due, "Mark received" action.
- Dock hint example sentence uses the first card's customer and amount without the rupee sign or grouping ("650").

### imran-menu
- Avatar initial, name, `{trade} · works alone` (solo account), phone formatted `+91 90000 00001` (country code, 5+5 digit groups).
- Current UI language as the pressed segment.

### imran-hisaab
- Range line = first day of the current month to today (`Nov 1 – 28, 2026`).
- Earned this month: total earned; `{jobs} jobs · {average} per job` (average = earned / jobs rounded to a whole rupee: 14,250 / 21 = 679); compare row = last month's full name and its earned total.
- Spent on parts (this month) and Kept (= earned − spent: 14,250 − 3,150 = 11,100).
- Pending money: total due and number of jobs (same numbers as the Jobs banner).
- Month by month: last 6 calendar months, oldest first, current month last; per month two bars (earned teal, spent orange) each with its rupee value. Bar widths are percentages of the largest earned value in the six months (Sep ₹17,500 = 100%), for BOTH series (e.g. spent ₹2,900 = 17%), rounded to whole percent.
- Work by type (this month): rows of work-type label, job count, rupee value; ordered by value descending with "Other work" always last (it is ₹2,300 but sits below Geyser ₹1,900); top four types then Other. Bar width = value / largest value in the list. The values sum to the month's earned (14,250) and the counts to its jobs (21).
- Regular customers ("Most jobs in the last 6 months"): top 3 customers ordered by job count descending; each shows name (· place), job count, rupee value; bar width = value / largest value.

### imran-chat
- Thread oldest first: user question (right bubble), then the app's answer card (left).
- Answer of kind figures: reply sentence; three tiles Earned / Spent / Kept; PeriodLine `{range} · {n} completed jobs`.
- Answer of kind table (group by work type): reply sentence; RankBarRows (label, job count, value; bar = value / largest); PeriodLine `{range} · {n} jobs, top {k} shown`.
- Suggestion chips: two canned follow-up questions, shown after the last answer.

---

## 7. Interactions and states

Prototype navigation (hrefs; hi files link to the `hi-` twins):
- Header pill "Hisaab" -> `imran-hisaab` (from jobs, saved, history, job, pending, menu). On hisaab and chat it is a `<button>` with no target.
- Avatar "Account menu" -> `imran-menu` (overlay). On hisaab and chat it is a `<button>` with no target (should still open the menu).
- PendingBanner (jobs) and PendingRowLink (hisaab) -> `imran-pending`.
- JobRow "Sharma ji · Sector 12" -> `imran-job`. Other rows are inert in the prototype only.
- Dock Type -> `type-mode` artboard (typed input mode; outside this assignment). Dock Speak -> `imran-saved` from jobs and pending (speak a finished job / a payment, get the Saved sheet); -> `imran-history` from the job page (ask about the customer, get the History answer). Under an open sheet/menu the dock controls are plain buttons.
- Saved sheet: Undo -> back to `imran-jobs` (undo the save, close the sheet); OK -> `imran-jobs` (close the sheet).
- History sheet: OK -> `imran-jobs` (close the sheet). No Undo (nothing was changed).
- BackLink: "Jobs" -> `imran-jobs` from job, pending, hisaab; "Hisaab" -> `imran-hisaab` from chat.
- Menu: scrim `<a aria-label="Close">` -> `imran-jobs` (close); "My work" -> `#` (no target in the prototype); "Log out" -> `login`.
- Hisaab CTA "Ask about your money" -> `imran-chat`.
- Chat: no hrefs besides the BackLink; chips, input and mic are inert in the prototype.

Controls and intended behaviour:
- **LanguageToggle**: two `aria-pressed` buttons; the pressed one has the white fill + shadow-xs. Tapping the other switches the whole UI language (en file shows EN pressed, hi file shows हिं pressed). Order is always हिं then EN.
- **Edit (pencil)** per field on the job page (P1.2): opens an edit of that field; the editing state itself is not drawn in these artboards.
- **Mark received** per pending job: marks the job paid (backend `POST /api/jobs/:id/payment`); the resulting state (card removed / reply sheet) is not drawn here. The dock hint offers the voice equivalent.
- **SpeakingRow**: "tap to stop" implies tapping stops the read-aloud; state after stopping not drawn.
- **Reply sheet**: opens over a 50% scrim after a voice/typed turn; grabber implies drag-to-dismiss (not specified); scrim is not a link in the sheet artboards.
- **SuggestionChip**: sends its text as a question. **Chat input**: free-text question; mic 64 starts voice input. No send button, no pending/typing/empty-thread/error state drawn.
- **Speak 88**: starts listening (states in the voice-loop artboards).

States drawn across these artboards for multi-state elements:
- Reply sheet: Saved (success circle, field list, Undo + OK) and History answer (heard line, info circle, earlier list, OK). Other sheet states are in `replies` / `reply-saved`.
- Badge: success+wallet (Paid), success+check (Completed), warning+clock (Pending).
- LanguageToggle segment: pressed / not pressed.
- MenuRow: default / danger.
- Header controls: link vs button (same look).

Helmet rules: only `input::placeholder{color:#707070}` matters here; `a` / `a:hover` colours are overridden inline everywhere. No transitions or animations are defined.

---

## 8. EN vs HI

`skeleton-diff` result per artboard:
- imran-jobs, imran-saved, imran-history, imran-job, imran-pending, imran-hisaab, imran-chat: "identical skeleton (tags, styles, sizes): only the text differs".
- imran-menu: the only difference is the LanguageToggle pressed state swapped: in EN the first button (हिं) has `...background: transparent; color: #5c5c5c; box-shadow: none` / `aria-pressed="false"` and the second (EN) has `...background: #ffffff; color: #141414; box-shadow: 0 1px 2px rgba(16,16,16,0.05)` / `aria-pressed="true"`; in HI it is the reverse. This is state, not a structural difference.

Text-level notes: `aria-label="Account menu"` and the field label "Amount" are the same English text in the hi files; all hrefs point at `hi-` files; `<html lang>` differs. Fixed-width columns are NOT widened for Hindi: date column 76px ("14 अक्टूबर"), month column 56px ("सितंबर", "अक्टूबर"), field label column 104px, so Hindi may wrap inside them exactly as the same CSS dictates.

---

## 9. Responsive notes

These are mobile artboards (no web artboards in this assignment). What the CSS implies:
- The root is a fixed `width: 390px` column; all inner regions are fluid inside it (`flex: 1; min-width: 0`, percentage bars, `minmax(0, 1fr)` grids), so the column can be given `width: 100%` on narrower/wider phones without other changes. The MenuPanel is a fixed `width: 312px` anchored `right: 12px; top: 76px`.
- For phones and tablets the user asked for this mobile design; the overview says "a wide screen shows the same column centred", and the `laptop` artboard draws that as a 390px column centred on `#f5f5fc` with `box-shadow: 0 0 0 1px #ebebeb` around it. A tablet therefore either stretches the column or centres a 390px column on `#f5f5fc` (open question).
- Text that can overflow: JobRow subtitle is `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`; amounts, badges and buttons are `white-space: nowrap`; chat chips wrap by row (`flex-wrap: wrap`); UserBubble `max-width: 82%`, AnswerCard `max-width: 92%`.
- Vertical: header and footer are `flex: none`; the body is `flex: 1; min-height: 0` and must scroll.

---

## 10. Open questions

1. **Tablet layout**: stretch the column to the tablet width, or keep a 390px column centred on `#f5f5fc` (as the `laptop` artboard does)? Which max-width, if any? And where is the phone/tablet vs web breakpoint (current code uses 1024px)?
2. **Scrolling**: body is drawn `overflow: hidden`; assumed `overflow-y: auto` in the app with pinned header and dock. On hisaab there is no dock: confirm voice input is intentionally absent there (the CTA goes to Ask).
3. **Only the first JobRow is a link** in the prototype; assumed all rows open their job. EarlierList rows are not links; should they open the earlier job?
4. **Routes** for Pending money and Ask are not defined by the design (proposed `/pending` and `/summary/ask`); Hisaab reuses `/summary` or becomes `/hisaab`?
5. **Header on hisaab/chat**: "Hisaab" pill and avatar are inert `<button>`s with no current-page styling. Should the pill be hidden, disabled or styled as current on those pages? The avatar should presumably still open the menu.
6. **"My work" in the menu links to `#`** for the solo persona; does a solo account have a My work page (route `/my-work`)?
7. **Untranslated Hindi**: `aria-label="Account menu"` and the label "Amount" are English in the hi artboards; "Completed" becomes "Complete". Ship as drawn or translate?
8. **Paid vs Received**: the Payment field shows a "Paid" badge in the saved sheet but plain text "Received" on the job page (both "मिले" in Hindi). Confirm two EN strings.
9. **Job page has no Customer field row** (customer is only the title) while the saved sheet lists Customer first; how is the customer name edited (P1.2 allows it)? The editing state of a field (inline input, sheet, voice) is not drawn here.
10. **Saved sheet has no heard/transcript line** while the history sheet has one; intentional?
11. **Reply text currency**: EN reply says "₹450 received", HI reply says "450 रुपये मिले" (no ₹). This is server text; just noting the mismatch.
12. **Time format** "11:40": 24-hour or 12-hour without am/pm? Year is never shown for older dates ("Oct 14"): what about jobs from a previous year?
13. **Rupee grouping at 1 lakh and above** (`₹1,00,000` vs `₹100,000`) is not drawn.
14. **Day-card ordering inside a day** and the EN singular ("1 job") are not drawn; the pending banner / PendingRowLink state when nothing is pending is not drawn (hide?).
15. **Fixed columns in Hindi**: 76px date column ("14 अक्टूबर") and 56px month column ("अक्टूबर", "सितंबर") will likely wrap or overflow at 16px; the artboards keep the EN widths. Keep as drawn?
16. **Mark received**: result state (reply sheet? undo? card removal animation) not drawn; pressed/disabled/loading states of all buttons are not drawn anywhere in this set.
17. **SpeakingRow** is a `<div>`; needs to be a button for "tap to stop". State after speech ends (row hidden? replaced by a replay control?) is not drawn here.
18. **Bottom sheet dismissal**: grabber suggests drag-down; scrim tap is not wired in the sheet artboards (it is in the menu). Should scrim tap equal OK?
19. **Chat**: no send button for typed questions (Enter only?), no empty thread, loading, error, or "clear chat" control (backend has `DELETE /api/ask`); where do the two suggestion chips come from (fixed strings vs server), and are they shown only after the last answer? Other answer kinds the backend can return (`series`, `compare`, `result: null`) are not drawn on mobile.
20. **Hisaab month picker**: the range line is static text; the backend/web have a month picker ("Hisaab takes a month"). None is drawn on mobile.
21. **Work-type labels in Hindi** mix scripts ("Wiring", "Geyser", "MCB और fuse", "पंखा"); they should come from the shared work-type table (`shared/workTypes.ts`) rather than new strings. That table currently differs from the drawing in two labels: id `other` is "Other work" / "बाकी काम" (design draws "दूसरे काम"), and the geyser type is "Geyser and appliances" / "Geyser और appliance" (design draws "Geyser" in both languages). `wiring`, `mcb_fuse`, `fan` match. Which side wins?
22. **Regular customers bar**: sorted by job count but bar length follows rupee value (drawn 100% / 56% / 17%); confirm that is intended.
23. **Trade icon**: only the electrician (Zap) is drawn in this set; icons for other trades come from other artboards.
24. **Focus rings**: Tessera defines a 2px focus outline (`focus` token, violet by default); no focus style is drawn. Use the teal primary for it?
