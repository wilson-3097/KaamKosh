// The written contract of the API seam: the shapes the screens get.
// Base: shared/types.ts (the real API). The live adapter (./live/normalize.js) adds the few
// fields the screens read that the API does not send, and the mock answers in this same shape.
// This file holds types only. Import one with: /** @type {import("@/api/types.js").JobSummary} */

/**
 * @typedef {{ hi: string, en: string }} Line
 * A text in both languages. When no pair is known both sides hold the words as said.
 */

/**
 * @typedef {"bad_request" | "no_session" | "bad_login" | "not_allowed" | "not_found" | "bad_team_code" | "in_progress" | "mobile_taken" | "too_large" | "slow_down" | "otp_expired" | "otp_cap" | "otp_failed" | "server_error" | "network"} ErrorCode
 * `not_allowed` 403: a technician asks for the accounts. `bad_team_code` 404 and `mobile_taken`
 * 409: sign-up. `network`: the request never got an answer (status 0).
 */

/** @typedef {{ speech: "sarvam" | "none", nlu: "model" | "rules", limited: boolean }} Mode */

/**
 * @typedef {"new_job" | "correct" | "manager" | "refresh" | "money" | "cost_request" | "hands_free" | "my_work" | "signup" | "hisaab" | "chat"} Feature
 */

/**
 * @typedef {{ mode: Mode, version: string, features: Feature[] }} Health
 * `features`: the same list as Me.features, so the login screen knows whether to offer sign-up.
 */

/** @typedef {"new" | "in_progress" | "waiting_parts" | "completed"} JobStatus */
/** @typedef {"manager" | "technician" | "solo"} Role */

/**
 * @typedef {object} Me
 * @property {{ id: number, name: string, name_hi: string, role: Role, shop_name: string }} user
 *   `name_hi` equals `name` when the name has no Devanagari form.
 * @property {{ id: number, name: string, kind: "solo" | "team", team_code: string | null }} shop
 *   `team_code`: the code teammates type to join. Set only for a team's manager, null otherwise.
 * @property {Mode} mode
 * @property {Feature[]} features
 */

/** @typedef {{ mobile: string, otp: string }} LoginRequest */
/** @typedef {Me & { token: string, created?: true }} LoginResponse `created`: this number had no account and the verified code made one */
/**
 * @typedef {{ otp: string, name: string, role: string, created?: true } | { sent: true, resend_after_s: number, expires_in_s: number }} LoginOtpResponse
 * `otp`: the server shows the code (demo): the screen fills the boxes. `sent`: it went by SMS: the boxes stay empty.
 */

/**
 * @typedef {object} JobLabels The display strings of a job row, made by the server.
 * @property {string} total "₹1,200" (Indian grouping): also `paid` and `due_amount`
 * @property {string} paid
 * @property {string} due_amount
 * @property {Line} day "Today · Sat, Nov 28"
 * @property {string} time "11:40", 24 hours
 * @property {Line | null} due "Today", "Tomorrow", "Mon", "Nov 26"
 * @property {Line} status
 * @property {Line | null} payment "Paid", "Pending", "Part paid"
 * @property {Line | null} late "Late"
 * @property {Line} title "141 Sharma ji · Swift"
 */

/**
 * @typedef {object} JobSummary
 * @property {number} id
 * @property {number} number
 * @property {number | null} customer_id
 * @property {string | null} customer
 * @property {string | null} customer_hi same as `customer` when there is no Devanagari form
 * @property {string | null} vehicle
 * @property {string | null} vehicle_hi
 * @property {string | null} plate_last4
 * @property {string | null} place the customer's place, when one was said
 * @property {string | null} place_hi same as `place` when there is no Devanagari form
 * @property {JobStatus} status
 * @property {number} total whole rupees; estimates never count
 * @property {"received" | "pending" | "partial" | null} payment the mark to draw: read this, never
 *   `due_amount > 0` (the money columns of an older database are stale)
 * @property {number} paid
 * @property {number} advance
 * @property {number} due_amount
 * @property {string | null} visit_time "HH:MM", 24 hours
 * @property {string | null} due "YYYY-MM-DD", India calendar day
 * @property {boolean} is_repeat
 * @property {string | null} assignee
 * @property {string | null} assignee_hi
 * @property {boolean} overdue
 * @property {boolean} confirmed
 * @property {string | null} confirmed_by
 * @property {string | null} confirmed_by_hi
 * @property {string | null} confirmed_at ISO time
 * @property {string | null} completed_at ISO time
 * @property {string} created_at ISO time the job was logged
 * @property {Line | null} work the job's latest "what was done" line
 * @property {string} at ISO time of the latest activity (for day groups)
 * @property {JobLabels} labels
 */

