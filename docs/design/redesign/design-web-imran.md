# Design spec: the "web-imran" artboards (web, desktop only)

Source: `<repo>/canvas/{en,hi}-web-imran-{jobs,customer,menu,hisaab,ask}.dc.html`.
All style strings below are copied by script from the artboards with the `{{holes}}` resolved to the shipped teal default (`primary` = `#0f766e`). Nothing is paraphrased. Where a string ends in `; ` (trailing space) or has a double space, that is how the artboard has it; it is harmless.

Product framing (from `canvas/Main.dc.html`): "KaamKosh. One sentence in, one line back, *saved*." Five steps: Tap the mic, Say one sentence, Tap to stop, Filed and saved, One line back. Imran is the "Solo electrician" persona (login `90000 00001`, OTP `1111`): "Says a finished job; it is saved under the customer. Asks what was done before. Hisaab and Ask for his money." Scope tags: "Jobs, job page, reply sheet P0 · money P1.5 · Hisaab P1.10 · Ask P1.11". The canvas row these five artboards sit in is titled "Web · Imran, solo electrician".

## 0. Colour holes and tokens used on these five artboards

The artboard script only does colour maths (no behaviour): it derives every teal shade from the `primary` prop.

| Hole | Formula | Value with `#0f766e` | Used for |
|---|---|---|---|
| `{{primary}}` | the prop | `#0f766e` | brand mark, mic buttons, primary buttons, chart "Earned" bars, progress fills, legend swatch, assistant mark |
| `{{primarySoft}}` | mix white 92% | `#ecf4f3` | avatar fill, active filter pill, "Just saved" row tint, primary badge fill, user chat bubble, primary stat icon box |
| `{{primaryLine}}` | mix white 75% | `#c3dddb` | border of active filter pill, primary badge, primary stat icon box |
| `{{primaryText}}` | mix black 18% | `#0c615a` | text/icon of active filter pill, primary badge, primary stat icon; default `a` colour in helmet CSS |
| `{{primaryShadow}}` | fixed recipe | `inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` | primary buttons and mic buttons |

Other holes the script defines (`primaryMid`, `primaryLight`, `primaryPale`, `primaryTint`, `primaryMist`, `pDarkSoft`, `pDarkLine`, `pDarkText`) are NOT used on these five artboards.

Literal to Tessera token map (keep the literal; the token is the name behind it):

| Literal | Tessera token | Where |
|---|---|---|
| `#101010` | `shell` | page background, reply card inside the dark panel |
| `#181818` | `shell-raised` | active nav pill, top stop of the dark panel gradient |
| `#222222` | `shell-overlay` | pressed language button, dark input, dark secondary button, kbd, suggestion chip, context chip |
| `#303030` | `shell-high` | bottom stop of the gradient, Send icon button |
| `#2a2a2a` | `shell-line` | hairlines on the shell |
| `#ffffff` | `surface` / `on-shell` / `on-primary` | sheet, cards, text on dark |
| `#a6a6a6` | `on-shell-muted` | inactive nav, muted text on dark, `.dk` placeholder |
| `#f7f7f7` | `surface-subtle` | table head, group rows, progress tracks, inactive count chip, "As said" box, figure tiles, segmented control ground |
| `#ebebeb` | `line` | card and table borders, row rules, dashed stat dividers |
| `#8f8f8f` | `line-strong` | search input border |
| `#141414` | `ink` | default text |
| `#5c5c5c` | `ink-muted` | secondary text, icons in controls |
| `#707070` | `ink-subtle` | stat tile hint line, light placeholders |
| `#edfac5` / `#d5e5a3` / `#3b5b00` | `success-soft` / `success-line` / `success-text` (light) | Paid and Completed badges, "Kept" icon box |
| `#fdf1ca` / `#ebd9a0` / `#8f5200` | `warning-soft` / `warning-line` / `warning-text` (light) | Pending badge, "Spent on parts" and "Pending money" icon boxes |
| `#26330f` / `#3f5318` / `#c6e77e` | `success-soft` / `success-line` / `success-text` (DARK theme values) | "Saved" status circle inside the dark panel |
| `#1e1d4a` / `#33317a` / `#b9b7ff` | `info-soft` / `info-line` / `info-text` (DARK theme values) | "history answer" status circle inside the dark panel |
| `#c22f48` | `danger-text` | Log out item, "Not in scope" crosses |
| `#137a54` | `trend-up` | "What I can answer" ticks |
| `#f97316` | `data-orange` | "Spent on parts" bars and legend swatch |
| `#ff6779` | `data-coral` | suggestion chip dot |
| `0 1px 2px rgba(16,16,16,0.05)` | `shadow-xs` | secondary buttons, month select, segmented active button, Ask composer |
| `0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)` | `shadow-md` | dark assistant panel, account menu |
| radius `6px` / `8px` / `12px` / `16px` / `999px` | `radius-sm` / `-md` / `-lg` / `-xl` / `-full` | badges+kbd / buttons+inputs / cards+tables / sheet+dark panel+composer / pills+avatars |
| `64px` header min-height | `nav-height` | header |
| `36px` th height | `table-head` | tables |
| `36px` td height + `6px` vertical padding = 48px | `table-row` | tables |
| `40px` / `32px` control heights | `control-md` / `control-sm` | buttons |
| `24px/32px 600` h1 | `title-lg` (without the -0.01em letter-spacing: the artboard sets none) | page titles |
| `16px 500` card titles | `title-sm` | cards, dark panel title |

Fonts (helmet `<link>`): Inter 400/500/600, Noto Sans Devanagari 400/500/600, Instrument Serif (loaded, not used on these five). Root font stack: `Inter, 'Noto Sans Devanagari', system-ui, sans-serif`.

Helmet CSS, identical on all ten files:

```css
body{margin:0}
a{color:#0c615a}a:hover{color:#0a4f49}
textarea::placeholder,input::placeholder{color:#707070}
.dk::placeholder{color:#a6a6a6}
```

`.dk` is the class on the two dark-panel text inputs.

## 1. Screens

All five are FLUID pages, not fixed columns: the root is `min-height: 100vh`, a flex column, the whole document scrolls (nothing is pinned or sticky; tables scroll sideways inside their own frame). Frame width is 1440 in `canvas/canvas.json`; all are `"expand": "fill"`, `"is_interactive": true`.

| # | Files | Canvas title | Frame (EN / HI) | Persona | What it shows | Proposed route + state |
|---|---|---|---|---|---|---|
| 1 | `en-web-imran-jobs.dc.html`, `hi-web-imran-jobs.dc.html` | "Web · Jobs table, just saved (P0, P1.5)" (HI: same + " · हिं") | 1440 x 1133 / 1440 x 1124 | Imran, solo electrician | Jobs table grouped by day, filter "All" active, search empty. A sentence has just been saved: the new row (Sharma ji, 11:40) is tinted and carries a "Just saved" badge; the dark voice panel on the right shows the **Saved** reply card with Undo / OK. Under the panel: "Pending money" card (2 jobs, each with "Received") and "This month" card. | `/jobs` on a wide screen, `shop.kind === "solo"`. State: `filter=all`, voice panel in state `reply:saved` for the last `POST /api/say`, `justSavedJobId` set. |
| 2 | `en-web-imran-customer.dc.html`, `hi-web-imran-customer.dc.html` | "Web · Customer page and history answer (P0, P1.2)" | 1440 x 900 / 1440 x 900 | Imran | Customer page for "Sharma ji · Sector 12", reached from the just-saved row. Left: "Selected job" card (the words as said, five editable fields with pencil buttons) and "All jobs here" table (3 jobs, newest first, the selected one tinted). Right: voice panel with a context chip ("Sharma ji · Sector 12 · no name needed") and a **history answer** reply card (the question as heard, then the answer, OK only); below it the "From Sharma ji" totals card. Nav still shows "Jobs" as the current section. | `/customers/:id` (new route; optional `?job=<jobId>` for the selected job; default = newest job, `CustomerPage.latest`). State: voice panel `reply:answer(history)`, `say` context = this customer. |
| 3 | `en-web-imran-menu.dc.html`, `hi-web-imran-menu.dc.html` | "Web · Account menu, language, logout (P0)" | 1440 x 1133 / 1440 x 1124 | Imran | Exactly screen 1 with the account menu (popover, `role="menu"`) open under the account pill: identity block, Language segmented control, "My work" link, "Log out". No scrim. | `/jobs` with `accountMenuOpen = true` (UI state, not a route; available on every signed-in web page). |
| 4 | `en-web-imran-hisaab.dc.html`, `hi-web-imran-hisaab.dc.html` | "Web · Hisaab dashboard (P1.10)" | 1440 x 1142 / 1440 x 1132 | Imran | Hisaab for November 2026: month picker, 4-tile stat group (Earned this month / Spent on parts / Kept / Pending money), "Month by month" twin-bar chart (6 months), "Work by type" and "Regular customers" bar tables. Right: dark **Ask** card (intro, 3 suggested questions, mic + input) and the same "Pending money" card as screen 1. Nav: "Hisaab" current. | `/hisaab` (new; today the app has `/summary`), `?month=YYYY-MM` for the picker (default = current India month). |
| 5 | `en-web-imran-ask.dc.html`, `hi-web-imran-ask.dc.html` | "Web · Ask (P1.11)" | 1440 x 1565 / 1440 x 1572 | Imran | The Ask chat: four question/answer pairs showing every answer shape (three figure tiles; bar table; twin-bar chart; "not available" refusal), then the light composer (mic, input, "Ask" button). Right: "What I can answer" / "Not in scope" card and "Same numbers as Hisaab" card. No dark voice panel on this page. Nav: "Ask" current. | `/ask` (new). State: history loaded from `GET /api/ask` (oldest first), composer idle. |

Scrolling: the page itself (root grows past 100vh; the artboard heights 1133/1142/1565 are simply the content height at 1440). The dark `#101010` root shows as a 12px frame left, right and below the white sheet and as the header band above it.

## 2. Layout regions

### 2.1 WebShell (shared by all five; identical markup, only the current nav item changes)

```
Root                         div
├─ ShellHeader               header
│  ├─ Brand                  div   (BrandMark + wordmark)
│  ├─ MainNav                nav aria-label="Main"   (flex: 1)
│  │  ├─ NavPill Jobs        a
│  │  ├─ NavPill Hisaab      a
│  │  ├─ NavPill Ask         a
│  │  └─ NavPill My work     button
│  └─ HeaderRight            div
│     ├─ LangToggle          div role="group" aria-label="Language"
│     └─ AccountPill         a   (opens AccountMenu)
├─ Sheet                     main
│  ├─ PageHead               div  (title block + actions)
│  └─ Columns                div
│     ├─ MainColumn          div
│     └─ SideColumn          aside
└─ AccountMenu               div role="menu"   (only when open; absolutely positioned in Root)
```

