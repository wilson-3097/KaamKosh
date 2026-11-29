// From the real API's answers (shared/types.ts) to the shapes the screens read (../types.js).
// Small pure functions, one per shape. Each one copies: nothing that came in is changed.
// The differences are listed in docs/frontend-integration-notes.md.

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);
const both = (text) => ({ hi: text, en: text });

/** The headings of a saved sheet: the API sends `is_new`, the wording is the app's. */
export const SAVED_TITLE = {
  saved: { hi: "सेव हो गया", en: "Saved", kn: "ಸೇವ್ ಆಯಿತು", bn: "সেভ হয়েছে", ta: "சேவ் ஆனது" },
  newJob: {
    hi: "नया जॉब बन गया",
    en: "New job created",
    kn: "ಹೊಸ job ಆಯಿತು",
    bn: "নতুন job হয়েছে",
    ta: "புதிய ஜாப் உருவானது",
  },
};

// ---- Sessions ----------------------------------------------------------------------------------

/** Health: `features` is always a list, so the login screen can ask it about sign-up. */
export function normalizeHealth(health) {
  if (!isObject(health)) return health;
  return { ...health, features: listOf(health.features) };
}

/** Me and LoginResponse: `shop.team_code` is always there, null for all but a team's manager. */
export function normalizeMe(me) {
  if (!isObject(me)) return me;
  const user = isObject(me.user) ? { ...me.user, name_hi: me.user.name_hi ?? me.user.name } : null;
  const shop = isObject(me.shop) ? { ...me.shop, team_code: me.shop.team_code ?? null } : null;
  return { ...me, user, shop, features: listOf(me.features) };
}

// ---- Jobs --------------------------------------------------------------------------------------

/** The `_hi` names fall back to the name itself, as the API promises. */
export function normalizeJob(job) {
  if (!isObject(job)) return job;
  return {
    ...job,
    customer_hi: job.customer_hi ?? job.customer ?? null,
    vehicle_hi: job.vehicle_hi ?? job.vehicle ?? null,
    assignee_hi: job.assignee_hi ?? job.assignee ?? null,
    confirmed_by_hi: job.confirmed_by_hi ?? job.confirmed_by ?? null,
    work: job.work ?? null,
  };
}

const jobsOf = (list) => listOf(list).map(normalizeJob);

/** GET /api/jobs. */
export function normalizeJobs(answer) {
  return { ...(isObject(answer) ? answer : {}), jobs: jobsOf(answer?.jobs) };
}

// The screens say "yes" and "no" to a cost request, and null while it waits.
const DECISION_FROM_API = { pending: null, approved: "yes", sent_back: "no" };
const DECISION_TO_API = { yes: "approved", no: "sent_back" };

// The line the API writes itself for a parts cost saved beside an update (and for seeded ones).
const GENERATED_COST = /^Parts cost [\d,]+ rupees$/;

/**
 * What was said, for a parts cost row: null when the row's words are the API's own line, so the
 * screen does not show "Parts cost" twice. A sentence that was only a parts cost keeps its words.
 */
function saidCost(item, text) {
  if (!String(item.transcript ?? "").trim()) return null;
  if (!text?.hi && !text?.en) return null;
  return GENERATED_COST.test(String(text.en ?? "").trim()) ? null : text;
}

/**
 * A Paid tap's row: nobody said anything (the transcript is empty), yet the API writes a line for
 * it, "₹1400 received" (or "Payment received" when the job has no total, and then no amount).
 */
function isPaidTap(item) {
  if (String(item.transcript ?? "").trim()) return false;
  if (item.amount_kind === "payment") return true;
  const bare = item.amount === null || item.amount === undefined;
  return bare && !item.amount_kind && item.payment === "received";
}

/**
 * One row of a job's timeline. A cost request the manager has not answered is
 * `kind: "cost_request"` with `decision: null`. `text` is the sentence as shown: the words as
 * said stand in when the API has no pair for it. It is null for a Paid tap alone, whose line is
 * the API's own and not something the worker said: the screens draw the amount and the Paid mark.
 */
