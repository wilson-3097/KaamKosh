# Screens v2 against the API: gaps (27 Nov)

> **Note, 29 Nov:** this is the 27 Nov snapshot. Most gaps below are now closed on the backend; see `docs/engineering/frontend-handoff.md` and `docs/architecture/api_completion.md` for the current contract.

Text of all 150 artboards against `shared/`, `backend/src` and design 4.5, 6.7 and 8. Ranked by how much each blocks the frontend.

## 1. Conflicts and decisions needed

| # | Conflict | Decision to make (recommended) |
|---|---|---|
| D1 | **Free text in the screen's script.** Spec and model prompt: "speaker's own words, never translated". v2 shows work, complaint, finding, need and the said sentence in Devanagari or translated to English (B3, B7, C2, C3, G1, J1). The seed stores Latin Hinglish (`"oil aur filter badla"`), wrong on both pages. | Keep raw columns. Add a `{hi, en}` pair per text field, written by the **same** model call, and hand-written in `seed.ts`. With no key, both fall back to the raw text. |
| D2 | **Hisaab (item 10) and chat (item 11) have no artboard**, and "Not drawn" does not list them. v2's हिसाब tab is items 3 and 5 (H1 manager, H4 solo). | Build `/api/summary` for the tab. Park `/api/hisaab` and `/api/ask` unless they get screens. |
| D3 | H4's "मिले/Paid" tile vs the spec's `earned`. H6 moves ₹400 from pending to paid, so it is received money. Weekly bars vs the spec's six months. | Received = completed this month and paid. The last four Monday-to-Sunday weeks. |
| D4 | Names typed in Latin (G7) get no Devanagari form: `names.ts` only goes Devanagari to Latin. | Show `name` when `name_spoken` is null. |
| D5 | Sign-up asks no shop name or trade, and nothing shows a new team's code. J2 needs the trade. | Shop name = user name. `team_code` in the account sheet. A trade picker. |
| D6 | B3 shows the sentence while the app is working. Sarvam's transcript comes only with the reply. | Show it for typed or device speech only. |

## 2. Changes to existing backend and shared code

**Names in both scripts.** `name_spoken`/`label_spoken` exist and are seeded, but `SUMMARY_SQL` and the timeline query in `shopdb.ts` do not select them. Responses only gain fields (design 8), so add `_hi` fields beside the current ones:

- `JobSummary`: `customer_hi`, `vehicle_hi`, `assignee_hi`, `work: Line | null` (the job's latest `{what}`: rows in B1 and J1, the G1 box), and `at` (latest activity, for day groups; solo jobs may have no `completed_at`). Also `confirmed_by`, `confirmed_by_hi` and `confirmed_at` for H3.
- `JobDetail.job`: `complaint_t: Line | null`, `place` and `place_hi` for B7 and W ("सेक्टर 12 · आज"). Needs `customer.place_spoken`, or English and Hindi place pairs in the seed.
- `TimelineItem`: `author_hi`, `deleted_by_hi`, `text: Line | null` (the sentence as shown). For I1 and I2: `decision`, `reason`, `decided_by`.
- `JobDetail.changes`: `getJob` already returns it (old and new value, by, at), but the type lacks it. G6 needs it for the struck ₹1,500 and "राजू ने बदला". Add it to the type with `by_hi`.
- `Me.user.name_hi` for the Hindi initial (इ, रा, मी) and the account sheet. `shop_name` is shown nowhere.

**Cards** (`shared/types.ts`, `say/apply.ts`):

- `saved`: add `line: Line | null` (the box's text: C2 joins finding and need). Add `note: Line | null`: D4 and D5 draw replies 3, 4 and 5 apart from the box, but `apply.ts` joins them into `reply`. Add `old_amount` for G5.
- `answer` rows and `question` choices: add `job?: JobSummary`. D1 and G2 draw full job rows with status marks, and the current `jobTitle`/`jobSubtitle` strings are English only (`STATUS_EN`). History rows add `at`, `author`, `author_hi`, `amount_kind`, `status` and `text: Line`: C5 and C6 show पूरा or खर्चा and Hindi dates, but `historyRows` builds an English `dateLabel` subtitle. `about` adds `customer_hi` and `vehicle_hi`. C5's title is the vehicle alone.
- `makeNew` choice title `"New job"`: add a Hindi form, or a flag.
- `error`: add `doubt: boolean`. D2 and D3 draw an amber badge, E1 and E2 a red one, and both use the same card.

**Replies** (`say/reply.ts`, `shared/strings.ts`), from the Devanagari pass. Displayed ones first:

| Reply | Now | v2 |
|---|---|---|
| r4 | Amount समझ नहीं आया… | रकम समझ नहीं आई, दोबारा बोलिए। |
| r5 | दो amount सुने, 500 रखा। | दो रकम सुनीं, 500 रखी। |
| r12 | {n} job मिले। Job खोलकर… | 2 जॉब मिले (title) · जॉब खोलकर बोलिए। (line). Return the two parts apart |
| r13, r14, r28 | job | जॉब |
| r15 | `CHANGE_HI` update / नया job | अपडेट / नया जॉब |
| r20 | phone | फ़ोन |
| REPLY_22 | Network नहीं है। / "No network. Retry, or type." | नेटवर्क नहीं है। / "No network." |
| REPLY_23 | Mic यहाँ… | माइक यहाँ नहीं चलेगा, लिखिए। |
| LOGIN_BAD | Number या OTP गलत है। / Wrong number or OTP. | ओटीपी गलत है / Wrong OTP (A3) |
| r25, r27 en | "…for this vehicle…" | "No open job for Verma ji's Activa. Start a new one?" / "A job is already open for Verma ji's Activa. Add to it?" |
| r29 | Customer या गाड़ी… | ग्राहक या गाड़ी… |

Spoken-only replies (r1, r2, r3, r6, r17, r24) still carry Latin (`Save`, `Total`, `Status:`, `STATUS_HI` "parts का wait"/"complete" vs the marks पार्ट्स का इंतज़ार/पूरा). `{what}`, `{work}`, `{text}` must take the Hindi pair. LOGIN_WAIT has no artboard.

**Seed** (`seed.ts`): English and Hindi pairs for every complaint, work line and transcript; place pairs ("Shop"/"दुकान", "Sector 12"/"सेक्टर 12").

**Language**: no storage needed. It is chosen before login and kept on the device. The public J2 returns both forms.

## 3. New endpoints per remaining P1 item

> **Built (28 Nov).** Every endpoint in this table exists and is tested. The shapes below are the 27 Nov plan and some changed while building (for example `GET /api/summary` has a `kind`, a sign-up OTP has four digits, `PATCH` also takes `amount`). The reference is [`api_completion.md`](api_completion.md), and what the frontend must map is in [`frontend-integration-notes.md`](../engineering/frontend-integration-notes.md). Read this table for why, not for what.

| Item | Screens | Endpoint and shape |
|---|---|---|
| 3 Manager summary | H1, H2, W14 | `GET /api/summary` → `{counts:{open, overdue, waiting_parts, to_confirm}, to_confirm: JobSummary[], by_technician:{id,name,name_hi,open}[]}`. "Today's line" is not drawn. `POST /api/jobs/confirm {client_id}` (all awaiting) → `SayResponse`, reply 37 "2 जॉब पक्के हो गए।", and a card that can be undone (`done` + `can_undo`, or a new `confirmed {count}` card). Undo → r38 |
| 5 Money | H4, H5, H6, W15 | `GET /api/summary` (solo) → `{month, received, pending, jobs, pending_jobs: JobSummary[], weeks:{from,to,earned}[4]}`. H5 is a spoken `answer` that needs a heading ("पैसा बाकी · ₹650"): add `about.kind: "pending"` and `total`, with a `job_id` on each row for the मिले button. `POST /api/jobs/:id/payment {client_id}` → `SayResponse` with a `saved` card (H6) |
| 2 Correction | G5, G6, G7 | `PATCH /api/jobs/:id {client_id, field:"customer"\|"vehicle"\|"amount", value}` → `SayResponse` |
| 6 Cost request | I1, I2, I3 | `POST /api/updates/:id/decision {client_id, decision, reason?}`. `TimelineItem` gains the decision fields. Reason labels in `strings.ts`. The answered state is not drawn |
| 8 My work | J1, J2, W17 | `GET /api/me/work` → `{rows:{job_id, at, customer, customer_hi, vehicle, vehicle_hi, work: Line, stamp:"self"\|"employer"}[], passport_url}`. `GET /api/passport/:token` → `{name, name_hi, trade: Line, count, rows:{at, work: Line, stamp}[]}`, with no customer or price |
| 9 Sign-up | J3, J4, J5 | `POST /api/signup {mobile, name}` → `{otp}` shown as the test OTP. `POST /api/signup/verify {mobile, otp, kind:"solo"\|"team", team_code?}` → `LoginResponse`, which skips a second login. A team code that does not exist → 404 and a line in `strings.ts` |
| 4 Refresh, 7 Hands-free | none | No new fields |
| 10 Hisaab, 11 Chat | none | See D2 |

`config.ts` `FEATURES` turns on each tab (rule 7): `manager`/`money` for हिसाब, `my_work` for मेरा काम.

## 4. API that no screen uses

- `JobSummary.is_repeat` (no mark drawn); `total` on shop rows.
- `UserRef.shop_name`, `Me.shop.name`: shown nowhere.
- `answer.about.place` and `count`.
- `saved.changes`: the box shows one line (`line`).
- `card.open_chat`, `/api/hisaab`, `/api/ask`.

Web screens (W1 to W17) need nothing beyond the place and the `text` pair.

## 5. Decisions taken (28 Nov, Wilson asleep and said to continue; reverse any of these by saying so)

- **D1.** Raw text columns stay. Each text field gets a `{hi, en}` pair stored beside it (`job_update.translations`, jsonb, keys `complaint`, `diagnosis`, `work_done`, `needs`). The model call returns the pair in the same call; the pair is never checked against the transcript words (it is a translation) but is dropped when too long or not text. With no model, or a failed one, the API returns the raw text in both languages. `seed.ts` has hand-written pairs. The raw words are still stored as said.
- **D2.** Build `GET /api/summary` for the हिसाब tab as the screens draw it. Also build `GET /api/hisaab` and `POST/GET /api/ask` as the spec says (P1 items 10 and 11), behind their own features, since the frontend may add them later.
- **D3.** Solo "received" = completed this month and paid. Weeks = the last four Monday to Sunday weeks (India time).
- **D4.** A name with no Devanagari form is shown as `name` in both scripts.
- **D5.** Sign-up: shop name = the user's name; `team_code` appears in the account sheet for a team owner; the trade comes from a picker (`work_type`-style list in `shared`).
- **D6.** The sentence is shown while working only for typed and device speech.
- The language is chosen on the device, before login. Nothing stored.