| Region | Tag | Verbatim style |
|---|---|---|
| Root | `div` | `min-height: 100vh; box-sizing: border-box; background: #101010; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; display: flex; flex-direction: column; position: relative` |
| ShellHeader | `header` | `display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; min-height: 64px; padding: 8px 20px; box-sizing: border-box` |
| Brand | `div` | `display: flex; align-items: center; gap: 10px` |
| MainNav | `nav` | `display: flex; flex-wrap: wrap; gap: 4px; flex: 1` |
| HeaderRight | `div` | `display: flex; align-items: center; gap: 12px` |
| Sheet | `main` | `flex: 1; margin: 0 12px 12px; background: #ffffff; border-radius: 16px; padding: 24px; display: flex; flex-direction: column; gap: 20px` |
| PageHead | `div` | `display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 24px` |
| PageHead title block | `div` | `flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 4px` |
| PageHead actions | `div` | `display: flex; flex-wrap: wrap; align-items: center; gap: 8px` |
| Columns | `div` | `display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start` |
| MainColumn | `div` | `flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 16px` |
| SideColumn | `aside` | `flex: 1 1 352px; min-width: 0; display: flex; flex-direction: column; gap: 16px` |
| AccountMenu (popover) | `div role="menu"` | `position: absolute; top: 60px; right: 20px; width: 300px; background: #ffffff; border-radius: 12px; border: 1px solid #ebebeb; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); padding: 12px; display: flex; flex-direction: column; gap: 10px; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414` |

At 1440: Sheet outer width 1416 (12px margins), content width 1368 (24px padding). `Columns` free space after the two bases (560 + 352 + 16 gap) is shared 999:1, so SideColumn stays about 352px and MainColumn takes the rest (about 1000px).

Page title: `h1` style `margin: 0; font-size: 24px; line-height: 32px; font-weight: 600`; subtitle `span` style `font-size: 14px; color: #5c5c5c`.

### 2.2 Screen 1, Jobs (`/jobs`)

```
PageHead: h1 "Jobs" + subtitle "94 finished jobs · Sat, Nov 28" | actions: [Export] (Button secondary 40, List icon)
MainColumn
├─ Toolbar                      (FilterPills left, SearchField right)
└─ TableFrame > DataTable       (min-width 720px; 5 columns; day group rows)
SideColumn
├─ VoicePanel  (section aria-label="Voice")
│  ├─ PanelHeader   (AssistantMark mic, "Speak or type", SilentHint)
│  ├─ ReplyCard: saved   (StatusCircle success + "Saved", reply line, 4 KeyValue rows, [Undo][OK])
│  ├─ VoiceInputRow (MicButton 52 + DarkInput with Send)
│  └─ KbdHints      (Space, /, Ctrl Z)
├─ Card "Pending money" (gap 10)
└─ Card "This month"    (gap 10; header action = ghost link "Hisaab")
```

| Region | Verbatim style |
|---|---|
| Toolbar | `display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px` |
| FilterPills wrap | `display: flex; flex-wrap: wrap; gap: 4px` |
| TableFrame | `overflow-x: auto; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff` |
| `table` (Jobs) | `width: 100%; min-width: 720px; border-collapse: collapse; font-family: inherit` |
| `thead` | `background: #f7f7f7` |
| VoicePanel `section` | `padding: 20px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); color: #ffffff; display: flex; flex-direction: column; gap: 14px` |
| PanelHeader row | `display: flex; align-items: center; gap: 10px` |
| ReplyCard container | `display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 12px; background: #101010; border: 1px solid #2a2a2a` |
| ReplyCard head row | `display: flex; align-items: center; gap: 10px` |
| ReplyCard key-value list | `display: flex; flex-direction: column; border-top: 1px solid #2a2a2a` |
| ReplyCard button row | `display: flex; gap: 8px` |
| VoiceInputRow | `display: flex; align-items: center; gap: 10px` |
| KbdHints row | `display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: #a6a6a6` |
| Card (gap 10) | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 10px; min-width: 0; ` |
| CardHeader row | `display: flex; align-items: center; gap: 12px; flex-wrap: wrap` |
| CardHeader text column | `flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 2px` |
| Pending rows wrapper | plain `div`, no style |
| "This month" stats row | `display: flex; gap: 20px` |

### 2.3 Screen 2, Customer (`/customers/:id`)

```
PageHead: [BackLink "Jobs"] above h1 "Sharma ji · Sector 12" + subtitle "Customer since Aug 2026" | actions: [Merge customer] (Button secondary 40, Users icon)
MainColumn
├─ Card "Selected job" (gap 14)
│  ├─ CardHeader: title "Sat, Nov 28 · 11:40", subtitle "Selected job"; right: [Badge success "Completed"][Badge primary "Just saved"]
│  ├─ AsSaidBox  (mic icon + "As said", then the quoted sentence)
│  └─ FieldGrid  (5 FieldCards: Finding, Work done, Amount, Payment, Parts cost; each with an Edit pencil)
└─ Card "All jobs here" (gap 14): CardHeader (title + "3 jobs · newest first") + TableFrame > DataTable (min-width 560px, 4 columns)
SideColumn
├─ VoicePanel
│  ├─ PanelHeader
│  ├─ ContextChip ("# Sharma ji · Sector 12 · no name needed")
│  ├─ ReplyCard: answer   (HeardLine, StatusCircle info + customer title, reply line, [OK])
│  ├─ VoiceInputRow
│  └─ KbdHints
└─ Card "From Sharma ji" (padding 16, gap 14): 3-column StatGrid
```

| Region | Verbatim style |
|---|---|
| Back link + h1 wrapper (inside the title block, replaces the bare h1) | `display: flex; flex-direction: column; gap: 6px` |
| Card (gap 14) | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 14px; min-width: 0; ` |
| Badge pair wrap | `display: flex; gap: 6px` |
| AsSaidBox | `padding: 14px 16px; border-radius: 8px; background: #f7f7f7; display: flex; flex-direction: column; gap: 6px` |
| FieldGrid | `display: flex; flex-wrap: wrap; gap: 10px` |
| `table` (customer jobs) | `width: 100%; min-width: 560px; border-collapse: collapse; font-family: inherit` |
| ContextChip | `display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; font-size: 13px; color: #a6a6a6` |
| ReplyCard HeardLine row | `display: flex; gap: 8px; font-size: 13px; color: #a6a6a6` |
| Card (padding 16) | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 14px; min-width: 0; ` |
| StatGrid (3 columns) | `display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px` |

At 1440 the Selected-job card's inner width is about 958px, so the five `flex: 1 1 200px` FieldCards wrap 4 + 1 (Parts cost alone on the second row, stretched full width). That is why the frame is 900 tall.

### 2.4 Screen 3, Account menu

Screen 1 plus one extra child of Root after `main`: the AccountMenu popover (style in 2.1). It is `position: absolute; top: 60px; right: 20px; width: 300px` relative to Root (`position: relative`), i.e. 4px above the bottom edge of the 64px header row, right-aligned with the header's 20px padding, overlapping the sheet. No backdrop or scrim is drawn; the page behind is unchanged (the header AccountPill is not restyled while open).

```
AccountMenu (role="menu")
├─ Identity row     (Avatar 40 + name + "Electrician · works alone · +91 90000 00001")
├─ Language block   (label "Language" + SegmentedControl [हिं][EN])
└─ Links block      (border-top) : MenuItem "My work" (ShieldCheck), MenuItem danger "Log out" (LogOut)
```

| Region | Verbatim style |
|---|---|
| Identity row | `display: flex; align-items: center; gap: 10px; padding: 4px` |
| Identity text column | `display: flex; flex-direction: column` |
| Language block | `display: flex; flex-direction: column; gap: 6px; padding: 4px` |
| Links block | `border-top: 1px solid #ebebeb; padding-top: 6px; display: flex; flex-direction: column` |

### 2.5 Screen 4, Hisaab (`/hisaab`)

```
PageHead: h1 "Hisaab" + subtitle "Nov 1 – 28, 2026 · counted from saved jobs" | actions: MonthSelect
MainColumn
├─ StatGroup   (4 StatTiles separated by 3 dashed dividers; the 4th tile is a link to Jobs)
├─ Card "Month by month" (gap 14): CardHeader (+ "Last 6 months · earned and spent"), Legend, TwinBarChart (6 months)
└─ Pair wrap
   ├─ Card "Work by type"      (CardHeader + "This month · largest first", TableFrame > BarTable min-width 420px)
   └─ Card "Regular customers" (CardHeader + "Most jobs in the last 6 months", TableFrame > BarTable min-width 420px)
SideColumn
├─ AskPanel (dark; same shell as VoicePanel but: MessageCircle mark, title "Ask", intro paragraph, 3 SuggestionChips, VoiceInputRow; no SilentHint, no KbdHints, no aria-label)
└─ Card "Pending money" (gap 10)   (identical to screen 1)
```

| Region | Verbatim style |
|---|---|
| StatGroup | `display: flex; flex-wrap: wrap; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff` |
| Legend row | `display: flex; gap: 16px` |
| TwinBarChart | `display: flex; gap: 8px; border-bottom: 1px solid #ebebeb; padding-bottom: 8px` |
| Pair wrap | `display: flex; flex-wrap: wrap; gap: 16px` |
| Pair cell (wraps each card) | `flex: 1 1 360px; min-width: 0` |
| `table` (BarTable) | `width: 100%; min-width: 420px; border-collapse: collapse; font-family: inherit` |
| AskPanel `section` | `padding: 20px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); color: #ffffff; display: flex; flex-direction: column; gap: 14px` |
| AskPanel intro `p` | `margin: 0; font-size: 14px; line-height: 1.55; color: #a6a6a6` |
| SuggestionChips wrap | `display: flex; flex-direction: column; align-items: flex-start; gap: 8px` |

### 2.6 Screen 5, Ask (`/ask`)

```
PageHead: h1 "Ask" + subtitle "Questions about your own work and money · last 50 kept" | actions: [Clear] (Button ghost 40, X icon)
MainColumn
├─ Thread   (flex column, gap 14)
│  ├─ UserBubble "Pichhle mahine kitna kamaya?"
│  ├─ AnswerCard: text + FigureTiles (Earned / Spent / Kept) + PeriodLine
│  ├─ UserBubble "Kis kaam se sabse zyada kamaai hui?"
│  ├─ AnswerCard: text + TableFrame > BarTable (Type / Jobs / Money) + PeriodLine
│  ├─ UserBubble "Har mahine kitna kamaya?"
│  ├─ AnswerCard: text + Legend + TwinBarChart + PeriodLine
│  ├─ UserBubble "Agle mahine kitna kamaunga?"
│  └─ NotAvailableCard (help icon + one line)
└─ AskComposer (light; in the flow directly under the thread, not sticky)
SideColumn
├─ Card "What I can answer" (gap 14): title, ScopeList (5 ticks), label "Not in scope", ScopeList (3 crosses)
└─ Card "Same numbers as Hisaab" (gap 14): title, paragraph, [Open Hisaab] (Button secondary 40 as link, Chart icon)
```