/**
 * @typedef {object} TimelineItem
 * @property {number} id
 * @property {"update" | "cost_request"} kind a cost request waits for the manager's answer
 * @property {string} author
 * @property {string} author_hi
 * @property {string} at ISO time
 * @property {string} transcript the words as said or typed
 * @property {Line | null} text the sentence as shown, in both languages; null for a row with no
 *   sentence (a Paid tap: its amount and the Paid mark are all there is to draw)
 * @property {Line | null} [said] a parts cost row only: the sentence, when it was said and is not
 *   the API's own "Parts cost 180 rupees" line (set by the live adapter)
 * @property {string | null} diagnosis
 * @property {string | null} work_done
 * @property {string | null} needs
 * @property {Line | null} transcript_t both scripts; null when the API has no pair
 * @property {"hi" | "en" | "kn" | "bn" | "ta" | null} lang the language it was said in; null when unknown
 * @property {string | null} source "voice", "typed", ...; null when unknown
 * @property {Line | null} diagnosis_t both scripts; null when the API has no pair
 * @property {Line | null} work_done_t both scripts; null when the API has no pair
 * @property {Line | null} work the short line: work done or finding, then the need
 * @property {number | null} amount
 * @property {"charged" | "estimate" | "total" | "payment" | "cost" | null} amount_kind
 *   "cost": a parts cost row ("Parts cost 180 rupees"), not a second charge
 * @property {"received" | "pending" | null} payment
 * @property {JobStatus | null} status
 * @property {number | null} old_amount the amount before a correction (drawn struck through)
 * @property {string | null} changed_by who corrected it
 * @property {string | null} changed_by_hi
 * @property {"yes" | "no" | null} decision the manager's answer to a cost request; null while
 *   it waits (the API's "pending", "approved" and "sent_back", renamed by the adapter)
 * @property {"customer_refused" | "wrong_amount" | "not_needed" | null} reason
 * @property {string | null} decided_by
 * @property {string | null} decided_by_hi
 * @property {string | null} decided_at
 * @property {string | null} deleted_by
 * @property {string | null} deleted_by_hi
 * @property {string | null} deleted_at
 */

/**
 * One technician of the shop, for the assign picker (`api.teamTechnicians()`).
 * @typedef {object} Technician
 * @property {number} id pass it to `api.assignJob(jobId, id)`
 * @property {string} name
 * @property {string} name_hi
 * @property {number} open jobs not completed that this technician has
 */

/**
 * @typedef {object} ChangeItem
 * @property {number} id
 * @property {number | null} update_id set when the changed field belongs to an update
 * @property {string} field "amount", "status", "payment", "customer", "vehicle" or "complaint"
 * @property {string | null} old_value
 * @property {string | null} new_value
 * @property {string} by
 * @property {string} by_hi
 * @property {string} at
 */

/**
 * @typedef {object} JobForm What the job page draws beside the summary (added by the adapter).
 * @property {"unpaid" | "partial" | "paid"} payment_state
 * @property {{ amount: number, update_id: number, at: string } | null} estimate the newest live estimate
 * @property {"total" | "estimate" | null} amount_kind "estimate" when only an estimate is said
 * @property {number | null} discount items add up to more than the total (null: not known)
 * @property {{ state: "confirmed" | "awaiting" | "not_ready", by: string | null, by_hi: string | null, at: string | null }} confirm
 */

