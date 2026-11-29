# Design spec: web-start-voice (web artboards)

Source: `<repo>/canvas/{en,hi}-web-{login,signup,empty,mic-permission,listening,voice-states}.dc.html`, `canvas/canvas.json`, `canvas/ds/tessera/tokens.json`, `canvas/Main.dc.html`.

Conventions used in this spec

- Every `style="..."` string below is copied verbatim from the artboard with the `{{holes}}` resolved to the shipped teal (`primary` prop default `#0f766e`). A trailing `; ` or double space inside a string is in the source and is harmless.
- Hole values (artboard script, `mix(to,k)` = per-channel `round(c*(1-k)+to*k)`; W = white, K = black, D = `rgb(22,22,22)`):

| Hole | Formula | Teal value | Used in my artboards |
|---|---|---|---|
| `primary` | the prop | `#0f766e` | everywhere |
| `primarySoft` | mix(W, 0.92) | `#ecf4f3` | avatar fill, selected choice card, active filter pill, dialog icon chip |
| `primaryLine` | mix(W, 0.75) | `#c3dddb` | active filter pill border, dialog icon chip border |
| `primaryText` | mix(K, 0.18) | `#0c615a` | links, current step number, active filter text, dialog icon stroke |
| `primaryMid` | mix(W, 0.2) | `#3f918b` | 2nd "Saving" dot |
| `primaryLight` | mix(W, 0.4) | `#6fada8` | 3rd "Saving" dot |
| `primaryPale` | mix(W, 0.6) | `#9fc8c5` | not used here |
| `primaryTint` | mix(W, 0.8) | `#cfe4e2` | auth hero panel background |
| `primaryMist` | mix(W, 0.95) | `#f3f8f8` | empty-state hero background |
| `pDarkSoft` | mix(D, 0.78) | `#142b29` | "Correction" reply icon chip fill |
| `pDarkLine` | mix(D, 0.55) | `#13413e` | "Correction" reply icon chip border |
| `pDarkText` | mix(W, 0.5) | `#87bbb7` | "Correction" icon stroke, "Saving…" text |
| `primaryShadow` | string | `inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` | every primary button and the mic button |

  Two more primary-derived literals are written with an alpha suffix: `#0f766e55` (listening ring on the panel, `{{primary}}55`) and `#0f766e33` (halo of the Stop button, `{{primary}}33`). The artboard script does nothing beyond this colour maths (no behaviour).

- Tessera tokens behind the literals (name in `canvas/ds/tessera/tokens.json`, light theme unless noted):

| Literal | Token | Literal | Token |
|---|---|---|---|
| `#101010` | `shell` | `#ffffff` | `surface` / `on-shell` / `on-primary` |
| `#181818` | `shell-raised` | `#f7f7f7` | `surface-subtle` |
| `#222222` | `shell-overlay` | `#f5f5fc` | `surface-page` |
| `#303030` | `shell-high` | `#ebebeb` | `line` |
| `#2a2a2a` | `shell-line` | `#8f8f8f` | `line-strong` |
| `#a6a6a6` | `on-shell-muted` | `#141414` | `ink` |
| `#1d1a39` | `ink-display` | `#5c5c5c` | `ink-muted` |
| `#707070` | `ink-subtle` (placeholders) | `#ff6779` | `data-coral` |
| `#edfac5` / `#d5e5a3` / `#3b5b00` | `success-soft` / `success-line` / `success-text` | `#26330f` / `#3f5318` / `#c6e77e` | the same three, dark theme values |
| `#fdf1ca` / `#ebd9a0` / `#8f5200` | `warning-soft` / `warning-line` / `warning-text` | `#3a2e0e` / `#5c4a1a` / `#f5cc6b` | the same three, dark theme values |
| `#c22f48` | `danger-text` | `#3a1620` / `#5e2433` / `#ff9aa8` | `danger-soft` / `danger-line` / `danger-text`, dark theme values |
| `#d4354f` | `danger-solid` (border of an input in error) | `#1e1d4a` / `#33317a` / `#b9b7ff` | `info-soft` / `info-line` / `info-text`, dark theme values |
| `0 1px 2px rgba(16,16,16,0.05)` | `shadow-xs` | `0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)` | `shadow-md` |
| radius `6px` / `8px` / `12px` / `16px` / `24px` / `999px` | `radius-sm` / `-md` / `-lg` / `-xl` / `-2xl` / `-full` | heights `32px` / `40px` / `36px` (th) / `64px` (header min) | `control-sm` / `control-md` / `table-head` / `nav-height` |

  No token matches: `#d4d4d4` (neutral reply icon stroke), `#3a3a3a` (unlit level bars), `#0a4f49` (link hover), `rgba(16,16,16,0.55)` (scrim), `#0f766e55` / `#0f766e33`, radius `10px` (large brand mark), heights `44px` / `52px` / `56px` / `72px` / `22px` / `24px` / `30px` / `48px`.
  The reply cards inside the dark voice panel use the *dark-theme* values of the status tokens on a `shell` ground; the rest of the page uses the light values. The app does not switch themes: both sets are needed at once.

- Type tokens that match: page `h1` `24px / 32px / 600` = `title-lg` (the artboard omits its `-0.01em`); "No jobs yet" `48px / 48px / -0.02em` = `display-lg`; listening timer `36px / 40px / 600` = `metric-lg` (artboard omits `-0.02em`); card titles `16px / 500` = `title-sm`. The auth hero headline `64px / 62px / -0.02em` is between `display-xl` and `display-lg` (no token).
- Fonts (helmet `<link>`): `https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap`. Root font stack on every artboard: `Inter, 'Noto Sans Devanagari', system-ui, sans-serif`. Display stack: `'Instrument Serif', 'Iowan Old Style', Georgia, serif`.
- Global CSS in every artboard's `<helmet><style>` (verbatim):

```css
body{margin:0}
a{color:#0c615a}a:hover{color:#0a4f49}
textarea::placeholder,input::placeholder{color:#707070}
.dk::placeholder{color:#a6a6a6}
```

  `.dk` is the class on the text input inside the dark voice panel. `#0c615a` is `primaryText` written as a literal; `#0a4f49` has no hole.
- All icons: `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none">` with `width`/`height`/`stroke`/`stroke-width` per use (section 4).

Product framing (from `Main.dc.html`): "Round 2 web app · design · Nov 28, 2026". "One sentence in, one line back, *saved*." Five steps: Tap the mic, Say one sentence, Tap to stop, Filed and saved, One line back. Personas: Imran, solo electrician (90000 00001 · OTP 1111): says a finished job, it is saved under the customer; Raju, technician at Meena Service Centre (90000 00003 · OTP 3333): adds updates to job cards; Meena, manager and owner (90000 00002 · OTP 2222). Built on Tessera. On the web the voice is a permanently open panel in the right column and is silent ("Replies are shown, not spoken, on a wide screen").

---

## 1. Screens