| Region | Verbatim style |
|---|---|
| Thread | `display: flex; flex-direction: column; gap: 14px` |
| AnswerCard | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 18px; display: flex; flex-direction: column; gap: 12px; min-width: 0; max-width: 760px` |
| FigureTiles wrap | `display: flex; flex-wrap: wrap; gap: 8px` |
| NotAvailableCard | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 14px; min-width: 0; max-width: 760px` |
| NotAvailableCard inner row | `display: flex; gap: 10px; align-items: flex-start` |
| AskComposer | `display: flex; align-items: center; gap: 10px; padding: 12px; border: 1px solid #ebebeb; border-radius: 16px; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05)` |
| ScopeList `ul` | `margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px` |

## 3. Component inventory

Screens: J = Jobs, C = Customer, M = Menu (contains everything in J), H = Hisaab, A = Ask.

### 3.1 Shell

**BrandMark** (J C M H A). Rounded-square teal tile with a white Mic icon, then the wordmark.
- tile `span`: `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #0f766e`; icon Mic 18px, stroke `#ffffff`, stroke-width 2.
- wordmark `span` "KaamKosh": `font-size: 15px; font-weight: 600; color: #ffffff`
- Near-duplicate: **AssistantMark** (3.4) is the same 32px teal tile but fully round (`border-radius: 999px`) with a 16px icon. Do not merge.

