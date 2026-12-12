// From the real API's answers (shared/types.ts) to the shapes the screens read (../types.js).
// Small pure functions, one per shape. Each one copies: nothing that came in is changed.
// The differences are listed in docs/engineering/frontend-integration-notes.md.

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
    place: job.place ?? null,
    place_hi: job.place_hi ?? job.place ?? null,
    assignee_hi: job.assignee_hi ?? job.assignee ?? null,
    confirmed_by_hi: job.confirmed_by_hi ?? job.confirmed_by ?? null,
    work: job.work ?? null,
  };
}

const jobsOf = (list) => listOf(list).map(normalizeJob);

/** The tab counts of the whole shop: every tab is there, a missing one is 0. */
const COUNT_KEYS = [
  "all",
  "open",
  "finished",
  "new",
  "in_progress",
  "waiting_parts",
  "late",
  "completed_today",
  "pending",
  "this_week",
  "awaiting_ok",
];

/**
 * GET /api/jobs. `counts` has every tab (the whole shop's, whatever the filters). `groups` are
 * the rows shown by India day, `{ day, label, ids }`; with an amount sort there is one group with
 * an empty label (`flat: true`: a plain list, no day header). `shown`: how many rows came back.
 */
export function normalizeJobs(answer) {
  const jobs = jobsOf(answer?.jobs);
  const counts = Object.fromEntries(
    COUNT_KEYS.map((key) => [key, Number(answer?.counts?.[key]) || 0]),
  );
  const ids = new Set(jobs.map((job) => job.id));
  // A group never names a job that is not in `jobs`.
  const groups = listOf(answer?.groups).map((group) => ({
    day: group?.day ?? "",
    label: group?.label ?? { hi: "", en: "" },
    ids: listOf(group?.ids).filter((id) => ids.has(id)),
  }));
  return {
    ...(isObject(answer) ? answer : {}),
    jobs,
    counts,
    groups,
    shown: jobs.length,
    flat: groups.length === 1 && !groups[0].label?.en && !groups[0].label?.hi,
  };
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
    transcript_t: item.transcript_t ?? null,
    lang: item.lang ?? null,
    source: item.source ?? null,
    diagnosis_t: item.diagnosis_t ?? null,
    work_done_t: item.work_done_t ?? null,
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

/** unpaid / part paid / paid: read from `payment`, never from `due_amount` (older rows are stale). */
export function paymentStateOf(job) {
  if (job?.payment === "received") return "paid";
  if (job?.payment === "partial") return "partial";
  return "unpaid";
}

/**
 * GET /api/jobs/:id as a form. `job` gains `payment_state` ("unpaid" | "partial" | "paid"), `estimate` (the newest live estimate, `{ amount, update_id, at }`, or null),
 * `amount_kind` ("total" when the job has a total, "estimate" when only an estimate is said, else
 * null), `confirm` (`{ state, by, by_hi, at }`) and `discount` (derived only from items). Beside
 * `changes` (the API's rows) comes `log`, the same rows as `{ field, before, after, by, at }`.
 */
export function normalizeJobDetail(detail) {
  if (!isObject(detail)) return detail;
  const job = normalizeJob(detail.job);
  const timeline = listOf(detail.timeline).map(normalizeTimelineItem);
  const items = listOf(detail.items);
  return {
    ...detail,
    job: isObject(job) ? formOf(job, timeline, items) : job,
    neighbors: {
      prev_id: detail.neighbors?.prev_id ?? null,
      next_id: detail.neighbors?.next_id ?? null,
    },
    timeline,
    changes: listOf(detail.changes),
    log: listOf(detail.changes).map((change) => ({
      id: change.id,
      update_id: change.update_id ?? null,
      field: change.field,
      before: change.old_value ?? null,
      after: change.new_value ?? null,
      by: change.by ?? null,
      by_hi: change.by_hi ?? change.by ?? null,
      at: change.at,
    })),
    items,
    cost_items: listOf(detail.cost_items),
    breakdown: listOf(detail.breakdown),
    items_total: items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    earlier: listOf(detail.earlier),
  };
}

/** The job's own fields, and the ones its form draws that the API does not send. */
function formOf(job, timeline, items) {
  const live = timeline.filter((row) => !row.deleted_at);
  const estimateRow = live.find((row) => row.amount_kind === "estimate" && row.amount > 0);
  const total = job.total ?? 0;
  const sum = items.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
  const confirmState = job.confirmed
    ? "confirmed"
    : job.status === "completed"
      ? "awaiting"
      : "not_ready";
  return {
    ...job,
    complaint: job.complaint ?? null,
    complaint_t: job.complaint_t ?? null,
    place: job.place ?? null,
    place_hi: job.place_hi ?? job.place ?? null,
    visit_number: job.visit_number ?? null,
    visit_time: job.visit_time ?? null,
    paid: job.paid ?? 0,
    advance: job.advance ?? 0,
    due_amount: job.due_amount ?? 0,
    payment_state: paymentStateOf(job),
    estimate: estimateRow
      ? { amount: estimateRow.amount, update_id: estimateRow.id, at: estimateRow.at }
      : null,
    amount_kind: total > 0 ? "total" : estimateRow ? "estimate" : null,
    // The API has no discount field: with line items it is what they add up to above the total.
    discount: items.length > 0 && sum > total && total > 0 ? sum - total : null,
    confirm: {
      state: confirmState,
      by: job.confirmed_by ?? null,
      by_hi: job.confirmed_by_hi ?? job.confirmed_by ?? null,
      at: job.confirmed_at ?? null,
    },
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

// The server's own line for a payment said twice: nothing was added, "phir se" adds it.
const REPEAT_PAYMENT = /was just saved|दोबारा|फिर से/i;

/** `heard`: the sentence with its marked spans. A span that does not fit the text is dropped. */
export function normalizeHeard(heard) {
  if (!isObject(heard) || typeof heard.text !== "string") return null;
  const length = heard.text.length;
  let edge = 0;
  const spans = listOf(heard.spans)
    .filter(
      (span) =>
        isObject(span) &&
        Number.isInteger(span.start) &&
        Number.isInteger(span.end) &&
        span.start >= 0 &&
        span.end > span.start &&
        span.end <= length,
    )
    .sort((a, b) => a.start - b.start || a.end - b.end)
    // No overlap: the first of two spans that cross is kept.
    .filter((span) => {
      if (span.start < edge) return false;
      edge = span.end;
      return true;
    })
    .map((span) => ({ ...span, value: span.value ?? null }));
  return { text: heard.text, spans };
}

/**
 * What a SayResponse carries beside its card, made always present: `heard` (null or
 * `{ text, spans }`), `reply_lang` ("hi" | "en" | null), `insight` (null or `{ reply, result }`),
 * `held` (null or `{ id, line, commit_after_ms }`), `refused` (the receipt's reason when nothing
 * was saved, else null), `repeatPayment` and the receipt with its changes as before/after.
 * Safe to run twice (the mock runs it on its own answers).
 */
export function finishSay(response) {
  if (!isObject(response)) return response;
  const receipt = isObject(response.receipt) ? normalizeReceipt(response.receipt) : null;
  const out = {
    ...response,
    heard: normalizeHeard(response.heard),
    reply_lang: ["hi", "en", "kn", "bn", "ta"].includes(response.reply_lang)
      ? response.reply_lang
      : null,
    insight:
      isObject(response.insight) && isObject(response.insight.result)
        ? {
            reply: response.insight.reply ?? response.reply ?? null,
            result: response.insight.result,
          }
        : null,
    held:
      isObject(response.held) && typeof response.held.id === "string"
        ? {
            id: response.held.id,
            line: response.reply ?? null,
            commit_after_ms: Number.isFinite(response.held.commit_after_ms)
              ? response.held.commit_after_ms
              : 5000,
          }
        : null,
    refused: receipt?.status === "failed" ? receipt.reason : null,
    repeatPayment:
      response.card?.kind === "error" && REPEAT_PAYMENT.test(String(response.reply?.en ?? "")),
  };
  if (receipt) out.receipt = receipt;
  return out;
}

/** A SayResponse (say, undo, the taps, a typed fix). `team`: the session is a service centre's. */
export function normalizeSay(response, { team = false } = {}) {
  if (!isObject(response)) return response;
  return finishSay({
    ...response,
    transcript: response.transcript ?? null,
    reply: response.reply ?? null,
    card: normalizeCard(response.card, { team, replyParts: response.reply_parts ?? null }),
  });
}

/** A receipt: its job cleaned like any other job, its lists always lists. */
export function normalizeReceipt(receipt) {
  if (!isObject(receipt)) return receipt;
  return {
    ...receipt,
    // `from` and `to` are the API's names; `before` and `after` say the same for the screens.
    changes: listOf(receipt.changes).map((change) =>
      isObject(change)
        ? {
            ...change,
            from: change.from ?? null,
            to: change.to ?? null,
            before: change.from ?? null,
            after: change.to ?? null,
          }
        : change,
    ),
    created: listOf(receipt.created),
    updated: listOf(receipt.updated),
    removed: listOf(receipt.removed),
    warnings: listOf(receipt.warnings),
    next: listOf(receipt.next),
    items: listOf(receipt.items),
    reason: receipt.reason ?? null,
    job: receipt.job ? normalizeJob(receipt.job) : null,
    money: receipt.money ?? null,
  };
}

// ---- Summary, My work, Passport ----------------------------------------------------------------

/** GET /api/home/day: the two job lists are normalized like every other list of jobs. */
export function normalizeHomeDay(day) {
  if (!isObject(day)) return day;
  return {
    ...day,
    feed: listOf(day.feed),
    owed: listOf(day.owed),
    no_bill: jobsOf(day.no_bill),
    upcoming: jobsOf(day.upcoming),
  };
}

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
  const lists = {
    tiles: {
      ...tiles,
      open: jobsOf(tiles.open),
      overdue: jobsOf(tiles.overdue),
      waiting_parts: jobsOf(tiles.waiting_parts),
      awaiting_ok: awaiting,
    },
  };
  if (summary.kind === "solo") {
    return {
      ...summary,
      ...lists,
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
    ...lists,
    kind: "manager",
    counts,
    to_confirm: awaiting,
    by_technician: listOf(summary.by_technician).map((person) => ({
      ...person,
      name_hi: person.name_hi ?? person.name,
      done_today: person.done_today ?? 0,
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
  const counts = isObject(work.counts) ? work.counts : {};
  return {
    ...work,
    count: work.count ?? rows.length,
    counts: {
      employer: counts.employer ?? rows.filter((row) => row.stamp === "employer").length,
      self: counts.self ?? rows.filter((row) => row.stamp !== "employer").length,
      since: counts.since ?? rows.at(-1)?.at ?? null,
    },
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

// ---- Hisaab, the chat, a customer's page, a held sentence ---------------------------------------

/** GET /api/hisaab: the lists are always lists; the API has no Devanagari form of a name. */
export function normalizeHisaab(answer) {
  if (!isObject(answer)) return answer;
  const earned = isObject(answer.earned) ? answer.earned : {};
  const people = isObject(answer.people) ? answer.people : {};
  return {
    ...answer,
    earned: {
      ...earned,
      value: earned.value ?? 0,
      jobs: earned.jobs ?? 0,
      average: earned.average ?? null,
      last_month: earned.last_month ?? 0,
    },
    months: listOf(answer.months),
    work_types: listOf(answer.work_types),
    people: {
      ...people,
      rows: listOf(people.rows).map((row) => ({ ...row, name_hi: row.name })),
    },
  };
}

/** One message of the chat: a question has no reply and no result. */
function normalizeMessage(message) {
  if (!isObject(message)) return message;
  return { ...message, reply: message.reply ?? null, result: message.result ?? null };
}

/** GET /api/ask. */
export function normalizeChat(answer) {
  return {
    ...(isObject(answer) ? answer : {}),
    messages: listOf(answer?.messages).map(normalizeMessage),
  };
}

/** POST /api/ask. */
export function normalizeAsk(answer) {
  if (!isObject(answer)) return answer;
  return { ...answer, transcript: answer.transcript ?? null, result: answer.result ?? null };
}

/** GET /api/customers/:id. */
export function normalizeCustomer(page) {
  if (!isObject(page)) return page;
  const customer = isObject(page.customer) ? page.customer : {};
  const stats = isObject(page.stats) ? page.stats : {};
  return {
    ...page,
    customer: {
      ...customer,
      name_hi: customer.name_hi ?? customer.name,
      place: customer.place ?? null,
      place_hi: customer.place_hi ?? customer.place ?? null,
      phone: customer.phone ?? null,
      since: customer.since ?? null,
    },
    jobs: jobsOf(page.jobs),
    stats: {
      jobs: stats.jobs ?? 0,
      earned: stats.earned ?? 0,
      paid: stats.paid ?? 0,
      pending: stats.pending ?? 0,
    },
    latest: page.latest ? normalizeJobDetail(page.latest) : null,
  };
}

/** The commit-time refusal's line: the job changed after the sentence was read back. */
const DRIFT_LINE = /changed meanwhile|बीच जॉब बदल/i;

/**
 * POST /api/held/:id/commit and /cancel: `{ status, response, outcome }`. `outcome` tells the
 * four endings apart:
 *   "saved"     the sentence was saved (the response is the normal saved reply);
 *   "drifted"   the commit-time refusal: "The job changed meanwhile, nothing was saved" (the
 *               response carries an error card and the server's own line);
 *   "cancelled" a cancel went through (the response is null);
 *   "gave_up"   a commit that finds the sentence cancelled: the server dropped it after two
 *               minutes of failing, or another phone cancelled it. Nothing was saved.
 */
export function normalizeHeld(result, { team = false, call = "commit" } = {}) {
  if (!isObject(result)) return result;
  const response = result.response ? normalizeSay(result.response, { team }) : null;
  let outcome;
  if (result.status === "cancelled") outcome = call === "cancel" ? "cancelled" : "gave_up";
  else if (
    response &&
    response.card?.kind === "error" &&
    (!response.receipt || DRIFT_LINE.test(String(response.reply?.en ?? "")))
  )
    outcome = "drifted";
  else outcome = "saved";
  return { ...result, response, outcome };
}

// ---- Around the mic: hints, the morning line, the value strip, the bill, learned words ----------

const lineOr = (value) => (isObject(value) ? value : null);

/** GET /api/hints?screen=: "Try saying" chips. */
export function normalizeHints(answer) {
  const hints = listOf(answer?.hints)
    .filter((row) => isObject(row) && isObject(row.say))
    .map((row) => ({ say: row.say, why: lineOr(row.why) }));
  return { screen: answer?.screen ?? "", hints };
}

/** GET /api/brief: `line` is null when there is nothing to say. */
export function normalizeBrief(answer) {
  return {
    line: lineOr(answer?.line),
    due_today: Number(answer?.due_today) || 0,
    late: Number(answer?.late) || 0,
    pending_total: answer?.pending_total ?? null,
    pending_jobs: listOf(answer?.pending_jobs),
    say: listOf(answer?.say).filter((row) => isObject(row) && isObject(row.say)),
  };
}

/** GET /api/today: `money` is null for a technician. */
export function normalizeToday(answer) {
  const month = isObject(answer?.month) ? answer.month : {};
  return {
    sentences: Number(answer?.sentences) || 0,
    jobs_saved: Number(answer?.jobs_saved) || 0,
    money: answer?.money ?? null,
    taps_saved: Number(answer?.taps_saved) || 0,
    line: lineOr(answer?.line),
    month: {
      sentences: Number(month.sentences) || 0,
      jobs: Number(month.jobs) || 0,
      money: month.money ?? null,
      line: lineOr(month.line),
    },
  };
}

/** GET /api/words: the spellings the shop has taught the app. */
export function normalizeWords(answer) {
  return {
    words: listOf(answer?.words).filter(
      (row) => isObject(row) && (row.entity === "customer" || row.entity === "vehicle"),
    ),
  };
}

/** GET /api/jobs/:id/bill: `wa_url` and `upi_url` are null when they cannot be made. */
export function normalizeBill(answer) {
  return {
    kind: answer?.kind === "remind" ? "remind" : "bill",
    text: isObject(answer?.text) ? answer.text : { hi: "", en: "" },
    phone: answer?.phone ?? null,
    wa_url: answer?.wa_url ?? null,
    upi_url: answer?.upi_url ?? null,
    due: Number(answer?.due) || 0,
  };
}
