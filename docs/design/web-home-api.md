# Web Home API (layout A, three roles)

Types: `shared/types.ts` (search "Web Home" and `ByTechnician`). All routes need the bearer token. Errors: `{error: code}`; `403 not_allowed` for the wrong role. Every answer is the caller's own shop only.

## Solo and manager

| Route | Who | Answer |
|---|---|---|
| `GET /api/home/day` | solo, manager (technician 403) | `HomeDay` |
| `GET /api/summary` | all (unchanged) | adds `profit {month, amount}` (null for a technician); `by_technician[]` adds `current_job`, `idle_since` |
| `GET /api/jobs?bill=none` | all (unchanged route) | jobs with no bill said (total 0). Combine: `&status=completed`. Ignored for a technician |

`HomeDay`: `day`, `totals {jobs_done, jobs_new, updates, money_in, money_out}`, `feed[]` (oldest first, `DayFeedItem`), `owed[]` (one row a customer, oldest first), `no_bill[]` and `upcoming[]` (both `JobSummary[]`, max 20).

`DayFeedItem.kind`: `job_new`, `work`, `bill`, `payment`, `cost`, `request`, `decision`, `done`, `confirmed`. `amount` is set for bill, payment, cost, request. `decision` and `reason` for request and decision.

Mapping to the design:
- Solo "Your day" timeline = `feed` + `upcoming` (tomorrow) + `no_bill` ("make bills tonight"). "Needs you" and "To collect" = `owed`; "Earned this month" = `GET /api/summary` (`received`, `weeks`).
- Manager "The shop's day" = `feed`. The lanes = `summary.by_technician` (`current_job`, else `idle_since`; "x of y done today" = `done_today` of `done_today + open`). "No owner" lane = `GET /api/jobs?assignee=none&tab=open`. "OK 2 finished jobs" = `summary.to_confirm`, "asks 1,500" = `summary.cost_requests` (answer: existing `POST /api/updates/:id/decision`). Profit tile = `summary.profit`. Done today = `summary.today.completed_today`.
- Not stored, so not sent: "Bose ji opened your bill" (no view tracking). Job photos (none exist). Street address (only the customer's `place`).

## Technician (never any money)

| Route | Answer |
|---|---|
| `GET /api/me/home` | `TechHome` |
| `GET /api/me/requests` | `TechRequests` |

Technician only: manager and solo get `403 not_allowed`. Both pass through the money scrub: no total, payment, cost, amount, profit; text has its figures cut out. A technician also gets 403 on `/api/home/day`.

`TechHome.jobs` = my jobs not finished + finished today, in day order. `current` = in progress, `next` = next "new" job by due day and visit time. `needs_update` drives "Waiting on you". `week` is the done-per-day strip.

`TechHomeJob`: `address` is always `null`; no customer phone is sent; `minutes_spent` is the sum of the minutes said on the job's tasks (null when none said); `started_at` is the newest in-progress update time. "Time spent" said only in a sentence ("do ghante") stays in the sentence, so `minutes_spent` is often null.

`TechRequests.requests[]`: my cost requests with `decision` (`pending`, `approved`, `sent_back`), `reason`, who answered. No `amount`.

## Gaps (no schema change made)
Street address, customer phone for a technician, job photos, "bill opened" events, reliable time spent. No migration was added.
