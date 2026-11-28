# Backend has it, design does not (29 Nov, for Biswa)

Checked against the shared canvas "KaamKosh webapp design" (https://claude.ai/artifact/8fbjnYfrVy2SffQxeP9Kaf, 54 screens: 29 phone, 24 web, English only) and the earlier v2 canvas (PYgB6E14JRC2acNES5XkbE). The new canvas already has: "Which job?" cards, "Several jobs fit", duplicate guard, "Manager only", Undo, no-network, nothing heard, Merge customer, Export, Ask chat, Hisaab, pending money, Hindi/English toggle in the account menu. Everything below is in the backend and in `shared/types.ts` but is **not drawn**. Section numbers are `api_completion.md`.

## A. Must draw before Monday (changes what the user sees on every sentence)

| # | Backend feature | What the screen needs | Where |
|---|---|---|---|
| 1 | **Read-back before saving** (`hold=true`, reply `held`). Server reads the sentence back, waits 4 s (`held.commit_after_ms`), saves; "haan"/"nahi" or the buttons commit/cancel; unconfirmed after 20 s is saved by the server | A "Saving in 4 s" card with the line, a countdown ring, **Save now** and **Cancel**; a "Cancelled, nothing saved" state; a "Saved after you did not answer" state | 9 |
| 2 | **Receipt on every reply** (`receipt.status`, `changes` before to after, `reason`, `warnings`, `next` chips) | The saved card shows what changed (before to after), why a thing was refused, and next-step chips. The saved sheet now shows only Customer, Finding, Work, Amount, Payment | 9, 28 Nov late night |
| 3 | **`amount_unusual` warning** ("far from your usual") | A quiet note beside Undo | 30 |
| 4 | **Commit-time drift**: held save refused if the job changed meanwhile ("The job changed meanwhile…") | An error state on the held card | 9 |
| 5 | **Repeat-payment guard** ("Same payment already saved"; "phir se" adds it) | A reply card with an "Add again" button | 30 |
| 6 | **Slow down** (429 `slow_down`, `Retry-After`, 40 sentences a minute per user) | A toast "Too fast, try again in N s" | 29 |
| 7 | **Heard text with underlined spans** (`heard.spans`) and `reply_lang` (speak the reply in this language) | The "Heard" bubble underlines what was understood (job, amount, customer); speech voice follows `reply_lang` | 22 |
| 8 | **Language of speech**: `lang` field `hi`, `en`, `kn`, `bn`, `ta` | A language picker (five choices) on the mic screen or in the account menu. Today the menu has only the Hindi/English toggle for the UI | 31 |
| 9 | **Technician refusals**: no phone or place edit, no job removal, no discount, no "manzoor" as charge, no accounts (`hisaabNotYours`), no export, no customer page, pending money hidden (`/api/summary` zero, voice status without money) | "Only the manager can do this" is drawn once; the technician's Jobs, Hisaab and Customer screens need the hidden-money and 403 states | 5, 28 |

## B. Calls that have no screen yet

| # | Backend | Needed screen or element | Section |
|---|---|---|---|
| 10 | `GET /api/words`, `DELETE /api/words` ("learned words") | A "Words I learned" list in the account menu with a delete button (manager or solo only; technician sees none) | 27 |
| 11 | `GET /api/jobs/:id/bill?kind=bill\|remind` (ready message with UPI and WhatsApp link) | **Send bill** and **Remind** buttons on the job page and pending list; a preview sheet with Copy and WhatsApp | 22 |
| 12 | `GET /api/brief` (the morning line) | A line under the greeting on Home | 22 |
| 13 | `GET /api/today` (value strip) | Today strip (done, earned, pending) | 22 |
| 14 | `GET /api/hints?screen=` | Example sentences on the empty mic panel, per screen (the empty state has one fixed line) | 22 |
| 15 | `insight` in the `/api/say` reply (a Hisaab question answered inside the same reply) | Result card in the voice panel, not only the Ask screen | 25 |
| 16 | `ask_status` ("Sharma ji ki gaadi ka kya hua?") and `ask_mine` ("mera aaj ka kaam", with "N done today") | Answer cards (job status line; my-work summary) | 25 |
| 17 | `edit_field` (phone, place, plate) | A "Phone changed" and "Place changed" receipt; the customer page needs editable phone and place | 26 |
| 18 | `schedule` (due day, assignee) | A receipt "Due Tuesday" and "Given to Deepak"; Due and Assignee rows on the job form | 26 |
| 19 | `decide` (a spoken manager answer to a cost request) | A "Approved by voice" receipt on the cost request | 26 |
| 20 | `remove_job` with Undo bringing it back | The job page needs Remove (manager and solo) and an undo-of-remove state; the Removed card exists but not the job-side action | 26 |
| 21 | `other_one` ("nahi, doosra wala", "nahi, Verma ji") | A "Moved to the other job" receipt with Undo | 26 |
| 22 | `cancel_held` | Covered by item 1 | 9 |
| 23 | `GET /api/jobs?tab=&q=` (counts, day groups, search) | Tabs All / Pending / This week with counts; search box. Web has them; phone Jobs list has no search | 23 |
| 24 | `GET /api/customers/:id` page and `POST …/merge` | Merge sheet exists on web; **phone** has no customer page at all | 23 |
| 25 | Job as a form: `items` (line items), `advance`, `paid`, `due_amount`, change log | Job page rows for Advance, Paid, Due, Parts list, and the change log (who changed what, before to after) | 8 |

## C. Money states the screens cannot show yet

- Discount line on the bill (`discount`), with total before and after.
- Advance (`advance`) and "Balance due" on the job.
- Split payment ("2000 total, 500 baaki" gives paid 1500, due 500): the Payment chip is only Paid or Pending, no Part paid.
- Estimate versus final amount (`amount_kind`: estimate, total, extra) and "Estimate ₹1,500 · not added" exists only on the web voice panel.
- Payment on a locked (closed) job: a reply, not a new charge.
- "Which job?" for a payment when a customer has several unpaid jobs (card exists; the payment variant text does not).

## D. Behaviours to design (no screen, but a user will hit them)

- Sarvam or Whisper both failing: the mic screen should say "Could not hear, type instead" (`mode.speech`).
- Recording shorter than 1,500 bytes is "Nothing heard" (drawn) but longer than 800 KB is `audio_too_big` (not drawn).
- The 20 s sweep saving a held sentence while the app is closed: the Jobs list needs a "Saved while you were away" marker.
- Replies exist only in Hindi and English. For Kannada, Bengali, Tamil speech the reply stays in English (`reply_lang: "en"`); the picker (item 8) should say so.
- Receipt text is already composed by the server in Hindi and English; the app must not translate or rebuild it.

## E. Status

Draw A first (1 to 9). B 10 to 14 can follow. The backend contract for all of these is fixed and tested. See `docs/frontend-handoff.md` for the call list.
