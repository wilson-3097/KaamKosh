# Design spec: mobile-start (login, otp, signup-name, signup-otp, signup-kind, empty-jobs)

Source: `<repo>/canvas/{en,hi}-{login,otp,signup-name,signup-otp,signup-kind,empty-jobs}.dc.html`,
read in full with `artboard.mjs pretty`, checked against `texts`, `skeleton-diff`, `links`, `canvas.json`, `ds/tessera/tokens.json` and `Main.dc.html`.

All style strings below are verbatim from the artboards with the `{{holes}}` resolved to the teal default (`primary` prop default `#0f766e`).
Where a literal came from a hole, the hole name is given in brackets, e.g. `#ecf4f3` [primarySoft].

Conventions used in this document:

- "T:" names the Tessera token whose light value equals the literal (from `canvas/ds/tessera/tokens.json`). "T: none" means no token has that value.
- Line heights not written in a style string are the browser default (`normal`).
- Every artboard root sets `font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif` and `color: #141414`; children inherit unless stated.
- Fonts loaded by every artboard (`<helmet>`): `https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap`. Only weights 400, 500, 600 exist: never use 700.

## 0. Colour holes (same script in every artboard)

The artboard script only does colour maths (no behaviour). From `primary = #0f766e`:

| Hole | Formula | Teal value | Used in these six artboards | Tessera counterpart |
|---|---|---|---|---|
| `primary` | as given | `#0f766e` | brand mark fill, primary button fill + border, step bar (done), selected kind card border, radio ring, mic button fill | `primary` (Tessera value is violet `#7d52f4`; the app ships teal) |
| `primarySoft` | mix white 0.92 | `#ecf4f3` | avatar fill, pretend-OTP card fill, selected kind card fill | `primary-soft` (violet `#f5f2ff` in Tessera) |
| `primaryLine` | mix white 0.75 | `#c3dddb` | pretend-OTP card border | none |
| `primaryText` | mix black 0.18 | `#0c615a` | "Sign up" link colour, empty-state mic icon stroke; also the literal in `a{color:#0c615a}` | `primary-text` (violet `#6638e0` in Tessera) |
| `primaryMist` | mix white 0.95 | `#f3f8f8` | empty-state panel fill | none (closest idea: `tint-mist`) |
| `primaryShadow` | string | `inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)` | primary button, mic button | `shadow-primary` (teal recolour; note both outer layers use the primary rgb `15,118,110`) |
| `primaryMid`, `primaryLight`, `primaryPale`, `primaryTint`, `pDarkSoft`, `pDarkLine`, `pDarkText` | defined | not used in these six artboards | | |

Other literals and their tokens (used throughout):