| # | Files | Canvas title | Frame (canvas.json) | Persona | What it shows | Proposed route + state |
|---|---|---|---|---|---|---|
| 1 | `en-web-login.dc.html`, `hi-web-login.dc.html` | "Web · Login with OTP error (P0)" (hi: same + " · हिं") | 1440 x 900, `expand: fill`, interactive | signed out (the number typed is Imran's, 90000 00001) | Two-pane sign-in page. Left: brand hero panel. Right: white card with the mobile number field (filled), four OTP boxes filled `1 1 2 1` in the error state, the error line "Wrong OTP. Please try again.", the Log in button and the "New here? Sign up" line. | `/login` on wide screens: one page holds number and OTP (the phone app's `/login` + `/login/otp` collapse into it). State: `step = "otp"`, `otpError = "bad_login"`. |
| 2 | `en-web-signup.dc.html`, `hi-web-signup.dc.html` | "Web · Sign-up, step 3 of 3 (P1.9)" | 1440 x 900, fill, interactive | signed out, signing up as "Ravi" 91234 56789 | Same two-pane page. Right: card (wider, 640 max) with a three-step stepper (steps 1 and 2 done with their values, step 3 current), the question "How do you work?", three radio cards (Alone, Start a team, Join a team: the third is selected), the Team code field (shown because Join is selected), Back and Start buttons. | `/signup` on wide screens with `step = 3` (the phone's `/signup`, `/signup/otp`, `/signup/team` become one page with a stepper), `kind = "join"`, `teamCode = "MSC-482"`. |
| 3 | `en-web-empty.dc.html`, `hi-web-empty.dc.html` | "Web · First run, no jobs yet (P1.9)" | 1440 x 900, fill, interactive | Ravi, just signed up, trade "Electrician" (drawn as a solo worker) | App shell + Jobs page with zero jobs: display headline "No jobs yet", lede, three hint tiles, an empty "Finished jobs" card, and the voice panel in the Ready state in the right column. No Pending money / This month cards, no Export, no filters, no table. | `/jobs`, signed in, `jobs.length === 0`, voice phase `idle`. |
| 4 | `en-web-mic-permission.dc.html`, `hi-web-mic-permission.dc.html` | "Web · Why the mic, before the browser asks (P0)" | 1440 x 900, fill, interactive | Imran, solo electrician | Imran's Jobs page (table of finished jobs grouped by day, voice panel Ready, Pending money card, This month card) under a dark scrim, with a centred modal dialog "KaamKosh needs your mic" (Type instead / Allow mic). | `/jobs`, voice phase `permission` (first mic use, before `getUserMedia`). |
| 5 | `en-web-listening.dc.html`, `hi-web-listening.dc.html` | "Web · Listening in the side panel (P0)" | 1440 x 1005 (hi: 1440 x 1011), fill, interactive | Imran | The same Jobs page, no scrim; the voice panel is in the Listening state (teal ring around the panel, red dot, level bars, 0:18 timer, progress track, big Stop button). | `/jobs`, voice phase `listening`, `secondsLeft = 18`. |
| 6 | `en-web-voice-states.dc.html`, `hi-web-voice-states.dc.html` | "Web · Voice panel, every state" | 1600 x 2371 (hi: 1600 x 2352), not interactive, no `expand` | none (sample data is the shop: Sharma ji's Swift, job 141, Deepak) | A reference board, not an app screen: a title, a lede and a 4-column grid holding 20 labelled copies of the voice panel, one per state. | No route. It specifies the `VoicePanel` component: 20 variants (section 3.5). The labels above each panel ("Ready · P0", ...) and the board title are documentation, not UI. |

Root and scrolling

- Screens 1 to 5 are **fluid pages**, not fixed frames: root `min-height: 100vh`, no fixed width. The document scrolls as a whole (no inner scroll region, no pinned footer). The only inner scroller is the table frame (`overflow-x: auto`, horizontal only). The frame heights 900 / 1005 / 1011 are just the content height at 1440.
- Screen 6 is a fixed `width: 1600px` board; its height is its content.
- None of these is the 390 x 844 phone column.

## 2. Layout regions

### 2.1 Auth page (screens 1, 2)

```
AuthPage (root, flex row, wraps)
├─ AuthHeroPanel <section>            (left, teal tint, rounded)
│   ├─ BrandRow (BrandMarkLg + wordmark)
│   ├─ HeroCopy (HeroHeadline + HeroLede)
│   ├─ HowItWorksList <ol> (5 × StepRow)
│   └─ HeroReplySample (dark mini reply card, pushed to the bottom)
└─ AuthFormPane <section>             (right, centres the card)
    └─ AuthCard (white)               → login content or sign-up content
```

| Region | Verbatim style |
|---|---|
| AuthPage root `<div>` | `min-height: 100vh; box-sizing: border-box; background: #101010; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; display: flex; flex-wrap: wrap` |
| AuthHeroPanel `<section>` | `flex: 1 1 520px; min-width: 0; margin: 12px; padding: 48px; border-radius: 24px; background: #cfe4e2; display: flex; flex-direction: column; gap: 28px; box-sizing: border-box` |
| BrandRow `<div>` | `display: flex; align-items: center; gap: 10px` |
| HeroCopy `<div>` | `display: flex; flex-direction: column; gap: 14px` |
| HowItWorksList `<ol>` | `margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 10px` |
| HeroReplySample `<div>` | `margin-top: auto; padding: 18px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); color: #ffffff; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); max-width: 440px` |
| AuthFormPane `<section>`, login | `flex: 1 1 440px; min-width: 0; display: flex; align-items: center; justify-content: center; padding: 48px 24px; box-sizing: border-box` |
| AuthFormPane `<section>`, sign-up | `flex: 1 1 560px; min-width: 0; display: flex; align-items: center; justify-content: center; padding: 48px 24px; box-sizing: border-box` |
| AuthCard `<div>`, login | `width: 100%; max-width: 480px; background: #ffffff; border-radius: 16px; padding: 32px; box-sizing: border-box; display: flex; flex-direction: column; gap: 20px` |
| AuthCard `<div>`, sign-up | `width: 100%; max-width: 640px; background: #ffffff; border-radius: 16px; padding: 32px; box-sizing: border-box; display: flex; flex-direction: column; gap: 20px` |

The hero panel and the form pane are siblings in a wrapping flex row; the hero stretches to the full page height (minus its 12px margin) because the root is `min-height: 100vh` with default `align-items: stretch`. The hero panel is identical on login and sign-up (same markup, same strings).

Login card children, in order (gap 20): CardHeading block, PhoneField `<label>`, OtpFieldset `<fieldset>`, primary button (full width, 44), SwitchLine.

| Region | Verbatim style |
|---|---|
| CardHeading `<div>` | `display: flex; flex-direction: column; gap: 4px` |
| OtpFieldset `<fieldset>` | `margin: 0; padding: 0; border: 0; display: flex; flex-direction: column; gap: 6px` |
| OtpRow `<div>` | `display: flex; gap: 10px` |
| SwitchLine `<div>` | `display: flex; justify-content: center; gap: 6px; font-size: 14px; color: #5c5c5c` |

Sign-up card children, in order (gap 20): `<h1>`, Stepper `<ol>`, Divider, question `<span>`, ChoiceRow, TeamCodeField `<label>`, ButtonRow.

| Region | Verbatim style |
|---|---|
| Stepper `<ol>` | `margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 16px 24px` |
| Divider `<div>` (empty) | `border-top: 1px solid #ebebeb` |
| ChoiceRow `<div>` | `display: flex; flex-wrap: wrap; gap: 10px` |
| ButtonRow `<div>` | `display: flex; justify-content: space-between; gap: 8px` |

### 2.2 App shell (screens 3, 4, 5)

```
WebShell (root, flex column, position: relative)
├─ TopNav <header>
│   ├─ BrandRow (BrandMark + wordmark)
│   ├─ <nav aria-label="Main"> NavPill × 3 or 4
│   └─ RightCluster: LangToggle + AccountChip
├─ Sheet <main> (white, rounded)
│   ├─ PageHeader (title block + actions)
│   └─ TwoColumn
│       ├─ ContentColumn  (wide)
│       └─ SideColumn <aside> (≈352px): VoicePanel first, then cards
├─ [screen 4 only] Scrim
└─ [screen 4 only] Dialog (mic permission)
```

| Region | Verbatim style |
|---|---|
| WebShell root `<div>` | `min-height: 100vh; box-sizing: border-box; background: #101010; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; display: flex; flex-direction: column; position: relative` |
| TopNav `<header>` | `display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; min-height: 64px; padding: 8px 20px; box-sizing: border-box` |
| BrandRow `<div>` | `display: flex; align-items: center; gap: 10px` |
| MainNav `<nav aria-label="Main">` | `display: flex; flex-wrap: wrap; gap: 4px; flex: 1` |
| RightCluster `<div>` | `display: flex; align-items: center; gap: 12px` |
| Sheet `<main>` | `flex: 1; margin: 0 12px 12px; background: #ffffff; border-radius: 16px; padding: 24px; display: flex; flex-direction: column; gap: 20px` |
| PageHeader `<div>` | `display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 24px` |
| PageHeader title block `<div>` | `flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 4px` |
| PageHeader actions `<div>` (empty on screen 3; holds Export on 4, 5) | `display: flex; flex-wrap: wrap; align-items: center; gap: 8px` |
| TwoColumn `<div>` | `display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start` |
| ContentColumn `<div>` | `flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 16px` |
| SideColumn `<aside>` | `flex: 1 1 352px; min-width: 0; display: flex; flex-direction: column; gap: 16px` |
| Scrim `<div>` (screen 4) | `position: absolute; inset: 0; background: rgba(16,16,16,0.55)` |
| Dialog `<div role="dialog" aria-modal="true" aria-labelledby="mp-t">` (screen 4) | `position: absolute; top: 180px; left: 0; right: 0; margin: 0 auto; width: min(480px, calc(100% - 32px)); background: #ffffff; border-radius: 16px; padding: 28px; box-sizing: border-box; box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); display: flex; flex-direction: column; gap: 16px; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif` |

Scrim and Dialog are the last two children of the root and are positioned against it (`position: relative` on the root). In the artboard they are `absolute` (they cover the whole page height, dialog 180px from the page top); in the app use `fixed` so they hold while the page scrolls (see Open questions).

Screen 3 (empty) ContentColumn children: EmptyHero, then the "Finished jobs" Card. SideColumn: VoicePanel (Ready) only.

| Region | Verbatim style |
|---|---|
| EmptyHero `<div>` | `display: flex; flex-direction: column; align-items: flex-start; gap: 20px; padding: 48px; border-radius: 24px; background: #f3f8f8` |
| HintTileRow `<div>` | `display: flex; flex-wrap: wrap; gap: 10px; width: 100%` |
| Card `<div>` ("Finished jobs", gap 14) | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 14px; min-width: 0; ` |
| CardHeader `<div>` | `display: flex; align-items: center; gap: 12px; flex-wrap: wrap` |
| CardHeader title block `<div>` | `flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 2px` |
| DashedEmpty `<div>` | `padding: 32px; text-align: center; font-size: 14px; color: #5c5c5c; border: 1px dashed #ebebeb; border-radius: 8px` |

Screens 4 and 5 ContentColumn children: Toolbar (filter pills + search), TableFrame. SideColumn: VoicePanel, PendingMoneyCard, ThisMonthCard. This body is the Jobs page of `web-imran-jobs` (same markup as that artboard minus its "Just saved" row highlight and its reply card): it is specified here only as far as drawn, and the `web-imran-jobs` spec is the owner.

| Region | Verbatim style |
|---|---|
| Toolbar `<div>` | `display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px` |
| FilterPills `<div>` | `display: flex; flex-wrap: wrap; gap: 4px` |
| TableFrame `<div>` | `overflow-x: auto; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff` |
| `<table>` | `width: 100%; min-width: 720px; border-collapse: collapse; font-family: inherit` |
| `<thead>` | `background: #f7f7f7` |
| Card `<div>` (Pending money, This month: gap 10) | `background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 10px; min-width: 0; ` |
| StatPairRow `<div>` (This month) | `display: flex; gap: 20px` |

### 2.3 Voice panel (screens 3, 4, 5, 6)

```
VoicePanel <section aria-label="Voice">        (dark gradient card, column, gap 14)
├─ PanelHeader           (PanelMark + "Speak or type" + SilentHint)          always
├─ [one of] ContextChip | MicOffNote | ReplyCard | HeardCard | ListeningBlock   by state, optional
├─ MicRow                (MicButton 52 + Composer)                           hidden while listening / saving; no MicButton when no mic
└─ KbdHints              (Space · / · Ctrl Z)                                hidden while listening / saving / no mic
```

| Region | Verbatim style |
|---|---|
| VoicePanel `<section aria-label="Voice">`, every state but Listening | `padding: 20px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); box-shadow: 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); color: #ffffff; display: flex; flex-direction: column; gap: 14px` |
| VoicePanel, Listening | `padding: 20px; border-radius: 16px; background: linear-gradient(180deg, #181818, #303030); box-shadow: 0 0 0 4px #0f766e55, 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08); color: #ffffff; display: flex; flex-direction: column; gap: 14px` |
| PanelHeader `<div>` | `display: flex; align-items: center; gap: 10px` |
| MicRow `<div>` | `display: flex; align-items: center; gap: 10px` |
| KbdHints `<div>` | `display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: #a6a6a6` |
| ReplyCard `<div>` (gap 12) | `display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 12px; background: #101010; border: 1px solid #2a2a2a` |
| HeardCard `<div>` (gap 10) | `display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 12px; background: #101010; border: 1px solid #2a2a2a` |
| ListeningBlock `<div>` | `display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 8px 0` |

The panel is the first child of the SideColumn (`flex: 1 1 352px`), so it is about 352px wide at 1440 (358px on the states board). It is always open: there is no dock, sheet or collapse on the web.

### 2.4 Voice-states board (screen 6)

| Region | Verbatim style |
|---|---|
| Board root `<div>` | `width: 1600px; box-sizing: border-box; padding: 48px; background: #f5f5fc; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; display: flex; flex-direction: column; gap: 32px` |
| Title block `<div>` | `display: flex; flex-direction: column; gap: 8px` |
| Board `<h1>` | `margin: 0; font-size: 28px; font-weight: 600` |
| Board lede `<p>` | `margin: 0; font-size: 16px; line-height: 1.5; color: #5c5c5c; max-width: 900px` |
| Grid `<div>` | `display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; align-items: start` |
| Column `<div>` (4 of them, 5 states each) | `display: flex; flex-direction: column; gap: 32px` |
| State wrapper `<div>` | `display: flex; flex-direction: column; gap: 10px` |
| State label `<span>` | `font-size: 14px; color: #5c5c5c` |

The board is documentation; do not ship it as a page (a dev-only gallery route is optional).

## 3. Component inventory

### 3.1 Brand, hero and auth pieces (screens 1, 2)

**BrandMark**: three near-duplicates. Do not merge.

| Variant | Used on | Box style | Icon |
|---|---|---|---|
| BrandMarkLg | auth hero | `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 10px; background: #0f766e` | mic 20 x 20, stroke `#ffffff`, width 2 |
| BrandMark | TopNav | `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #0f766e` | mic 18 x 18, stroke `#ffffff`, width 2 |
| PanelMark | VoicePanel header | `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 999px; background: #0f766e` | mic 16 x 16, stroke `#ffffff`, width 2 |

Differences: size 36 vs 32; radius 10 vs 8 vs 999 (circle); icon 20 / 18 / 16.

**Wordmark** "KaamKosh": auth hero `font-size: 16px; font-weight: 600; color: #1d1a39`; TopNav `font-size: 15px; font-weight: 600; color: #ffffff`. (16 vs 15, ink-display vs white.)

**HeroHeadline** `<span>`: `font-family: 'Instrument Serif', 'Iowan Old Style', Georgia, serif; font-size: 64px; line-height: 62px; letter-spacing: -0.02em; color: #1d1a39`. Inline content, with a plain `<i>` (Instrument Serif italic) around one word: EN `Say the work. It is <i>saved</i>.` HI `काम बोलिए। <i>Save</i> हो जाएगा।` (spaces exactly as written).

**HeroLede** `<span>`: `font-size: 17px; line-height: 1.5; color: #1d1a39; max-width: 520px`.

**StepRow** `<li>`: `display: flex; align-items: center; gap: 12px; font-size: 16px; color: #1d1a39`; content = StepDot + text. **StepDot** (filled, numbered) `<span>`: `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 999px; background: #0f766e; color: #ffffff; font-size: 13px; font-weight: 600`.

**HeroReplySample** (container style in 2.1): head row `<div>` `display: flex; align-items: center; gap: 10px` = SavedChipSm + title `<span>` `font-size: 15px; font-weight: 600` ("Saved"); then body `<span>` `font-size: 15px; line-height: 1.5` (sample sentence). **SavedChipSm**: `display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; flex: none; border-radius: 999px; background: #26330f; border: 1px solid #3f5318` with check 16 x 16 stroke `#c6e77e` width 2. Near-duplicate of ReplyIconChip/success (3.5), which is 36px with an 18px icon and a 16px title; the hero one is 32 / 16 / 15px. Static decoration: no buttons.

**Card title (auth)** `<h1>`: `margin: 0; font-size: 24px; font-weight: 600` (no line-height, unlike the page `<h1>` in the shell). **Card subtitle** `<span>`: `font-size: 14px; color: #5c5c5c`.

**Field** `<label>`: `display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500; color: #141414`. Children:
- **FieldLabelRow** `<span>`: `display: flex; justify-content: space-between` = label text + optional trailing **TextLink** (`<a href="#">`, `font-weight: 500; color: #0c615a`, "Change"). On Team code the row holds the label only.
- **InputGroup** `<span>`: `display: flex; height: 44px; border: 1px solid #8f8f8f; border-radius: 8px; overflow: hidden; background: #ffffff`.
  - optional **PrefixAddon** `<span>` ("+91"): `display: inline-flex; align-items: center; padding: 0 12px; border-right: 1px solid #ebebeb; color: #5c5c5c; font-size: 15px`
  - `<input>`: `flex: 1; min-width: 0; border: 0; padding: 0 12px; font-family: inherit; font-size: 15px; color: #141414; background: transparent`. Phone: `type="tel"`, value `90000 00001` (5 + space + 5 grouping), `placeholder=""`. Team code: `type="text"`, value `MSC-482`, `placeholder="ABC-123"`. Placeholder colour `#707070` (global rule).
- optional **FieldHelp** `<span>`: `font-size: 13px; font-weight: 400; color: #5c5c5c` ("You join as a technician.").
- States drawn: filled only. Focus, disabled and error states of InputGroup are not drawn.

**OtpFieldset**: `<legend>` `font-size: 14px; font-weight: 500; padding: 0; margin-bottom: 6px` ("OTP"); OtpRow of four **OtpBox** `<input type="tel" aria-label="OTP n">`:
- error state (the only one drawn): `width: 56px; height: 56px; box-sizing: border-box; text-align: center; border: 1px solid #d4354f; border-radius: 8px; font-family: inherit; font-size: 22px; font-weight: 600; color: #141414`
- normal state: not drawn on the web. Use the same string with `border: 1px solid #8f8f8f` (the InputGroup border, `line-strong`) and confirm against the phone `otp` artboard.
- **ErrorLine** `<span>` under the row: `display: inline-flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 500; color: #c22f48` = triangle-alert 16 x 16 stroke `#c22f48` width 1.75 + text.

**SwitchLine** (style in 2.1): plain text "New here?" + TextLink `<a>` `font-weight: 600; color: #0c615a` ("Sign up"). Links are underlined by the browser default (no `text-decoration` set) and darken to `#0a4f49` on hover.

**Stepper item** `<li>`: `display: flex; gap: 12px; align-items: flex-start` = dot + text block `<div>` `display: flex; flex-direction: column; gap: 2px` (title `<span>` + value `<span>` `font-size: 13px; color: #5c5c5c`).

| State | Dot style | Dot content | Title style |
|---|---|---|---|
| done | `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 999px; background: #0f766e` | check 16 x 16, stroke `#ffffff`, width **2.5** | `font-size: 14px; font-weight: 500` |
| current | `display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 999px; border: 2px solid #0f766e; box-sizing: border-box; color: #0c615a; font-size: 13px; font-weight: 600` | the step number ("3") | `font-size: 14px; font-weight: 600` |
| upcoming | not drawn | | |

The done dot is the same 28px circle as the hero StepDot but holds an icon instead of a number (and sets no text colour).

**Question heading** `<span>`: `font-size: 16px; font-weight: 600` ("How do you work?").

**ChoiceCard** `<label>` wrapping a radio (`name="kind"`):

| State | Style |
|---|---|
| unselected | `flex: 1 1 200px; display: flex; flex-direction: column; gap: 10px; padding: 16px; border-radius: 12px; cursor: pointer; border: 1px solid #ebebeb; background: #ffffff` |
| selected | `flex: 1 1 200px; display: flex; flex-direction: column; gap: 10px; padding: 16px; border-radius: 12px; cursor: pointer; border: 2px solid #0f766e; background: #ecf4f3` |

Inner: top row `<span>` `display: flex; align-items: center; justify-content: space-between` = icon 22 x 22 stroke `#141414` width 1.75 (user / store / users, section 4) + `<input type="radio" name="kind">` `width: 18px; height: 18px; accent-color: #0f766e` (native radio; `checked` on the selected one); title `<span>` `font-size: 15px; font-weight: 600`; description `<span>` `font-size: 13px; line-height: 1.45; color: #5c5c5c`. Note the selected border is 2px against 1px (no `box-sizing`, so the selected card is 2px larger each way).

### 3.2 Buttons (all screens)

Light-surface buttons share one base; height and fill vary. `<a>` versions end with `text-decoration: none; white-space: nowrap; ` and `<button>` versions append ` font-family: inherit; cursor: pointer`.

| Name | Used | Verbatim style | Icon |
|---|---|---|---|
| ButtonPrimary md (40) | Start (sign-up), Allow mic (dialog) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; ` | 16 x 16, stroke `#ffffff`, width 2, before the label |
| ButtonPrimary block (44) | Log in | the same string followed by `width: 100%; height: 44px` (the later `height` wins: 44px tall, full width). No icon. | none |
| ButtonSecondary md (40) | Back (sign-up), Type instead (dialog), Export (page header) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; ` (+ ` font-family: inherit; cursor: pointer` on `<button>`) | 16 x 16, stroke `#141414`, width 2 |
| ButtonSecondary sm (32) | Received (Pending money rows) | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 32px; padding: 0 12px; box-sizing: border-box; border-radius: 8px; background: #ffffff; color: #141414; border: 1px solid #ebebeb; box-shadow: 0 1px 2px rgba(16,16,16,0.05); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap;  font-family: inherit; cursor: pointer` | check 16, stroke `#141414`, width 2 |
| ButtonGhost sm (32) | Hisaab link in This month card | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 32px; padding: 0 12px; box-sizing: border-box; border-radius: 8px; background: transparent; color: #141414; border: 1px solid transparent; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; ` | chart-column 16, stroke `#141414`, width 2 |
| PanelButton secondary (40, dark) | Undo / No / Type in a ReplyCard | `flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer` | 16 x 16, stroke `#ffffff`, width 2 |
| PanelButton primary (40, dark) | OK / Yes / Speak / Retry in a ReplyCard | `flex: 1 1 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 14px; box-sizing: border-box; border-radius: 8px; background: #0f766e; border: 1px solid #0f766e; color: #ffffff; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer` | 16 x 16, stroke `#ffffff`, width 2 |

Near-duplicates: PanelButton primary is ButtonPrimary md with `flex: 1 1 0` (equal-width columns) and the same visual values; PanelButton secondary is not ButtonSecondary (dark fill `#222222`, border `#2a2a2a`, white text, no shadow). No danger button, no disabled, hover or pressed state is drawn in these artboards. Tessera names `primary-hover` / `primary-pressed` only for violet (see Open questions).

### 3.3 Shell pieces (screens 3, 4, 5)

**NavPill** (inside MainNav). `<a>` when it navigates, `<button type="button">` (same string + ` font-family: inherit; cursor: pointer`) when the prototype has no target.

| State | Verbatim style | Icon |
|---|---|---|
| active | `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: #181818; border: 1px solid #2a2a2a; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none;` | 18 x 18, stroke `#ffffff`, width 1.75 |
| inactive | `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; border-radius: 999px; box-sizing: border-box; background: transparent; border: 1px solid transparent; color: #a6a6a6; font-size: 14px; font-weight: 500; text-decoration: none;` | 18 x 18, stroke `#a6a6a6`, width 1.75 |

Items drawn: screen 3 (Ravi): Jobs (list, active), Hisaab (chart-column), Ask (message-circle). Screens 4, 5 (Imran): Jobs (active), Hisaab, Ask, My work (shield-check).

**LangToggle** `<div role="group" aria-label="Language">`: `display: inline-flex; padding: 3px; border-radius: 999px; border: 1px solid #2a2a2a`. Two `<button type="button">` in the fixed order "हिं" then "EN":

| State | `aria-pressed` | Verbatim style |
|---|---|---|
| pressed (current language) | `true` | `height: 30px; padding: 0 12px; border-radius: 999px; border: 0; background: #222222; color: #ffffff; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer` |
| not pressed | `false` | `height: 30px; padding: 0 12px; border-radius: 999px; border: 0; background: transparent; color: #a6a6a6; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer` |

**AccountChip** (`<a>` to the account menu on screens 4, 5; `<button>` with ` font-family: inherit; cursor: pointer` appended on screen 3): `display: inline-flex; align-items: center; gap: 10px; height: 48px; padding: 0 12px 0 6px; border-radius: 999px; background: transparent; border: 1px solid #2a2a2a; text-decoration: none;`
- **Avatar** 36 `<span>`: `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #ecf4f3; color: #141414; font-size: 17px; font-weight: 600` (first letter of the name: "R", "I").
- text block `<span>`: `display: flex; flex-direction: column; align-items: flex-start; line-height: 1.2`
  - name `<span>`: `font-size: 14px; font-weight: 500; color: #ffffff`
  - trade line `<span>`: `display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: #a6a6a6` = zap 12 x 12 stroke `#a6a6a6` width 1.75 + "Electrician".

**PageTitle** `<h1>`: `margin: 0; font-size: 24px; line-height: 32px; font-weight: 600`. **PageSubtitle** `<span>`: `font-size: 14px; color: #5c5c5c`.

**EmptyHero** (container in 2.2): headline `<span>` `font-family: 'Instrument Serif', 'Iowan Old Style', Georgia, serif; font-size: 48px; line-height: 48px; letter-spacing: -0.02em; color: #1d1a39`; lede `<span>` `font-size: 16px; line-height: 1.5; color: #5c5c5c; max-width: 560px`; HintTileRow of three **HintTile** `<div>`: `flex: 1 1 160px; display: flex; flex-direction: column; gap: 6px; padding: 16px; border-radius: 12px; background: #ffffff; border: 1px solid #ebebeb` with number `<span>` `font-size: 13px; color: #5c5c5c`, title `<span>` `font-size: 16px; font-weight: 600`, hint `<span>` `font-size: 13px; color: #5c5c5c`.

**CardTitle** `<span>`: `font-size: 16px; font-weight: 500` ("Finished jobs", "Pending money", "This month").

**FilterPill** `<button type="button">` (screens 4, 5):

| State | Verbatim style | CountChip style |
|---|---|---|
| active | `display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; box-sizing: border-box; background: #ecf4f3; color: #0c615a; border: 1px solid #c3dddb; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer` | `display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #ffffff; color: #141414; font-size: 12px; font-weight: 600` |
| inactive | `display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border-radius: 999px; box-sizing: border-box; background: transparent; color: #5c5c5c; border: 1px solid transparent; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; font-family: inherit; cursor: pointer` | `display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 999px; background: #f7f7f7; color: #5c5c5c; font-size: 12px; font-weight: 600` |

**SearchField** `<label>`: `display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; box-sizing: border-box; border: 1px solid #8f8f8f; border-radius: 8px; background: #ffffff; min-width: 220px` = search 16 x 16 stroke `#5c5c5c` width 1.75 + VisuallyHidden label + `<input type="search">` `flex: 1; min-width: 0; border: 0; font-family: inherit; font-size: 14px; color: #141414; background: transparent`.

**VisuallyHidden** `<span>`: `position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)` (used for "Search customer or work" and "Sentence").

**DataTable** (screens 4, 5):
- `<th>`: `height: 36px; padding: 0 16px; text-align: left; font-size: 13px; font-weight: 500; color: #5c5c5c; white-space: nowrap; border-bottom: 1px solid #ebebeb` (the Amount column uses `text-align: right`).
- group row `<td colspan="5">`: `padding: 10px 16px; background: #f7f7f7; font-size: 13px; font-weight: 600; color: #5c5c5c; border-bottom: 1px solid #ebebeb`
- body `<td>`: `height: 36px; padding: 6px 16px; text-align: left; font-size: 14px; color: #141414; vertical-align: middle; border-bottom: 1px solid #ebebeb; ` (Amount: `text-align: right`).
- cell content: time `<span>` `color: #5c5c5c`; customer `<a>` `color: #141414; font-weight: 500; text-decoration: none` when it links, otherwise `<span>` `font-weight: 500`; "No customer" is a nested `<span>` `color: #5c5c5c` inside the 500-weight span; work is plain text; amount `<span>` `font-weight: 600; font-variant-numeric: tabular-nums`; payment is a Badge.
- The last body row also has the bottom border (it is not removed).

**Badge** (light, in table):

| Tone | Verbatim style | Icon |
|---|---|---|
| success ("Paid") | `display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; box-sizing: border-box; border-radius: 6px; border: 1px solid #d5e5a3; background: #edfac5; color: #3b5b00; font-size: 13px; font-weight: 600; white-space: nowrap` | wallet 14 x 14, stroke `#3b5b00`, width 2 |
| warning ("Pending") | `display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 8px; box-sizing: border-box; border-radius: 6px; border: 1px solid #ebd9a0; background: #fdf1ca; color: #8f5200; font-size: 13px; font-weight: 600; white-space: nowrap` | clock 14 x 14, stroke `#8f5200`, width 2 |

**PendingMoneyCard**: CardHeader + big figure `<span>` `font-size: 28px; line-height: 34px; font-weight: 600` containing the amount, a space, and a nested `<span>` `font-size: 14px; font-weight: 400; color: #5c5c5c` ("· 2 jobs"); then a plain `<div>` of **PendingRow** `<div>`: `display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #ebebeb` = text block `<div>` `flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px` (line 1 `<span>` `font-size: 14px; font-weight: 500`; line 2 `<span>` `font-size: 13px; color: #5c5c5c; white-space: nowrap; overflow: hidden; text-overflow: ellipsis`) + ButtonSecondary sm "Received".

**ThisMonthCard**: CardHeader (title + ButtonGhost sm "Hisaab") + StatPairRow of two **StatPair** `<div>` `display: flex; flex-direction: column; gap: 2px` (label `<span>` `font-size: 13px; color: #5c5c5c`; value `<span>` `font-size: 22px; font-weight: 600`).

### 3.4 Mic permission dialog (screen 4)

Container and scrim in 2.2. Children, in order (gap 16):
- **DialogIconChip** `<span>`: `display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 999px; background: #ecf4f3; border: 1px solid #c3dddb` with mic 28 x 28 stroke `#0c615a` width 1.75.
- title `<h2 id="mp-t">`: `margin: 0; font-size: 20px; font-weight: 600`
- body `<p>`: `margin: 0; font-size: 15px; line-height: 1.55; color: #5c5c5c`
- actions `<div>`: `display: flex; justify-content: flex-end; gap: 8px` = ButtonSecondary md "Type instead" (keyboard icon) then ButtonPrimary md "Allow mic" (mic icon).

### 3.5 VoicePanel and its parts (screens 3, 4, 5, 6)

**PanelHeader** (present in all 20 states, identical): PanelMark (3.1) + title `<span>` `flex: 1; font-size: 16px; font-weight: 500; color: #ffffff` ("Speak or type") + **SilentHint** `<span title="Replies are shown, not spoken, on a wide screen">` `display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #a6a6a6` = volume-2 14 x 14 stroke `#a6a6a6` width 1.75 + "Silent here". The `title` attribute is the tooltip.

**MicButton** (52): `<a aria-label="Speak">` on the interactive pages, `<button aria-label="Speak" type="button">` on the board. Style: `display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; flex: none; border-radius: 999px; background: #0f766e; border: 0; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); text-decoration: none;` (+ ` font-family: inherit; cursor: pointer` on `<button>`). Icon: mic 24 x 24 stroke `#ffffff` width 2. States drawn: rest only (plus the separate StopButton while listening). No disabled, hover or pressed state drawn.

**Composer** `<label>`: `flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 52px; padding: 0 6px 0 14px; box-sizing: border-box; border-radius: 12px; background: #222222; border: 1px solid #2a2a2a`
- VisuallyHidden `<span>` "Sentence"
- `<input class="dk" type="text" placeholder="...">`: `flex: 1; min-width: 0; border: 0; background: transparent; color: #ffffff; font-family: inherit; font-size: 14px` (placeholder `#a6a6a6` via `.dk::placeholder`)
- **SendButton** `<button type="button" aria-label="Send">`: `display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 8px; border: 0; background: #303030; cursor: pointer` with send 18 x 18 stroke `#ffffff` width 1.75.
- States drawn: empty with placeholder only. Typed text, focus and a disabled/empty Send are not drawn.

**KbdHints** (container in 2.3): three **KbdHint** `<span>` `display: inline-flex; align-items: center; gap: 6px` = **Kbd** + text. **Kbd** `<kbd>`: `display: inline-flex; align-items: center; height: 22px; padding: 0 6px; border-radius: 6px; background: #222222; border: 1px solid #2a2a2a; color: #ffffff; font-family: inherit; font-size: 12px; font-weight: 500`. Pairs: `Space` "speak / stop", `/` "type", `Ctrl Z` "undo".

**ContextChip** (state S6 only) `<div>`: `display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; font-size: 13px; color: #a6a6a6` = hash 14 x 14 stroke `#a6a6a6` width 1.75 + `<span>` holding `<span style="color: #ffffff; font-weight: 500">Job 141 · Sharma ji · Swift</span>` then the text ` · no name needed` (leading space, muted).

**MicOffNote** (state S5 only) `<div>`: `display: flex; align-items: center; gap: 8px; font-size: 13px; color: #a6a6a6` = mic-off 16 x 16 stroke `#a6a6a6` width 1.75 + text.

**ListeningBlock** (state S11 and screen 5; container in 2.3), children in order, centred, gap 14:
1. status row `<div>` `display: flex; align-items: center; gap: 8px` = **RecDot** `<span>` `width: 10px; height: 10px; border-radius: 999px; background: #ff6779` + `<span>` `font-size: 18px; font-weight: 600` ("Listening").
2. **LevelBars** `<div>` `display: flex; align-items: center; gap: 3px; height: 40px`: 28 `<span>` bars, each `width: 4px; height: {h}px; border-radius: 999px; background: {c}`. As drawn: 22 lit bars `#0f766e` with heights `8, 14, 22, 30, 18, 26, 34, 20, 12, 24, 36, 28, 16, 22, 30, 14, 10, 20, 26, 18, 12, 8`, then 6 unlit bars `#3a3a3a` of height `6`. Total width 28 x 4 + 27 x 3 = 193px. Bars are vertically centred (`align-items: center`).
3. **Timer** `<span>`: `font-size: 36px; line-height: 40px; font-weight: 600; font-variant-numeric: tabular-nums` ("0:18").
4. **ProgressTrack** `<div>`: `width: 100%; height: 6px; border-radius: 999px; background: #222222` with fill `<div>` `width: 72%; height: 6px; border-radius: 999px; background: #0f766e`.
5. cap line `<span>`: `font-size: 13px; color: #a6a6a6` ("18 s left · stops by itself at 25 s").
6. **StopButton** (72): `<a>` on screen 5, `<button type="button">` on the board. `display: inline-flex; align-items: center; justify-content: center; width: 72px; height: 72px; border-radius: 999px; background: #0f766e; border: 0; box-shadow: 0 0 0 8px #0f766e33; text-decoration: none;` (+ ` font-family: inherit; cursor: pointer`). Icon: square (stop) 28 x 28 stroke `#ffffff` width 2, not filled. No `aria-label` in the artboard (add one).
7. stop hint `<span>`: `display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #a6a6a6` = "Click or press " + Kbd `Space` + " to stop" (HI: "Click करें या " + Kbd `Space` + " दबाकर रोकें").
While listening the panel has the teal ring (2.3) and shows no MicRow and no KbdHints.

**HeardCard** (state S16; container in 2.3): label `<span>` `font-size: 13px; color: #a6a6a6` ("Heard"); quote `<span>` `font-size: 15px; line-height: 1.5` (the transcript in curly quotes “…”, white inherited); **SavingLine** `<span>` `display: inline-flex; align-items: center; gap: 8px; font-size: 14px; color: #87bbb7` = three dots `<span>` `width: 8px; height: 8px; border-radius: 999px; background: #0f766e` / `...background: #3f918b` / `...background: #6fada8` + text "Saving…". No MicRow, no KbdHints in this state. No animation is specified (a static three-tone fade is drawn).

**ReplyCard** (container in 2.3). Structure, in order:
1. head `<div>` `display: flex; align-items: center; gap: 10px` = **ReplyIconChip** + title `<span>` `font-size: 16px; font-weight: 600; color: #ffffff`.
2. body `<p>`: `margin: 0; font-size: 15px; line-height: 1.5; color: #ffffff`.
3. optional **FactRows** `<div>` `display: flex; flex-direction: column; border-top: 1px solid #2a2a2a`, each **FactRow** `<div>` `display: flex; gap: 12px; padding: 8px 0; border-bottom: 1px solid #2a2a2a; font-size: 14px` = label `<span>` `flex: none; width: 92px; color: #a6a6a6` + value `<span>` `flex: 1; color: #ffffff`.
4. one of: **ActionRow** `<div>` `display: flex; gap: 8px` holding one or two PanelButtons (secondary first, primary last; a single button is the primary and fills the row), or **ChoiceList** `<div>` `display: flex; flex-direction: column; gap: 6px` of JobChoiceRows.

**ReplyIconChip** `<span>`, base `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: {bg}; border: 1px solid {line}` with an 18 x 18 icon, stroke width 2:

| Tone | Full verbatim style | Icon stroke | Tessera (dark values) |
|---|---|---|---|
| success | `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #26330f; border: 1px solid #3f5318` | `#c6e77e` | success-soft / -line / -text |
| info | `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #1e1d4a; border: 1px solid #33317a` | `#b9b7ff` | info-soft / -line / -text |
| primary | `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #142b29; border: 1px solid #13413e` | `#87bbb7` | holes pDarkSoft / pDarkLine / pDarkText |
| warning | `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #3a2e0e; border: 1px solid #5c4a1a` | `#f5cc6b` | warning-soft / -line / -text |
| danger | `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #3a1620; border: 1px solid #5e2433` | `#ff9aa8` | danger-soft / -line / -text |
| neutral | `display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex: none; border-radius: 999px; background: #222222; border: 1px solid #2a2a2a` | `#d4d4d4` | shell-overlay / shell-line / (no token) |

**JobChoiceRow** `<button type="button">`: `display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 12px; border-radius: 8px; background: #222222; border: 1px solid #2a2a2a; text-decoration: none; text-align: left; font-family: inherit; cursor: pointer` = text block `<span>` `flex: 1; display: flex; flex-direction: column; align-items: flex-start` (line 1 `<span>` `font-size: 14px; font-weight: 500; color: #ffffff`; line 2 `<span>` `font-size: 13px; color: #a6a6a6`) + chevron-right 16 x 16 stroke `#a6a6a6` width 1.75.

#### The 20 states of the VoicePanel (board order: column by column, top to bottom)

Shorthand: H = PanelHeader, M = MicRow (MicButton + Composer), K = KbdHints. "Board label" is the caption above the panel (documentation, same in both languages; the `P0` / `P1.x` suffix is the build priority). Sample text is in section 5.

| # | Grid pos (col, row) | Board label | Panel children, in order | Reply: tone / icon | Title (EN) | Actions (left to right) |
|---|---|---|---|---|---|---|
| S1 | 1, 1 | Ready · P0 | H, M, K | none | | |
| S2 | 1, 2 | Saved · P0 | H, ReplyCard, M, K | success / check | Saved | Undo (undo-2, secondary), OK (check, primary); FactRows: Job, Estimate, Status |
| S3 | 1, 3 | No job for the name · P1.1 | H, ReplyCard, M, K | info / plus | New job? | No (x, secondary), Yes (check, primary) |
| S4 | 1, 4 | Correction · P1.2 | H, ReplyCard, M, K | primary / pencil | Amount changed | Undo (undo-2), OK (check) |
| S5 | 1, 5 | No mic here, or no speech key: text only · P0 | H, MicOffNote, MicRow containing only the Composer (no MicButton), no K | none | | |
| S6 | 2, 1 | Ready on a job page: no name needed · P0 | H, ContextChip, M, K | none | | |
| S7 | 2, 2 | Undo · button, Ctrl Z or “hata do” · P0 | H, ReplyCard, M, K | neutral / undo-2 | Removed | OK (check, primary) only |
| S8 | 2, 3 | Duplicate guard · P1.1 | H, ReplyCard, M, K | warning / triangle-alert | Already open | No (x), Yes (check) |
| S9 | 2, 4 | Not understood · P0 | H, ReplyCard, M, K | danger / circle-help | Didn’t understand | Type (keyboard, secondary), Speak (mic, primary) |
| S10 | 2, 5 | Job locked after the OK · P1.3 | H, ReplyCard, M, K | neutral / lock | Job closed | OK (check) only |
| S11 | 3, 1 | Listening, 25 s cap · P0 | H, ListeningBlock (panel has the teal ring); no M, no K | none | | StopButton |
| S12 | 3, 2 | Several jobs fit · P0: nothing saved | H, ReplyCard, M, K | info / circle-help | 2 jobs found | ChoiceList of 2 JobChoiceRows (no ActionRow) |
| S13 | 3, 3 | Amount not clear · P0 | H, ReplyCard, M, K | warning / triangle-alert | Saved, no amount | Undo (undo-2), OK (check) |
| S14 | 3, 4 | Nothing heard · P0 | H, ReplyCard, M, K | danger / mic-off | No sound | Type (keyboard), Speak (mic) |
| S15 | 3, 5 | “Sab theek hai” · P1.3 | H, ReplyCard, M, K | success / shield-check | Confirmed | Undo (undo-2), OK (check) |
| S16 | 4, 1 | Heard, saving · P0 | H, HeardCard; no M, no K | none | | |
| S17 | 4, 2 | Which job? · P1.1 | H, ReplyCard, M, K | info / circle-help | Which job? | ChoiceList of 3 JobChoiceRows |
| S18 | 4, 3 | Two amounts · P0 | H, ReplyCard, M, K | warning / triangle-alert | Kept the first | Undo (undo-2), OK (check) |
| S19 | 4, 4 | No network: recording kept · P0 | H, ReplyCard, M, K | danger / wifi-off | No network | Type (keyboard), Retry (rotate-ccw, primary) |
| S20 | 4, 5 | Not built yet / no answer | H, ReplyCard, M, K | neutral / circle-help | Not yet | OK (check) only |

Reading the grid row by row instead (the visual order): row 1 = S1, S6, S11, S16 (the four non-reply phases: ready, ready on a job, listening, saving); row 2 = S2, S7, S12, S17; row 3 = S3, S8, S13, S18; row 4 = S4, S9, S14, S19; row 5 = S5, S10, S15, S20.

Per-state detail (verbatim content is in the string and sample tables):

- **S1 Ready**: the panel exactly as on screens 3 and 4. Placeholder "Say or type: whose job, what you did, how much".
- **S2 Saved**: body = the server's one-line reply. FactRows (label → sample value): `Job` → `141 · Sharma ji · Swift`; `Estimate` → `₹1,500 · not added`; `Status` → `In progress`. Which rows appear depends on what the save carried (on `web-imran-jobs` the same card shows Customer / Finding / Work / Amount for a solo save).
- **S3 No job for the name**: yes/no question; "Yes" creates the job.
- **S4 Correction**: the amount correction reply; primary-tone chip is the only use of the `pDark*` holes.
- **S5 No mic / text only**: shown when the browser has no mic or the server has no speech key. MicOffNote line, then the Composer alone at full width, no hints row (Space would do nothing).
- **S6 Ready on a job page**: ContextChip between header and MicRow tells which job the sentence will go to.
- **S7 Undo done**: single primary OK.
- **S8 Duplicate guard**: yes/no, warning tone.
- **S9 Not understood**: error with two ways forward: Type (focus the composer) or Speak (listen again).
- **S10 Job locked**: neutral lock, single OK.
- **S11 Listening**: see ListeningBlock. Identical to the panel on screen 5.
- **S12 Several jobs fit**: nothing was saved; each row opens that job (the user then speaks again there). Rows: `{number} {customer} · {vehicle}` over the job's complaint.
- **S13 Amount not clear**: saved without an amount, warning tone, Undo / OK.
- **S14 Nothing heard**: danger tone with the mic-off icon, Type / Speak.
- **S15 "Sab theek hai"**: the manager's spoken bulk confirm; success tone with shield-check; Undo / OK.
- **S16 Heard, saving**: transcript echo + "Saving…" dots while the request runs.
- **S17 Which job?**: the sentence named no job; pick one of the recent jobs. Rows: `{number} {customer} · {vehicle}` over `{who}, {relative time}`. Picking one saves the pending update to it.
- **S18 Two amounts**: saved with the first amount, warning tone, Undo / OK.
- **S19 No network**: the recording is kept on the device; Retry resends it; Type switches to typing.
- **S20 Not built yet / no answer**: neutral, single OK.

## 4. Icons

All: `viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round"`. Paths are verbatim. Names are lucide names where the geometry matches; "(custom)" where the drawing is simplified from lucide.

| Name | Inner markup (verbatim) | Size / stroke-width / stroke colour combinations used |
|---|---|---|
| mic | `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>` | 20 / 2 / `#ffffff` (BrandMarkLg); 18 / 2 / `#ffffff` (BrandMark); 16 / 2 / `#ffffff` (PanelMark, Allow mic button, Speak PanelButton); 24 / 2 / `#ffffff` (MicButton); 28 / 1.75 / `#0c615a` (DialogIconChip) |
| check | `<path d="M20 6 9 17l-5-5"/>` | 16 / 2 / `#c6e77e` (hero sample chip); 18 / 2 / `#c6e77e` (ReplyIconChip success); 16 / 2.5 / `#ffffff` (stepper done dot); 16 / 2 / `#ffffff` (OK, Yes); 16 / 2 / `#141414` (Received) |
| triangle-alert | `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>` | 16 / 1.75 / `#c22f48` (OTP error line); 18 / 2 / `#f5cc6b` (ReplyIconChip warning) |
| user (custom) | `<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>` | 22 / 1.75 / `#141414` (ChoiceCard Alone) |
| store (custom) | `<path d="M3 9 4.5 4h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"/><path d="M5 13v8h14v-8"/><path d="M10 21v-5h4v5"/>` | 22 / 1.75 / `#141414` (ChoiceCard Start a team) |
| users (custom) | `<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4.13a4 4 0 0 1 0 7.75"/><path d="M22 21a7 7 0 0 0-4-6.3"/>` | 22 / 1.75 / `#141414` (ChoiceCard Join a team) |
| chevron-left | `<path d="m15 18-6-6 6-6"/>` | 16 / 2 / `#141414` (Back) |
| chevron-right | `<path d="m9 18 6-6-6-6"/>` | 16 / 2 / `#ffffff` (Start); 16 / 1.75 / `#a6a6a6` (JobChoiceRow) |
| list | `<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>` | 18 / 1.75 / `#ffffff` (NavPill Jobs, active); 16 / 2 / `#141414` (Export button) |
| chart-column | `<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>` | 18 / 1.75 / `#a6a6a6` (NavPill Hisaab); 16 / 2 / `#141414` (ghost Hisaab link) |
| message-circle | `<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>` | 18 / 1.75 / `#a6a6a6` (NavPill Ask) |
| shield-check | `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>` | 18 / 1.75 / `#a6a6a6` (NavPill My work); 18 / 2 / `#c6e77e` (S15 chip) |
| zap | `<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>` | 12 / 1.75 / `#a6a6a6` (AccountChip trade line) |
| volume-2 (custom) | `<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6M19.4 18.4a9 9 0 0 0 0-12.8"/>` | 14 / 1.75 / `#a6a6a6` (SilentHint) |
| send | `<path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.64l-19 6.5a.5.5 0 0 0-.03.94l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/>` | 18 / 1.75 / `#ffffff` (SendButton) |
| search | `<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>` | 16 / 1.75 / `#5c5c5c` (SearchField) |
| wallet | `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>` | 14 / 2 / `#3b5b00` (Badge Paid) |
| clock | `<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>` | 14 / 2 / `#8f5200` (Badge Pending) |
| keyboard | `<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>` | 16 / 2 / `#141414` (Type instead, dialog); 16 / 2 / `#ffffff` (Type PanelButton) |
| square (stop) | `<rect width="14" height="14" x="5" y="5" rx="2"/>` | 28 / 2 / `#ffffff` (StopButton), outline only |
| undo-2 | `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>` | 16 / 2 / `#ffffff` (Undo PanelButton); 18 / 2 / `#d4d4d4` (S7 chip) |
| x | `<path d="M18 6 6 18M6 6l12 12"/>` | 16 / 2 / `#ffffff` (No PanelButton) |
| plus | `<path d="M5 12h14M12 5v14"/>` | 18 / 2 / `#b9b7ff` (S3 chip) |
| pencil | `<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>` | 18 / 2 / `#87bbb7` (S4 chip) |
| mic-off | `<path d="M2 2l20 20"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><path d="M12 19v3"/>` | 16 / 1.75 / `#a6a6a6` (MicOffNote, S5); 18 / 2 / `#ff9aa8` (S14 chip) |
| hash | `<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>` | 14 / 1.75 / `#a6a6a6` (ContextChip) |
| circle-help | `<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>` | 18 / 2 / `#ff9aa8` (S9); 18 / 2 / `#b9b7ff` (S12, S17); 18 / 2 / `#d4d4d4` (S20) |
| lock | `<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>` | 18 / 2 / `#d4d4d4` (S10 chip) |
| wifi-off | `<path d="M12 20h.01M8.5 16.43a5 5 0 0 1 7 0M2 8.82a15 15 0 0 1 4.17-2.65M10.66 5c4.01-.36 8.14.9 11.34 3.76M16.85 11.25a10 10 0 0 1 2.22 1.68M5 13a10 10 0 0 1 5.24-2.76M2 2l20 20"/>` | 18 / 2 / `#ff9aa8` (S19 chip) |
| rotate-ccw | `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>` | 16 / 2 / `#ffffff` (Retry PanelButton) |

Stroke-width rule visible in the set: 2 inside buttons, badges, marks and reply chips; 1.75 for navigation, hints, inline status and field adornments; 2.5 only for the check in the stepper's done dot. If lucide-react is used, `mic`, `user`, `store`, `users` and `volume-2` must be drawn from the paths above, not the library glyphs (the artboard paths differ: mic has no base line, the user glyphs are simplified).

## 5. Strings

### 5.1 UI strings

| Key (proposed) | EN | HI | Where |
|---|---|---|---|
| `brand.name` | KaamKosh | KaamKosh | hero, TopNav |
| `auth.hero.title` (rich: part before `<i>`, `<i>` word, part after) | Say the work. It is *saved*. | काम बोलिए। *Save* हो जाएगा। | hero headline (`<i>` around "saved" / "Save") |
| `auth.hero.lede` | Manage work, remember work, prove work. For electricians, mechanics and the shops they work in. | काम संभालें, काम याद रखें, काम साबित करें। Electrician, mechanic और उनकी दुकानों के लिए। | hero |
| `auth.hero.step1` | Tap the mic | Mic दबाइए | hero list (numbers 1 to 5 are digits in both languages) |
| `auth.hero.step2` | Say one sentence | एक वाक्य बोलिए | hero list |
| `auth.hero.step3` | Tap to stop | रोकने के लिए tap | hero list |
| `auth.hero.step4` | Filed and saved | सही job में save | hero list |
| `auth.hero.step5` | One line back | एक लाइन जवाब | hero list |
| `reply.saved.title` | Saved | Save हो गया | hero sample card, S2 title |
| `login.title` | Log in | Login करें | login card `<h1>` and the submit button |
| `login.subtitle` | Use your mobile number and OTP. | अपना मोबाइल नंबर और OTP डालें। | login card |
| `login.mobile.label` | Mobile number | मोबाइल नंबर | field label |
| `login.mobile.change` | Change | बदलें | link in the label row |
| `login.mobile.prefix` | +91 | +91 | PrefixAddon |
| `login.otp.label` | OTP | OTP | fieldset legend |
| `login.otp.box` (aria-label, `{n}` = 1 to 4) | OTP {n} | OTP {n} | OtpBox |
| `login.otp.wrong` | Wrong OTP. Please try again. | OTP ग़लत है, फिर से डालें। | ErrorLine |
| `login.submit` | Log in | Login करें | primary button |
| `login.new_here` | New here? | नए हैं? | SwitchLine |
| `login.signup_link` | Sign up | Sign up करें | SwitchLine link; also `signup.title` |
| `signup.title` | Sign up | Sign up करें | sign-up card `<h1>` |
| `signup.step1.title` | Name and number | नाम और नंबर | stepper |
| `signup.step2.title` | Pretend OTP | नकली OTP | stepper |
| `signup.step2.note` (after the code and " · ") | no SMS sent | SMS नहीं जाता | stepper step 2 value: `{otp} · no SMS sent` |
| `signup.step3.title` | How you work | कैसे काम करते हैं | stepper |
| `signup.step3.hint` | Alone or in a team | अकेले या team में | stepper step 3 value |
| `signup.kind.question` | How do you work? | आप कैसे काम करते हैं? | heading |
| `signup.kind.alone.title` | Alone | अकेले | ChoiceCard |
| `signup.kind.alone.body` | Every sentence saves a finished job. | हर वाक्य एक पूरा job save करता है। | ChoiceCard |
| `signup.kind.start.title` | Start a team | Team शुरू करें | ChoiceCard |
| `signup.kind.start.body` | You become the manager and get a code. | आप manager बनेंगे, code मिलेगा। | ChoiceCard |
| `signup.kind.join.title` | Join a team | Team में जुड़ें | ChoiceCard |
| `signup.kind.join.body` | Type the code your manager gave you. | Manager का दिया code डालें। | ChoiceCard |
| `signup.team_code.label` | Team code | Team code | field label (same in HI) |
| `signup.team_code.placeholder` | ABC-123 | ABC-123 | input placeholder |
| `signup.team_code.help` | You join as a technician. | आप technician के रूप में जुड़ेंगे। | FieldHelp |
| `action.back` | Back | पीछे | sign-up |
| `signup.start` | Start | शुरू करें | sign-up primary |
| `nav.aria` (aria-label) | Main | मुख्य | `<nav>` |
| `nav.jobs` | Jobs | काम | NavPill, page `<h1>` |
| `nav.hisaab` | Hisaab | हिसाब | NavPill, ghost link in This month |
| `nav.ask` | Ask | पूछिए | NavPill |
| `nav.mywork` | My work | मेरा काम | NavPill (Imran screens) |
| `lang.aria` (aria-label) | Language | भाषा | LangToggle group |
| `lang.hi` / `lang.en` | हिं / EN | हिं / EN | toggle buttons (never translated) |
| `trade.electrician` | Electrician | इलेक्ट्रीशियन | AccountChip trade line |
| `jobs.empty.welcome` (`{name}`) | Welcome, {name} | स्वागत है, {name} | PageSubtitle, screen 3 |
| `jobs.empty.title` | No jobs yet | अभी कोई job नहीं | EmptyHero headline |
| `jobs.empty.lede` | Say one sentence after a job. It is saved at once as a finished job, under the customer, and you hear nothing back on a wide screen: the reply shows on the right. | Job के बाद एक वाक्य बोलिए। तुरंत ग्राहक के नाम पर पूरा job save होगा। बड़ी screen पर जवाब दाईं तरफ़ दिखेगा। | EmptyHero |
| `jobs.empty.hint1.title` / `.body` | Whose job / a name, and a place if two share it | किसका काम / नाम, और ज़रूरत हो तो जगह | HintTile 1 |
| `jobs.empty.hint2.title` / `.body` | What you did / in your own words | क्या किया / अपने शब्दों में | HintTile 2 |
| `jobs.empty.hint3.title` / `.body` | How much / and if it was paid | कितने पैसे / और पैसे मिले या बाक़ी | HintTile 3 |
| `jobs.finished.title` | Finished jobs | पूरे हुए job | Card title, screen 3 |
| `jobs.finished.empty` | Your jobs will be listed here, newest first. | आपके job यहाँ दिखेंगे, नए सबसे ऊपर। | DashedEmpty |
| `jobs.subtitle` (`{count}`, `{date}`) | {count} finished jobs · {date} | {count} पूरे job · {date} | PageSubtitle, screens 4, 5 |
| `action.export` | Export | Export | page header (same in HI) |
| `jobs.filter.all` | All | सब | FilterPill |
| `jobs.filter.pending` | Pending | बाक़ी | FilterPill; also Badge warning |
| `jobs.filter.week` | This week | इस हफ़्ते | FilterPill |
| `jobs.search` (hidden label and placeholder) | Search customer or work | ग्राहक या काम खोजें | SearchField |
| `jobs.col.time` | Time | समय | `<th>` |
| `jobs.col.customer` | Customer | ग्राहक | `<th>` |
| `jobs.col.work` | Work, as said | काम, जैसा बोला | `<th>` |
| `jobs.col.amount` | Amount | Amount | `<th>` (same in HI) |
| `jobs.col.payment` | Payment | पेमेंट | `<th>` |
| `day.today` / `day.yesterday` | Today / Yesterday | आज / कल | group row prefix |
| `jobs.no_customer` | No customer | बिना ग्राहक | muted cell text |
| `payment.paid` | Paid | मिले | Badge success |
| `payment.pending` | Pending | बाक़ी | Badge warning |
| `money.pending.title` | Pending money | पैसा बाक़ी | Card title |
| `money.pending.count` (`{n}`) | · {n} jobs | · {n} job | after the total |
| `money.received` | Received | मिल गए | row button |
| `month.title` | This month | इस महीने | Card title |
| `month.earned` | Earned | कमाई | StatPair label |
| `month.jobs` | Jobs | Job | StatPair label (note HI is "Job", not "काम") |
| `mic.why.title` | KaamKosh needs your mic | KaamKosh को आपका mic चाहिए | dialog `<h2>` |
| `mic.why.body` | So you can say your work instead of typing it. It listens only after you click the mic or press Space, and this panel always shows when it is listening. Your browser will ask next. | ताकि आप काम लिखने की जगह बोल सकें। ये सिर्फ़ mic दबाने या Space दबाने के बाद सुनता है, और सुनते समय panel में दिखता है। अब browser पूछेगा। | dialog body |
| `mic.why.type` | Type instead | लिखें | dialog secondary |
| `mic.why.allow` | Allow mic | Mic चालू करें | dialog primary |
| `voice.aria` (aria-label) | Voice | आवाज़ | panel `<section>` |
| `voice.title` | Speak or type | बोलिए या लिखिए | PanelHeader |
| `voice.silent` | Silent here | यहाँ आवाज़ बंद | SilentHint |
| `voice.silent.title` (title attr) | Replies are shown, not spoken, on a wide screen | बड़ी screen पर जवाब दिखते हैं, बोले नहीं जाते | SilentHint tooltip |
| `voice.speak` (aria-label and button) | Speak | बोलिए | MicButton aria-label; Speak PanelButton (S9, S14) |
| `voice.sentence` (hidden label) | Sentence | वाक्य | Composer |
| `voice.placeholder` | Say or type: whose job, what you did, how much | बोलिए या लिखिए: किसका काम, क्या किया, कितने पैसे | Composer input |
| `voice.send` (aria-label) | Send | भेजें | SendButton |
| `kbd.space` / `kbd.slash` / `kbd.undo` | Space / / / Ctrl Z | Space / / / Ctrl Z | Kbd caps (never translated) |
| `voice.hint.speak_stop` | speak / stop | बोलें / रोकें | KbdHint |
| `voice.hint.type` | type | लिखें | KbdHint |
| `voice.hint.undo` | undo | हटाएँ | KbdHint |
| `voice.listening` | Listening | सुन रहा है | ListeningBlock |
| `voice.listening.cap` (`{left}`, `{cap}` = 25) | {left} s left · stops by itself at {cap} s | {left} सेकंड बाकी · {cap} पर अपने-आप रुकेगा | ListeningBlock |
| `voice.stop.before` / `voice.stop.after` | Click or press / to stop | Click करें या / दबाकर रोकें | around the `Space` Kbd |
| `voice.heard` | Heard | सुना | HeardCard label |
| `voice.saving` | Saving… | Save हो रहा है… | SavingLine |
| `voice.no_mic` | Mic won’t work here, please type. | Mic यहाँ नहीं चलेगा, लिखिए। | MicOffNote (S5) |
| `voice.context.no_name` | · no name needed | · नाम ज़रूरी नहीं | ContextChip tail (S6) |
| `voice.context.job` (`{number}`, `{customer}`, `{vehicle}`) | Job {number} · {customer} · {vehicle} | Job {number} · {customer} · {vehicle} | ContextChip (same in HI) |
| `reply.fact.job` | Job | Job | FactRow label |
| `reply.fact.estimate` | Estimate | खर्चा | FactRow label |
| `reply.fact.status` | Status | Status | FactRow label (same in HI) |
| `reply.fact.not_added` | not added | नहीं जुड़ा | FactRow value tail: `₹1,500 · not added` |
| `status.in_progress` | In progress | काम चालू | FactRow value |
| `action.undo` | Undo | हटाएँ | PanelButton |
| `action.ok` | OK | OK | PanelButton (same in HI) |
| `action.no` / `action.yes` | No / Yes | नहीं / हाँ | PanelButtons (S3, S8) |
| `action.type` | Type | लिखें | PanelButton (S9, S14, S19) |
| `action.retry` | Retry | फिर भेजें | PanelButton (S19) |
| `reply.new_job.title` | New job? | नया job? | S3 title |
| `reply.corrected.title` | Amount changed | Amount बदला | S4 title |
| `reply.removed.title` | Removed | हटा दिया | S7 title |
| `reply.duplicate.title` | Already open | पहले से खुला | S8 title |
| `reply.not_understood.title` | Didn’t understand | समझ नहीं आया | S9 title |
| `reply.not_understood.body` | Didn’t understand, please say again. | समझ नहीं आया, दोबारा बोलिए। | S9 body |
| `reply.locked.title` | Job closed | Job बंद | S10 title |
| `reply.locked.body` | This job is closed. Ask the manager. | ये job बंद है, manager से कहिए। | S10 body |
| `reply.matches.title` (`{n}`) | {n} jobs found | {n} job मिले | S12 title |
| `reply.matches.body` (`{n}`) | {n} jobs found. Open the job and speak. | {n} job मिले। Job खोलकर बोलिए। | S12 body |
| `reply.no_amount.title` | Saved, no amount | Save, amount नहीं | S13 title |
| `reply.no_amount.body` | Saved. Amount not clear, please say it again. | Save हो गया। Amount समझ नहीं आया, दोबारा बोलिए। | S13 body |
| `reply.no_sound.title` | No sound | आवाज़ नहीं आई | S14 title |
| `reply.no_sound.body` | No sound came. Bring the mic closer and speak. | आवाज़ नहीं आई, mic पास लाकर बोलिए। | S14 body |
| `reply.confirmed.title` | Confirmed | Confirm हो गए | S15 title |
| `reply.confirmed.body` (`{n}`) | {n} jobs confirmed. | {n} job confirm हो गए। | S15 body |
| `reply.which_job.title` | Which job? | कौन सा job? | S17 title |
| `reply.which_job.body` | Pick the job for this update. | इस update के लिए job चुनिए। | S17 body |
| `reply.two_amounts.title` | Kept the first | पहला रखा | S18 title |
| `reply.no_network.title` | No network | Network नहीं है | S19 title |
| `reply.no_network.body` | No network. Your recording is kept. | Network नहीं है। Recording रखी है। | S19 body |
| `reply.not_yet.title` | Not yet | अभी नहीं | S20 title |
| `reply.not_yet.body` | This doesn’t work yet. | ये अभी नहीं आता। | S20 body |
| `choice.by_you` | you | आप | JobChoiceRow line 2 (S17): `you, 2 min ago` |
| `time.min_ago` (`{n}`) | {n} min ago | {n} मिनट पहले | JobChoiceRow line 2 |
| `time.hr_ago` (`{n}`) | {n} hr ago | {n} घंटा पहले | JobChoiceRow line 2 |

Reply titles and bodies marked with a state number are drawn as fixed copy, but in the live app most reply text arrives from the server as a two-language line (`reply` / card `title` / `line`). Use the keys above only where the client words the message itself (no sound, no network, mic not available, not understood when the request failed locally); otherwise show the server's line in the current language. Apostrophes are typographic (’), the ellipsis is one character (…), quotes are “ ”.

Board-only documentation strings (do not ship): "Voice panel: every state" / "Voice panel: हर हालत"; lede "On a wide screen the voice lives in the right column, always open, beside the data it changes. Space starts and stops, / types, Ctrl Z undoes. Replies are shown, not spoken." / "बड़ी screen पर voice दाईं तरफ़ हमेशा खुला रहता है, उसी data के पास जिसे वो बदलता है। Space से शुरू और बंद, / से लिखें, Ctrl Z से हटाएँ। जवाब दिखते हैं, बोले नहीं जाते।"; and the 20 state labels listed in 3.5 (identical in both languages).

### 5.2 Sample data (comes from the API or from user input; not strings)

| What | EN artboard | HI artboard | Where |
|---|---|---|---|
| Hero sample reply | Sharma ji: naya MCB lagaya, ₹450 received. Saved. | Sharma ji: नया MCB लगाया, 450 रुपये मिले। Save हो गया। | hero card (static marketing copy: may be kept as a string `auth.hero.sample`) |
| Phone typed | 90000 00001 | same | login |
| OTP typed | 1, 1, 2, 1 | same | login (wrong: Imran's OTP is 1111) |
| Sign-up step 1 value | Ravi · 91234 56789 | same | stepper |
| Sign-up step 2 value | 4827 · no SMS sent | 4827 · SMS नहीं जाता | stepper |
| Team code typed | MSC-482 | same | sign-up |
| User (screen 3) | R / Ravi / Electrician | R / Ravi / इलेक्ट्रीशियन | AccountChip |
| User (screens 4, 5) | I / Imran / Electrician | I / Imran / इलेक्ट्रीशियन | AccountChip |
| Jobs subtitle | 94 finished jobs · Sat, Nov 28 | 94 पूरे job · शनि, 28 नवंबर | page header |
| Filter counts | 94, 2, 9 | same | FilterPills |
| Day groups | Today · Sat, Nov 28 / Yesterday · Fri, Nov 27 / Wed, Nov 25 / Tue, Nov 24 | आज · शनि, 28 नवंबर / कल · शुक्र, 27 नवंबर / बुध, 25 नवंबर / मंगल, 24 नवंबर | table |
| Rows (time, customer, work, amount, payment) | 11:40, Sharma ji · Sector 12, naya MCB lagaya, ₹450, Paid | 11:40, Sharma ji · Sector 12, नया MCB लगाया, ₹450, मिले | table |
| | 09:15, Gupta ji, tubelight lagayi, ₹400, Paid | ..., tubelight लगायी, ₹400, मिले | |
| | 17:30, Khanna ji, geyser ka thermostat badla, ₹650, Pending | ..., geyser का thermostat बदला, ₹650, बाक़ी | |
| | 12:05, Bansal ji, poore ghar ki wiring check ki, ₹1,200, Paid | ..., पूरे घर की wiring check की, ₹1,200, मिले | |
| | 16:10, Mehra ji, inverter ka connection theek kiya, ₹800, Pending | ..., inverter का connection ठीक किया, ₹800, बाक़ी | |
| | 10:45, (No customer), fan regulator badla, ₹200, Paid | ..., (बिना ग्राहक), fan regulator बदला, ₹200, मिले | |
| | 15:20, Bansal ji, kitchen ka socket badla, ₹350, Paid | ..., kitchen का socket बदला, ₹350, मिले | |
| Pending money | ₹1,450 · 2 jobs; Khanna ji · ₹650 / Nov 27 · geyser ka thermostat badla; Mehra ji · ₹800 / Nov 25 · inverter ka connection theek kiya | ₹1,450 · 2 job; Khanna ji · ₹650 / 27 नवंबर · geyser का thermostat बदला; Mehra ji · ₹800 / 25 नवंबर · inverter का connection ठीक किया | side card |
| This month | Earned ₹14,250; Jobs 21 | कमाई ₹14,250; Job 21 | side card |
| Listening | 0:18; 18 s left; 72% | same numbers | panel |
| S2 reply | Sharma ji, Swift: aage ke brake pad ghis gaye hain, naye lagane padenge, estimate ₹1,500. Saved. | Sharma ji, Swift: आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, खर्चा 1500 रुपये। Save हो गया। | S2 body |
| S2 facts | 141 · Sharma ji · Swift; ₹1,500 · not added; In progress | 141 · Sharma ji · Swift; ₹1,500 · नहीं जुड़ा; काम चालू | S2 FactRows |
| S3 reply | No open job for Verma ji. Make a new job? | इस नाम का खुला job नहीं मिला। नया job बनाऊँ? | S3 body (EN names the customer, HI does not) |
| S4 reply | Sharma ji, Swift: amount changed from ₹1,500 to ₹1,200. | Sharma ji, Swift: amount 1500 से 1200 कर दिया। | S4 body |
| S6 context | Job 141 · Sharma ji · Swift | same | ContextChip |
| S7 reply | Sharma ji: update removed. | Sharma ji: update हटा दिया। | S7 body |
| S8 reply | Sharma ji’s Swift already has an open job. Add to it? | Sharma ji की Swift का job पहले से खुला है। उसी में जोड़ूँ? | S8 body |
| S12 rows | 140 Sharma ji · WagonR / AC thanda nahi kar raha; 141 Sharma ji · Swift / Brake se awaaz aa rahi hai | 140 Sharma ji · WagonR / AC ठंडा नहीं कर रहा; 141 Sharma ji · Swift / Brake से आवाज़ आ रही है | S12 ChoiceList |
| S15 reply | 2 jobs confirmed. | 2 job confirm हो गए। | S15 body |
| S16 transcript | “Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.” | “Sharma ji की Swift, आगे के brake pad घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।” | HeardCard |
| S17 rows | 141 Sharma ji · Swift / you, 2 min ago; 136 Patel ji · Innova / you, 40 min ago; 139 Khan sahab · Splendor / Deepak, 1 hr ago | ... / आप, 2 मिनट पहले; ... / आप, 40 मिनट पहले; ... / Deepak, 1 घंटा पहले | S17 ChoiceList |
| S18 reply | Heard two amounts, kept ₹500. | दो amount सुने, 500 रखा। | S18 body |

## 6. Data shown

Formats common to all screens

- Rupees: `₹` + Indian/Western grouping with comma and no decimals as drawn (`₹450`, `₹1,200`, `₹14,250`, `₹1,500`); numerals are Latin digits in both languages. Table amounts use `font-variant-numeric: tabular-nums`. Hindi *reply sentences* (server text) write amounts as words/plain numbers ("450 रुपये", "1500 से 1200"); the client-built parts (table, fact rows, cards) keep `₹1,500` in Hindi too.
- Separator between facts is ` · ` (space, U+00B7, space).
- Dates: EN `Sat, Nov 28` (weekday short, month short, day); HI `शनि, 28 नवंबर` (weekday short, day, month long). Short date without weekday: EN `Nov 27`, HI `27 नवंबर`. Weekday shorts drawn in HI: शनि, शुक्र, बुध, मंगल.
- Clock times: 24-hour `HH:mm` (`11:40`, `09:15`, `17:30`), same in both languages.
- Relative times (S17): `{n} min ago` / `{n} मिनट पहले`, `{n} hr ago` / `{n} घंटा पहले`.
- Counts: EN pluralises "jobs"; HI uses the unchanged loan word "job" (`2 job`, `94 पूरे job`).
- Phone: `+91` prefix shown apart, number grouped `90000 00001` (5 + 5).
- Job reference: `{number} · {customer} · {vehicle}` in fact rows and the context chip (`Job 141 · Sharma ji · Swift`), `{number} {customer} · {vehicle}` (no dot after the number) in JobChoiceRows.

Screen 1, Login

| Value | Domain meaning |
|---|---|
| mobile number | what the user typed (10 digits, shown 5 + 5) |
| 4 OTP digits | what the user typed; the OTP is 4 digits |
| error line | result of `POST /api/login` with a wrong OTP (`bad_login`) |

Screen 2, Sign-up

| Value | Domain meaning |
|---|---|
| step 1 value `Ravi · 91234 56789` | the name and mobile entered in step 1 |
| step 2 value `4827 · no SMS sent` | the pretend OTP the server issued for this sign-up (shown openly because no SMS is sent) |
| selected kind | one of alone (solo shop), start a team (becomes manager, gets a team code), join a team (technician, needs a code) |
| team code | `ABC-123` shaped code (3 letters, hyphen, 3 digits as the placeholder suggests) of an existing team; only shown for "Join a team" |

Screen 3, Empty Jobs

| Value | Domain meaning |
|---|---|
| avatar letter, name, trade line | `me.user.name` first letter, name, and the user's trade/role label ("Electrician" with the zap icon) |
| `Welcome, Ravi` | first name of the signed-in user |
| nav items | the sections this user has (Jobs, Hisaab, Ask) |
| empty states | shown when the user's job list is empty: hero + empty "Finished jobs" card; the side column holds only the voice panel |

Screens 4 and 5, Imran's Jobs (backdrop of the dialog and the listening panel)

| Value | Domain meaning / format |
|---|---|
| `94 finished jobs · Sat, Nov 28` | total count of the user's finished jobs · today's date |
| filter counts 94 / 2 / 9 | all jobs / jobs with payment pending / jobs this week |
| table groups | jobs grouped by calendar day of the job time, newest day first; group label `Today · {date}`, `Yesterday · {date}`, then just `{date}`; rows inside a day newest first |
| Time | job time, `HH:mm` |
| Customer | `{customer}` or `{customer} · {place}` when a place is known (`Sharma ji · Sector 12`); links to the customer page when present; "No customer" muted when the job has none |
| Work, as said | the job's work line in the words spoken (romanised Hindi in EN, Devanagari mixed with Latin loan words in HI: the API's two-language line) |
| Amount | job total, right-aligned |
| Payment | `received` → success Badge "Paid" (wallet); `pending` → warning Badge "Pending" (clock) |
| Pending money | sum of pending amounts `₹1,450` and count `· 2 jobs`; one row per pending job: `{customer} · {amount}` over `{short date} · {work}` (ellipsised), newest first, with a "Received" button |
| This month | Earned = money earned this month; Jobs = number of jobs this month |
| Listening (screen 5) | timer `0:18` = seconds left as `m:ss`; cap line repeats it as `18 s left`; progress fill = seconds left / 25 (`72%` at 18 s); level bars = recent input levels, newest at the right, unlit `#3a3a3a` 6px bars for slots not yet filled |

Screen 6, VoicePanel states

| State | Dynamic values |
|---|---|
| S2 Saved | reply line (server); fact rows: job number · customer · vehicle; estimate amount and whether it was added to the total ("not added" = an estimate does not count toward the job total); status set by the save |
| S3, S8 | reply line naming the customer / vehicle (server); yes/no choice |
| S4 | reply line with old and new amount (server) |
| S6 | the job in context (number, customer, vehicle) when the panel sits on a job page |
| S7 | reply line: whose update was removed |
| S12 | count of matching jobs; per row: job number, customer, vehicle, complaint line |
| S15 | count of jobs confirmed |
| S16 | transcript of what was heard, in curly quotes |
| S17 | per row: job number, customer, vehicle; author of the last update ("you" for the signed-in user, otherwise the technician's name) and its relative time; ordered most recent first |
| S18 | reply line with the amount kept |
| S9, S10, S13, S14, S19, S20 | fixed messages (no data) |

## 7. Interactions and states

Prototype navigation (hrefs)

| Screen | Control | Target in the prototype | Intended behaviour in the app |
|---|---|---|---|
| Login | "Change" link (`href="#"`) | none | make the mobile number editable again and clear / hide the OTP step |
| Login | "Log in" button | `web-imran-jobs` | verify number + OTP; on success go to `/jobs` (or the page the user came for); on a wrong OTP show the error state drawn here (red boxes + ErrorLine), keep the number |
| Login | "Sign up" link | `web-signup` | go to `/signup` |
| Sign-up | "Back" | `web-login` | go back (to the previous step; from step 1 to `/login`). The prototype only has login to go to |
| Sign-up | "Start" | `web-empty` | create the account (alone / start team / join with the code) and land on `/jobs`, which is empty |
| Sign-up | ChoiceCards | native radios, `name="kind"` | single choice; the whole card is the `<label>`; selecting "Join a team" reveals the Team code field (drawn only in that state) |
| Empty | MicButton (`aria-label="Speak"`) | `web-mic-permission` | first mic use: open the mic-permission dialog before the browser prompt |
| Empty | NavPills, AccountChip, LangToggle | `<button>`s without targets | same as on the other shell screens |
| Mic permission | "Type instead" | `web-imran-jobs` | close the dialog, do not ask the browser, focus the Composer |
| Mic permission | "Allow mic" | `web-listening` | close the dialog, call the browser's mic prompt; on grant start listening |
| Mic permission / Listening | NavPills Jobs / Hisaab / Ask | `web-imran-jobs` / `web-imran-hisaab` / `web-imran-ask` | section navigation; "My work" is a `<button>` with no target in these artboards |
| Mic permission / Listening | AccountChip | `web-imran-menu` (the HI artboards link to the EN file `en-web-imran-menu`: a prototype slip) | open the account menu |
| Mic permission / Listening | customer cell "Sharma ji · Sector 12" | `web-imran-customer` | open the customer page |
| Mic permission / Listening | ghost "Hisaab" in This month | `web-imran-hisaab` | go to Hisaab |
| Mic permission (under the scrim) | MicButton | `web-listening` | start listening |
| Listening | StopButton | `web-imran-jobs` (the "just saved" state) | stop recording and send; panel goes to S16 then a reply |
| Voice-states board | none | no links | |

Toggles and ARIA

- LangToggle: `role="group"` + `aria-label`, two buttons with `aria-pressed`; exactly one is `true`. EN artboards: EN pressed; HI artboards: हिं pressed. It is present in the app shell only, not on the login / sign-up pages.
- Dialog: `role="dialog" aria-modal="true" aria-labelledby="mp-t"` (the `<h2 id="mp-t">`).
- VoicePanel: `<section aria-label="Voice">`. MicButton `aria-label="Speak"`, SendButton `aria-label="Send"`, hidden `<label>` text "Sentence" for the input, hidden label for search.
- OTP boxes: `aria-label="OTP 1"` ... `"OTP 4"`, `type="tel"`.
- All icons `aria-hidden="true"`.

Keyboard (from the hints and the board lede)

- `Space`: start listening / stop listening ("Space starts and stops"). Must not fire while focus is in a text input.
- `/`: focus the Composer ("/ types").
- `Ctrl Z`: undo the last save (same as the Undo button and saying "hata do").
- The hints row is hidden while listening, while saving and when there is no mic.

Form behaviour drawn

- Login: one card holds the number and the OTP together. The drawn state is after a failed verify: all four boxes get the `#d4354f` border and the ErrorLine appears under them; the submit button stays enabled.
- Sign-up step 3: Team code field has label, input, help line; no error state drawn (wrong team code is not drawn).
- Composer: single-line `<input type="text">`; Send button always drawn in the same style.

Hover / focus / placeholder rules (helmet)

- `a{color:#0c615a}` and `a:hover{color:#0a4f49}`: apply only to anchors without an inline colour (the "Change" and "Sign up" links already set `#0c615a` inline, so only the hover darkening applies; anchors styled as buttons / pills set their own colour inline and keep it on hover because inline wins).
- Placeholders: `#707070` on light inputs, `#a6a6a6` on the dark Composer (`.dk`).
- No other hover, focus-visible, active or disabled styles exist in these artboards.

Multi-state elements drawn across these artboards

| Element | States drawn |
|---|---|
| VoicePanel | 20 states (3.5): S1 ready, S6 ready on a job, S11 listening, S16 heard/saving, S5 text-only, and 15 reply variants |
| VoicePanel outer shadow | normal `shadow-md`; listening adds the ring `0 0 0 4px #0f766e55` in front |
| Mic control | MicButton 52 (rest) → StopButton 72 with 8px halo (listening); absent in S5 and S16 |
| ReplyIconChip | 6 tones |
| ReplyCard footer | Undo + OK; No + Yes; Type + Speak; Type + Retry; OK alone; ChoiceList of 2 or 3 rows |
| NavPill | active, inactive |
| LangToggle button | pressed, not pressed |
| FilterPill + CountChip | active, inactive |
| Badge (light) | success, warning |
| Stepper dot | done, current |
| ChoiceCard | unselected, selected |
| OtpBox | error only |
| Page under dialog | scrim `rgba(16,16,16,0.55)` over everything, including the header |

Suggested mapping of the panel states to the existing voice loop (`frontend/src/speech/voiceReducer.js` phases and `api/types.js` cards), for the implementer to confirm: S1/S6 = `idle` (S6 when `context.jobId` is set); dialog = `permission`; S11 = `listening`; S16 = `thinking` with `heard`; S5 = input mode `text` (no mic / mode.speech `none` / mic blocked); S2, S4, S13, S18 = `SavedCard` (plain, `old_amount` set, `note` set); S3, S8 = `QuestionCard` form `yes_no`; S17 = `QuestionCard` form `jobs`; S12 = `AnswerCard` about `matches`; S7, S15 = `DoneCard`; S9, S10, S20 = `ErrorCard` / `intent: "unknown" | "ignored"`; S14 = local error `not_heard`; S19 = local error `network`.

## 8. EN vs HI

`skeleton-diff` results:

| Artboard | Result |
|---|---|
| web-login | identical skeleton: text only |
| web-signup | identical skeleton: text only |
| web-voice-states | identical skeleton: text only |
| web-empty | only the two LangToggle buttons swap their styles (pressed ↔ not pressed) |
| web-mic-permission | same: only the LangToggle buttons swap |
| web-listening | same: only the LangToggle buttons swap |

No font-size, width or layout property differs between the languages. Consequences of longer Hindi text are left to wrapping: the HI listening frame is 6px taller (1011 vs 1005) and the HI states board 19px shorter (2352 vs 2371). Other non-style differences: hrefs point at the `hi-` files (except the account menu link, which points at `en-web-imran-menu` in both), and the order of the `options` array in the `primary` prop differs (irrelevant). Hindi copy is deliberately mixed-script (Login करें, Sign up करें, Mic दबाइए, Save हो गया, Team में जुड़ें, job, amount, update, manager): keep it exactly. Strings left in English in the HI artboards: KaamKosh, OTP, Team code, Export, Amount (table header), Job / Status (fact labels), OK, EN / हिं, Space, Ctrl Z, the `ABC-123` placeholder, the board's state labels. Spelling note: the listening cap line uses `बाकी` (no nukta) while the filter and badge use `बाक़ी`: copy as drawn.

## 9. Responsive notes

All five app artboards are fluid; widths below come from the CSS (flex bases + padding), not from a rendering.

Auth page (login, sign-up)
- Root `display: flex; flex-wrap: wrap`. Hero `flex: 1 1 520px` with `margin: 12px` (544px of main-axis space). Form pane `flex: 1 1 440px` (login) / `1 1 560px` (sign-up). Both grow equally to share the free space.
- At 1440: login → hero 748px, form pane 668px; sign-up → hero 688px, form pane 728px. The card is centred in the pane and capped at `max-width: 480px` (login) / `640px` (sign-up).
- The two panes sit side by side while the viewport is at least 984px (login: 520 + 24 + 440) or 1104px (sign-up: 520 + 24 + 560). Narrower than that the form pane wraps under the hero and each takes the full width. Between 1024 (the app's current wide breakpoint, `useIsWide`: `min-width: 1024px`) and 1104 the sign-up page is therefore stacked.
- Hero: `max-width: 520px` on the lede, `max-width: 440px` on the sample reply card, which is pushed to the bottom by `margin-top: auto`.
- Sign-up ChoiceCards: `flex: 1 1 200px` with 16px padding and a border and no `box-sizing` (outer basis 234 to 236px). Inside the 576px content width of the 640px card only two fit per line: the cards lay out **2 + 1** (Alone and Start a team on the first line at about 283px each, Join a team alone on the second line at full width). All three fit on one line only if the content width reaches about 724px, which the 640px cap never allows.
- Stepper `<ol>`: `flex-wrap: wrap; gap: 16px 24px`, items at their natural width (by estimate about 520px in total, so three fit on one line in the 576px width; they wrap to more lines when narrower).
- OTP row: four fixed 56px boxes with 10px gaps (254px), does not shrink.

App shell (empty, mic-permission, listening)
- Header: `flex-wrap: wrap` with `gap: 12px 20px`, `min-height: 64px`, `padding: 8px 20px`; the nav has `flex: 1` and wraps its pills (`gap: 4px`); when the row is too narrow the right cluster drops to a second line and the header grows taller.
- Sheet: `margin: 0 12px 12px; padding: 24px` → inner width = viewport - 72 (1368 at 1440).
- PageHeader: title block `flex: 1; min-width: 240px`; actions wrap under it when short of space.
- TwoColumn: ContentColumn `flex: 999 1 560px`, SideColumn `flex: 1 1 352px`, `gap: 16px`. While they share a line the side column stays at about 352px (it gets 1/1000 of the free space) and the content takes the rest (about 1000px at 1440). They stay side by side down to a viewport of 1000px (560 + 16 + 352 + 72); below that the side column (voice panel first) wraps under the content at full width. `align-items: flex-start`: the columns are not stretched to equal height, and the voice panel is not sticky (it scrolls away with the page).
- Table: frame `overflow-x: auto`, table `min-width: 720px`: the table scrolls sideways inside its frame when the content column is narrower than 720px.
- Toolbar: pills and search wrap (`flex-wrap: wrap; justify-content: space-between`); SearchField `min-width: 220px`.
- EmptyHero: lede `max-width: 560px`; HintTiles `flex: 1 1 160px` wrap (three across at 1440, about 295px each).
- Dialog: `width: min(480px, calc(100% - 32px))`, centred with auto margins, 180px from the top.
- VoicePanel: fills its column; KbdHints wrap (`flex-wrap: wrap; gap: 12px`); the Composer shrinks (`flex: 1; min-width: 0`) next to the fixed 52px MicButton; LevelBars are a fixed 193px wide, centred.

States board: fixed `width: 1600px`, four equal columns of 358px (`(1600 - 96 - 72) / 4`): this is the reference width for the panel and close to the 352px it gets in the app.

Mobile / tablet: nothing in these web artboards describes a breakpoint to the phone layout. The request says the mobile design serves phones and tablets and the web design desktops; the existing code switches at 1024px. See Open questions.

## 10. Open questions

1. **Login flow on the web.** The artboard shows number and OTP on one card, already in the error state. Not drawn: the first state (number only? OTP boxes empty?), when the OTP fieldset appears, what "Change" does exactly, a resend action, the OTP boxes' normal border, focus and disabled styles, and loading. Proposed: number first, then reveal the OTP row on the same card; "Change" returns to editing the number.
2. **No language toggle on login / sign-up.** The LangToggle exists only in the app shell. How does a signed-out web user pick Hindi (the phone flow has a language page)? Not drawn.
3. **Sign-up steps 1 and 2 on the web are not drawn**, only step 3 with steps 1 and 2 as "done". The stepper's upcoming-step style is not drawn. Assumption: one `/signup` page, the card body changes per step; steps 1 and 2 must be derived from the phone artboards (`signup-name`, `signup-otp`) restyled into this card.
4. **Persona slip between sign-up and empty.** On the sign-up artboard Ravi is joining a team ("You join as a technician", code MSC-482); the next artboard shows Ravi as a solo "Electrician" with "Finished jobs" and Jobs / Hisaab / Ask in the nav. The empty state for a technician who joined a team (job cards) and for a new manager is not drawn.
5. **Nav items per role.** Ravi has Jobs, Hisaab, Ask; Imran has Jobs, Hisaab, Ask, My work. "My work" has no prototype target here. Which sections a solo user gets must come from the session (`features`), not from these artboards.
6. **Trade line in the AccountChip** ("Electrician" + zap icon): where the trade comes from (the API `me` has role and shop name, no trade) and what icon other trades / roles use is not defined here.
7. **Scrim and dialog positioning.** Drawn as `position: absolute` inside the page root (`top: 180px`). For a scrolling page this should be `position: fixed` with the same offsets; confirm. Focus trap, Escape and click-outside behaviour are not specified (proposed: Escape = "Type instead").
8. **Stop button has no accessible name** in the artboard (the Speak button has `aria-label`). Add `aria-label` "Stop" / "रोकें" (string not in the design).
9. **Level bars.** 28 bars are drawn (22 lit, 6 unlit); the current code keeps 38 levels. Use 28 on the web. Bar height range drawn is 6 to 36px in a 40px row; the mapping from input level to height and the animation are not specified.
10. **Timer semantics.** `0:18` together with "18 s left" and a 72% fill means the big timer counts *down* and the track shows the remaining share. Confirm (a count-up timer would read 0:07).
11. **Saving state (S16).** The three dots are static in three teal tones; whether they animate is not specified. The Composer and hints are hidden while saving: confirm that typing is blocked until the reply.
12. **Reply lifetime.** When does a ReplyCard go away (OK, next sentence, timeout)? The board always shows the MicRow under the reply, so a new sentence can be said without dismissing. "OK" presumably dismisses. Not specified.
13. **Fact rows of a Saved reply** differ by context (shop: Job / Estimate / Status; solo on `web-imran-jobs`: Customer / Finding / Work / Amount). The full rule (which rows, order, label set, HI labels for the solo set) must be reconciled with the `web-imran-jobs` spec.
14. **Server text vs client text.** Many reply titles ("Amount changed", "Kept the first", "Already open", "Saved, no amount", "Removed", "Confirmed", "Job closed", "Not yet") are short titles that the current API does not obviously send for every case (it sends `reply`, and a `title` only for some cards). Either the client derives the title from the card kind / intent, or the API must supply it.
15. **Text-only state (S5)** covers "no mic here" and "no speech key". Is the same layout used when the user denied the browser prompt (mic blocked)? Not drawn separately; assumed yes.
16. **"No network: recording kept" (S19).** Retry implies the client keeps the audio blob and resends it; for a typed sentence the equivalent is not drawn.
17. **Undo wording.** "Ctrl Z" is drawn for every platform (no ⌘ variant for macOS). Undo by `Ctrl Z` while the Composer has text would clash with the browser's own text undo: precedence not defined.
18. **Space shortcut scope.** Must be ignored while typing in any input; behaviour when a button has focus (Space activates the button natively) is not defined.
19. **Hover / focus / pressed / disabled styles are absent** for every control except link hover. Tessera's `primary-hover` / `primary-pressed` / `focus` are violet; teal equivalents are not defined by the artboard script. Proposed: derive with the same `mix` (for example hover = mix(K, 0.08), pressed = mix(K, 0.18) = `primaryText`, focus ring 2px `primary` offset 2px) and get it approved.
20. **Export button icon** is the `list` glyph (same as the Jobs nav icon), not a download icon. Copy as drawn or confirm.
21. **Table row height.** Rows are `height: 36px` with `6px` vertical padding, not Tessera's `table-row` 48px. Copy as drawn.
22. **Empty page header actions** is an empty `<div>` (no Export when there are no jobs). The Pending money and This month cards are also absent on the empty screen: confirm they appear only once there is data.
23. **Breakpoint between the web and the phone/tablet design.** The request sends tablets to the mobile design; the web CSS itself keeps two columns down to 1000px and never references a breakpoint. The cut-off (current code: 1024px) and whether it keys on width or on device type need a decision.
24. **HI account-menu link** points to the English file in both HI artboards (prototype slip, no design meaning).
25. **Sample-data inconsistencies** (no action, for awareness): the EN S3 line names "Verma ji" while the HI line says "इस नाम का" (no name); the hero sample says "₹450 received" (EN) vs "450 रुपये मिले" (HI). Both are server-worded lines.
26. **Dark-theme tokens on a light page.** Reply chips use Tessera's dark status values inside the dark panel while the page uses light values. If tokens are implemented as CSS variables with a theme switch, the panel needs its own scope (for example a `data-theme="dark"` island) or dedicated variables.
