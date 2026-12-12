# KaamKosh: rules for Claude

## Premium UI rules (apply to every new or changed screen, web and mobile)

Detail and reasons: `docs/design/premium-polish-2026-12-12.md`.

Visual

- Nested radius: inner radius = outer radius − padding.
- Borders are alpha (`oklch(... / 0.1-0.14)`), not solid hex. Solid only for input borders.
- Colours in OKLCH (keep a hex fallback first). Gradients use `in oklch`.
- Icon stroke matches the text weight beside it (1.75 / 2 / 2.25).
- Scrolling chip rows fade at the edges with a mask.
- Icon swaps cross-fade with a small blur, never a hard swap.
- Dark surfaces get depth from a lighter step plus a white-alpha top edge, not shadows.
- Full-height blocks use `dvh`, never `vh`.
- White-background images on tinted surfaces use `mix-blend-mode: multiply`.

Motion and feel

- Success is felt: colour change, drawn tick, short haptic. Not just "Saved".
- Grow the same element (mic into voice sheet, card into details). Do not swap it out.
- Rubber-band on sheets past the edge. Reveals use a mask wipe.
- While listening or confirming, dim everything except the active element.
- Frequent actions animate under 120 ms. Rare moments may animate more. Always honour `prefers-reduced-motion`.
- Respond in under 400 ms: show a cue within 100 ms, live words or progress after that.
- Easing: `--ease` or a spring, not plain `ease-out`. Never `transition: all`. Animate `transform` and `opacity` only.

Interaction

- Thumb zone for primary actions. Touch targets 48 px or more, mic 64 px or more.
- Fewer choices: one primary action per screen state, the rest behind "More".
- No hamburger or deep menus. 4-5 bottom tabs on mobile.
- No hidden thresholds: every gesture has a button twin, no long-press needed.

## Standing rules

- No commit, push or deploy until Wilson says so.
- Never print keys, `.env` values or the live database URL. No changes to the live database.
- Sentence-case labels. Strict TypeScript for new code.

## Voice screen flow (decided 12 Dec 2026, direction C)

- Full-screen voice view uses the web voice-panel colours (`--shell` tones), not a new theme.
- Order: speak with live words, then understanding spinner, then spoken read-back while fields fill, then confirm with auto-save after 4 s (Edit stops it), then close onto the job.
- Jobs screen has a Cards and List switch. Home uses tiles and icons, not sentences.
- Reference mockup: `docs/design/mobile-final-2026-12-12.html`.
