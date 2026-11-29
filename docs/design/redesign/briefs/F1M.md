# Brief F1M: the phone kit (`src/components/ts/m/`), its tests and its gallery section

Foundation step F1M of the KaamKosh frontend redesign. You work alone. Do the steps in order. Where this brief gives code, use that code; where it gives a decision, do not revisit it.

Paths used below (all absolute):

```
REPO = <repo>
FE   = <repo>/frontend
SP   = <scratch>
T    = <scratch>/tools
A    = docs/design/redesign/briefs/F1M-files
OUT  = <scratch>/tmp/F1M
```

`A` (the folder `F1M-files` beside this brief) is part of this brief. It holds every file you create, ready to copy, and the check script. Those files were written from the generated JSX of the artboards and were already proven before this brief was handed to you: with stand-ins for the F1A files, the 57 tests passed, Biome passed, and all 76 gallery checks matched the artboards in headless Chrome in English and in Hindi. Your job is to put them into the repository on top of the real F1A foundation, prove the same result there, and report. You do not redesign anything.

---

## 1. Goal

Create the phone-width kit: the sixteen part files of `src/components/ts/m/` plus the barrel, each lifted verbatim from an artboard; one test file for their behaviour; and the phone section of the DEV-only kit gallery at `/dev/kit`, which draws every part in every variant with the artboards' sample words in both languages so that each part can be compared, element by element, with the artboard element it was lifted from.

This step reproduces no whole screen. It reproduces parts of these artboards (each `en-` and `hi-`), all shown at `http://localhost:5173/dev/kit` with no login. A frame is one labelled box of the gallery (`<section aria-label="kit m/<frame>">`).

| Artboards (`canvas/`) | Gallery frame | State / address | Kit parts proven there |
|---|---|---|---|
| `en-login.dc.html`, `hi-login.dc.html` | `brand`, `login` | `/dev/kit` | BrandHeader, BrandMark40, PageTitle24, MField, MPhoneField (empty), MButton primary 56 |
| `en-otp`, `hi-otp` | `otp` | `/dev/kit` | MBackLink, MErrorLine |
| `en-signup-name`, `hi-signup-name` | `signup-name` | `/dev/kit` | MField, MTextInput, MPhoneField (filled, with helper) |
| `en-mic-permission`, `hi-mic-permission` | `perm` | `/dev/kit` | SheetTitle22 (centre), MButton primary 56 and secondary 56 with icons, stacked |
| `en-raju-job141`, `hi-raju-job141` | `job-shop` | `/dev/kit` | MBadge (success, neutral, info, primary), MRowList 4, MFieldRow, SectionTitle17 top 6, MNote (success, neutral) |
| `en-imran-job`, `hi-imran-job` | `job-solo` | `/dev/kit` | MIconButton ghost40, SectionTitle17 top 4, MRowList 2, MVisitRow |
| `en-imran-pending`, `hi-imran-pending` | `pending` | `/dev/kit` | MetricLg, MButton secondary 48, MCard 16/12 |
| `en-imran-jobs`, `hi-imran-jobs` | `jobs-solo` | `/dev/kit` | PageTitle22, MPendingBanner (12px 16px), MCard 16/4 |
| `en-raju-jobs`, `hi-raju-jobs` | `jobs-shop` | `/dev/kit` | ListTitle22, MJobCard (new; waiting for parts and late) |
| `en-imran-hisaab`, `hi-imran-hisaab` | `hisaab-solo` | `/dev/kit` | CardHead, CardTitle17, CardSubtitle16, MCard 20/8 and 20/14, MetricLg tabular, MetricMd, MPendingRow, MLegend, MMonthBarRow 56, MRankBarRow, MButton primary 56 as a link with an icon |
| `en-meena-hisaab`, `hi-meena-hisaab` | `hisaab-shop` | `/dev/kit` | MMonthBarRow 80 |
| `en-meena-home`, `hi-meena-home` | `home` | `/dev/kit` | MCard 16/10, MButton secondary 48 (content width, flex, block), MButton primary 56 with icon, MBadge warning, MPendingBanner (14px 16px) |
| `en-raju-mera-kaam`, `hi-raju-mera-kaam` | `mywork` | `/dev/kit` | MButton secondary 48 as an `<a>`, MRowList 2, MBadge info (`user-check`) |
| `en-raju-passport`, `hi-raju-passport` | `passport` | `/dev/kit` | MCard 14/2 and 20/6, MRankBarRow without an amount |
| `en-network`, `hi-network` | `reply-network` | `/dev/kit` | ReplyHead56 danger, ReplyLine 18, MButton secondary 56 flex + primary 56 flex |
| `en-imran-history`, `hi-imran-history` | `reply-history-solo` | `/dev/kit` | HeardLine, ReplyHead56 info, ReplyLine 19, SpeakingRow, MButton primary 56 flex alone |
| `en-salim-history`, `hi-salim-history` | `reply-history-shop` | `/dev/kit` | ReplyHead56 with subtitle, MNote primary |
| `en-replies`, `hi-replies` | `reply-pick` | `/dev/kit` | PickList, PickRow, MBadge neutral chips, MButton secondary 48 flex + primary 48 flex |
| `en-type-mode`, `hi-type-mode` | `dock-type` | `/dev/kit` | MField gap 6, MTextArea, MIconButton square56 |
| `en-reply-saved`, `hi-reply-saved` | `sheet-saved` | `/dev/kit?m=sheet-saved` | MBottomSheet gap 16, MGrabber, the scrim, and a whole saved reply built from kit parts |
| `en-meena-job137`, `hi-meena-job137` | `sheet-reason` | `/dev/kit?m=sheet-reason` | MBottomSheet gap 14, SheetTitle22, MButton secondary 56 left-aligned, MButton ghost 48 |

Logins: none. Language: `--lang en` or `--lang hi` of the capture tool (it writes `kk.lang` to localStorage before the page loads).

---

## 2. Before you start

### 2.1 Read (in this order; nothing else is needed)

1. `$T/README.md`, whole file (40 lines): the two helper tools.
2. `$SP/specs/ARCHITECTURE.md` section 1.2 (lines 24 to 38): the eight conventions for style objects. The files in `A` already follow them; you need them only if a check sends you to correct a value.
3. `$SP/specs/ARCHITECTURE.md` section 1.5, the table of `kk-` classes (lines 229 to 249): what each class this kit puts on its elements does.
4. `$SP/specs/ARCHITECTURE.md` section 10, item 18 (line 903): the one look for undrawn states (hover, pressed, focus, disabled, busy).
5. This brief, whole.

You do NOT need to read the design specs or regenerate artboard JSX to do this step. The commands in 2.2 exist so that you have the generated JSX at hand if a check fails.

### 2.2 Commands to run first

Shell variables do not survive from one command to the next. So first create the folder `<scratch>/tmp/F1M` and, with your file-writing tool, the file `<scratch>/tmp/F1M/env.sh` with exactly these seven lines:

```sh
export REPO=<repo>
export FE=$REPO/frontend
export SP=<scratch>
export T=$SP/tools
export A=$SP/specs/briefs/F1M-files
export OUT=$SP/tmp/F1M
export BOARDS=$SP/tmp/briefs/F1M/cap/boards
```

Every bash block of this brief starts with the line that loads that file; keep that line whenever you run a block or a part of one.

Then generate the JSX and the paired texts of the 21 source artboards (for reference while you work):

```bash
. <scratch>/tmp/F1M/env.sh
mkdir -p $OUT/jsx $OUT/texts
cd $REPO/canvas
for b in login otp signup-name mic-permission raju-job141 imran-job imran-pending imran-jobs raju-jobs \
         imran-hisaab meena-hisaab meena-home raju-mera-kaam raju-passport network imran-history \
         salim-history replies type-mode reply-saved meena-job137; do
  node $T/artboard.mjs jsx en-$b.dc.html > $OUT/jsx/en-$b.jsx
  node $T/artboard.mjs jsx hi-$b.dc.html > $OUT/jsx/hi-$b.jsx
  node $T/artboard.mjs texts $b > $OUT/texts/$b.txt
done
ls $A   # must list: assumed-F1A  kitcheck-m.mjs  src
```

If `$A` is missing or empty, stop and report: this brief is incomplete without it.

### 2.3 Confirm that step F1A is in place

F1M is built on F1A (stylesheet, tokens, fonts, Icon, tones, both-platform parts, formatters, `strings/base.js`, the gallery shell). Run every check below from `$FE`. **If a file or an export is missing, stop and report it. Do not create it, and do not edit any F1A file.**

```bash
. <scratch>/tmp/F1M/env.sh
cd $FE
for f in src/components/ts/Icon.jsx src/components/ts/iconNodes.js src/components/ts/tokens.js \
         src/components/ts/Modal.jsx src/strings/base.js src/index.css src/lib/format.js; do
  test -f $f && echo "ok   $f" || echo "MISSING $f"
done
grep -n "export function Icon" src/components/ts/Icon.jsx
grep -n "export const ICON_NODES" src/components/ts/iconNodes.js
grep -En "export const (TONE|SCRIM|FONT) " src/components/ts/tokens.js      # three lines
grep -n "export function Modal" src/components/ts/Modal.jsx
grep -En "export function (money|istDay|jobsCount|moneyJobs|dueText)\(" src/lib/format.js   # five lines
grep -Ec '"(brand\.name|brand\.tagline|status\.new|status\.in_progress|status\.waiting_parts|status\.completed|status\.late)"' src/strings/base.js   # 14 (7 keys x 2 languages)
for c in kk-btn-reset kk-hover-primary kk-hover-surface kk-disabled kk-scroll kk-safe-top kk-safe-bottom kk-sheet-up data-still; do
  grep -q "$c" src/index.css && echo "ok   $c" || echo "MISSING class $c"
done
grep -rn "dev/kit" src | grep -v "components/ts/m/"     # the DEV-only route and the gallery shell
```

The `grep` lines only help you look. What counts is that the import works, and the two `node` probes below and the tests of section 8 prove that. An export written in another form (for example `export const dueText = (…) =>` or a re-export) is present, not missing.

Then check the tone table and what the formatters return (a wrong value here is a foundation issue: note it for the hand-over and carry on; do not edit `tokens.js` or `format.js`):

```bash
. <scratch>/tmp/F1M/env.sh
cd $FE && node -e 'import("./src/components/ts/tokens.js").then((m) => console.log(Object.keys(m.TONE).join(","), "|", m.SCRIM, "|", m.FONT, "|", JSON.stringify(m.TONE.neutral)))'
# expected: success,info,warning,danger,primary,neutral | rgba(16,16,16,0.5) | Inter, 'Noto Sans Devanagari', system-ui, sans-serif | {"soft":"var(--surface-subtle)","line":"var(--line)","text":"var(--ink-muted)"}
cd $FE && node -e '
import("./src/lib/format.js").then((f) => {
  const now = new Date("2026-11-28T09:40:00Z");
  console.log([
    f.money(1450), f.jobsCount("en", 1), f.jobsCount("en", 2), f.jobsCount("hi", 2),
    f.moneyJobs("en", 1450, 2), f.moneyJobs("hi", 9300, 4),
    f.dueText("en", "2026-11-29", now, { phrase: true }), f.dueText("hi", "2026-11-29", now, { phrase: true }),
    f.dueText("en", "2026-11-28", now, { phrase: true }), f.dueText("hi", "2026-11-28", now, { phrase: true }),
    f.dueText("en", "2026-11-30", now, { phrase: true }), f.dueText("hi", "2026-11-30", now, { phrase: true }),
    f.dueText("en", "2026-11-26", now, { phrase: true }), f.dueText("hi", "2026-11-26", now, { phrase: true }),
    f.dueText("en", "2025-11-26", now, { phrase: true }), f.istDay(now),
  ].join("\n"));
});'
```

Expected from the second command, line by line:

```
₹1,450
1 job
2 jobs
2 job
₹1,450 · 2 jobs
₹9,300 · 4 job
Due tomorrow
कल तक
Due today
आज तक
Due Mon
सोम तक
Due Nov 26
26 नवंबर तक
Due Nov 26
2026-11-28
```

Last, record the test baseline before you add anything, and keep the "Tests N passed" line for the hand-over:

```bash
. <scratch>/tmp/F1M/env.sh
cd $REPO && npm test -w frontend 2>&1 | tail -6
```

### 2.4 Find the gallery placeholder that F1A left for you

