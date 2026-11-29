# Backend has it, design does not: the one document for Biswa (29 Nov, final)

This is the single list. Sections: A must draw, B calls with no screen, C money states, D behaviours, F languages, G filters, H new from the live-database run, E order of work.

Checked against the shared canvas "KaamKosh webapp design" (https://claude.ai/artifact/8fbjnYfrVy2SffQxeP9Kaf, 53 screens: 29 phone, 24 web, now in English and Hindi, file names `en-*` and `hi-*`) and the earlier v2 canvas (PYgB6E14JRC2acNES5XkbE). The new canvas already has: "Which job?" cards, "Several jobs fit", duplicate guard, "Manager only", Undo, no-network, nothing heard, Merge customer, Export, Ask chat, Hisaab, pending money, Hindi/English toggle in the account menu. Rechecked on 29 Nov against the published files: nothing in A, B or C has been drawn since the first list. The design has no Kannada, Bengali or Tamil, no held card, no receipt "before to after", no Advance, Discount or Balance rows, no Send bill, no Words I learned. Everything below is in the backend and in `shared/types.ts` but is **not drawn**. Section numbers are `api_completion.md`.

## A. Must draw before Monday (changes what the user sees on every sentence)

| # | Backend feature | What the screen needs | Where |
|---|---|---|---|
| 1 | **Read-back before saving** (`hold=true`, reply `held`). Server reads the sentence back, waits 10 s (`held.commit_after_ms`), saves; "haan"/"nahi" or the buttons commit/cancel; unconfirmed after 20 s is saved by the server | A "Saving in 4 s" card with the line, a countdown ring, **Save now** and **Cancel**; a "Cancelled, nothing saved" state; a "Saved after you did not answer" state | 9 |
| 2 | **Receipt on every reply** (`receipt.status`, `changes` before to after, `reason`, `warnings`, `next` chips) | The saved card shows what changed (before to after), why a thing was refused, and next-step chips. The saved sheet now shows only Customer, Finding, Work, Amount, Payment | 9, 28 Nov late night |
| 3 | **`amount_unusual` warning** ("far from your usual") | A quiet note beside Undo | 30 |
| 4 | **Commit-time drift**: held save refused if the job changed meanwhile ("The job changed meanwhile…") | An error state on the held card | 9 |
| 5 | **Repeat-payment guard** ("Same payment already saved"; "phir se" adds it) | A reply card with an "Add again" button | 30 |
| 6 | **Slow down** (429 `slow_down`, `Retry-After`, 40 sentences a minute per user) | A toast "Too fast, try again in N s" | 29 |
| 7 | **Heard text with underlined spans** (`heard.spans`) and `reply_lang` (speak the reply in this language) | The "Heard" bubble underlines what was understood (job, amount, customer); speech voice follows `reply_lang` | 22 |
| 8 | **Language of speech**: `lang` field `hi`, `en`, `kn`, `bn`, `ta` | A language picker (five choices) on the mic screen or in the account menu. Today the menu has only the Hindi/English toggle for the UI. Full spec in section F below | 31 |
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
| 26 | `POST /api/jobs/confirm` and `POST /api/jobs/:id/confirm` (the manager confirms finished jobs) | The design shows only the "Confirmed" chip and "completed, not confirmed" on web Home. Draw a **Confirm** button on the job page and a **Confirm all** on the list, with the count | 8 |
| 27 | `visit_time` (`"HH:MM"`, said as "kal subah 10 baje") on the job | A "Visit 10:00" row on the job page and in the list row; the history screens only say "Visited 2 times" | 8 |
| 28 | `PATCH /api/jobs/:id` field edits (pencil icons exist on the phone job page) | Edit sheets for Finding, Work, Amount, Payment; the web job page has no edit state, and a refused edit (technician, locked job) needs its error text | 8 |
| 29 | `receipt.reason` for every refusal (locked job, technician, nothing pending, amount too large, job changed) | The design still has one generic "Not yet / This doesn't work yet" card. Replace it by drawing the receipt's own `reason.text`; one card, text from the server | 9 |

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
- Kannada, Bengali and Tamil **fonts**: the design loads Inter and Noto Sans Devanagari only. The "As said" and "Heard" lines show the sentence in the script it was spoken in, so load Noto Sans Kannada, Bengali and Tamil too, or those lines show empty boxes.
- A held sentence the server gave up on after 2 minutes (`HELD_GIVE_UP_MS`, a stuck commit): the held card must end in "Could not save, please say it again", never spin.
- A payment said with "advance" and no bill ("advance 300 liya") is a payment note on the customer's open job and shows as "₹300 received, ₹N due"; the timeline already has "Payment note", but it must also show the due left.
- Receipt text is already composed by the server in Hindi and English; the app must not translate or rebuild it.

## F. Kannada, Bengali and Tamil: what to add to the design (item 8 in detail)

Replies stay Hindi and English. Only speech changes. Add these four things and the five languages work.

1. **Account menu, a second group "I speak in".** Under the existing हिं / EN screen toggle, add five rows, each written in its own script: हिंदी `hi`, English `en`, ಕನ್ನಡ `kn`, বাংলা `bn`, தமிழ் `ta`. One is selected (default `hi`). A hint under the list: "Replies stay in Hindi or English. Your words are saved as you say them." Store the choice on the device.
2. **Mic dock, a language chip beside the mic.** It shows the current choice (for example "ಕನ್ನಡ ▾") and opens the same five rows as a bottom sheet. On web, put the same chip at the top of the voice panel. Hide it when `mode.speech` is `none`.
3. **Heard line in the speaker's script.** Show `heard.text` as received (Kannada, Bengali or Tamil letters, never transliterated) with `heard.spans` underlined: name in blue, money in amber. The reply under it is the server's English text, with one small line "Reply is in English because you spoke Kannada" (`reply_lang` is `"en"` for these three).
4. **"Didn't understand" card gets a second line:** "Wrong language? Change it here", with the chip. A wrong `lang` is the usual cause of that card for these scripts.

Also: load Noto Sans Kannada, Noto Sans Bengali and Noto Sans Tamil beside Inter and Noto Sans Devanagari, and allow a line height of 1.5 for these scripts. Send `lang` as a form field on every `POST /api/say` that carries audio; typed sentences need none. Amounts said as a hundreds word plus tens ("দুইশো পঞ্চাশ", "ಇನ್ನೂರು ಐವತ್ತು", "இருநூறு ஐம்பது") now read as 250, so show the amount, not the words, in the saved card.

Sample lines for the mockups (all give ₹500 received or ₹250 pending, the reply is English):

| Language | Said | Reads as |
|---|---|---|
| Kannada | ಶರ್ಮಾ ಜಿ ಅವರ ಸ್ವಿಫ್ಟ್, ಬ್ರೇಕ್ ಪ್ಯಾಡ್ ಬದಲಾಯಿಸಿದೆ, ಐನೂರು ರೂಪಾಯಿ ಬಂತು | Sharma ji, brake pad, ₹500 received |
| Bengali | শর্মা জি, দুইশো পঞ্চাশ টাকা বাকি | Sharma ji, ₹250 pending |
| Tamil | ஷர்மா ஜி, இருநூறு ஐம்பது ரூபாய் கிடைத்தது | Sharma ji, ₹250 received |

## G. Filters (the backend supports all of these now; the design has only tabs and a search box)

The design today: Jobs has tabs All, Pending, This week with counts, and a search box on web only. The phone Jobs list has no search. Hisaab has a month picker. Nothing else filters. The backend `GET /api/jobs` now takes every filter below (all optional, combine with AND, a bad value is 400). The tab counts stay the whole shop's, so chips never change while you filter. Draw one **Filter** button beside the search box that opens a sheet (bottom sheet on phone, popover on web) with these rows, and a "Clear" link. Show a chip per active filter under the search box, and the number of jobs shown.

| Filter row | Why a shop owner wants it | Query | Values |
|---|---|---|---|
| Status | "What is still open?" | `status=` | one or more of `new`, `in_progress`, `waiting_parts`, `completed` (comma list) |
| Payment | "Who owes me?" The most used one | `payment=` | `unpaid` (nothing received), `partial`, `paid`, `due` (anything still owed) |
| Assigned to | Manager: "what is Deepak doing?" Technician: only "Mine" | `assignee=` | a name, `me`, or `none` (not given to anyone) |
| Customer | From the customer page and the search result | `customer_id=` | the id |
| When | "Today", "this week", "this month", or a date range | `period=` or `from=` and `to=` | `today`, `yesterday`, `week`, `month`; dates `YYYY-MM-DD` |
| Amount | "Big jobs", "small jobs" | `min_amount=`, `max_amount=` | rupees |
| Repeat customer | "Who comes back?" | `repeat=` | `1` or `0` |
| Waiting for my OK | The manager's Confirm queue | `confirmed=` | `0` (not confirmed) or `1` |
| Sort | "Biggest first", "most owed first" | `sort=` | `newest` (default), `oldest`, `amount_high`, `amount_low`, `due_high` |

Existing and unchanged: `tab=` (all, open, new, in_progress, waiting_parts, late, completed_today, pending, this_week, mine) and `q=` (name, vehicle, plate digits, job number, work words).

Rules for the screen:
- With `sort=newest` or `oldest` the response `groups` are India-day headers as before. With any amount sort there is **one group with an empty label**: draw it as a flat list with no day header.
- The same filters work on `GET /api/jobs/export.csv`, so **Export** should send whatever filter is on screen ("Export these 12 jobs").
- Technician: no Payment, Amount or Customer rows (money and customer records are the manager's), only Status, When, and Mine.
- Empty result: "No jobs match. Clear filters" with the button.
- Not filterable yet, so do not draw: work type, and the full number plate (only the last four digits are stored).

Other screens, product view (draw as chips, not sheets):
- **Hisaab**: the month picker exists. Add a period chip row (This month, Last month, Last 3 months) and, for the manager, a "By person" tap that filters the earnings to one technician. Backend: `month=` works today; the person and range chips are next, ask before drawing.
- **Customers list**: filter "Owes money" and "Repeat"; sort by owed. Backend serves the customer page only; a list endpoint is next.
- **Pending money list** on Home: sort by most owed first (`/api/jobs?payment=due&sort=due_high`), and a Remind button per row (item 11).
- **Ask chat**: no filters, the sentence is the filter ("Sharma ji ka kitna baaki", "kaun se job late hain", "kis technician ne sabse zyada kaam kiya" all answer).

## H. New from the live-database run (29 Nov)

- **A bill with prices, a total and money received** ("wiring 800, switch 200, total 1000, 600 mile") is one job with items, total ₹1,000, paid ₹600, due ₹400. The job page needs the item rows (item 25) and the Paid/Due rows; the receipt says it in one line.
- **A correction in a solo shop** ("Mehta ji ka bill 3000 tha, galti se 2400 likha", "amount 1500 kar do") edits the newest job of that customer; it never makes a second job. The receipt shows before to after (item 2). Draw the Undo.
- **Remove** ("Gupta ji ka hata do") in a solo shop removes the newest job of that customer; draw the "Removed" receipt with Undo (item 20).
- **A sentence of only filler** ("haan ji", "acha") makes no job and the receipt carries a reason (item 29). Do not draw an empty saved card.
- **Discount** by voice ("200 kam kar do") lowers the bill; draw the discount line (section C).
- **Pending money means money still due**: a finished job, or one marked pending, with total more than paid; the value is total less paid. Home, Hisaab, the Jobs "Pending" tab and the chat use the same number, so the screens must not add their own.
- **Advance with no bill** shows "₹300 advance received. Say the bill when it is ready." until the bill is said (see D).
- Known limits, no design needed: a priced list in words ("ek 600 ka ek 800 ka") is not summed; refunds are not supported.

## E. Status

Draw A first (1 to 9), then 26 and 29 (they change every job page and every refusal). Then G (the Filter sheet, one screen and one chip row), then B 10 to 14. The backend contract for all of these is fixed and tested. See `docs/engineering/frontend-handoff.md` for the call list.