/**
 * @typedef {object} JobDetail
 * @property {JobSummary & JobForm & { complaint: string | null, complaint_t: Line | null, place: string | null, place_hi: string | null, visit_number: number | null }} job
 *   `visit_number`: the nth visit of this vehicle; null with no vehicle
 * @property {{ id: number, update_id: number | null, field: string, before: string | null, after: string | null, by: string | null, by_hi: string | null, at: string }[]} log
 *   the change log, newest first (`changes` holds the API's rows: old_value, new_value)
 * @property {number} items_total the sum of `items`
 * @property {{ prev_id: number | null, next_id: number | null }} neighbors by job number in the shop
 * @property {TimelineItem[]} timeline every update, newest first, removed ones included
 * @property {ChangeItem[]} changes newest first
 * @property {{ id: number, description: string, amount: number, minutes: number | null }[]} items
 * @property {{ task: string, charged: number | null, cost: number | null }[]} breakdown each task with its
 *   price and its cost; empty for a technician
 * @property {{ id: number, number: number, at: string, work: string | null, amount: number }[]} earlier
 *   the vehicle's earlier jobs, at most five; `work` is plain text as said
 */

/**
 * @typedef {{ field: "customer" | "vehicle" | "complaint" | "amount", value: string | number }} JobEdit
 * An `amount` is whole rupees, 1 to 999999999, as a number or as digits.
 */

/**
 * @typedef {object} CustomerPage
 * @property {{ id: number, name: string, name_hi: string, place: string | null, place_hi: string | null, phone: string | null, since: string | null }} customer
 *   `since`: ISO time of the first job
 * @property {JobSummary[]} jobs in the shop's list order
 * @property {{ jobs: number, earned: number, paid: number, pending: number }} stats as sent: an older
 *   database's `paid` and `pending` are stale
 * @property {JobDetail | null} latest the first of `jobs`, in full; null with no jobs
 */

/**
 * @typedef {object} SavedCard
 * @property {"saved"} kind
 * @property {Line} title "सेव हो गया" / "Saved", or "नया जॉब बन गया" / "New job created"
 * @property {boolean} is_new the save made a new job
 * @property {JobSummary} job
 * @property {Line | null} line the box's text (work, or finding and need, or a new job's complaint)
 * @property {Line | null} note a line drawn apart from the box (amount not understood, two amounts)
 * @property {number | null} amount the amount this save carries (an estimate is here, not in job.total)
 * @property {"charged" | "estimate" | "total" | "payment" | null} amount_kind
 * @property {"received" | "pending" | "partial" | null} payment
 * @property {JobStatus | null} status the status this save set, if any
 * @property {number | null} old_amount the amount before a correction
 * @property {number} [parts_cost] a parts cost said in the sentence, saved as its own row
 * @property {{ field: string, value: string | number }[]} changes what changed. `amount`,
 *   `amount_kind`, `payment` and `status` above are read from here; a decision has `decision`
 *   and `reason` here and cannot be undone.
 * @property {boolean} can_undo
 */

/**
 * @typedef {object} AnswerRow
 * @property {string} title
 * @property {string} subtitle
 * @property {number | null} amount
 * @property {"received" | "pending" | "partial" | null} payment
 * @property {number | null} job_id
 * @property {JobSummary} [job] the full job, for rows drawn as job cards and for the Paid button
 * @property {string} [at] ISO time (history and pending rows)
 * @property {string} [author]
 * @property {string} [author_hi]
 * @property {"charged" | "estimate" | "total" | "payment" | "cost" | null} [amount_kind]
 * @property {JobStatus | null} [status]
 * @property {Line | null} [text] what was done
 */

/**
 * @typedef {object} AnswerCard
 * @property {"answer"} kind
 * @property {{ kind: "history" | "pending" | "matches", customer: string | null, customer_hi: string | null, vehicle: string | null, vehicle_hi: string | null, place: string | null, place_hi: string | null, count: number, total: number | null } | null} about
 *   "history": past work of a customer or vehicle. "pending": whose money is pending, with `total`.
 *   "matches": several jobs fit, rows are jobs. null: a plain list of jobs (a count).
 * @property {Line} [title] "2 जॉब मिले" / "2 jobs match" (matches only)
 * @property {Line} [line] "जॉब खोलकर बोलिए।" / "Open one and say it again." (matches only)
 * @property {AnswerRow[]} list
 */

