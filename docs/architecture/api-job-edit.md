# Job edit, delete, assign: the API seam

All of these are in `frontend/src/api/index.js` (live and mock). Every one is a "saying" call: it returns a
`SayResponse` (reply, card, `can_undo`), is once-only per click (a client id is made by the seam), and is taken back
by `api.undo()`. A refusal comes back as a reply with `refused` set, never a throw (a 400/413/404 is thrown as the
usual ApiError).

## editJob(id, { field, value })  `PATCH /api/jobs/:id`

One field at a time. `value` is a string or a number.

| field | value | who | notes |
|---|---|---|---|
| `customer`, `vehicle`, `complaint` | text | all | as before |
| `amount` | whole rupees, above 0 | all | as before; profit follows |
| `finding` | text (the diagnosis) | all | a technician may only change their own text (else refused) |
| `work_done` | text | all | same |
| `parts_cost` | whole rupees, `0` clears | manager, solo | my cost; profit and the breakdown follow. Technician: refused `not_allowed` |
| `payment` | `"paid"` (the whole due) or whole rupees received now (part paid) | manager, solo | `"pending"` cannot be set: use `undo()` |

The mock (dev server and tests) answers the same, except that it has no part payments: a figure under the due
comes back as "Nothing to change". Over the live API a figure above the due is refused the same way.

Errors: 400 `bad_request` (unknown field, empty text, a bad number), 413 `too_large` (text over the limit), 404 for a
job that is not the shop's, 409/401 as everywhere. A confirmed job is refused to anyone but the manager.

After a `parts_cost` or `amount` edit re-read `api.job(id)`: `job.cost`, `job.profit`, `cost_items` and `breakdown`
are already right.

## removeJob(id)  `DELETE /api/jobs/:id`

Soft delete, taken back by `api.undo()` (reply "Say undo to bring it back", card `done` with `can_undo: true`).
Manager or solo only; a technician gets a refused reply. A job the manager confirmed can only be removed by the
manager. The job leaves `/api/jobs`; its page answers 404.

## assignJob(id, userId)  `POST /api/jobs/:id/assign`

`userId` is a technician's id from `teamTechnicians()`, or `null` to unassign. Manager only (a technician or a solo
owner gets 403 `not_allowed`). Only a job that is not completed (new, in progress, waiting for parts); a completed
job comes back as a refused reply, and a user who is not a technician of this shop is 400 `bad_request`. Returns a
`SayResponse` whose `card.job` is the updated job (`assignee`, `assignee_hi`); undoable.
The technician sees it in their own list (`tab=mine`).

## teamTechnicians()  `GET /api/team/technicians`

Manager only (403 for anyone else). For the assign picker. The raw answer is `{ technicians: [...] }`; the seam
hands you the array.

```js
// -> [{ id: 3, name: "Raju", name_hi: "राजू", open: 4 }]
```

`open` is how many not-completed jobs that technician has.

## Voice (nothing to call: `api.say`)

On a job page pass `job_id`; the same words work off it with a job number or a customer. Edit: "amount 700 kar do",
"parts cost 300", "finding: capacitor kharab", "payment mil gaya". Delete: "delete job 41", "ye job hata do",
"remove this job" (read back and held like other writes; `hata do`/undo brings it back). Assign: "job 41 Raju ko do",
"give this job to Raju". When several jobs fit the speaker is asked which.
