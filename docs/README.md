# KaamKosh docs

The index of everything under `docs/`. The product, the one-command run and the judge checklist are in the [root README](../README.md).

## product/ : what we are building and why

- [kaamkosh-specs.md](product/kaamkosh-specs.md): the Round 2 product spec, screen by screen.
- [kaamkosh-design-review.md](product/kaamkosh-design-review.md): the design brief for whoever draws the screens.
- [design-decisions.md](product/design-decisions.md): deviations from the agreed docs, with the reason, newest first.
- [design-critique-2026-11-28.md](product/design-critique-2026-11-28.md): a product designer's critique of the new screens.
- [design-vs-api-audit-2026-11-28.md](product/design-vs-api-audit-2026-11-28.md): is every screen display-ready from the API's answer?
- [design-gap-for-biswa.md](product/design-gap-for-biswa.md): what the backend has and the design does not yet draw.
- [product-review-2026-11-28.md](product/product-review-2026-11-28.md): CTO and head-of-product review before submission.

## architecture/ : how it is built

- [kaamkosh-system-design.md](architecture/kaamkosh-system-design.md): the system design: pipeline, rules, state, data model.
- [api_completion.md](architecture/api_completion.md): the API reference with every field and a typical client flow.
- [api-job-edit.md](architecture/api-job-edit.md): the job edit, delete and assign calls at the frontend seam.
- [screen-api-checklist.md](architecture/screen-api-checklist.md): which API call feeds which screen.
- [screens-vs-api-gap.md](architecture/screens-vs-api-gap.md): the 27 Nov gap list between the screens and the API.
- [coverage-matrix.md](architecture/coverage-matrix.md): every action, by role, in each script it is said in.
- [infra-setup.md](architecture/infra-setup.md): providers, keys, costs and hosting picks.

## design/ : the look

- [kaamkosh_design_system.md](design/kaamkosh_design_system.md): tokens, parts, words and the screen map.
- [designs/phase5-shop-word-memory.md](design/designs/phase5-shop-word-memory.md): design of the per-shop word memory.
- [redesign/](design/redesign/README.md): the redesign work: specs per screen, contracts, briefs and gap lists (start at its README).

## engineering/ : working on the code

- [bug-log.md](engineering/bug-log.md): every bug found and the rule it left. Read before any task.
- [golden-set.md](engineering/golden-set.md): the sentence set the rules and models are measured with.
- [frontend-handoff.md](engineering/frontend-handoff.md): what changed in the backend, for the frontend team.
- [frontend-integration-notes.md](engineering/frontend-integration-notes.md): how the live adapter maps the server's shapes.
- [before-public.md](engineering/before-public.md): the checklist before the link goes public.

## localisation/ : five languages

- [localisation-plan.md](localisation/localisation-plan.md): the plan and status for hi, en, kn, bn, ta.
- [localisation-for-biswa.md](localisation/localisation-for-biswa.md): what the redesigned screens need.
- [native-review/](localisation/native-review): `kn.csv`, `bn.csv`, `ta.csv`, every string with the English, for a native speaker to correct.

## demo/, pitch/, video/ : showing it

- [demo/hands-free-demo.md](demo/hands-free-demo.md): hands-free voice, notes for the demo.
- [pitch/KaamKosh-pitch-deck.pdf](pitch/KaamKosh-pitch-deck.pdf): **the pitch deck** (19 slides; the text is real text). Its source is [KaamKosh-pitch-deck.html](pitch/KaamKosh-pitch-deck.html), printed to PDF at 1920x1080 with headless Chrome (`--headless=new --no-pdf-header-footer --print-to-pdf`); screenshots in `pitch/img/`. Slides are labelled (a) problem and solution, (b) who it is for and how many, (c) what it depends on, (d) launch plan.
- [pitch/deck-review.md](pitch/deck-review.md): a sceptical investor review of an earlier version of the deck.
- [Demo logins](../README.md#run-it-in-one-command): for testers and judges, in the main README (a fresh local start has them).
- [video/](video): the demo video script and demo data.

## plans/ : implementation plans and specs

- [2026-11-27-backend-p0.md](plans/2026-11-27-backend-p0.md): the backend P0 plan.
- [2026-11-28-voice-first-accuracy.md](plans/2026-11-28-voice-first-accuracy.md): the phased plan for voice accuracy.
- [2026-11-28-frontend-design.md](plans/2026-11-28-frontend-design.md): the design the current frontend was built to.

## assets/

Screenshots used by the root README (copied from `pitch/img/`).