/**
 * @typedef {object} Choice
 * @property {string} title
 * @property {Line} [title_t]
 * @property {string} subtitle
 * @property {string} text the sentence to send back with source "choice"
 * @property {number} [job_id] send it back as job_id
 * @property {boolean} [create] send it back as create: true
 * @property {JobSummary} [job] the job to draw as a card row
 */

/**
 * @typedef {object} QuestionCard
 * @property {"question"} kind
 * @property {string} [expires_at] ISO time: hands-free, the question is dropped after 60 s
 * @property {Line} [timeout_reply] what is said when it is dropped
 * @property {"jobs" | "yes_no"} form "jobs": tap one of the rows. "yes_no": the reply line is the
 *   question; choices[0] is what Yes sends, No only closes.
 * @property {Choice[]} choices
 */

/** @typedef {{ kind: "done", can_undo: boolean, count?: number, jobs?: JobSummary[] }} DoneCard */
/** @typedef {{ kind: "error", retry: boolean, doubt: boolean }} ErrorCard `doubt`: amber, not red */
/**
 * @typedef {SavedCard | AnswerCard | QuestionCard | DoneCard | ErrorCard} Card
 * The API's `open_chat` card (an accounts question) never reaches a screen: the live adapter
 * asks the chat and hands back its answer as `reply` with `card: null`. The receipt of that
 * reply keeps the "See the answer" action (`open_chat`).
 */

/**
 * @typedef {{ action: "undo", label: Line }
 *   | { action: "commit" | "cancel", label: Line, held_id: string }
 *   | { action: "say", label: Line, hint: Line }
 *   | { action: "choose", label: Line, text: string, job_id?: number, create?: boolean }
 *   | { action: "open_job", label: Line, job_id: number }
 *   | { action: "open_chat", label: Line, text: string }
 *   | { action: "retry" | "type" | "ask_manager" | "ok", label: Line }} NextAction
 */

/**
 * @typedef {object} Receipt What a reply did, in a form a screen can draw without reading words.
 * @property {"saved" | "held" | "answered" | "needs_input" | "done" | "failed"} status
 * @property {boolean | null} ok true worked, false failed, null waiting for a choice
 * @property {boolean} saved whether anything was written
 * @property {Line} what the reply
 * @property {{ field: string, label: Line, from: string | number | null, to: string | number, before: string | number | null, after: string | number }[]} changes `before` and `after` are `from` and `to`
 * @property {{ type: "job" | "payment" | "items", id: number | null, label: Line }[]} created
 * @property {{ type: "job", id: number, label: Line }[]} updated
 * @property {{ type: "job" | "update", id: number | null, label: Line }[]} removed
 * @property {{ code: string, text: Line } | null} reason why it failed: `no_open_job`, `job_unclear`,
 *   `name_missing`, `not_understood`, `no_audio`, `no_network`, `no_mic`, `not_allowed`, `job_locked`,
 *   `undo_refused`, `nothing_to_undo`, `nothing_to_change`, `not_by_voice`, `not_available`,
 *   `already_answered`, `reason_needed`, `nothing_to_decide`, `timed_out`, else `failed`
 * @property {{ code: string, text: Line }[]} warnings `amount_unclear`, `two_amounts`, `amount_unusual`
 * @property {NextAction[]} next
 * @property {JobSummary | null} job
 * @property {{ id: number, description: string, amount: number, minutes: number | null }[]} items
 * @property {{ total: number, paid: number, advance: number, due_amount: number, payment: JobSummary["payment"] } | null} money
 */

/** @typedef {{ id: string, line: Line, commit_after_ms: number }} Held a sentence read back and not yet saved; `line` is the read-back (the reply) */

/**
 * @typedef {object} HeldResult
 * @property {"committed" | "cancelled"} status
 * @property {"saved" | "drifted" | "cancelled" | "gave_up"} outcome "drifted": the job changed
 *   meanwhile, nothing saved; "gave_up": a commit that finds the sentence dropped (nothing saved)
 * @property {SayResponse | null} response
 */

