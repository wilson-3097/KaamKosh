# Frontend handoff: what changed in the backend (28 to 29 Nov)

One page for the frontend team. The backend does all reading, saving, money and wording; the app only draws what comes back. Each line points to the section that has the full shape. Types are in [`shared/types.ts`](../../shared/types.ts).

**Pull first, then reset your local database** (`docs/architecture/api_completion.md` section 21).

## Read these, in this order

| # | Doc | Why |
|---|---|---|
| 1 | [`api_completion.md`](../architecture/api_completion.md) | The API reference. Start with "What is ready" and the "Changed on 28 Nov" notes at the top, then sections 9, 22 to 30 |
| 2 | [`frontend-integration-notes.md`](frontend-integration-notes.md) | How the adapter maps the server's shapes (saved card, cost requests, errors, the job as a form) |
| 3 | [`screen-api-checklist.md`](../architecture/screen-api-checklist.md) · [`screens-vs-api-gap.md`](../architecture/screens-vs-api-gap.md) | Screen by screen: which call feeds which screen, and what is still missing |
| 4 | [`kaamkosh-specs.md`](../product/kaamkosh-specs.md) | Product spec per screen |
| 5 | [`coverage-matrix.md`](../architecture/coverage-matrix.md) | What a person can say, by role and situation; useful for QA and for demo sentences |

## New or changed calls

| Call | What to do | Section |
|---|---|---|
| `POST /api/say` with `hold=true` | Read back first. The reply is `held`; show the line, read it aloud, then call commit or cancel. Wait 5 s (`held.commit_after_ms`, 5000), then call commit yourself; if the app never calls, the server saves it after 20 s | 9, "Changed on 28 Nov, late night" |
| `POST /api/held/:id/commit`, `POST /api/held/:id/cancel` | The tap behind "haan" / "nahi". The words "haan" and "nahi" said aloud do the same | 9 |
| `receipt` on every `/api/say` reply | Draw `status`, `changes` (before to after), `reason`, `warnings`, `next` chips. No need to guess whether it worked | 9, 28 Nov late night |
| `receipt.warnings` with `code: "amount_unusual"` | The bill is far from the shop's usual. Show the `text` as a quiet note beside Undo | 30 |
| `heard` and `reply_lang` | Underline what was heard (`heard.spans`), speak the reply in `reply_lang` | 22 |
| `GET /api/hints?screen=`, `GET /api/brief`, `GET /api/today`, `GET /api/jobs/:id/bill?kind=bill\|remind` | Example sentences, the morning line, the value strip, a ready bill or reminder message | 22 |
| `GET /api/jobs?tab=&q=` | Tab counts, day groups and search come from the server | 23 |
| `GET /api/customers/:id`, `POST /api/customers/:id/merge`, `GET /api/jobs/export.csv` | Customer page, merge, export | 23 |
| `GET /api/jobs/:id` | Render as a form: customer and place, due, `items`, `total`, `advance`, `paid`, `due_amount`, change log | 8, integration notes 8 |
| `insight` on `/api/say` | A Hisaab question is answered in the same reply: draw `insight.result` like a chat message. The `open_chat` card is still sent for older apps | 25 |
| `GET /api/words`, `DELETE /api/words?entity=&id=&alias=` | "Learned words" list with a delete button (manager or solo; technician gets 403) | 27 |

## New intents a sentence can return

`ask_status` ("Sharma ji ki gaadi ka kya hua?"), `ask_mine` ("mera aaj ka kaam"), `edit_field` (phone, place, plate), `schedule` (due day or assignee), `decide` (spoken manager answer), `remove_job` ("galti se bana, hata do"; undo brings it back), `other_one` ("nahi, doosra wala", "nahi, Verma ji"), `cancel_held`. Card kinds did not change. Sections 25 and 26.

## Roles and refusals

- A technician cannot change a phone or place, remove a job, or ask about accounts. The reply is "Only the manager can do this." with `card.kind: "error"`; `GET /api/hisaab` and the chat return `403 not_allowed`. A technician can still fix a misheard name or plate. Sections 28, 5.
- Repeating the same payment within two minutes saves nothing and says so; "phir se" adds it. A customer with several unpaid jobs gets "Which job?" instead of a guess. Section 30.

## `mode.speech`

Still `"sarvam"` or `"none"`. `"sarvam"` now means a mic works through Sarvam or the Whisper backup. Hide the mic only on `"none"`. A recording under 1,500 bytes is no speech and is answered with the usual "Nothing heard". Section 29.

## Not for the app

`say_trace` (every sentence's raw and checked reading) is internal and never sent. `GET /api/words` is the only window the app has into what the server learned.

## Still open on the backend

Payment split across jobs, technician cash handover, promise-to-pay date, cancel or refund, several jobs in one sentence. The list is in [`api_completion.md`](../architecture/api_completion.md) "Status of the planned phases". Marathi, Bengali and Tamil come last.

## Kannada, Bengali, Tamil

`POST /api/say` accepts an optional `lang` (`hi` default, `en`, `kn`, `bn`, `ta`) for the language of the audio. Replies stay Hindi and English (`reply_lang: "en"` for these scripts). Details: `api_completion.md` section 31. A language picker in the app is the frontend's to design.