F1A created the gallery shell (the component the `/dev/kit` route renders) and two empty section placeholders, one for the phone kit (yours) and one for the web kit (F1W's). The last `grep` of 2.3 shows the route and the shell. Open the shell file; it imports the two placeholders. Yours is the one for the phone ("m" / "mobile") section. Write down its path, its export (default or named, and the name) and its props. You will replace its body in step 6.19 and change nothing else about it.

If the shell imports no phone placeholder, or there is no `/dev/kit` route, do steps 6.1 to 6.18 and section 8, skip 6.19 and the gallery checks of section 9, and report "gallery not mounted: F1A left no phone placeholder" in the hand-over.

---

## 3. Files you own

All paths are relative to `$FE`. "Create" means copy from `$A` (step 6.1), then prove.

| Path | Action | Content |
|---|---|---|
| `src/components/ts/m/MButton.jsx` | create | `MButton`: primary / secondary / ghost, 56 / 48, flex, left-aligned, icon, link or button, busy and disabled |
| `src/components/ts/m/MIconButton.jsx` | create | `MIconButton`: `ghost40` (pencil), `square56` (mic) |
| `src/components/ts/m/MBadge.jsx` | create | `MBadge`: the 32px badge in six tones |
| `src/components/ts/m/MBackLink.jsx` | create | `MBackLink`: chevron + label link |
| `src/components/ts/m/MTitles.jsx` | create | `PageTitle24`, `PageTitle22`, `ListTitle22`, `SheetTitle22`, `SectionTitle17`, `CardTitle17`, `CardSubtitle16`, `CardHead` |
| `src/components/ts/m/MCard.jsx` | create | `MCard`: the seven drawn padding/gap pairs |
| `src/components/ts/m/MRowList.jsx` | create | `MRowList`, `MFieldRow`, `MVisitRow` |
| `src/components/ts/m/MJobCard.jsx` | create | `MJobCard`: a shop job as a link card |
| `src/components/ts/m/MPending.jsx` | create | `MPendingBanner`, `MPendingRow` |
| `src/components/ts/m/MMetric.jsx` | create | `MetricLg`, `MetricMd` |
| `src/components/ts/m/MBars.jsx` | create | `MRankBarRow`, `MMonthBarRow`, `MLegend` |
| `src/components/ts/m/MNote.jsx` | create | `MNote`: inline note in a tone |
| `src/components/ts/m/MSheet.jsx` | create | `MBottomSheet`, `MGrabber`, `ColumnHostContext`, `useColumnHost` |
| `src/components/ts/m/MReply.jsx` | create | `ReplyHead56`, `ReplyLine`, `SpeakingRow`, `HeardLine`, `PickList`, `PickRow` |
| `src/components/ts/m/MBrand.jsx` | create | `BrandMark40`, `BrandHeader` |
| `src/components/ts/m/MField.jsx` | create | `MField`, `MInputShell`, `MTextInput`, `MPhoneField`, `MErrorLine`, `MTextArea`, `mobileDigits` |
| `src/components/ts/m/index.js` | create | the barrel: every export above, by name |
| `src/components/ts/m/kit.m.test.jsx` | create | 57 behaviour tests of the kit and the gallery |
| `src/components/ts/m/gallery/MKitFrames.jsx` | create | `MKitFrames`: the 22 gallery frames |
| `src/components/ts/m/gallery/samples.js` | create | the gallery's sample words, English and Hindi (plain data) |
| the phone placeholder of the gallery shell, at the path F1A gave it (2.4) | rewrite its body only | renders `<MKitFrames />` |

You touch no other file.

Read-only neighbours you will be tempted to edit, and must not:

- `src/components/ts/Icon.jsx`, `iconNodes.js`, `tokens.js`, `Modal.jsx`, `Popover.jsx`, `Avatar.jsx`, `VisuallyHidden.jsx`, `useKeyboardInset.js`, `index.js` (F1A).
- `src/index.css`, `src/main.jsx`, `src/lib/format.js`, `src/lib/format.test.js`, `src/strings/base.js`, `src/strings/index.js`, `src/i18n/index.jsx` (F1A or kept code).
- The gallery shell and the `/dev/kit` route (F1A), and the web placeholder (F1W).
- Everything under `src/components/ts/w/` (F1W, being written at the same time as your step).
- `src/components/kk/**`, `src/strings/common.js` and the other old strings files, every old page and old test (they stay until F2 deletes them).
- `src/layouts/**`, `src/routes.jsx` (F2).
- `package.json`, `vite.config.js`, `biome.json`.

---

## 4. Contracts you consume

Everything here exists before you start (F1A, or code that was already in the app). The signatures are what the files in `$A` were written and proven against; `$A/assumed-F1A/` holds the stand-ins that were used (`Modal.jsx`, the format additions, the strings keys, the CSS classes) for reference. They are NOT to be copied into the repository.

### 4.1 Components and constants

| Import | Signature | What it gives |
|---|---|---|
| `import { Icon } from "@/components/ts/Icon.jsx"` | `Icon({ name, size = 24, stroke = "currentColor", strokeWidth = 2, fill = "none", style })` | an `<svg aria-hidden="true">` with `width`/`height` = `size`, `viewBox="0 0 24 24"`, round caps and joins, `style={{ flex: "none", ...style }}`, the paths of `ICON_NODES[name]`; nothing for an unknown name |
| `import { ICON_NODES } from "@/components/ts/iconNodes.js"` | `{ [name]: [[tag, attrs], ...] }`, 40 names | used by the test file only, to read an icon's name back from its paths |
| `import { TONE, SCRIM, FONT } from "@/components/ts/tokens.js"` | `TONE[tone] = { soft, line, text }` for `success, info, warning, danger, primary, neutral` (each a `var(--…)` string); `SCRIM = "rgba(16,16,16,0.5)"`; `FONT = "Inter, 'Noto Sans Devanagari', system-ui, sans-serif"` | badge, note and reply-head colours; the scrim fill; the gallery's font |
| `import { Modal } from "@/components/ts/Modal.jsx"` | `Modal({ open, onClose, host, label, labelledBy, scrim, scrimTap = "close", children })` | see 4.2 |
| `import { Link, useSearchParams } from "react-router-dom"` | router 7 | links; the gallery's `?m=` |

### 4.2 `Modal`: what `MBottomSheet` relies on

1. Closed (`open` false): it renders nothing.
2. Open: it portals into `host` (an element), or into `<body>` when `host` is null or undefined, first a scrim element carrying `style={scrim}`, then the dialog.
3. The dialog element has `role="dialog"`; its accessible name is `label` (aria-label) or the element whose id is `labelledBy` (aria-labelledby).
4. `children` is exactly ONE element (the sheet `<div>`). Modal either makes that element the dialog itself (Radix `asChild`) or wraps it in an element of its own that has no size, position, padding, border or background.
5. Escape calls `onClose`. A pointer-down on the scrim calls `onClose` when `scrimTap` is `"close"` and does nothing when it is `"none"`.
6. Focus is trapped inside while open and returns to where it was on close.

`MBottomSheet` passes `scrim = { position: "absolute", inset: "0", background: SCRIM }`. If the real `Modal` breaks one of points 1 to 5, a test of the `MBottomSheet` group in section 8 fails: report which point, with the test name, as a foundation issue; do not edit `Modal.jsx` and do not weaken the test.

### 4.3 Hooks and helpers that were already in the app

| Import | Signature | Returns |
|---|---|---|
| `import { useT, useLang, pickLine, LanguageProvider } from "@/i18n/index.jsx"` | `useT()` -> `t(key, vars)`; `useLang()` -> `{ lang: "hi" \| "en", chosen, setLang }`; `pickLine(lang, line)`; `LanguageProvider({ initial, children })` | `t` looks a key up in the screen language, falls back to Hindi, then to the key itself, and fills `{name}` holes from `vars`. `pickLine` gives `line[lang]` of a `{ hi, en }` pair, a plain string as is, `""` for null |
| `import { money, istDay } from "@/lib/format.js"` | `money(amount)` -> `"₹1,450"`; `istDay(dateOrIso)` -> `"YYYY-MM-DD"` (India day) | |
| `import { jobsCount, moneyJobs, dueText } from "@/lib/format.js"` (F1A) | `jobsCount(lang, n)`; `moneyJobs(lang, amount, n)`; `dueText(lang, due, now, { phrase })` | exactly the sixteen lines of 2.3 |

### 4.4 Data shape used by `MJobCard`: `JobSummary`

One row of `GET /api/jobs` (seam call `api.jobs()`, hook `useJobs()` of F3; the kit does not call either: the page passes the row in). Real payload, trimmed to what the card reads:

```json
{ "id": 35, "number": 139, "customer": "Khan sahab", "customer_hi": "खान साहब",
  "vehicle": "Splendor", "vehicle_hi": "स्प्लेंडर", "status": "waiting_parts",
  "due": "2026-11-27", "assignee": "Deepak", "assignee_hi": "दीपक", "overdue": true,
  "work": { "hi": "ब्रेक से आवाज़ आ रही है", "en": "Noise from the brakes" } }
```

| Field | Type | Null? | Hindi twin | Used as |
|---|---|---|---|---|
| `id` | number | no | | link target `/jobs/<id>`, `data-job` |
| `number` | number | no | | the grey number |
| `customer` | string | yes | `customer_hi` (NOT used: names stay Latin in both languages, ARCHITECTURE 10.21) | first half of the title |
| `vehicle` | string | yes | `vehicle_hi` (not used) | second half of the title |
| `status` | `"new" \| "in_progress" \| "waiting_parts" \| "completed"` | no | | status badge, `data-status`; a completed job shows no due day |
| `due` | `"YYYY-MM-DD"` | yes | | `dueText(lang, due, now, { phrase: true })` |
| `assignee` | string | yes | `assignee_hi` (not used) | the `user` meta item |
| `overdue` | boolean | no | | the Late badge, `data-late` |
| `work` | `{ hi, en }` | yes | the pair itself | `pickLine(lang, work)` |

### 4.5 String keys (all in `src/strings/base.js`, F1A)

| Key | English | Hindi | Used by |
|---|---|---|---|
| `brand.name` | KaamKosh | KaamKosh | `BrandHeader` |
| `brand.tagline` | Manage work, remember work, prove work | काम संभालें, काम याद रखें, काम साबित करें | `BrandHeader` |
| `status.new` | New | नया | `MJobCard` |
| `status.in_progress` | In progress | काम चालू | `MJobCard` |
| `status.waiting_parts` | Waiting for parts | Parts का wait | `MJobCard` |
| `status.completed` | Completed | Complete | `MJobCard` |
| `status.late` | Late | Late | `MJobCard` |

Until F2 deletes the old `src/strings/common.js`, that file still defines `status.*` with the OLD words and wins in the loader's order (it sorts after `base.js`). So between F1 and F2 `MJobCard` shows, in Hindi, `पार्ट्स का इंतज़ार` and `लेट` instead of `Parts का wait` and `Late`, and in English `Done` for a completed job. This is expected and is not yours to fix; the tests and the checks of this brief are written around it (section 10).

Every other word a kit part shows is passed in by the page as a prop or as children.

### 4.6 CSS classes (all in `src/index.css`, F1A)

| Class | Rule | Put on |
|---|---|---|
| `kk-btn-reset` | `appearance:none;background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;text-align:inherit;cursor:pointer` | the `<button>` form of `MButton`, `MIconButton square56`, `SpeakingRow` (parts the artboards draw as `<a>` or `<div>`) |
| `kk-hover-primary` | hover and pressed fill of the primary colour | `MButton` primary |
| `kk-hover-surface` | hover and pressed fill `var(--surface-hover)` | `MButton` secondary and ghost, `MIconButton`, `PickRow`, `MJobCard`, `MPendingRow` |
| `kk-disabled` | `opacity:.5;cursor:not-allowed`, no hover | `MButton` while `disabled` or `busy` |
| `kk-scroll` | `overflow-y:auto!important` + hidden scrollbar + `.kk-scroll>*{flex-shrink:0}` | the sheet of `MBottomSheet` |
| `kk-safe-top` | `padding-top:calc(var(--pt) + env(safe-area-inset-top))!important` | `BrandHeader` (`--pt: 40px`) |
| `kk-safe-bottom` | `padding-bottom:max(var(--pb), env(safe-area-inset-bottom))!important` | the sheet of `MBottomSheet` (`--pb: 24px`) |
| `kk-sheet-up` | 200ms slide-up | the sheet of `MBottomSheet` |
| `html[data-still] *` | no animation, no transition | set by the captures of section 9 |
| `:focus-visible` (global) | `outline:2px solid var(--focus);outline-offset:2px` | every control, nothing to add |

---

## 5. Contracts you provide

This is the phone kit that every later brief (F2, F4, U1 to U5) is written against. It is final. Import everything from the barrel:

```js
import { MButton, MBadge, MCard /* … */ } from "@/components/ts/m/index.js";
```

Rules that hold for every part:

- No part takes a colour, a size in px, or a `className`. A new look is a new variant, added by the foundation, never by a unit.
- `style` (where listed) only adds layout that the parent's artboard markup puts on the part (`flex`, `alignSelf`, `margin`, `width`); it is spread last.
- `...rest` (where listed) goes to the root element (`id`, `data-*`, `aria-*`, event handlers).
- Variant values are strings (`"56"`, `"48"`, `"4"`, `"2"`); a number with the same digits is accepted.
- Words are never looked up inside a part, except the three places of 4.5: the page passes text in.
- Icons are passed by name (one of the 40 names of `ICON_NODES`); the part fixes size, stroke and stroke width.

### 5.1 `MButton` (`MButton.jsx`)

`MButton({ variant = "primary", size = "56", flex = false, align = "center", icon, to, state, as, busy = false, disabled = false, type = "button", style, onClick, children, ...rest })`

| Prop | Values | Effect |
|---|---|---|
| `variant` | `"primary"` teal with the primary shadow; `"secondary"` white, 1px line border, shadow-xs; `"ghost"` transparent, transparent border, no shadow | ghost exists at 48 only: `size` is ignored for it |
| `size` | `"56"` \| `"48"` | height 56px or 48px, nothing else changes |
| `flex` | boolean | prefixes `flex: 1 1 0` (two buttons sharing a row; one button filling a `display: flex` row) |
| `align` | `"center"` \| `"start"` | `"start"` appends `justify-content: flex-start` (the reason options) |
| `icon` | icon name | 20px, stroke 2, white on primary, `var(--ink)` otherwise, before the label, gap 8 |
| `to`, `state` | router target and state | renders a router `Link` |
| `as` | element or component, for example `"a"` with `href`, `target`, `rel` in `rest` | renders that element; ignored when `to` is given |
| `busy` | boolean | stops the tap, `aria-busy="true"`, class `kk-disabled` |
| `disabled` | boolean | stops the tap, class `kk-disabled`; a `<button>` gets `disabled`, a link gets `aria-disabled="true"`, `tabIndex -1` and does not navigate |
| `type` | `"button"` \| `"submit"` | for the `<button>` form |

Element: `<button type="button" class="kk-btn-reset …">` unless `to` or `as`. Width: it is `inline-flex`; in a flex column it stretches to the column (block button), in a row it is as wide as its content unless `flex`. Attributes: `data-variant`, `data-size` (`"48"` for ghost). Classes: `kk-hover-primary` (primary) or `kk-hover-surface` (secondary, ghost); `kk-disabled` instead of the hover class while disabled or busy.

Drawn combinations: primary 56 block / flex / with and without icon; secondary 56 block, flex, left-aligned; secondary 48 block, flex, content width; primary 48 flex; ghost 48 block. Action rows are the page's: `display: flex; gap: 12px` (reply sheet), `display: flex; flex-direction: column; gap: 10px` (stacked), `display: flex; gap: 10px` (cost request card, type dock).

### 5.2 `MIconButton` (`MIconButton.jsx`)

`MIconButton({ variant = "ghost40", icon, label, to, state, style, ...rest })`

| `variant` | Box | Default icon | Element |
|---|---|---|---|
| `"ghost40"` | 40 x 40, margin `-8px -8px -8px 0`, radius 8, transparent, no border | `pencil` 18 / 1.75 / `var(--ink-muted)` | `<button type="button">` |
| `"square56"` | 56 x 56 + 1px border = 58 outside, radius 8, white, 1px line border, shadow-xs | `mic` 24 / 1.75 / `var(--ink)` | `<button type="button" class="kk-btn-reset">` |

`label` is required: it is the `aria-label` (from the page's strings). `icon` replaces the default glyph at the variant's size and stroke. With `to` it is a router `Link`. `disabled`, `onClick` go through `rest`. Attribute `data-variant`; class `kk-hover-surface`.

### 5.3 `MBadge` (`MBadge.jsx`)

`MBadge({ tone = "neutral", icon, style, children, ...rest })`: a `<span data-tone>`; height 32 (border-box), padding `0 10px`, radius 6, 1px border, 16px / 500, nowrap; tones `"success" | "info" | "warning" | "danger" | "primary" | "neutral"` from `TONE` (an unknown tone draws neutral); `icon` 16px, stroke 2, in the tone's text colour. Badge rows are the page's: `display: flex; flex-wrap: wrap; gap: 6px`.

Drawn pairs of tone and icon, for the pages that word them: New = info + `plus`; In progress = primary + `wrench`; Waiting for parts = warning + `package`; Late = danger + `triangle-alert`; Completed = success + `check`; Confirmed = success + `shield-check`; Paid = success + `wallet`; Pending = warning + `clock`; Repeat = neutral + `rotate-ccw`; Removed = neutral + `x`; Self recorded = info + `user-check`; Employer attested = success + `shield-check`; Cost request = warning + `indian-rupee`; Pretend = warning + `triangle-alert`; neutral chips of a new-job reply: `user` + assignee, `calendar` + due.

### 5.4 `MBackLink` (`MBackLink.jsx`)

`MBackLink({ to, state, children, ...rest })`: a router `Link`, `align-self: flex-start`, 48px high with margins `-8px 0 -4px -6px`, `chevron-left` 22 / 1.75, 16px / 500 ink. Always the first child of a page body.

### 5.5 Titles (`MTitles.jsx`)

| Export | Element | Style | Where |
|---|---|---|---|
| `PageTitle24({ children, ...rest })` | `h1` | 24px, line-height 1.3, 600, ink, margin 0 | pushed pages, every start page |
| `PageTitle22({ children, ...rest })` | `h1` | 22px, line-height 1.3, 600, ink, margin 0 | root pages: solo Jobs, manager Home |
| `ListTitle22({ count, children, ...rest })` | `h1` | 22px, 600, margin 0, NO line-height, NO colour; `count` drawn as `" · {count}"` in a span `color: var(--ink-muted); font-weight: 500`; left out when `count` is null or undefined | the shop's "Open jobs · 7" |
| `SheetTitle22({ center = false, children, ...rest })` | `h2` | 22px, 600, margin 0; `center` adds `text-align: center` | bottom sheets; pass `id` and name the sheet with `labelledBy` |
| `SectionTitle17({ top = "4", children, ...rest })` | `div` | 17px, 600, `margin-top: 4px` (`top="4"`) or `6px` (`top="6"`) | "Earlier here · 2" (4), "Updates" (6) |
| `CardTitle17({ children, ...rest })` | `span` | 17px, 600 | card titles |
| `CardSubtitle16({ children, ...rest })` | `span` | 16px, `var(--ink-muted)` | under a card title |
| `CardHead({ title, subtitle })` | `div` | `display: flex; flex-direction: column; gap: 2px` holding `CardTitle17` and, when given, `CardSubtitle16` | Hisaab and passport cards |

### 5.6 `MCard` (`MCard.jsx`)

`MCard({ pad = "16", gap = "12", as = "div", style, children, ...rest })`: white, 1px line border, radius 12, flex column. Allowed `pad`/`gap` pairs only: `16/4` (a day of jobs), `16/12` (pending job, my-work counts), `16/10` (awaiting OK, cost request), `20/8` (Hisaab earned; spent and kept), `20/14` (chart cards, passport work by type), `20/6` (passport recent work), `14/2` (passport count). Any other pair draws `16/12` and logs a console error in DEV. Attribute `data-card="<pad>/<gap>"`.

### 5.7 Row lists (`MRowList.jsx`)

- `MRowList({ pad = "4", style, children, ...rest })`: 1px line border, radius 12; `pad="4"` = padding `4px 16px` with an inner flex column (field rows); `pad="2"` = padding `2px 16px`, children directly inside (visit rows, My work rows). Attribute `data-list`.
- `MFieldRow({ label, first = false, children, ...rest })`: `display: flex; gap: 12px; padding: 10px 0; align-items: baseline`, with `border-top: 1px solid var(--line)` unless `first`; label `<span>` 104px wide, 16px muted; value `<span>` `flex: 1; min-width: 0`, 16px / 500 ink, holding `children` (text, an `MBadge`, or the page's own content such as text + `MIconButton`).
- `MVisitRow({ date, work, amount, first = false, ...rest })`: `display: flex; align-items: center; gap: 12px; padding: 10px 0`, top rule unless `first`; date cell 76px muted; work cell `flex: 1`, 16px / 500, wraps; amount 18px / 600 tabular nowrap, left out when `amount` is null, undefined or `""`. All three are ready-made text.

The caller passes `first` on the first row (`first={i === 0}`).

### 5.8 `MJobCard` (`MJobCard.jsx`)

`MJobCard({ job, to, state, now, ...rest })`: a router `Link` (default target `/jobs/${job.id}`) with `data-job`, `data-status`, `data-late="true"` when overdue, class `kk-hover-surface`. Content, each line left out when it has nothing to show: number + title (`customer · vehicle`, Latin in both languages); the work line (`pickLine(lang, job.work)`); meta row (`user` + assignee, `calendar` + `dueText(lang, job.due, now, { phrase: true })`, the due item only when `job.due` is set and the job is not completed); badge row: the status badge (`status.<status>`: new = info/`plus`, in_progress = primary/`wrench`, waiting_parts = warning/`package`, completed = success/`check`), then the Late badge (danger/`triangle-alert`, `status.late`) when `job.overdue`. `now` (a `Date`) is for tests.

### 5.9 Pending money (`MPending.jsx`)

- `MPendingBanner({ to, state, label, amount, jobs, pad = "12px 16px", ...rest })`: amber link, `clock` 22 / 1.75, `label` 16px / 500, value `moneyJobs(lang, amount, jobs)` 17px / 600 ("₹1,450 · 2 jobs" / "₹1,450 · 2 job"), `chevron-right` 20. `pad="14px 16px"` on the manager's Home, `"12px 16px"` everywhere else. `data-part="pending-banner"`.
- `MPendingRow({ to, state, label, amount, jobs, ...rest })`: white link card (padding `16px 20px`), 44px amber disc with `clock` 22 / 2, `label` 16px muted over `money(amount)` at 24/32, `jobsCount(lang, jobs)` muted on the right, `chevron-right` 20. `data-part="pending-row"`, class `kk-hover-surface`.

`label` is the page's word ("Pending money" / "पैसा बाक़ी"); `amount` is rupees (number), `jobs` a count (number).

### 5.10 Figures (`MMetric.jsx`)

`MetricLg({ tabular = false, children, ...rest })`: `<span>` 36/40, 600, letter-spacing -0.02em; `tabular` adds tabular figures (Hisaab yes, Pending page no). `MetricMd({ children, ...rest })`: `<span>` 24/32, 600, -0.01em, tabular.

### 5.11 Bars (`MBars.jsx`)

- `MRankBarRow({ label, count, amount, pct, ...rest })`: label (`flex: 1`, 16px / 500), `count` (ready-made text such as "5 jobs", muted), `amount` (ready-made text) in an 84px right-aligned 16px / 600 cell that stays, empty, when `amount` is not given (`data-part="amount"`); a 10px track with a teal fill `pct`% wide (`data-part="fill"`).
- `MMonthBarRow({ label, labelWidth = "56", earned, spent, earnedPct, spentPct, ...rest })`: month label 56px (`"56"`, solo Hisaab) or 80px (`"80"`, shop Hisaab); a teal 14px bar (`data-part="earned"`) over an orange one (`data-part="spent"`), each followed by its ready-made text in a 76px right-aligned tabular cell.
- `MLegend({ earned, spent })`: the two 12px swatches (teal, orange) with the page's words.

`pct` values are numbers from 0 to 100; they are rounded and clamped. The page computes them (`barPct` of F3).

### 5.12 `MNote` (`MNote.jsx`)

`MNote({ tone = "neutral", icon, children, ...rest })`: `<div data-tone>` with `display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 8px`, fill, 1px border and text in the tone, 16px, line-height 1.4; `icon` 18 / 1.75; `children` in a `<span>`. Drawn: success + `check` (cost request approved), neutral + `pencil` (amount changed), primary + `wrench` (latest update in a history reply). `info`, `warning`, `danger` exist with the same string for undrawn states.

### 5.13 Bottom sheet (`MSheet.jsx`)

- `MBottomSheet({ open, onClose, scrimTap = "close", gap = "16px", label, labelledBy, host, keyboardInset = 0, children })`: a modal dialog inside the phone column. Scrim `position: absolute; inset: 0; background: rgba(16,16,16,0.5)`; sheet `position: absolute; left: 0; right: 0; bottom: 0`, white, radius `16px 16px 0 0`, padding `10px 20px 24px`, shadow-md, flex column with `gap` `"16px"` (voice loop sheets) or `"14px"` (history reply of a shop, reason sheet). It draws `MGrabber` itself as its first child: pages start under it. Give `labelledBy` (the id of the title inside) or `label`; one of the two is required. `scrimTap="none"` makes the scrim inert. `keyboardInset` (px, from `useKeyboardInset()` of F1A) lifts the sheet above the on-screen keyboard. `host` overrides the column. Undrawn additions: `max-height: calc(100% - 48px)` with inner scrolling, the home-bar padding, the 200ms slide-up. The sheet element carries `data-part="sheet"`.
- `MGrabber()`: the 40 x 4 grey handle (`data-part="grabber"`, `aria-hidden`).
- `ColumnHostContext` (a React context, default `null`) and `useColumnHost()`: the element of the phone column. **The phone shell (F2, `MobileShell`) must provide it**: `<ColumnHostContext.Provider value={columnElement}>` around everything it renders, where `columnElement` is the root column `<div>` (`position: relative`), kept in state through a callback ref. Outside a provider the sheet is portalled into `<body>`.

### 5.14 Reply parts (`MReply.jsx`)

- `ReplyHead56({ tone = "info", icon, title, subtitle, id })`: `<div data-tone>` row (gap 14) with the 56px circle (58 outside with its 1px border) in the tone, icon 28 / 2 in the tone's text colour, title `<span>` 22px / 600 carrying `id`; with `subtitle` the title sits in a column over a 16px muted line. Tones: the six of `TONE`.
- `ReplyLine({ size = "19", children, ...rest })`: `<p>` margin 0, ink; `"19"` = 19px / 1.45 (replies), `"18"` = 18px / 1.5 (error lines such as No network).
- `SpeakingRow({ onStop, children, ...rest })`: `<button type="button" class="kk-btn-reset">` with `volume-2` 20 / 1.75 and the words passed as children ("Speaking · tap to stop"), 16px / 500 in the primary text colour; a tap calls `onStop`.
- `HeardLine({ children, ...rest })`: `mic` 18 / 1.75 + the sentence; `children` is the bare sentence (a string), the part adds the curly quotes. `data-part="heard"`.
- `PickList({ children, ...rest })`: `display: flex; flex-direction: column; gap: 8px`.
- `PickRow({ title, subtitle, onClick, ...rest })`: `<button type="button">`, min-height 56, padding `8px 14px`, radius 8, white, 1px line border, shadow-xs; title 16px / 600, subtitle 15px muted (left out when not given), `chevron-right` 18 / 1.75. Class `kk-hover-surface`.

### 5.15 Brand (`MBrand.jsx`)

`BrandMark40()`: the teal 40px square (radius 10) with the white `mic` 22 / 2. `BrandHeader()`: padding `40px 24px 32px`, the mark + "KaamKosh" 22px / 600, the tagline 16px `var(--on-shell-muted)`; white text, for the dark column; words from `brand.name`, `brand.tagline`; it carries `kk-safe-top` with `--pt: 40px` itself.

### 5.16 Fields (`MField.jsx`)

- `MField({ label, helper, error, gap = "8", children })`: a `<label>` (flex column, 16px / 500) around `label`, ONE control and, when given, `helper` (16px / 400 muted). `gap="6"` is the label over the text box of the type dock. `error`: any truthy value turns the control's border to `var(--danger-solid)` and sets `aria-invalid`; a non-empty string is also written in an `MErrorLine` rendered right AFTER the `<label>` as its sibling (so `MField` then returns two elements, and the page's own gap spaces them, as on `en-otp`).
- `MInputShell({ invalid, children })`: the 56px box (`display: flex`, 1px `var(--line-strong)` border, radius 8, overflow hidden, white) for a page's own input. `data-invalid="true"` in error.
- `MTextInput({ invalid, ...inputProps })`: the box with one `<input>` (type `"text"` unless given; 18px, padding `0 14px`, no border). Value, `onChange` (native event), placeholder, `ref`, `autoFocus`, `maxLength` go to the input.
- `MPhoneField({ value = "", onChange, invalid, ...inputProps })`: the box with the `+91` prefix and a `type="tel" inputMode="numeric" autoComplete="tel-national"` input. `value` is the bare digits (shown 5 + 5); `onChange(digits)` gets at most ten digits, cleaned by `mobileDigits`.
- `mobileDigits(text)`: digits only; a 12-digit number starting `91` loses the `91`, an 11-digit number starting `0` loses the `0`; at most ten digits.
- `MErrorLine({ icon = "triangle-alert", children, ...rest })`: `<div role="alert">`, 16px / 500 in `var(--danger-text)`, icon 18 / 1.75.
- `MTextArea({ invalid, ...textareaProps })`: `<textarea rows="3">`, full width, border-box, 17px / 24px, padding `12px 14px`, not resizable (98px high).

### 5.17 What is NOT in the phone kit (each belongs to the unit named in ARCHITECTURE.md 2.4, last paragraph)

StepMeter, KindCard, RadioDot, the four 64px OTP boxes, PretendOtpCard, the 16px paragraph (U1); listening, thinking and permission sheet content, the mic halo (U2); DayCard header and JobRow, the empty state, the "As said" box, the pending job card content, the editable-value wrapper around `MIconButton` (U3); timeline items, job header, stat triple, My work rows, passport parts (U4); today box, count tiles, confirm rows, chat parts (U5); the voice dock and its Type and Speak buttons (F4); the shell header, header pill and avatar button (F2).

### 5.18 Gallery and test hooks other steps may rely on

- `MKitFrames` (`src/components/ts/m/gallery/MKitFrames.jsx`): the phone section of `/dev/kit`; `?m=<frame>` draws one frame alone.
- `data-*` attributes listed above are stable test hooks: `data-variant`, `data-size`, `data-tone`, `data-card`, `data-list`, `data-job`, `data-status`, `data-late`, `data-invalid`, `data-part` = `pending-banner | pending-row | amount | fill | earned | spent | sheet | grabber | heard`.

---

## 6. Build steps

### 6.1 Copy the files

```bash
. <scratch>/tmp/F1M/env.sh
mkdir -p $FE/src/components/ts/m
cp -R $A/src/components/ts/m/. $FE/src/components/ts/m/
ls $FE/src/components/ts/m           # 16 part files, index.js, kit.m.test.jsx, gallery/
diff -r $A/src/components/ts/m $FE/src/components/ts/m && echo identical
```

If `src/components/ts/m/` already holds files (F1A may have left an empty barrel), the copy overwrites `index.js`: that is intended.

Steps 6.2 to 6.17 describe each part file: the artboard element it is lifted from (a quote of the generated JSX in `$OUT/jsx/`), its near-duplicates, its states, its accessibility, the old code it carries over, the gallery frame that proves it, and the complete file. The listing in each step is byte for byte the file you just copied; it is here so that you can read what you ship and so that a failed check can be traced. Do not retype the files.

Rules that hold for all of them (ARCHITECTURE.md 1.2):

- A style constant is the artboard's style string, property for property, in the artboard's order, with token variables where the generator prints them. Never "tidy" one. Two artboard strings that differ by one property are two constants.
- Biome formats long object literals one property per line. That is the only difference from the one-line objects the generator prints.
- Undrawn states come from classes only (4.6): hover and pressed = `kk-hover-*`; focus = the global ring; disabled and busy = `kk-disabled` (+ `aria-busy`). No part has a selected state.

### 6.2 `MButton.jsx`

Lifted from (generated JSX):

- primary 56, `en-mic-permission.jsx`: `<a href="en-listening.dc.html" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "56px", padding: "0 18px", boxSizing: "border-box", borderRadius: "8px", background: "var(--primary)", color: "#ffffff", border: "1px solid var(--primary)", boxShadow: "var(--shadow-primary)", … }}>` + `<Icon name="mic" size={20} stroke="#ffffff" strokeWidth={2} />` + `Allow mic`.
- secondary 56, same file: `<a href="en-type-mode.dc.html" style={{ …, background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--line)", boxShadow: "var(--shadow-xs)", … }}>` + `keyboard` icon + `Type instead`.
- flex pair, `en-reply-saved.jsx`: the two `<a>` inside `<div style={{ display: "flex", gap: "12px" }}>`, each string starting `flex: "1 1 0"`.
- secondary 48, `en-imran-pending.jsx`: `<button type="button" style={{ …, height: "48px", … }}>` + `check` icon + `Mark received`.
- primary 48, `en-replies.jsx`: the `OK` button of the first card (`height: "48px"`, `flex: "1 1 0"`).
- ghost 48, `en-meena-job137.jsx`: `<a … style={{ …, height: "48px", …, background: "transparent", color: "var(--ink)", border: "1px solid transparent", fontFamily: "inherit", … }}>Cancel</a>` (no `boxShadow`).
- left-aligned, `en-meena-job137.jsx`: the three reasons; the generator prints `justifyContent` twice in that object (`"center"` early, `"flex-start"` last). A JS object keeps one: the kit spreads `{ justifyContent: "flex-start" }` over the 56 string.

Near-duplicates kept apart: 56 vs 48 differ in `height` only; primary vs secondary differ in `background`, `color`, `border`, `boxShadow`; ghost has no `boxShadow` at all; `flex` and `align` are one declaration each.

States: hover / pressed by class; disabled and busy `kk-disabled`; no drawn pressed look. Accessibility: a real `<button type>`; a link when it navigates; `aria-busy`, `disabled` / `aria-disabled`. Carried over from the old `components/kk/Button.jsx`: `type="button"` only on the button form, polymorphic `as`.

Gallery: frames `login`, `otp`, `perm`, `pending`, `hisaab-solo`, `home`, `mywork`, `reply-network`, `reply-history-solo`, `reply-pick`, `dock-type`, `sheet-saved`, `sheet-reason`.

The complete file `src/components/ts/m/MButton.jsx`:

```jsx
// The phone-width button. Lifted from en-reply-saved (primary and secondary 56 side by side),
// en-mic-permission (56 stacked), en-imran-pending (secondary 48), en-replies (primary 48) and
// en-meena-job137 (ghost 48, and the left-aligned reasons).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

// en-mic-permission "Allow mic".
const PRIMARY_56 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "56px",
  padding: "0 18px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  color: "#ffffff",
  border: "1px solid var(--primary)",
  boxShadow: "var(--shadow-primary)",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};
// en-mic-permission "Type instead".
const SECONDARY_56 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "56px",
  padding: "0 18px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--surface)",
  color: "var(--ink)",
  border: "1px solid var(--line)",
  boxShadow: "var(--shadow-xs)",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};
// en-replies "OK" and en-imran-pending "Mark received": the 56 strings with height 48px.
const PRIMARY_48 = { ...PRIMARY_56, height: "48px" };
const SECONDARY_48 = { ...SECONDARY_56, height: "48px" };
// en-meena-job137 "Cancel": transparent, a transparent border, no shadow. Drawn at 48 only.
const GHOST_48 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "48px",
  padding: "0 18px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "transparent",
  color: "var(--ink)",
  border: "1px solid transparent",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const BY = {
  primary: { 56: PRIMARY_56, 48: PRIMARY_48 },
  secondary: { 56: SECONDARY_56, 48: SECONDARY_48 },
  ghost: { 56: GHOST_48, 48: GHOST_48 },
};
// en-reply-saved: the two buttons of an action row share the width.
const FLEX = { flex: "1 1 0" };
// en-meena-job137 reasons: the same string with this one declaration appended.
const START = { justifyContent: "flex-start" };

/**
 * MButton({ variant: "primary"|"secondary"|"ghost", size: "56"|"48", flex, align: "center"|"start",
 * icon, to, state, as, busy, disabled, type, style, children, ...rest }).
 * A <button type="button"> by default; with `to` a router Link; with `as` that element (as="a" href).
 * `ghost` is always 48 high. `icon` is an icon name, drawn 20px before the label.
 * `busy` and `disabled` both stop the tap; `busy` also says aria-busy.
 */
export function MButton({
  variant = "primary",
  size = "56",
  flex = false,
  align = "center",
  icon,
  to,
  state,
  as,
  busy = false,
  disabled = false,
  type = "button",
  style,
  onClick,
  children,
  ...rest
}) {
  const look = (BY[variant] ?? BY.primary)[size] ?? (BY[variant] ?? BY.primary)[56];
  const off = disabled || busy;
  const merged = {
    ...(flex ? FLEX : null),
    ...look,
    ...(align === "start" ? START : null),
    ...style,
  };
  const hover = variant === "primary" ? "kk-hover-primary" : "kk-hover-surface";
  const stateClass = off ? "kk-disabled" : hover;
  const marks = { "data-variant": variant, "data-size": variant === "ghost" ? "48" : String(size) };
  const inside = (
    <>
      {icon ? (
        <Icon
          name={icon}
          size={20}
          stroke={variant === "primary" ? "#ffffff" : "var(--ink)"}
          strokeWidth={2}
        />
      ) : null}
      {children}
    </>
  );

  if (to !== undefined || as) {
    const Tag = to !== undefined ? Link : as;
    const target = to !== undefined ? { to, state } : null;
    return (
      <Tag
        {...rest}
        {...target}
        {...marks}
        className={stateClass}
        style={merged}
        aria-disabled={off ? "true" : undefined}
        aria-busy={busy ? "true" : undefined}
        tabIndex={off ? -1 : rest.tabIndex}
        onClick={(event) => {
          if (off) event.preventDefault();
          else onClick?.(event);
        }}
      >
        {inside}
      </Tag>
    );
  }
  return (
    <button
      {...rest}
      {...marks}
      type={type}
      className={`kk-btn-reset ${stateClass}`}
      style={merged}
      disabled={off}
      aria-busy={busy ? "true" : undefined}
      onClick={onClick}
    >
      {inside}
    </button>
  );
}
```

### 6.3 `MIconButton.jsx`

Lifted from:

- `ghost40`, `en-imran-job.jsx`: `<button type="button" aria-label="Edit" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", margin: "-8px -8px -8px 0", border: "0", borderRadius: "8px", background: "transparent", cursor: "pointer" }}>` + `<Icon name="pencil" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />`.
- `square56`, `en-type-mode.jsx`: `<a href="en-raju-jobs.dc.html" aria-label="Speak instead" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "56px", height: "56px", flex: "none", borderRadius: "8px", border: "1px solid var(--line)", background: "var(--surface)", boxShadow: "var(--shadow-xs)", color: "var(--ink)" }}>` + `<Icon name="mic" size={24} stroke="var(--ink)" strokeWidth={1.75} />`.

Box-model trap: the artboard's `square56` is an `<a>` (content-box), so its box is 58 x 58 with the border; a `<button>` is border-box by browser default and would be 56 x 56. The kit therefore adds `boxSizing: "content-box"` to that one string (the only declaration the artboard lacks) and puts `kk-btn-reset` on it. `ghost40` is drawn as a `<button>` already: it gets no reset, so its default padding stays as on the artboard (it does not change the 40px box).

States: hover / pressed `kk-hover-surface`; `disabled` through `rest` (browser + `button:disabled` rule). Accessibility: `aria-label` from `label`, icon `aria-hidden`.

Gallery: `job-solo` (ghost40 inside a field row), `dock-type` (square56 beside Send).

The complete file `src/components/ts/m/MIconButton.jsx`:

```jsx
// The two phone icon-only buttons. Lifted from en-imran-job (the pencil beside a field value) and
// en-type-mode ("Speak instead" beside Send).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

// en-imran-job: drawn as a <button> (border-box by default), so it is 40px outside.
const GHOST_40 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "40px",
  height: "40px",
  margin: "-8px -8px -8px 0",
  border: "0",
  borderRadius: "8px",
  background: "transparent",
  cursor: "pointer",
};
// en-type-mode: drawn as an <a> (content-box), so it is 58px outside. A <button> is border-box
// by default: the last declaration keeps the drawn box. It is the only one the artboard lacks.
const SQUARE_56 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "56px",
  height: "56px",
  flex: "none",
  borderRadius: "8px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  color: "var(--ink)",
  boxSizing: "content-box",
};

const BY = {
  ghost40: { look: GHOST_40, icon: "pencil", size: 18, stroke: "var(--ink-muted)", reset: false },
  square56: { look: SQUARE_56, icon: "mic", size: 24, stroke: "var(--ink)", reset: true },
};

/**
 * MIconButton({ variant: "ghost40"|"square56", icon, label, to, state, disabled, style, ...rest }).
 * `label` is the aria-label (required, from strings). `icon` defaults to the drawn one: pencil
 * for ghost40, mic for square56. A <button type="button">, or a router Link with `to`.
 */
export function MIconButton({ variant = "ghost40", icon, label, to, state, style, ...rest }) {
  const spec = BY[variant] ?? BY.ghost40;
  const merged = style ? { ...spec.look, ...style } : spec.look;
  const glyph = (
    <Icon name={icon ?? spec.icon} size={spec.size} stroke={spec.stroke} strokeWidth={1.75} />
  );
  if (to !== undefined) {
    return (
      <Link
        {...rest}
        to={to}
        state={state}
        aria-label={label}
        data-variant={variant}
        className="kk-hover-surface"
        style={merged}
      >
        {glyph}
      </Link>
    );
  }
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      data-variant={variant}
      className={spec.reset ? "kk-btn-reset kk-hover-surface" : "kk-hover-surface"}
      style={merged}
    >
      {glyph}
    </button>
  );
}
```

### 6.4 `MBadge.jsx`

Lifted from `en-raju-job141.jsx`: `<span style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "32px", padding: "0 10px", boxSizing: "border-box", borderRadius: "6px", border: "1px solid var(--success-line)", background: "var(--success-soft)", color: "var(--success-text)", fontSize: "16px", fontWeight: "500", whiteSpace: "nowrap" }}>` + `<Icon name="check" size={16} stroke="var(--success-text)" strokeWidth={2} />` + `Completed`. The same string with the other tones' three colours: neutral (`Repeat`, same file), info (`New`), primary (`In progress`), warning (`Waiting for parts`, `en-raju-jobs.jsx`), danger (`Late`, `en-raju-jobs.jsx`).

Near-duplicate NOT merged into it: the web badge (24px high, 13px / 600) is `WBadge` of F1W. The badge icon is 16 / stroke 2; the same glyph in an error line is 18 / 1.75 (`MErrorLine`).

No states, not interactive. Gallery: `job-shop`, `home`, `mywork`, `reply-pick`, inside `jobs-shop` and `sheet-saved`.

The complete file `src/components/ts/m/MBadge.jsx`:

```jsx
// The 32px status badge of the phone-width design. Lifted from en-raju-job141 (Completed,
// Confirmed, Repeat), en-raju-jobs (New, In progress, Waiting for parts, Late) and en-signup-otp.
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

// One string for every tone: only the border, the fill and the text colour change.
const look = (c) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "32px",
  padding: "0 10px",
  boxSizing: "border-box",
  borderRadius: "6px",
  border: `1px solid ${c.line}`,
  background: c.soft,
  color: c.text,
  fontSize: "16px",
  fontWeight: "500",
  whiteSpace: "nowrap",
});

const BY = {
  success: look(TONE.success),
  info: look(TONE.info),
  warning: look(TONE.warning),
  danger: look(TONE.danger),
  primary: look(TONE.primary),
  neutral: look(TONE.neutral),
};

/**
 * MBadge({ tone: "success"|"info"|"warning"|"danger"|"primary"|"neutral", icon, style, children }).
 * A <span>. `icon` is an icon name, drawn 16px with stroke 2 in the tone's text colour.
 */
export function MBadge({ tone = "neutral", icon, style, children, ...rest }) {
  const key = BY[tone] ? tone : "neutral";
  return (
    <span {...rest} data-tone={key} style={style ? { ...BY[key], ...style } : BY[key]}>
      {icon ? <Icon name={icon} size={16} stroke={TONE[key].text} strokeWidth={2} /> : null}
      {children}
    </span>
  );
}
```

### 6.5 `MBackLink.jsx`

Lifted from `en-otp.jsx`: `<a href="en-login.dc.html" style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: "4px", height: "48px", margin: "-8px 0 -4px -6px", paddingRight: "8px", color: "var(--ink)", textDecoration: "none", fontSize: "16px", fontWeight: "500" }}>` + `<Icon name="chevron-left" size={22} stroke="var(--ink)" strokeWidth={1.75} />` + `Change number`. Identical on signup-name, imran-job, imran-pending, raju-job141, meena-overdue.

Carried over from the old `BackButton.jsx`: `state` goes to the Link. Gallery: `otp`, `pending`.

The complete file `src/components/ts/m/MBackLink.jsx`:

```jsx
// The back link at the top of a pushed phone page. Lifted from en-otp ("Change number").
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

const BACK = {
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  height: "48px",
  margin: "-8px 0 -4px -6px",
  paddingRight: "8px",
  color: "var(--ink)",
  textDecoration: "none",
  fontSize: "16px",
  fontWeight: "500",
};

/** MBackLink({ to, state, children }): a router Link with the 22px chevron and the label. */
export function MBackLink({ to, state, children, ...rest }) {
  return (
    <Link {...rest} to={to} state={state} style={BACK}>
      <Icon name="chevron-left" size={22} stroke="var(--ink)" strokeWidth={1.75} />
      {children}
    </Link>
  );
}
```

### 6.6 `MTitles.jsx`

Lifted from:

- `PageTitle24`, `en-imran-job.jsx`: `<h1 style={{ margin: "0", fontSize: "24px", lineHeight: "1.3", fontWeight: "600", color: "var(--ink)" }}>Sharma ji · Sector 12</h1>`.
- `PageTitle22`, `en-imran-jobs.jsx`: `<h1 style={{ margin: "0", fontSize: "22px", lineHeight: "1.3", fontWeight: "600", color: "var(--ink)" }}>Jobs</h1>`.
- `ListTitle22`, `en-raju-jobs.jsx`: `<h1 style={{ margin: "0", fontSize: "22px", fontWeight: "600" }}>{"Open jobs "}<span style={{ color: "var(--ink-muted)", fontWeight: "500" }}>· 7</span></h1>`.
- `SheetTitle22`, `en-meena-job137.jsx`: `<h2 style={{ margin: "0", fontSize: "22px", fontWeight: "600" }}>Why not?</h2>`; centred, `en-mic-permission.jsx`: the same with `textAlign: "center"`.
- `SectionTitle17`, `en-imran-job.jsx`: `<div style={{ fontSize: "17px", fontWeight: "600", marginTop: "4px" }}>Earlier here · 2</div>`; `en-raju-job141.jsx`: `<div style={{ fontSize: "17px", fontWeight: "600", marginTop: "6px" }}>Updates</div>`.
- `CardHead`, `en-imran-hisaab.jsx`: `<div style={{ display: "flex", flexDirection: "column", gap: "2px" }}><span style={{ fontSize: "17px", fontWeight: "600" }}>Month by month</span><span style={{ fontSize: "16px", color: "var(--ink-muted)" }}>Last 6 months</span></div>`.

Near-duplicates kept apart: 24 vs 22 (font-size); `PageTitle22` vs `ListTitle22` (the list title has no `lineHeight` and no `color`); section margin-top 4 vs 6; sheet title with and without `textAlign`.

Accessibility: `h1` once per page, `h2` for a sheet (give it an `id`). `SectionTitle17` stays a `<div>` as drawn.

Gallery: `login`, `otp`, `pending` (24); `jobs-solo`, `home` (22); `jobs-shop` (list); `perm`, `sheet-reason` (sheet); `job-solo`, `job-shop` (section); `hisaab-solo`, `passport`, `home` (card).

The complete file `src/components/ts/m/MTitles.jsx`:

```jsx
// The headings of the phone-width design. The near-duplicates stay apart on purpose:
// 24px pushed pages, 22px root pages, the 22px list title with no line-height, the sheet title.

// en-imran-job (h1 of every pushed page and of the start pages).
const PAGE_24 = {
  margin: "0",
  fontSize: "24px",
  lineHeight: "1.3",
  fontWeight: "600",
  color: "var(--ink)",
};
// en-imran-jobs "Jobs", en-meena-home "Home" (h1 of a root page).
const PAGE_22 = {
  margin: "0",
  fontSize: "22px",
  lineHeight: "1.3",
  fontWeight: "600",
  color: "var(--ink)",
};
// en-raju-jobs "Open jobs · 7": no line-height and no colour, unlike PAGE_22.
const LIST_22 = { margin: "0", fontSize: "22px", fontWeight: "600" };
const LIST_COUNT = { color: "var(--ink-muted)", fontWeight: "500" };
// en-meena-job137 "Why not?" (h2 of a bottom sheet).
const SHEET_22 = { margin: "0", fontSize: "22px", fontWeight: "600" };
// en-mic-permission: the same h2, centred.
const SHEET_22_CENTER = { margin: "0", fontSize: "22px", fontWeight: "600", textAlign: "center" };
// en-imran-job "Earlier here · 2".
const SECTION_17_TOP_4 = { fontSize: "17px", fontWeight: "600", marginTop: "4px" };
// en-raju-job141 "Updates".
const SECTION_17_TOP_6 = { fontSize: "17px", fontWeight: "600", marginTop: "6px" };
// en-imran-hisaab card headers.
const CARD_HEAD = { display: "flex", flexDirection: "column", gap: "2px" };
const CARD_TITLE_17 = { fontSize: "17px", fontWeight: "600" };
const CARD_SUBTITLE_16 = { fontSize: "16px", color: "var(--ink-muted)" };

/** PageTitle24({ id, children }): the <h1> of a pushed page and of every start page. */
export function PageTitle24({ children, ...rest }) {
  return (
    <h1 {...rest} style={PAGE_24}>
      {children}
    </h1>
  );
}

/** PageTitle22({ id, children }): the <h1> of a root page (solo Jobs, manager Home). */
export function PageTitle22({ children, ...rest }) {
  return (
    <h1 {...rest} style={PAGE_22}>
      {children}
    </h1>
  );
}

/**
 * ListTitle22({ count, id, children }): the <h1> of the shop's job list, "Open jobs · 7".
 * `count` is a number; with null or undefined the grey part is left out.
 */
export function ListTitle22({ count, children, ...rest }) {
  if (count === null || count === undefined) {
    return (
      <h1 {...rest} style={LIST_22}>
        {children}
      </h1>
    );
  }
  return (
    <h1 {...rest} style={LIST_22}>
      {children} <span style={LIST_COUNT}>{`· ${count}`}</span>
    </h1>
  );
}

/** SheetTitle22({ center, id, children }): the <h2> of a bottom sheet. `center` on the mic sheet. */
export function SheetTitle22({ center = false, children, ...rest }) {
  return (
    <h2 {...rest} style={center ? SHEET_22_CENTER : SHEET_22}>
      {children}
    </h2>
  );
}

/** SectionTitle17({ top: "4"|"6", children }): a section label in a page body. A <div>, as drawn. */
export function SectionTitle17({ top = "4", children, ...rest }) {
  return (
    <div {...rest} style={String(top) === "6" ? SECTION_17_TOP_6 : SECTION_17_TOP_4}>
      {children}
    </div>
  );
}

/** CardTitle17({ children }): the title of a card. A <span>. */
export function CardTitle17({ children, ...rest }) {
  return (
    <span {...rest} style={CARD_TITLE_17}>
      {children}
    </span>
  );
}

/** CardSubtitle16({ children }): the grey line under a card title. A <span>. */
export function CardSubtitle16({ children, ...rest }) {
  return (
    <span {...rest} style={CARD_SUBTITLE_16}>
      {children}
    </span>
  );
}

/** CardHead({ title, subtitle }): the title block of a Hisaab or passport card. */
export function CardHead({ title, subtitle }) {
  return (
    <div style={CARD_HEAD}>
      <CardTitle17>{title}</CardTitle17>
      {subtitle ? <CardSubtitle16>{subtitle}</CardSubtitle16> : null}
    </div>
  );
}
```

### 6.7 `MCard.jsx`

Lifted from `en-imran-jobs.jsx`: `<div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "4px" }}>` (a day of jobs). The same string with `padding`/`gap`: `16px`/`12px` (`en-imran-pending.jsx`, `en-raju-mera-kaam.jsx`), `16px`/`10px` (`en-meena-home.jsx`), `20px`/`8px` and `20px`/`14px` (`en-imran-hisaab.jsx`), `20px`/`6px` and `14px`/`2px` (`en-raju-passport.jsx`).

Not a card of this kit: the job card (`MJobCard`: padding `14px 16px`, gap 8, no `background` first), the pending row (`MPendingRow`), the amber banner, the tinted pretend-OTP card (U1), the chat answer card with `max-width: 92%` (U5: `<MCard pad="16" gap="12" style={{ maxWidth: "92%" }}>`).

Gallery: `pending` (16/12), `jobs-solo` (16/4), `home` (16/10), `hisaab-solo` (20/8, 20/14), `passport` (14/2, 20/14, 20/6), `mywork` (16/12).

The complete file `src/components/ts/m/MCard.jsx`:

```jsx
// The white bordered card of the phone-width design. Only the padding and the gap change, and
// only the seven drawn pairs exist.

const card = (padding, gap) => ({
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  padding,
  display: "flex",
  flexDirection: "column",
  gap,
});

const BY = {
  "16/4": card("16px", "4px"), // en-imran-jobs: a day of jobs
  "16/12": card("16px", "12px"), // en-imran-pending: a pending job. en-raju-mera-kaam: the counts
  "16/10": card("16px", "10px"), // en-meena-home: awaiting your OK, a cost request
  "20/8": card("20px", "8px"), // en-imran-hisaab: earned, spent and kept
  "20/14": card("20px", "14px"), // en-imran-hisaab: the three chart cards
  "20/6": card("20px", "6px"), // en-raju-passport: recent work
  "14/2": card("14px", "2px"), // en-raju-passport: a count
};

/**
 * MCard({ pad: "16"|"20"|"14", gap: "2"|"4"|"6"|"8"|"10"|"12"|"14", as, style, children, ...rest }).
 * Allowed pairs (pad/gap): 16/4, 16/12, 16/10, 20/8, 20/14, 20/6, 14/2. Another pair draws 16/12
 * and says so in the console while developing. `as` picks the element ("div" by default).
 */
export function MCard({ pad = "16", gap = "12", as: Tag = "div", style, children, ...rest }) {
  const key = `${pad}/${gap}`;
  if (import.meta.env.DEV && !BY[key]) console.error(`MCard: no ${key} card is drawn`);
  const look = BY[key] ?? BY["16/12"];
  return (
    <Tag {...rest} data-card={BY[key] ? key : "16/12"} style={style ? { ...look, ...style } : look}>
      {children}
    </Tag>
  );
}
```

### 6.8 `MRowList.jsx`

Lifted from:

- field list, `en-imran-saved.jsx`: `<div style={{ border: "1px solid var(--line)", borderRadius: "12px", padding: "4px 16px" }}><div style={{ display: "flex", flexDirection: "column" }}>` then rows `<div style={{ display: "flex", gap: "12px", padding: "10px 0", alignItems: "baseline" }}>` (first) and `<div style={{ display: "flex", gap: "12px", padding: "10px 0", borderTop: "1px solid var(--line)", alignItems: "baseline" }}>` (later), each with `<span style={{ flex: "none", width: "104px", fontSize: "16px", color: "var(--ink-muted)" }}>Customer</span><span style={{ flex: "1", minWidth: "0", fontSize: "16px", fontWeight: "500", color: "var(--ink)" }}>Sharma ji · Sector 12</span>`.
- visit list, `en-imran-history.jsx`: `<div style={{ border: "1px solid var(--line)", borderRadius: "12px", padding: "2px 16px" }}>` then rows `<div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 0" }}>` / `… borderTop: "1px solid var(--line)" }}>` with `<span style={{ flex: "none", width: "76px", fontSize: "16px", color: "var(--ink-muted)" }}>Oct 14</span><span style={{ flex: "1", minWidth: "0", fontSize: "16px", fontWeight: "500" }}>pankhe ka regulator badla</span><span style={{ fontSize: "18px", fontWeight: "600", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>₹250</span>`.

Near-duplicates kept apart: padding `4px 16px` (with the inner column) vs `2px 16px` (without it); field rows align on the baseline, visit rows on the centre; the value of a field row carries `color`, the work of a visit row does not.

Not interactive, no states. Gallery: `job-shop`, `job-solo`, `reply-history-solo`, `mywork`, `sheet-saved`.

The complete file `src/components/ts/m/MRowList.jsx`:

```jsx
// The bordered lists of the phone-width design: label and value rows (a saved reply, a job's
// fields) and visit rows (earlier work). Lifted from en-imran-saved, en-imran-history and
// en-raju-job141. The two paddings differ by 2px and are not merged.

// en-imran-saved: the field list. It has an inner column that the visit list does not have.
const LIST_4 = { border: "1px solid var(--line)", borderRadius: "12px", padding: "4px 16px" };
const LIST_4_INNER = { display: "flex", flexDirection: "column" };
// en-imran-history: the visit list (also My work rows).
const LIST_2 = { border: "1px solid var(--line)", borderRadius: "12px", padding: "2px 16px" };

const FIELD_ROW = { display: "flex", gap: "12px", padding: "10px 0", alignItems: "baseline" };
const FIELD_ROW_NEXT = {
  display: "flex",
  gap: "12px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
  alignItems: "baseline",
};
const FIELD_LABEL = { flex: "none", width: "104px", fontSize: "16px", color: "var(--ink-muted)" };
const FIELD_VALUE = {
  flex: "1",
  minWidth: "0",
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--ink)",
};

const VISIT_ROW = { display: "flex", alignItems: "center", gap: "12px", padding: "10px 0" };
const VISIT_ROW_NEXT = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
};
const VISIT_DATE = { flex: "none", width: "76px", fontSize: "16px", color: "var(--ink-muted)" };
const VISIT_WORK = { flex: "1", minWidth: "0", fontSize: "16px", fontWeight: "500" };
const VISIT_AMOUNT = {
  fontSize: "18px",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
};

/**
 * MRowList({ pad: "4"|"2", style, children }): the bordered box around rows.
 * "4" holds MFieldRow rows, "2" holds MVisitRow rows (or a page's own rows).
 */
export function MRowList({ pad = "4", style, children, ...rest }) {
  if (String(pad) === "2") {
    return (
      <div {...rest} data-list="2" style={style ? { ...LIST_2, ...style } : LIST_2}>
        {children}
      </div>
    );
  }
  return (
    <div {...rest} data-list="4" style={style ? { ...LIST_4, ...style } : LIST_4}>
      <div style={LIST_4_INNER}>{children}</div>
    </div>
  );
}

/**
 * MFieldRow({ label, first, children }): a 104px grey label and its value. `children` is the
 * value: text, a badge, or the page's own content. Every row but the first has the top rule.
 */
export function MFieldRow({ label, first = false, children, ...rest }) {
  return (
    <div {...rest} style={first ? FIELD_ROW : FIELD_ROW_NEXT}>
      <span style={FIELD_LABEL}>{label}</span>
      <span style={FIELD_VALUE}>{children}</span>
    </div>
  );
}

/**
 * MVisitRow({ date, work, amount, first }): one earlier visit. All three are ready-made text
 * (the date from monthDay(), the amount from money()). Without an amount its cell is left out.
 */
export function MVisitRow({ date, work, amount, first = false, ...rest }) {
  return (
    <div {...rest} style={first ? VISIT_ROW : VISIT_ROW_NEXT}>
      <span style={VISIT_DATE}>{date}</span>
      <span style={VISIT_WORK}>{work}</span>
      {amount === null || amount === undefined || amount === "" ? null : (
        <span style={VISIT_AMOUNT}>{amount}</span>
      )}
    </div>
  );
}
```

### 6.9 `MJobCard.jsx`

Lifted from `en-raju-jobs.jsx`, the first card: `<a href="en-raju-job141.dc.html" style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "14px 16px", border: "1px solid var(--line)", borderRadius: "12px", background: "var(--surface)", textDecoration: "none", color: "var(--ink)" }}>` holding `<div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>` (number `141` + title `Sharma ji · Swift`), the work `<div style={{ fontSize: "16px", color: "var(--ink)" }}>`, the meta `<div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", fontSize: "16px", color: "var(--ink-muted)" }}>` (items `user` + `Raju`, `calendar` + `Due tomorrow`, icons 18 / 1.75) and the badge row `<div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>`. The third card (139, `Waiting for parts` then `Late`, `Due Nov 26`) proves the badge order and that a late job keeps its due day.

DATA MAP (`job` is a `JobSummary`, 4.4):

| Artboard text (en / hi) | Produced by |
|---|---|
| `141` | `job.number` |
| `Sharma ji · Swift` (same in hi) | `[job.customer, job.vehicle].filter(Boolean).join(" · ")` |
| `Brake se awaaz aa rahi hai` / `Brake से आवाज़ आ रही है` | `pickLine(lang, job.work)` |
| `Raju` (same in hi) | `job.assignee` |
| `Due tomorrow` / `कल तक`; `Due Nov 26` / `26 नवंबर तक` | `dueText(lang, job.due, now, { phrase: true })` |
| `New` / `नया`, `In progress` / `काम चालू`, `Waiting for parts` / `Parts का wait`, `Completed` / `Complete` | `t("status." + job.status)` |
| `Late` / `Late` | `t("status.late")` when `job.overdue` |

States: hover / pressed `kk-hover-surface`. Empty values: each line is left out (no title without names, no work line, no meta row when neither assignee nor due, no badge row when the status is unknown and the job is not late). Accessibility: one link around the whole card. Carried over from the old `features/jobs/rows.jsx` `ShopRow`: the whole card opens the job and carries `data-job`. Changed on purpose from the old `features/job/meta.js` `whoWhen` (which hid the due day of a late job): the artboards draw the due day beside the Late badge, so it is shown.

Gallery: `jobs-shop`.

The complete file `src/components/ts/m/MJobCard.jsx`:

```jsx
// A shop job as a card that opens the job. Lifted from en-raju-jobs (jobs 141 and 139) and
// en-meena-overdue.
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { dueText } from "@/lib/format.js";
import { MBadge } from "./MBadge.jsx";

const CARD = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "14px 16px",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  background: "var(--surface)",
  textDecoration: "none",
  color: "var(--ink)",
};
const HEAD = { display: "flex", alignItems: "baseline", gap: "10px" };
const NUMBER = {
  fontSize: "16px",
  fontWeight: "600",
  color: "var(--ink-muted)",
  fontVariantNumeric: "tabular-nums",
};
const TITLE = { fontSize: "18px", fontWeight: "600" };
const WORK = { fontSize: "16px", color: "var(--ink)" };
const META = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px 14px",
  fontSize: "16px",
  color: "var(--ink-muted)",
};
const META_ITEM = { display: "inline-flex", alignItems: "center", gap: "6px" };
const BADGES = { display: "flex", flexWrap: "wrap", gap: "6px" };

// The status badge as drawn: tone and icon. The word is strings key "status.<status>".
const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};

/**
 * MJobCard({ job, to, state, now }): `job` is a JobSummary. A router Link to `to`
 * (default "/jobs/<job.id>") carrying `state`. Names stay in Latin script in both languages (as
 * the hi artboards draw them); the work line follows the screen language. The due day is shown
 * for every job that has one and is not completed; a late job also gets the Late badge after its
 * status badge. `now` (a Date) is for tests only.
 */
export function MJobCard({ job, to, state, now, ...rest }) {
  const t = useT();
  const { lang } = useLang();
  const title = [job.customer, job.vehicle].filter(Boolean).join(" · ");
  const work = pickLine(lang, job.work);
  const due =
    job.due && job.status !== "completed" ? dueText(lang, job.due, now, { phrase: true }) : "";
  const status = STATUS[job.status];
  return (
    <Link
      {...rest}
      to={to ?? `/jobs/${job.id}`}
      state={state}
      data-job={job.id}
      data-status={job.status}
      data-late={job.overdue ? "true" : undefined}
      className="kk-hover-surface"
      style={CARD}
    >
      <div style={HEAD}>
        <span style={NUMBER}>{job.number}</span>
        {title ? <span style={TITLE}>{title}</span> : null}
      </div>
      {work ? <div style={WORK}>{work}</div> : null}
      {job.assignee || due ? (
        <div style={META}>
          {job.assignee ? (
            <span style={META_ITEM}>
              <Icon name="user" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
              {job.assignee}
            </span>
          ) : null}
          {due ? (
            <span style={META_ITEM}>
              <Icon name="calendar" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
              {due}
            </span>
          ) : null}
        </div>
      ) : null}
      {status || job.overdue ? (
        <div style={BADGES}>
          {status ? (
            <MBadge tone={status.tone} icon={status.icon}>
              {t(`status.${job.status}`)}
            </MBadge>
          ) : null}
          {job.overdue ? (
            <MBadge tone="danger" icon="triangle-alert">
              {t("status.late")}
            </MBadge>
          ) : null}
        </div>
      ) : null}
    </Link>
  );
}
```

### 6.10 `MPending.jsx`

Lifted from:

- banner, `en-imran-jobs.jsx`: `<a href="en-imran-pending.dc.html" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 16px", borderRadius: "12px", background: "var(--warning-soft)", border: "1px solid var(--warning-line)", textDecoration: "none", color: "var(--ink)" }}>` + `<Icon name="clock" size={22} stroke="var(--warning-text)" strokeWidth={1.75} />` + `<span style={{ flex: "1", fontSize: "16px", fontWeight: "500" }}>Pending money</span><span style={{ fontSize: "17px", fontWeight: "600" }}>₹1,450 · 2 jobs</span>` + `chevron-right` 20 / 1.75. On `en-meena-home.jsx` the same string with `padding: "14px 16px"`.
- row, `en-imran-hisaab.jsx`: `<a href="en-imran-pending.dc.html" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "16px 20px", borderRadius: "12px", background: "var(--surface)", border: "1px solid var(--line)", textDecoration: "none", color: "var(--ink)" }}>` with the 44px disc (`clock` 22 / **2**), the text column, `2 jobs`, the chevron.

Near-duplicates kept apart: banner (amber, bare clock at stroke 1.75, amount and count in one 17px string) vs row (white, clock in a disc at stroke 2, a 24px figure and a separate count); banner padding 12 vs 14.

DATA MAP: `Pending money` / `पैसा बाक़ी` = `label` (the page's string); `₹1,450 · 2 jobs` / `₹1,450 · 2 job` = `moneyJobs(lang, amount, jobs)`; `₹1,450` = `money(amount)`; `2 jobs` / `2 job` = `jobsCount(lang, jobs)`.

States: the row has `kk-hover-surface`; the amber banner has no hover class (a fill change would wipe the amber). Gallery: `jobs-solo`, `home` (banner), `hisaab-solo` (row).

The complete file `src/components/ts/m/MPending.jsx`:

```jsx
// The two ways pending money is announced on a phone. Near-duplicates, kept apart: the amber
// banner (en-imran-jobs, en-meena-home) and the white row with a disc (en-imran-hisaab).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { useLang } from "@/i18n/index.jsx";
import { jobsCount, money, moneyJobs } from "@/lib/format.js";

// en-imran-jobs.
const BANNER_12 = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 16px",
  borderRadius: "12px",
  background: "var(--warning-soft)",
  border: "1px solid var(--warning-line)",
  textDecoration: "none",
  color: "var(--ink)",
};
// en-meena-home: the same string with padding 14px 16px.
const BANNER_14 = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "14px 16px",
  borderRadius: "12px",
  background: "var(--warning-soft)",
  border: "1px solid var(--warning-line)",
  textDecoration: "none",
  color: "var(--ink)",
};
const BANNER_LABEL = { flex: "1", fontSize: "16px", fontWeight: "500" };
const BANNER_VALUE = { fontSize: "17px", fontWeight: "600" };

// en-imran-hisaab.
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "16px 20px",
  borderRadius: "12px",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  textDecoration: "none",
  color: "var(--ink)",
};
const ROW_DISC = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "44px",
  height: "44px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--warning-soft)",
  border: "1px solid var(--warning-line)",
};
const ROW_TEXT = { flex: "1", display: "flex", flexDirection: "column", gap: "2px" };
const ROW_LABEL = { fontSize: "16px", color: "var(--ink-muted)" };
const ROW_METRIC = {
  fontSize: "24px",
  lineHeight: "32px",
  fontWeight: "600",
  letterSpacing: "-0.01em",
  fontVariantNumeric: "tabular-nums",
};
const ROW_COUNT = { fontSize: "16px", color: "var(--ink-muted)" };

/**
 * MPendingBanner({ to, state, label, amount, jobs, pad: "12px 16px"|"14px 16px" }): the amber
 * link above a list. `label` is the page's own word ("Pending money"); `amount` is rupees and
 * `jobs` a count, drawn as "₹1,450 · 2 jobs". pad "14px 16px" is the manager's Home.
 */
export function MPendingBanner({ to, state, label, amount, jobs, pad = "12px 16px", ...rest }) {
  const { lang } = useLang();
  return (
    <Link
      {...rest}
      to={to}
      state={state}
      data-part="pending-banner"
      style={pad === "14px 16px" ? BANNER_14 : BANNER_12}
    >
      <Icon name="clock" size={22} stroke="var(--warning-text)" strokeWidth={1.75} />
      <span style={BANNER_LABEL}>{label}</span>
      <span style={BANNER_VALUE}>{moneyJobs(lang, amount, jobs)}</span>
      <Icon name="chevron-right" size={20} stroke="var(--ink)" strokeWidth={1.75} />
    </Link>
  );
}

/**
 * MPendingRow({ to, state, label, amount, jobs }): the white link card on Hisaab, with the amber
 * disc, the amount as a 24px figure and the count on the right.
 */
export function MPendingRow({ to, state, label, amount, jobs, ...rest }) {
  const { lang } = useLang();
  return (
    <Link
      {...rest}
      to={to}
      state={state}
      data-part="pending-row"
      className="kk-hover-surface"
      style={ROW}
    >
      <span style={ROW_DISC}>
        <Icon name="clock" size={22} stroke="var(--warning-text)" strokeWidth={2} />
      </span>
      <div style={ROW_TEXT}>
        <span style={ROW_LABEL}>{label}</span>
        <span style={ROW_METRIC}>{money(amount)}</span>
      </div>
      <span style={ROW_COUNT}>{jobsCount(lang, jobs)}</span>
      <Icon name="chevron-right" size={20} stroke="var(--ink)" strokeWidth={1.75} />
    </Link>
  );
}
```

### 6.11 `MMetric.jsx`

Lifted from `en-imran-pending.jsx`: `<span style={{ fontSize: "36px", lineHeight: "40px", fontWeight: "600", letterSpacing: "-0.02em" }}>₹1,450</span>`; `en-imran-hisaab.jsx`: `<span style={{ fontSize: "36px", lineHeight: "40px", fontWeight: "600", letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>₹14,250</span>` and `<span style={{ fontSize: "24px", lineHeight: "32px", fontWeight: "600", letterSpacing: "-0.01em", fontVariantNumeric: "tabular-nums" }}>₹3,150</span>`.

Near-duplicate kept apart: the large figure with and without tabular figures. Not in the kit: the 40/44 tile count (U5), the 24px passport count without line-height (U4), the 20px chat tile value (U5).

Gallery: `pending`, `hisaab-solo`.

The complete file `src/components/ts/m/MMetric.jsx`:

```jsx
// The big figures of the phone-width design. Lifted from en-imran-pending and en-imran-hisaab.

// en-imran-pending "₹1,450": no tabular figures.
const LG = { fontSize: "36px", lineHeight: "40px", fontWeight: "600", letterSpacing: "-0.02em" };
// en-imran-hisaab "₹14,250": the same with tabular figures.
const LG_TABULAR = {
  fontSize: "36px",
  lineHeight: "40px",
  fontWeight: "600",
  letterSpacing: "-0.02em",
  fontVariantNumeric: "tabular-nums",
};
// en-imran-hisaab "₹3,150".
const MD = {
  fontSize: "24px",
  lineHeight: "32px",
  fontWeight: "600",
  letterSpacing: "-0.01em",
  fontVariantNumeric: "tabular-nums",
};

/** MetricLg({ tabular, children }): the 36/40 figure. `tabular` on Hisaab, not on Pending. */
export function MetricLg({ tabular = false, children, ...rest }) {
  return (
    <span {...rest} style={tabular ? LG_TABULAR : LG}>
      {children}
    </span>
  );
}

/** MetricMd({ children }): the 24/32 figure. */
export function MetricMd({ children, ...rest }) {
  return (
    <span {...rest} style={MD}>
      {children}
    </span>
  );
}
```

### 6.12 `MBars.jsx`

Lifted from `en-imran-hisaab.jsx`:

- legend: `<div style={{ display: "flex", gap: "16px" }}><span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "16px", color: "var(--ink-muted)" }}><span style={{ width: "12px", height: "12px", borderRadius: "3px", background: "var(--primary)" }}></span>Earned</span>…` (second swatch `var(--data-orange)`).
- month row: `<div style={{ display: "flex", alignItems: "center", gap: "10px" }}><span style={{ flex: "none", width: "56px", fontSize: "16px", color: "var(--ink-muted)" }}>Jun</span>…<div style={{ width: "71%", height: "14px", borderRadius: "4px", background: "var(--primary)" }}>…<span style={{ flex: "none", width: "76px", textAlign: "right", fontSize: "16px", fontWeight: "500", fontVariantNumeric: "tabular-nums" }}>₹12,400</span>`. On `en-meena-hisaab.jsx` the label is `width: "80px"`.
- rank row: `<div style={{ display: "flex", flexDirection: "column", gap: "6px" }}><div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}><span style={{ flex: "1", fontSize: "16px", fontWeight: "500" }}>MCB and fuse</span><span style={{ fontSize: "16px", color: "var(--ink-muted)" }}>5 jobs</span><span style={{ fontSize: "16px", fontWeight: "600", width: "84px", textAlign: "right" }}>₹2,900</span></div><div style={{ height: "10px", borderRadius: "999px", background: "var(--surface-subtle)" }}><div style={{ width: "60%", height: "10px", borderRadius: "999px", background: "var(--primary)" }}>`. On `en-raju-passport.jsx` the 84px span is present and empty.

Near-duplicates kept apart: month bar (14px, radius 4, no track fill, value 76px / 500 tabular) vs rank bar (10px, radius 999, grey track, amount 84px / 600 not tabular); month label 56 vs 80. The bar width is the one px-free value computed from a prop (the artboards themselves write it in %).

Gallery: `hisaab-solo`, `hisaab-shop`, `passport`.

The complete file `src/components/ts/m/MBars.jsx`:

```jsx
// The bar rows of Hisaab and the passport. Lifted from en-imran-hisaab (56px month label),
// en-meena-hisaab (80px month label) and en-raju-passport (a rank row with no amount).

const RANK = { display: "flex", flexDirection: "column", gap: "6px" };
const RANK_HEAD = { display: "flex", alignItems: "baseline", gap: "8px" };
const RANK_LABEL = { flex: "1", fontSize: "16px", fontWeight: "500" };
const RANK_COUNT = { fontSize: "16px", color: "var(--ink-muted)" };
const RANK_AMOUNT = { fontSize: "16px", fontWeight: "600", width: "84px", textAlign: "right" };
const RANK_TRACK = { height: "10px", borderRadius: "999px", background: "var(--surface-subtle)" };
const RANK_FILL = { height: "10px", borderRadius: "999px", background: "var(--primary)" };

const MONTH = { display: "flex", alignItems: "center", gap: "10px" };
// en-imran-hisaab (solo).
const MONTH_LABEL_56 = { flex: "none", width: "56px", fontSize: "16px", color: "var(--ink-muted)" };
// en-meena-hisaab (shop).
const MONTH_LABEL_80 = { flex: "none", width: "80px", fontSize: "16px", color: "var(--ink-muted)" };
const MONTH_BARS = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};
const MONTH_LINE = { display: "flex", alignItems: "center", gap: "8px" };
const MONTH_TRACK = { flex: "1", height: "14px" };
const MONTH_EARNED = { height: "14px", borderRadius: "4px", background: "var(--primary)" };
const MONTH_SPENT = { height: "14px", borderRadius: "4px", background: "var(--data-orange)" };
const MONTH_VALUE = {
  flex: "none",
  width: "76px",
  textAlign: "right",
  fontSize: "16px",
  fontWeight: "500",
  fontVariantNumeric: "tabular-nums",
};

const LEGEND = { display: "flex", gap: "16px" };
const LEGEND_ITEM = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "16px",
  color: "var(--ink-muted)",
};
const SWATCH_EARNED = {
  width: "12px",
  height: "12px",
  borderRadius: "3px",
  background: "var(--primary)",
};
const SWATCH_SPENT = {
  width: "12px",
  height: "12px",
  borderRadius: "3px",
  background: "var(--data-orange)",
};

/** A whole per cent from 0 to 100 as a CSS width (the artboards write the bar widths in %). */
function width(pct) {
  const n = Math.round(Number(pct) || 0);
  return `${Math.max(0, Math.min(100, n))}%`;
}

/**
 * MRankBarRow({ label, count, amount, pct }): a name, a grey count ("5 jobs"), an amount in an
 * 84px right-aligned cell and one teal bar `pct` per cent wide. `count` and `amount` are
 * ready-made text. With no amount the 84px cell stays, empty, as the passport draws it.
 */
export function MRankBarRow({ label, count, amount, pct, ...rest }) {
  return (
    <div {...rest} style={RANK}>
      <div style={RANK_HEAD}>
        <span style={RANK_LABEL}>{label}</span>
        <span style={RANK_COUNT}>{count}</span>
        <span data-part="amount" style={RANK_AMOUNT}>
          {amount}
        </span>
      </div>
      <div style={RANK_TRACK}>
        <div data-part="fill" style={{ width: width(pct), ...RANK_FILL }} />
      </div>
    </div>
  );
}

/**
 * MMonthBarRow({ label, labelWidth: "56"|"80", earned, spent, earnedPct, spentPct }): a month
 * with a teal bar (earned) over an orange bar (spent on parts). `earned` and `spent` are
 * ready-made text; the two pct are 0 to 100. labelWidth "56" is the solo Hisaab, "80" the shop's.
 */
export function MMonthBarRow({
  label,
  labelWidth = "56",
  earned,
  spent,
  earnedPct,
  spentPct,
  ...rest
}) {
  return (
    <div {...rest} style={MONTH}>
      <span style={String(labelWidth) === "80" ? MONTH_LABEL_80 : MONTH_LABEL_56}>{label}</span>
      <div style={MONTH_BARS}>
        <div style={MONTH_LINE}>
          <div style={MONTH_TRACK}>
            <div data-part="earned" style={{ width: width(earnedPct), ...MONTH_EARNED }} />
          </div>
          <span style={MONTH_VALUE}>{earned}</span>
        </div>
        <div style={MONTH_LINE}>
          <div style={MONTH_TRACK}>
            <div data-part="spent" style={{ width: width(spentPct), ...MONTH_SPENT }} />
          </div>
          <span style={MONTH_VALUE}>{spent}</span>
        </div>
      </div>
    </div>
  );
}

/** MLegend({ earned, spent }): the two swatches above the month bars, with the page's words. */
export function MLegend({ earned, spent }) {
  return (
    <div style={LEGEND}>
      <span style={LEGEND_ITEM}>
        <span style={SWATCH_EARNED} />
        {earned}
      </span>
      <span style={LEGEND_ITEM}>
        <span style={SWATCH_SPENT} />
        {spent}
      </span>
    </div>
  );
}
```

### 6.13 `MNote.jsx`

Lifted from `en-raju-job141.jsx`: `<div style={{ display: "flex", alignItems: "flex-start", gap: "8px", padding: "10px 12px", borderRadius: "8px", background: "var(--success-soft)", border: "1px solid var(--success-line)", color: "var(--success-text)", fontSize: "16px", lineHeight: "1.4" }}>` + `<Icon name="check" size={18} stroke="var(--success-text)" strokeWidth={1.75} />` + `<span>Cost request · OK by Meena, 10:50</span>`; neutral with `pencil` in the same file; primary with `wrench` in `en-salim-history.jsx`.

Note the order: a note is `background` then `border`; a badge is `border` then `background`. Both are kept as drawn. Gallery: `job-shop`, `reply-history-shop`.

The complete file `src/components/ts/m/MNote.jsx`:

```jsx
// The inline note inside a timeline entry or a reply. Lifted from en-raju-job141 (success with a
// check, neutral with a pencil) and en-salim-history (primary with a wrench).
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

const look = (c) => ({
  display: "flex",
  alignItems: "flex-start",
  gap: "8px",
  padding: "10px 12px",
  borderRadius: "8px",
  background: c.soft,
  border: `1px solid ${c.line}`,
  color: c.text,
  fontSize: "16px",
  lineHeight: "1.4",
});

const BY = {
  success: look(TONE.success),
  neutral: look(TONE.neutral),
  primary: look(TONE.primary),
  // Not drawn; the same string in the other tones, for the states the artboards leave out.
  info: look(TONE.info),
  warning: look(TONE.warning),
  danger: look(TONE.danger),
};

/**
 * MNote({ tone: "success"|"neutral"|"primary"|"info"|"warning"|"danger", icon, children }).
 * `icon` is an icon name, drawn 18px with stroke 1.75 in the tone's text colour.
 */
export function MNote({ tone = "neutral", icon, children, ...rest }) {
  const key = BY[tone] ? tone : "neutral";
  return (
    <div {...rest} data-tone={key} style={BY[key]}>
      {icon ? <Icon name={icon} size={18} stroke={TONE[key].text} strokeWidth={1.75} /> : null}
      <span>{children}</span>
    </div>
  );
}
```

### 6.14 `MSheet.jsx`

Lifted from `en-reply-saved.jsx`, the last two children of the root: the scrim `<div style={{ position: "absolute", inset: "0", background: "rgba(16,16,16,0.5)" }}>` and the sheet `<div style={{ position: "absolute", left: "0", right: "0", bottom: "0", background: "var(--surface)", borderRadius: "16px 16px 0 0", padding: "10px 20px 24px", boxShadow: "var(--shadow-md)", display: "flex", flexDirection: "column", gap: "16px" }}>` whose first child is the grabber `<div style={{ alignSelf: "center", width: "40px", height: "4px", borderRadius: "999px", background: "var(--fill-rest)" }}>`. On `en-salim-history.jsx` and `en-meena-job137.jsx` the sheet string has `gap: "14px"`.

Near-duplicate kept apart: gap 16 vs 14. On `en-meena-job137` and `en-listening` the scrim is an `<a aria-label="Close">` (tappable); on the others a plain `<div>`: that is `scrimTap`.

Behaviour (all from `Modal`, 4.2; carried over from the old `components/kk/Sheet.jsx`): modal dialog, focus trapped, Escape and a scrim tap call `onClose`, focus returns on close. New here: the sheet lives inside the phone column (`ColumnHostContext`), not the viewport, so on a tablet it stays in the 390px column. Undrawn, per ARCHITECTURE.md 10.20 and 1.5: slide-up 200ms (`kk-sheet-up`), `max-height: calc(100% - 48px)` with inner scroll (`kk-scroll`), home-bar padding (`kk-safe-bottom`, `--pb: 24px`).

Gallery: `sheet-saved` (gap 16, inert scrim), `sheet-reason` (gap 14).

The complete file `src/components/ts/m/MSheet.jsx`:

```jsx
// The phone's bottom sheet: scrim, white sheet with the top corners rounded, grabber. It lives
// inside the phone column, never the whole viewport. Lifted from en-reply-saved (gap 16) and
// en-salim-history / en-meena-job137 (gap 14).
import { createContext, useContext } from "react";
import { Modal } from "@/components/ts/Modal.jsx";
import { SCRIM } from "@/components/ts/tokens.js";

/**
 * The element of the phone column (the 390px box with position: relative). The phone shell
 * provides it; every bottom sheet is drawn inside it.
 */
export const ColumnHostContext = createContext(null);

/** The phone column element, or null outside a phone shell (the sheet then lands in <body>). */
export function useColumnHost() {
  return useContext(ColumnHostContext);
}

const SCRIM_BOX = { position: "absolute", inset: "0", background: SCRIM };
// en-reply-saved.
const SHEET_16 = {
  position: "absolute",
  left: "0",
  right: "0",
  bottom: "0",
  background: "var(--surface)",
  borderRadius: "16px 16px 0 0",
  padding: "10px 20px 24px",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};
// en-salim-history, en-meena-job137: the same string with gap 14px.
const SHEET_14 = {
  position: "absolute",
  left: "0",
  right: "0",
  bottom: "0",
  background: "var(--surface)",
  borderRadius: "16px 16px 0 0",
  padding: "10px 20px 24px",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
};
const GRABBER = {
  alignSelf: "center",
  width: "40px",
  height: "4px",
  borderRadius: "999px",
  background: "var(--fill-rest)",
};
// Not drawn: a long sheet scrolls inside the column, and the home bar is kept clear.
const UNDRAWN = { "--pb": "24px", maxHeight: "calc(100% - 48px)" };

/** MGrabber(): the grey handle at the top of a bottom sheet. Decoration only. */
export function MGrabber() {
  return <div aria-hidden="true" data-part="grabber" style={GRABBER} />;
}

/**
 * MBottomSheet({ open, onClose, scrimTap: "close"|"none", gap: "16px"|"14px", label, labelledBy,
 * host, keyboardInset, children }).
 * A modal dialog inside the phone column: focus stays in it, Escape calls onClose, and a tap on
 * the scrim calls onClose unless scrimTap is "none". Name it with `labelledBy` (the id of its
 * title) or with `label`. It draws the grabber itself: children start under it.
 * `host` overrides the column from ColumnHostContext. `keyboardInset` (px, from
 * useKeyboardInset()) lifts the sheet above the on-screen keyboard.
 */
export function MBottomSheet({
  open,
  onClose,
  scrimTap = "close",
  gap = "16px",
  label,
  labelledBy,
  host,
  keyboardInset = 0,
  children,
}) {
  const column = useColumnHost();
  const look = gap === "14px" ? SHEET_14 : SHEET_16;
  const lifted = keyboardInset > 0 ? { bottom: `${Math.round(keyboardInset)}px` } : null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      host={host ?? column}
      label={label}
      labelledBy={labelledBy}
      scrim={SCRIM_BOX}
      scrimTap={scrimTap}
    >
      <div
        data-part="sheet"
        className="kk-sheet-up kk-safe-bottom kk-scroll"
        style={{ ...look, ...UNDRAWN, ...lifted }}
      >
        <MGrabber />
        {children}
      </div>
    </Modal>
  );
}
```

### 6.15 `MReply.jsx`

Lifted from:

- head, `en-reply-saved.jsx`: `<div style={{ display: "flex", alignItems: "center", gap: "14px" }}><span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "56px", height: "56px", flex: "none", borderRadius: "999px", background: "var(--success-soft)", border: "1px solid var(--success-line)" }}><Icon name="check" size={28} stroke="var(--success-text)" strokeWidth={2} /></span><span style={{ fontSize: "22px", fontWeight: "600" }}>Saved</span></div>`; with a subtitle, `en-salim-history.jsx`: the title inside `<div style={{ display: "flex", flexDirection: "column" }}>` over `<span style={{ fontSize: "16px", color: "var(--ink-muted)" }}>Job 141</span>`.
- line, `en-reply-saved.jsx`: `<p style={{ margin: "0", fontSize: "19px", lineHeight: "1.45", color: "var(--ink)" }}>`; `en-network.jsx`: `<p style={{ margin: "0", fontSize: "18px", lineHeight: "1.5", color: "var(--ink)" }}>`.
- speaking, `en-reply-saved.jsx`: `<div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--primary-text)", fontSize: "16px", fontWeight: "500" }}><Icon name="volume-2" size={20} stroke="var(--primary-text)" strokeWidth={1.75} />Speaking · tap to stop</div>`.
- heard, `en-imran-history.jsx`: `<div style={{ display: "flex", gap: "8px", fontSize: "16px", color: "var(--ink-muted)" }}><Icon name="mic" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} /><span>“Sharma ji ke yahan pehle kya kiya tha?”</span></div>`.
- pick row, `en-replies.jsx` (second card): `<button type="button" style={{ display: "flex", alignItems: "center", gap: "10px", minHeight: "56px", padding: "8px 14px", borderRadius: "8px", border: "1px solid var(--line)", background: "var(--surface)", boxShadow: "var(--shadow-xs)", fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>` with title `<span style={{ fontSize: "16px", fontWeight: "600", color: "var(--ink)" }}>`, subtitle `<span style={{ fontSize: "15px", color: "var(--ink-muted)" }}>`, `chevron-right` 18 / 1.75; the list `<div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>`.

Near-duplicates kept apart: line 19 / 1.45 vs 18 / 1.5; the history line of `en-imran-history` has no `color` (it inherits the same ink): the kit uses the one 19px string. NOT built: the 44px head, 19px title, 17px line and 48px buttons of the `replies` board are the board's own scale; the phone uses 56 / 22 / 19 / 56 (ARCHITECTURE.md 10.9).

The speaking row is drawn as a `<div>`; here it is a `<button>` (a tap stops the voice) with `kk-btn-reset`, same style object. The heard line builds ONE text node (`“…”`), as on the artboard.

Gallery: `reply-network`, `reply-history-solo`, `reply-history-shop`, `reply-pick`, `sheet-saved`.

The complete file `src/components/ts/m/MReply.jsx`:

```jsx
// The parts of a reply in the phone's bottom sheet, at phone scale (56px circle, 22px title,
// 19px line). Lifted from en-reply-saved, en-network, en-imran-history, en-salim-history and the
// pick rows of en-replies. The 44px heads of the replies board are the board's own scale.
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

const HEAD = { display: "flex", alignItems: "center", gap: "14px" };
const circle = (c) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "56px",
  height: "56px",
  flex: "none",
  borderRadius: "999px",
  background: c.soft,
  border: `1px solid ${c.line}`,
});
const CIRCLE = {
  success: circle(TONE.success),
  info: circle(TONE.info),
  warning: circle(TONE.warning),
  danger: circle(TONE.danger),
  primary: circle(TONE.primary),
  neutral: circle(TONE.neutral),
};
const HEAD_TITLE = { fontSize: "22px", fontWeight: "600" };
// en-salim-history: the title over "Job 141".
const HEAD_TEXT = { display: "flex", flexDirection: "column" };
const HEAD_SUBTITLE = { fontSize: "16px", color: "var(--ink-muted)" };

// en-reply-saved.
const LINE_19 = { margin: "0", fontSize: "19px", lineHeight: "1.45", color: "var(--ink)" };
// en-network: an error line is a little smaller and looser.
const LINE_18 = { margin: "0", fontSize: "18px", lineHeight: "1.5", color: "var(--ink)" };

// en-reply-saved "Speaking · tap to stop". Drawn as a <div>; a button here, so a tap stops it.
const SPEAKING = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--primary-text)",
  fontSize: "16px",
  fontWeight: "500",
};
// en-imran-history: the question that was heard.
const HEARD = { display: "flex", gap: "8px", fontSize: "16px", color: "var(--ink-muted)" };

// en-replies ("2 jobs found"): a job to tap. Drawn as a <button>.
const PICK_LIST = { display: "flex", flexDirection: "column", gap: "8px" };
const PICK = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minHeight: "56px",
  padding: "8px 14px",
  borderRadius: "8px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  fontFamily: "inherit",
  textAlign: "left",
  cursor: "pointer",
};
const PICK_TEXT = { flex: "1", display: "flex", flexDirection: "column" };
const PICK_TITLE = { fontSize: "16px", fontWeight: "600", color: "var(--ink)" };
const PICK_SUBTITLE = { fontSize: "15px", color: "var(--ink-muted)" };

/**
 * ReplyHead56({ tone, icon, title, subtitle, id }): the 56px tone circle with a 28px icon and
 * the 22px title. `subtitle` puts a grey 16px line under the title (a shop history answer).
 * `id` lands on the title, so the sheet can be named by it (labelledBy).
 */
export function ReplyHead56({ tone = "info", icon, title, subtitle, id }) {
  const key = CIRCLE[tone] ? tone : "info";
  return (
    <div data-tone={key} style={HEAD}>
      <span style={CIRCLE[key]}>
        <Icon name={icon} size={28} stroke={TONE[key].text} strokeWidth={2} />
      </span>
      {subtitle ? (
        <div style={HEAD_TEXT}>
          <span id={id} style={HEAD_TITLE}>
            {title}
          </span>
          <span style={HEAD_SUBTITLE}>{subtitle}</span>
        </div>
      ) : (
        <span id={id} style={HEAD_TITLE}>
          {title}
        </span>
      )}
    </div>
  );
}

/** ReplyLine({ size: "19"|"18", children }): the sentence of a reply, a <p>. "18" for errors. */
export function ReplyLine({ size = "19", children, ...rest }) {
  return (
    <p {...rest} style={String(size) === "18" ? LINE_18 : LINE_19}>
      {children}
    </p>
  );
}

/**
 * SpeakingRow({ onStop, children }): shown while the reply is being spoken. `children` is the
 * words ("Speaking · tap to stop"). A button: a tap calls onStop.
 */
export function SpeakingRow({ onStop, children, ...rest }) {
  return (
    <button {...rest} type="button" className="kk-btn-reset" style={SPEAKING} onClick={onStop}>
      <Icon name="volume-2" size={20} stroke="var(--primary-text)" strokeWidth={1.75} />
      {children}
    </button>
  );
}

/** HeardLine({ children }): the sentence that was heard, with the mic. It adds the curly quotes. */
export function HeardLine({ children, ...rest }) {
  return (
    <div {...rest} data-part="heard" style={HEARD}>
      <Icon name="mic" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
      <span>{`“${children}”`}</span>
    </div>
  );
}

/** PickList({ children }): the column that holds PickRow rows, 8px apart. */
export function PickList({ children, ...rest }) {
  return (
    <div {...rest} style={PICK_LIST}>
      {children}
    </div>
  );
}

/** PickRow({ title, subtitle, onClick, ...rest }): one job to tap inside a reply. */
export function PickRow({ title, subtitle, onClick, ...rest }) {
  return (
    <button {...rest} type="button" className="kk-hover-surface" style={PICK} onClick={onClick}>
      <span style={PICK_TEXT}>
        <span style={PICK_TITLE}>{title}</span>
        {subtitle ? <span style={PICK_SUBTITLE}>{subtitle}</span> : null}
      </span>
      <Icon name="chevron-right" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
    </button>
  );
}
```

### 6.16 `MBrand.jsx`

Lifted from `en-login.jsx`, the first child of the root: `<div style={{ padding: "40px 24px 32px", display: "flex", flexDirection: "column", gap: "10px", color: "#ffffff" }}><div style={{ display: "flex", alignItems: "center", gap: "10px" }}><span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", borderRadius: "10px", background: "var(--primary)" }}><Icon name="mic" size={22} stroke="#ffffff" strokeWidth={2} /></span><span style={{ fontSize: "22px", fontWeight: "600" }}>KaamKosh</span></div><div style={{ fontSize: "16px", color: "var(--on-shell-muted)" }}>Manage work, remember work, prove work</div></div>`.

Not merged: the signed-in header (padding `14px 20px 16px`, gap 2) is the shell's (F2); the web brand marks are `WBrandMark` (F1W). Gallery: `brand`.

The complete file `src/components/ts/m/MBrand.jsx`:

```jsx
// The brand mark and the dark header of the signed-out pages. Lifted from en-login.
import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";

const MARK = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "40px",
  height: "40px",
  borderRadius: "10px",
  background: "var(--primary)",
};
const HEADER = {
  padding: "40px 24px 32px",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  color: "#ffffff",
};
const HEADER_ROW = { display: "flex", alignItems: "center", gap: "10px" };
const WORDMARK = { fontSize: "22px", fontWeight: "600" };
const TAGLINE = { fontSize: "16px", color: "var(--on-shell-muted)" };

/** BrandMark40(): the teal 40px square with the white mic. */
export function BrandMark40() {
  return (
    <span style={MARK}>
      <Icon name="mic" size={22} stroke="#ffffff" strokeWidth={2} />
    </span>
  );
}

/**
 * BrandHeader(): mark, the name and the tagline, on the dark column. Words: strings keys
 * "brand.name" and "brand.tagline". Its top padding grows by the device's top inset.
 */
export function BrandHeader() {
  const t = useT();
  return (
    <div className="kk-safe-top" style={{ ...HEADER, "--pt": "40px" }}>
      <div style={HEADER_ROW}>
        <BrandMark40 />
        <span style={WORDMARK}>{t("brand.name")}</span>
      </div>
      <div style={TAGLINE}>{t("brand.tagline")}</div>
    </div>
  );
}
```

### 6.17 `MField.jsx`

Lifted from:

- label, shell, prefix, input, `en-login.jsx`: `<label style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "16px", fontWeight: "500", color: "var(--ink)" }}>Mobile number<span style={{ display: "flex", height: "56px", border: "1px solid var(--line-strong)", borderRadius: "8px", overflow: "hidden", background: "var(--surface)" }}><span style={{ display: "inline-flex", alignItems: "center", padding: "0 12px", borderRight: "1px solid var(--line)", color: "var(--ink-muted)", fontSize: "18px" }}>+91</span><input type="tel" placeholder="10 digits" style={{ flex: "1", minWidth: "0", border: "0", padding: "0 14px", fontFamily: "inherit", fontSize: "18px", color: "var(--ink)", background: "transparent", outlineOffset: "-2px" }} /></span></label>`.
- helper, `en-signup-name.jsx`: `<span style={{ fontSize: "16px", fontWeight: "400", color: "var(--ink-muted)" }}>Use any ten digits. Not a real number.</span>` (third child of the label).
- error line, `en-otp.jsx`: `<div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--danger-text)", fontSize: "16px", fontWeight: "500" }}><Icon name="triangle-alert" size={18} stroke="var(--danger-text)" strokeWidth={1.75} />Wrong OTP. Please try again.</div>`.
- text box and its label, `en-type-mode.jsx`: `<label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "16px", fontWeight: "500", color: "var(--ink)" }}>Type one sentence<textarea rows="3" placeholder="Whose job, what you did, how much" style={{ boxSizing: "border-box", width: "100%", resize: "none", padding: "12px 14px", border: "1px solid var(--line-strong)", borderRadius: "8px", fontFamily: "inherit", fontSize: "17px", lineHeight: "24px", color: "var(--ink)", background: "var(--surface)" }}>`.

Near-duplicates kept apart: label gap 8 (fields) vs 6 (type dock).

States: focus = the global ring; the input's `outlineOffset: "-2px"` draws it inside the box (the box clips an outside ring). Error (undrawn for the 56px box): the border of the box or the text box becomes `1px solid var(--danger-solid)` (the colour the OTP boxes of `en-otp` draw), `aria-invalid="true"` on the control, and the `MErrorLine` (`role="alert"`) after the label. Disabled: pass `disabled` to the control (browser default look; not drawn, not styled).

Accessibility: the `<label>` wraps its control, so it names it. Biome's `a11y/noLabelWithoutControl` cannot see a control passed as `children`: the file carries one `biome-ignore` with that reason.

Carried over from the old `components/kk/Field.jsx`, verbatim: `mobileDigits()` and the 5 + 5 grouping (`grouped()`), `type="tel" inputMode="numeric" autoComplete="tel-national"`, `onChange(digits)`.

```js
export function mobileDigits(text) {
  let digits = String(text ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}
```

Gallery: `login`, `signup-name`, `otp`, `dock-type`.

The complete file `src/components/ts/m/MField.jsx`:

```jsx
// The phone form fields: a label over a 56px box, the +91 mobile field, the error line and the
// 3-row text box. Lifted from en-login, en-signup-name, en-otp and en-type-mode.
import { createContext, useContext } from "react";
import { Icon } from "@/components/ts/Icon.jsx";

// en-login: the label wraps its words and the box.
const LABEL_8 = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--ink)",
};
// en-type-mode: the same label over the text box, 6px apart.
const LABEL_6 = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--ink)",
};
const HELPER = { fontSize: "16px", fontWeight: "400", color: "var(--ink-muted)" };

const SHELL = {
  display: "flex",
  height: "56px",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  overflow: "hidden",
  background: "var(--surface)",
};
// Not drawn for the 56px box: the border colour of the OTP boxes in error (en-otp).
const SHELL_ERROR = {
  display: "flex",
  height: "56px",
  border: "1px solid var(--danger-solid)",
  borderRadius: "8px",
  overflow: "hidden",
  background: "var(--surface)",
};
const INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  padding: "0 14px",
  fontFamily: "inherit",
  fontSize: "18px",
  color: "var(--ink)",
  background: "transparent",
  outlineOffset: "-2px",
};
const PREFIX = {
  display: "inline-flex",
  alignItems: "center",
  padding: "0 12px",
  borderRight: "1px solid var(--line)",
  color: "var(--ink-muted)",
  fontSize: "18px",
};

// en-otp.
const ERROR_LINE = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--danger-text)",
  fontSize: "16px",
  fontWeight: "500",
};

// en-type-mode.
const TEXTAREA = {
  boxSizing: "border-box",
  width: "100%",
  resize: "none",
  padding: "12px 14px",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  fontFamily: "inherit",
  fontSize: "17px",
  lineHeight: "24px",
  color: "var(--ink)",
  background: "var(--surface)",
};
const TEXTAREA_ERROR = {
  boxSizing: "border-box",
  width: "100%",
  resize: "none",
  padding: "12px 14px",
  border: "1px solid var(--danger-solid)",
  borderRadius: "8px",
  fontFamily: "inherit",
  fontSize: "17px",
  lineHeight: "24px",
  color: "var(--ink)",
  background: "var(--surface)",
};

// True inside an MField that has an error: its box turns red.
const FieldInvalid = createContext(false);

/** "9000000001" is shown as "90000 00001". */
function grouped(digits) {
  return digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
}

/**
 * The ten digits of what was typed, pasted or filled in. A whole number that came with the
 * country code ("+91 90000 00001") or a leading 0 loses that prefix, not its last digits.
 */
export function mobileDigits(text) {
  let digits = String(text ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/**
 * MErrorLine({ icon, children }): the red line with a warning triangle. role="alert", so it is
 * read out when it appears. `icon` is another icon name ("wifi-off" for no network).
 */
export function MErrorLine({ icon = "triangle-alert", children, ...rest }) {
  return (
    <div {...rest} role="alert" style={ERROR_LINE}>
      <Icon name={icon} size={18} stroke="var(--danger-text)" strokeWidth={1.75} />
      {children}
    </div>
  );
}

/**
 * MField({ label, helper, error, gap: "8"|"6", children }): a <label> around its words and one
 * control (MTextInput, MPhoneField, MTextArea, or MInputShell with the page's own input).
 * `helper` is a grey line under the box. `error` turns the box red; given as text it is also
 * written in an MErrorLine right after the label, as a sibling (the page's gap spaces it).
 * gap "6" is the label over the text box of the type dock.
 */
export function MField({ label, helper, error, gap = "8", children }) {
  const field = (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is the child the caller passes in
    <label style={String(gap) === "6" ? LABEL_6 : LABEL_8}>
      {label}
      <FieldInvalid.Provider value={Boolean(error)}>{children}</FieldInvalid.Provider>
      {helper ? <span style={HELPER}>{helper}</span> : null}
    </label>
  );
  if (typeof error !== "string" || error === "") return field;
  return (
    <>
      {field}
      <MErrorLine>{error}</MErrorLine>
    </>
  );
}

/** MInputShell({ invalid, children }): the 56px bordered box. Red inside an MField with an error. */
export function MInputShell({ invalid, children }) {
  const inField = useContext(FieldInvalid);
  const bad = invalid ?? inField;
  return (
    <span data-invalid={bad ? "true" : undefined} style={bad ? SHELL_ERROR : SHELL}>
      {children}
    </span>
  );
}

/**
 * MTextInput({ invalid, ...inputProps }): the 56px box with one text input (type "text" unless
 * given). Everything else (value, onChange with the native event, placeholder, ref) goes to the
 * <input>.
 */
export function MTextInput({ invalid, ...props }) {
  const inField = useContext(FieldInvalid);
  const bad = invalid ?? inField;
  return (
    <MInputShell invalid={bad}>
      <input type="text" {...props} aria-invalid={bad ? "true" : undefined} style={INPUT} />
    </MInputShell>
  );
}

/**
 * MPhoneField({ value, onChange, invalid, ...inputProps }): "+91", a hairline, then ten digits
 * shown as 5 + 5. `value` is the bare digits; `onChange(digits)` gets at most ten of them.
 */
export function MPhoneField({ value = "", onChange, invalid, ...props }) {
  const inField = useContext(FieldInvalid);
  const bad = invalid ?? inField;
  return (
    <MInputShell invalid={bad}>
      <span style={PREFIX}>+91</span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        {...props}
        value={grouped(value)}
        onChange={(event) => onChange?.(mobileDigits(event.target.value))}
        aria-invalid={bad ? "true" : undefined}
        style={INPUT}
      />
    </MInputShell>
  );
}

/**
 * MTextArea({ invalid, ...textareaProps }): the 3-row text box (98px high). Everything else goes
 * to the <textarea>.
 */
export function MTextArea({ invalid, ...props }) {
  const inField = useContext(FieldInvalid);
  const bad = invalid ?? inField;
  return (
    <textarea
      rows={3}
      {...props}
      aria-invalid={bad ? "true" : undefined}
      style={bad ? TEXTAREA_ERROR : TEXTAREA}
    />
  );
}
```

### 6.18 `index.js` (the barrel)

The complete file `src/components/ts/m/index.js`:

```js
// The phone-width kit ("ts/m"). Import from "@/components/ts/m/index.js".
// Every part is lifted from the artboard named in its file; none takes a colour or a size.

export { MBackLink } from "./MBackLink.jsx";
export { MBadge } from "./MBadge.jsx";
export { MLegend, MMonthBarRow, MRankBarRow } from "./MBars.jsx";
export { BrandHeader, BrandMark40 } from "./MBrand.jsx";
export { MButton } from "./MButton.jsx";
export { MCard } from "./MCard.jsx";
export {
  MErrorLine,
  MField,
  MInputShell,
  MPhoneField,
  MTextArea,
  MTextInput,
  mobileDigits,
} from "./MField.jsx";
export { MIconButton } from "./MIconButton.jsx";
export { MJobCard } from "./MJobCard.jsx";
export { MetricLg, MetricMd } from "./MMetric.jsx";
export { MNote } from "./MNote.jsx";
export { MPendingBanner, MPendingRow } from "./MPending.jsx";
export { HeardLine, PickList, PickRow, ReplyHead56, ReplyLine, SpeakingRow } from "./MReply.jsx";
export { MFieldRow, MRowList, MVisitRow } from "./MRowList.jsx";
export { ColumnHostContext, MBottomSheet, MGrabber, useColumnHost } from "./MSheet.jsx";
export {
  CardHead,
  CardSubtitle16,
  CardTitle17,
  ListTitle22,
  PageTitle22,
  PageTitle24,
  SectionTitle17,
  SheetTitle22,
} from "./MTitles.jsx";
```

### 6.19 The gallery: `gallery/samples.js`, `gallery/MKitFrames.jsx`, and the placeholder

Both gallery files were copied in 6.1. Do not edit them.

- `gallery/samples.js`: plain data, no imports. `samplesFor(lang)` returns the sample words of every frame (`en`, with the `hi` words laid over it); `sampleText(lang, "<frame>.<name>")` returns one. Every value is copied from `artboard.mjs texts`. The check script of section 9 imports this same file, so the gallery and the checks cannot drift apart.
- `gallery/MKitFrames.jsx`: exports `MKitFrames()`. It reads the language with `useLang()` and `?m=` with `useSearchParams()`. It draws 22 frames; each is `<section aria-label="kit m/<id>">` holding a caption and a box that reproduces the artboard region the parts sit in (same width, padding and gap), with the artboards' root text settings written on the box so that nothing of the page around it leaks in. Frames, in order: `brand`, `login`, `otp`, `signup-name`, `perm`, `job-shop`, `job-solo`, `pending`, `jobs-solo`, `jobs-shop`, `hisaab-solo`, `hisaab-shop`, `home`, `mywork`, `passport`, `reply-network`, `reply-history-solo`, `reply-history-shop`, `reply-pick`, `dock-type`, `sheet-saved`, `sheet-reason`. With `?m=<id>` only that frame is drawn. The two sheet frames draw a 390 x 844 phone column (the artboards' root style) that provides `ColumnHostContext`, with an `MBottomSheet` open in it, ONLY when asked for by `?m=sheet-saved` or `?m=sheet-reason` (a modal dialog blocks the rest of a page, so they are never open in the full gallery; there they show a link instead).
- Boxes used: page body `width: 390px; padding: 20px; gap: 12px` (or gap 14; `20px 20px 28px` for Hisaab; `28px 24px`/20 for login; `24px 24px`/18 for the other start pages); the inside of a bottom sheet `padding: 10px 20px 24px; gap: 16px` (or 14); the type dock `padding: 14px 20px 20px; gap: 10px`; a card of the `replies` board, 283px wide; the passport page on `var(--surface-page)`.

Now wire the placeholder you found in 2.4. Replace the BODY of that file so that it renders `<MKitFrames />` and nothing else. Keep its path, its export kind and name, and its parameter list. For a default export named `KitSectionM` the whole file becomes:

```jsx
// The phone section of the kit gallery (DEV only, /dev/kit).
import { MKitFrames } from "@/components/ts/m/gallery/MKitFrames.jsx";

export default function KitSectionM() {
  return <MKitFrames />;
}
```

Use the name and export kind the placeholder already has; change only what is between its braces and its imports. Then open `http://localhost:5173/dev/kit` (section 9 captures it) and confirm the frames are there.

---

## 7. Strings

This step owns no strings file and adds no key. The kit reads the seven keys of 4.5 from `src/strings/base.js` (F1A) through `useT()`; every other word is a prop.

For reference, the mechanism (unchanged, `src/i18n/index.jsx` and `src/strings/index.js`): a strings file default-exports `{ hi: { "area.key": "…" }, en: { … } }` with flat dotted keys; every file of `src/strings/` is merged by an `import.meta.glob` loader; `t("key", { n: 2 })` replaces `{n}` holes; an unknown key falls back to Hindi, then to the key itself. There is no plural engine: English uses separate `…one` / `…many` keys and Hindi one form; counts in this kit go through `jobsCount(lang, n)`.

The gallery's sample words live in `gallery/samples.js`, not in a strings file: they are sample data for a DEV page.

---

## 8. Tests

File: `src/components/ts/m/kit.m.test.jsx` (copied in 6.1; do not edit it, except as 8.3 allows). It starts with `// @vitest-environment jsdom`, calls `cleanup` after each test, and uses one local render helper:

```jsx
function draw(node, { lang = "en", at = "/" } = {}) {
  return render(
    <LanguageProvider initial={lang}>
      <MemoryRouter initialEntries={[at]}>{node}</MemoryRouter>
    </LanguageProvider>,
  );
}
```

It also has `iconsIn(root)`, which returns the kit icon names drawn inside an element by comparing the SVG children with `ICON_NODES` (the `Icon` component writes no name on its `<svg>`), and `Where`, a route element that prints the router's pathname and state. Tests query by role and visible text and by the `data-*` hooks of 5.18. No test asserts a class name or a style string, except two that read an inline `width` in % (bar clamping) and one that reads `bottom` (keyboard inset): those values are computed from props.

### 8.1 The 57 cases (48 `it` blocks; the `it.each` tables make the rest)

MButton
1. Default: a `<button type="button">` named by its children, `data-variant="primary"`, `data-size="56"`, the `check` icon, and `onClick` fires once.
2. `secondary` + `size="48"` are marked; a `ghost` is `data-size="48"` whatever `size`; `flex` + `align="start"` keep `data-size="56"`.
3. `type="submit"` inside a `<form>` submits it.
4. `disabled`: the button is disabled, no `aria-busy`, no click. `busy`: disabled, `aria-busy="true"`, no click.
5. `to` + `state`: a link with `href="/jobs"`; a click navigates and the state arrives.
6. `as="a" href target`: a link with those attributes. `to` + `disabled`: `aria-disabled="true"` and a click does not navigate.

MIconButton
7. `ghost40` is a button named by `label` drawing `pencil`; `square56` draws `mic`; `icon="x"` replaces the glyph; `onClick` fires.
8. With `to` it is a link with that href.

MBadge and MNote
9. Badge: a `<span>` with `data-tone` and its icon; no icon when none is asked; an unknown tone is `neutral`. Note: `data-tone="success"` and the `check` icon around its text.

MBackLink
10. A link named by its children with the `chevron-left` icon; a click goes to `to` with `state`.

Titles
11. `PageTitle24`, `PageTitle22`, `ListTitle22 count={7}` ("Open jobs · 7") are level-1 headings; `SheetTitle22` is a level-2 heading and carries `id`; `SectionTitle17` is a `<div>`; `CardHead` puts the subtitle after the title, and no subtitle element when none is given.
12. `ListTitle22` without `count` is just its children.

MCard
13. `pad="20" gap="14" as="section"`: a `<section>` with `data-card="20/14"` and its children.
14. An undrawn pair (`20/12`) draws `data-card="16/12"` and logs one console error.

Row lists
15. `MRowList pad="4"` with two `MFieldRow`s (a text value, a badge value) and `MRowList pad="2"` with two `MVisitRow`s (one without an amount: two cells only).

MJobCard
16. Job 141 (new, due the next day, `now` fixed at 28 Nov 2026): a link to `/jobs/37` with `data-job`, `data-status="new"`, no `data-late`; shows `141`, `Sharma ji · Swift`, the English work line, `Raju`, `Due tomorrow`, the info badge `New`; icons `user, calendar, plus`; a click navigates.
17. Job 139 (waiting for parts, overdue): tones in order `warning, danger`; `data-late="true"`; `Late`; `Due Nov 26`; icons `user, calendar, package, triangle-alert`.
18. Hindi screen: names stay `Sharma ji · Swift`, `Raju`; the work line is the Hindi one; `कल तक`; `नया`.
19. A completed job with no customer, no assignee, no work: `to` and `state` are honoured; only the vehicle is the title; no due text; one icon (`check`), tone `success`.

Pending money
20. Banner in English: link to `/pending`, text `Pending money₹1,450 · 2 jobs`, icons `clock, chevron-right`. In Hindi with `pad="14px 16px"`: `…₹9,300 · 4 job`.
21. Row: the label, `₹1,450` and `1 job` as separate texts.

Figures and bars
22. `MetricLg`, `MetricLg tabular`, `MetricMd`, `MLegend` draw their text.
23. Rank row: the amount cell holds the amount; with no amount the cell exists and is empty; `pct` 60 -> `60%`, 140 -> `100%`, -3 -> `0%`.
24. Month row: label, both values, `79%` and `25%` (25.4 rounded).

MBottomSheet
25. Closed: no dialog, no children.
26. Open inside a `ColumnHostContext` provider: a dialog named by `labelledBy`, inside the column element; the sheet's first child is the grabber.
27. `label` names it; `host` places it.
28. Escape calls `onClose` once.
29. A pointer-down on the scrim calls `onClose`; with `scrimTap="none"` it does not. (The test waits 20ms after opening: a dialog starts to listen for outside taps a moment after it opens.)
30. `keyboardInset={280.4}` sets `bottom: 280px` on the sheet.

Reply parts
31. `ReplyHead56`: the title carries `id`, `data-tone`, the icon; with a subtitle the subtitle follows the title.
32. `ReplyLine` is a `<p>`.
33. `SpeakingRow` is a `<button type="button">` named by its children with `volume-2`; a tap calls `onStop`.
34. `HeardLine` shows the sentence in curly quotes with the `mic` icon.
35. `PickList` + two `PickRow`s: two buttons; text is title + subtitle; `chevron-right`; a tap calls `onClick`.

Brand
36. `BrandHeader` shows `KaamKosh` and the tagline in English, then in Hindi; one `mic` icon.
37. `BrandMark40` draws `mic`.

Fields
38. `MField` + `MTextInput`: found by its label, `type="text"`, placeholder, typing changes it, the helper shows, no alert.
39. `error="Wrong team code."`: one alert with that text and `triangle-alert`, placed after the `<label>` (not inside it); the box has `data-invalid`; the input has `aria-invalid="true"`.
40. `error` (boolean true): no alert, the box is `data-invalid`, `type="tel"` passes through.
41. `MInputShell` holds a page's own input.
42. `MErrorLine icon="wifi-off"` draws that icon.
43. `MPhoneField`: `type="tel"`, `inputmode="numeric"`, `autocomplete="tel-national"`, the `+91` prefix; typing ten digits calls `onChange("9000000001")` and shows `90000 00001`; a pasted `+91 91234 56789` gives `9123456789`; `09000000002` gives `9000000002`; extra digits are cut; three digits show ungrouped.
44 to 52. `mobileDigits` table: `""`, `null`, `98765`, `98765 43210`, `+91 98765 43210`, `919876543210`, `09876543210`, `9198765432` (ten digits starting 91 stay), `98765-43210-99`.
53. `MField gap="6"` + `MTextArea`: a `<textarea rows="3">` found by its label; typing calls `onChange`.

The kit gallery
54, 55. `MKitFrames` at `/dev/kit` in `en` and in `hi`: the 22 frames in order, no dialog open, the OTP error sample present once.
56. At `/dev/kit?m=sheet-reason`: one frame, a dialog named "Why not?", a "Cancel" button.
57. `sampleText`: `hi` keeps "OK" where the artboards do, translates where they do; an unknown key is `undefined`.

### 8.2 Existing tests

Every existing test file must keep passing untouched, including the old `src/components/kk/parts.test.jsx` (the old kit stays until F2). This step deletes and rewrites no test. The frontend total after your step = the baseline you recorded in 2.3 + 57 (plus whatever F1W, running beside you, adds under `src/components/ts/w/`).

### 8.3 If a test fails on the real foundation

- A test of group "MBottomSheet" fails: compare the real `Modal.jsx` with 4.2. If the real Modal marks its scrim differently, the test already falls back to "the element just before the dialog"; if it still fails, it is a foundation issue: report the point of 4.2 that does not hold. Do not edit `Modal.jsx`. Leave the test as it is and list it as failing in the hand-over.
- Test 16, 17, 18, 20 or 21 fails on a formatted text: the formatter probe of 2.3 already told you; report it as a foundation issue with the expected and actual text. Do not edit `format.js` and do not change the expected text.
- Test 36 fails: `brand.name` / `brand.tagline` are missing or worded differently in `base.js`: foundation issue, report the two values found.
- Any other failure is in a file of this step: fix the part file so that the test passes, keeping section 5 true, and say what you changed in the hand-over.

---

## 9. Verification

### 9.1 Tests and lint, scoped to this step

```bash
. <scratch>/tmp/F1M/env.sh
cd $FE && npx vitest run src/components/ts/m/kit.m.test.jsx           # Tests 57 passed
cd $REPO && npx biome check frontend/src/components/ts/m               # no errors, no fixes pending
cd $REPO && npx biome check <the placeholder file of 2.4>
```

If Biome reports formatting only, run `npx biome check --write frontend/src/components/ts/m` once and re-run the check. The files in `$A` were formatted with the repository's `biome.json`, so nothing should change.

### 9.2 The gallery against the artboards

Both servers are already running (canvas `http://localhost:4310`, app `http://localhost:5173`); never start or stop one.

Artboard captures. The 42 source artboards (21 boards, `en` and `hi`) were already captured with `fidelity.mjs artboard` for this brief; the artboards do not change. Use that folder:

```bash
. <scratch>/tmp/F1M/env.sh
ls $BOARDS | wc -l      # 42   (BOARDS is set in env.sh: $SP/tmp/briefs/F1M/cap/boards)
```

Only if that folder is missing or does not hold 42 sub-folders, change the `BOARDS` line of `env.sh` to `export BOARDS=$OUT/boards` and make the captures again (about 17 seconds each, so run the loop in the background or in two halves):

```bash
. <scratch>/tmp/F1M/env.sh
for lang in en hi; do
  for b in login otp signup-name mic-permission raju-job141 imran-job imran-pending imran-jobs raju-jobs \
           imran-hisaab meena-hisaab meena-home raju-mera-kaam raju-passport network imran-history \
           salim-history replies type-mode reply-saved meena-job137; do
    node $T/fidelity.mjs artboard --file $lang-$b.dc.html --out $BOARDS/$lang-$b
  done
done
```

App captures: three per language. The gallery has fixed-width frames, so the viewport only has to be wide: 1440 x 900, full page, no touch, no login.

```bash
. <scratch>/tmp/F1M/env.sh
for lang in en hi; do
  node $T/fidelity.mjs app --url "http://localhost:5173/dev/kit" --lang $lang --w 1440 --h 900 --full \
    --do "eval:document.documentElement.dataset.still=1" --out $OUT/app-$lang/main
  node $T/fidelity.mjs app --url "http://localhost:5173/dev/kit?m=sheet-saved" --lang $lang --w 1440 --h 900 --full \
    --do "eval:document.documentElement.dataset.still=1" --do "wait:300" --out $OUT/app-$lang/sheet-saved
  node $T/fidelity.mjs app --url "http://localhost:5173/dev/kit?m=sheet-reason" --lang $lang --w 1440 --h 900 --full \
    --do "eval:document.documentElement.dataset.still=1" --do "wait:300" --out $OUT/app-$lang/sheet-reason
done
```

READ `$OUT/app-en/main/app.png`, `$OUT/app-hi/main/app.png` and the two sheet PNGs of each language with the Read tool. Each capture prints `app console errors:` when there are any: there must be none from files of this step.

The check: one command per language.

```bash
. <scratch>/tmp/F1M/env.sh
node $A/kitcheck-m.mjs --lang en --boards $BOARDS --app $OUT/app-en \
  --samples $FE/src/components/ts/m/gallery/samples.js | tee $OUT/kitcheck-en.txt
node $A/kitcheck-m.mjs --lang hi --boards $BOARDS --app $OUT/app-hi \
  --samples $FE/src/components/ts/m/gallery/samples.js | tee $OUT/kitcheck-hi.txt
```

`kitcheck-m.mjs` holds 76 checks. For each it finds an anchor text (a sample word) in the artboard dump and inside the gallery frame, walks up to the root of the part, and compares the two subtrees element by element: every computed style of the dump (font, colours, padding, borders, radius, gaps, flex, shadow, stroke…), width and height, the text, the icon paths, placeholders. Position is not compared (the gallery is laid out differently from a screen). Its header comment explains each field of a check. It prints one line per check and a summary, and exits 1 when a check fails.

Done means (the five acceptance points of ARCHITECTURE.md 9.1, restated for a kit):

1. Every text of a part has the artboard's font family, size, weight, line height, colour and letter spacing, and every element of a part has the artboard's box (width and height): the check line is `ok`.
2. Every icon matches by paths, size, stroke and stroke width: same line.
3. Every container (button, badge, card, row, list, sheet, scrim) has the artboard's padding, border, radius, background, shadow and gaps: same line.
4. A frame holds nothing but the sample words of `samples.js`: the check compares texts pairwise.
5. The Hindi run shows no clipped or overlapping text that the hi artboard does not show: look at `app-hi/main/app.png` beside the hi artboard PNGs in `$BOARDS`.

Expected result on the real foundation:

- English: `76 checks, 0 failed, 0 expected differences (en)`.
- Hindi, while the old `src/strings/common.js` still exists (it does until F2): `76 checks, 0 failed, 1 expected differences (hi)`. The one `EXPECTED` line is "MJobCard (waiting for parts, late)": its two badges show the old Hindi words (4.5), so their texts and widths differ. Copy that line into the hand-over. After F2 the line becomes `ok` by itself.

The script already allows for these, with the reason written in it; they are not defects: `textAlign` on a button the artboard draws as `<button>` (browser default `center`, the kit resets it to the inherited value; nothing moves, the label is centred by flex); `textDecorationLine` on the icon-only "Speak instead" link; `overflow` and `flexShrink` of the bottom sheet (undrawn scrolling); the height of the last button of the Hindi Hisaab artboard (that artboard is a fixed frame its Hindi text overflows, so the artboard squeezes its last item to 49px; the app scrolls and keeps 56px).

### 9.3 When a check says DIFF or MISSING

Work through this list in order and stop at the first that applies.

1. `MISSING … no gallery frame`: the gallery is not mounted (6.19) or the capture hit another page. Open `app.png`.
2. A `DIFF` line of the form `<span> "₹1,450 · 2 jobs": text | app "…"` on a text that goes through a formatter or a string key (`₹1,450 · 2 jobs`, `Due tomorrow`, `2 jobs`, the brand tagline, a status word in English), or `MISSING … anchor not found in the gallery frame` for "KaamKosh": the F1A formatter or key gives another wording. Foundation issue: report the expected and the actual text; change nothing.
3. Almost every check differs by `width` (and nothing else) on text elements: the fonts are not the artboards' fonts. Foundation issue (F1A, owner decision D2): report three sample lines; change nothing.
4. Many checks differ in the same property on `<button>` elements (`padding…`, `fontFamily`, `backgroundColor`, `borderTopWidth`): the real `kk-btn-reset` is not the rule of 4.6. Foundation issue: quote the rule found in `src/index.css`; change nothing.
5. `paddingTop` of `BrandHeader` or `paddingBottom` of the sheet differs: the real `kk-safe-top` / `kk-safe-bottom` is not the rule of 4.6. Foundation issue; change nothing.
6. A check of one part differs in a value that comes from that part's own style constant: open `$OUT/jsx/en-<board>.jsx`, find the element quoted in that part's step of section 6, and make the constant equal to the generated object, property for property. Re-run 9.1 and 9.2. Say in the hand-over which constant changed and why. (This should not happen: all 76 checks passed against these files.)
7. `structure: artboard has N elements, app has M` in a sheet check: the real `Modal` wraps the sheet differently from 4.2 point 4, or adds elements inside it. Foundation issue: report the two tag lists the line prints.

A foundation issue never blocks the rest: finish every other check and report.

### 9.4 The whole repository

```bash
. <scratch>/tmp/F1M/env.sh
cd $REPO
npm run lint                 # biome check . : must pass
npm test -w frontend         # every frontend test passes: your baseline + 57 (+ F1W's, if it has landed)
npm run check                # lint + typecheck + all workspaces' tests
```

Expectations for `npm run check` at this point of the plan:

- `lint` and the frontend tests must pass with your files in.
- Errors or failures inside `src/components/ts/w/` or the web gallery placeholder belong to F1W, which runs at the same time as you in the same tree: not yours. Re-run once after a minute; if they remain, list them in the hand-over and do not touch them.
- Backend tests that need Postgres fail when no database is reachable (`DATABASE_URL`): acceptable only if the same tests fail with your files moved away; say so in the hand-over.
- The old screens look wrong in a browser between F1 and F2 (the CSS reset is gone); their tests still pass. Not yours.
- Nothing else may fail.

---

## 10. Pitfalls

1. **Do not retype or "improve" a style object.** Order, units and string values are the artboard's. `"600"` stays a string. A badge is `border` then `background`, a note `background` then `border`: both are right.
2. **There is no CSS reset.** A `<button>` is `box-sizing: border-box` with its own padding, font, `text-align: center` and `align-items: flex-start`; an `<a>` or `<span>` is content-box. That is why `square56` carries `boxSizing: "content-box"`, why converted parts carry `kk-btn-reset`, and why parts the artboards already draw as `<button>` (`ghost40`, `PickRow`) carry NO reset. Do not add or remove a reset.
3. **Borders add to content-box sizes**, as drawn: the 56px reply circle is 58 outside, the 44px pending disc 46, `square56` 58. Do not add `box-sizing` to make them "exact".
4. **Duplicate keys.** The generator prints `justifyContent` twice for the left-aligned reasons (and `background` twice for the pretend-OTP card of U1). An object literal with a duplicate key fails Biome; the kit keeps the last value by spreading `START` over the base string.
5. **Old words until F2.** `status.*` comes from the old `common.js` until F2 deletes it (4.5). Do not "fix" `MJobCard` by hard-coding words, and do not touch `common.js` or `base.js`.
6. **`MField` with an error returns two elements** (the label, then the error line). Inside a flex column that is what the artboard draws. Do not wrap them in a `<div>`.
7. **Biome a11y**: every `<button>` has a `type`; icons are `aria-hidden` (the `Icon` component does it); no `<a>` without a real target (links are router `Link`s or `as="a"` with an `href`); the one `biome-ignore` in `MField.jsx` has its reason. Do not add an ignore without a reason after the colon.
8. **Radix dialogs** hide the rest of the page from assistive technology and block pointer events outside while open. Never open two bottom sheets at once; that is why the sheet frames open only with `?m=`.
9. **Scrim taps in tests** need a moment after the dialog opens (test 29 waits 20ms). Do not make it synchronous.
10. **Hindi line boxes are taller** than Latin ones (Noto Sans Devanagari). Rows, cards and sheets grow with their text exactly as the hi artboards do; no kit part has a fixed height around text except buttons, badges and fields, whose heights are the artboards'.
11. **Things that look shared but are not**: phone badge 32px vs web badge 24px; `PageTitle22` vs `ListTitle22`; sheet gap 16 vs 14; banner padding 12 vs 14; month label 56 vs 80; list padding 4 vs 2; reply line 19 vs 18; the 56px reply head vs the 44px head of the `replies` board (not built); `MCard` vs the job card vs the pending row.
12. **Two engineers, one tree.** F1W is writing `src/components/ts/w/` and its gallery placeholder while you work. Never run a formatter or a fix over anything but your own paths (`npx biome check --write frontend/src/components/ts/m`, never `npm run format`).
13. **Captures go under `$OUT` only.** Never write into the repository from a tool, never start, stop or rebuild a server, never commit.

---

## 11. Hand-over

Return exactly this report, filled in.

```
F1M hand-over

1. Files changed
   - created: <the 20 files of section 3, one per line>
   - rewritten (body only): <path of the gallery placeholder, its export name>
   - any file whose content differs from $A: <path, what changed, why>   (or "none: all identical to F1M-files")

2. F1A pre-flight (2.3)
   - missing files / exports / classes / keys: <list or "none">
   - formatter probe: <"all 16 lines as expected" or each differing line: expected | actual>
   - test baseline before this step: <N tests passed>

3. Tests
   - npx vitest run src/components/ts/m/kit.m.test.jsx: <57 passed | list of failing test names with the reason of 8.3>
   - npm test -w frontend: <total passed / failed>
   - biome: <clean | findings>
   - npm run check: <passed | each failure with its owner: F1M / F1W / backend-no-database / other>

4. Gallery fidelity (one line per artboard pair, from kitcheck-en.txt and kitcheck-hi.txt)
   login: en <matched | N differences>, hi <…>
   otp: … signup-name: … mic-permission: … raju-job141: … imran-job: … imran-pending: … imran-jobs: …
   raju-jobs: … imran-hisaab: … meena-hisaab: … meena-home: … raju-mera-kaam: … raju-passport: …
   network: … imran-history: … salim-history: … replies: … type-mode: … reply-saved: … meena-job137: …
   - summary lines: <the last line of each kitcheck run>
   - EXPECTED lines (old Hindi status words until F2): <copied>
   - every DIFF / MISSING line left, with the rule of 9.3 that applies and what you did
   - console errors in the captures: <none | text>

5. Foundation issues found (do not fix; one entry each)
   - file, what is wrong, the artboard and generated-JSX line or the test / check line that proves it

6. Not done
   - <anything skipped, for example "gallery not mounted: no phone placeholder", with the reason>
```