/** @typedef {{ start: number, end: number, kind: "money" | "phone" | "name", value: number | null }} HeardSpan offsets into `heard.text` */
/** @typedef {{ text: string, spans: HeardSpan[] }} Heard */
/** @typedef {{ say: Line, why: Line | null }} Hint */
/** @typedef {{ screen: string, hints: Hint[] }} Hints */
/**
 * @typedef {object} Brief
 * @property {Line | null} line null when there is nothing to say
 * @property {number} due_today
 * @property {number} late
 * @property {number | null} pending_total null for a technician
 * @property {{ job_id: number, title: Line, due_amount: string }[]} pending_jobs up to three
 * @property {Hint[]} say follow-up chips
 */
/**
 * @typedef {object} TodayStrip
 * @property {number} sentences
 * @property {number} jobs_saved
 * @property {number | null} money null for a technician
 * @property {number} taps_saved
 * @property {Line} line
 * @property {{ sentences: number, jobs: number, money: number | null, line: Line }} month
 */
/** @typedef {{ kind: "bill" | "remind", text: Line, phone: string | null, wa_url: string | null, upi_url: string | null, due: number }} BillMessage */
/** @typedef {{ entity: "customer" | "vehicle", id: number, name: string, alias: string }} LearnedWord */
/**
 * @typedef {object} JobList
 * @property {JobSummary[]} jobs the rows shown
 * @property {Record<"all" | "open" | "finished" | "new" | "in_progress" | "waiting_parts" | "late" | "completed_today" | "pending" | "this_week", number>} counts the whole shop's, whatever the filters
 * @property {{ day: string, label: Line, ids: number[] }[]} groups by India day; with an amount sort one group with an empty label
 * @property {number} shown jobs.length
 * @property {boolean} flat one group with an empty label: draw a plain list, no day headers
 */

/**
 * @typedef {object} SayRequest
 * @property {"jobs" | "job" | "home" | "summary" | "mywork"} screen
 * @property {"typed" | "choice" | "voice" | "device_speech"} source
 * @property {string} [text]
 * @property {Blob} [audio]
 * @property {number} [job_id] required when screen is "job", unless `create` is true
 * @property {boolean} [create] a "New job" tap: it wins over `job_id`
 * @property {boolean} [hold] read a sentence that would save back, and do not save it yet
 * @property {"hi" | "en" | "kn" | "bn" | "ta"} [lang] the language of the audio (not of typed text); Hindi when absent
 * @property {boolean} [in_cancel_window] hands-free: the sentence was said inside a cancel window
 * @property {string} [client_id] the caller's own id for this action; the seam makes one when absent
 */

/**
 * @typedef {object} SayResponse
 * @property {Mode} mode
 * @property {string | null} transcript null for a tap action
 * @property {"update_job" | "new_job" | "correct" | "schedule" | "decide" | "cost_decision" | "ask_history" | "ask_count" | "ask_today" | "ask_hisaab" | "ask_status" | "ask_mine" | "confirm_jobs" | "undo" | "remove_job" | "edit_field" | "other_one" | "answer" | "cancel_held" | "ignored" | "unknown"} intent
 *   A payment tap is "update_job", "paisa baaki" is "ask_count", a tapped decision is
 *   "cost_decision" and a spoken one "decide", a spoken "nahi" to a question is "answer", and
 *   to a held sentence "cancel_held".
 * @property {Line | null} reply
 * @property {{ title: Line, line: Line }} [reply_parts] only for "several jobs match"
 * @property {Card | null} card
 * @property {{ stt: number, nlu: number, total: number }} ms
 * @property {Held | null} held only with `hold`: the sentence waits to be saved
 * @property {Receipt} [receipt] present whenever `card` is not null
 * @property {Heard | null} heard the sentence with its marked spans
 * @property {"hi" | "en" | "kn" | "bn" | "ta" | null} reply_lang the language the speaker used
 * @property {{ reply: Line, result: InsightResult } | null} insight a Hisaab question answered in this reply
 * @property {{ code: string, text: Line } | null} refused the receipt's reason when nothing was saved
 * @property {boolean} repeatPayment a payment said twice: nothing added, say "phir se" to add it
 */

