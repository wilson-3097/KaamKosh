# Screen to API checklist

Moved here from `canvas/README.md`, which the design export replaced. The screens themselves are in `canvas/`.

The final screen designs live here. The backend is built against them: every screen below must have its data in an API, and every API must have a screen that uses it.

## Adding designs

- Export each board as a PNG (and the source file, if the tool has one).
- Name it by its number in the design brief (`docs/product/kaamkosh-design-review.md`, section 5): `03-jobs-imran.png`, `08-job-141.png`.
- English versions end in `-en`: `03-jobs-imran-en.png`.
- P1 screens go in `p1/`.
- No real names, phone numbers or customer details: the repo will be public.

## Screen to API checklist

When a design shows a number, a word or a button that no field below supplies, raise it before building. The types are in `shared/types.ts` and section 8 of `docs/architecture/kaamkosh-system-design.md`.

### P0

| # | Screen | API | What the screen reads or sends |
|---|---|---|---|
| 1, 2 | Login, OTP | `POST /api/login` | Sends `mobile`, `otp`. Gets `Me` and `token`. Errors: 401 `bad_login`, 429 `slow_down` |
| 3, 4 | Jobs (Imran), job cards (Raju) | `GET /api/me`, `GET /api/jobs` | Header from `Me.user` and `Me.shop`; solo or shop layout from `shop.kind`; mic from `mode.speech`. Rows from `JobSummary`. Tabs, day groups, counts and search: `GET /api/jobs?tab=&q=` (api_completion section 23) |
| 5 | Job page | `GET /api/jobs/:id` | `JobDetail` as a form: customer, place, due, `items`, `total`, `advance`, `paid`, `due_amount`, the timeline with removed updates, every label made by the server |
| 6, 7 | Listening, thinking | `POST /api/say` | Sends audio or text, `client_id`, `screen`, `source`, and `job_id` on a job page. The countdown and states are the app's own |
| 8 | Saved sheet | `POST /api/say` | `reply`, the `saved` card (job, changes, `can_undo`) and `receipt` (status, changes before to after, `warnings`, `next` chips). With `hold=true`: a `held` reply first, then `POST /api/held/:id/commit` or `/cancel` |
| 9 | History sheet | `POST /api/say` | The `answer` card: `about` for the title, `list` for the rows. Also the answer to `ask_status` and `ask_mine`; a Hisaab question answers in `insight` |
| 10 | Undo sheet | `POST /api/undo` | The `done` card and its reply |
| 11 | Several jobs fit | `POST /api/say` | The `answer` card listing jobs; a tap opens the job |
| 12, 13 | Doubts, errors | `POST /api/say` | The `error` card; `retry` only for no network. Replies 22 and 23 come from `shared/strings.ts` |
| 14 | Mic permission | none | The app's own screen; the mic shows only when `mode.speech` is not `none` (`"sarvam"` means Sarvam or the Whisper backup hears) |
| 15 | Account menu | `GET /api/me`, `POST /api/logout` | Name and shop. The language switch needs no API: the app picks `reply.hi` or `reply.en` |
| 16 | No mic | `POST /api/say` | Text only, when `mode.speech` is `none` |
| 17 | Laptop | the same | The same calls, centred column |
| 18 | App icon | none | The web app manifest |

### P1

| Item | Screen | API |
|---|---|---|
| 1 | New job questions | `POST /api/say`: `question` cards; a tap sends `source: "choice"` |
| 2 | Correction | `POST /api/say`; `PATCH /api/jobs/:id` |
| 3 | Manager home, the OK | `GET /api/summary`; `POST /api/jobs/:id/confirm` |
| 4 | Second phone | `GET /api/jobs` or the open job, every 5 s |
| 5 | Money pending | `POST /api/jobs/:id/payment` |
| 6 | Cost request | `POST /api/updates/:id/decision` |
| 7 | Hands-free | `POST /api/say` with `in_cancel_window` after a reply |
| 8 | Mera kaam, passport | `GET /api/me/work`; `GET /api/passport/:token` |
| 9 | Sign-up | `POST /api/signup`, `POST /api/signup/verify` |
| 10 | Hisaab | `GET /api/hisaab` |
| 11 | Chat | `POST /api/ask`, `GET /api/ask`; the `open_chat` card from `/api/say` |

### Added after the first design (28 to 29 Nov)

These have a call but no final screen yet; draw them from the fields named. Details in `docs/engineering/frontend-handoff.md`.

| Item | Screen | API |
|---|---|---|
| 12 | Read-back with a 10 s countdown | `POST /api/say` with `hold=true` (`held` reply), `POST /api/held/:id/commit`, `POST /api/held/:id/cancel` |
| 13 | Receipt on every reply, with an "unusual amount" note | `receipt.status`, `changes`, `reason`, `warnings` (`amount_unusual`), `next` |
| 14 | Heard words underlined; reply spoken in the speaker's script | `heard.spans`, `reply_lang` |
| 15 | Example sentences, morning line, value strip | `GET /api/hints?screen=`, `GET /api/brief`, `GET /api/today` |
| 16 | Bill and reminder message with a UPI link | `GET /api/jobs/:id/bill?kind=bill\|remind` |
| 17 | Customer page, merge, export | `GET /api/customers/:id`, `POST /api/customers/:id/merge`, `GET /api/jobs/export.csv` |
| 18 | Learned words list with delete (manager or solo) | `GET /api/words`, `DELETE /api/words?entity=&id=&alias=` |
| 19 | Quiet corrections: "nahi, doosra wala", "nahi, Verma ji" | `POST /api/say`, `intent: "other_one"`; no new screen, show the reply and receipt |
