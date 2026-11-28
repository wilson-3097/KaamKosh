// The written contract of the API seam, in its v2 shape.
// Base: shared/types.ts. Additions: docs/screens-vs-api-gap.md sections 2 and 3.
// This file holds types only. Import one with: /** @type {import("@/api/types.js").JobSummary} */

/**
 * @typedef {{ hi: string, en: string }} Line
 * A text in both languages. When no pair is known both sides hold the words as said.
 */

/**
 * @typedef {"bad_request" | "no_session" | "bad_login" | "not_found" | "in_progress" | "too_large" | "slow_down" | "server_error" | "network"} ErrorCode
 */

/** @typedef {{ speech: "sarvam" | "none", nlu: "model" | "rules", limited: boolean }} Mode */
/** @typedef {{ mode: Mode, version: string }} Health */

/**
 * @typedef {"new_job" | "correct" | "manager" | "refresh" | "money" | "cost_request" | "hands_free" | "my_work" | "signup" | "hisaab" | "chat"} Feature
 */

/** @typedef {"new" | "in_progress" | "waiting_parts" | "completed"} JobStatus */
/** @typedef {"manager" | "technician" | "solo"} Role */

/**
 * @typedef {object} Me
 * @property {{ id: number, name: string, name_hi: string, role: Role, shop_name: string }} user
 *   `name_hi` equals `name` when the name has no Devanagari form.
 * @property {{ id: number, name: string, kind: "solo" | "team", team_code?: string }} shop
 *   `team_code` only on a team shop.
 * @property {Mode} mode
 * @property {Feature[]} features
 */

/** @typedef {{ mobile: string, otp: string }} LoginRequest */
/** @typedef {Me & { token: string }} LoginResponse */

/**
 * @typedef {object} JobSummary
 * @property {number} id
 * @property {number} number
 * @property {string | null} customer
 * @property {string | null} customer_hi same as `customer` when there is no Devanagari form
 * @property {string | null} vehicle
 * @property {string | null} vehicle_hi
 * @property {string | null} plate_last4
 * @property {JobStatus} status
 * @property {number} total whole rupees; estimates never count
 * @property {"received" | "pending" | null} payment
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
 * @property {Line | null} work the job's latest "what was done" line
 * @property {string} at ISO time of the latest activity (for day groups)
 */

/**
 * @typedef {object} TimelineItem
 * @property {number} id
 * @property {"update" | "cost_request"} kind a cost request waits for the manager's answer
 * @property {string} author
 * @property {string} author_hi
 * @property {string} at ISO time
 * @property {string} transcript the words as said or typed
 * @property {Line} text the sentence as shown, in both languages
 * @property {string | null} diagnosis
 * @property {string | null} work_done
 * @property {string | null} needs
 * @property {Line | null} work the short line: work done or finding, then the need
 * @property {number | null} amount
 * @property {"charged" | "estimate" | "total" | "payment" | null} amount_kind
 * @property {"received" | "pending" | null} payment
 * @property {JobStatus | null} status
 * @property {number | null} old_amount the amount before a correction (drawn struck through)
 * @property {string | null} changed_by who corrected it
 * @property {string | null} changed_by_hi
 * @property {"yes" | "no" | null} decision the manager's answer to a cost request
 * @property {"customer_refused" | "wrong_amount" | "not_needed" | null} reason
 * @property {string | null} decided_by
 * @property {string | null} decided_by_hi
 * @property {string | null} decided_at
 * @property {string | null} deleted_by
 * @property {string | null} deleted_by_hi
 * @property {string | null} deleted_at
 */

/**
 * @typedef {object} ChangeItem
 * @property {number} id
 * @property {number | null} update_id set when the changed field belongs to an update
 * @property {"amount" | "status" | "payment" | "customer" | "vehicle" | "complaint"} field
 * @property {string | null} old_value
 * @property {string | null} new_value
 * @property {string} by
 * @property {string} by_hi
 * @property {string} at
 */

/**
 * @typedef {object} JobDetail
 * @property {JobSummary & { complaint: string | null, complaint_t: Line | null, place: string | null, place_hi: string | null }} job
 * @property {TimelineItem[]} timeline every update, newest first, removed ones included
 * @property {ChangeItem[]} changes newest first
 */

/** @typedef {{ field: "customer" | "vehicle" | "complaint" | "amount", value: string }} JobEdit */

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
 * @property {"received" | "pending" | null} payment
 * @property {JobStatus | null} status the status this save set, if any
 * @property {number | null} old_amount the amount before a correction
 * @property {{ field: string, value: string | number }[]} changes
 * @property {boolean} can_undo
 */

/**
 * @typedef {object} AnswerRow
 * @property {string} title
 * @property {string} subtitle
 * @property {number | null} amount
 * @property {"received" | "pending" | null} payment
 * @property {number | null} job_id
 * @property {JobSummary} [job] the full job, for rows drawn as job cards and for the Paid button
 * @property {string} [at] ISO time (history and pending rows)
 * @property {string} [author]
 * @property {string} [author_hi]
 * @property {"charged" | "estimate" | "total" | "payment" | null} [amount_kind]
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
 * @property {"jobs" | "yes_no"} form "jobs": tap one of the rows. "yes_no": the reply line is the
 *   question; choices[0] is what Yes sends, No only closes.
 * @property {Choice[]} choices
 */

/** @typedef {{ kind: "done", can_undo: boolean, count?: number, jobs?: JobSummary[] }} DoneCard */
/** @typedef {{ kind: "error", retry: boolean, doubt: boolean }} ErrorCard `doubt`: amber, not red */
/** @typedef {SavedCard | AnswerCard | QuestionCard | DoneCard | ErrorCard} Card */

/**
 * @typedef {object} SayRequest
 * @property {"jobs" | "job" | "home" | "summary" | "mywork"} screen
 * @property {"typed" | "choice" | "voice" | "device_speech"} source
 * @property {string} [text]
 * @property {Blob} [audio]
 * @property {number} [job_id] required when screen is "job"
 * @property {boolean} [create]
 * @property {string} [client_id] the caller's own id for this action; the seam makes one when absent
 */

/**
 * @typedef {object} SayResponse
 * @property {Mode} mode
 * @property {string | null} transcript null for a tap action
 * @property {"update_job" | "new_job" | "correct" | "ask_history" | "undo" | "confirm_jobs" | "ask_count" | "ask_today" | "ask_pending" | "mark_paid" | "decide" | "unknown"} intent
 * @property {Line | null} reply
 * @property {Card | null} card
 * @property {{ stt: number, nlu: number, total: number }} ms
 */

/**
 * @typedef {object} ManagerSummary
 * @property {"manager"} kind
 * @property {{ open: number, overdue: number, waiting_parts: number, to_confirm: number }} counts
 * @property {JobSummary[]} to_confirm
 * @property {{ id: number, name: string, name_hi: string, open: number }[]} by_technician
 */

/**
 * @typedef {object} SoloSummary
 * @property {"solo"} kind
 * @property {string} month "YYYY-MM", the month of today in India
 * @property {number} received money of the work completed in `month` and paid
 * @property {number} pending money of the work completed in `month` and not yet paid
 * @property {number} jobs the work completed in `month`
 * @property {JobSummary[]} pending_jobs everyone who still owes, of any month
 * @property {{ from: string, to: string, earned: number }[]} weeks the last four Monday to Sunday weeks
 */

/**
 * @typedef {object} MyWork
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

/** @typedef {{ mobile: string, name: string }} SignupRequest */
/** @typedef {{ mobile: string, otp: string, kind: "solo" | "team", team_code?: string }} SignupVerifyRequest */

export {};
