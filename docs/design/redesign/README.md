# Frontend redesign: architecture and scoping documents

These are the working documents the Tessera redesign of the frontend was planned and built from (28 to 29 Nov 2026). They are kept as a record of how the work was scoped. Where a document and the code disagree, the code is right: most of these were written before the build, and review fixes after it were not written back.

## Placeholders in the text

- `<repo>` is the repository root.
- `<scratch>` is a temporary folder that held the build's helper tools and captures. It is not in the repository. `<scratch>/tools/artboard.mjs` turned an artboard into JSX and `<scratch>/tools/fidelity.mjs` rendered an artboard and the app side by side; `<scratch>/tmp` held their output.

## What each document is

| Document | What it is | Written |
|---|---|---|
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | The build plan: layout rule (phone design for phones and tablets, web design for wide screens), folder layout, routes, the kit, the API seam, the work units and who owns which file, open questions and their answers | Before the build |
| [`DECISIONS.md`](DECISIONS.md) | The owner's decisions. They override `ARCHITECTURE.md` where the two differ | Before the build |
| [`frontend-map.md`](frontend-map.md) | A map of the frontend as it was before the redesign | Before the build |
| [`api-map.md`](api-map.md) | The backend's calls and shapes as they were at the start. Superseded by `docs/architecture/api_completion.md` | Before the build |
| `design-mobile-*.md`, `design-web-*.md` | A written spec of every artboard: boxes, styles, words in English and Hindi, states, and what feeds each part | Before the build |
| [`briefs/F1A.md`](briefs/F1A.md) to [`briefs/F4.md`](briefs/F4.md) | Briefs for the foundation: tokens and shared parts (F1A), the phone kit (F1M), the web kit (F1W), shells and routes (F2), the API seam and data hooks (F3), the voice core (F4). Drafts: the foundation was built from them, but they were not revised afterwards, and the eleven screen units had no briefs of their own | Before the build |
| [`briefs/CONTRACTS.md`](briefs/CONTRACTS.md) | The foundation as built: every kit part, hook, helper and voice value with its props, generated from the code. The screen units built from this | After the foundation |
| [`gap/SEAM.md`](gap/SEAM.md) | The API seam and data hooks added for the gap screens (read-back, receipts, filters, bill, words, hints, brief, today), with real examples | After the gap foundation |
| [`gap/CORE.md`](gap/CORE.md) | The voice core added for the gap screens: held state, speech language, what `replyLook` returns, preview fixture names, stub contracts | After the gap foundation |

The gap list itself is [`docs/product/design-gap-for-biswa.md`](../../product/design-gap-for-biswa.md). The design artboards are in `canvas/` (`en-*`, `hi-*`, and `en-gap-*` for the gap screens).

## Work units

Foundation: F1A and F3, then F1M and F1W, then F2, then F4. Screens: U1 phone start, U2 phone voice sheets, U3 phone solo, U4 phone shop, U5 phone manager and money, U6 web start, My work and passport, U7 web voice, U8 web solo and customer, U9 web shop, U10 web manager home, U11 web Hisaab and Ask. Gap screens: seam, core, then voice (phone, web), job lists (phone, web), job page and bill (phone, web), Home, customer, account and words.