export function normalizeTimelineItem(item) {
  if (!isObject(item)) return item;
  const asked = item.decision !== null && item.decision !== undefined;
  const decision = Object.hasOwn(DECISION_FROM_API, item.decision)
    ? DECISION_FROM_API[item.decision]
    : (item.decision ?? null);
  const text = isPaidTap(item)
    ? null
    : (item.text ?? item.transcript_t ?? both(item.transcript ?? ""));
  return {
    ...item,
    kind: item.kind ?? (asked ? "cost_request" : "update"),
    decision,
    text,
    said: item.amount_kind === "cost" ? saidCost(item, text) : null,
    work: item.work ?? null,
    author_hi: item.author_hi ?? item.author,
    reason: item.reason ?? null,
    old_amount: item.old_amount ?? null,
    changed_by: item.changed_by ?? null,
    changed_by_hi: item.changed_by_hi ?? item.changed_by ?? null,
    decided_by: item.decided_by ?? null,
    decided_by_hi: item.decided_by_hi ?? item.decided_by ?? null,
    decided_at: item.decided_at ?? null,
    deleted_at: item.deleted_at ?? null,
  };
}

/** GET /api/jobs/:id. */
export function normalizeJobDetail(detail) {
  if (!isObject(detail)) return detail;
  const job = normalizeJob(detail.job);
  return {
    ...detail,
    job: isObject(job)
      ? {
          ...job,
          complaint: job.complaint ?? null,
          complaint_t: job.complaint_t ?? null,
          place: job.place ?? null,
          place_hi: job.place_hi ?? job.place ?? null,
        }
      : job,
    timeline: listOf(detail.timeline).map(normalizeTimelineItem),
    changes: listOf(detail.changes),
  };
}

/** What `api.decide` sends: the API's words, and a reason only with a No. */
export function decisionBody(answer) {
  const decision = DECISION_TO_API[answer?.decision] ?? answer?.decision;
  if (decision === "sent_back") return { decision, reason: answer?.reason };
  return { decision };
}

// ---- Cards -------------------------------------------------------------------------------------

/**
 * A saved card. The amount, its kind, the payment and the status of this save are in `changes`
 * (an estimate is there, not in `job.total`); the screens read them as fields of the card.
 * The heading is "New job created" only in a service centre, as the drawings have it: a solo
 * worker's every sentence makes a job.
 */
export function normalizeSavedCard(card, { team = false } = {}) {
  const changes = listOf(card.changes);
  const changed = (field) => changes.find((change) => change?.field === field)?.value ?? null;
  const isNew = card.is_new === true;
  return {
    ...card,
    title: card.title ?? (isNew && team ? SAVED_TITLE.newJob : SAVED_TITLE.saved),
    is_new: isNew,
    job: normalizeJob(card.job),
    line: card.line ?? null,
    note: card.note ?? null,
    amount: changed("amount"),
    amount_kind: changed("amount_kind"),
    payment: changed("payment"),
    status: changed("status"),
    old_amount: card.old_amount ?? null,
    changes,
    can_undo: card.can_undo === true,
  };
}

/** One row of an answer: its job cleaned, and the day or the text pair its list is drawn from. */
function normalizeAnswerRow(row, about) {
  if (!isObject(row)) return row;
  const out = { ...row };
  if (isObject(row.job)) out.job = normalizeJob(row.job);
  // Money-pending rows have no `at`: the day the work was finished, else the job's latest day.
  if (about === "pending" && !out.at && isObject(row.job)) {
    out.at = row.job.completed_at ?? row.job.at;
  }
  // A history row is drawn from `text`: the plain title stands in when there is no pair.
  if (about === "history" && !out.text) out.text = both(row.title ?? "");
  return out;
}

/**
 * An answer card. "Several jobs match" comes as `about: null` with the response's
 * `reply_parts`: it becomes `about.kind: "matches"` with the title and the line on the card.
 */
export function normalizeAnswerCard(card, replyParts) {
  const list = listOf(card.list);
  const about = card.about?.kind ?? null;
  const out = { ...card, list: list.map((row) => normalizeAnswerRow(row, about)) };
  if (replyParts) {
    out.about = {
      kind: "matches",
      count: list.length,
      customer: null,
      customer_hi: null,
      vehicle: null,
      vehicle_hi: null,
      place: null,
      place_hi: null,
      total: null,
    };
    out.title = replyParts.title;
    out.line = replyParts.line;
  } else if (isObject(card.about)) {
    out.about = {
      ...card.about,
      customer_hi: card.about.customer_hi ?? card.about.customer ?? null,
      vehicle_hi: card.about.vehicle_hi ?? card.about.vehicle ?? null,
      place: card.about.place ?? null,
      place_hi: card.about.place_hi ?? null,
      total: card.about.total ?? null,
    };
  } else {
    out.about = null;
  }
  return out;
}