| Literal | Tessera token |
|---|---|
| `#101010` | `shell` |
| `#ffffff` | `surface` / `on-shell` / `on-primary` |
| `#141414` | `ink` |
| `#5c5c5c` | `ink-muted` |
| `#707070` | `ink-subtle` (placeholder colour) |
| `#a6a6a6` | `on-shell-muted` |
| `#ebebeb` | `line` |
| `#8f8f8f` | `line-strong` |
| `#dbdbdb` | `fill-rest` |
| `#d4354f` | `danger-solid` |
| `#c22f48` | `danger-text` |
| `#fdf1ca` / `#ebd9a0` / `#8f5200` | `warning-soft` / `warning-line` / `warning-text` |
| `#1d1a39` | `ink-display` |
| `#0a4f49` | none (link hover, literal in the helmet style) |
| `0 1px 2px rgba(16,16,16,0.05)` | `shadow-xs` |
| radius `6px` / `8px` / `12px` / `16px` / `999px` | `radius-sm` / `radius-md` / `radius-lg` / `radius-xl` / `radius-full` |
| radius `10px` (brand mark) | none |
| gaps/paddings `4, 8, 12, 16, 20, 24, 32, 40` px | `space-1, -2, -3, -4, -5, -6, -8, -10` |
| gaps/paddings `2, 6, 10, 14, 18, 28` px | none |
| `'Instrument Serif', 'Iowan Old Style', Georgia, serif` 32px/36px | `font-display`, `display-md` (size and line-height match; the token's `letter-spacing: -0.01em` is NOT in the artboard) |
| height `32px` (badge) | `control-sm` |
| heights `48, 56, 64, 72, 88` px | none (Tessera's `control-md` is 40px; these phone screens use larger touch sizes) |

No text style in these six artboards equals a Tessera type token exactly (the screens use 16/17/18/20/22/24/26/40 px sans with weight 400/500/600 and default or 1.3/1.5 line height); copy the literals.

## 1. Screens

All six: frame 390 x 844 (`canvas.json` `w: 390, h: 844`, `is_interactive: true`, row annotation "Sign-in and sign-up" / "Sign-in and sign-up · हिंदी"). Root is a fixed 390 x 844 column with `overflow: hidden`; nothing scrolls in the artboard (every body region is `overflow: hidden` and the content fits). See section 9 for what that means in the app.

| # | Artboard | Files | Canvas title (en / hi) | Persona | What it shows (exact state) | Proposed route + state |
|---|---|---|---|---|---|---|
| 1 | login | `en-login.dc.html`, `hi-login.dc.html` | "Login · mobile number (P0)" / "Login · mobile number (P0) · हिं" | signed out | Login step 1: brand header, "Log in" heading, empty mobile-number field showing its placeholder, "Get OTP" primary button, "New here? Sign up" pinned to the bottom of the sheet. | `/login`, signed out, `mobile = ""`. |
| 2 | otp | `en-otp.dc.html`, `hi-otp.dc.html` | "Login · wrong OTP (P0)" / "... · हिं" | signed out (the number drawn, 90000 00001, is Imran's seeded login whose right OTP is 1111) | Login step 2 in its ERROR state: back link "Change number", "Enter OTP", "For +91 90000 00001", four filled OTP boxes `1 1 2 1` with red borders, red error line "Wrong OTP. Please try again.", "Log in" primary button. The non-error state is not drawn. | `/login/otp` with router state `{ mobile }`; state = `POST /api/login` answered `401 bad_login`. |
| 3 | signup-name | `en-signup-name.dc.html`, `hi-signup-name.dc.html` | "Sign-up 1 · name and number (P1.9)" / "... · हिं" | signed out, new person "Ravi" | Sign-up step 1 of 3, filled in: back link to login, step meter 1/3, "Sign up" heading, name field = "Ravi", mobile field = "91234 56789" with helper line, "Next" button. | `/signup`, state `{ name: "Ravi", mobile: "9123456789" }`. |
| 4 | signup-otp | `en-signup-otp.dc.html`, `hi-signup-otp.dc.html` | "Sign-up 2 · pretend OTP (P1.9)" / "... · हिं" | signed out, Ravi | Sign-up step 2 of 3: back link, step meter 2/3, "Your pretend OTP" heading, teal-tinted card showing the pretend OTP "4827" with a yellow "Pretend" badge and explanation, a single "OTP" input already filled with "4827", "Next" button. | `/signup/otp`, router state `{ name, mobile, otp }` where `otp` is the answer of `POST /api/signup`; input filled. |
| 5 | signup-kind | `en-signup-kind.dc.html`, `hi-signup-kind.dc.html` | "Sign-up 3 · alone or team (P1.9)" / "... · हिं" | signed out, Ravi | Sign-up step 3 of 3: back link, step meter 3/3, "How do you work?", three radio cards (Alone, Start a team, Join a team) with "Join a team" SELECTED and expanded to show the "Team code" field = "MSC-482", "Start" button. | `/signup/kind` (today's app calls it `/signup/team`), state `kind = "join"`, `code = "MSC-482"`. |
| 6 | empty-jobs | `en-empty-jobs.dc.html`, `hi-empty-jobs.dc.html` | "Sign-up 4 · empty Jobs (P1.9)" / "... · हिं" | Ravi, just signed up, drawn as a solo electrician (header subtitle "Electrician") | The Jobs screen with zero jobs: dark app header (name, avatar, trade line, NO Hisaab pill), "Jobs" heading, a tinted empty-state panel filling the body ("No jobs yet"), and the idle voice dock pinned at the bottom (hint line, Type button, Speak mic button). | `/jobs`, signed in, jobs list empty, voice loop idle. |

Note on the "Sign-up 4" title: the canvas treats empty Jobs as the fourth panel of sign-up, but it is the signed-in Jobs page with an empty list, not a start route.

## 2. Layout regions

### 2.1 Root (all six) — `PhoneRoot`

```
<div style="width: 390px; height: 844px; box-sizing: border-box; background: #101010; display: flex; flex-direction: column; font-family: Inter, 'Noto Sans Devanagari', system-ui, sans-serif; color: #141414; position: relative; overflow: hidden">
```
`#101010` T: `shell`. `position: relative` is there so bottom sheets / scrims of other artboards can be positioned over it. Children: one header region, then the white sheet.

### 2.2 Region tree, start screens (login, otp, signup-name, signup-otp, signup-kind)

```
PhoneRoot
├─ BrandHeader                      (2.3)
└─ Sheet                            (2.4)
   └─ SheetBody (one variant each)  (2.5)   -- no pinned footer on these five screens
```

### 2.3 `BrandHeader` (login, otp, signup-name, signup-otp, signup-kind: identical on all five)

```
<div style="padding: 40px 24px 32px; display: flex; flex-direction: column; gap: 10px; color: #ffffff">
  <div style="display: flex; align-items: center; gap: 10px">
    BrandMark (3.1)
    <span style="font-size: 22px; font-weight: 600">KaamKosh</span>
  </div>
  <div style="font-size: 16px; color: #a6a6a6">Manage work, remember work, prove work</div>
</div>
```
`#ffffff` T: `on-shell`; `#a6a6a6` T: `on-shell-muted`. Height is natural (40 top + 40 mark row + 10 gap + one 16px text line + 32 bottom, about 141px in English).

### 2.4 `Sheet` (all six: identical)

```
<div style="flex: 1; min-height: 0; background: #ffffff; border-radius: 16px 16px 0 0; display: flex; flex-direction: column; overflow: hidden">
```
`#ffffff` T: `surface`; `16px` T: `radius-xl`. It takes all remaining height under the header; only its top corners are rounded.

### 2.5 `SheetBody` variants (the only child of Sheet on the five start screens; first child on empty-jobs)

| Screen | Verbatim style |
|---|---|
| login | `flex: 1; min-height: 0; overflow: hidden; padding: 28px 24px; display: flex; flex-direction: column; gap: 20px` |
| otp, signup-name, signup-otp | `flex: 1; min-height: 0; overflow: hidden; padding: 24px 24px; display: flex; flex-direction: column; gap: 18px` |
| signup-kind | `flex: 1; min-height: 0; overflow: hidden; padding: 20px 24px; display: flex; flex-direction: column; gap: 14px` |
| empty-jobs | `flex: 1; min-height: 0; overflow: hidden; padding: 20px; display: flex; flex-direction: column; gap: 12px` |

These are NOT the same: padding-top 28 / 24 / 20 and gap 20 / 18 / 14 / 12 differ per screen. Do not merge. Content width on the start screens is 390 - 2 x 24 = 342px; on empty-jobs 390 - 2 x 20 = 350px.

Order of children in each SheetBody (flex column, children stretch to full width unless they set `align-self`):

- **login**: `h1` PageTitle ("Log in") → Field "Mobile number" (PhoneField, empty) → PrimaryButton "Get OTP" → spacer `<div style="flex: 1">` → SignupPrompt row. The spacer pushes the prompt to the bottom of the body (28px above the sheet's bottom edge).
- **otp**: BackLink "Change number" → `h1` PageTitle ("Enter OTP") → Paragraph ("For +91 90000 00001") → OtpBoxes row (error variant) → ErrorLine → PrimaryButton "Log in". No spacer: the button follows the error line directly.
- **signup-name**: BackLink "Log in" → StepMeter (1 of 3) → `h1` PageTitle ("Sign up") → Field "Your name" (TextField) → Field "Mobile number" (PhoneField + helper) → PrimaryButton "Next".
- **signup-otp**: BackLink "Back" → StepMeter (2 of 3) → `h1` PageTitle ("Your pretend OTP") → PretendOtpCard → Field "OTP" (TextField, `type="tel"`) → PrimaryButton "Next".
- **signup-kind**: BackLink "Back" → StepMeter (3 of 3) → `h1` PageTitle ("How do you work?") → KindCard "Alone" (unselected) → KindCard "Start a team" (unselected) → KindCard "Join a team" (selected, with nested Field "Team code") → PrimaryButton "Start".

### 2.6 Region tree, empty-jobs

```
PhoneRoot
├─ AppHeader                        (2.7)
└─ Sheet                            (2.4)
   ├─ SheetBody (empty-jobs variant, 2.5)
   │  ├─ h1 ScreenTitle "Jobs"      (3.6, the 22px variant)
   │  └─ EmptyStatePanel            (3.16)  flex: 1, fills the body
   └─ VoiceDock (idle)              (2.8)   pinned footer, flex: none
```

### 2.7 `AppHeader` (empty-jobs; the signed-in header shared with imran-jobs, raju-jobs, meena-home, ...)

```
<div style="padding: 14px 20px 16px; display: flex; flex-direction: column; gap: 2px; color: #ffffff">
  <div style="display: flex; align-items: center; gap: 8px">
    <div style="flex: 1; min-width: 0; font-size: 20px; font-weight: 600">Ravi</div>
    AvatarButton (3.14)
  </div>
  <div style="display: flex; align-items: center; gap: 8px; color: #a6a6a6; font-size: 16px">
    <svg zap 18 /> Electrician
  </div>
</div>
```
Row 1 is 48px tall (the avatar). In `en-imran-jobs` the same header has one more child between the name and the avatar: a 48px-high header pill link ("Hisaab"). The empty-jobs artboard has NO pill (see Open questions).

### 2.8 `VoiceDock`, idle state (empty-jobs; byte-identical to the dock in `en-imran-jobs` except for the Speak link's prototype href)

```
<div style="flex: none; border-top: 1px solid #ebebeb; padding: 12px 20px 20px; background: #ffffff; display: flex; flex-direction: column; gap: 10px">
  <div style="font-size: 16px; color: #5c5c5c; text-align: center">Say: whose job, what you did, how much</div>
  <div style="display: grid; grid-template-columns: minmax(0, 1fr) 88px minmax(0, 1fr); align-items: start; gap: 12px">
    TypeButton   (3.17)  -- column 1, justify-self: start
    MicButton    (3.18)  -- column 2 (88px)
    <span></span>        -- empty column 3, keeps the mic centred
  </div>
</div>
```
`#ebebeb` T: `line`; `#5c5c5c` T: `ink-muted`. Height is natural: 12 + hint line + 10 + (88 mic + 6 + label line) + 20.

## 3. Component inventory

### 3.1 `BrandMark` (login, otp, signup-name, signup-otp, signup-kind)

```
<span style="display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 10px; background: #0f766e">
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"> mic paths </svg>
</span>
```
`#0f766e` [primary]. 40 x 40, radius 10px (T: none). Icon: Mic, 22px, stroke `#ffffff`, stroke-width 2.
Wordmark beside it: `<span style="font-size: 22px; font-weight: 600">KaamKosh</span>` (colour inherited `#ffffff`). Gap mark-to-wordmark 10px.
Tagline under it: `<div style="font-size: 16px; color: #a6a6a6">`.

### 3.2 `PrimaryButton`, height 56 (login "Get OTP", otp "Log in", signup-name "Next", signup-otp "Next", signup-kind "Start")

Drawn as an `<a>` in the prototype; in the app it is a `<button type="submit">`. One variant only, identical on all five screens (leading space and trailing `; ` are in the source):

```
style=" display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 18px; box-sizing: border-box; border-radius: 8px; background: #0f766e; color: #ffffff; border: 1px solid #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22); font-family: inherit; font-size: 16px; font-weight: 600; text-decoration: none; cursor: pointer; white-space: nowrap; "
```
`background`/`border` [primary]; `box-shadow` [primaryShadow]; radius T: `radius-md`; `#ffffff` T: `on-primary`.
- Width: it is a flex-column child with default `align-self: stretch`, so it spans the full 342px content width even though its own display is `inline-flex`.
- Content: text only, centred. No icon on any of the five (the `gap: 8px` is for an optional icon that is not drawn here).
- States drawn: default only. Hover, pressed, disabled and busy are NOT drawn (see Open questions).

### 3.3 `BackLink` (otp, signup-name, signup-otp, signup-kind: identical style, different label)

```
<a href="…" style="align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; height: 48px; margin: -8px 0 -4px -6px; padding-right: 8px; color: #141414; text-decoration: none; font-size: 16px; font-weight: 500">
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#141414" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"><path d="m15 18-6-6 6-6"/></svg>
  Change number
</a>
```
48px touch height with negative margins (`-8px` top, `-4px` bottom, `-6px` left) so it occupies 36px of the column and the chevron's glyph edge lines up with the 24px content edge. Icon: ChevronLeft 22px, stroke `#141414`, stroke-width 1.75. Colour `#141414` overrides the global `a{color:#0c615a}`.
Labels: otp "Change number"; signup-name "Log in"; signup-otp "Back"; signup-kind "Back".

### 3.4 `StepMeter` (signup-name, signup-otp, signup-kind)

```
<div style="display: flex; flex-direction: column; gap: 8px">
  <span style="font-size: 16px; color: #5c5c5c">Step 1 of 3</span>
  <div style="display: flex; gap: 6px">
    <span style="flex: 1; height: 6px; border-radius: 999px; background: #0f766e"></span>   <!-- done / current -->
    <span style="flex: 1; height: 6px; border-radius: 999px; background: #dbdbdb"></span>   <!-- not yet -->
    <span style="flex: 1; height: 6px; border-radius: 999px; background: #dbdbdb"></span>
  </div>
</div>
```
Segment states: filled `background: #0f766e` [primary]; rest `background: #dbdbdb` (T: `fill-rest`). Step n fills segments 1..n (step 1: 1 filled; step 2: 2 filled; step 3: all 3 filled). Three equal segments, 6px high, 6px gap, pill radius.

### 3.5 `PageTitle` h1, 24px (login, otp, signup-name, signup-otp, signup-kind)

```
<h1 style="margin: 0; font-size: 24px; line-height: 1.3; font-weight: 600; color: #141414">
```

### 3.6 `ScreenTitle` h1, 22px (empty-jobs "Jobs") — near-duplicate of 3.5

```
<h1 style="margin: 0; font-size: 22px; line-height: 1.3; font-weight: 600; color: #141414">
```
Difference from 3.5: `font-size` 22px instead of 24px. Start screens use 24px; signed-in screens use 22px. Do not merge.

### 3.7 `Paragraph` (otp "For +91 …"; PretendOtpCard explanation)

```
<p style="margin: 0; font-size: 16px; line-height: 1.5; color: #5c5c5c; ">
```
Near-duplicate in the empty state (3.16): same but `font-size: 17px`.

### 3.8 `Field` (label wrapper) + `InputShell` + inputs (login, signup-name, signup-otp, signup-kind)

Label wrapper (the label text is the first child, the shell second, an optional helper third):
```
<label style="display: flex; flex-direction: column; gap: 8px; font-size: 16px; font-weight: 500; color: #141414">
  Mobile number
  InputShell
  [FieldHelper]
</label>
```
InputShell (the visible box; 56px high, 1px strong border, radius 8):
```
<span style="display: flex; height: 56px; border: 1px solid #8f8f8f; border-radius: 8px; overflow: hidden; background: #ffffff">
```
`#8f8f8f` T: `line-strong`; `8px` T: `radius-md`.

Input inside the shell (all variants share this style):
```
<input … style="flex: 1; min-width: 0; border: 0; padding: 0 14px; font-family: inherit; font-size: 18px; color: #141414; background: transparent; outline-offset: -2px">
```
Placeholder colour comes from the helmet rule `textarea::placeholder,input::placeholder{color:#707070}` (T: `ink-subtle`). Input text weight is the default 400.

Variants:

| Variant | Where | Shell children | Input attributes as drawn |
|---|---|---|---|
| `PhoneField` (empty) | login "Mobile number" | CountryPrefix + input | `type="tel" placeholder="10 digits"` (hi: `placeholder="10 अंक"`), no value |
| `PhoneField` (filled, with helper) | signup-name "Mobile number" | CountryPrefix + input, then FieldHelper | `type="tel" value="91234 56789" placeholder=""` |
| `TextField` (name) | signup-name "Your name" | input only | `type="text" value="Ravi" placeholder="Name"` (hi: `placeholder="नाम"`) |
| `TextField` (OTP, single box) | signup-otp "OTP" | input only | `type="tel" value="4827" placeholder=""` |
| `TextField` (team code) | signup-kind "Team code", nested inside the selected KindCard | input only | `type="text" value="MSC-482" placeholder="ABC-123"` |

CountryPrefix (inside the shell, before the input):
```
<span style="display: inline-flex; align-items: center; padding: 0 12px; border-right: 1px solid #ebebeb; color: #5c5c5c; font-size: 18px">+91</span>
```
FieldHelper (third child of the label; resets the label's weight 500 to 400):
```
<span style="font-size: 16px; font-weight: 400; color: #5c5c5c">Use any ten digits. Not a real number.</span>
```
States drawn: default (empty with placeholder) and filled. Focus and error for the 56px fields are NOT drawn. The only clue for focus is `outline-offset: -2px` on the input: the focus outline is meant to sit inside the shell (the shell has `overflow: hidden`, so an outside outline would be clipped). The only error-border colour drawn anywhere in this set is the OTP boxes' `1px solid #d4354f` (3.9).

### 3.9 `OtpBoxes` (otp) — error state only

Row:
```
<div style="display: flex; gap: 12px">
```
Each of the four boxes (error variant, as drawn):
```
<input type="tel" aria-label="OTP digit 1" value="1" style="width: 64px; height: 64px; box-sizing: border-box; text-align: center; border: 1px solid #d4354f; border-radius: 8px; font-family: inherit; font-size: 26px; font-weight: 600; color: #141414">
```
- Four boxes, 64 x 64, gap 12 → the row is 4 x 64 + 3 x 12 = 292px wide, left-aligned in the 342px column (not centred, not stretched).
- `#d4354f` T: `danger-solid` ("the border of an Input in error"). Digits stay `#141414` (not red) and are shown in clear (`type="tel"` with a visible value, not masked).
- aria-labels: "OTP digit 1" … "OTP digit 4" (hi: "OTP अंक 1" … "OTP अंक 4").
- No `background` is set on the boxes (browser default white).
- Default (non-error) state is NOT drawn. By analogy with InputShell it is the same style with `border: 1px solid #8f8f8f` (inference, see Open questions).

### 3.10 `ErrorLine` (otp)

```
<div style="display: flex; align-items: center; gap: 8px; color: #c22f48; font-size: 16px; font-weight: 500">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#c22f48" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"> triangle-alert paths </svg>
  Wrong OTP. Please try again.
</div>
```
`#c22f48` T: `danger-text`. Icon: TriangleAlert 18px, stroke-width 1.75. It sits 18px (the body gap) under the boxes and 18px above the button. This is the only error presentation drawn in the start flow; reuse it for every other start-flow error.

### 3.11 `SignupPrompt` (login, bottom of body)

```
<div style="display: flex; justify-content: center; gap: 6px; font-size: 16px; color: #5c5c5c">
  New here?
  <a href="en-signup-name.dc.html" style="color: #0c615a; font-weight: 600">Sign up</a>
</div>
```
Link colour `#0c615a` [primaryText]; it keeps the browser's default underline (no `text-decoration` set) and gets the helmet hover colour `#0a4f49`.

### 3.12 `PretendOtpCard` (signup-otp)

Card (a generic card style with two overrides appended; the later declarations win, so the effective fill is `#ecf4f3` and the effective border colour is `#c3dddb`):
```
<div style="background: #ffffff; border: 1px solid #ebebeb; border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 12px; background: #ecf4f3; border-color: #c3dddb">
```
`#ecf4f3` [primarySoft], `#c3dddb` [primaryLine]; radius T: `radius-lg`; padding T: `space-5`.
Top row:
```
<div style="display: flex; align-items: center; justify-content: space-between">
  <span style="font-size: 40px; font-weight: 600; letter-spacing: 0.2em; font-variant-numeric: tabular-nums">4827</span>
  Badge (warning, with icon)
</div>
```
Then Paragraph (3.7): "No SMS is sent. Type this to continue."

### 3.13 `Badge`, warning tone with icon (signup-otp "Pretend")

```
<span style="display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px; box-sizing: border-box; border-radius: 6px; border: 1px solid #ebd9a0; background: #fdf1ca; color: #8f5200; font-size: 16px; font-weight: 500; white-space: nowrap">
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8f5200" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"> triangle-alert paths </svg>
  Pretend
</span>
```
T: `warning-line` / `warning-soft` / `warning-text`, `radius-sm`, height `control-sm`. Icon: TriangleAlert 16px, stroke-width 2 (note: 2 here, 1.75 in ErrorLine). Only the warning tone appears in these six artboards.

### 3.14 `AvatarButton` (empty-jobs header)

```
<button type="button" aria-label="Account menu" style="display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background: #ecf4f3; color: #141414; border: 0; font-family: inherit; font-size: 18px; font-weight: 600; text-decoration: none; cursor: pointer">R</button>
```
`#ecf4f3` [primarySoft]. Content: the first letter of the user's name. In `en-imran-jobs` the same element is an `<a href="en-imran-menu.dc.html">` with the identical style string; here it is a `<button>` with no target.

### 3.15 `KindCard` (signup-kind) — a radio card, two states

Outer (unselected, drawn on "Alone" and "Start a team"):
```
<label style="display: flex; flex-direction: column; gap: 12px; padding: 16px; border: 1px solid #ebebeb; border-radius: 12px; background: #ffffff; cursor: pointer">
```
Outer (selected, drawn on "Join a team"):
```
<label style="display: flex; flex-direction: column; gap: 12px; padding: 16px; border: 2px solid #0f766e; border-radius: 12px; background: #ecf4f3; cursor: pointer">
```
Differences selected vs unselected: border `2px solid #0f766e` [primary] instead of `1px solid #ebebeb`; background `#ecf4f3` [primarySoft] instead of `#ffffff`. Padding stays 16px in both, so the selected card's content sits 1px further in on every side and the card is 2px taller: reproduce as drawn.

Head row (same in both states):
```
<span style="display: flex; align-items: center; gap: 12px">
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#141414" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"> icon </svg>
  <span style="flex: 1; display: flex; flex-direction: column; gap: 2px">
    <span style="font-size: 18px; font-weight: 600; color: #141414">Alone</span>
    <span style="font-size: 16px; color: #5c5c5c">Every sentence saves a finished job.</span>
  </span>
  RadioDot
</span>
```
The icon stroke stays `#141414` when selected (it does not turn teal). The description wraps inside the flex: 1 column (about 240px wide at 390), so the icon and the radio are vertically centred against a two-line text block.

RadioDot, unselected:
```
<span style="width: 22px; height: 22px; flex: none; box-sizing: border-box; border-radius: 999px; border: 2px solid #8f8f8f; background: #ffffff"></span>
```
RadioDot, selected:
```
<span style="width: 22px; height: 22px; flex: none; box-sizing: border-box; border-radius: 999px; border: 7px solid #0f766e; background: #ffffff"></span>
```
(22px circle with a 7px teal ring, leaving an 8px white centre.)

Expanded part (only in the selected "Join a team" card; second child of the outer label, 12px under the head row): a Field (3.8) "Team code" with a TextField, `value="MSC-482" placeholder="ABC-123"`. The field's InputShell keeps its white fill and `1px solid #8f8f8f` border on the tinted card. The other two cards have no expanded part.

Cards and their icons:

| Card | Icon (24px, stroke `#141414`, 1.75) | Title | Description |
|---|---|---|---|
| Alone | User (4.4) | "Alone" | "Every sentence saves a finished job." |
| Start a team | Store (4.5) | "Start a team" | "You become the manager and get a team code." |
| Join a team | Users (4.6) | "Join a team" | "Type the code your manager gave you." |

Markup note: the artboard nests the "Team code" `<label>` inside the card's `<label>`, which is invalid HTML and there is no real `<input type="radio">`. Build the card as a radio (`role="radio"` in a `role="radiogroup"`, or a visually hidden native radio) and put the Field in a sibling block inside the same bordered box, keeping the style strings.

### 3.16 `EmptyStatePanel` (empty-jobs)

```
<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 32px 24px; border-radius: 16px; background: #f3f8f8; text-align: center">
  <span style="display: inline-flex; align-items: center; justify-content: center; width: 72px; height: 72px; border-radius: 999px; background: #ffffff; border: 1px solid #ebebeb">
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0c615a" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"> mic paths </svg>
  </span>
  <div style="font-family: 'Instrument Serif', 'Iowan Old Style', Georgia, serif; font-size: 32px; line-height: 36px; color: #1d1a39">No jobs yet</div>
  <p style="margin: 0; font-size: 17px; line-height: 1.5; color: #5c5c5c; ">Tap the mic and say: whose job, what you did, how much. It is saved at once.</p>
</div>
```
`#f3f8f8` [primaryMist]; `#0c615a` [primaryText]; `#1d1a39` T: `ink-display`; type T: `display-md` (32/36 Instrument Serif, weight 400 by default, no letter-spacing in the artboard). The panel fills all body height left under the "Jobs" heading (`flex: 1`), content centred both ways. Icon: Mic 32px, stroke-width 1.75 (not 2).

### 3.17 `TypeButton` (VoiceDock, left)

```
<a href="en-type-mode.dc.html" style="justify-self: start; display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: #141414; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer">
  <span style="display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 999px; border: 1px solid #ebebeb; background: #ffffff; box-shadow: 0 1px 2px rgba(16,16,16,0.05)">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#141414" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"> keyboard paths </svg>
  </span>
  <span style="font-size: 16px; font-weight: 500">Type</span>
</a>
```
Shadow T: `shadow-xs`. The 56px circle is top-aligned with the 88px mic (`align-items: start` on the grid), so it is NOT vertically centred against the mic.

### 3.18 `MicButton`, idle (VoiceDock, centre)

```
<a href="en-mic-permission.dc.html" style="display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: #141414; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer">
  <span style="display: inline-flex; align-items: center; justify-content: center; width: 88px; height: 88px; border-radius: 999px; background: #0f766e; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 1px 2px rgba(15,118,110,0.36), 0 4px 10px rgba(15,118,110,0.22)">
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"> mic paths </svg>
  </span>
  <span style="font-size: 16px; font-weight: 600">Speak</span>
</a>
```
`background` [primary], `box-shadow` [primaryShadow]. Label weight 600 (TypeButton's label is 500). Only the idle state is in this assignment; listening / thinking / etc. belong to the voice artboards.

### 3.19 `TradeLine` (AppHeader second row, empty-jobs)

```
<div style="display: flex; align-items: center; gap: 8px; color: #a6a6a6; font-size: 16px">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#a6a6a6" stroke-width="1.75" …> zap paths </svg>
  Electrician
</div>
```
For reference from sibling artboards (not in this assignment): the icon and words change per account. `en-imran-jobs`: Zap + "Electrician"; `en-raju-jobs`: a car icon + "Meena Service Centre"; `en-meena-home`: Store icon + "Meena Service Centre".

### 3.20 Near-duplicates: do not merge

| Pair | Difference |
|---|---|
| PageTitle (3.5) vs ScreenTitle (3.6) | `font-size: 24px` vs `22px` |
| SheetBody variants (2.5) | padding `28px 24px` / `24px 24px` / `20px 24px` / `20px`; gap `20px` / `18px` / `14px` / `12px` |
| BrandHeader (2.3) vs AppHeader (2.7) | padding `40px 24px 32px` gap `10px` vs padding `14px 20px 16px` gap `2px` |
| Paragraph (3.7) vs empty-state paragraph (3.16) | `font-size: 16px` vs `17px` |
| TriangleAlert in ErrorLine vs in Badge | 18px / stroke-width 1.75 / `#c22f48` vs 16px / stroke-width 2 / `#8f5200` |
| Mic in BrandMark vs MicButton vs EmptyStatePanel | 22px sw 2 white / 36px sw 2 white / 32px sw 1.75 `#0c615a` |
| KindCard selected vs unselected | border width 2px vs 1px with the same 16px padding |
| OTP entry on login vs on sign-up | four 64px boxes (3.9) vs one 56px TextField (3.8) |
| Mobile "Log in" back label vs heading (hi) | back link "Login" vs heading/button "Login करें" |
| AvatarButton here vs in imran-jobs | `<button>` without target vs `<a href=…-imran-menu>`; same style string |
| TypeButton label vs MicButton label | weight 500 vs 600 |

## 4. Icons

All icons share: `viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"`. Several paths are NOT the current lucide-react drawings (noted per icon), so inline these paths verbatim instead of importing lucide components.

| # | Name | Verbatim inner markup | Used as (size / stroke-width / stroke) |
|---|---|---|---|
| 4.1 | Mic (lucide `mic`, with the stem as a path) | `<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>` | 22 / 2 / `#ffffff` (BrandMark); 36 / 2 / `#ffffff` (MicButton); 32 / 1.75 / `#0c615a` (EmptyStatePanel) |
| 4.2 | ChevronLeft (lucide `chevron-left`) | `<path d="m15 18-6-6 6-6"/>` | 22 / 1.75 / `#141414` (BackLink) |
| 4.3 | TriangleAlert (lucide `triangle-alert`, the two marks merged in one path) | `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>` | 18 / 1.75 / `#c22f48` (ErrorLine); 16 / 2 / `#8f5200` (Badge warning) |
| 4.4 | User (custom; like lucide `user-round` but head radius 4) | `<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>` | 24 / 1.75 / `#141414` (KindCard "Alone") |
| 4.5 | Store (custom; not lucide `store`) | `<path d="M3 9 4.5 4h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"/><path d="M5 13v8h14v-8"/><path d="M10 21v-5h4v5"/>` | 24 / 1.75 / `#141414` (KindCard "Start a team") |
| 4.6 | Users (custom; like lucide `users-round`) | `<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4.13a4 4 0 0 1 0 7.75"/><path d="M22 21a7 7 0 0 0-4-6.3"/>` | 24 / 1.75 / `#141414` (KindCard "Join a team") |
| 4.7 | Zap (the feather / old lucide `zap` outline, not the current lucide path) | `<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>` | 18 / 1.75 / `#a6a6a6` (TradeLine, electrician) |
| 4.8 | Keyboard (lucide `keyboard`, keys merged in one path) | `<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>` | 24 / 1.75 / `#141414` (TypeButton) |

## 5. Strings

### 5.1 UI strings (copy exactly; Hindi is mixed-script on purpose)

| Proposed key | EN | HI | Where |
|---|---|---|---|
| `app.name` | KaamKosh | KaamKosh | BrandHeader wordmark (5 start screens) |
| `app.tagline` | Manage work, remember work, prove work | काम संभालें, काम याद रखें, काम साबित करें | BrandHeader tagline |
| `start.login` | Log in | Login करें | login h1; otp primary button |
| `start.mobile` | Mobile number | मोबाइल नंबर | login + signup-name field label |
| `start.countryCode` | +91 | +91 | CountryPrefix |
| `start.mobilePlaceholder` | 10 digits | 10 अंक | login mobile input placeholder |
| `start.getOtp` | Get OTP | OTP लें | login primary button |
| `start.newHere` | New here? | नए हैं? | login SignupPrompt |
| `start.signup` | Sign up | Sign up करें | login SignupPrompt link; signup-name h1 |
| `start.changeNumber` | Change number | नंबर बदलें | otp BackLink |
| `start.enterOtp` | Enter OTP | OTP डालें | otp h1 |
| `start.otpFor` | For {number} | {number} के लिए | otp paragraph ("For +91 90000 00001" / "+91 90000 00001 के लिए": the number moves to the front in Hindi) |
| `start.otpDigit` | OTP digit {n} | OTP अंक {n} | otp box aria-labels, n = 1..4 |
| `start.wrongOtp` | Wrong OTP. Please try again. | OTP ग़लत है, फिर से डालें। | otp ErrorLine |
| `start.backToLogin` | Log in | Login | signup-name BackLink (hi is "Login" alone, without "करें") |
| `start.step` | Step {n} of {total} | क़दम {n} / {total} | StepMeter label ("Step 1 of 3" / "क़दम 1 / 3") |
| `start.yourName` | Your name | आपका नाम | signup-name field label |
| `start.namePlaceholder` | Name | नाम | signup-name name input placeholder |
| `start.anyDigits` | Use any ten digits. Not a real number. | कोई भी दस अंक डालें, असली नंबर नहीं। | signup-name FieldHelper |
| `action.next` | Next | आगे | signup-name + signup-otp primary button |
| `action.back` | Back | पीछे | signup-otp + signup-kind BackLink |
| `start.pretendOtpTitle` | Your pretend OTP | आपका नकली OTP | signup-otp h1 |
| `start.pretend` | Pretend | नकली | signup-otp Badge |
| `start.noSms` | No SMS is sent. Type this to continue. | कोई SMS नहीं जाता। आगे बढ़ने के लिए यही डालें। | PretendOtpCard paragraph |
| `start.otp` | OTP | OTP | signup-otp field label |
| `start.kindTitle` | How do you work? | आप कैसे काम करते हैं? | signup-kind h1 |
| `start.kind.alone` | Alone | अकेले | KindCard title |
| `start.kind.aloneHint` | Every sentence saves a finished job. | हर वाक्य एक पूरा job save करता है। | KindCard description |
| `start.kind.startTeam` | Start a team | Team शुरू करें | KindCard title |
| `start.kind.startTeamHint` | You become the manager and get a team code. | आप manager बनेंगे, आपको team code मिलेगा। | KindCard description |
| `start.kind.joinTeam` | Join a team | Team में जुड़ें | KindCard title |
| `start.kind.joinTeamHint` | Type the code your manager gave you. | Manager का दिया code डालें। | KindCard description |
| `start.teamCode` | Team code | Team code | signup-kind field label (same in both languages) |
| `start.teamCodePlaceholder` | ABC-123 | ABC-123 | team-code input placeholder |
| `action.start` | Start | शुरू करें | signup-kind primary button |
| `shell.accountMenu` | Account menu | Account menu | AvatarButton aria-label (the hi artboards keep the English words) |
| `jobs.title` | Jobs | काम | empty-jobs h1 |
| `jobs.emptyTitle` | No jobs yet | अभी कोई job नहीं | EmptyStatePanel headline |
| `jobs.emptyBody` | Tap the mic and say: whose job, what you did, how much. It is saved at once. | Mic दबाइए और बोलिए: किसका काम, क्या किया, कितने पैसे। तुरंत save हो जाएगा। | EmptyStatePanel paragraph |
| `voice.hintSolo` | Say: whose job, what you did, how much | बोलिए: किसका काम, क्या किया, कितने पैसे | VoiceDock hint line |
| `voice.type` | Type | लिखें | TypeButton label |
| `voice.speak` | Speak | बोलिए | MicButton label |
| `trade.electrician` | Electrician | इलेक्ट्रीशियन | TradeLine (label of the shop's trade; matches `shared/trades.ts`) |

Document titles (`<title>`) are canvas titles, not app strings.

### 5.2 Sample data (comes from the API or from what the person typed; do not hard-code)

| Sample | Where | What it is |
|---|---|---|
| `+91 90000 00001` | otp paragraph | the mobile number typed on the login screen, formatted |
| `1`, `1`, `2`, `1` | otp boxes | the four digits the person typed (a wrong OTP; Imran's right one is 1111) |
| `Ravi` | signup-name name input; empty-jobs header name | the new user's name (`me.user.name`) |
| `91234 56789` | signup-name mobile input | the number typed, shown grouped 5 + 5 |
| `4827` | PretendOtpCard big number; signup-otp input value | the pretend OTP answered by `POST /api/signup` (`{ otp }`), and the same digits typed back |
| `MSC-482` | team-code input | a team code typed by the person |
| `R` | AvatarButton | first letter of the user's name |
| `Electrician` / `इलेक्ट्रीशियन` | TradeLine | the shop's trade (label is a UI string, the choice is data) |
| `3` in "Step n of 3" | StepMeter | constant total of sign-up steps |

## 6. Data shown

- **login**: nothing dynamic. Mobile input: user-typed, 10 digits; `+91` is a fixed prefix outside the input.
- **otp**: the number in "For {number}" is the login mobile formatted `+91 XXXXX XXXXX` (country code, space, 5 digits, space, 5 digits). Four OTP digits, shown in clear, one per box.
- **signup-name**: name (free text) and mobile; the mobile value is drawn grouped `XXXXX XXXXX` (5 + 5 with one space) inside the input, with `+91` in the prefix.
- **signup-otp**: the pretend OTP = `otp` from `POST /api/signup` (4 digits today: `SIGNUP_OTP_DIGITS = 4`), drawn at 40px weight 600 with `letter-spacing: 0.2em` and tabular figures, no grouping. The input holds what the person types (drawn already equal to the OTP).
- **signup-kind**: the three choices map onto `POST /api/signup/verify`: Alone → `kind: "solo"`; Start a team → `kind: "team"` with no `team_code`; Join a team → `kind: "team"` with `team_code`. The team code is drawn as `MSC-482` with placeholder `ABC-123` (three letters, hyphen, three characters). The server strips spaces and hyphens and upper-cases, and its codes are six characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
- **empty-jobs**: header name = `me.user.name`; avatar = its first letter; TradeLine = the shop's trade (icon + label) for a solo worker (sibling artboards show the shop name there for team members); jobs list = empty (`GET /api/jobs` returns no jobs) → EmptyStatePanel replaces the list. The dock hint is the solo wording ("whose job, what you did, how much").
- No lists, grouping, money, dates or pluralisation appear in these six artboards. The only separators are the spaces in the phone number and the "of" / " / " in the step label.

## 7. Interactions and states

### 7.1 Prototype navigation (hrefs; `en-` → `hi-` in the Hindi set)

| Screen | Control | Prototype target | Meaning in the app |
|---|---|---|---|
| login | "Get OTP" | `en-otp` | go to `/login/otp` carrying the mobile. The backend has no "send OTP" call (`POST /api/login` takes mobile + otp together), so this is navigation only |
| login | "Sign up" | `en-signup-name` | go to `/signup` |
| otp | "Change number" (BackLink) | `en-login` | back to `/login`, keeping the number typed |
| otp | "Log in" | `en-imran-jobs` | `POST /api/login { mobile, otp }`; on success adopt the session and go to `/jobs` (or the address that asked for login) |
| signup-name | "Log in" (BackLink) | `en-login` | back to `/login` |
| signup-name | "Next" | `en-signup-otp` | `POST /api/signup { name, mobile }` → `{ otp }`; go to `/signup/otp` |
| signup-otp | "Back" | `en-signup-name` | back to step 1 keeping name and mobile |
| signup-otp | "Next" | `en-signup-kind` | check the typed OTP, go to step 3 |
| signup-kind | "Back" | `en-signup-otp` | back to step 2 |
| signup-kind | "Start" | `en-empty-jobs` | `POST /api/signup/verify { mobile, otp, kind, team_code?, trade? }` → session; go to `/jobs` (empty) |
| empty-jobs | "Type" | `en-type-mode` | open the type-instead mode of the voice dock |
| empty-jobs | "Speak" | `en-mic-permission` | first tap for a new account: show the "why the mic" explainer before the browser's permission prompt (in `en-imran-jobs` the same button goes straight to the voice loop) |
| empty-jobs | AvatarButton | none (a `<button>`) | open the account menu (as `en-imran-menu`) |

### 7.2 Form behaviour and states drawn

- **Mobile field**: `type="tel"`; placeholder "10 digits" only on login (the signup-name one has `placeholder=""`). Filled value drawn as `91234 56789`.
- **OTP boxes (login)**: four `type="tel"` inputs, one digit each, each with its own aria-label. Drawn state: all four filled + error (red `#d4354f` 1px borders on all four boxes, ErrorLine under them). The entered digits stay visible after the error.
- **OTP input (sign-up)**: one normal 56px TextField, `type="tel"`, drawn filled with the OTP shown in the card above.
- **Kind cards**: single choice of three; exactly one selected (drawn: "Join a team"). Selected state = teal 2px border + `#ecf4f3` fill + filled RadioDot; choosing "Join a team" reveals the Team code field inside the card. "Alone" and "Start a team" reveal nothing in the artboard.
- **StepMeter**: 1, 2 or 3 filled segments for steps 1, 2, 3.
- **Primary buttons**: only the enabled default state is drawn.
- **Toggles / aria-pressed**: none in these six artboards. There is no language toggle on any signed-out mobile screen.

### 7.3 Global CSS rules (`<helmet><style>`, identical in all six)

```
body{margin:0}
a{color:#0c615a}a:hover{color:#0a4f49}
textarea::placeholder,input::placeholder{color:#707070}
```
- Links default to `#0c615a` and turn `#0a4f49` on hover. BackLink, PrimaryButton, TypeButton and MicButton set their own inline `color`, which wins over both rules (so they do not change on hover); only the "Sign up" link shows the hover colour.
- Placeholder colour `#707070`.
- No focus, active or disabled rules exist anywhere in these artboards.

### 7.4 Artboard script

`renderVals()` only computes the colour holes of section 0 from the `primary` prop (options offered in the editor: `#0f766e`, `#7d52f4`, `#2563eb`, `#be185d`; default `#0f766e`). No behaviour, no state, no conditionals. `$preview` is `{ width: 390, height: 844 }`.

### 7.5 States the backend can produce that are NOT drawn (need the drawn patterns reused)

`POST /api/login`: `401 bad_login` (drawn), `429 slow_down` (with `Retry-After`), `400 bad_request`, network failure. `POST /api/signup`: `409 mobile_taken`, `400 bad_request` (bad number or name over 40 characters), `429`. `POST /api/signup/verify`: `401 bad_login` (OTP wrong or older than 10 minutes), `404 bad_team_code`, `409 mobile_taken`, `429`. Sign-up can also be switched off (`features` without `"signup"` in `GET /api/health`): then the "New here? Sign up" row should not be offered. Recommended: show each of these with ErrorLine (3.10) placed like on the otp screen (between the field and the primary button), and give the offending field the `1px solid #d4354f` border.

## 8. EN vs HI

`skeleton-diff` for all six artboards: "identical skeleton (tags, styles, sizes): only the text differs". Besides text nodes, the only attribute differences are the translated `placeholder` values ("10 digits" → "10 अंक", "Name" → "नाम"), the OTP `aria-label`s ("OTP digit n" → "OTP अंक n"), the `hi-` hrefs, `<html lang="hi">` and the " · हिं" suffix of the document title. No font-size, width or wrapping overrides for Hindi.

Text points worth knowing:

- Hindi is deliberately mixed-script: "Login करें", "Sign up करें", "OTP लें", "OTP डालें", "आपका नकली OTP", "Team शुरू करें", "Team में जुड़ें", "Team code", "Manager का दिया code डालें।", "हर वाक्य एक पूरा job save करता है।", "अभी कोई job नहीं", "Mic दबाइए …", "तुरंत save हो जाएगा।". Keep the Latin words.
- "KaamKosh", "+91", "OTP" (field label), "Team code", "ABC-123" and the aria-label "Account menu" are the same in both languages.
- The signup-name back link is "Login" in Hindi, while the login heading and button are "Login करें".
- Word order: "For +91 90000 00001" → "+91 90000 00001 के लिए"; "Step 1 of 3" → "क़दम 1 / 3".
- Devanagari renders in Noto Sans Devanagari (second family in the root stack); the empty-state headline "अभी कोई job नहीं" asks for Instrument Serif, which has no Devanagari glyphs, so the Devanagari words fall back (to Georgia / the system serif or sans) while "job" is drawn in Instrument Serif. The artboard does nothing special about this.

## 9. Responsive notes

These are mobile artboards (390 px), meant for phones and tablets; the web artboards (`web-login`, `web-signup`, `web-empty`) cover desktop. What the CSS implies:

- The root is a fixed `width: 390px; height: 844px` box. In the app use `width: 100%; height: 100dvh` for the root on phones; every inner region is already fluid (flex: 1, grid `minmax(0, 1fr) 88px minmax(0, 1fr)`, full-width fields and buttons). Fixed-size pieces: BrandMark 40, OTP boxes 64 x 64 (row 292px, needs 292 + 48 = 340px of viewport), AvatarButton 48, TypeButton 56, MicButton 88, EmptyStatePanel disc 72.
- Every SheetBody is `overflow: hidden` because the artboard is a static picture. On shorter phones or with the keyboard up, the content (especially signup-kind with the expanded Team code field, about 670px of body in Hindi) will not fit: the SheetBody should scroll (`overflow-y: auto`) with the header fixed. On empty-jobs the SheetBody scrolls and the VoiceDock stays pinned (`flex: none`).
- Add safe-area insets (top of the dark header, bottom of the sheet / VoiceDock): not drawn.
- Tablet widths: nothing in these artboards says how the 390 column behaves on a 768-1023px screen. The `laptop` artboard ("Laptop · same column, silent", another spec) shows the canvas's own answer for a wide viewport: backdrop `background: #f5f5fc` (T: `surface-page`), the column `width: 390px` centred with `box-shadow: 0 0 0 1px #ebebeb`. `Main.dc.html` says: "Phone-width screens, 390 px; a wide screen shows the same column centred."
- The existing app switches layouts at `(min-width: 1024px)` (`frontend/src/layouts/useIsWide.js`).

## 10. Open questions

1. **Tablet rendering of the mobile design.** Stretch the column to the full tablet width, or keep a 390px column centred on `#f5f5fc` with the 1px `#ebebeb` outline as the `laptop` artboard draws? And is 1024px the phone+tablet / web boundary? (The request says mobile designs for tablet and mobile, web designs for web screens; the artboards do not define a breakpoint.)
2. **Trade is not asked anywhere in the drawn sign-up**, yet empty-jobs shows "Electrician" in the header and `POST /api/signup/verify` takes `trade` (default `"general"` = "Other work"). The current app asks the trade on step 3 for solo and new-team sign-ups; the design's step 3 has no trade picker. Also `GET /api/me` (`Me`) does not return the shop's trade at all, so the TradeLine has no data source today.
3. **No Hisaab pill in the empty-jobs header**, while `imran-jobs` (also a solo electrician) has one. Is the pill hidden until the first job exists, or was it just left out of this artboard?
4. **"Get OTP" has no server call.** `POST /api/login` takes mobile and OTP together and no OTP is sent; the button only moves to the OTP screen. Should "Get OTP" validate the number (10 digits) and be disabled until then? The disabled look is not drawn.
5. **Undrawn control states**: PrimaryButton hover / pressed / disabled / busy; focus ring for inputs, OTP boxes, kind cards and buttons (Tessera `focus` = solid 2px outline, 2px offset, in the primary colour, presumably teal `#0f766e`; inputs carry `outline-offset: -2px`); InputShell error border; OTP boxes in their normal (non-error) and focused states (assumed `1px solid #8f8f8f`). Tessera's `primary-hover` / `primary-pressed` are violet and have no teal counterpart in the artboard script.
6. **Undrawn error screens** (section 7.5): number already has an account, team code not found, too many tries (wait n minutes), bad number, expired pretend OTP, wrong OTP typed on sign-up step 2, no network. Wording exists in today's `frontend/src/strings/start.js` but is not in the canvas; placement and copy need confirming.
7. **OTP entry differs between login and sign-up**: four 64px boxes on login, one plain 56px text field on sign-up. Intentional? Also, does login auto-submit on the fourth digit (today's app does) given the explicit "Log in" button?
8. **Login OTP shown in clear**: the boxes are `type="tel"` with visible digits (today's app masks them).
9. **Team code format**: drawn `MSC-482` / placeholder `ABC-123` (3 + hyphen + 3), while the server generates six characters without a hyphen and never uses `I`, `O`, `0`, `1` (the placeholder contains `1`). Should the app display and accept codes as `XXX-XXX` (the server already ignores hyphens and spaces) and auto-uppercase?
10. **"Start a team" outcome**: the card says "You become the manager and get a team code", but the next drawn screen (empty-jobs) is the solo Jobs screen reached from "Join a team" in the prototype. Where does a new manager land and where is the new team code shown (manager home? account menu?). Likewise a joiner lands on the shop's job cards, not on this solo empty state: the empty state for a technician / manager is not drawn on mobile.
11. **Language before login**: the canvas has no language picker on any signed-out screen (the toggle is only in the account menu, and in the web empty screen). Today's app forces a `/language` page first. Keep that page (undrawn), drop it and follow the browser language, or add a toggle somewhere on the login screen?
12. **Hindi aria-label "Account menu"** is left in English in the hi artboards (other hi aria-labels, e.g. "बंद करें", are translated). Translate or keep?
13. **Cross-artboard copy differences with the web set** (confirm which is right or keep both): mobile "You become the manager and get a team code." / "आप manager बनेंगे, आपको team code मिलेगा।" vs web "You become the manager and get a code." / "आप manager बनेंगे, code मिलेगा।"; mobile OTP aria-labels "OTP digit n" / "OTP अंक n" vs web "OTP n"; the web sign-up shows an extra helper "You join as a technician." that the mobile card does not.
14. **Mic permission explainer**: empty-jobs's Speak goes to `mic-permission`, imran-jobs's goes straight to the voice loop. Rule assumed: show the explainer only while the browser's microphone permission is still "prompt". Confirm.
15. **Selected KindCard grows by 2px** (2px border, same padding), so cards shift by a pixel when the selection changes. Reproduced as drawn unless told to compensate (e.g. 15px padding when selected).
16. **Body scrolling and safe areas** are not drawn (section 9); assumed: SheetBody scrolls, header and VoiceDock stay fixed, safe-area padding added.
17. **Instrument Serif has no Devanagari**: the Hindi empty-state headline will render in a fallback face. Accept, or choose a Devanagari display face?
18. **Phone number input formatting**: the value is drawn grouped `91234 56789`. Should the input format live as the person types (5 + 5), and is the placeholder on signup-name really empty (`placeholder=""`) while login shows "10 digits"?