/**
 * @typedef {object} SummaryBase
 * @property {{ open: number, overdue: number, waiting_parts: number, to_confirm: number }} counts
 * @property {{ open: JobSummary[], overdue: JobSummary[], waiting_parts: JobSummary[], awaiting_ok: JobSummary[] }} tiles
 *   `awaiting_ok` is always empty for a solo worker
 * @property {{ open: number, waiting_parts: number, completed_today: number, line: Line }} today
 */

/**
 * @typedef {SummaryBase & { kind: "manager", to_confirm: JobSummary[], by_technician: { id: number, name: string, name_hi: string, open: number, done_today: number, current_job: { job_id: number, number: number, customer: string | null, customer_hi: string | null, vehicle: string | null, vehicle_hi: string | null, since: string | null } | null, idle_since: string | null }[], profit: { month: string, amount: number } | null }} ManagerSummary
 */

/**
 * @typedef {SummaryBase & SoloMoney & { kind: "solo" }} SoloSummary
 */

/**
 * @typedef {object} SoloMoney
 * @property {string} month "YYYY-MM", the month of today in India
 * @property {number} received money of the work completed in `month` and paid
 * @property {number} pending money of every job not yet paid, of any month
 * @property {number} jobs the work completed in `month`
 * @property {JobSummary[]} pending_jobs everyone who still owes, of any month
 * @property {{ from: string, to: string, earned: number }[]} weeks the last four Monday to Sunday weeks
 */

/**
 * @typedef {"job_new" | "work" | "bill" | "payment" | "cost" | "request" | "decision" | "done" | "confirmed"} DayFeedKind
 */

/**
 * @typedef {object} DayFeedItem
 * @property {string} key stable key for a list
 * @property {DayFeedKind} kind
 * @property {string} at ISO time
 * @property {number} job_id
 * @property {number} number
 * @property {string | null} customer
 * @property {string | null} customer_hi
 * @property {string | null} vehicle
 * @property {string | null} vehicle_hi
 * @property {string | null} by who did it; null when unknown
 * @property {string | null} by_hi
 * @property {Line | null} text
 * @property {number | null} amount bill, payment, cost, request: the rupees
 * @property {"pending" | "approved" | "sent_back" | null} decision request and decision
 * @property {string | null} reason
 */

/**
 * @typedef {object} HomeDay GET /api/home/day: a solo owner's or a manager's day (a technician gets 403)
 * @property {string} day India day, "YYYY-MM-DD"
 * @property {{ jobs_done: number, jobs_new: number, updates: number, money_in: number, money_out: number }} totals
 * @property {DayFeedItem[]} feed oldest first
 * @property {{ customer_id: number | null, customer: string | null, customer_hi: string | null, total: number, jobs: number, job_id: number, oldest_days: number }[]} owed
 *   one row a customer, oldest first; `job_id` is the newest owing job (the one a reminder is about)
 * @property {JobSummary[]} no_bill finished jobs with no bill said yet, newest first
 * @property {JobSummary[]} upcoming jobs not finished and due today or tomorrow, by day then visit time
 */

/**
 * @typedef {object} TechHomeJob One job of a technician's Home (no money field exists on it)
 * @property {number} job_id
 * @property {number} number
 * @property {"new" | "in_progress" | "waiting_parts" | "completed"} status
 * @property {string | null} customer
 * @property {string | null} customer_hi
 * @property {string | null} vehicle
 * @property {string | null} vehicle_hi
 * @property {string | null} plate_last4
 * @property {string | null} place
 * @property {string | null} place_hi
 * @property {Line | null} complaint what to do
 * @property {{ at: string, text: Line | null } | null} last_update
 * @property {string | null} due "YYYY-MM-DD"
 * @property {string | null} visit_time
 * @property {string | null} started_at
 * @property {number | null} minutes_spent
 * @property {string | null} completed_at
 * @property {boolean} awaiting_ok
 * @property {boolean} needs_update
 */