/**
 * A question card. `form`: one choice that is not a job ("New job?") is asked as yes or no;
 * anything else is a list of rows to tap.
 */
export function normalizeQuestionCard(card) {
  const choices = listOf(card.choices).map((choice) =>
    isObject(choice?.job) ? { ...choice, job: normalizeJob(choice.job) } : choice,
  );
  const form = choices.length === 1 && !choices[0]?.job ? "yes_no" : "jobs";
  return { ...card, form, choices };
}

/** A done card: the jobs that got the OK, cleaned like any other job. */
export function normalizeDoneCard(card) {
  const out = { ...card, can_undo: card.can_undo === true };
  if (Array.isArray(card.jobs)) out.jobs = jobsOf(card.jobs);
  return out;
}

/** An error card: both flags are always booleans. */
export function normalizeErrorCard(card) {
  return { ...card, retry: card.retry === true, doubt: card.doubt === true };
}

/** Any card. `open_chat` is left as it is: the adapter answers it (see ./index.js). */
export function normalizeCard(card, { team = false, replyParts = null } = {}) {
  if (!isObject(card)) return null;
  if (card.kind === "saved") return normalizeSavedCard(card, { team });
  if (card.kind === "answer") return normalizeAnswerCard(card, replyParts);
  if (card.kind === "question") return normalizeQuestionCard(card);
  if (card.kind === "done") return normalizeDoneCard(card);
  if (card.kind === "error") return normalizeErrorCard(card);
  return card;
}

/** A SayResponse (say, undo, the taps, a typed fix). `team`: the session is a service centre's. */
export function normalizeSay(response, { team = false } = {}) {
  if (!isObject(response)) return response;
  return {
    ...response,
    transcript: response.transcript ?? null,
    reply: response.reply ?? null,
    card: normalizeCard(response.card, { team, replyParts: response.reply_parts ?? null }),
  };
}

// ---- Summary, My work, Passport ----------------------------------------------------------------

/** GET /api/summary: the manager's counts and lists, or a solo worker's money. */
export function normalizeSummary(summary) {
  if (!isObject(summary)) return summary;
  const tiles = isObject(summary.tiles) ? summary.tiles : {};
  const awaiting = jobsOf(summary.to_confirm ?? tiles.awaiting_ok);
  const counts = {
    open: listOf(tiles.open).length,
    overdue: listOf(tiles.overdue).length,
    waiting_parts: listOf(tiles.waiting_parts).length,
    to_confirm: awaiting.length,
    ...(isObject(summary.counts) ? summary.counts : {}),
  };
  if (summary.kind === "solo") {
    return {
      ...summary,
      counts,
      month: summary.month ?? "",
      received: summary.received ?? 0,
      pending: summary.pending ?? 0,
      jobs: summary.jobs ?? 0,
      pending_jobs: jobsOf(summary.pending_jobs),
      weeks: listOf(summary.weeks),
    };
  }
  return {
    ...summary,
    kind: "manager",
    counts,
    to_confirm: awaiting,
    by_technician: listOf(summary.by_technician).map((person) => ({
      ...person,
      name_hi: person.name_hi ?? person.name,
    })),
  };
}

/** GET /api/me/work: the token alone is always there (older answers had only the link). */
export function normalizeMyWork(work) {
  if (!isObject(work)) return work;
  const rows = listOf(work.rows).map((row) => ({
    ...row,
    customer_hi: row.customer_hi ?? row.customer ?? null,
    vehicle_hi: row.vehicle_hi ?? row.vehicle ?? null,
    work: row.work ?? null,
  }));
  const url = typeof work.passport_url === "string" ? work.passport_url : "";
  const fromUrl = url.split("/").filter(Boolean).pop() ?? "";
  return {
    ...work,
    count: work.count ?? rows.length,
    rows,
    passport_url: url,
    passport_token: work.passport_token || fromUrl,
  };
}

/** GET /api/passport/:token. */
export function normalizePassport(page) {
  if (!isObject(page)) return page;
  const rows = listOf(page.rows).map((row) => ({ ...row, work: row.work ?? null }));
  return {
    ...page,
    name_hi: page.name_hi ?? page.name,
    trade: page.trade ?? null,
    count: page.count ?? rows.length,
    rows,
  };
}
