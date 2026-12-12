# Premium polish: design rules checked against KaamKosh

Date: 12 Dec 2026. Report only. No code was changed.

Scope: the 22 tips Wilson pasted, checked against `frontend/src` (tokens in `index.css`, inline styles in components). Each tip is marked Apply, Adapt or Skip, with where and how.

## Where we are today

| Area | Today | Source |
|---|---|---|
| Colours | Hex tokens only. No `oklch()` anywhere. | `index.css:11-80` |
| Borders | 73 solid `1px solid var(--line)` borders | grep in `frontend/src` |
| Radius | One scale (4, 6, 8, 12, 16, 24, full). No nested-radius rule. | `index.css:183-189` |
| Shadows | Three light shadows. No dark-surface depth rule. | `index.css:198-201` |
| Gradients | Few: `PANEL_GRADIENT` on the dark panel, a highlighter underline, a mask in job details. | `components/ts/tokens.js:10` |
| Icons | One `Icon` component, `strokeWidth = 2` fixed. | `components/ts/Icon.jsx:11` |
| Viewport height | 8 files use `100vh`, 8 use `100dvh`. | grep |
| Motion | 28 transitions, 12 reduced-motion rules, one ease token `--ease`, sheets use plain `ease-out`. | `index.css:169, 367` |
| Success feedback | Plain text such as "Saved." | `strings/shell.js:69` |
| Dark mode | Only the always-dark voice panel. No dark theme. | design system doc |

## Visual tips

| # | Tip | Verdict | What to do in KaamKosh |
|---|---|---|---|
| 1 | Inner radius = outer radius minus padding | Apply | Cards that hold a badge, image or button row: inner radius = card radius − padding. Add a note to the token block and a `--radius-inner` recipe (`calc(var(--r) - var(--pad))`). Check `MCard`, `WCard`, `MJobCard`, the reply card and the voice panel first. |
| 2 | Alpha borders, not solid hex | Apply | Replace `1px solid var(--line)` (73 places) with a token such as `--line-a: oklch(0.2 0.01 170 / 0.12)`. On the dark panel use a white alpha (`/ 0.10`). Keep `--line-strong` solid only for inputs, where contrast must hold. |
| 3 | OKLCH instead of HSL | Apply (we use hex, not HSL) | Rewrite the token block in OKLCH, same look. Then derive hover, pressed, soft and line from the primary by changing L and C only. Today they are hand-picked hexes. Keep a hex fallback line for old Android WebViews. |
| 4 | Gradients in OKLCH | Apply (small) | Any new gradient uses `linear-gradient(in oklch, …)`. Existing `PANEL_GRADIENT` and the hero fills get the same. Avoid gradients on text surfaces. |
| 5 | Icon stroke matches font weight | Apply | Add a `weight` prop to `Icon`: 1.75 beside 400, 2 beside 500-600, 2.25 beside 700. Today it is a fixed 2, so icons next to the bold money figures look thin. |
| 6 | Mask-fade carousels | Apply | Filter chips, job-type chips, language list and the home tiles row scroll sideways. Add `mask-image: linear-gradient(to right, transparent, #000 16px, #000 calc(100% - 24px), transparent)`. Already used once in `details.css:233`; make it a `kk-fade-x` class. |
| 7 | Blur on icon swap | Apply | Mic to stop, mic to spinner, send to tick, tab filled to outline. Cross-fade with `filter: blur(3px)` plus scale 0.9 over 160 ms. One `kk-icon-swap` helper. |
| 8 | Dark mode: lighter surfaces, not shadows | Apply (voice panel now; any dark theme later) | On `--shell` use a stepped ladder: `--shell`, `--shell-raised`, `--shell-overlay`, `--shell-high` already exist. Rule: depth = next step up plus a 1px white-alpha top edge. No black drop shadows on dark. |
| 9 | `dvh` instead of `vh` | Apply | Fix 8 files: `WebPassport`, `WebLanguage`, `RepliesGallery`, `WebShell`, `Unreachable`, `FilterPopover`, `WebAsk` (the web ones are low risk, but `WebShell` and `RepliesGallery` can open on phones). Use `100dvh`, or `100svh` for hero blocks that must not jump. |
| 10 | `mix-blend-mode: multiply` for white-background shots | Adapt | We have few product shots. Use it on any pasted bill or receipt photo and avatar images with white backing, shown on the tinted surfaces. Low priority. |