**NavPill** (J C M H A). Icon 18px, stroke-width 1.75, stroke = text colour; then the label.
- current: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: #181818; border: 1px solid #2a2a2a; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none;` (icon stroke `#ffffff`)
- other: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: transparent; border: 1px solid transparent; color: #a6a6a6; font-size: 14px; font-weight: 500; text-decoration: none;` (icon stroke `#a6a6a6`)
- as `button` (the "My work" item on Imran's shell; no href): `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: transparent; border: 1px solid transparent; color: #a6a6a6; font-size: 14px; font-weight: 500; text-decoration: none; font-family: inherit; cursor: pointer`
- Items, in order: Jobs (List icon), Hisaab (ChartColumn icon), Ask (MessageCircle icon), My work (ShieldCheck icon). Current item per screen: J, C, M = Jobs; H = Hisaab; A = Ask. "My work" is never drawn current here.

**LangToggle** (header; J C M H A). `div role="group" aria-label="Language"`: `display: inline-flex; padding: 3px; border-radius: 999px; border: 1px solid #2a2a2a`. Two buttons in fixed order `हिं` then `EN`, each with `aria-pressed`.
- not pressed (`aria-pressed="false"`): `height: 30px; padding: 0 12px; border-radius: 999px; border: 0; background: transparent; color: #a6a6a6; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer`
- pressed (`aria-pressed="true"`): `height: 30px; padding: 0 12px; border-radius: 999px; border: 0; background: #222222; color: #ffffff; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer`
- Near-duplicate: **SegmentedControl** in the AccountMenu (3.6) is the light-surface version: 32px buttons, 6px radius, 14px text. Different component.

**AccountPill** (J C M H A). `a`: `display: inline-flex; align-items: center; gap: 10px; height: 48px; padding: 0 12px 0 6px; border-radius: 999px; background: transparent; border: 1px solid #2a2a2a; text-decoration: none;`
- Avatar 36: `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 17px; font-weight: 600` (first letter of the name, "I")
- text column: `display: flex; flex-direction: column; align-items: flex-start; line-height: 1.2`
- name: `font-size: 14px; font-weight: 500; color: #ffffff`
- trade line: `display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: #a6a6a6` with a Zap icon 12px, stroke `#a6a6a6`, stroke-width 1.75, then the trade word ("Electrician").

**Avatar**. Two sizes, do not merge:
- 36px (AccountPill): `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 17px; font-weight: 600`
- 40px (AccountMenu identity): `display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 19px; font-weight: 600`

### 3.2 Buttons

All buttons: label 14px/500, icon 16px with stroke-width 2 and stroke = label colour, gap 8px. Where the element is an `a`, the string lacks the trailing ` font-family: inherit; cursor: pointer`.

| Name | Used | Verbatim style |
|---|---|---|
| Button secondary 40 (`button`) | J/M "Export" (List), C "Merge customer" (Users) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;  font-family: inherit; cursor: pointer` |
| Button secondary 40 (`a`) | A "Open Hisaab" (ChartColumn) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; ` |
| Button secondary 32 (`button`) | J/M/H "Received" (Check) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 32px; padding: 0 12px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;  font-family: inherit; cursor: pointer` |
| Button ghost 40 (`button`) | A "Clear" (X) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: transparent; color: #141414; border: 1px solid transparent; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;  font-family: inherit; cursor: pointer` |
| Button ghost 32 (`a`) | J/M "Hisaab" in the "This month" card header (ChartColumn) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 32px; padding: 0 12px; box-sizing: border-box; border-radius: 8px; background: transparent; color: #141414; border: 1px solid transparent; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; ` |
| Button primary 40 (`button`) | A composer "Ask" (Send icon 16, stroke `#ffffff`, stroke-width 2) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;  font-family: inherit; cursor: pointer` |
| DarkButton secondary 40 (in ReplyCard, `flex: 1 1 0`) | J/M "Undo" (Undo2) | `flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer` |
| DarkButton primary 40 (in ReplyCard, `flex: 1 1 0`) | J/M/C "OK" (Check) | `flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #0f766e; border: 1px solid #0f766e; color: #ffffff; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer` |
| IconButton Send 40 (inside DarkInput) | J/M/C/H, `aria-label="Send"`, Send icon 18, stroke `#ffffff`, stroke-width 1.75 | `display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 8px; border: 0; background: #303030; cursor: pointer` |
| IconButton Edit 28 (FieldCard) | C, `aria-label="Edit <field label>"`, Pencil icon 14, stroke `#5c5c5c`, stroke-width 1.75 | `display: inline-flex; width: 28px; height: 28px; align-items: center; justify-content: center; border: 0; border-radius: 6px; background: transparent; cursor: pointer` |
| BackLink | C "Jobs" (ChevronLeft 16, stroke `#5c5c5c`, stroke-width 1.75) | `display: inline-flex; align-items: center; gap: 4px; font-size: 14px; color: #5c5c5c; text-decoration: none` |

Differences between the 40 and 32 secondary sizes: `height: 40px; padding: 0 14px` vs `height: 32px; padding: 0 12px`; everything else equal. Ghost = secondary with `background: transparent; border: 1px solid transparent` and no shadow. In the ReplyCard, when only OK is drawn (screen C) it is the single child of the `display: flex; gap: 8px` row and so spans the full width.

No hover, focus, pressed, disabled or loading state is drawn for any button on these artboards (see Open questions).

**MicButton**. Three near-duplicates, list kept separate:
- 52px, as `a` (VoicePanel on J/M/C; `aria-label="Speak"`; prototype href goes to the listening artboard): `display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; flex: none; border-radius: 999px; background: #0f766e; border: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); text-decoration: none;`; Mic icon 24px, stroke `#ffffff`, stroke-width 2.
- 52px, as `button` (AskPanel on H; `aria-label="Speak"`): `display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; flex: none; border-radius: 999px; background: #0f766e; border: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); text-decoration: none; font-family: inherit; cursor: pointer`; same icon.
- 48px, `button` (AskComposer on A; `aria-label="Speak"`): `display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; border: 0; background: #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); cursor: pointer`; Mic icon 22px, stroke `#ffffff`, stroke-width 2. Note: no `flex: none`, no `text-decoration`.
Only the idle state is drawn on these artboards (listening / thinking are on `web-listening` and `web-voice-states`).

### 3.3 Fields

**SearchField** (J/M). `label`: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; box-sizing: border-box; border: 1px solid #8f8f8f; border-radius: 8px; background: #ffffff; min-width: 220px`
- Search icon 16px, stroke `#5c5c5c`, stroke-width 1.75
- visually hidden label text ("Search customer or work"): `position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)` (the same sr-only string is used for every hidden label on these screens)
- `input type="search"`, placeholder = same text: `flex: 1; min-width: 0; border: 0; font-family: inherit; font-size: 14px; color: #141414; background: transparent`
- placeholder colour `#707070` (helmet). Only the empty state is drawn.

**MonthSelect** (H). `label`: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; border: 1px solid #ebebeb; border-radius: 8px; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500`
- Calendar icon 16px, stroke `#141414`, stroke-width 1.75
- sr-only text "Month"
- native `select`: `border: 0; background: transparent; font-family: inherit; font-size: 14px; font-weight: 500; color: #141414` with options "November 2026", "October 2026" (first selected). The native arrow is the only affordance.
- Note: unlike Button secondary 40 this has no `background` and no `box-sizing`, and its padding is `0 12px` (not `0 14px`).

**DarkInput** (VoiceInputRow on J/M/C/H). `label`: `flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 52px; padding: 0 6px 0 14px; box-sizing: border-box; border-radius: 12px; background: #222222; border: 1px solid #2a2a2a`
- sr-only "Sentence"
- `input.dk type="text"`: `flex: 1; min-width: 0; border: 0; background: transparent; color: #ffffff; font-family: inherit; font-size: 14px`; placeholder J/M/C "Say or type: whose job, what you did, how much", H "Ask about your money"; placeholder colour `#a6a6a6`.
- trailing IconButton Send 40 (3.2).

**AskComposer** (A): container in 2.6.
- MicButton 48 (3.2)
- `label`: `flex: 1; min-width: 0; display: flex` with sr-only "Question"
- `input type="text"`, placeholder "Ask about your work and money": `flex: 1; min-width: 0; height: 44px; border: 0; font-family: inherit; font-size: 15px`
- Button primary 40 "Ask" with Send icon.

**FieldCard** (C; read state only). Container: `flex: 1 1 200px; display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border: 1px solid #ebebeb; border-radius: 8px`
- label row (label text left, Edit button right): `display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #5c5c5c`
- value: `font-size: 15px; font-weight: 500`
- value variants drawn: plain text ("MCB baar baar trip ho raha tha", "naya MCB lagaya", "₹450"); a Badge (Payment: success "Paid"); empty: `span` `color: #5c5c5c; font-weight: 400` with "Not said".
- The edit state (after tapping the pencil) is NOT drawn.

**SegmentedControl** (M, AccountMenu language). Wrap: `display: flex; gap: 2px; padding: 4px; border-radius: 8px; background: #f7f7f7; border: 1px solid #ebebeb`
- not pressed: `flex: 1; height: 32px; border-radius: 6px; border: 0; font-family: inherit; font-size: 14px; font-weight: 600; cursor: pointer; background: transparent; color: #5c5c5c; box-shadow: none`
- pressed: `flex: 1; height: 32px; border-radius: 6px; border: 0; font-family: inherit; font-size: 14px; font-weight: 600; cursor: pointer; background: #ffffff; color: #141414; box-shadow: 0 1px 2px rgba(16,16,16,0.05)`

### 3.4 Dark panel pieces (VoicePanel on J/M/C, AskPanel on H)

Panel shell: `padding: 20px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); color: #ffffff; display: flex; flex-direction: column; gap: 14px` (H: identical string, the `section` just has no `aria-label`).

**AssistantMark**: `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 999px; background: #0f766e`; icon 16px, stroke `#ffffff`, stroke-width 2: Mic on J/M/C, MessageCircle on H.

**Panel title**:
- J/M/C "Speak or type": `flex: 1; font-size: 16px; font-weight: 500; color: #ffffff`
- H "Ask": `font-size: 16px; font-weight: 500` (no `flex: 1`, colour inherited white)

**SilentHint** (J/M/C; `span` with `title="Replies are shown, not spoken, on a wide screen"`): `display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #a6a6a6`; Volume2 icon 14px, stroke `#a6a6a6`, stroke-width 1.75; text "Silent here".

**ContextChip** (C only; sits between PanelHeader and ReplyCard): `display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; font-size: 13px; color: #a6a6a6`; Hash icon 14px, stroke `#a6a6a6`, stroke-width 1.75; then one `span` containing a strong part `color: #ffffff; font-weight: 500` ("Sharma ji · Sector 12") followed by the plain text " · no name needed".

**ReplyCard** (container in 2.2). Two variants drawn here:

1. *saved* (J/M)
   - head row: StatusCircle success `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #26330f; border: 1px solid #3f5318` with Check 18px, stroke `#c6e77e`, stroke-width 2; title "Saved" `font-size: 16px; font-weight: 600; color: #ffffff`
   - reply line `p`: `margin: 0; font-size: 15px; line-height: 1.5; color: #ffffff`
   - KeyValue list (container in 2.2), each row: `display: flex; gap: 12px; padding: 8px 0; border-bottom: 1px solid #2a2a2a; font-size: 14px`; label `flex: none; width: 92px; color: #a6a6a6`; value `flex: 1; color: #ffffff`. Rows drawn: Customer / Finding / Work / Amount.
   - buttons: DarkButton secondary "Undo" + DarkButton primary "OK".
2. *history answer* (C)
   - HeardLine (the question as heard): row `display: flex; gap: 8px; font-size: 13px; color: #a6a6a6`; Mic 14px, stroke `#a6a6a6`, stroke-width 1.75; the quoted sentence in a bare `span`.
   - head row: StatusCircle info `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #1e1d4a; border: 1px solid #33317a` with History icon 18px, stroke `#b9b7ff`, stroke-width 2; title = customer `font-size: 16px; font-weight: 600; color: #ffffff`
   - reply line `p`: `margin: 0; font-size: 15px; line-height: 1.5; color: #ffffff`
   - buttons: DarkButton primary "OK" only (full width).
   - No KeyValue list.
   The two StatusCircles differ only in colours (success dark trio vs info dark trio).

**KbdHints** (J/M/C). Item: `display: inline-flex; align-items: center; gap: 6px`; `kbd`: `display: inline-flex; align-items: center; height: 22px; padding: 0 6px; border-radius: 6px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 12px; font-weight: 500`. Three items: `Space` "speak / stop", `/` "type", `Ctrl Z` "undo".

**SuggestionChip** (H; `a`): `display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 6px 12px; border-radius: 999px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-size: 13px; text-decoration: none; text-align: left;`; leading dot `width: 6px; height: 6px; border-radius: 999px; background: #ff6779`.

### 3.5 Light cards and content

**Card**. Five near-duplicates; keep as variants of one component with explicit padding/gap props, do not normalise the numbers:

| Variant | Used | Verbatim style |
|---|---|---|
| padding 20, gap 14 | C "Selected job", C "All jobs here", H "Month by month", H "Work by type", H "Regular customers", A both side cards | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 14px; min-width: 0; ` |
| padding 20, gap 10 | J/M/H "Pending money", J/M "This month" | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 10px; min-width: 0; ` |
| padding 16, gap 14 | C "From Sharma ji" | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 14px; min-width: 0; ` |
| padding 18, gap 12, max-width 760 | A AnswerCard | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 18px; display: flex; flex-direction: column; gap: 12px; min-width: 0; max-width: 760px` |
| padding 16, gap 14, max-width 760 | A NotAvailableCard | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 14px; min-width: 0; max-width: 760px` |

**CardHeader**: row `display: flex; align-items: center; gap: 12px; flex-wrap: wrap`; text column `flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 2px`; title `font-size: 16px; font-weight: 500`; optional subtitle `font-size: 14px; color: #5c5c5c`; optional trailing content (a ghost link on "This month", a badge pair on "Selected job").

**Badge** (24px high, 13px/600, icon 14px stroke-width 2, gap 5px):

| Tone | Text + icon | Used | Verbatim style |
|---|---|---|---|
| success | "Paid" + Wallet; "Completed" + Check | J/M table, C table, C Payment field, C header | `display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; box-sizing: border-box; border-radius: 6px; border: 1px solid #d5e5a3; background: #edfac5; color: #3b5b00; font-size: 13px; font-weight: 600; white-space: nowrap` |
| warning | "Pending" + Clock | J/M table | `display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; box-sizing: border-box; border-radius: 6px; border: 1px solid #ebd9a0; background: #fdf1ca; color: #8f5200; font-size: 13px; font-weight: 600; white-space: nowrap` |
| primary | "Just saved" + Check | J/M beside the customer name, C header | `display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; box-sizing: border-box; border-radius: 6px; border: 1px solid #c3dddb; background: #ecf4f3; color: #0c615a; font-size: 13px; font-weight: 600; white-space: nowrap` |

Icon stroke equals the text colour (`#3b5b00`, `#8f5200`, `#0c615a`).

**FilterPill** (J/M). Label then CountChip.
- active: `display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; box-sizing: border-box; background: #ecf4f3; color: #0c615a; border: 1px solid #c3dddb; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer`; CountChip `display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #ffffff; color: #141414; font-size: 12px; font-weight: 600`
- inactive: `display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; box-sizing: border-box; background: transparent; color: #5c5c5c; border: 1px solid transparent; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer`; CountChip `display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #f7f7f7; color: #5c5c5c; font-size: 12px; font-weight: 600`
- Three pills: All (94), Pending (2), This week (9).

**DataTable** pieces (J/M, C, H, A). Frame: `overflow-x: auto; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff`. `table` differs only in `min-width`: 720px (Jobs), 560px (customer jobs), 420px (BarTables).
- `thead`: `background: #f7f7f7`
- `th` left: `height: 36px; padding: 0 16px; text-align: left; font-size: 13px; font-weight: 500; color: #5c5c5c; white-space: nowrap; border-bottom: 1px solid #ebebeb`
- `th` right (Amount column on J/M and C): `height: 36px; padding: 0 16px; text-align: right; font-size: 13px; font-weight: 500; color: #5c5c5c; white-space: nowrap; border-bottom: 1px solid #ebebeb`
- GroupRow `td colspan="5"` (J/M day headers): `padding: 10px 16px; background: #f7f7f7; font-size: 13px; font-weight: 600; color: #5c5c5c; border-bottom: 1px solid #ebebeb`
- `td` left: `height: 36px; padding: 6px 16px; text-align: left; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; `
- `td` right: `height: 36px; padding: 6px 16px; text-align: right; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; `
- `td` highlighted (the just-saved / selected row; every cell of the row): `height: 36px; padding: 6px 16px; text-align: left; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; background: #ecf4f3;` and right-aligned `height: 36px; padding: 6px 16px; text-align: right; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; background: #ecf4f3;`
- The last row keeps its `border-bottom` (double line with the frame border is as drawn).

Cell contents, Jobs table (J/M): Time `span` `color: #5c5c5c`; Customer name `span` `font-weight: 500` (on the just-saved row it is an `a`: `color: #141414; font-weight: 500; text-decoration: none`, followed by a space and Badge primary "Just saved"); no customer: the name span wraps `span` `color: #5c5c5c` "No customer"; Work = plain cell text; Amount `span` `font-weight: 600; font-variant-numeric: tabular-nums`; Payment = Badge.

Cell contents, customer jobs table (C): Date, Work and Amount are PLAIN cell text (no inner span: Date is ink `#141414` not muted, Amount is weight 400 not 600 and has no `tabular-nums`); Payment = Badge. This differs from the Jobs table; kept as drawn.

**BarTable** (H "Work by type", H "Regular customers", A answer). Columns: name / Jobs / Money, all three `th` and `td` left-aligned.
- name `span`: `font-weight: 500`
- jobs `span`: `color: #5c5c5c`
- Money cell wrap: `display: flex; align-items: center; gap: 10px; min-width: 160px`; track `flex: 1; height: 8px; border-radius: 999px; background: #f7f7f7`; fill `width: 100%; height: 8px; border-radius: 999px; background: #0f766e` (width = percent of the largest value in the table); value `width: 72px; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums`

**StatGroup / StatTile** (H). Group in 2.5.
- tile (`div`, or `a` when it links): `flex: 1 1 180px; display: flex; flex-direction: column; gap: 6px; padding: 18px 20px; text-decoration: none; color: inherit; min-width: 0;`
- label row: `display: flex; align-items: center; gap: 8px; font-size: 14px; color: #5c5c5c`
- icon box, 28px, three tones: primary `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: #ecf4f3; border: 1px solid #c3dddb`; warning `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: #fdf1ca; border: 1px solid #ebd9a0`; success `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: #edfac5; border: 1px solid #d5e5a3`; icon 16px stroke-width 2, stroke `#0c615a` / `#8f5200` / `#3b5b00`.
- value: `font-size: 28px; line-height: 34px; font-weight: 600; letter-spacing: -0.01em; color: #141414; font-variant-numeric: tabular-nums`
- hint: `font-size: 13px; color: #707070`
- divider between tiles (`span`): `width: 0; align-self: stretch; border-left: 1px dashed #ebebeb`
- Tiles: Earned this month (IndianRupee, primary), Spent on parts (Package, warning), Kept (Wallet, success), Pending money (Clock, warning; this tile is an `a`).

**BigNumber** (J/M/H "Pending money" card): `font-size: 28px; line-height: 34px; font-weight: 600` containing the amount, a space, and suffix `span` `font-size: 14px; font-weight: 400; color: #5c5c5c` ("· 2 jobs").
Near-duplicates of large numerals, do not merge: BigNumber 28px/34px 600 (no letter-spacing, no tabular-nums); StatTile value 28px/34px 600 with `letter-spacing: -0.01em` and `tabular-nums`; FigureTile value 24px 600 `tabular-nums`; MiniStat value 22px 600.

**MiniStat** (J/M "This month": Earned, Jobs; C "From Sharma ji": Jobs, Earned, Pending). Item: `display: flex; flex-direction: column; gap: 2px`; label `font-size: 13px; color: #5c5c5c`; value `font-size: 22px; font-weight: 600`. Laid out in a `display: flex; gap: 20px` row on J/M and a 3-column grid on C.

**PendingRow** (J/M/H "Pending money" card). Row: `display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #ebebeb`; text column `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px`; title `font-size: 14px; font-weight: 500` ("Khanna ji · ₹650"); subtitle `font-size: 13px; color: #5c5c5c; white-space: nowrap; overflow: hidden; text-overflow: ellipsis` ("Nov 27 · geyser ka thermostat badla", one line, ellipsis); trailing Button secondary 32 "Received" with Check.

**AsSaidBox** (C): container in 2.3; label `display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #5c5c5c` with Mic 14px, stroke `#5c5c5c`, stroke-width 1.75 and "As said"; sentence `font-size: 15px; line-height: 1.55` (wrapped in curly quotes “ ”).

**Legend** (H, A): row in 2.5; item `display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #5c5c5c`; swatch primary `width: 10px; height: 10px; border-radius: 3px; background: #0f766e`; swatch orange `width: 10px; height: 10px; border-radius: 3px; background: #f97316`. Items: "Earned", "Spent on parts".

**TwinBarChart** (H "Month by month", A third answer; pure divs, no SVG, no axis, no gridlines). Container in 2.5.
- month column: `flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 8px`
- bar area (fixed height, bars sit on the bottom): `height: 220px; display: flex; align-items: flex-end; gap: 10px`
- bar stack (value label above bar): `display: flex; flex-direction: column; align-items: center; gap: 4px`
- earned value label: `font-size: 12px; font-weight: 600; white-space: nowrap`
- earned bar: `width: 28px; height: 128px; border-radius: 6px 6px 2px 2px; background: #0f766e` (height varies)
- spent value label: `font-size: 12px; color: #5c5c5c; white-space: nowrap`
- spent bar: `width: 28px; height: 30px; border-radius: 6px 6px 2px 2px; background: #f97316` (height varies)
- month label: `font-size: 13px; color: #5c5c5c`
- Heights as drawn: bar height in px = `round(value / max(earned of the 6 months) * 180)`. Check: 12,400→128, 15,800→163, 13,200→136, 17,500→180, 16,900→174, 14,250→147; spent 2,900→30, 3,600→37, 3,100→32, 4,200→43, 3,800→39, 3,150→32. Both series share the one scale. 180px bar + 4px gap + label line fits the 220px area.

**UserBubble** (A): `align-self: flex-end; max-width: 70%; padding: 10px 14px; border-radius: 12px 12px 4px 12px; background: #ecf4f3; font-size: 15px; line-height: 1.5`

**AnswerCard** (A): container above; text `p` `margin: 0; font-size: 15px; line-height: 1.55`; then one visual by answer kind (FigureTiles / BarTable / Legend + TwinBarChart); then PeriodLine.

**FigureTile** (A): `flex: 1 1 140px; display: flex; flex-direction: column; gap: 2px; padding: 14px; border-radius: 8px; background: #f7f7f7`; label `font-size: 13px; color: #5c5c5c`; value `font-size: 24px; font-weight: 600; font-variant-numeric: tabular-nums`.

**PeriodLine** (A): `display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #5c5c5c`; Calendar 14px, stroke `#5c5c5c`, stroke-width 1.75; text e.g. "Oct 1 – 31 · 26 completed jobs".

**NotAvailableCard** (A): container and row in 2.6; CircleHelp icon 18px, stroke `#5c5c5c`, stroke-width 1.75; text `span` `font-size: 15px; line-height: 1.5`.

**ScopeList** (A): `ul` in 2.6; `li` `display: flex; gap: 8px; font-size: 14px; line-height: 1.5`; icon 16px stroke-width 1.75: Check stroke `#137a54` (can answer) or X stroke `#c22f48` (not in scope); text in a bare `span`. Section label "Not in scope": `font-size: 13px; font-weight: 500; color: #5c5c5c`. Body paragraph of the second card: `font-size: 14px; line-height: 1.5; color: #5c5c5c`.

### 3.6 AccountMenu (M)

Container in 2.1.
- name: `font-size: 15px; font-weight: 600`; sub-line: `font-size: 13px; color: #5c5c5c`
- "Language" label: `font-size: 13px; color: #5c5c5c`; SegmentedControl (3.3)
- MenuItem (`a`, 44px): `display: flex; align-items: center; gap: 10px; height: 44px; padding: 0 10px; border-radius: 8px; text-decoration: none; color: #141414; font-size: 14px; font-weight: 500`; icon 18px, stroke `#141414`, stroke-width 1.75 (ShieldCheck, "My work")
- MenuItem danger: `display: flex; align-items: center; gap: 10px; height: 44px; padding: 0 10px; border-radius: 8px; text-decoration: none; color: #c22f48; font-size: 14px; font-weight: 500`; icon 18px, stroke `#c22f48`, stroke-width 1.75 (LogOut, "Log out")

## 4. Icons

All: `viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"`. Sizes are the `width`/`height` attributes. Names are lucide names; several paths are older or rounded lucide revisions, so use these exact paths rather than the current lucide-react glyphs if pixel fidelity matters.

| Name (lucide) | Inner markup (verbatim) | Size / stroke-width / stroke colour combinations |
|---|---|---|
| Mic (`mic`) | `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>` | 18/2/`#ffffff` (BrandMark); 16/2/`#ffffff` (AssistantMark); 24/2/`#ffffff` (MicButton 52); 22/2/`#ffffff` (MicButton 48); 14/1.75/`#5c5c5c` (AsSaidBox); 14/1.75/`#a6a6a6` (HeardLine) |
| List (`list`) | `<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>` | 18/1.75/`#ffffff` or `#a6a6a6` (nav Jobs); 16/2/`#141414` (Export button) |
| ChartColumn (`bar-chart-3` / `chart-column`) | `<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>` | 18/1.75/`#ffffff` or `#a6a6a6` (nav Hisaab); 16/2/`#141414` (ghost "Hisaab", "Open Hisaab") |
| MessageCircle (`message-circle`) | `<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>` | 18/1.75/`#ffffff` or `#a6a6a6` (nav Ask); 16/2/`#ffffff` (AskPanel mark) |
| ShieldCheck (`shield-check`) | `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>` | 18/1.75/`#a6a6a6` (nav My work); 18/1.75/`#141414` (menu My work) |
| Zap (`zap`, older path) | `<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>` | 12/1.75/`#a6a6a6` (trade line in AccountPill) |
| Search (`search`) | `<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>` | 16/1.75/`#5c5c5c` |
| Check (`check`) | `<path d="M20 6 9 17l-5-5"/>` | 14/2/`#0c615a` (Just saved badge); 14/2/`#3b5b00` (Completed badge); 18/2/`#c6e77e` (Saved StatusCircle); 16/2/`#ffffff` (OK); 16/2/`#141414` (Received); 16/1.75/`#137a54` (ScopeList) |
| Wallet (`wallet`) | `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>` | 14/2/`#3b5b00` (Paid badge); 16/2/`#3b5b00` (Kept tile) |
| Clock (`clock`) | `<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>` | 14/2/`#8f5200` (Pending badge); 16/2/`#8f5200` (Pending money tile) |
| Volume2 (`volume-2`) | `<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6M19.4 18.4a9 9 0 0 0 0-12.8"/>` | 14/1.75/`#a6a6a6` (SilentHint) |
| Undo2 (`undo-2`) | `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>` | 16/2/`#ffffff` |
| Send (`send`) | `<path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.64l-19 6.5a.5.5 0 0 0-.03.94l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/>` | 18/1.75/`#ffffff` (IconButton Send); 16/2/`#ffffff` (composer "Ask") |
| ChevronLeft (`chevron-left`) | `<path d="m15 18-6-6 6-6"/>` | 16/1.75/`#5c5c5c` |
| Users (custom two-person glyph; nearest lucide: `users`) | `<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4.13a4 4 0 0 1 0 7.75"/><path d="M22 21a7 7 0 0 0-4-6.3"/>` | 16/2/`#141414` (Merge customer) |
| Pencil (`pencil`) | `<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>` | 14/1.75/`#5c5c5c` |
| Hash (`hash`) | `<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>` | 14/1.75/`#a6a6a6` (ContextChip) |
| History (`history`) | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>` | 18/2/`#b9b7ff` (answer StatusCircle) |
| LogOut (`log-out`) | `<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>` | 18/1.75/`#c22f48` |
| Calendar (`calendar`) | `<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>` | 16/1.75/`#141414` (MonthSelect); 14/1.75/`#5c5c5c` (PeriodLine) |
| IndianRupee (`indian-rupee`) | `<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3M9 13c6.67 0 6.67-10 0-10"/>` | 16/2/`#0c615a` |
| Package (`package`) | `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12M7.5 4.27l9 5.15"/>` | 16/2/`#8f5200` |
| X (`x`) | `<path d="M18 6 6 18M6 6l12 12"/>` | 16/2/`#141414` (Clear); 16/1.75/`#c22f48` (ScopeList) |
| CircleHelp (`circle-help`) | `<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>` | 18/1.75/`#5c5c5c` |

## 5. Strings

### 5.1 UI strings

| Key | EN | HI | Where |
|---|---|---|---|
| `brand.name` | KaamKosh | KaamKosh | header wordmark |
| `nav.aria` | Main | मुख्य | `nav` aria-label |
| `nav.jobs` | Jobs | काम | NavPill; Jobs h1; BackLink on Customer |
| `nav.hisaab` | Hisaab | हिसाब | NavPill; Hisaab h1; ghost link in "This month" card |
| `nav.ask` | Ask | पूछिए | NavPill; Ask h1; AskPanel title |
| `nav.mywork` | My work | मेरा काम | NavPill; AccountMenu item |
| `lang.aria` / `account.language` | Language | भाषा | LangToggle aria-label; AccountMenu label |
| `lang.hi` | हिं | हिं | toggle button |
| `lang.en` | EN | EN | toggle button |
| `trade.electrician` | Electrician | इलेक्ट्रीशियन | AccountPill trade line; AccountMenu sub-line |
| `jobs.subtitle` | {n} finished jobs · {date} | {n} पूरे job · {date} | Jobs subtitle ("94 finished jobs · Sat, Nov 28" / "94 पूरे job · शनि, 28 नवंबर") |
| `jobs.export` | Export | Export | Jobs action button |
| `jobs.filter.all` | All | सब | FilterPill |
| `jobs.filter.pending` / `pay.pending` | Pending | बाक़ी | FilterPill; Pending badge; MiniStat label on Customer |
| `jobs.filter.week` | This week | इस हफ़्ते | FilterPill |
| `jobs.search` | Search customer or work | ग्राहक या काम खोजें | SearchField hidden label + placeholder |
| `col.time` | Time | समय | Jobs table |
| `col.customer` | Customer | ग्राहक | Jobs table; Regular customers table; ReplyCard row label |
| `col.work_as_said` | Work, as said | काम, जैसा बोला | Jobs table; customer jobs table |
| `col.amount` | Amount | Amount | tables; FieldCard label; ReplyCard row label (HI keeps "Amount") |
| `col.payment` | Payment | पेमेंट | tables; FieldCard label |
| `col.date` | Date | तारीख़ | customer jobs table |
| `col.type` | Type | प्रकार | BarTable |
| `col.jobs` / `stat.jobs` | Jobs | Job | BarTable column; MiniStat label (note: HI is "Job" here but "काम" for the nav/page title) |
| `col.money` | Money | पैसा | BarTable |
| `day.today` | Today · {date} | आज · {date} | Jobs GroupRow |
| `day.yesterday` | Yesterday · {date} | कल · {date} | Jobs GroupRow |
| `badge.just_saved` | Just saved | अभी save हुआ | Badge primary |
| `pay.paid` | Paid | मिले | Badge success |
| `status.completed` | Completed | Complete | Badge success on Customer |
| `jobs.no_customer` | No customer | बिना ग्राहक | Jobs table name cell |
| `voice.aria` | Voice | आवाज़ | VoicePanel `section` aria-label |
| `voice.title` | Speak or type | बोलिए या लिखिए | VoicePanel title |
| `voice.silent.title` | Replies are shown, not spoken, on a wide screen | बड़ी screen पर जवाब दिखते हैं, बोले नहीं जाते | SilentHint `title` |
| `voice.silent` | Silent here | यहाँ आवाज़ बंद | SilentHint |
| `reply.saved` | Saved | Save हो गया | ReplyCard title (also sent by the API as the card title) |
| `reply.row.finding` / `field.finding` | Finding | क्या मिला | ReplyCard row label; FieldCard label |
| `reply.row.work` | Work | काम | ReplyCard row label |
| `reply.amount.received` | {amount} · received | {amount} · मिले | ReplyCard Amount value ("₹450 · received" / "₹450 · मिले") |
| `action.undo` | Undo | हटाएँ | DarkButton |
| `action.ok` | OK | OK | DarkButton primary |
| `voice.speak` | Speak | बोलिए | MicButton aria-label (all three) |
| `voice.sentence` | Sentence | वाक्य | DarkInput hidden label |
| `voice.placeholder` | Say or type: whose job, what you did, how much | बोलिए या लिखिए: किसका काम, क्या किया, कितने पैसे | DarkInput placeholder (J/M/C) |
| `voice.send` | Send | भेजें | IconButton Send aria-label |
| `kbd.space` | Space | Space | kbd |
| `kbd.space.hint` | speak / stop | बोलें / रोकें | KbdHints |
| `kbd.slash` | / | / | kbd |
| `kbd.slash.hint` | type | लिखें | KbdHints |
| `kbd.undo` | Ctrl Z | Ctrl Z | kbd |
| `kbd.undo.hint` | undo | हटाएँ | KbdHints |
| `money.pending.title` | Pending money | पैसा बाक़ी | Card title (J/M/H); StatTile label (H) |
| `money.pending.jobs` | · {n} jobs | · {n} job | BigNumber suffix |
| `money.received` | Received | मिल गए | Button secondary 32 |
| `money.this_month` | This month | इस महीने | Card title (J/M) |
| `stat.earned` | Earned | कमाई | MiniStat label; Legend; FigureTile |
| `customer.since` | Customer since {month} | {month} से ग्राहक | Customer subtitle ("Customer since Aug 2026" / "Aug 2026 से ग्राहक") |
| `customer.merge` | Merge customer | ग्राहक जोड़ें | Customer action |
| `customer.selected_job` | Selected job | चुना हुआ job | Card subtitle |
| `job.as_said` | As said | जैसा बोला | AsSaidBox label |
| `field.work_done` | Work done | किया गया काम | FieldCard label |
| `field.parts_cost` | Parts cost | सामान का खर्च | FieldCard label |
| `field.not_said` | Not said | नहीं बोला | FieldCard empty value |
| `field.edit` | Edit {label} | बदलें {label} | Edit button aria-label ("Edit Finding" / "बदलें क्या मिला", "Edit Work done" / "बदलें किया गया काम", "Edit Amount" / "बदलें Amount", "Edit Payment" / "बदलें पेमेंट", "Edit Parts cost" / "बदलें सामान का खर्च") |
| `customer.all_jobs` | All jobs here | यहाँ के सारे job | Card title |
| `customer.all_jobs.sub` | {n} jobs · newest first | {n} job · नए पहले | Card subtitle |
| `voice.context.no_name` | · no name needed | · नाम ज़रूरी नहीं | ContextChip tail |
| `customer.from` | From {name} | {name} से | Card title ("From Sharma ji" / "Sharma ji से") |
| `account.sub` | {trade} · works alone · {mobile} | {trade} · अकेले · {mobile} | AccountMenu sub-line ("works alone" / "अकेले" is the solo-shop phrase) |
| `account.logout` | Log out | Logout करें | AccountMenu item |
| `hisaab.subtitle` | {range} · counted from saved jobs | {range} · save किए job से गिना | Hisaab subtitle |
| `hisaab.month` | Month | महीना | MonthSelect hidden label |
| `hisaab.earned_month` | Earned this month | इस महीने की कमाई | StatTile label |
| `hisaab.earned.hint` | {n} jobs · {avg} per job · {prevMonth} {prev} | {n} job · {avg} प्रति job · {prevMonth} {prev} | StatTile hint ("21 jobs · ₹679 per job · Oct ₹16,900" / "21 job · ₹679 प्रति job · अक्टू ₹16,900") |
| `hisaab.spent` | Spent on parts | सामान पर खर्च | StatTile label; Legend |
| `hisaab.spent.hint` | said with parts words | सामान वाले शब्दों से | StatTile hint |
| `hisaab.kept` | Kept | बचे | StatTile label; FigureTile |
| `hisaab.kept.hint` | earned minus spent | कमाई घटा खर्च | StatTile hint |
| `hisaab.pending.hint` | {n} jobs, any month | {n} job, कोई भी महीना | StatTile hint |
| `hisaab.months.title` | Month by month | महीने दर महीने | Card title |
| `hisaab.months.sub` | Last 6 months · earned and spent | पिछले 6 महीने · कमाई और खर्च | Card subtitle |
| `hisaab.types.title` | Work by type | काम के हिसाब से | Card title |
| `hisaab.types.sub` | This month · largest first | इस महीने · बड़ा पहले | Card subtitle |
| `hisaab.customers.title` | Regular customers | पक्के ग्राहक | Card title |
| `hisaab.customers.sub` | Most jobs in the last 6 months | पिछले 6 महीने में सबसे ज़्यादा job | Card subtitle |
| `count.jobs` | {n} jobs | {n} job | BarTable Jobs cell ("6 jobs" / "6 job") |
| `worktype.other` | Other work | दूसरे काम | BarTable (work type labels come from `shared/workTypes.ts`: Wiring / Wiring, MCB and fuse / MCB और fuse, Fan / पंखा, Geyser / Geyser) |
| `ask.intro` | Ask anything about your own work and money. I count from saved jobs, name the period, and never change anything. | अपने काम और पैसे के बारे में कुछ भी पूछिए। मैं save किए job से गिनता हूँ, समय बताता हूँ, और कुछ नहीं बदलता। | AskPanel intro (H) |
| `ask.suggest.1` | Pichhle mahine kitna kamaya? | पिछले महीने कितना कमाया? | SuggestionChip (H) |
| `ask.suggest.2` | Kis kaam se sabse zyada kamaai hui? | किस काम से सबसे ज़्यादा कमाई हुई? | SuggestionChip (H) |
| `ask.suggest.3` | Kiska paisa baaki hai? | किसका पैसा बाक़ी है? | SuggestionChip (H) |
| `ask.panel.placeholder` | Ask about your money | पैसे के बारे में पूछिए | DarkInput placeholder (H) |
| `ask.subtitle` | Questions about your own work and money · last 50 kept | अपने काम और पैसे के सवाल · पिछले 50 रखे जाते हैं | Ask subtitle |
| `ask.clear` | Clear | साफ़ करें | Button ghost 40 |
| `stat.spent` | Spent | खर्च | FigureTile |
| `ask.question` | Question | सवाल | composer hidden label |
| `ask.placeholder` | Ask about your work and money | अपने काम और पैसे के बारे में पूछिए | composer placeholder |
| `ask.submit` | Ask | पूछें | Button primary 40 (note: HI differs from the nav "पूछिए") |
| `ask.can.title` | What I can answer | मैं क्या बता सकता हूँ | Card title |
| `ask.can.1` | Totals and counts for a period | किसी समय की कुल कमाई और गिनती | ScopeList |
| `ask.can.2` | Spent on parts, and kept | सामान पर खर्च, और बचे | ScopeList |
| `ask.can.3` | Pending money by customer | ग्राहक के हिसाब से बाक़ी पैसा | ScopeList |
| `ask.can.4` | By work type or customer | काम या ग्राहक के हिसाब से | ScopeList |
| `ask.can.5` | This month against last month | इस महीने और पिछले महीने की तुलना | ScopeList |
| `ask.cannot.title` | Not in scope | दायरे से बाहर | label |
| `ask.cannot.1` | Advice and forecasts | सलाह और अंदाज़ा | ScopeList |
| `ask.cannot.2` | Market prices | बाज़ार के दाम | ScopeList |
| `ask.cannot.3` | Anyone else’s data | किसी और का data | ScopeList |
| `ask.same.title` | Same numbers as Hisaab | हिसाब जैसे ही आंकड़े | Card title |
| `ask.same.body` | Code counts every number from your saved jobs; the AI only reads the question. Each answer names its period. | हर आंकड़ा आपके save किए job से code गिनता है; AI सिर्फ़ सवाल समझता है। हर जवाब समय बताता है। | Card paragraph |
| `ask.open_hisaab` | Open Hisaab | हिसाब खोलें | Button secondary 40 (link) |

Date vocabulary drawn (needed by the formatter):

| | EN | HI |
|---|---|---|
| Weekdays (short) | Sat, Fri, Wed, Tue | शनि, शुक्र, बुध, मंगल |
| Months, full | November, October | नवंबर, अक्टूबर, अगस्त, जून (used in dates and the month select) |
| Months, chart labels | Jun, Jul, Aug, Sep, Oct, Nov | जून, जुलाई, अगस्त, सितं, अक्टू, नवं |
| Month in "since" | Aug 2026 | Aug 2026 (left in Latin on the HI artboard) |
| Month select options | November 2026, October 2026 | नवंबर 2026, अक्टूबर 2026 |

### 5.2 Sample data (comes from the API; do not hard-code)

| EN | HI | What it is |
|---|---|---|
| I / Imran | I / Imran | user initial and name (not transliterated on HI) |
| +91 90000 00001 | same | user's mobile |
| 94, 2, 9 | same | filter counts |
| 11:40, 09:15, 17:30, 12:05, 16:10, 10:45, 15:20 | same | job times |
| Sharma ji · Sector 12; Gupta ji; Khanna ji; Bansal ji; Mehra ji | same (Latin on HI) | customer name (+ " · " + place) |
| naya MCB lagaya | नया MCB लगाया | work line |
| tubelight lagayi | tubelight लगायी | work line |
| geyser ka thermostat badla | geyser का thermostat बदला | work line |
| poore ghar ki wiring check ki | पूरे घर की wiring check की | work line |
| inverter ka connection theek kiya | inverter का connection ठीक किया | work line |
| fan regulator badla | fan regulator बदला | work line |
| kitchen ka socket badla | kitchen का socket बदला | work line |
| pankhe ka regulator badla | पंखे का regulator बदला | work line |
| switchboard theek kiya | switchboard ठीक किया | work line |
| MCB baar baar trip ho raha tha | MCB बार बार trip हो रहा था | finding |
| “Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.” | “Sharma ji के घर MCB बार बार trip हो रहा था, नया MCB लगाया, साढ़े चार सौ रुपये लिए।” | transcript as said |
| Sharma ji: naya MCB lagaya, ₹450 received. Saved. | Sharma ji: नया MCB लगाया, 450 रुपये मिले। Save हो गया। | `reply` line of the saved card |
| “Sharma ji ke yahan pehle kya kiya tha?” | “Sharma ji के यहाँ पहले क्या किया था?” | transcript of the question |
| Visited 2 times. Last time: pankhe ka regulator badla. | 2 बार गए थे, पिछली बार पंखे का regulator बदला। | `reply` line of the history answer |
| ₹450, ₹400, ₹650, ₹1,200, ₹800, ₹200, ₹350, ₹250, ₹1,450, ₹14,250, ₹1,050, ₹0, ₹3,150, ₹11,100, ₹679, ₹16,900 ... | same | amounts |
| Today · Sat, Nov 28; Yesterday · Fri, Nov 27; Wed, Nov 25; Tue, Nov 24 | आज · शनि, 28 नवंबर; कल · शुक्र, 27 नवंबर; बुध, 25 नवंबर; मंगल, 24 नवंबर | day group headers |
| Sat, Nov 28 · 11:40 | शनि, 28 नवंबर · 11:40 | selected job date-time |
| Nov 28, Oct 14, Aug 22, Nov 27, Nov 25 | 28 नवंबर, 14 अक्टूबर, 22 अगस्त, 27 नवंबर, 25 नवंबर | short dates |
| Nov 1 – 28, 2026 | 1 – 28 नवंबर 2026 | Hisaab range |
| Wiring; MCB and fuse; Fan; Geyser; Other work | Wiring; MCB और fuse; पंखा; Geyser; दूसरे काम | work type labels |
| Pichhle mahine kitna kamaya? / Kis kaam se sabse zyada kamaai hui? / Har mahine kitna kamaya? / Agle mahine kitna kamaunga? | पिछले महीने कितना कमाया? / किस काम से सबसे ज़्यादा कमाई हुई? / हर महीने कितना कमाया? / अगले महीने कितना कमाऊँगा? | chat questions (user text) |
| October: ₹16,900 earned from 26 jobs. ₹3,800 spent on parts, ₹13,100 kept. | अक्टूबर में ₹16,900 की कमाई, 26 job। सामान पर ₹3,800 खर्च, ₹13,100 बचे। | chat reply (figures) |
| Oct 1 – 31 · 26 completed jobs | 1 – 31 अक्टूबर · 26 complete job | period line (figures) |
| This month wiring earned the most: ₹4,800 from 6 jobs. | इस महीने wiring से सबसे ज़्यादा कमाई: 6 job से ₹4,800। | chat reply (table) |
| Nov 1 – 28 · 21 jobs | 1 – 28 नवंबर · 21 job | period line (table) |
| September earned the most: ₹17,500. November so far: ₹14,250. | सितंबर में सबसे ज़्यादा कमाई: ₹17,500। नवंबर अब तक: ₹14,250। | chat reply (series) |
| Jun 1 – Nov 28 · 94 jobs · Nov runs to today | 1 जून – 28 नवंबर · 94 job · नवंबर आज तक | period line (series) |
| This is not available yet. Ask like this: pichhle mahine kitna kamaya? | यह जानकारी अभी अनुपलब्ध है। ऐसे पूछिए: पिछले महीने कितना कमाया? | chat reply (refusal) |

## 6. Data shown

Formats common to all screens:
- Money: `₹` + grouped integer, no decimals, no space: `₹450`, `₹1,200`, `₹14,250`, `₹0` (use `en-IN` grouping; nothing above 99,999 is drawn). Same digits in HI (Latin numerals everywhere).
- Time: 24-hour `HH:mm`, zero-padded (`09:15`), identical in both languages.
- Long day: EN `Sat, Nov 28` (weekday short, month short, day); HI `शनि, 28 नवंबर` (weekday short, day, month full).
- Short day: EN `Nov 27`; HI `27 नवंबर`.
- Separator between facts: ` · ` (space, middle dot U+00B7, space). Ranges use ` – ` (space, en dash U+2013, space).
- Plural: EN "jobs" for every count drawn (2, 3, 4, 5, 6, 7, 21, 26, 94); singular is not drawn. HI uses the invariant word "job".
- Customer display name: `name` + ` · ` + `place` when a place exists ("Sharma ji · Sector 12"), else just the name. Names stay in Latin on the HI artboards.

### Jobs (J, M)
- Subtitle: count of finished jobs (94 = the "All" count) · today's long day.
- FilterPills with counts: All = every finished job (94); Pending = jobs with payment pending (2, equals the Pending money card); This week = jobs in the current week (9).
- Table rows = `JobSummary` of completed jobs, grouped by India calendar day of the job time, groups newest first, rows newest first inside a group. Group header: "Today · {long day}", "Yesterday · {long day}", older: "{long day}" only.
- Columns: Time (job time, muted); Customer (display name, weight 500; "No customer" muted when null; "Just saved" badge on the row just saved); Work, as said (latest work line in the UI language: `work.en` romanised / `work.hi` Devanagari); Amount (`total`, right-aligned, 600, tabular); Payment (Badge: `received` → success "Paid" + Wallet, `pending` → warning "Pending" + Clock).
- No job number, vehicle, status or assignee column for a solo shop.
- VoicePanel saved card: title; `reply` line; rows Customer (display name), Finding (`diagnosis`), Work (`work_done`), Amount (`₹450 · received`, i.e. amount + payment word). Undo present (`can_undo`).
- Pending money card: total pending of any month (`₹1,450`) + "· 2 jobs"; one PendingRow per pending job, newest first: "{customer} · {amount}" / "{short day} · {work line}" + Received.
- This month card: Earned (`₹14,250`), Jobs (`21`); link to Hisaab.

### Customer (C)
- h1 = customer display name; subtitle "Customer since {MMM yyyy}" from the first job (`customer.since`).
- Selected job card: title "{long day} · {HH:mm}" of the job; badges: status (Completed) and "Just saved" when it is the job just saved; As said = the transcript in curly quotes; fields Finding (`diagnosis`), Work done (`work_done`), Amount (`₹450`), Payment (Badge), Parts cost (amount, or "Not said").
- All jobs here: "{n} jobs · newest first"; columns Date (short day, no year even for other months), Work as said, Amount (right), Payment badge; the selected job's row is tinted.
- VoicePanel: ContextChip = customer display name + "· no name needed" (the sentence is filed under this customer without naming them). History answer card: the question as heard, title = customer display name, `reply` line.
- From {name} card: Jobs (3), Earned (`₹1,050` = sum of bills), Pending (`₹0`). Title uses the bare name without the place.

### Account menu (M)
- Avatar initial, name, "{trade} · works alone · {mobile}" with the mobile as `+91 XXXXX XXXXX`; language state.

### Hisaab (H)
- Subtitle: the month's range so far, EN `Nov 1 – 28, 2026`, HI `1 – 28 नवंबर 2026`, then "counted from saved jobs".
- MonthSelect: "{Month full} {yyyy}", newest first.
- Tiles: Earned this month `₹14,250` with hint "{jobs} jobs · {average} per job · {last month short} {last month earned}" (679 = round(14250 / 21)); Spent on parts `₹3,150`; Kept `₹11,100` (= earned − spent); Pending money `₹1,450` with hint "{n} jobs, any month".
- Month by month: last six months oldest first, month label short (EN 3 letters; HI short forms), each with earned (bold label, teal bar) and spent (muted label, orange bar); the current month is partial.
- Work by type: this month, top four by money then "Other work" last regardless of its value (Other ₹2,300 is drawn below Geyser ₹1,900); cells "{n} jobs" and bar + money; bar width = `round(value / max value * 100)%` (4,800→100, 2,900→60, 2,350→49, 1,900→40, 2,300→48).
- Regular customers: the three customers with most jobs in the last six months, ordered by jobs (7, 5, 3); bar width relative to the largest money (6,200→100, 3,450→56, 1,050→17).
- AskPanel: static intro and three suggested questions. Pending money card as on Jobs.

### Ask (A)
- Thread = stored messages oldest first (last 50 kept). User messages → UserBubble (text as typed/said). App messages → AnswerCard: `reply` line in the UI language, then by `result.kind`:
  - `figures` → FigureTiles (Earned / Spent / Kept) + PeriodLine "{period label} · {n} completed jobs" (EN) / "{period label} · {n} complete job" (HI).
  - `table` → BarTable (Type / Jobs / Money) + PeriodLine "{period label} · {n} jobs".
  - `series` → Legend + TwinBarChart + PeriodLine "{from} – {to} · {n} jobs · {Mon} runs to today".
  - no result (out of scope) → NotAvailableCard with the reply line only.
- Period labels as drawn: `Oct 1 – 31` / `1 – 31 अक्टूबर`; `Nov 1 – 28` / `1 – 28 नवंबर`; `Jun 1 – Nov 28` / `1 जून – 28 नवंबर` (no year).

## 7. Interactions and states

Prototype navigation (hrefs; HI files point at the `hi-` twins):

| Control | Prototype target | Intended behaviour |
|---|---|---|
| NavPill Jobs / Hisaab / Ask | `*-web-imran-jobs` / `-hisaab` / `-ask` | route change; current item gets the "current" style (add `aria-current="page"`) |
| NavPill My work | none (`button`, no href) | go to My work (designed in the `web-raju-mywork` artboard) |
| LangToggle buttons | none | switch UI language in place; `aria-pressed` flips; EN artboards have `EN` pressed, HI artboards `हिं` pressed; button order never changes |
| AccountPill | `en-web-imran-menu` (the HI files also link to the EN menu artboard: prototype slip) | toggles the AccountMenu popover |
| Jobs: Export | none | download the jobs CSV |
| Jobs: FilterPills | none | filter the table (All / Pending / This week); one active |
| Jobs: SearchField | none | filter by customer or work text |
| Jobs: customer name on the just-saved row | `*-web-imran-customer` | open the customer page (only this row is a link in the prototype; other names are spans) |
| VoicePanel MicButton | `*-web-listening` | start listening in the panel (states on `web-listening` / `web-voice-states`) |
| VoicePanel input + Send | none | send the typed sentence (`POST /api/say`, source typed) |
| ReplyCard Undo | none | undo the save (`POST /api/undo`) |
| ReplyCard OK | none | dismiss the reply card |
| KbdHints | none | shortcuts: Space = speak / stop, `/` = focus the text input, Ctrl Z = undo |
| Pending money: Received | none | mark that job's payment received (`POST /api/jobs/:id/payment`) |
| "This month" ghost link Hisaab | `*-web-imran-hisaab` | open Hisaab |
| Customer: BackLink "Jobs" | `*-web-imran-jobs` | back to Jobs |
| Customer: Merge customer | none | start merging this customer into another (flow not drawn) |
| Customer: Edit pencils | none | edit that field of the selected job (edit state not drawn) |
| Menu: SegmentedControl | none | same language switch as the header toggle; pressed segment is white with shadow-xs |
| Menu: My work | `#` | go to My work |
| Menu: Log out | `*-web-login` | log out, go to login |
| Hisaab: MonthSelect | none (native select) | reload Hisaab for the chosen month |
| Hisaab: Pending money StatTile | `*-web-imran-jobs` | open Jobs (the natural reading: with the Pending filter) |
| Hisaab: SuggestionChips | `*-web-imran-ask` | open Ask with that question |
| Hisaab: AskPanel MicButton | none (`button`) | ask by voice |
| Hisaab: AskPanel input + Send | none | ask the typed question |
| Ask: Clear | none | clear the chat history (`DELETE /api/ask`) |
| Ask: composer Mic / input / Ask | none | ask by voice / typed |
| Ask: Open Hisaab | `*-web-imran-hisaab` | open Hisaab |

States drawn across these artboards:
- NavPill: current / other.
- LangToggle and SegmentedControl: pressed / not pressed (`aria-pressed`).
- FilterPill: active / inactive (with its two CountChip looks).
- Table row: normal / highlighted (just saved on J/M, selected on C).
- Customer name cell: link + badge / plain / "No customer".
- Payment: Paid / Pending badges.
- ReplyCard: saved (Undo + OK) / history answer (OK only). The idle panel (no ReplyCard) is what Hisaab's AskPanel and the other voice artboards show.
- FieldCard value: text / badge / "Not said".
- AnswerCard: figures / table / series / not available.
- AccountMenu: closed (J) / open (M).

Not drawn anywhere on these ten files: hover, focus-visible, pressed, disabled, loading/skeleton, empty table, search with no results, error banners, field edit mode, merge dialog, month with no data, empty chat. The only CSS rules beyond inline styles are the four helmet lines in section 0: link default colour `#0c615a`, link hover `#0a4f49` (every drawn link sets its own inline colour, so this only affects un-styled links), placeholder `#707070`, and `.dk::placeholder` `#a6a6a6`. Inputs and the select have `border: 0` and no outline rule (browser default focus outline applies). Tessera's rule for focus is "a solid 2px outline, 2px off the control" in the `focus` colour.

The artboard `<script>` does nothing except the colour maths in section 0.

Accessibility hooks present in the markup (keep them): `nav aria-label`, `role="group" aria-label` on the LangToggle, `aria-pressed` on both toggles, `section aria-label="Voice"`, `role="menu"` on the popover, `aria-label` on icon-only buttons (Speak, Send, Edit …), visually hidden label text inside every `label`, `aria-hidden="true"` on every SVG, a `title` on the SilentHint.

## 8. EN vs HI

`skeleton-diff` for all five artboards reports text-only differences plus the pressed language button swapping sides:
- header LangToggle: on HI the first button (`हिं`) carries the pressed style and the second (`EN`) the unpressed style (same two style strings as in 3.1, swapped; `aria-pressed` swaps too).
- AccountMenu SegmentedControl (menu artboard only): same swap.
No font-size, width, padding or structural difference. HI frames differ in height only because text wraps differently: Jobs/Menu 1124 vs 1133, Hisaab 1132 vs 1142, Ask 1572 vs 1565, Customer 900 both.

Text facts worth knowing: HI mixes scripts by design ("94 पूरे job", "अभी save हुआ", "Save हो गया", "Logout करें", "चुना हुआ job"); "Amount" and "Export" stay English on HI; customer and user names stay in Latin script; the nav word for Jobs is "काम" while count/column labels use "Job"; the composer button is "पूछें" while the nav is "पूछिए"; "Completed" is "Complete". Both `en-` and `hi-` files declare `<html lang="hi">` (export artefact; set `lang` from the chosen language).

## 9. Responsive notes

Everything is flex with wrap; there are no media queries.
- Root: `min-height: 100vh`, column. Sheet: `flex: 1` with `margin: 0 12px 12px`, so the white sheet always fills the remaining height.
- ShellHeader: `flex-wrap: wrap; gap: 12px 20px; min-height: 64px; padding: 8px 20px`. MainNav is `flex: 1` and itself wraps (`flex-wrap: wrap; gap: 4px`); when the row is too narrow the nav pills wrap first, then HeaderRight drops to a second row. The AccountMenu's `top: 60px` assumes a one-row header: anchor it to the AccountPill in code so it follows when the header wraps.
- PageHead: `flex-wrap: wrap; align-items: flex-end; gap: 12px 24px`; title block `flex: 1; min-width: 240px`; the actions wrap under the title when there is no room.
- Columns: `flex-wrap: wrap; gap: 16px; align-items: flex-start`. MainColumn `flex: 999 1 560px; min-width: 0`, SideColumn `flex: 1 1 352px; min-width: 0`. While both fit (sheet content width >= 560 + 16 + 352 = 928px, i.e. window >= about 1000px) the side column stays about 352px and the main column takes all extra width; wider windows only widen the main column (no max-width on the sheet). Below that the side column wraps under the main column and both become full width. (The app shows the web design only on desktop widths, so the wrapped form is a fallback for narrow desktop windows.)
- Toolbar (Jobs): `flex-wrap: wrap; justify-content: space-between; gap: 12px`; SearchField `min-width: 220px`, not growing; FilterPills wrap among themselves.
- Tables: frame `overflow-x: auto`; table `width: 100%` with `min-width` 720 / 560 / 420px, so they scroll sideways inside the frame instead of squeezing. `th` and badges are `white-space: nowrap`.
- StatGroup (Hisaab): tiles `flex: 1 1 180px; min-width: 0` with zero-width dashed divider spans between them; four tiles need about 723px, otherwise they wrap (dividers stay as flex items and end up at row ends).
- Hisaab pair: each cell `flex: 1 1 360px; min-width: 0`; side by side from 736px of main-column width, stacked below.
- TwinBarChart: six `flex: 1; min-width: 0` columns, `gap: 8px`; bars are fixed 28px wide with a 10px gap; value labels are `white-space: nowrap` (they can collide when a column gets narrower than about 100px).
- FieldGrid (Customer): `flex: 1 1 200px` items, `gap: 10px`; 4 + 1 at 1440.
- Customer StatGrid: fixed `repeat(3, minmax(0, 1fr))`.
- Ask: UserBubble `max-width: 70%` right-aligned (`align-self: flex-end`); AnswerCard and NotAvailableCard `max-width: 760px`, left-aligned, full width below that; FigureTiles `flex: 1 1 140px` wrap; AskComposer is full width of the main column.
- PendingRow subtitle: single line with ellipsis (`white-space: nowrap; overflow: hidden; text-overflow: ellipsis`, parent `min-width: 0`).
- ReplyCard KeyValue label column is a fixed 92px.

## 10. Open questions

1. **My work for a solo user.** The header shows a "My work" pill (a `button`, no href) and the menu a "My work" link (`#`), but there is no `web-imran` My work artboard. Assume the `web-raju-mywork` design at `/my-work`.
2. **Row click on Jobs.** Only the just-saved row's customer name is a link (to the customer page); other names are plain spans and rows have no link. Is every customer name a link to `/customers/:id`? What does a "No customer" row open (there is no web job page for Imran; the job detail lives in the customer page's "Selected job" card)?
3. **Which job is "Selected" on the customer page.** `GET /api/customers/:id` returns only `latest` in full. Are the rows of "All jobs here" clickable to select another job (needs `GET /api/jobs/:id`)? Rows are not links in the artboard.
4. **"Just saved" lifetime.** How long does the row tint + badge stay (until OK? until the next save? a timer?), and does the tint on the customer table mean "selected" or "just saved"?
5. **History answer count.** The reply says "Visited 2 times" while the page lists 3 jobs (it seems to exclude the job just saved). Wording comes from the API; flagging the mismatch only.
6. **Field editing (P1.2).** Pencils are drawn on Finding, Work done, Amount, Payment and Parts cost but no edit state is drawn. `PATCH /api/jobs/:id` (`JobEdit`) covers `customer | vehicle | complaint | amount`; finding, work done, payment and parts cost edits are not obviously supported.
7. **Merge customer.** Button only; the picker/confirm flow is not drawn (`POST /api/customers/:id/merge` exists).
8. **Export.** Icon is the List glyph, not a download glyph (kept as drawn). Does export respect the active filter/search? The API (`GET /api/jobs/export.csv`) exports the whole shop.
9. **Filter semantics.** "This week" = Monday to today? Are counts computed client-side from `GET /api/jobs`? Is "All" really only finished jobs for a solo shop ("94 finished jobs")?
10. **Search.** Client-side filter or server query; debounce; empty-result state not drawn.
11. **Hisaab month picker.** Only two options drawn. For a past month: subtitle range ("Oct 1 – 31, 2026"), the tile label "Earned this month", the "Oct ₹16,900" comparison (previous month relative to the selection), and whether "Work by type · This month" follows the selection are all undefined.
12. **Hisaab Pending money tile** links to Jobs; should it land on the Pending filter (`/jobs?filter=pending`)?
13. **Hisaab AskPanel.** Chips link to the Ask page: do they send the question on arrival? Does the panel's own mic/input navigate to `/ask` and send, or answer in place (no in-place answer is drawn)?
14. **Ask composer position.** Drawn in the flow under the thread (not sticky). With 50 messages should it stick to the bottom and the thread auto-scroll to the newest?
15. **Ask answer kinds.** `figures`, `table`, `series` and the refusal are drawn; `compare` ("This month against last month") is listed as answerable but has no drawn layout. FigureTiles are drawn for Earned / Spent / Kept only; other measures (pending, jobs, average) are not drawn. Ask voice states (listening / thinking in the composer) are not drawn here.
16. **"Silent here" icon** is Volume2 (speaker with waves), not a muted speaker. Kept as drawn.
17. **Interaction states.** No hover / focus / pressed / disabled / loading styles are drawn. Tessera defines violet hover and pressed fills; teal equivalents are not derived by the script (only `a:hover{color:#0a4f49}`). Needs a decision (suggest: `surface-hover` `#f0f0f0` for ghost/secondary, a darker teal mix for primary, 2px teal focus ring).
18. **Account menu.** Dismiss rules (outside click, Esc), focus handling and whether the pill shows an open state are not drawn. `Me` has no mobile field in `shared/types.ts`, yet the menu shows "+91 90000 00001"; "works alone" must be derived from `shop.kind === "solo"`.
19. **Language switch in two places** (header toggle and menu segmented control) on the same screen: both are drawn; keep both in sync.
20. **HI "Customer since"** reads "Aug 2026 से ग्राहक" with a Latin month, unlike every other HI date. Typo in the design or intended?
21. **Customer jobs table vs Jobs table** cell styles differ (plain 400 amount and ink date vs 600 tabular amount and muted time). Implemented as drawn unless told to unify.
22. **Voice panel after OK / idle state** and listening / thinking / error states are defined on `web-listening`, `web-voice-states`, `web-empty` (not in this assignment); this spec only covers the saved and history-answer reply cards.
23. **Customer page placeholder** still says "whose job, what you did, how much" although the chip says no name is needed.
24. **Keyboard shortcuts.** Space toggling the mic must not fire while typing in an input; "Ctrl Z" on macOS (Cmd Z?) is not specified.
25. **Day group headers** for dates in another year (no year drawn) and the short dates in the customer table (no year, though the customer dates span months) are unspecified.
26. **Regular customers bars** are scaled by money while the list is ordered by job count; fine as drawn, noting it so nobody "fixes" the order.