/**
 * @typedef {object} TechHome GET /api/me/home: a technician's day (technician only)
 * @property {string} day
 * @property {TechHomeJob[]} jobs finished today, then in progress, then the rest by due day and visit time
 * @property {TechHomeJob | null} current
 * @property {TechHomeJob | null} next
 * @property {{ today: number, done_today: number, done_week: number, needs_update: number, requests_open: number }} counts
 * @property {{ day: string, done: number }[]} week the last 7 India days, today last
 */

/**
 * @typedef {object} TechRequests GET /api/me/requests: the cost requests I sent, newest first (no amount)
 * @property {{ update_id: number, job_id: number, number: number, customer: string | null, customer_hi: string | null, vehicle: string | null, vehicle_hi: string | null, text: Line | null, at: string, decision: "pending" | "approved" | "sent_back", reason: string | null, decided_at: string | null, decided_by: string | null }[]} requests
 */

/**
 * @typedef {object} MyWork
 * @property {number} count
 * @property {{ employer: number, self: number, since: string | null }} counts rows by stamp, and
 *   the ISO time of the oldest row
 * @property {{ job_id: number, at: string, customer: string | null, customer_hi: string | null, vehicle: string | null, vehicle_hi: string | null, work: Line | null, stamp: "self" | "employer" }[]} rows
 * @property {string} passport_url "/p/<token>"
 * @property {string} passport_token
 */

/**
 * @typedef {object} Passport
 * @property {string} name
 * @property {string} name_hi
 * @property {Line | null} trade
 * @property {number} count
 * @property {{ at: string, work: Line | null, stamp: "self" | "employer" }[]} rows
 */

/**
 * @typedef {object} Hisaab
 * @property {string} month "YYYY-MM"
 * @property {{ value: number, jobs: number, average: number | null, last_month: number }} earned
 * @property {{ value: number, kept: number }} spent
 * @property {{ value: number, jobs: number }} pending today's figure, also for a past month
 * @property {{ month: string, earned: number, spent: number }[]} months up to six, oldest first
 * @property {{ type: string, jobs: number, value: number }[]} work_types top four, then "other";
 *   `type` is an id, labelled by the screen
 * @property {{ kind: "customers" | "technicians", rows: { id: number, name: string, name_hi: string, jobs: number, value: number }[] }} people
 *   `name_hi` equals `name`: the API has no Devanagari form here
 */

/** @typedef {"earned" | "spent" | "kept" | "pending" | "jobs" | "average"} Measure */
/** @typedef {{ from: string, to: string, label_hi: string, label_en: string }} Period */

/**
 * @typedef {{ kind: "figures", period: Period, figures: { measure: Measure, value: number | null }[], jobs: number }
 *   | { kind: "table", period: Period, measure: Measure, rows: { label: string, jobs: number, value: number }[] }
 *   | { kind: "series", period: Period, unit: "month" | "week", measures: Measure[], rows: { label: string, values: number[] }[] }
 *   | { kind: "compare", measure: Measure, now: { period: Period, value: number }, before: { period: Period, value: number } }} InsightResult
 * What an accounts question answers besides its line. Table row labels are plain text.
 */

/**
 * @typedef {object} ChatMessage
 * @property {number} id
 * @property {"user" | "app"} role
 * @property {string} text what was asked; for an app message the English reply
 * @property {Line | null} reply the answer line (app messages only)
 * @property {InsightResult | null} result
 * @property {string} at ISO time
 */

/**
 * @typedef {object} AskResponse
 * @property {Mode} mode
 * @property {string | null} transcript the words of a recorded question
 * @property {Line} reply
 * @property {InsightResult | null} result null: a line only
 * @property {{ stt: number, nlu: number, total: number }} ms
 */

/** @typedef {{ mobile: string, name: string }} SignupRequest */
/**
 * @typedef {{ otp: string } | { sent: true, resend_after_s?: number, expires_in_s?: number }} SignupResponse
 * `otp`: the code is shown (demo). `sent`: by SMS, or kept hidden (older servers send `sent` without the numbers).
 */
/**
 * @typedef {{ mobile: string, otp: string, kind: "solo" | "team", team_code?: string, trade?: "vehicle" | "electrician" | "general" }} SignupVerifyRequest
 * `team_code` only to join a team; "team" without it starts a new team. `trade` not for a join.
 */

export {};