## Motion and feel tips

| # | Tip | Verdict | What to do in KaamKosh |
|---|---|---|---|
| 11 | Make success felt, not just "Saved" | Apply (high value) | A saved job, a paid bill and a sent request get a 300 ms confirm: the button turns green, a tick draws in, a short haptic (`navigator.vibrate(12)` on Android) and an optional soft tick sound. Replaces the plain "Saved." strings. Voice-first fits: the spoken reply already says it, the screen should echo it. |
| 12 | Expand the same element, do not swap | Apply (key to the voice panel) | Mic button grows into the voice sheet; job card grows into job details (shared-element, View Transitions API where supported). This is the best answer to "the voice panel covers text": the panel is the mic, grown. |
| 13 | Rubber-band past the edge | Adapt | `overscroll-behavior-y: none` is set today (`index.css:266`), so there is no bounce. Keep it on the page, but on sheets and the voice panel drag past the limit with resistance (translate × 0.35) and spring back. |
| 14 | Reveal with masks | Apply | Bill totals, the before → after change and new reply cards wipe in with `clip-path: inset(0 100% 0 0)` to `inset(0)`. Only for reveals, not for every card. |
| 15 | Stage the focus (dim the rest) | Apply | While the mic is listening: page content drops to 40% opacity and 2px blur, the active card stays sharp. For the confirm step: dim everything except the number being confirmed. |
| 16 | Frequency of use: more use, less animation | Apply (rule) | Daily actions (open job, mark paid, switch tab) get under 120 ms and no flourish. Rare moments (first sign-in, first job saved, a month closed) may get the full motion. Respect `prefers-reduced-motion` everywhere (12 rules today; audit the rest). |
| 17 | Fitts' law: big and close | Apply | Primary actions sit in the thumb zone (bottom 35% of the screen). Minimum touch target 48 px for the electricians' work-worn hands and gloves. Mic at least 64 px. The centre-mic dock (option A) follows this. |
| 18 | Hick's law: fewer choices | Apply | Home shows at most 3 primary actions. Job page: one primary action by status, the rest behind "More". Language list stays 5. Answer cards: Yes / No only. |
| 19 | Cut the menu | Apply | Drop the web hamburger and any "More" page. 4-5 bottom tabs on mobile, a slim rail on web. Settings, language and sign-out move into one profile sheet. |
| 20 | No errant threshold | Apply | No tiny drag distances, no 2-second long-presses, no unlabeled swipe gestures. Each gesture has a button twin. Hands-free toggle must not need a precise hold. |
| 21 | Respond in under 400 ms | Apply (high value) | Show something in under 100 ms (ripple, "Listening…", skeleton). Anything over 400 ms shows live words (we have `/api/stt/stream`) or a progress cue. Add a latency budget row to the demo check: tap → listening cue, end of speech → first card, card → spoken reply. |
| 22 | Spring and ease choice | Adapt | Sheets use plain `ease-out` 200 ms (`index.css:367`). Move them to `--ease` (`cubic-bezier(.2,.8,.2,1)`) or a spring (`linear()` easing). One token pair: `--ease-out`, `--ease-spring`. |

## Order of work (when Wilson says go)

Quick, low risk, all visible:
1. Alpha border token and OKLCH token block (tips 2, 3).
2. `dvh` fix in 8 files (9).
3. `Icon` weight prop and blur icon swap (5, 7).
4. Mask-fade on chip rows (6).

Next, the premium feel:
5. Success confirm moment (11).
6. Nested radius pass on cards and the voice sheet (1).
7. Mic-grows-into-panel, dim-the-rest while listening (12, 15).
8. Sheet motion tokens and rubber-band on sheets (13, 22).

Last, as part of the redesign:
9. Nav cut, thumb-zone, target size and choice limits (17-20).
10. Latency budget and demo-check rows (21).

## Risks

- OKLCH: older Android WebViews (below Chrome 111) ignore it. Keep hex fallbacks first in each declaration.
- View Transitions and `clip-path` reveals: test on a low-end Android. Fall back to a plain fade.
- Alpha borders change contrast on tinted surfaces. Check text-adjacent borders against WCAG 3:1 for inputs.
- Haptics and sound: off by default in silent mode; never the only signal.
- Nothing here is verified in a browser yet. All "Apply" notes are design guidance, not tested changes.
